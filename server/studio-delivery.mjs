import {packDeliveryFiles} from "./mobile-packager.mjs";
import {randomUUID} from "node:crypto";
import {buildProjectAgentsMd, DOMAIN_SPECS, normalizeDomain} from "./production-harness.mjs";
import {buildPlaytestMarkdown} from "./game-playtest.mjs";

const smoke = `import { chromium } from "playwright";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync("www/index.html","utf8");
const cleanSource=source.replace(/<!--[\\s\\S]*?-->/g,"");
const secretLeak=/(?:sk-ant-[A-Za-z0-9_-]{16,}|sk-(?:proj-)?[A-Za-z0-9]{24,}|ghp_[A-Za-z0-9]{24,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,}|SUPABASE_SERVICE_ROLE(?:_KEY)?)/;
assert(!secretLeak.test(cleanSource),"İstemci kodunda gizli anahtar veya service_role kalıbı bulundu");
const hasAuth=/GitmappAuth|\\/_auth\\/|supabase\\.auth/i.test(cleanSource);
const usesCollection=/GitmappDB\\.collection\\s*\\(/i.test(cleanSource);
const hasRowIsolation=/(?:privateCollection|orgCollection)\\s*\\(|(?:ownerOnly|orgId)\\s*:|collection\\s*\\(\\s*["'](?:my_|private_|org_|team_)/i.test(cleanSource);
assert(!(hasAuth&&usesCollection&&!hasRowIsolation),"Çok kullanıcılı uygulamada privateCollection/orgCollection veya my_/private_/org_/team_ satır izolasyonu zorunludur; yayından önce 2 farklı hesapla doğrula");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
try {
  for(const [width,height] of [[390,844],[834,1194],[1440,900]]) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1200,serviceWorkers:"block"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.name));
    await page.route("**/*",route=>route.request().url()==="https://preview.invalid/"?
      route.fulfill({contentType:"text/html",body:source}):route.abort());
    await page.goto("https://preview.invalid/",{timeout:15000});
    await page.waitForTimeout(450);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+2 &&
      !!(document.body.innerText.trim()||document.querySelector("canvas,svg,img"))),"Boş ekran veya yatay taşma: "+width);
    const play=page.locator("[data-gm-start]");
    if(await play.count()){
      await play.first().click({timeout:3000});
      assert.equal(await page.locator("[data-state=playing]").count(),1);
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width+" px geçti");
  }
} finally { await browser.close(); }
`;

const workflow = `name: Gitmapp Studio
on:
  pull_request:
    paths: ['gitmapp-studio/**', '.github/workflows/gitmapp-studio.yml']
  workflow_dispatch:
permissions:
  contents: read
jobs:
  web:
    runs-on: ubuntu-latest
    timeout-minutes: 12
    defaults:
      run:
        working-directory: gitmapp-studio
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install --ignore-scripts
      - run: npx playwright install --with-deps chromium
      - run: npm test
  android:
    needs: web
    runs-on: ubuntu-latest
    timeout-minutes: 25
    defaults:
      run:
        working-directory: gitmapp-studio
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21
      - run: npm install --ignore-scripts
      - run: npx cap add android
      - run: cd android && ./gradlew testDebugUnitTest assembleDebug
  ios:
    needs: web
    runs-on: macos-26
    timeout-minutes: 25
    defaults:
      run:
        working-directory: gitmapp-studio
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install --ignore-scripts
      - run: npx cap add ios
      - run: xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
`;

