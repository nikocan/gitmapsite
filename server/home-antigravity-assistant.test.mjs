import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

test("canlı HTTP akışı: autopilot QR/bağlantı, cookie oturumu, çıkış, kimlik+şifre ve Google OAuth ile geri bağlanma", async (t) => {
  let googleProfile = {
    sub: "goog-owner-sub-1",
    email: "sahip@gitmapp.test",
    email_verified: true,
    name: "Ayşe Sahip",
  };
  const mockGoogle = http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (req.method === "POST" && u.pathname === "/token") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ access_token: "mock-google-access-token" }));
      return;
    }
    if (req.method === "GET" && u.pathname === "/userinfo") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(googleProfile));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => mockGoogle.listen(0, "127.0.0.1", resolve));
  const googleBase = `http://127.0.0.1:${mockGoogle.address().port}`;

  const dir = mkdtempSync(join(tmpdir(), "gm-home-assistant-e2e-"));
  const env = {
    ...process.env,
    DB_PATH: join(dir, "test.db"),
    PORT: "0",
    SECRET: randomBytes(32).toString("hex"),
    GOOGLE_CLIENT_ID: "test-google-client-id",
    GOOGLE_CLIENT_SECRET: "test-google-client-secret",
    TEST_GOOGLE_OAUTH: `${googleBase}/token`,
    TEST_GOOGLE_USERINFO: `${googleBase}/userinfo`,
    MAIL_OUTBOX_DIR: join(dir, "mail"),
  };

  const proc = spawn(process.execPath, ["server/server.mjs"], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  proc.stderr.on("data", (d) => { stderr += d.toString(); });
  t.after(() => {
    proc.kill("SIGTERM");
    mockGoogle.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const base = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + stderr)), 10000);
    proc.stdout.on("data", (d) => {
      out += d.toString();
      const m = out.match(/Gitmapp API :(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve("http://127.0.0.1:" + m[1]);
      }
    });
  });

  // 1) Gitmapp hesabı oluştur
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "sahip@gitmapp.test",
      password: "GitmappSifre!2026",
      name: "Ayşe Sahip",
    }),
  });
  assert.equal(regRes.status, 200);
  const reg = await regRes.json();
  assert.ok(reg.token && reg.user?.id);

  // 2) Autopilot ile kişisel asistan oluştur
  const autoRes = await fetch(`${base}/api/dot-factory/autopilot`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${reg.token}`,
    },
    body: JSON.stringify({
      goal: "Her sabah acil maillerimi ve önceliklerimi özetle",
      name: "Antigravity Test Asistanı",
      wallpaper: "apple-gece",
      platformStyle: "apple",
    }),
  });
  assert.equal(autoRes.status, 200);
  const autoJson = await autoRes.json();
  assert.equal(autoJson.ok, true);
  assert.ok(String(autoJson.bundle?.qrSvg || "").includes("<svg"));
  assert.ok(String(autoJson.bundle?.standaloneAppUrl || "").includes("/api/dot-factory/agents/"));
  assert.equal(autoJson.ownerHint?.userId, reg.user.id);
  assert.equal(autoJson.ownerHint?.email, "sahip@gitmapp.test");

  const agentId = autoJson.agent.id;
  const standaloneUrlObj = new URL(autoJson.bundle.standaloneAppUrl);
  const appPathWithTok = `${standaloneUrlObj.pathname}${standaloneUrlObj.search}`;

  // 3) QR/Paylaşım bağlantısı cookie oturumu yazar ve hesap menüsünü içerir
  const firstOpen = await fetch(`${base}${appPathWithTok}`, { redirect: "manual" });
  assert.equal(firstOpen.status, 200);
  const setCookie1 = firstOpen.headers.get("set-cookie") || "";
  assert.ok(setCookie1.startsWith(`gm_as_${agentId}=`), `Beklenen cookie bulunamadı: ${setCookie1}`);
  assert.ok(setCookie1.includes("HttpOnly"));
  const cookie1 = setCookie1.split(";")[0];
  const appHtml1 = await firstOpen.text();
  assert.ok(appHtml1.includes("Antigravity Test Asistanı"));
  assert.ok(appHtml1.includes("history.replaceState"));
  assert.ok(appHtml1.includes('id="accountBtn"'));

  // 4) Cookie ile token olmadan tekrar açılır
  const cleanOpen = await fetch(`${base}/api/dot-factory/agents/${encodeURIComponent(agentId)}/app`, {
    headers: { Cookie: cookie1 },
  });
  assert.equal(cleanOpen.status, 200);
  assert.ok((await cleanOpen.text()).includes("Antigravity Test Asistanı"));

  // 5) Çıkış yap -> temiz cookie ve sızdırmayan Login ekranı
  const logoutRes = await fetch(`${base}/api/dot-factory/mobile/${encodeURIComponent(agentId)}/logout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie1,
    },
    body: JSON.stringify({ all: false }),
  });
  assert.equal(logoutRes.status, 200);
  assert.ok((logoutRes.headers.get("set-cookie") || "").includes("Max-Age=0"));

  const loggedOutPage = await fetch(`${base}/api/dot-factory/agents/${encodeURIComponent(agentId)}/app`, {
    headers: { Cookie: cookie1 },
  });
  assert.equal(loggedOutPage.status, 200);
  const loginHtml = await loggedOutPage.text();
  assert.ok(loginHtml.includes("Asistan Girişi"));
  assert.ok(loginHtml.includes("Asistana giriş yap"));
  assert.ok(loginHtml.includes("Google ile devam et"));
  assert.doesNotMatch(loginHtml, /Antigravity Test Asistanı/);

  // 6) Kullanıcı kimliği (reg.user.id) + Gitmapp şifresiyle giriş
  const idLogin = await fetch(`${base}/api/dot-factory/mobile/${encodeURIComponent(agentId)}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: reg.user.id,
      password: "GitmappSifre!2026",
    }),
  });
  assert.equal(idLogin.status, 200);
  const idCookie = (idLogin.headers.get("set-cookie") || "").split(";")[0];
  assert.ok(idCookie.startsWith(`gm_as_${agentId}=`));

  const afterIdLogin = await fetch(`${base}/api/dot-factory/agents/${encodeURIComponent(agentId)}/app`, {
    headers: { Cookie: idCookie },
  });
  assert.equal(afterIdLogin.status, 200);
  assert.ok((await afterIdLogin.text()).includes("Antigravity Test Asistanı"));

  // 7) Google OAuth ?agent=<id> akışı: doğru sahip 302 + cookie, yabancı hesap err=yetkisiz
  const gStart = await fetch(`${base}/api/auth/oauth/google/start?agent=${encodeURIComponent(agentId)}`, {
    redirect: "manual",
  });
  assert.equal(gStart.status, 302);
  const gLoc = new URL(gStart.headers.get("location"));
  const state = gLoc.searchParams.get("state");
  assert.ok(state);

  const gCbOk = await fetch(
    `${base}/api/auth/oauth/google/callback?state=${encodeURIComponent(state)}&code=ok-code`,
    { redirect: "manual" }
  );
  assert.equal(gCbOk.status, 302);
  const gSetCookie = gCbOk.headers.get("set-cookie") || "";
  assert.ok(gSetCookie.startsWith(`gm_as_${agentId}=`));
  assert.ok((gCbOk.headers.get("location") || "").endsWith(`/api/dot-factory/agents/${encodeURIComponent(agentId)}/app`));

  const gCookie = gSetCookie.split(";")[0];
  const afterGoogle = await fetch(`${base}/api/dot-factory/agents/${encodeURIComponent(agentId)}/app`, {
    headers: { Cookie: gCookie },
  });
  assert.equal(afterGoogle.status, 200);
  assert.ok((await afterGoogle.text()).includes("Antigravity Test Asistanı"));

  // Yabancı Google hesabı reddedilmeli
  googleProfile = {
    sub: "goog-stranger-sub-9",
    email: "yabanci@gitmapp.test",
    email_verified: true,
    name: "Yabancı",
  };
  const gStart2 = await fetch(`${base}/api/auth/oauth/google/start?agent=${encodeURIComponent(agentId)}`, {
    redirect: "manual",
  });
  const state2 = new URL(gStart2.headers.get("location")).searchParams.get("state");
  const gCbReject = await fetch(
    `${base}/api/auth/oauth/google/callback?state=${encodeURIComponent(state2)}&code=stranger-code`,
    { redirect: "manual" }
  );
  assert.equal(gCbReject.status, 302);
  assert.ok((gCbReject.headers.get("location") || "").includes("err=yetkisiz"));
  assert.equal(gCbReject.headers.get("set-cookie"), null);
});

test("statik kontroller: v9.17.0 sözdizimi, kural uygunluğu ve Antigravity sadeleştirme", async () => {
  const [idx, creatorJs, creatorCss, home3d, pages, welcome] = await Promise.all([
    readFile(new URL("../index.html", import.meta.url), "utf8"),
    readFile(new URL("../spectrum/assistant-creator.js", import.meta.url), "utf8"),
    readFile(new URL("../spectrum/assistant-creator.css", import.meta.url), "utf8"),
    readFile(new URL("../spectrum/home-3d.js", import.meta.url), "utf8"),
    readFile(new URL("../spectrum/seven-pages.js", import.meta.url), "utf8"),
    readFile(new URL("../spectrum/welcome-auth.js", import.meta.url), "utf8"),
  ]);

  // Sözdizimi kontrolü
  for (const [label, src] of [
    ["assistant-creator.js", creatorJs],
    ["home-3d.js", home3d],
    ["seven-pages.js", pages],
    ["welcome-auth.js", welcome],
  ]) {
    new Function(src);
    assert.ok(src.length > 0, label);
  }

  // Yan vurgu çizgisi yok
  assert.doesNotMatch(creatorCss, /border-(?:left|inline-start)\s*:/i);

  // Sürüm & index bağları
  assert.match(idx, /const VERSION="9\.(?:1[89]|[2-9]\d)\.\d+";/);
  assert.match(idx, /href="spectrum\/assistant-creator\.css\?v=9\.(?:1[89]|[2-9]\d)\.\d+"/);
  assert.match(idx, /src="spectrum\/assistant-creator\.js\?v=9\.(?:1[89]|[2-9]\d)\.\d+"/);
  assert.ok(idx.includes("<${AssistantCreatorModal}"));

  // Giriş sayfası sadeleştirmeleri
  const heroPart = pages.slice(0, pages.indexOf("<${SevenGallery}"));
  assert.doesNotMatch(heroPart, /ag-welcome-eyebrow|ag-welcome-sub|HomeAssistantStarterBar|HomeSahneBar|gm-home-guide-hint/);
  assert.ok(heroPart.includes("Asistan Oluştur"));
  assert.ok(pages.includes("HomeQuickDock"));
  assert.ok(pages.includes("Kullanıcı kimliği:"));
});
