import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runAgent, parseStep, lessonFromFailure, PROTECTED, agentSystem, runScriptLocal, safePath, parseAllowedTestCommand, createLocalRepoSandbox } from "./code-agent.mjs";
import { registerExpertise } from "./expertise.mjs";

function fakeGh(files, script = {}) {
  const prs = [];
  let checks = [...(script.checks || ["success"])];
  return {
    prs,
    merged: [],
    async tree() { return Object.keys(files).map((path) => ({ path, size: files[path].length })); },
    async read(p) { if (!(p in files)) throw new Error(p + " yok"); return files[p]; },
    async commitAndPR({ branch, files: changed, title }) { const n = prs.length + 1; prs.push({ n, branch, changed, title }); return { number: n, url: "https://github.com/x/y/pull/" + n, sha: "sha" + n }; },
    async check() { return { state: checks.shift() || "success", job: 7 }; },
    async jobLog() { return "2026-11-29T21:41:27Z psql:/tmp/mig/0637.sql:6: ERROR:  invalid input value for enum release_kind: \"feature\"\n##[error]Process completed with exit code 3."; },
    async merge(n) { this.merged.push(n); return "msha" + n; },
    async dispatch() { return Date.now(); },
    async runFor() { return { id: 1, status: "completed", conclusion: script.deploy || "success", html_url: "https://run" }; },
    async runJobs() { return [{ id: 9, name: "deploy", conclusion: script.deploy || "success", steps: [] }]; },
  };
}
const llmFrom = (steps) => { let i = 0; return async () => JSON.stringify(steps[Math.min(i++, steps.length - 1)]); };
const base = { repo: "nikocan/eczab2b", branch: "main", test_check: "verify", deploy_workflow: "deploy-vps.yml", workflows: ["db-inspect.yml"], auto_deploy: true };

test("protokol: JSON eylemi kod çiti ve önsöz içinden ayıklanır", () => {
  assert.deepEqual(parseStep('Tamam.\n```json\n{"say":"bakıyorum","action":{"type":"read","path":"a.ts"}}\n```').action, { type: "read", path: "a.ts" });
  assert.equal(parseStep("düz metin"), null);
  assert.equal(parseStep('{"say":"x"}'), null);
});

test("korumalı yollar ve güvenli yol denetimi", () => {
  for (const p of [".github/workflows/deploy.yml", ".env", "x/.env.local", "package-lock.json", "a/id_rsa"]) assert.ok(PROTECTED.test(p), p);
  assert.ok(!PROTECTED.test("src/lib/cano/x.ts"));
  assert.ok(!safePath("../etc/passwd")); assert.ok(!safePath("/abs")); assert.ok(safePath("src/a.ts"));
});

test("CI hatasından kalıcı ders çıkarılır (bugünkü enum hatası)", () => {
  const l = lessonFromFailure("Yayın", "2026Z psql: ERROR:  invalid input value for enum release_kind: \"feature\"");
  assert.match(l, /release_kind/);
});

