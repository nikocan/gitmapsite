import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { classifyMail, imapFetchRecent, registerDotMail } from "./dot-mail.mjs";

const admin = { id: "admin-1", email: "admin@test.local", email_verified: 1, session_version: 1 };
const other = { id: "other-1", email: "other@test.local", email_verified: 1, session_version: 1 };

function makeFixture(t, extra = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT, session_version INT DEFAULT 1);
  `);
  db.prepare("INSERT INTO users VALUES(?,?,1,1)").run(admin.id, admin.email);
  db.prepare("INSERT INTO users VALUES(?,?,1,1)").run(other.id, other.email);

  const routes = new Map();
  const emitted = [];
  const sentSmtp = [];
  const now = Date.parse("2026-12-10T11:00:00+03:00");
  const need = (cond, code, message) => { if (!cond) throw Object.assign(new Error(message), { code }); };
  const encKey = v => "enc:" + Buffer.from(String(v), "utf8").toString("base64");
  const decKey = v => Buffer.from(String(v).slice(4), "base64").toString("utf8");

  const mailApi = registerDotMail({
    db, need, encKey, decKey,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    site: "https://gitmapp.test",
    api: "https://api.gitmapp.test",
    googleClientId: extra.googleClientId || "",
    googleClientSecret: extra.googleClientSecret || "",
    emitNotice: (uid, notice) => { emitted.push({ uid, notice }); return notice; },
    fetcher: extra.fetcher || fetch,
    imapFetcher: extra.imapFetcher || (async () => []),
    smtpSender: extra.smtpSender || (async (cfg, msg) => { sentSmtp.push({ cfg, msg }); return { ok: true }; }),
    chatDot: extra.chatDot || null,
    clock: () => now,
    allowLocal: !!extra.allowLocal
  });
  const call = (method, path, { user = admin, body = {}, search = "", params = {}, res } = {}) => {
    const full = path.startsWith("/api/") ? path : "/api/admin/dot/mail" + path;
    return routes.get(method + " " + full)({ user, body, params, res, url: new URL("http://localhost/" + search) });
  };
  return { db, call, emitted, sentSmtp, mailApi };
}

test("E-posta sınıflandırıcı acil, önemli ve özet kategorilerini ayırır", () => {
  assert.equal(classifyMail({ from: "ayse@musteri.com", subject: "ACİL: Fatura ve ödeme onayı", body: "Bugün son gün." }).category, "acil");
  assert.equal(classifyMail({ from: "mehmet@ajans.com", subject: "Proje teklifi ve toplantı", body: "Yarın görüşelim." }).category, "onemli");
  assert.equal(classifyMail({ from: "noreply@bulten.com", subject: "Haftalık bülten", body: "Unsubscribe anytime." }).category, "ozet");
});

test("Bağımlılıksız IMAP istemcisi yerel test sunucusundan başlık ve gövde okur", async t => {
  const srv = net.createServer(sock => {
    sock.write("* OK Mock IMAP ready\r\n");
    let buf = "";
    sock.on("data", d => {
      buf += d.toString("utf8");
      let idx;
      while ((idx = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const [tag, cmd] = line.split(" ");
        if (cmd === "LOGIN") sock.write(`${tag} OK LOGIN completed\r\n`);
        else if (cmd === "SELECT") sock.write(`* 1 EXISTS\r\n${tag} OK SELECT completed\r\n`);
        else if (cmd === "UID" && line.includes("SEARCH")) sock.write(`* SEARCH 42\r\n${tag} OK SEARCH completed\r\n`);
        else if (cmd === "UID" && line.includes("FETCH")) {
          const hdr = "From: Ayse <ayse@firma.com>\r\nTo: admin@test.local\r\nSubject: =?UTF-8?B?QWNpbDogU8O2emxlxZ9tZSBPbmF5xLE=?=\r\nDate: Thu, 10 Dec 2026 09:00:00 +0300\r\n\r\n";
          const body = "Merhaba, sozlesmeyi bugun onaylayabilir misiniz?";
          sock.write(`* 1 FETCH (UID 42 FLAGS () INTERNALDATE "10-Dec-2026 09:00:00 +0300" RFC822.HEADER {${Buffer.byteLength(hdr)}}\r\n${hdr} BODY[TEXT]<0> {${Buffer.byteLength(body)}}\r\n${body})\r\n${tag} OK FETCH completed\r\n`);
        } else if (cmd === "LOGOUT") {
          sock.write(`* BYE\r\n${tag} OK LOGOUT\r\n`);
          sock.end();
        }
      }
    });
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  t.after(() => srv.close());
  const port = srv.address().port;
  const msgs = await imapFetchRecent({ imapHost: "127.0.0.1", imapPort: port, imapSecure: false, user: "admin@test.local", pass: "sifre123" });
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].subject, "Acil: Sözleşme Onayı");
  assert.equal(msgs[0].unread, true);
  assert.match(msgs[0].body, /sozlesmeyi bugun/);
});

test("IMAP bağlantısı şifreli saklanır, senkronizasyon acil mailler için 3D bildirim üretir ve onaylı taslak gönderilir", async t => {
  const f = makeFixture(t, {
    imapFetcher: async () => [
      { remoteId: "m1", from: "Ayşe <ayse@musteri.com>", to: "admin@test.local", subject: "Acil: Sunucu kesintisi", snippet: "Site açılmıyor", body: "Acil kontrol eder misiniz?", receivedAt: Date.parse("2026-12-10T10:30:00+03:00"), unread: true },
      { remoteId: "m2", from: "haber@bulten.com", to: "admin@test.local", subject: "Haftalık özet", snippet: "Yenilikler", body: "Unsubscribe", receivedAt: Date.parse("2026-12-10T09:00:00+03:00"), unread: false }
    ]
  });

  // Özel IP SSRF koruması (allowLocal=false)
  assert.throws(() => f.call("POST", "/connect/imap", { body: { email: "a@b.com", imapHost: "127.0.0.1", pass: "secret123" } }), { code: 400 });

  const acc = f.call("POST", "/connect/imap", {
    body: { email: "admin@firma.com", imapHost: "imap.firma.com", smtpHost: "smtp.firma.com", pass: "secret1234" }
  }).account;
  assert.equal(acc.provider, "imap");

  // Veritabanında şifreli saklandığını doğrula (düz metin yok)
  const rawAcc = f.db.prepare("SELECT email, credentials_enc FROM dot_mail_accounts WHERE id=?").get(acc.id);
  assert.ok(!rawAcc.credentials_enc.includes("secret1234"));
  assert.ok(!rawAcc.email.includes("admin@firma.com"));

  const sync = await f.call("POST", "/sync");
  assert.equal(sync.summary.total, 2);
  assert.equal(sync.summary.urgent, 1);
  assert.equal(f.emitted.length, 1);
  assert.equal(f.emitted[0].notice.priority, "urgent");
  assert.equal(f.emitted[0].notice.kind, "mail");

  // Gelen kutusu klasör filtreleri ve okuma
  const urgentBox = f.call("GET", "/inbox", { search: "?folder=acil" });
  assert.equal(urgentBox.messages.length, 1);
  assert.equal(f.call("GET", "/inbox", { search: "?folder=okunmamis" }).messages.length, 1);
  assert.equal(f.call("GET", "/inbox", { search: "?folder=unread" }).messages.length, 1);
  assert.equal(f.call("GET", "/inbox", { user: other }).messages.length, 0);

  const read = f.call("GET", "/messages/:id", { params: { id: urgentBox.messages[0].id } }).message;
  assert.equal(read.unread, false);
  assert.match(read.body, /Acil kontrol/);
  assert.equal(f.call("GET", "/inbox", { search: "?folder=okunmamis" }).messages.length, 0);

  // 2 adımlı onaylı gönderme: önce taslak, sonra onaylı gönderim
  const draft = f.call("POST", "/drafts", {
    body: { to: "ayse@musteri.com", subject: "Re: Acil: Sunucu kesintisi", body: "Hemen ilgileniyoruz.", replyToId: read.id }
  }).draft;
  assert.equal(draft.status, "pending_approval");
  assert.equal(f.sentSmtp.length, 0);

  const sent = await f.call("POST", "/drafts/:id/send", { params: { id: draft.id } });
  assert.equal(sent.ok, true);
  assert.equal(sent.draft.status, "sent");
  assert.equal(f.sentSmtp.length, 1);
  assert.equal(f.call("GET", "/inbox", { search: "?folder=gonderilenler" }).messages.length, 1);
});

test("Gmail OAuth PKCE akışı ve Gmail API senkronizasyon + gönderim çalışır", async t => {
  const calls = [];
  let listAttempts = 0;
  const f = makeFixture(t, {
    googleClientId: "gid-1",
    googleClientSecret: "gsec-1",
    fetcher: async (url, opts) => {
      calls.push({ url: String(url), method: opts?.method || "GET" });
      if (String(url).includes("oauth2.googleapis.com/token")) {
        return Response.json({ access_token: "ya29.test", refresh_token: "1//ref", expires_in: 3600 });
      }
      if (String(url).includes("/gmail/v1/users/me/profile")) {
        return Response.json({ emailAddress: "boss@gmail.com" });
      }
      if (String(url).includes("/messages?maxResults=")) {
        if (++listAttempts === 1) return new Response(null, { status: 503 });
        return Response.json({ messages: [{ id: "g1" }] });
      }
      if (String(url).includes("/messages/g1")) {
        return Response.json({
          id: "g1", threadId: "t1", internalDate: String(Date.now()), labelIds: ["INBOX", "UNREAD"],
          snippet: "Teklif hakkında görüşelim",
          payload: {
            headers: [
              { name: "From", value: "Müşteri <musteri@ornek.com>" },
              { name: "Subject", value: "Önemli: Yeni teklif onayı" }
            ],
            body: { data: Buffer.from("Merhaba, teklifi onaylamak istiyoruz.").toString("base64url") }
          }
        });
      }
      if (String(url).includes("/messages/send")) {
        return Response.json({ id: "sent-g1" });
      }
      return new Response("not found", { status: 404 });
    }
  });

  const auth = f.call("POST", "/gmail/authorize");
  const authUrl = new URL(auth.url);
  assert.equal(authUrl.searchParams.get("code_challenge_method"), "S256");
  const state = authUrl.searchParams.get("state");

  let redirect = "";
  const fakeRes = { writeHead(_c, h) { redirect = h.Location; }, end() {} };
  await f.call("GET", "/api/dot/mail/gmail/callback", { search: `?state=${state}&code=auth-code-1`, res: fakeRes });
  assert.match(redirect, /dotMail=ok/);

  const synced = await f.call("POST", "/sync");
  assert.equal(synced.summary.important, 1);
  assert.equal(f.emitted.length, 1);

  const draft = f.call("POST", "/drafts", { body: { to: "musteri@ornek.com", subject: "Re: Teklif", body: "Teşekkürler!" } }).draft;
  const sent = await f.call("POST", "/drafts/:id/send", { params: { id: draft.id } });
  assert.equal(sent.ok, true);
  assert.equal(listAttempts, 2);
  assert.equal(calls.filter(c => c.url.includes("/messages/send") && c.method === "POST").length, 1);
});

test("Dot Mail uç noktaları yetki kapısını (401 / 403 / 200) korur", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gm-dot-mail-"));
  const dbPath = join(dir, "test.db");
  const env = { ...process.env, DB_PATH: dbPath, PORT: "0", ADMIN_EMAIL: "boss@test.local", SECRET: "test-secret-0123456789", DOT_POLL_MS: "0" };
  const created = execFileSync(process.execPath, ["server/server.mjs", "create-admin"], { env, encoding: "utf8" });
  const adminPass = created.match(/Şifre:\s*(\S+)/)[1];
  const proc = spawn(process.execPath, ["server/server.mjs"], { env, stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => { proc.kill("SIGTERM"); rmSync(dir, { recursive: true, force: true }); });
  const baseUrl = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu açılmadı")), 8000);
    proc.stdout.on("data", d => {
      out += d.toString();
      const m = out.match(/Gitmapp API :(\d+)/);
      if (m) { clearTimeout(timer); resolve("http://127.0.0.1:" + m[1]); }
    });
  });

  assert.equal((await fetch(baseUrl + "/api/admin/dot/mail/status")).status, 401);
  const reg = await fetch(baseUrl + "/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "normal@test.local", password: "UzunSifre123!", name: "Normal" })
  }).then(r => r.json());
  assert.equal((await fetch(baseUrl + "/api/admin/dot/mail/status", { headers: { Authorization: "Bearer " + reg.token } })).status, 403);
  const login = await fetch(baseUrl + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "boss@test.local", password: adminPass })
  }).then(r => r.json());
  const st = await fetch(baseUrl + "/api/admin/dot/mail/status", { headers: { Authorization: "Bearer " + login.token } });
  assert.equal(st.status, 200);
});

test("Kullanıcı /api/me/mail/* uç noktaları ön tanımları, bağlantı testini, kullanıcı Gmail yönlendirmesini ve çapraz kullanıcı yalıtımını uygular", async t => {
  const f = makeFixture(t, {
    googleClientId: "g-cid",
    googleClientSecret: "g-sec",
    imapFetcher: async () => [
      { remoteId: "u_m1", from: "ekip@firma.com", to: "u1@test.local", subject: "Yeni ürün lansmanı", snippet: "Detaylar", body: "Yarın test edelim.", receivedAt: Date.parse("2026-12-12T10:00:00+03:00"), unread: true }
    ]
  });
  f.db.prepare("INSERT INTO users(id,email,email_verified,session_version) VALUES(?,?,1,0)").run("user-2", "u2@test.local");
  const u1 = { id: "admin-1", email: "admin@test.local", session_version: 1 };
  const u2 = { id: "user-2", email: "u2@test.local", session_version: 0 };

  const st = f.call("GET", "/api/me/mail/status", { user: u1 });
  assert.equal(st.gmailConfigured, true);
  assert.ok(Array.isArray(st.presets) && st.presets.some(p => p.id === "hostinger"));

  // Önce testConnection: true ile asenkron IMAP bağlantısı kur
  const conn = await f.call("POST", "/api/me/mail/connect/imap", {
    user: u1,
    body: { preset: "hostinger", email: "u1@firma.com", pass: "sifre1234", testConnection: true }
  });
  assert.equal(conn.tested, true);
  assert.equal(conn.account.provider, "imap");

  // Kullanıcı /test ve /sync + accountId filtresi
  const tested = await f.call("POST", "/api/me/mail/test", { user: u1, body: { accountId: conn.account.id } });
  assert.equal(tested.ok, true);

  const inbox = f.call("GET", "/api/me/mail/inbox", { user: u1, search: `?accountId=${conn.account.id}` });
  assert.equal(inbox.messages.length, 1);
  const msgId = inbox.messages[0].id;

  // PATCH unread + category
  const patched = f.call("PATCH", "/api/me/mail/messages/:id", { user: u1, params: { id: msgId }, body: { unread: false, category: "onemli" } });
  assert.equal(patched.ok, true);
  assert.equal(patched.message.unread, false);
  assert.equal(patched.message.category, "onemli");

  // Çapraz kullanıcı yalıtımı: u2 aynı mesajı okuyamaz
  assert.throws(() => f.call("GET", "/api/me/mail/messages/:id", { user: u2, params: { id: msgId } }), { code: 404 });

  // Kullanıcı Gmail authorize -> #posta?gmail=ok yönlendirmesi
  const gAuth = f.call("POST", "/api/me/mail/gmail/authorize", { user: u1, body: {} });
  assert.equal(gAuth.returnTo, "posta");
});