// Secrets and signing identities stay on the operator's trusted build host.
const lanes = `require "json"
require "digest"
pkg = JSON.parse(File.read(File.expand_path("../capacitor.config.json", __dir__)))["appId"]
def approved!(target, id, version)
  expected = "#{target} #{id} #{version}"
  UI.user_error!("Onay gerekli: " + expected) unless ENV["GM_APPROVE"] == expected
end
def verified!(path)
  UI.user_error!("Test edilen paket değişti") unless Digest::SHA256.file(path).hexdigest == ENV.fetch("GM_SHA256")
end
platform :android do
  lane :package do
    sh("cd .. && npm test && npx cap sync android")
    gradle(project_dir: "android", task: "testReleaseUnitTest")
    gradle(project_dir: "android", task: "bundle", build_type: "Release")
    path = lane_context[SharedValues::GRADLE_AAB_OUTPUT_PATH]
    UI.user_error!("AAB oluşmadı") unless path && File.file?(path)
    UI.message("AAB SHA-256 " + Digest::SHA256.file(path).hexdigest)
  end
  lane :internal do
    bundle = File.realpath(ENV.fetch("AAB_PATH"))
    verified!(bundle)
    approved!("internal", pkg, ENV.fetch("GM_SHA256"))
    upload_to_play_store(package_name: pkg, json_key: ENV.fetch("PLAY_KEY_PATH"),
      aab: bundle, track: "internal", release_status: "completed",
      skip_upload_metadata: true, skip_upload_images: true, skip_upload_screenshots: true,
      skip_upload_changelogs: true)
  end
  lane :production do
    code = Integer(ENV.fetch("VERSION_CODE"))
    approved!("production", pkg, code)
    codes = google_play_track_version_codes(package_name: pkg, json_key: ENV.fetch("PLAY_KEY_PATH"), track: "internal")
    UI.user_error!("Dahili kanalda yalnız seçilen sürüm bulunmalı") unless codes.map(&:to_i) == [code]
    upload_to_play_store(package_name: pkg, json_key: ENV.fetch("PLAY_KEY_PATH"),
      track: "internal", version_code: code, track_promote_to: "production",
      track_promote_release_status: "completed", skip_upload_aab: true, skip_upload_apk: true,
      skip_upload_metadata: true, skip_upload_images: true, skip_upload_screenshots: true,
      skip_upload_changelogs: true)
  end
end
platform :ios do
  lane :package do
    sh("cd .. && npm test && npx cap sync ios")
    build_app(project: "ios/App/App.xcodeproj", scheme: "App", clean: true, export_method: "app-store")
    path = lane_context[SharedValues::IPA_OUTPUT_PATH]
    UI.message("IPA SHA-256 " + Digest::SHA256.file(path).hexdigest)
  end
  lane :beta do
    ipa = File.realpath(ENV.fetch("IPA_PATH"))
    verified!(ipa)
    approved!("testflight", pkg, ENV.fetch("GM_SHA256"))
    upload_to_testflight(app_identifier: pkg, ipa: ipa, api_key_path: ENV.fetch("ASC_KEY_PATH"))
  end
  lane :review do
    version = ENV.fetch("APP_VERSION")
    build = ENV.fetch("BUILD_NUMBER")
    approved!("review", pkg, version + "/" + build)
    upload_to_app_store(app_identifier: pkg, app_version: version, build_number: build,
      api_key_path: ENV.fetch("ASC_KEY_PATH"), skip_binary_upload: true, skip_metadata: true,
      skip_screenshots: true, submit_for_review: true, automatic_release: false,
      run_precheck_before_submit: false, force: true)
  end
end
`;