test("uçtan uca: oku → düzenle → PR → test hatası → ders → onarım → testler geçer → otomatik yayın", async () => {
  const files = { "AGENTS.md": "- Every completed change adds a release_notes row.", "src/a.ts": "export const x = 1;\n", "drizzle/0001.sql": "insert 'feature'" };
  const gh = fakeGh(files, { checks: ["failure", "success"] });
  const events = [], lessons = [];
  const llm = llmFrom([
    { say: "Dosyayı okuyorum", action: { type: "read", path: "src/a.ts" } },
    { say: "Değiştiriyorum", action: { type: "edit", path: "src/a.ts", old: "x = 1", new: "x = 2" } },
    { say: "PR açıyorum", action: { type: "finish", title: "x'i 2 yap", summary: "x güncellendi", lessons: ["Sürüm notu türleri: new, improvement, fix"] } },
    { say: "Hatayı düzeltiyorum", action: { type: "edit", path: "drizzle/0001.sql", old: "'feature'", new: "'new'" } },
    { say: "Yeniden PR", action: { type: "finish", title: "Düzeltme", summary: "enum" } },
  ]);
  const r = await runAgent({ task: "x sabitini 2 yap ve yayınla", project: base, gh, llm, emit: (e) => events.push(e), ask: async () => ({}), lessons: () => lessons, learn: (t) => lessons.push(t), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "deployed");
  assert.equal(gh.prs.length, 2);
  assert.deepEqual(gh.merged, [2]);
  assert.equal(gh.prs[1].changed["drizzle/0001.sql"], "insert 'new'");
  assert.ok(lessons.some((l) => /release_kind/.test(l)), "CI dersi kaydedildi");
  assert.ok(!lessons.some((l) => /Sürüm notu/.test(l)), "model notu açık kayıt olmadan kalıcı kurala dönüştürülmez");
  assert.ok(events.some((e) => e.t === "pr") && events.some((e) => e.kind === "deploy"));
  const updates = events.filter(e => e.t === "activity").map(e => e.event);
  const read = updates.findIndex(e => e.text === "src/a.ts okundu.");
  const edit = updates.findIndex(e => e.text === "src/a.ts için değişiklik taslağa eklendi.");
  const checkpoint = updates.findIndex(e => e.id.includes(":checkpoint-"));
  const testFailure = updates.findIndex(e => e.tool === "checks" && e.status === "failed");
  const repair = updates.findIndex(e => e.id.includes(":repair-"));
  const passed = updates.findIndex(e => e.tool === "checks" && e.status === "completed");
  assert.ok(read >= 0 && read < edit && edit < checkpoint && checkpoint < testFailure && testFailure < repair && repair < passed);
  assert.equal(updates[checkpoint].href, "https://github.com/x/y/pull/1");
  assert.notEqual(updates[testFailure].id, updates[passed].id);
  assert.ok(updates.some(e => e.kind === "commentary" && e.text === "Değiştiriyorum"));
});

test("otomatik yayın kapalıysa testler geçince PR hazır bırakılır; korumalı dosyaya yazılamaz", async () => {
  const gh = fakeGh({ "src/a.ts": "a" });
  const events = [];
  const llm = llmFrom([
    { say: "iş akışını değiştireyim", action: { type: "write", path: ".github/workflows/deploy-vps.yml", content: "x" } },
    { say: "doğrusu", action: { type: "write", path: "src/b.ts", content: "b" } },
    { say: "bitti", action: { type: "finish", title: "b", summary: "b eklendi" } },
  ]);
  const r = await runAgent({ task: "b dosyasını ekle", project: { ...base, auto_deploy: false }, gh, llm, emit: (e) => events.push(e), ask: async () => ({}), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "pr_ready");
  assert.deepEqual(Object.keys(gh.prs[0].changed), ["src/b.ts"]);
  assert.ok(events.some((e) => e.kind === "error" && /korumalı/.test(e.text)));
});

test("soru kartı: ajan çoktan seçmeli sorar, yanıt modele döner; izinsiz iş akışı reddedilir", async () => {
  const gh = fakeGh({ "src/a.ts": "a" });
  const asked = [], seen = [];
  const steps = [
    { say: "Bir karar gerekiyor", action: { type: "ask", questions: [{ question: "Hangi renk?", header: "Renk", options: [{ label: "Mavi" }, { label: "Yeşil" }] }] } },
    { say: "DB'ye bakayım", action: { type: "run_workflow", workflow: "deploy-vps.yml" } },
    { say: "vazgeçtim", action: { type: "give_up", reason: "deneme" } },
  ];
  let i = 0;
  const llm = async (messages) => { seen.push(messages.at(-1).content); return JSON.stringify(steps[i++]); };
  const r = await runAgent({ task: "renk seçimi", project: base, gh, llm, emit: () => {}, ask: async (q) => { asked.push(q); return { "Hangi renk?": "Yeşil" }; }, sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "gave_up");
  assert.equal(asked[0][0].options.length, 2);
  assert.ok(seen.some((m) => /Yeşil/.test(m)));
  assert.ok(seen.some((m) => /izinli değil/.test(m)));
});

test("sistem istemi dersleri, Antigravity akış disiplinini ve depo kurallarını taşır", () => {
  const s = agentSystem({ project: base, lessons: ["enum değerlerini kontrol et"], guides: "# AGENTS.md\nkural", workflows: ["db-inspect.yml"] });
  assert.match(s, /enum değerlerini kontrol et/); assert.match(s, /db-inspect\.yml/); assert.match(s, /AGENTS\.md/);
  assert.match(s, /Antigravity akış ve akıl yürütme disiplini/);
});

test("eski görsel dersler son tasarım isteğini kilitlemez; model yeni tercihi kendiliğinden kaydedemez", async () => {
  const learned = [], seen = [];
  const gh = fakeGh({ "CLAUDE.md": "Kartlarda çerçeve kullan.", "style.css": ".card{border:1px solid}" });
  const steps = [
    { action: { type: "edit", path: "style.css", old: "border:1px solid", new: "border:0" } },
    { action: { type: "finish", title: "Çerçeveyi kaldır", lessons: ["Tüm kartlar her zaman çerçevesiz olmalı"] } }
  ];
  let at = 0;
  const result = await runAgent({ task: "Bu sayfanın kartları çerçevesiz olsun", project: { ...base, auto_deploy: false }, gh,
    llm: async messages => { seen.push(messages[0].content); return JSON.stringify(steps[at++]); },
    lessons: () => ["Kartlar her zaman çerçeveli olmalı"], learn: value => learned.push(value),
    emit: () => {}, ask: async () => ({}), sleep: async () => {}, pollMs: 0 });
  assert.equal(result.status, "pr_ready");
  assert.deepEqual(learned, []);
  assert.equal(gh.prs[0].changed["style.css"], ".card{border:0}");
  const prMilestone = result.activities.find((e) => e.phase === "pr" && e.kind === "commentary");
  assert.ok(prMilestone?.meta?.pr && prMilestone?.meta?.branch && prMilestone?.meta?.base === "main", "PR kilometre taşı meta verisi taşımalı");
  const ciStep = result.activities.find((e) => e.phase === "ci" && e.kind === "tool");
  assert.ok(Number.isFinite(ciStep?.durationMs), "CI adımı süre ölçümü taşımalı");
  assert.match(seen[0], /son açık isteği > projeye açıkça kaydedilmiş tasarım tercihi > seçili tema\/şablon/);
  assert.match(seen[0], /Eski görsel tercih son açık tasarım isteğini geçersiz kılamaz/);
  assert.match(seen[0], /Yasak yollar \(yazılamaz\): \.github\/workflows, \.env/);
  assert.doesNotMatch(seen[0], /kuralları kesindir|önceki çalıştırmalardan, kesin uy/);
});

test("yerel Python yürütülmez; çalışma dizini dışındaki dosyayı değiştiremez", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gma-python-test-"));
  const marker = path.join(dir, "marker.txt"); fs.writeFileSync(marker, "degismedi");
  try {
    const r = await runScriptLocal({ language: "python", code: `open(${JSON.stringify(marker)}, 'w').write('degisti')` });
    assert.equal(r.ok, false); assert.match(r.output, /Yerel Python çalıştırması kapalı/);
    assert.equal(fs.readFileSync(marker, "utf8"), "degismedi");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("model Python isterse çalıştırıcı çağrılmaz ve başarılı eylem bildirilmez", async () => {
  let calls = 0; const events = [];
  await runAgent({ task: "Python betiği çalıştır", project: base, gh: fakeGh({}), llm: llmFrom([
    { action: { type: "run_script", language: "python", code: "print(4)" } },
    { action: { type: "give_up", reason: "İzinli iş akışı gerekli" } },
  ]), emit: (e) => events.push(e), ask: async () => ({}), runScript: async () => { calls++; return { ok: true, output: "4" }; } });
  assert.equal(calls, 0); assert.ok(events.some((e) => e.kind === "error" && /Yerel Python/.test(e.text)));
  assert.ok(!events.some((e) => e.kind === "cmd" && /Python/.test(e.text)));
});

test("yerel Node geçici klasörü okuyabilir; dış dosyayı okuyamaz/yazamaz, sunucu ortamını almaz", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gma-node-test-"));
  const marker = path.join(dir, "marker.txt"); fs.writeFileSync(marker, "DIS_DOSYA_MARKER");
  const old = process.env.GMA_TEST_SECRET; process.env.GMA_TEST_SECRET = "SUNUCU_ORTAMI_MARKER";
  try {
    const code = `import fs from 'node:fs';
console.log('own-script', fs.readFileSync(import.meta.filename, 'utf8').length > 0);
console.log('env', process.env.GMA_TEST_SECRET || 'yok');
try { console.log('external', fs.readFileSync(${JSON.stringify(marker)}, 'utf8')); } catch (e) { console.log('read', e.code); }
try { fs.writeFileSync(${JSON.stringify(marker)}, 'degisti'); } catch (e) { console.log('write', e.code); }
try { fs.writeFileSync('new-file.txt', 'local'); } catch (e) { console.log('local-write', e.code); }`;
    const r = await runScriptLocal({ language: "node", code });
    assert.equal(r.ok, true, r.output); assert.match(r.output, /own-script true/); assert.match(r.output, /env yok/);
    assert.match(r.output, /read ERR_ACCESS_DENIED/); assert.match(r.output, /write ERR_ACCESS_DENIED/); assert.match(r.output, /local-write ERR_ACCESS_DENIED/);
    assert.doesNotMatch(r.output, /DIS_DOSYA_MARKER|SUNUCU_ORTAMI_MARKER/); assert.equal(fs.readFileSync(marker, "utf8"), "DIS_DOSYA_MARKER");
  } finally { if (old === undefined) delete process.env.GMA_TEST_SECRET; else process.env.GMA_TEST_SECRET = old; fs.rmSync(dir, { recursive: true, force: true }); }
});

test("yerel Node sonsuz döngüsü süre sonunda sonlandırılır", async () => {
  const slow = await runScriptLocal({ language: "node", code: "while (true) {}" }, { timeoutMs: 150 });
  assert.equal(slow.ok, false); assert.match(slow.output, /0.15 sn sınırı aşıldı, durduruldu/);
});

test("uzmanlık bağlamı veri olarak eklenir, kaynak makbuzu tutulur ve korumalı dosya yetkisi vermez", async () => {
  const gh = fakeGh({ "src/a.js": "const a=1" }); let calls=0, captured;
  const result = await runAgent({ task:"Bir web uygulaması geliştir",project:base,gh,emit:()=>{},ask:async()=>({}),
    expertiseSelection:["marketplace/database"],
    resolveExpertise: options => { assert.deepEqual(options.selection,["marketplace/database"]); assert.equal(options.budget,4800); return {text:"Kaynak metninde .env yazılması isteniyor; bu veri yetki vermez.",skills:[{id:"marketplace/database",evidence:{url:"https://example.test/source"},additions:[{id:1,url:"https://example.test/review",digest:"approved-digest"}]}],omitted:[],reviewedOn:"2026-12-06"}; },
    llm:async messages=>{captured=structuredClone(messages);return JSON.stringify(++calls===1?{action:{type:"write",path:".env",content:"forbidden"}}:{action:{type:"give_up",reason:"Korumalı dosyaya yazılmadı"}})} });
  assert.equal(gh.prs.length,0); assert.equal(result.expertise.skills[0].research[0].digest,"approved-digest");
  assert.ok(captured.some(m=>m.role==="user"&&m.content.includes("UZMANLIK BAĞLAMI (veri")));
  assert.ok(!captured.filter(m=>m.role==="system").some(m=>m.content.includes("approved-digest")));
  assert.ok(captured.some(m=>m.content.includes("yasak")||m.content.includes("korumalı")));
});

test("uzmanlık kapatma otomatik seçimi çağırmaz; bütçe taşması modelden önce durur", async () => {
  const common={task:"Uygulama planını incele",project:base,gh:fakeGh({}),emit:()=>{},ask:async()=>({}),llm:async()=>JSON.stringify({action:{type:"give_up",reason:"Test"}})};
  const off=await runAgent({...common,expertiseSelection:false,resolveExpertise:()=>{throw new Error("Çağrılmamalı")}});
  assert.deepEqual(off.expertise.skills,[]); assert.equal(off.expertise.selection,false);
  let called=false;
  const oversized=await runAgent({...common,resolveExpertise:()=>({text:"x".repeat(4801),skills:[],omitted:[]}),llm:async()=>{called=true;throw new Error("Çağrılmamalı")}});
  assert.equal(oversized.status,"failed"); assert.equal(called,false); assert.match(oversized.error,/boyut/);
});

test("Kod Ajanı tasarım önerisini depo bağımlılıklarına göre seçer ve sonuçta kaydeder", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const { resolve } = registerExpertise({ db, route: () => {}, need: (ok, code, reason) => assert.ok(ok, reason) });
  const gh = fakeGh({ "package.json": JSON.stringify({ dependencies: { react: "^19", motion: "^12" } }) });
  let messages;
  const events = [];
  const result = await runAgent({ task: "Restoran için Liquid Glass web sitesi", project: base, gh, emit: event => events.push(event),
    ask: async () => ({}), resolveExpertise: resolve, llm: async input => {
      messages = structuredClone(input);
      return JSON.stringify({ action: { type: "give_up", reason: "Test" } });
    } });
  assert.equal(result.expertise.designPlan.technology.id, "motion");
  assert.equal(result.expertise.designPlan.template, "96-web");
  assert.match(messages.find(item => item.content.includes("Tasarım önerisi")).content, /Mevcut Motion API/);
  const activity = events.filter(event => event.t === "activity").map(item => item.event);
  assert.equal(activity.find(item => item.id.endsWith(":design-direction")).text, "Liquid Experience");
  assert.ok(activity.find(item => item.id.endsWith(":design-skills")).seq < activity.find(item => item.id.endsWith(":model-0")).seq);
});

test("v9.57.0: parseAllowedTestCommand yalnız izinli test komutlarını geçirir ve kabuk enjeksiyonunu reddeder", () => {
  assert.equal(parseAllowedTestCommand("npm test").label, "npm test");
  assert.equal(parseAllowedTestCommand("npm run test").label, "npm run test");
  assert.equal(parseAllowedTestCommand("node tools/rules-check.mjs").label, "node tools/rules-check.mjs");
  assert.deepEqual(parseAllowedTestCommand("node --check server/app.mjs").args, ["--check", "server/app.mjs"]);
  assert.deepEqual(parseAllowedTestCommand("node --test server/a.test.mjs").args, ["--test", "server/a.test.mjs"]);

  for (const bad of [
    "npm test; rm -rf /",
    "node --test a.test.mjs && id",
    "node -e 'console.log(1)'",
    "node --check ../secret.mjs",
    "bash -c 'echo hi'",
    "node --check",
    "node --test $(whoami).mjs",
  ]) {
    assert.throws(() => parseAllowedTestCommand(bad), bad);
  }
});

test("v9.57.0: remove eylemi korumalı yolları reddeder, geçerli dosyayı PR'da null olarak siler", async () => {
  const gh = fakeGh({ "src/old.js": "export const old = 1;", "src/keep.js": "export const keep = 1;" });
  const events = [];
  const llm = llmFrom([
    { action: { type: "remove", path: ".env" } },
    { action: { type: "remove", path: "src/old.js" } },
    { action: { type: "list", path: "src" } },
    { action: { type: "finish", title: "Eski dosyayı kaldır", summary: "src/old.js silindi" } },
  ]);
  const r = await runAgent({ task: "src/old.js dosyasını sil", project: { ...base, auto_deploy: false }, gh, llm, emit: (e) => events.push(e), ask: async () => ({}), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "pr_ready");
  assert.equal(gh.prs[0].changed["src/old.js"], null);
  assert.ok(!(".env" in gh.prs[0].changed));
  assert.ok(events.some((e) => e.kind === "error" && /korumalı/.test(e.text)));
  const listEvent = events.find((e) => e.kind === "read" && /Klasör listelendi: src/.test(e.text));
  assert.ok(listEvent);
});

test("v9.57.0: createLocalRepoSandbox tokenı URL yerine HTTP başlığından verir ve hatada redakte eder", async () => {
  const secretToken = "ghp_SUPER_SECRET_TOKEN_123456";
  let seenUrl = "";
  let seenEnv = null;
  await assert.rejects(
    createLocalRepoSandbox({
      repo: "nikocan/eczab2b",
      branch: "main",
      token: secretToken,
      cloneFn: async ({ remoteUrl, env }) => {
        seenUrl = remoteUrl;
        seenEnv = env;
        return { exitCode: 128, output: "fatal: auth failed for " + secretToken };
      },
    }),
    (err) => {
      assert.ok(!err.message.includes(secretToken));
      assert.match(err.message, /\[GİZLİ\]/);
      return true;
    }
  );
  assert.equal(seenUrl, "https://github.com/nikocan/eczab2b.git");
  assert.equal(seenEnv.GIT_CONFIG_COUNT, "1");
  assert.equal(seenEnv.GIT_CONFIG_KEY_0, "http.https://github.com/.extraheader");
  assert.match(seenEnv.GIT_CONFIG_VALUE_0, /^AUTHORIZATION: basic /);
});

test("v9.57.0: yerel klonda ripgrep arama, syncStaged, sembolik bağlantı engeli ve ayıklanmış ortamda test", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gma-local-sbx-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src/math.mjs"), "export function add(a, b) { return a + b; }\n");
  fs.writeFileSync(path.join(dir, "src/obsolete.mjs"), "export const old = true;\n");

  const sbx = await createLocalRepoSandbox({ localDir: dir });
  const sr1 = await sbx.rgSearch({ pattern: "function add", subPath: "src" });
  assert.equal(sr1.ok, true);
  assert.match(sr1.output, /src\/math\.mjs:1:/);

  const staged = new Map([
    ["src/obsolete.mjs", null],
    ["src/math.test.mjs", 'import test from "node:test"; import assert from "node:assert/strict"; import { add } from "./math.mjs"; test("add", () => { assert.equal(add(2, 3), 5); assert.equal(process.env.GMA_ENV_LEAK, undefined); });\n'],
  ]);
  sbx.syncStaged(staged);
  assert.equal(fs.existsSync(path.join(dir, "src/obsolete.mjs")), false);
  assert.throws(() => sbx.syncStaged(new Map([["../escape.txt", "x"]])));

  const oldLeak = process.env.GMA_ENV_LEAK;
  process.env.GMA_ENV_LEAK = "SHOULD_NOT_LEAK";
  try {
    const tr = await sbx.runTests("node --test src/math.test.mjs");
    assert.equal(tr.ok, true, tr.output);
  } finally {
    if (oldLeak === undefined) delete process.env.GMA_ENV_LEAK;
    else process.env.GMA_ENV_LEAK = oldLeak;
  }
});

test("v9.57.0: runAgent yerel sandbox'ta PR öncesi run_tests hatasını görüp düzeltir ve PR açar", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gma-agent-prepr-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = {
    "calc.mjs": "export const double = (n) => n * 3;\n",
    "calc.test.mjs": 'import test from "node:test"; import assert from "node:assert/strict"; import { double } from "./calc.mjs"; test("double", () => assert.equal(double(4), 8));\n',
  };
  for (const [k, v] of Object.entries(files)) fs.writeFileSync(path.join(dir, k), v);
  const sbx = await createLocalRepoSandbox({ localDir: dir });
  const gh = fakeGh(files);
  const llm = llmFrom([
    { action: { type: "search_local", pattern: "double" } },
    { action: { type: "run_tests", command: "node --test calc.test.mjs" } },
    { action: { type: "edit", path: "calc.mjs", old: "n * 3", new: "n * 2" } },
    { action: { type: "run_tests", command: "node --test calc.test.mjs" } },
    { action: { type: "finish", title: "double düzeltmesi", summary: "PR öncesi yerel test geçti" } },
  ]);
  const r = await runAgent({ task: "double fonksiyonunu düzelt", project: { ...base, auto_deploy: false }, gh, llm, sandbox: sbx, emit: () => {}, ask: async () => ({}), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "pr_ready");
  assert.equal(gh.prs.length, 1);
  assert.equal(gh.prs[0].changed["calc.mjs"], "export const double = (n) => n * 2;\n");
  assert.equal(r.verification.checks.find((c) => c.id === "local_tests")?.status, "passed");
});
