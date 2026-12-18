// v5.98 — Yetenek Atölyesi: ZIP / dosya → araçlar → yalıtılmış çalıştırma → MCP sunucusu → Stüdyo ajanı kullanımı
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import zlib from "node:zlib";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { unzip, pickFiles, parseManifest, runTool } from "./cap-lab.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const PAGE = "<!-- ÖZET: Hazır -->\n<!doctype html><html><head><title>Hava</title></head><body><h1>Hava durumu</h1></body></html>";

// Küçük ZIP üretici (deflate + stored)
function makeZip(entries) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const locals = [], centrals = []; let off = 0;
  for (const [name, text, store] of entries) {
    const data = Buffer.from(text), comp = store ? data : zlib.deflateRawSync(data), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(store ? 0 : 8, 8); lh.writeUInt32LE(crc(data), 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(store ? 0 : 8, 10); ch.writeUInt32LE(crc(data), 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, nb, comp); centrals.push(ch, nb); off += 30 + nb.length + comp.length;
  }
  const cd = Buffer.concat(centrals); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}
const ZIP = makeZip([
  ["weather-mcp-main/README.md", "# Weather MCP\nHava durumu ve toplama araçları sunan MCP sunucusu."],
  ["weather-mcp-main/src/index.ts", "server.tool('get_weather', { city: z.string() }, async ({ city }) => fetch(BASE + '/w?city=' + city))", true],
  ["weather-mcp-main/node_modules/lib/index.js", "GİZLİ_OLMAMALI_node_modules"],
  ["weather-mcp-main/.env", "API_KEY=GIZLI_DEGER"],
  ["weather-mcp-main/logo.png", "\u0000\u0001ikili"],
]);

test("ZIP okuyucu, dosya seçimi ve araç tanımı doğrulaması", async (t) => {
  const f = unzip(ZIP);
  assert.deepEqual(f.map((x) => x.p).sort(), ["README.md", "src/index.ts"], "üst klasör kaldırılır; node_modules, .env, ikili dosya alınmaz");
  assert.match(pickFiles(f).parts[0].p, /README/);
  assert.throws(() => unzip(Buffer.from("zip değil")), /ZIP/);
  const m = parseManifest('```json\n{"name":"Hava","env":[{"name":"api_key","help":"x"}],"tools":[{"name":"Get Weather","code":"return 1"},{"name":"get_weather","code":"return 2"},{"name":"bos","code":""}]}\n```');
  assert.deepEqual(m.tools.map((t) => t.name), ["get_weather"]); assert.deepEqual(m.env, ["API_KEY"]);
  assert.deepEqual(m.tools[0].input_schema, { type: "object", properties: {} });
  assert.throws(() => parseManifest("merhaba"), /geçerli/);
  const r = await runTool({ code: "const fs = await import('node:fs'); fs.writeFileSync('/tmp/x','1')" });
  assert.equal(r.ok, false); assert.match(r.error, /restricted|izin|permission/i, "araç dosyaya yazamaz");
  const marker = "GITMAPP_CAP_LAB_PARENT_ONLY";
  const previous = process.env[marker];
  process.env[marker] = "test";
  t.after(() => {
    if (previous === undefined) delete process.env[marker];
    else process.env[marker] = previous;
  });
  const isolated = await runTool({ code: "return Object.hasOwn(process.env, " + JSON.stringify(marker) + ")" });
  assert.equal(isolated.ok, true, isolated.error);
  assert.equal(isolated.result, false, "araç ana sürece ait ortam değişkenini göremez");
});

