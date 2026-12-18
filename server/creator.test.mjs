import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID, createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
async function listen(handler) { const s = http.createServer(handler); s.listen(0, "127.0.0.1"); await once(s, "listening"); return { base: "http://127.0.0.1:" + s.address().port, close: () => s.close() }; }
test("kreatör: içerik üretimi, yorum yanıtları, takvim ve imzalı webhook ile otomatik gönderim", async (t) => {
  const aiOut = { baslik: "Kahve", kanca: "Bu kahveyi denemeden geçme", metinler: { instagram: "IG metni <script>", x: "X metni" }, etiketler: ["kahve", "#latte"], cta: "Kaydet", gorsel_istem: "cinematic coffee", video_senaryo: [{ sn: "0-2", sahne: "fincan", ses: "merhaba" }], zaman: "Salı 19:30", fikirler: ["a", "b"] };
  let lastInput;
  const ai = await listen(async (req, res) => { let b = ""; for await (const c of req) b += c; const j = b ? JSON.parse(b) : {};
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "gemini-2.5-pro" }] }));
    lastInput = JSON.stringify(j.messages);
    const isReply = JSON.stringify(j.messages).includes("topluluk yöneticisi");
    res.end(JSON.stringify({ choices: [{ message: { content: isReply ? JSON.stringify({ yanitlar: [{ i: 0, tur: "soru", duygu: "nötr", oncelik: 1, yanit: "Hafta içi 9-18 açığız", not: "" }, { i: 9, yanit: "geçersiz" }], ozet: "Saat soruluyor" }) : "İşte: " + JSON.stringify(aiOut) } }], usage: { total_tokens: 100 } })); });
  const hits = [];
  const hook = await listen(async (req, res) => { let b = ""; for await (const c of req) b += c; hits.push({ body: b, sig: req.headers["x-gitmapp-signature"] }); res.writeHead(200); res.end("ok"); });
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-cr-"));
  const secret = randomBytes(32).toString("hex");
  const child = spawn(process.execPath, [server], { env: { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: secret, API_URL: "https://api.gitmapp.test", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", TEST_GEMINI_BASE: ai.base, GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODELS: "gemini-2.5-pro", AI_MODEL: "gemini-2.5-pro", CREATOR_ALLOW_LOCAL: "1", CREATOR_TICK_MS: "300" }, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { ai.close(); hook.close(); if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => { const r = await fetch("http://127.0.0.1:" + port + "/api/" + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, headers: r.headers, ...(await r.json()) }; };
  assert.equal((await req("POST", "creator/compose", { topic: "kahve" })).status, 401);
  const u = await req("POST", "auth/register", { email: "cr@example.test", password: randomBytes(12).toString("hex"), name: "C" });
  const tok = u.token;
  const c = await req("POST", "creator/compose", { topic: "yeni latte", platforms: ["instagram", "x", "bogus"], brand: { ad: "Kafe" } }, tok);
  assert.equal(c.status, 200, JSON.stringify(c));
  assert.deepEqual(Object.keys(c.metinler), ["instagram", "x"]);
  assert.doesNotMatch(c.metinler.instagram, /</);
  assert.deepEqual(c.etiketler, ["#kahve", "#latte"]);
  assert.ok(c.spent >= 1);
  const revision = await req("POST", "creator/compose", {topic:"yeni latte", platforms:["instagram"],
    revision:{request:"Girişi kısalt",previous:{...c,metinler:{instagram:"Elle yazdığım giriş",x:"Seçilmeyen kanal"},privateNote:"Saklı veri"}}},tok);
  assert.equal(revision.status,200);
  assert.match(lastInput,/Girişi kısalt/);
  assert.match(lastInput,/Elle yazdığım giriş/);
  assert.doesNotMatch(lastInput,/Seçilmeyen kanal|Saklı veri/);

  const rp = await req("POST", "creator/replies", { comments: "Kaç saatte açıksınız?\nharika" }, tok);
  assert.equal(rp.yanitlar.length, 1, "geçersiz sıra numarası atılır");
  assert.equal(rp.yanitlar[0].tur, "soru");
  // Kurgu: medya vekili yalnız girişli kullanıcıya ve yalnız stüdyonun ürettiği adreslere açık
  assert.equal((await req("POST", "media/blob", { url: "https://cdn.example/a.mp4" })).status, 401);
  assert.equal((await req("POST", "media/blob", { url: "https://evil.example/x.mp4" }, tok)).status, 403);
  // Webhook yokken gönderim: anlaşılır hata
  const p0 = await req("POST", "creator/posts", { title: "Taslak", platforms: ["instagram"], caption: "x" }, tok);
  assert.equal(p0.post.status, "taslak");
  assert.equal((await req("POST", "creator/posts/" + p0.post.id + "/send", null, tok)).status, 412);
  assert.equal((await req("PUT", "creator/hook", { url: "ftp://x.test/a" }, tok)).status, 400);
  const h = await req("PUT", "creator/hook", { url: hook.base + "/h" }, tok);
  assert.equal(h.test.ok, true); assert.ok(h.secret.length >= 32);
  const sig = (b) => "sha256=" + createHmac("sha256", h.secret).update(b).digest("hex");
  assert.equal(hits[0].sig, sig(hits[0].body), "test isteği imzalı");
  // Planlı gönderi zamanı gelince kendiliğinden iletilir
  const p1 = await req("POST", "creator/posts", { title: "Plan", platforms: ["instagram", "tiktok"], captions: { instagram: "ig", tiktok: "tt" }, media: [{ url: "https://cdn.example/a.mp4", type: "video" }, { url: "javascript:x" }], scheduled_at: new Date(Date.now() - 1000).toISOString() }, tok);
  assert.equal(p1.post.status, "planlandi"); assert.equal(p1.post.media.length, 1);
  for (let i = 0; i < 30 && hits.length < 2; i++) await new Promise((r) => setTimeout(r, 100));
  const sent = JSON.parse(hits[1].body); assert.equal(sent.event, "gitmapp.post"); assert.equal(sent.captions.tiktok, "tt"); assert.equal(hits[1].sig, sig(hits[1].body));
  const list = await req("GET", "creator/posts", null, tok);
  assert.equal(list.posts.find((x) => x.id === p1.post.id).status, "gonderildi");
  // Başka kullanıcı göremez/silemez
  const o = await req("POST", "auth/register", { email: "o@example.test", password: randomBytes(12).toString("hex"), name: "O" });
  assert.equal((await req("GET", "creator/posts", null, o.token)).posts.length, 0);
  assert.equal((await req("PUT", "creator/posts/" + p1.post.id, { title: "x" }, o.token)).status, 404);
  // OpenAI çıktısı taslakta kalıcı asset kimliğiyle tutulur, yalnız sahibi okuyabilir.
  const db = new DatabaseSync(join(dir, "db"));
  const assetId = "img_" + randomUUID(), otherAsset = "img_" + randomUUID();
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  try { for (const id of [assetId, otherAsset]) db.prepare("INSERT INTO generated_media(id,user_id,mime_type,body,model) VALUES(?,?,?,?,?)").run(id,u.user.id,"image/png",bytes,"gemini-image-pro"); } finally { db.close(); }
  assert.equal((await req("GET","media/assets/"+assetId)).status,401);
  assert.equal((await req("GET","media/assets/"+assetId,null,o.token)).status,404);
  const asset = await req("GET","media/assets/"+assetId,null,tok);
  assert.equal(asset.headers.get("cache-control"),"private, no-store"); assert.equal(asset.data,"data:image/png;base64,"+bytes.toString("base64"));
  const imagePost = await req("POST","creator/posts",{title:"Görsel taslağı",platforms:["instagram"],media:[{assetId,type:"image"}]},tok);
  assert.deepEqual(imagePost.post.media,[{assetId,type:"image"}]);
  assert.equal((await req("POST","creator/posts",{platforms:["instagram"],media:[{assetId}]},o.token)).status,404);
  assert.equal((await req("PUT","creator/posts/"+p0.post.id,{media:[{assetId:"img_"+randomUUID()}]},tok)).status,404);
  const sendImage = await req("POST","creator/posts/"+imagePost.post.id+"/send",null,tok);
  assert.equal(sendImage.ok,true);
  const delivered = JSON.parse(hits.at(-1).body).media[0], url = new URL(delivered.url);
  assert.equal(url.protocol,"https:"); assert.equal(delivered.assetId,assetId); assert.equal(delivered.mimeType,"image/png"); assert.ok(Date.parse(delivered.expires_at)>Date.now());
  const fetchDelivery = u => fetch("http://127.0.0.1:"+port+u.pathname+u.search);
  const imageResponse = await fetchDelivery(url);
  assert.equal(imageResponse.status,200); assert.equal(imageResponse.headers.get("cache-control"),"private, no-store");
  assert.equal(imageResponse.headers.get("x-content-type-options"),"nosniff"); assert.match(imageResponse.headers.get("content-security-policy"),/sandbox/);
  assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()),bytes);
  const grant = url.searchParams.get("grant");
  assert.equal((await req("GET","auth/me",null,grant)).user,null,"media grant cannot authenticate the account");
  const wrong = new URL(url); wrong.pathname=wrong.pathname.replace(assetId,otherAsset); assert.equal((await fetchDelivery(wrong)).status,403);
  const tampered = new URL(url); tampered.searchParams.set("grant",grant+"tamper"); assert.equal((await fetchDelivery(tampered)).status,403);
  const payload=JSON.parse(Buffer.from(grant.split(".")[0],"base64url").toString()); payload.exp=Math.floor(Date.now()/1000)-1;
  const encoded=Buffer.from(JSON.stringify(payload)).toString("base64url"), expired=new URL(url); expired.searchParams.set("grant",encoded+"."+createHmac("sha256",secret).update(encoded).digest("base64url")); assert.equal((await fetchDelivery(expired)).status,403);
  await req("DELETE","creator/posts/"+imagePost.post.id,null,tok); assert.equal((await fetchDelivery(url)).status,404);
  // Kaldırılan OpenAI görsel yolu 410 döner; Gemini görsel sınırları 6 MB içinde korunur.
  assert.equal((await req("GET","media/openai-image/models",null,tok)).status,410);
  assert.equal((await req("POST","media/openai-image",{prompt:"Görsel"},tok)).status,410);
  assert.equal((await req("POST","media/gemini-image",{prompt:"Görsel",referenceImage:"data:image/png;base64,"+"A".repeat(4_600_000)})).status,401);
  assert.equal((await req("POST","media/gemini-image",{prompt:"Görsel",referenceImage:"A".repeat(6_100_000)},tok)).status,413);
});
