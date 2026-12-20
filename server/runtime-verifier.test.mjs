import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  buildRuntimeRepairPrompt,
  findChromeBinary,
  shouldRunRuntimeVerify,
  verifyArtifactRuntime,
} from "./runtime-verifier.mjs";
import { artifactVerification } from "./task-lifecycle.mjs";

const HAS_CHROME = Boolean(findChromeBinary());

test("shouldRunRuntimeVerify ve buildRuntimeRepairPrompt mantığı", () => {
  assert.equal(shouldRunRuntimeVerify({ RUNTIME_VERIFY: "0" }, {}), false);
  assert.equal(shouldRunRuntimeVerify({ RUNTIME_VERIFY: "1" }, { runtimeVerify: false }), false);
  assert.equal(shouldRunRuntimeVerify({ NODE_TEST_CONTEXT: "child" }, {}), false);
  if (HAS_CHROME) {
    assert.equal(shouldRunRuntimeVerify({ RUNTIME_VERIFY: "1", NODE_TEST_CONTEXT: "child" }, {}), true);
    assert.equal(shouldRunRuntimeVerify({ NODE_TEST_CONTEXT: "child" }, { runtimeVerify: true }), true);
  }
  const prompt = buildRuntimeRepairPrompt({
    pageErrors: [{ message: "TypeError: Cannot read properties of null", line: 42 }],
    blankScreen: true,
  }, { kind: "app" });
  assert.match(prompt, /TypeError: Cannot read properties of null/);
  assert.match(prompt, /satır 42/);
  assert.match(prompt, /boş açıldı/i);
});

test("artifactVerification runtimeReport varken passed/failed döner, yokken not_run kalır", () => {
  const html = "<!doctype html><html><head><title>T</title></head><body><h1>Merhaba</h1><script>const x=1;</script></body></html>";
  const withoutRt = artifactVerification({ html });
  assert.equal(withoutRt.verification.status, "not_run");

  const withPass = artifactVerification({
    html,
    runtimeReport: { ran: true, passed: true, durationMs: 420, clickedCount: 1, issues: [] },
    runtimeRepair: { attempted: true, fixed: true },
  });
  assert.equal(withPass.verification.status, "passed");
  assert.match(withPass.verification.note, /otomatik onarıldı/i);

  const withFail = artifactVerification({
    html,
    runtimeReport: { ran: true, passed: false, durationMs: 390, issues: ["JS hatası: ReferenceError: boom"] },
  });
  assert.equal(withFail.verification.status, "failed");
  assert.equal(withFail.outcome, "needs_attention");
});