const guide = `# Stüdyo dağıtım rehberi

## Kaynak ve test

1. www/index.html oyun, uygulama veya site kaynağıdır. Dış servisleri, görsel lisanslarını, oturum açma ve çevrimdışı davranışı incele. Gizli anahtarları istemci kodunda tutma.
2. Node 22+ ile npm install --ignore-scripts, npx playwright install chromium ve npm test çalıştır. Kilit dosyasını incele ve kaydet. Tarayıcı testi ağsız açılışı, JS hatalarını ve taşmayı denetler. Oynanışı, veri kaydını, erişilebilirliği ve ödeme akışını ayrıca doğrula.
3. GitHub'da gitmapp-studio klasörüyle birlikte gelen studio-ci.yml dosyasını incele. Onayladıktan sonra depo kökünde .github/workflows/gitmapp-studio.yml olarak ekle. PR için web testi, Android hata ayıklama derlemesi ve iOS simülatör derlemesi çalışır. Actions süresi ücretli olabilir. Başarısız işin logunu incele, düzelt ve aynı kontrolleri yeni commit için çalıştır. Korunan dalda bu kontrolleri zorunlu tut.
4. Web için www içeriğini önce önizleme alanına yükle. Stüdyo üzerinden Hostinger hedefini ve alan adını kontrol et. HTTPS ve ana akışı kontrol ettikten sonra yayını onayla. Hata varsa önceki çalışan sürüme dön.

## Cihaz ve imza

- https://capacitorjs.com/docs/v8/getting-started/environment-setup
- İlk kez npx cap add android ve macOS üzerinde npx cap add ios çalıştır. Sonraki güncellemelerde npx cap sync kullan. Mağaza kimliklerinin capacitor.config.json ile eşleştiğini kontrol et. Simgeleri ve açılış görsellerini değiştir. SDK ve izinleri denetle.
- npx cap open android ile Android Studio'da versionCode değerini artır, versionName ayarla. Yükleme anahtarıyla imzalı release AAB oluştur. Anahtarın yedeğini depodan ayrı tut.
- npx cap open ios ile Xcode'da ekibi, dağıtım sertifikasını, profili, sürümü ve artan build numarasını ayarla. Archive ile App Store Connect için imzalı IPA dışa aktar.
- Fiziksel cihazda dokunma, duraklatma, kaldığı yerden devam, ses, döndürme, çökme ve ağ kesintisini kontrol et. Paket SHA-256 özetini kaydet. Geliştirici hesaplarını, sözleşmeleri ve uygulama kayıtlarını tamamla. Yeterli özgün işlev sağlamayan web kabuklarını mağazaya gönderme.
- Her iki mağazada açıklama, ekran görüntüleri, destek ve gizlilik bağlantıları, veri kullanımı, yaş sınıfı, reklam, satın alma ve gerekiyorsa hesap silme, test hesabı ve şifreleme beyanlarını tamamla.

## Yetkili makineden gönderim

Fastlane kur. Android Studio içinde release imzalama yapılandırmasını ve Xcode içinde dağıtım takımını ayarladıktan sonra fastlane android package veya fastlane ios package ile test edip derle. Paketlerin imzasını ve SHA-256 değerini kontrol et. Anahtar dosyalarının mutlak yollarını yalnızca güvenilir makinede ortam değişkenleriyle sağla. Her işlem için GM_APPROVE değerini aşağıdaki biçimde yalnız o komuta ver. ID yerine paket kimliğini yaz. Mağazadaki test sonuçlarını incelemeden canlı adıma geçme.

- https://play.google.com/console/ üzerinde ilk yüklemeyi tamamla, hizmet hesabını yalnız bu uygulama için yetkilendir. PLAY_KEY_PATH, AAB_PATH ve GM_SHA256 ile fastlane android internal çalıştır. Onay biçimi “internal ID SHA256”. Dahili ve gerekliyse kapalı test şartlarını tamamla. Onaylı sürümün VERSION_CODE değeriyle fastlane android production çalıştır. Onay biçimi “production ID VERSION_CODE”. Bu işlem üretim kanalını hedefler.
- https://appstoreconnect.apple.com/ üzerinde App Store Connect API anahtarını Fastlane JSON biçiminde yapılandır. ASC_KEY_PATH, IPA_PATH ve GM_SHA256 ile fastlane ios beta çalıştır. Onay biçimi “testflight ID SHA256”. TestFlight sonrası APP_VERSION ve BUILD_NUMBER ile fastlane ios review çalıştır. Onay biçimi “review ID APP_VERSION/BUILD_NUMBER”. İnceleme onayından sonra sürümü elle yayınla.
- Konsollardan gerçek durumu, indirilebilir sürümü ve çökme oranını doğrula. Ret halinde gerekçeyi gider ve yeni numarayla tekrar test et. Riskte kademeli dağıtımı durdur ve düzeltilmiş daha yüksek sürüm gönder.
`;

export function deliveryFiles({html,appId,title,kind},need) {
  need(typeof html==="string" && html.length>=100 && html.length<=1500000 &&
    /<head[\s>]/i.test(html) && /<\/html>\s*$/i.test(html) && !/\{\{IMG_\d+\}\}/.test(html),422,
    "Tam HTML belgesi ve tüm görseller gerekli. Önizlemeyi düzeltip tekrar dene.");
  need(typeof appId==="string" && appId.length<=150 && /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/.test(appId),400,"Benzersiz bir paket kimliği gir. Örnek: com.firma.oyun");
  const appName=String(title||"").replace(/[^\p{L}\p{N} .-]/gu,"").trim().slice(0,50)||"Studio";
  const domain=normalizeDomain(kind || (/<canvas\b|data-gm-start/i.test(html) ? "game" : "app"), title || "");
  const json=obj=>JSON.stringify(obj,null,2)+"\n";
  return {
    "www/index.html":html,
    "package.json":json({name:"studio-release",version:"1.0.0",private:true,scripts:{test:"node smoke.mjs"},
      dependencies:{"@capacitor/core":"8.7.1","@capacitor/android":"8.7.1","@capacitor/ios":"8.7.1"},
      devDependencies:{"@capacitor/cli":"8.7.1",playwright:"1.56.1"}}),
    "capacitor.config.json":json({appId,appName,webDir:"www"}),
    "smoke.mjs":smoke,"studio-ci.yml":workflow,"fastlane/Fastfile":lanes,"DAGITIM.md":guide,
    "AGENTS.md":buildProjectAgentsMd({name:appName,kind:domain}),
    "SPEC.md":DOMAIN_SPECS[domain].specMarkdown,
    ...(domain === "game" ? {"PLAYTEST.md":buildPlaytestMarkdown({title:appName,archetype:/THREE\.|webgl|3\s*boyut/i.test(html)?"three_3d":"arcade_2d"})} : {}),
    ".gitignore":"node_modules/\n.env*\n*.p8\n*.p12\n*.jks\n*.keystore\n*.mobileprovision\n*.ipa\n*.aab\n*.apk\nfastlane/report.xml\n"
  };
}

