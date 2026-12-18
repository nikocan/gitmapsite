// Mağaza Yayını (Web / Google Play / App Store), $199 Gitmapp Pro birim ekonomisi ve Store Release ZIP paketi.
import { packDeliveryFiles } from "./mobile-packager.mjs";

const PKG_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i;
const SAFE_URL_RE = /^(https?:\/\/[^\s"'<>]+|\/kurumsal\/[a-z0-9_.-]+\.html)$/i;

export function registerStoreLaunch({ db, route, need, billing, cfg }) {
  const q = (sql) => db.prepare(sql);
  const site = String(cfg?.site || "https://gitmapp.com").replace(/\/+$/, "");

  const DEF = {
    appName: "Gitmapp",
    subtitle: "Yapay Zekâ Uygulama ve Asistan Stüdyosu",
    bundleId: "com.gitmapp.app",
    androidPackage: "com.gitmapp.app",
    versionName: "9.21.0",
    versionCode: 9210,
    category: "Developer Tools",
    contentRating: "4+ / Everyone",
    priceUsdCents: 19900,
    playProductId: "gitmapp_pro_lifetime",
    iosProductId: "com.gitmapp.pro.lifetime",
    privacyUrl: site + "/kurumsal/gizlilik.html",
    termsUrl: site + "/kurumsal/kullanim-kosullari.html",
    supportUrl: site + "/kurumsal/destek.html",
    accountDeletionUrl: site + "/kurumsal/hesap-silme.html",
    supportEmail: "destek@gitmapp.com",
    shortDesc: "Antigravity akışıyla dakikalar içinde web, mobil uygulama, oyun ve kişisel yapay zekâ asistanı kur.",
    fullDesc: "Gitmapp Pro ($199 ömür boyu lisans); Geliştirici, Hazır Asistan Oluşturucu ve Eğlenceli Gitmapp sahneleriyle fikirlerini planlar, 3'lü Denetmen kontrolünden geçirir, canlı önizler ve tek dokunuşla Web, Google Play veya App Store'a hazırlar.",
    keywords: "yapay zeka,kodlama,asistan,uygulama yapma,antigravity,no-code,mobil app",
    appleTeamId: "",
    googlePlayAccountReady: false,
    appleDevAccountReady: false,
    screenshotsReady: false,
    reviewNotes: "İnceleme hesabı: destek@gitmapp.com · Ana sayfadan Geliştirici, Asistan Oluşturucu ve Eğlenceli Gitmapp sahneleri denenebilir; hesap ve faturalandırma Ayarlar altındadır."
  };

  const readConfig = () => {
    const row = q("SELECT v FROM server_settings WHERE k='store_launch'").get();
    let saved = {};
    try { saved = row ? JSON.parse(row.v) : {}; } catch {}
    return { ...DEF, ...saved };
  };

  const writeConfig = (next) => {
    q("INSERT INTO server_settings(k,v) VALUES('store_launch',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v")
      .run(JSON.stringify(next));
  };

  function computeEconomics(priceUsdCents) {
    const gross = Math.max(100, Math.round(+priceUsdCents || 19900));
    const stripeFee = Math.round(gross * 0.029) + 30;
    const store15Fee = Math.round(gross * 0.15);
    const store30Fee = Math.round(gross * 0.30);
    return {
      priceUsdCents: gross,
      webStripe: {
        label: "Web Direkt (Stripe USD)",
        grossCents: gross,
        feeCents: stripeFee,
        netCents: gross - stripeFee,
        netPercent: Math.round(((gross - stripeFee) / gross) * 1000) / 10
      },
      smallBusinessStore15: {
        label: "App Store / Google Play (%15 İndirimli)",
        grossCents: gross,
        feeCents: store15Fee,
        netCents: gross - store15Fee,
        netPercent: 85
      },
      standardStore30: {
        label: "Standart Mağaza Komisyonu (%30)",
        grossCents: gross,
        feeCents: store30Fee,
        netCents: gross - store30Fee,
        netPercent: 70
      }
    };
  }

  function computeReadiness(c) {
    const pro = billing.proProductInfo ? billing.proProductInfo() : { enabled: true, priceUsdCents: c.priceUsdCents };
    const paymentOpen = !!(billing.cardOn?.() || billing.havale?.());
    const legalOk = [c.privacyUrl, c.termsUrl, c.supportUrl, c.accountDeletionUrl].every((u) => SAFE_URL_RE.test(String(u || "")));
    const pkgOk = PKG_RE.test(String(c.bundleId || "")) && PKG_RE.test(String(c.androidPackage || ""));
    const iapOk = Boolean(String(c.iosProductId || "").trim() && String(c.playProductId || "").trim());
    const metaOk = Boolean(String(c.shortDesc || "").trim().length >= 16 && String(c.fullDesc || "").trim().length >= 40 && String(c.keywords || "").trim());

    const checks = [
      { id: "web_pro", channel: "web", label: "$199 Gitmapp Pro ürünü aktif", ok: !!pro.enabled && pro.priceUsdCents >= 100 },
      { id: "web_payment", channel: "web", label: "Web ödeme altyapısı (Stripe veya Havale) açık", ok: paymentOpen },
      { id: "legal_pages", channel: "all", label: "Gizlilik, Koşullar, Destek ve Hesap Silme sayfaları", ok: legalOk },
      { id: "bundle_ids", channel: "all", label: "iOS Bundle ID & Android Package ID doğrulandı", ok: pkgOk },
      { id: "iap_ids", channel: "all", label: "$199 mağaza içi ürün (IAP) kimlikleri tanımlı", ok: iapOk },
      { id: "store_meta", channel: "all", label: "Mağaza vitrin açıklamaları ve anahtar kelimeler", ok: metaOk },
      { id: "screenshots", channel: "all", label: "Store ekran görüntüleri (6.7\" iOS + Android)", ok: !!c.screenshotsReady },
      { id: "google_play_acct", channel: "googlePlay", label: "Google Play Console ($25) geliştirici hesabı hazır", ok: !!c.googlePlayAccountReady },
      { id: "apple_dev_acct", channel: "appStore", label: "Apple Developer Program ($99/yıl) ve Team ID", ok: !!c.appleDevAccountReady && String(c.appleTeamId || "").trim().length >= 6 }
    ];

    const readyCount = checks.filter((x) => x.ok).length;
    const totalCount = checks.length;
    const channelReady = (ch) => checks.filter((x) => x.channel === ch || x.channel === "all").every((x) => x.ok);

    return {
      checks,
      readyCount,
      totalCount,
      percent: Math.round((readyCount / totalCount) * 100),
      byChannel: {
        web: channelReady("web"),
        googlePlay: channelReady("googlePlay"),
        appStore: channelReady("appStore")
      }
    };
  }

  function buildReleaseFiles(c) {
    const pro = billing.proProductInfo ? billing.proProductInfo() : { priceUsdCents: c.priceUsdCents, credits: 2000 };
    const priceUsd = ((pro.priceUsdCents || c.priceUsdCents || 19900) / 100).toFixed(2);

    const capConfig = {
      appId: c.bundleId,
      appName: c.appName,
      webDir: "www",
      server: {
        url: site,
        cleartext: false
      },
      ios: {
        contentInset: "automatic"
      },
      android: {
        allowMixedContent: false
      }
    };

    const googlePlayTr = {
      defaultLanguage: "tr-TR",
      packageName: c.androidPackage,
      versionName: c.versionName,
      versionCode: c.versionCode,
      title: c.appName,
      shortDescription: c.shortDesc,
      fullDescription: c.fullDesc,
      category: c.category,
      privacyPolicyUrl: c.privacyUrl,
      accountDeletionUrl: c.accountDeletionUrl,
      supportEmail: c.supportEmail,
      inAppProducts: [
        {
          sku: c.playProductId,
          type: "one_time_product",
          defaultPriceUsd: priceUsd,
          title: "Gitmapp Pro — Ömür Boyu Lisans",
          benefits: ["Gitmapp Sahne modları", "Store Release Paketleyici", `${pro.credits} başlangıç kredisi`]
        }
      ]
    };

    const appStoreTr = {
      locale: "tr",
      bundleId: c.bundleId,
      teamId: c.appleTeamId || "<APPLE_TEAM_ID>",
      versionString: c.versionName,
      buildNumber: String(c.versionCode),
      name: c.appName,
      subtitle: c.subtitle,
      primaryCategory: c.category,
      contentRating: c.contentRating,
      keywords: c.keywords,
      supportUrl: c.supportUrl,
      privacyPolicyUrl: c.privacyUrl,
      termsOfUseUrl: c.termsUrl,
      inAppPurchases: [
        {
          productId: c.iosProductId,
          type: "Non-Consumable",
          referenceName: "Gitmapp Pro Lifetime $199",
          priceTierUsd: priceUsd
        }
      ]
    };

    const dataSafety = {
      collectsPersonalData: true,
      types: ["Name", "Email address", "Purchase history", "User-generated prompts and app drafts"],
      encryptedInTransit: true,
      accountDeletionAvailable: true,
      accountDeletionUrl: c.accountDeletionUrl,
      aiThirdPartyDisclosure: "AI prompts are processed by user-selected model providers solely to fulfill requested outputs."
    };

    const applePrivacy = {
      privacyPolicyUrl: c.privacyUrl,
      dataLinkedToUser: ["Email Address", "Name", "Purchase History"],
      dataUsedToTrackYou: []
    };

    const checklistMd = [
      `# ${c.appName} v${c.versionName} (${c.versionCode}) — Store Yayın Kontrol Listesi`,
      "",
      `- Fiyat Konumlandırması: **$${priceUsd} USD** (Ömür boyu lisans · ${pro.credits} kredi dahil)`,
      `- iOS Bundle ID: \`${c.bundleId}\` (IAP: \`${c.iosProductId}\`)`,
      `- Android Package ID: \`${c.androidPackage}\` (SKU: \`${c.playProductId}\`)`,
      `- Gizlilik: ${c.privacyUrl}`,
      `- Kullanım Koşulları: ${c.termsUrl}`,
      `- Destek: ${c.supportUrl} (${c.supportEmail})`,
      `- Hesap Silme (Zorunlu): ${c.accountDeletionUrl}`,
      "",
      "## App Store (Guideline 3.1.1 & 4.2.6) Notları",
      "1. Dijital kilidi açan uygulama içi satın alımlar iOS üzerinde Apple IAP (Non-Consumable) ile bağlanır.",
      "2. Hesap ve fatura yönetimi uygulama içinden Ayarlar > Faturalandırma üzerinden erişilebilir.",
      "3. Kullanıcı üretimi asistanlar veya web siteleri kullanıcı hesabıyla ilişkilendirilir.",
      "",
      "## Birim Ekonomi Özeti ($199 Satış Başında)",
      `- Web Direkt (Stripe): ~$${((computeEconomics(pro.priceUsdCents).webStripe.netCents) / 100).toFixed(2)} net (%${computeEconomics(pro.priceUsdCents).webStripe.netPercent})`,
      `- Small Business (%15 Store): $${((computeEconomics(pro.priceUsdCents).smallBusinessStore15.netCents) / 100).toFixed(2)} net (%85)`,
      `- Standart Mağaza (%30 Store): $${((computeEconomics(pro.priceUsdCents).standardStore30.netCents) / 100).toFixed(2)} net (%70)`
    ].join("\n");

    return {
      "capacitor.config.json": JSON.stringify(capConfig, null, 2),
      "store-metadata/google-play-tr.json": JSON.stringify(googlePlayTr, null, 2),
      "store-metadata/app-store-tr.json": JSON.stringify(appStoreTr, null, 2),
      "store-metadata/play-data-safety.json": JSON.stringify(dataSafety, null, 2),
      "store-metadata/apple-privacy-nutrition.json": JSON.stringify(applePrivacy, null, 2),
      "store-metadata/review-notes.txt": String(c.reviewNotes || ""),
      "store-metadata/RELEASE-CHECKLIST.md": checklistMd
    };
  }

  // ---------- Herkese Açık ----------
  route("GET", "/api/store-launch/public", () => {
    const c = readConfig();
    const pro = billing.proProductInfo ? billing.proProductInfo() : { priceUsdCents: c.priceUsdCents, credits: 2000, enabled: true };
    const r = computeReadiness(c);
    return {
      appName: c.appName,
      subtitle: c.subtitle,
      versionName: c.versionName,
      priceUsdCents: pro.priceUsdCents || c.priceUsdCents,
      credits: pro.credits,
      proEnabled: !!pro.enabled,
      supportEmail: c.supportEmail,
      legalUrls: {
        privacy: c.privacyUrl,
        terms: c.termsUrl,
        support: c.supportUrl,
        accountDeletion: c.accountDeletionUrl
      },
      channels: r.byChannel,
      economics: computeEconomics(pro.priceUsdCents || c.priceUsdCents)
    };
  });

  // ---------- Yönetici (/api/admin/ guard server.mjs tarafından uygulanır) ----------
  route("GET", "/api/admin/store-launch", () => {
    const config = readConfig();
    const pro = billing.proProductInfo ? billing.proProductInfo() : { priceUsdCents: config.priceUsdCents };
    return {
      config,
      pro,
      readiness: computeReadiness(config),
      economics: computeEconomics(pro.priceUsdCents || config.priceUsdCents)
    };
  });

  route("POST", "/api/admin/store-launch", ({ body }) => {
    const cur = readConfig();
    const next = { ...cur };
    const strFields = [
      ["appName", 60], ["subtitle", 100], ["category", 60], ["contentRating", 40],
      ["playProductId", 80], ["iosProductId", 100], ["supportEmail", 120],
      ["shortDesc", 220], ["fullDesc", 2000], ["keywords", 240],
      ["appleTeamId", 32], ["reviewNotes", 1500]
    ];
    for (const [k, max] of strFields) {
      if (typeof body[k] === "string") next[k] = body[k].trim().slice(0, max);
    }
    if (typeof body.bundleId === "string") {
      const v = body.bundleId.trim();
      need(PKG_RE.test(v), 400, "Geçersiz iOS Bundle ID (ör. com.gitmapp.app).");
      next.bundleId = v;
    }
    if (typeof body.androidPackage === "string") {
      const v = body.androidPackage.trim();
      need(PKG_RE.test(v), 400, "Geçersiz Android Package ID (ör. com.gitmapp.app).");
      next.androidPackage = v;
    }
    if (typeof body.versionName === "string") {
      const v = body.versionName.trim();
      need(/^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/i.test(v), 400, "Sürüm adı x.y.z biçiminde olmalı.");
      next.versionName = v;
    }
    if (body.versionCode != null) {
      const vc = Math.floor(+body.versionCode);
      need(Number.isFinite(vc) && vc >= 1 && vc <= 2000000000, 400, "Sürüm kodu (versionCode) geçersiz.");
      next.versionCode = vc;
    }
    if (body.priceUsdCents != null) {
      const pc = Math.round(+body.priceUsdCents);
      need(Number.isFinite(pc) && pc >= 100 && pc <= 10000000, 400, "Store fiyatı 1–100000 USD arasında olmalı.");
      next.priceUsdCents = pc;
    }
    for (const k of ["privacyUrl", "termsUrl", "supportUrl", "accountDeletionUrl"]) {
      if (typeof body[k] === "string") {
        const u = body[k].trim();
        need(SAFE_URL_RE.test(u), 400, k + " geçerli bir https:// veya /kurumsal/ adresi olmalı.");
        next[k] = u;
      }
    }
    if (next.supportEmail) {
      need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.supportEmail), 400, "Destek e-postası geçersiz.");
    }
    for (const k of ["googlePlayAccountReady", "appleDevAccountReady", "screenshotsReady"]) {
      if (typeof body[k] === "boolean") next[k] = body[k];
    }

    writeConfig(next);
    const pro = billing.proProductInfo ? billing.proProductInfo() : { priceUsdCents: next.priceUsdCents };
    return {
      ok: true,
      config: next,
      readiness: computeReadiness(next),
      economics: computeEconomics(pro.priceUsdCents || next.priceUsdCents)
    };
  });

  route("POST", "/api/admin/store-launch/package", ({ body, res, cors }) => {
    const config = readConfig();
    const files = buildReleaseFiles(config);
    const zip = packDeliveryFiles(files);
    if (body?.format === "json") {
      return {
        filename: "gitmapp-store-release.zip",
        size: zip.length,
        files: Object.keys(files),
        base64: zip.toString("base64")
      };
    }
    res.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="gitmapp-store-release.zip"',
      "X-Content-Type-Options": "nosniff",
      ...cors
    });
    res.end(zip);
    return null;
  });

  return {
    getConfig: readConfig,
    computeReadiness: () => computeReadiness(readConfig()),
    computeEconomics
  };
}