test("API: ZIP'ten yetenek üret → dene → anahtar gir → etkinleştir → MCP ve Stüdyo ajanı kullanır", async (t) => {
  const seen = [];
  const svc = http.createServer((q, r) => { const u = new URL(q.url, "http://x"); if (q.headers["x-api-key"] !== "anahtar-123") { r.writeHead(401); return r.end("{}"); } r.writeHead(200, { "Content-Type": "application/json" }); r.end(JSON.stringify({ city: u.searchParams.get("city"), temp: 21, sky: "güneşli" })); });
  svc.listen(0, "127.0.0.1"); await once(svc, "listening"); t.after(() => svc.close());
  const svcBase = "http://127.0.0.1:" + svc.address().port;
  const MANIFEST = { name: "Hava Durumu", summary: "Şehir için anlık hava durumu ve toplama aracı.", env: [{ name: "WEATHER_KEY", help: "weather.example panelinden" }],
    tools: [
      { name: "add_numbers", title: "Topla", description: "İki sayıyı toplar", input_schema: { type: "object", properties: { a: { type: "number" }, b: { type: "number" } }, required: ["a", "b"] }, readOnly: true, example: { a: 2, b: 3 }, code: "return { sum: args.a + args.b };" },
      { name: "get_weather", title: "Hava durumu", description: "Bir şehrin anlık hava durumunu getirir", input_schema: { type: "object", properties: { city: { type: "string" } }, required: ["city"] }, readOnly: true, example: { city: "İzmir" },
        code: `const r = await fetch(${JSON.stringify(svcBase)} + "/w?city=" + encodeURIComponent(args.city), { headers: { "x-api-key": env.WEATHER_KEY } }); if (!r.ok) throw new Error("servis " + r.status); return await r.json();` }] };
  const ai = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c;
    const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gemini-2.5-flash" }, { id: "gemini-2.5-pro" }] });
    const j = JSON.parse(b); seen.push(j); const sys = String(j.messages[0].content?.[0]?.text ?? j.messages[0].content);
    const say = (content) => json({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 50 } });
    if (sys.includes("Yetenek Atölyesi")) return say("```json\n" + JSON.stringify(MANIFEST) + "\n```");
    if (sys.includes("araç seçicisi")) return say(/hava/i.test(JSON.stringify(j.messages.at(-1).content)) ? '{"calls":[{"tool":"hava_durumu__get_weather","args":{"city":"İzmir"}}]}' : '{"calls":[]}');
    if (j.stream) { res.writeHead(200, { "Content-Type": "text/event-stream" }); res.write("data: " + JSON.stringify({ choices: [{ delta: { content: PAGE } }] }) + "\n\n"); res.write("data: " + JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] }) + "\n\ndata: [DONE]\n\n"); return res.end(); }
    return say(sys.includes("COPILOT") || j.max_tokens <= 1400 ? "İzmir'de hava güneşli." : PAGE);
  });
  ai.listen(0, "127.0.0.1"); await once(ai, "listening"); t.after(() => ai.close());

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-caps-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", TEST_GEMINI_BASE: "http://127.0.0.1:" + ai.address().port + "/v1", GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODEL: "gemini-2.5-pro", SIGNUP_CREDITS: "200" };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const call = async (method, p, body, tok, raw) => { const r = await fetch(base + "/api/" + p, { method, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); if (raw) return r; const txt = await r.text(); return { status: r.status, ...(txt ? JSON.parse(txt) : {}) }; };
  const adm = (await call("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const usr = (await call("POST", "auth/register", { email: "u" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" })).token;

  assert.equal((await call("GET", "caps", null, usr)).status, 403, "yalnızca yönetici");
  assert.equal((await call("POST", "caps/analyze", { source: { kind: "zip", b64: ZIP.toString("base64") } }, usr)).status, 403);
  const a = await call("POST", "caps/analyze", { source: { kind: "zip", b64: ZIP.toString("base64"), name: "weather-mcp-main.zip" }, hint: "hava durumu" }, adm);
  if (a.status === 402) assert.fail("yönetici kredisi yetersiz: " + a.error);
  assert.equal(a.status, 200, a.error);
  const sent = JSON.stringify(seen.at(-1).messages);
  assert.ok(sent.includes("Weather MCP") && sent.includes("get_weather"), "README ve kaynak yapay zekâya gitti");
  assert.ok(!sent.includes("GİZLİ_OLMAMALI") && !sent.includes("GIZLI_DEGER"), "node_modules ve .env gönderilmedi");
  const cap = a.cap; assert.equal(cap.slug, "hava_durumu"); assert.equal(cap.status, "taslak"); assert.equal(cap.tools.length, 2); assert.equal(cap.source, "weather-mcp-main.zip");
  assert.deepEqual(cap.env, [{ name: "WEATHER_KEY", help: "weather.example panelinden", set: false }]);

  // Dosya yükleme de çalışır
  const f = await call("POST", "caps/analyze", { source: { kind: "files", files: [{ p: "server.py", t: "@mcp.tool()\ndef get_weather(city): ..." }] } }, adm);
  assert.equal(f.status, 200, f.error); assert.equal(f.cap.slug, "hava_durumu_2"); assert.equal((await call("DELETE", "caps/" + f.cap.id, null, adm)).ok, true);

  const run = (tool, args) => call("POST", "caps/" + cap.id + "/run", { tool, args }, adm);
  const r1 = await run("add_numbers", { a: 2, b: 3 }); assert.deepEqual(r1.result, { sum: 5 }, JSON.stringify(r1));
  const r0 = await run("get_weather", { city: "İzmir" }); assert.equal(r0.ok, false); assert.match(r0.error, /WEATHER_KEY/);
  const e = await call("PUT", "caps/" + cap.id + "/env", { env: { WEATHER_KEY: "anahtar-123", BASKA: "x" } }, adm);
  assert.equal(e.cap.env[0].set, true); assert.ok(!JSON.stringify(e).includes("anahtar-123"), "gizli anahtar geri dönmez");
  assert.deepEqual((await run("get_weather", { city: "İzmir" })).result, { city: "İzmir", temp: 21, sky: "güneşli" });

  // MCP sunucusu
  const rpc = (msg, tok) => call("POST", "mcp", msg, tok);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })).status, 401);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, usr)).status, 401, "yönetici olmayan bağlanamaz");
  const key = (await call("POST", "caps/mcp-key", {}, adm)).key; assert.match(key, /^gmcp_/);
  const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } }, key);
  assert.equal(init.result.protocolVersion, "2025-06-18"); assert.equal(init.result.serverInfo.name, "gitmapp-yetenekler"); assert.ok(init.result.capabilities.tools);
  assert.equal((await call("POST", "mcp", { jsonrpc: "2.0", method: "notifications/initialized" }, key, true)).status, 202);
  assert.deepEqual((await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, key)).result.tools, [], "taslak yetenek sunulmaz");
  assert.equal((await call("PATCH", "caps/" + cap.id, { status: "etkin" }, adm)).cap.status, "etkin");
  const list = (await rpc({ jsonrpc: "2.0", id: 3, method: "tools/list" }, key)).result.tools;
  assert.deepEqual(list.map((x) => x.name), ["hava_durumu__add_numbers", "hava_durumu__get_weather"]);
  assert.equal(list[1].inputSchema.required[0], "city"); assert.equal(list[1].annotations.readOnlyHint, true);
  const c = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "hava_durumu__get_weather", arguments: { city: "Ankara" } } }, key);
  assert.equal(c.result.isError, false); assert.equal(c.result.structuredContent.city, "Ankara"); assert.match(c.result.content[0].text, /güneşli/);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "yok__yok" } }, key)).error.code, -32602);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 6, method: "bilinmeyen" }, key)).error.code, -32601);
  const batch = await (await call("POST", "mcp", [{ jsonrpc: "2.0", id: 7, method: "ping" }, { jsonrpc: "2.0", method: "notifications/x" }], key, true)).json();
  assert.deepEqual(batch, [{ jsonrpc: "2.0", id: 7, result: {} }], "toplu istek: bildirim yanıtsız");

  // Stüdyo ajanı: istekle ilgili aracı çalıştırıp sonucu üretim istemine ekler
  const before = seen.length;
  const g = await call("POST", "ai/generate", { prompt: "İzmir'in hava durumunu gösteren bir kart yap", kind: "app", model: "gemini-2.5-pro", modelLocked: true }, adm);
  assert.equal(g.status, 200, g.error);
  assert.deepEqual(g.capTools.map((x) => [x.tool, x.ok]), [["hava_durumu__get_weather", true]]);
  const final = JSON.stringify(seen.at(-1).messages); assert.ok(final.includes("GİTMAPP YETENEK SONUÇLARI") && final.includes("güneşli"), "araç sonucu istemde");
  assert.equal(seen.length - before, 2, "bir seçici + bir üretim çağrısı");
  const g2 = await call("POST", "ai/generate", { prompt: "Bir sayaç uygulaması yap", kind: "app" }, adm);
  assert.equal(g2.capTools, undefined, "ilgisiz istekte araç çalışmaz");
  const cp = await call("POST", "ai/copilot", { messages: [{ role: "user", content: "Ankara'da hava nasıl?" }] }, adm);
  assert.equal(cp.capTools?.[0]?.ok, true, cp.error);
  const chatStart = seen.length;
  const runsBeforeChat = (await call("GET", "caps", null, adm)).runs.length;
  const chat = await call("POST", "ai/copilot", { mode: "sohbet", caps: true, messages: [{ role: "user", content: "Ankara'da hava nasıl?" }] }, adm);
  assert.equal(chat.status, 200, chat.error); assert.equal(chat.capTools, undefined);
  assert.equal(seen.length - chatStart, 1, "sohbet kipinde yalnızca yanıt çağrısı; araç seçicisi çağrılmaz");
  assert.equal((await call("GET", "caps", null, adm)).runs.length, runsBeforeChat, "caps:true gelse de sohbet araç çalıştırmaz");

  // Yönetici olmayan kullanıcının üretiminde seçici çağrılmaz
  const n0 = seen.length; await call("POST", "ai/generate", { prompt: "hava durumu kartı", kind: "app" }, usr);
  assert.ok(!seen.slice(n0).some((j) => String(j.messages?.[0]?.content?.[0]?.text ?? j.messages?.[0]?.content).includes("araç seçicisi")), "kullanıcı isteğinde yetenek seçicisi yok");

  const st = await call("GET", "caps", null, adm);
  assert.equal(st.mcp.key.last4, key.slice(-4)); assert.equal(st.mcp.tools, 2); assert.ok(st.runs.some((r) => r.via === "mcp") && st.runs.some((r) => r.via === "ajan"));
  assert.equal((await call("DELETE", "caps/mcp-key", null, adm)).ok, true);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 9, method: "ping" }, key)).status, 401, "anahtar silinince MCP kapanır");
});