export function registerDelivery({route,root,project,target,github,need,remoteHead,confirmRemoteCommit}) {
  route("POST","/api/studio/delivery",({body,user})=>{
    need(user,401,"Kaynak paketini indirmek için giriş yap.");
    const files=deliveryFiles(body,need);
    return {zip:packDeliveryFiles(files).toString("base64")};
  });
  route("POST",root+"/delivery",async ctx=>{
    const app=project(ctx),path=target(app,ctx),{body,user}=ctx;
    need(body.confirm==="draft-pr",428,"Depo ve kaynak paylaşımını onayla.");
    const files=deliveryFiles(body,need);
    confirmRemoteCommit?.(app,body.html);
    const call=(method,suffix,data)=>github(user,method,path+suffix,data);
    const info=await call("GET","");
    need(info.permissions?.push && info.default_branch===body.base,409,"Dal veya yazma izni değişti. Depoyu yeniden bağla.");
    const sha=await remoteHead(user,path,info.default_branch);
    const parent=await call("GET","/git/commits/"+sha);
    const tree=Object.entries(files).map(([name,content])=>({path:"gitmapp-studio/"+name,mode:"100644",type:"blob",content}));
    const install=body.install==="approve-studio-ci";
    if(install){
      const baseTree=await call("GET","/git/trees/"+parent.tree.sha+"?recursive=1");
      need(!baseTree.truncated && Array.isArray(baseTree.tree),409,"İş akışı denetlenemedi. CI kurmadan paketi gönder.");
      const file=".github/workflows/gitmapp-studio.yml";
      need(!baseTree.tree.some(entry=>entry.path===file),409,"Stüdyo iş akışı zaten var. CI kurma seçimini kaldır.");
      tree.push({path:file,mode:"100644",type:"blob",content:workflow});
    }
    const next=await call("POST","/git/trees",{base_tree:parent.tree.sha,tree});
    need(next.sha!==parent.tree.sha,409,"Depoda aynı paket var. Yeni bir değişiklik yap.");
    const commit=await call("POST","/git/commits",{parents:[sha],tree:next.sha,message:"Stüdyo · web, Android ve iOS kaynak paketi"});
    const head="gitmapp/delivery-"+randomUUID();
    await call("POST","/git/refs",{ref:"refs/heads/"+head,sha:commit.sha});
    try {
      const pr=await call("POST","/pulls",{head,base:info.default_branch,draft:true,title:"Stüdyo · dağıtım paketi",body:"gitmapp-studio/DAGITIM.md içindeki test ve dağıtım adımlarını takip et. Henüz yayın yapılmadı."+(install?" Stüdyo CI kurulumu bu PR içinde.":" CI şablonunu ayrıca kurabilirsin.")});
      return {number:pr.number,sha:commit.sha,head};
    } catch {
      need(false,502,"Dal oluşturuldu. GitHub üzerinden taslak PR aç: "+head);
    }
  });
  route("POST",root+"/delivery-checks",async ctx=>{
    const app=project(ctx),path=target(app,ctx),{sha,head}=ctx.body;
    need(/^gitmapp\/delivery-[a-f0-9-]{36}$/.test(head)&&/^[0-9a-f]{40}$/.test(sha),400,"Geçersiz dağıtım sürümü.");
    need(await remoteHead(ctx.user,path,head)===sha,409,"Dal güncellendi. Yeni sürümün kontrollerini GitHub’da incele.");
    const data=await github(ctx.user,"GET",path+"/actions/runs?per_page=100&head_sha="+sha);
    const runs=data.workflow_runs.filter(r=>r.head_sha===sha && r.head_branch===head && r.path===".github/workflows/gitmapp-studio.yml").sort((a,b)=>b.id-a.id);
    const last=runs[0];
    return {status:!last?"missing":last.status!=="completed"?"pending":last.conclusion==="success"?"success":"failed",runId:last?.id};
  });
}