test("Headless Chrome: sağlıklı GitmappDB + GitmappAuth uygulaması hatasız geçer", { skip: !HAS_CHROME }, async () => {
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Sağlıklı Test</title></head><body>
    <h1>Hamilelik Takibi</h1>
    <button id="tabBtn" type="button">Tekmeler</button>
    <div id="out">Yükleniyor</div>
    <script>
      (async () => {
        const user = await window.GitmappAuth.register({ email: "anne@test.com", password: "Password123", name: "Elif" });
        const col = window.GitmappDB.privateCollection("my_kicks");
        await col.create({ count: 6 });
        const list = await col.list();
        document.getElementById("out").textContent = user.user.name + ": " + list.length;
        document.getElementById("tabBtn").addEventListener("click", () => {
          document.getElementById("out").textContent = "Sekme açıldı";
        });
      })();
    </script>
  </body></html>`;
  const report = await verifyArtifactRuntime(html, { kind: "app" });
  assert.equal(report.ran, true);
  assert.equal(report.passed, true);
  assert.deepEqual(report.pageErrors, []);
  assert.equal(report.blankScreen, false);
  assert.ok(report.clickedCount >= 1);
  assert.ok(report.dom.textLen > 5);
});

test("Headless Chrome: geçerli sözdizimli çalışma zamanı TypeError hatasını yakalar", { skip: !HAS_CHROME }, async () => {
  const html = `<!doctype html><html><head><title>Bozuk</title></head><body><h1>Test</h1>
    <script>
      const missing = document.querySelector("#olmayan-oge");
      missing.textContent = "Patlayacak";
    </script>
  </body></html>`;
  const report = await verifyArtifactRuntime(html, { kind: "app" });
  assert.equal(report.ran, true);
  assert.equal(report.passed, false);
  assert.ok(report.pageErrors.some((e) => /TypeError|Cannot set properties of null/i.test(e.message)));
});

test("Headless Chrome: boş ekranı (blankScreen) yakalar", { skip: !HAS_CHROME }, async () => {
  const html = `<!doctype html><html><head><title>Boş</title></head><body><div id="app">Merhaba</div><script>document.body.innerHTML="";</script></body></html>`;
  const report = await verifyArtifactRuntime(html, { kind: "app" });
  assert.equal(report.ran, true);
  assert.equal(report.passed, false);
  assert.equal(report.blankScreen, true);
});

test("gerçek sunucu (RUNTIME_VERIFY=1): /api/ai/generate çalışma zamanı hatasını yakalayıp otomatik onarır ve /api/ai/verify-runtime çalışır", { skip: !HAS_CHROME, timeout: 60000 }, async (t) => {
  const brokenHtml = `<!-- ÖZET:
İlk taslak hazır.
-->
<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Runtime Test</title></head><body><h1>Sayaç</h1><div id="val">0</div><button id="inc" type="button">Artır</button><script>
const v = undefinedFuncForRuntimeTest();
document.getElementById("val").textContent = String(v);
</script></body></html>`;
  const fixedHtml = `<!-- ÖZET:
Çalışma zamanı hatası düzeltildi.
-->
<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Runtime Test</title></head><body><h1>Sayaç</h1><div id="val">0</div><button id="inc" type="button">Artır</button><script>
let count = 0;
document.getElementById("inc").addEventListener("click", () => {
  count++;
  document.getElementById("val").textContent = String(count);
});
</script></body></html>`;

  let chatCalls = 0;
  const mockAi = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gpt-5.4-mini" }, { id: "gpt-5.4" }] });
    chatCalls++;
    const body = JSON.parse(raw || "{}");
    const isRepair = /çalışma zamanı|undefinedFuncForRuntimeTest|ReferenceError/i.test(JSON.stringify(body.messages || []));
    const content = isRepair ? fixedHtml : brokenHtml;
    json({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 80 } });
  });
  await new Promise((r) => mockAi.listen(0, "127.0.0.1", r));
  t.after(() => mockAi.close());

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-rtv-srv-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "rtv.sqlite"),
      HOST: "127.0.0.1",
      SITE_URL: "http://127.0.0.1",
      SECRET: "rtv-secret-key-0123456789abcdef0123456789",
      SIGNUP_CREDITS: "50",
      NODE_ENV: "test",
      RUNTIME_VERIFY: "1",
      AI_BASE: `http://127.0.0.1:${mockAi.address().port}/v1`,
      AI_KEY: "sk-proj-testfixture123456789",
      AI_MODEL: "gpt-5.4",
      AI_PROFILE_AUTO: "0",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + out)), 10000);
    const onData = (d) => {
      out += d.toString();
      if (out.includes(`:${port}`) || /dinliyor|hazır|listening/i.test(out)) { clearTimeout(timer); resolve(); }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + code + ": " + out)); });
  });

  const call = async (method, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}${p}`, {
      method,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };

  // Girişsiz /api/ai/verify-runtime 401
  assert.equal((await call("POST", "/api/ai/verify-runtime", { html: fixedHtml })).status, 401);

  const reg = await call("POST", "/api/auth/register", { email: "rtv@example.com", password: "Password123!", name: "RTV" });
  assert.equal(reg.status, 200);
  const tok = reg.data.token;

  // İsteğe bağlı doğrulama 200
  const onDemand = await call("POST", "/api/ai/verify-runtime", { html: fixedHtml, kind: "app" }, tok);
  assert.equal(onDemand.status, 200);
  assert.equal(onDemand.data.ran, true);
  assert.equal(onDemand.data.passed, true);
  assert.equal(onDemand.data.chromeAvailable, true);

  // Üretim -> Chrome hatayı yakalar -> 2. çağrıyla onarır -> tekrar Chrome'da doğrular
  const gen = await call("POST", "/api/ai/generate", { prompt: "Basit bir sayaç uygulaması yap", kind: "app", model: "gpt-5.4", modelLocked: true }, tok);
  assert.equal(gen.status, 200, JSON.stringify(gen.data?.error || ""));
  assert.ok(chatCalls >= 2, "Çalışma zamanı onarım çağrısı yapılmalı");
  assert.equal(gen.data.runtimeRepair?.attempted, true);
  assert.equal(gen.data.runtimeRepair?.fixed, true);
  assert.equal(gen.data.runtimeReport?.passed, true);
  assert.equal(gen.data.verification?.status, "passed");
  assert.ok(!gen.data.html.includes("undefinedFuncForRuntimeTest"));
});
