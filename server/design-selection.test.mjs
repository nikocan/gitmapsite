import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

test("Seçili öğe gerçek tasarım uç noktasından modele ulaşır; geçersiz öneri ve sağlayıcı hatası çıktıya veya krediye uygulanmaz", async t => {
  const received = [];
  let status = 200;
  let proposal = { text: "Yeni başlık", color: "#123456", fontSize: 28 };
  const provider = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }));
    let raw = "";
    for await (const chunk of req) raw += chunk;
    received.push(JSON.parse(raw));
    res.statusCode = status;
    res.end(JSON.stringify(status === 200
      ? { choices: [{ message: { content: typeof proposal === "string" ? proposal : JSON.stringify(proposal) } }], usage: { prompt_tokens: 8, completion_tokens: 12, total_tokens: 20 } }
      : { error: { message: "Yerel sağlayıcı test hatası" } }));
  });
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  t.after(() => provider.close());
  const dir = await mkdtemp(join(tmpdir(), "gitmapp-design-selection-"));
  const server = spawn(process.execPath, [fileURLToPath(new URL("server.mjs", import.meta.url))], {
    env: { ...process.env, DB_PATH: join(dir, "db"), PORT: "0", SECRET: randomBytes(32).toString("hex"),
      ADMIN_EMAIL: "", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", SIGNUP_CREDITS: "200",
      TEST_GEMINI_BASE: "http://127.0.0.1:" + provider.address().port, GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODEL: "gemini-2.5-flash", AI_MODELS: "gemini-2.5-flash",
      AI_PROFILE_AUTO: "0", AI_FALLBACKS: "", HOSTINGER_AI_KEY: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "", DEEPSEEK_API_KEY: "", MAIL_HOST: "", MAIL_KEY: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const end = once(server, "exit");
      server.kill();
      await end;
    }
    await rm(dir, { recursive: true, force: true });
  });
  const [start] = await once(server.stdout, "data");
  const base = "http://127.0.0.1:" + start.toString().match(/API :(\d+)/)[1];
  let token;
  async function call(path, body) {
    const response = await fetch(base + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, ...(await response.json()) };
  }
  const account = await call("auth/register", { email: "designer@example.test", password: "local-design-test" });
  assert.equal(account.status, 200);
  token = account.token;
  const task = {
    prompt: "Seçili başlığı Yeni başlık olarak değiştir ve 28 piksel yap", model: "gemini-2.5-flash", tag: "h1", label: "Eski başlık", leaf: true,
    current: { text: "Eski başlık", fontSize: 20, color: "#222222" },
    projectContext: { proje: "Forma", dal: "tasarim", secili: { metin: "Eski başlık", etiket: "h1" }, cihaz: "390" },
  };
  const changed = await call("ai/design", task);
  assert.equal(changed.status, 200);
  assert.deepEqual(changed.values, { text: "Yeni başlık", color: "#123456", fontSize: 28 });
  const sent = received.at(-1).messages.at(-1).content;
  assert.ok(sent.includes(JSON.stringify(task.projectContext)), "proje, dal ve seçili öğe modelin bağlamında kalır");
  const payload = JSON.parse(sent.slice(sent.indexOf('{"target":')));
  assert.deepEqual(JSON.parse(payload.target.current), task.current);
  assert.equal(payload.target.tag, "h1");
  assert.equal(payload.target.label, "Eski başlık");
  assert.equal(payload.prompt, task.prompt);
  assert.equal(changed.credits, account.user.credits - changed.spent);

  proposal = { borderWidth: 0, borderStyle: "none", boxShadow: "none", backgroundColor: "transparent", borderRadius: 0 };
  const frameless = await call("ai/design", { ...task, prompt: "İkon dolgusuz, çerçevesiz ve gölgesiz olsun", tag: "button", leaf: false });
  assert.equal(frameless.status, 200);
  assert.deepEqual(frameless.values, proposal, "çerçeve/gölge kaldırma ve saydamlık modelden uygulama yanıtına kayıpsız taşınır");
  assert.match(received.at(-1).messages[0].content, /son açık isteği > projeye açıkça kaydedilmiş tasarım tercihi/);
  assert.match(received.at(-1).messages[0].content, /Klavye odağını kaldırma/);
  assert.equal((await call("design-skills")).skills.filter(skill => skill.personal).length, 0, "tek seferlik düzenleme hesaba kalıcı tercih yazmaz");

  proposal = { borderWidth: 2, borderStyle: "dashed", borderColor: "#123456", boxShadow: "0 0 24px rgba(255, 255, 255, 0.24)" };
  const restyled = await call("ai/design", { ...task, prompt: "Bu kez kesik çizgili çerçeve ve parlak gölge ekle", tag: "figure", leaf: false });
  assert.equal(restyled.status, 200);
  assert.deepEqual(restyled.values, proposal, "çerçevesiz seçimi sonraki görünüm değişikliğini engellemez");

  const redesign = {
    prompt: "Çerçeveleri kaldır, köşeler sıfır olsun ve temayı mavi yap", model: "gemini-2.5-flash", kind: "site",
    html: "<!DOCTYPE html><html><body><h1>Vitrin</h1></body></html>", tokens: "--radius:16px;--accent:#cc0000",
    design: { name: "Kırmızı kartlar", palette: { bg: "#ffffff", sf: "#eeeeee", pr: "#cc0000", tx: "#111111" }, radius: 16, blueprint: "Çerçeveli kart ızgarası" },
    settings: { instructions: "Kırmızı çerçeveli kartları kullan" },
    projectContext: { constraints: ["Kartlar çerçeveli olsun"] }
  };
  proposal = "<!DOCTYPE html><html><body><h1>Yeni vitrin</h1></body></html>";
  assert.equal((await call("ai/generate", redesign)).status, 200);
  let composed = received.at(-1).messages;
  assert.match(composed[0].content, /tasarım kilidi değildir/);
  assert.match(composed[0].content, /son açık tasarım isteği önceliklidir/);
  assert.doesNotMatch(composed[0].content, /tutarlılık zorunlu|bu yerleşime sadık kal, bölümleri atlama|yeni renk ya da yazı tipi uydurma/);
  assert.match(composed.at(-1).content, /İstenen değişiklik: Çerçeveleri kaldır/);
  proposal = "1. Çerçeveleri kaldır ve istenen renkleri uygula.";
  assert.equal((await call("ai/plan", redesign)).status, 200);
  composed = received.at(-1).messages;
  assert.match(composed[0].content, /son açık isteği > projeye açıkça kaydedilmiş tasarım tercihi/);
  assert.doesNotMatch(composed[0].content, /bu yerleşime sadık kal, bölümleri atlama/);

  proposal = { text: "Alt öğeleri sil", gap: 8, fontSize: 1000, padding: "12", backgroundColor: "url(javascript:alert(1))", borderWidth: 25, borderStyle: "solid;background:red", borderColor: "var(--unsafe)", boxShadow: "url(https://invalid.test/track)", outline: "none", html: "<script>alert(1)</script>", onclick: "alert(1)" };
  const container = await call("ai/design", { ...task, tag: "nav", leaf: false, current: { gap: 16 } });
  assert.equal(container.status, 200);
  assert.deepEqual(container.values, { gap: 8 }, "kapsayıcı metni ve çalıştırılabilir/kuralsız özellikler modele rağmen uygulanamaz");

  const credits = (await call("auth/me")).user.credits;
  for (const invalid of ["JSON olmayan yanıt", { html: "<h1>Yanlış biçim</h1>" }]) {
    proposal = invalid;
    const rejected = await call("ai/design", task);
    assert.equal(rejected.status, 502);
    assert.equal(rejected.values, undefined);
    assert.equal((await call("auth/me")).user.credits, credits, "uygulanabilir sonuç yoksa hesap kredisi korunur");
  }
  status = 503;
  const unavailable = await call("ai/design", task);
  assert.equal(unavailable.status, 502);
  assert.equal(unavailable.values, undefined);
  assert.equal((await call("auth/me")).user.credits, credits, "sağlayıcı hatası hesap kredisini değiştirmez");
});
