import { createHash, randomBytes, randomUUID } from "node:crypto";
import { diagnoseConnection } from "./dot-connection-diagnostics.mjs";
import { setTimeout as delay } from "node:timers/promises";
import net from "node:net";
import tls from "node:tls";
import { buildMessage, smtpSend } from "./mail.mjs";

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const HOST_RE = /^[a-z0-9.-]{3,253}$/i;
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|::1|172\.(1[6-9]|2\d|3[01])\.)/i;
const URGENT_RE = /\b(acil|urgent|asap|hemen|kritik|critical|kesinti|outage|fatura|invoice|ödeme|odeme|payment|son gün|deadline|sözleşme|sozlesme|contract|güvenlik|guvenlik|security|hata|error|alarm|iptal)\b/i;
const IMPORTANT_RE = /\b(önemli|onemli|important|toplantı|toplanti|meeting|teklif|proposal|müşteri|musteri|client|proje|project|onay|approval|inceleme|review|yanıt|yanit|reply|pull request|\bpr\b|sipariş|siparis|destek|support)\b/i;
const BULK_RE = /\b(unsubscribe|abonelikten çık|newsletter|bülten|kampanya|indirim|noreply|no-reply|digest|notification)\b/i;

export const MAIL_PRESETS = Object.freeze([
  { id: "hostinger", label: "Hostinger", imapHost: "imap.hostinger.com", imapPort: 993, smtpHost: "smtp.hostinger.com", smtpPort: 465, note: "Hostinger e-posta hesabın ve şifrenle bağlan." },
  { id: "outlook", label: "Outlook / Microsoft 365", imapHost: "outlook.office365.com", imapPort: 993, smtpHost: "smtp.office365.com", smtpPort: 587, note: "Outlook veya Microsoft 365 kurumsal hesabın." },
  { id: "icloud", label: "iCloud Mail", imapHost: "imap.mail.me.com", imapPort: 993, smtpHost: "smtp.mail.me.com", smtpPort: 587, note: "Apple Hesabı › Uygulamaya Özel Parola gerektirir." },
  { id: "yandex", label: "Yandex Mail", imapHost: "imap.yandex.com", imapPort: 993, smtpHost: "smtp.yandex.com", smtpPort: 465, note: "Yandex ayarlarından IMAP erişimi ve uygulama şifresi aç." },
  { id: "gmail_imap", label: "Gmail (Uygulama Şifresi)", imapHost: "imap.gmail.com", imapPort: 993, smtpHost: "smtp.gmail.com", smtpPort: 465, note: "OAuth yerine 16 haneli Google uygulama şifresi ile bağlan." },
  { id: "custom", label: "Özel IMAP / SMTP", imapHost: "", imapPort: 993, smtpHost: "", smtpPort: 465, note: "Kendi alan adının IMAP ve SMTP sunucu bilgilerini gir." }
]);

const nonce = () => randomBytes(32).toString("base64url");
const sha256 = v => createHash("sha256").update(v).digest("base64url");
const clip = (s, n = 4000) => String(s ?? "").trim().slice(0, n);

function decodeMimeWords(input) {
  return String(input || "").replace(/=\?([^?]+)\?([BQ])\?([^?]+)\?=/gi, (_, _cs, enc, data) => {
    try {
      if (enc.toUpperCase() === "B") return Buffer.from(data, "base64").toString("utf8");
      const bytes = data.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)));
      return Buffer.from(bytes, "latin1").toString("utf8");
    } catch { return data; }
  }).replace(/\s+/g, " ").trim();
}

function stripHtml(raw) {
  return String(raw || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyMail({ from = "", subject = "", body = "" }) {
  const hay = `${subject}\n${body.slice(0, 1200)}`;
  const bulk = BULK_RE.test(from + "\n" + hay);
  let category = "ozet";
  let priority = 1;
  let suggestedAction = "not_al";
  if (!bulk && URGENT_RE.test(hay)) {
    category = "acil";
    priority = 3;
    suggestedAction = "yanitla";
  } else if (!bulk && IMPORTANT_RE.test(hay)) {
    category = "onemli";
    priority = 2;
    suggestedAction = "yanitla";
  }
  const cleanBody = stripHtml(body);
  const firstSentence = cleanBody.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 2).join(" ");
  const summary = clip(firstSentence || subject || "İçerik özeti hazır değil", 260);
  return { category, priority, summary, suggestedAction };
}

function parseHeaders(rawHeader) {
  const unfolded = String(rawHeader || "").replace(/\r?\n[ \t]+/g, " ");
  const map = {};
  for (const line of unfolded.split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = decodeMimeWords(line.slice(idx + 1).trim());
    if (!map[key]) map[key] = val;
  }
  return map;
}

function decodeBody(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  // Handle basic multipart by extracting first text/plain or text/html part
  const boundaryMatch = text.match(/--([A-Za-z0-9'()+_,-./:=?]{4,70})\r?\n/);
  if (boundaryMatch) {
    const parts = text.split("--" + boundaryMatch[1]).slice(1);
    const plain = parts.find(p => /content-type:\s*text\/plain/i.test(p)) || parts.find(p => /content-type:\s*text\/html/i.test(p));
    if (plain) {
      const splitIdx = plain.search(/\r?\n\r?\n/);
      if (splitIdx > 0) {
        const hdr = plain.slice(0, splitIdx);
        let content = plain.slice(splitIdx).trim().replace(/--\s*$/, "").trim();
        if (/content-transfer-encoding:\s*base64/i.test(hdr)) {
          try { content = Buffer.from(content.replace(/\s+/g, ""), "base64").toString("utf8"); } catch { }
        }
        return clip(stripHtml(content), 8000);
      }
    }
  }
  return clip(stripHtml(text), 8000);
}

// Bağımlılıksız, küçük IMAP4rev1 istemcisi (node:tls / node:net)
export async function imapFetchRecent(cfg, { limit = 20, timeout = 15000 } = {}) {
  const port = Number(cfg.imapPort) || 993;
  const secure = port === 993 || cfg.imapSecure === true;
  const host = String(cfg.imapHost || "").trim();
  const sock = secure
    ? tls.connect({ host, port, servername: host })
    : net.connect({ host, port });
  sock.setTimeout(timeout, () => sock.destroy(new Error("IMAP zaman aşımı")));

  let buffer = "";
  let waiters = [];
  let closedErr = null;
  const flush = () => {
    while (waiters.length) {
      const w = waiters[0];
      const match = w.check(buffer);
      if (!match) break;
      waiters.shift();
      buffer = buffer.slice(match.end);
      w.res(match.value);
    }
  };
  sock.setEncoding("utf8");
  sock.on("data", chunk => { buffer += chunk; flush(); });
  sock.on("error", err => { closedErr = err; waiters.splice(0).forEach(w => w.rej(err)); });
  sock.on("close", () => { const e = closedErr || new Error("IMAP bağlantısı kapandı"); waiters.splice(0).forEach(w => w.rej(e)); });

  const waitUntil = check => new Promise((res, rej) => {
    const existing = check(buffer);
    if (existing) { buffer = buffer.slice(existing.end); return res(existing.value); }
    if (closedErr) return rej(closedErr);
    waiters.push({ check, res, rej });
  });

  const readGreeting = () => waitUntil(buf => {
    const idx = buf.indexOf("\r\n");
    if (idx < 0) return null;
    return { value: buf.slice(0, idx), end: idx + 2 };
  });

  let seq = 0;
  const cmd = async line => {
    const tag = "A" + String(++seq).padStart(3, "0");
    sock.write(`${tag} ${line}\r\n`);
    const tagRe = new RegExp(`(?:^|\\r\\n)${tag} (OK|NO|BAD)([^\\r\\n]*)\\r\\n`);
    const raw = await waitUntil(buf => {
      const m = tagRe.exec(buf);
      if (!m) return null;
      return { value: { status: m[1], message: m[2].trim(), body: buf.slice(0, m.index) }, end: m.index + m[0].length };
    });
    if (raw.status !== "OK") throw new Error("IMAP hatası: " + (raw.message || raw.status));
    return raw.body;
  };

  const quote = s => '"' + String(s || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';

  try {
    const greet = await readGreeting();
    if (!/^\* (OK|PREAUTH)/i.test(greet)) throw new Error("IMAP sunucusu hazır değil");
    await cmd(`LOGIN ${quote(cfg.user)} ${quote(cfg.pass)}`);
    await cmd("SELECT INBOX");
    const searchOut = await cmd("UID SEARCH ALL");
    const uidLine = searchOut.split(/\r?\n/).find(l => /^\* SEARCH\b/i.test(l)) || "";
    const uids = uidLine.replace(/^\* SEARCH\s*/i, "").trim().split(/\s+/).filter(u => /^\d+$/.test(u));
    const recent = uids.slice(-Math.max(1, Math.min(30, limit))).reverse();
    const out = [];
    for (const uid of recent) {
      const fetched = await cmd(`UID FETCH ${uid} (FLAGS INTERNALDATE RFC822.HEADER BODY.PEEK[TEXT]<0.6144>)`);
      const unseen = !/\\Seen/i.test(fetched);
      const dateMatch = fetched.match(/INTERNALDATE "([^"]+)"/i);
      const receivedAt = dateMatch && Number.isFinite(Date.parse(dateMatch[1])) ? Date.parse(dateMatch[1]) : Date.now();
      const blocks = [];
      const litRe = /\{(\d+)\}\r\n/g;
      let m;
      while ((m = litRe.exec(fetched)) !== null) {
        const len = Number(m[1]);
        const start = m.index + m[0].length;
        blocks.push(fetched.slice(start, start + len));
        litRe.lastIndex = start + len;
      }
      const headers = parseHeaders(blocks[0] || "");
      const body = decodeBody(blocks[1] || "");
      out.push({
        remoteId: "imap:" + uid,
        threadId: headers["message-id"] || "imap:" + uid,
        from: headers.from || "Bilinmeyen gönderen",
        to: headers.to || cfg.user || "",
        subject: headers.subject || "(Konusuz)",
        snippet: clip(body, 220),
        body,
        receivedAt: headers.date && Number.isFinite(Date.parse(headers.date)) ? Date.parse(headers.date) : receivedAt,
        unread: unseen
      });
    }
    try { sock.write(`A${String(++seq).padStart(3, "0")} LOGOUT\r\n`); sock.end(); } catch { }
    return out;
  } catch (err) {
    try { sock.destroy(); } catch { }
    throw err;
  }
}

function gmailPayloadText(payload) {
  if (!payload) return "";
  if (payload.body?.data) {
    try { return stripHtml(Buffer.from(payload.body.data, "base64url").toString("utf8")); } catch { }
  }
  const parts = Array.isArray(payload.parts) ? payload.parts : [];
  const plain = parts.find(p => p.mimeType === "text/plain" && p.body?.data);
  if (plain) {
    try { return Buffer.from(plain.body.data, "base64url").toString("utf8").trim(); } catch { }
  }
  for (const p of parts) {
    const nested = gmailPayloadText(p);
    if (nested) return nested;
  }
  return "";
}

export function registerDotMail({
  db, route, need, encKey, decKey, site, api,
  googleClientId = "", googleClientSecret = "", getGoogleConfig = null,
  userPrefix = "/api/me/mail", adminPrefix = "/api/admin/dot/mail",
  emitNotice = null, chatDot = null,
  fetcher = fetch, imapFetcher = imapFetchRecent, smtpSender = smtpSend,
  clock = Date.now, allowLocal = false
}) {
  const q = sql => db.prepare(sql);
  const googleCfg = () => {
    const dyn = typeof getGoogleConfig === "function" ? getGoogleConfig() : null;
    return {
      id: String(dyn?.id ?? googleClientId ?? "").trim(),
      secret: String(dyn?.secret ?? googleClientSecret ?? "").trim()
    };
  };
  const isGmailConfigured = () => { const c = googleCfg(); return !!(c.id && c.secret); };
  const gmailCallback = api + "/api/dot/mail/gmail/callback";

  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_mail_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      email TEXT NOT NULL,
      label TEXT NOT NULL,
      credentials_enc TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'connected',
      last_sync INTEGER NOT NULL DEFAULT 0,
      last_error TEXT NOT NULL DEFAULT '',
      created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_mail_accounts_owner ON dot_mail_accounts(user_id);

    CREATE TABLE IF NOT EXISTS dot_mail_oauth (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state TEXT NOT NULL UNIQUE,
      verifier TEXT NOT NULL,
      expires INTEGER NOT NULL,
      session_version INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dot_mail_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id TEXT NOT NULL REFERENCES dot_mail_accounts(id) ON DELETE CASCADE,
      remote_id TEXT NOT NULL,
      thread_id TEXT NOT NULL DEFAULT '',
      from_enc TEXT NOT NULL,
      to_enc TEXT NOT NULL DEFAULT '',
      subject_enc TEXT NOT NULL,
      snippet_enc TEXT NOT NULL DEFAULT '',
      body_enc TEXT NOT NULL DEFAULT '',
      received_at INTEGER NOT NULL,
      unread INTEGER NOT NULL DEFAULT 1,
      category TEXT NOT NULL DEFAULT 'ozet',
      priority INTEGER NOT NULL DEFAULT 1,
      summary_enc TEXT NOT NULL DEFAULT '',
      suggested_action TEXT NOT NULL DEFAULT '',
      archived INTEGER NOT NULL DEFAULT 0,
      sent INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, account_id, remote_id)
    );
    CREATE INDEX IF NOT EXISTS dot_mail_msg_owner ON dot_mail_messages(user_id, archived, sent, received_at DESC);

    CREATE TABLE IF NOT EXISTS dot_mail_drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id TEXT NOT NULL DEFAULT '',
      reply_to_id TEXT NOT NULL DEFAULT '',
      to_enc TEXT NOT NULL,
      subject_enc TEXT NOT NULL,
      body_enc TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      error TEXT NOT NULL DEFAULT '',
      created INTEGER NOT NULL,
      sent_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS dot_mail_drafts_owner ON dot_mail_drafts(user_id, created DESC);
  `);

  try {
    if (!db.prepare("PRAGMA table_info(dot_mail_oauth)").all().some(c => c.name === "return_to")) {
      db.exec("ALTER TABLE dot_mail_oauth ADD COLUMN return_to TEXT NOT NULL DEFAULT 'posta'");
    }
  } catch { }

  const safeDec = v => { if (!v) return ""; try { return decKey(v); } catch { return ""; } };
  const hasTable = name => !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const validateHost = (host, label) => {
    const h = String(host || "").trim().toLowerCase();
    need(HOST_RE.test(h) && (allowLocal || !PRIVATE_HOST.test(h)), 400, `${label} sunucu adresi geçersiz`);
    return h;
  };

  function formatAccount(row) {
    return {
      id: row.id,
      provider: row.provider,
      email: safeDec(row.email) || row.email,
      label: row.label,
      status: row.status,
      lastSync: row.last_sync || 0,
      lastError: row.last_error || "",
      created: row.created
    };
  }

  function formatMessage(row, includeBody = false) {
    if (!row) return null;
    return {
      id: row.id,
      accountId: row.account_id,
      threadId: row.thread_id,
      from: safeDec(row.from_enc),
      to: safeDec(row.to_enc),
      subject: safeDec(row.subject_enc),
      snippet: safeDec(row.snippet_enc),
      ...(includeBody ? { body: safeDec(row.body_enc) } : {}),
      receivedAt: row.received_at,
      unread: !!row.unread,
      category: row.category,
      priority: row.priority,
      summary: safeDec(row.summary_enc),
      suggestedAction: row.suggested_action || "",
      archived: !!row.archived,
      sent: !!row.sent
    };
  }

  function formatDraft(row) {
    if (!row) return null;
    return {
      id: row.id,
      accountId: row.account_id || "",
      replyToId: row.reply_to_id || "",
      to: safeDec(row.to_enc),
      subject: safeDec(row.subject_enc),
      body: safeDec(row.body_enc),
      status: row.status,
      error: row.error || "",
      created: row.created,
      sentAt: row.sent_at || null
    };
  }

  function summaryFor(userId) {
    const accounts = q("SELECT COUNT(*) AS n FROM dot_mail_accounts WHERE user_id=?").get(userId).n;
    const stats = q(`SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN unread=1 AND archived=0 AND sent=0 THEN 1 ELSE 0 END) AS unread,
      SUM(CASE WHEN category='acil' AND archived=0 AND sent=0 THEN 1 ELSE 0 END) AS urgent,
      SUM(CASE WHEN category='onemli' AND archived=0 AND sent=0 THEN 1 ELSE 0 END) AS important,
      SUM(CASE WHEN category='ozet' AND archived=0 AND sent=0 THEN 1 ELSE 0 END) AS digest,
      SUM(CASE WHEN sent=1 THEN 1 ELSE 0 END) AS sent
      FROM dot_mail_messages WHERE user_id=?`).get(userId);
    const drafts = q("SELECT COUNT(*) AS n FROM dot_mail_drafts WHERE user_id=? AND status='pending_approval'").get(userId).n;
    return {
      connected: accounts > 0,
      accounts,
      total: stats.total || 0,
      unread: stats.unread || 0,
      urgent: stats.urgent || 0,
      important: stats.important || 0,
      digest: stats.digest || 0,
      sent: stats.sent || 0,
      drafts
    };
  }

  async function refreshGmailToken(account, cred) {
    if (cred.expires > clock() + 30000) return cred;
    const cfg = googleCfg();
    need(cfg.id && cfg.secret && cred.refresh, 412, "Gmail oturumunun süresi doldu. Yeniden bağla.");
    const res = await fetcher("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.id,
        client_secret: cfg.secret,
        refresh_token: cred.refresh,
        grant_type: "refresh_token"
      }),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json().catch(() => null);
    need(res.ok && data?.access_token, 412, "Gmail erişim oturumu yenilenemedi. Yeniden bağla.");
    const fresh = { ...cred, access: data.access_token, expires: clock() + (Number(data.expires_in) || 3500) * 1000 };
    q("UPDATE dot_mail_accounts SET credentials_enc=?, status='connected', last_error='' WHERE id=? AND user_id=?")
      .run(encKey(JSON.stringify(fresh)), account.id, account.user_id);
    return fresh;
  }

  async function fetchGmailMessages(account, cred, limit = 20) {
    const active = await refreshGmailToken(account, cred);
    const headers = { Authorization: "Bearer " + active.access, Accept: "application/json" };
    const readInbox = () => fetcher(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(25, limit)}&labelIds=INBOX`, {
      headers, signal: AbortSignal.timeout(12000)
    });
    let listRes = await readInbox();
    const diagnosis = diagnoseConnection({ connected: true, status: listRes.status });
    if (diagnosis.automatic && listRes.status !== 429 && !listRes.headers.has("retry-after")) {
      await listRes.body?.cancel();
      await delay(250);
      listRes = await readInbox();
    }
    need(listRes.ok, listRes.status === 401 ? 412 : 502, listRes.status === 401 ? "Gmail yetkisi geçersiz; yeniden bağla." : "Gmail mesaj listesi alınamadı.");
    const listData = await listRes.json().catch(() => ({}));
    const refs = Array.isArray(listData?.messages) ? listData.messages.slice(0, limit) : [];
    const results = [];
    for (const ref of refs) {
      const mRes = await fetcher(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`, {
        headers, signal: AbortSignal.timeout(10000)
      });
      if (!mRes.ok) continue;
      const m = await mRes.json().catch(() => null);
      if (!m) continue;
      const hdrs = Object.fromEntries((m.payload?.headers || []).map(h => [String(h.name || "").toLowerCase(), decodeMimeWords(h.value || "")]));
      const body = clip(gmailPayloadText(m.payload) || m.snippet || "", 8000);
      results.push({
        remoteId: "gmail:" + m.id,
        threadId: m.threadId || m.id,
        from: hdrs.from || "Bilinmeyen gönderen",
        to: hdrs.to || safeDec(account.email),
        subject: hdrs.subject || "(Konusuz)",
        snippet: clip(m.snippet || body, 220),
        body,
        receivedAt: Number(m.internalDate) || clock(),
        unread: Array.isArray(m.labelIds) ? m.labelIds.includes("UNREAD") : false
      });
    }
    return results;
  }

  function storeMessages(userId, accountId, list) {
    let added = 0;
    const newlyAlerted = [];
    for (const msg of list) {
      const existing = q("SELECT id FROM dot_mail_messages WHERE user_id=? AND account_id=? AND remote_id=?")
        .get(userId, accountId, msg.remoteId);
      if (existing) {
        q("UPDATE dot_mail_messages SET unread=? WHERE id=? AND user_id=?").run(msg.unread ? 1 : 0, existing.id, userId);
        continue;
      }
      const triage = classifyMail({ from: msg.from, subject: msg.subject, body: msg.body || msg.snippet });
      const id = "mail_" + randomUUID().replace(/-/g, "").slice(0, 16);
      q(`INSERT INTO dot_mail_messages(
          id,user_id,account_id,remote_id,thread_id,from_enc,to_enc,subject_enc,snippet_enc,body_enc,
          received_at,unread,category,priority,summary_enc,suggested_action,archived,sent
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0)`).run(
        id, userId, accountId, msg.remoteId, clip(msg.threadId || msg.remoteId, 160),
        encKey(clip(msg.from, 240)), encKey(clip(msg.to, 240)), encKey(clip(msg.subject, 300)),
        encKey(clip(msg.snippet, 400)), encKey(clip(msg.body, 12000)),
        msg.receivedAt || clock(), msg.unread ? 1 : 0,
        triage.category, triage.priority, encKey(triage.summary), triage.suggestedAction
      );
      added++;
      if (msg.unread && (triage.category === "acil" || triage.category === "onemli") && typeof emitNotice === "function") {
        const notice = emitNotice(userId, {
          id: "nmail_" + id.slice(5),
          kind: "mail",
          priority: triage.category === "acil" ? "urgent" : "important",
          title: `${triage.category === "acil" ? "Acil E-posta" : "Önemli E-posta"} · ${clip(msg.subject, 90)}`,
          summary: `${clip(msg.from.replace(/<[^>]+>/g, "").trim() || msg.from, 60)}: ${triage.summary}`,
          detail: clip(msg.snippet || triage.summary, 400),
          refKind: "mail",
          refId: id,
          actions: [
            { id: "reply_mail", label: "Yanıt taslağı" },
            { id: "remind_mail", label: "Hatırlat" },
            { id: "note_mail", label: "Notlara kaydet" },
            { id: "open_mail", label: "Postayı aç" }
          ]
        });
        if (notice) newlyAlerted.push(notice);
      }
    }
    return { added, alerted: newlyAlerted.length };
  }

  async function syncAccount(account) {
    let cred;
    try { cred = JSON.parse(decKey(account.credentials_enc)); }
    catch {
      q("UPDATE dot_mail_accounts SET status='error', last_error=? WHERE id=?").run("Kimlik bilgisi okunamadı; yeniden bağla.", account.id);
      return { id: account.id, ok: false, error: "Kimlik bilgisi okunamadı" };
    }
    try {
      const items = account.provider === "gmail"
        ? await fetchGmailMessages(account, cred)
        : await imapFetcher(cred);
      const res = storeMessages(account.user_id, account.id, items);
      q("UPDATE dot_mail_accounts SET status='connected', last_sync=?, last_error='' WHERE id=?").run(clock(), account.id);
      return { id: account.id, ok: true, fetched: items.length, ...res };
    } catch (err) {
      const msg = clip(err?.message || "Senkronizasyon başarısız", 220);
      q("UPDATE dot_mail_accounts SET status='error', last_error=? WHERE id=?").run(msg, account.id);
      return { id: account.id, ok: false, error: msg };
    }
  }

  function upsertGmailAccount(userId, { email, access, refresh = "", expires = 0 }) {
    const cleanEmail = clip(email || "gmail@hesap", 160);
    const existing = q("SELECT * FROM dot_mail_accounts WHERE user_id=? AND provider='gmail' ORDER BY created DESC").all(userId);
    const match = existing.find(row => (safeDec(row.email) || row.email).toLowerCase() === cleanEmail.toLowerCase());
    let prevCred = {};
    if (match) {
      try { prevCred = JSON.parse(decKey(match.credentials_enc)); } catch { }
    }
    const cred = {
      access: String(access || ""),
      refresh: String(refresh || prevCred.refresh || ""),
      expires: Number(expires) || (clock() + 3500 * 1000),
      email: cleanEmail
    };
    const label = "Gmail · " + cleanEmail.split("@")[0];
    if (match) {
      q("UPDATE dot_mail_accounts SET email=?, label=?, credentials_enc=?, status='connected', last_error='' WHERE id=? AND user_id=?")
        .run(encKey(cleanEmail), label, encKey(JSON.stringify(cred)), match.id, userId);
      return formatAccount(q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(match.id, userId));
    }
    const count = q("SELECT COUNT(*) AS n FROM dot_mail_accounts WHERE user_id=?").get(userId).n;
    need(count < 8, 409, "En fazla 8 posta hesabı bağlayabilirsin");
    const id = "macc_" + randomUUID().replace(/-/g, "").slice(0, 14);
    q(`INSERT INTO dot_mail_accounts(id,user_id,provider,email,label,credentials_enc,status,created)
       VALUES(?,?,?,?,?,?,'connected',?)`).run(
      id, userId, "gmail", encKey(cleanEmail), label, encKey(JSON.stringify(cred)), clock()
    );
    return formatAccount(q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(id, userId));
  }

  function registerBoth(method, subPath, handler) {
    if (adminPrefix) {
      route(method, adminPrefix + subPath, ctx => {
        need(ctx.user, 401);
        return handler({ ...ctx, isAdminRoute: true });
      });
    }
    if (userPrefix) {
      route(method, userPrefix + subPath, ctx => {
        need(ctx.user, 401);
        return handler({ ...ctx, isAdminRoute: false });
      });
    }
  }

  function buildImapConfig(user, body = {}) {
    if (body.configId && hasTable("user_mail_configs")) {
      const saved = q("SELECT * FROM user_mail_configs WHERE id=? AND user_id=?").get(String(body.configId), user.id);
      need(saved, 404, "Kayıtlı posta yapılandırması bulunamadı");
      need(saved.imap_host && saved.smtp_user && saved.smtp_pass_enc, 400, "Kayıtlı posta ayarında IMAP sunucusu, kullanıcı ve şifre tanımlı olmalı");
      return {
        label: saved.label || saved.smtp_user,
        email: saved.from_addr || saved.smtp_user,
        imapHost: validateHost(saved.imap_host, "IMAP"),
        imapPort: Number(saved.imap_port) || 993,
        imapSecure: Number(saved.imap_port || 993) === 993,
        smtpHost: validateHost(saved.smtp_host || saved.imap_host, "SMTP"),
        smtpPort: Number(saved.smtp_port) || 465,
        user: saved.smtp_user,
        pass: decKey(saved.smtp_pass_enc)
      };
    }
    const preset = body.preset ? MAIL_PRESETS.find(p => p.id === body.preset) : null;
    const email = clip(body.email || body.user, 160);
    need(EMAIL_RE.test(email), 400, "Geçerli bir e-posta adresi gir");
    const imapHost = validateHost(body.imapHost || preset?.imapHost, "IMAP");
    const smtpHost = validateHost(body.smtpHost || preset?.smtpHost || imapHost, "SMTP");
    const pass = String(body.pass || "");
    need(pass.length >= 4 && pass.length <= 300, 400, "Posta şifresi veya uygulama şifresi gerekli");
    const imapPort = Math.max(1, Math.min(65535, Number(body.imapPort || preset?.imapPort) || 993));
    const smtpPort = Math.max(1, Math.min(65535, Number(body.smtpPort || preset?.smtpPort) || 465));
    return {
      label: clip(body.label || email.split("@")[0], 80),
      email,
      imapHost,
      imapPort,
      imapSecure: body.imapSecure !== undefined ? !!body.imapSecure : imapPort === 993,
      smtpHost,
      smtpPort,
      plain: !!body.plain && allowLocal,
      user: clip(body.user || email, 160),
      pass
    };
  }

  // ---- Routes ----

  registerBoth("GET", "/status", ({ user }) => {
    const accounts = q("SELECT * FROM dot_mail_accounts WHERE user_id=? ORDER BY created DESC").all(user.id).map(formatAccount);
    const savedConfigs = hasTable("user_mail_configs")
      ? q("SELECT id,label,provider,domain,smtp_host,smtp_port,smtp_user,from_addr,imap_host,imap_port,smtp_pass_set FROM user_mail_configs WHERE user_id=? ORDER BY updated DESC LIMIT 10").all(user.id)
      : [];
    return {
      gmailConfigured: isGmailConfigured(),
      presets: MAIL_PRESETS,
      accounts,
      savedConfigs,
      summary: summaryFor(user.id)
    };
  });

  registerBoth("POST", "/gmail/authorize", ({ user, body, isAdminRoute }) => {
    const cfg = googleCfg();
    need(cfg.id && cfg.secret, 503, "Gmail OAuth kurulumu gerekiyor (Yönetim › Google & Workspace). IMAP/SMTP ile hemen bağlanabilirsin.");
    const rawReturn = String(body?.returnTo || "").trim();
    const returnTo = rawReturn === "ana" || rawReturn === "posta" || rawReturn === "baglantilar"
      ? rawReturn
      : (isAdminRoute ? "ana" : "posta");
    const state = nonce();
    const verifier = nonce();
    q(`INSERT INTO dot_mail_oauth(user_id,state,verifier,expires,session_version,return_to) VALUES(?,?,?,?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET state=excluded.state,verifier=excluded.verifier,expires=excluded.expires,session_version=excluded.session_version,return_to=excluded.return_to`)
      .run(user.id, sha256(state), verifier, clock() + 600000, user.session_version ?? 0, returnTo);
    const params = new URLSearchParams({
      client_id: cfg.id,
      redirect_uri: gmailCallback,
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      scope: "openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send",
      code_challenge_method: "S256",
      code_challenge: sha256(verifier),
      state
    });
    return { url: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(), returnTo };
  });

  route("GET", "/api/dot/mail/gmail/callback", async ({ url, res }) => {
    const back = (status, target = "ana") => {
      const loc = target === "ana"
        ? `${site}/#ana?dotMail=${status}`
        : `${site}/#${target}?gmail=${status}`;
      res.writeHead(302, { Location: loc, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      res.end();
      return null;
    };
    const cfg = googleCfg();
    const state = url.searchParams.get("state") || "";
    const code = url.searchParams.get("code") || "";
    const row = cfg.id && cfg.secret && /^[\w-]{43}$/.test(state)
      ? q("SELECT * FROM dot_mail_oauth WHERE state=? AND expires>?").get(sha256(state), clock())
      : null;
    const ret = row?.return_to || "ana";
    const uVer = row ? q("SELECT session_version FROM users WHERE id=?").get(row.user_id) : null;
    if (!row || !code || (uVer?.session_version ?? 0) !== row.session_version) return back("error", ret);
    q("DELETE FROM dot_mail_oauth WHERE state=?").run(row.state);
    try {
      const tr = await fetcher("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.id,
          client_secret: cfg.secret,
          code,
          code_verifier: row.verifier,
          redirect_uri: gmailCallback,
          grant_type: "authorization_code"
        }),
        signal: AbortSignal.timeout(10000)
      });
      const tok = await tr.json().catch(() => null);
      if (!tr.ok || !tok?.access_token) return back("error", ret);
      const profRes = await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
        headers: { Authorization: "Bearer " + tok.access_token },
        signal: AbortSignal.timeout(8000)
      });
      const prof = await profRes.json().catch(() => ({}));
      const email = clip(prof?.emailAddress || "gmail@hesap", 160);
      upsertGmailAccount(row.user_id, {
        email,
        access: tok.access_token,
        refresh: tok.refresh_token || "",
        expires: clock() + (Number(tok.expires_in) || 3500) * 1000
      });
      return back("ok", ret);
    } catch {
      return back("error", ret);
    }
  });

  registerBoth("POST", "/test", async ({ user, body }) => {
    if (body?.accountId) {
      const acc = q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(clip(body.accountId, 64), user.id);
      need(acc, 404, "Posta hesabı bulunamadı");
      const res = await syncAccount(acc);
      return { ok: !!res.ok, tested: true, error: res.error || "", account: formatAccount(q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(acc.id, user.id)) };
    }
    const cfg = buildImapConfig(user, body);
    const items = await imapFetcher(cfg, { limit: 1 });
    return { ok: true, tested: true, sampleCount: Array.isArray(items) ? items.length : 0 };
  });

  registerBoth("POST", "/connect/imap", ({ user, body }) => {
    const cfg = buildImapConfig(user, body);
    const saveImap = () => {
      const count = q("SELECT COUNT(*) AS n FROM dot_mail_accounts WHERE user_id=?").get(user.id).n;
      need(count < 8, 409, "En fazla 8 posta hesabı bağlayabilirsin");
      const id = "macc_" + randomUUID().replace(/-/g, "").slice(0, 14);
      q(`INSERT INTO dot_mail_accounts(id,user_id,provider,email,label,credentials_enc,status,created)
         VALUES(?,?,?,?,?,?,'connected',?)`).run(
        id, user.id, "imap", encKey(cfg.email), cfg.label, encKey(JSON.stringify(cfg)), clock()
      );
      return formatAccount(q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(id, user.id));
    };
    if (body?.testConnection === true) {
      return Promise.resolve(imapFetcher(cfg, { limit: 1 })).then(() => ({ tested: true, account: saveImap() }));
    }
    return { account: saveImap() };
  });

  registerBoth("DELETE", "/accounts/:id", ({ user, params }) => {
    q("DELETE FROM dot_mail_accounts WHERE id=? AND user_id=?").run(params.id, user.id);
    return { ok: true };
  });

  registerBoth("POST", "/sync", async ({ user, body }) => {
    const targetId = body?.accountId ? clip(body.accountId, 64) : "";
    const accounts = targetId
      ? q("SELECT * FROM dot_mail_accounts WHERE user_id=? AND id=?").all(user.id, targetId)
      : q("SELECT * FROM dot_mail_accounts WHERE user_id=?").all(user.id);
    if (targetId) need(accounts.length > 0, 404, "Posta hesabı bulunamadı");
    const results = [];
    for (const acc of accounts) results.push(await syncAccount(acc));
    return { synced: results, summary: summaryFor(user.id) };
  });

  registerBoth("GET", "/inbox", ({ user, url }) => {
    const folder = clip(url.searchParams.get("folder") || "ozet", 24).toLowerCase();
    const query = clip(url.searchParams.get("q") || "", 120).toLowerCase();
    const accountId = clip(url.searchParams.get("accountId") || "", 64);
    const limitRaw = Number(url.searchParams.get("limit"));
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(100, Math.round(limitRaw)) : 80;
    let sql = "SELECT * FROM dot_mail_messages WHERE user_id=? ";
    const args = [user.id];
    if (accountId) {
      sql += "AND account_id=? ";
      args.push(accountId);
    }
    if (folder === "gonderilenler") sql += "AND sent=1 ";
    else if (folder === "arsiv") sql += "AND archived=1 ";
    else if (folder === "okunmamis" || folder === "unread") sql += "AND archived=0 AND sent=0 AND unread=1 ";
    else if (folder === "acil") sql += "AND archived=0 AND sent=0 AND category='acil' ";
    else if (folder === "onemli") sql += "AND archived=0 AND sent=0 AND category='onemli' ";
    else if (folder === "ozet") sql += "AND archived=0 AND sent=0 ";
    else sql += "AND archived=0 AND sent=0 ";
    sql += "ORDER BY CASE WHEN category='acil' THEN 0 WHEN category='onemli' THEN 1 ELSE 2 END, received_at DESC LIMIT ?";
    args.push(limit);
    let items = q(sql).all(...args).map(r => formatMessage(r, false));
    if (query) {
      items = items.filter(m =>
        m.subject.toLowerCase().includes(query) ||
        m.from.toLowerCase().includes(query) ||
        m.summary.toLowerCase().includes(query) ||
        m.snippet.toLowerCase().includes(query)
      );
    }
    const summary = summaryFor(user.id);
    const briefing = summary.accounts === 0
      ? "Henüz bağlı posta hesabın yok. Gmail OAuth veya IMAP/SMTP (Hostinger, Outlook, iCloud vb.) bağlayarak gelen kutunu yönetebilirsin."
      : `Gelen kutusunda ${summary.unread} okunmamış posta var (${summary.urgent} acil, ${summary.important} önemli, ${summary.drafts} onay bekleyen taslak).`;
    return { folder, briefing, summary, messages: items };
  });

  registerBoth("GET", "/messages/:id", ({ user, params }) => {
    const row = q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "E-posta bulunamadı");
    if (row.unread) q("UPDATE dot_mail_messages SET unread=0 WHERE id=? AND user_id=?").run(row.id, user.id);
    return { message: formatMessage(q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(row.id, user.id), true) };
  });

  registerBoth("PATCH", "/messages/:id", ({ user, params, body }) => {
    const row = q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "E-posta bulunamadı");
    const unread = body.unread !== undefined ? (body.unread ? 1 : 0) : row.unread;
    const archived = body.archived !== undefined ? (body.archived ? 1 : 0) : row.archived;
    const category = typeof body.category === "string" && ["acil", "onemli", "ozet"].includes(body.category)
      ? body.category
      : row.category;
    q("UPDATE dot_mail_messages SET unread=?, archived=?, category=? WHERE id=? AND user_id=?")
      .run(unread, archived, category, row.id, user.id);
    return {
      ok: true,
      message: formatMessage(q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(row.id, user.id), true),
      summary: summaryFor(user.id)
    };
  });

  registerBoth("POST", "/messages/:id/archive", ({ user, params, body }) => {
    const row = q("SELECT id FROM dot_mail_messages WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "E-posta bulunamadı");
    const archived = body.archived === false ? 0 : 1;
    q("UPDATE dot_mail_messages SET archived=? WHERE id=? AND user_id=?").run(archived, row.id, user.id);
    return { ok: true, archived: !!archived };
  });

  registerBoth("POST", "/messages/:id/summarize", async ({ user, params }) => {
    const row = q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "E-posta bulunamadı");
    const msg = formatMessage(row, true);
    let summary = msg.summary;
    let suggestedReply = "";
    if (typeof chatDot === "function") {
      try {
        const raw = await chatDot(user, [
          {
            role: "system",
            content: "Sen Dot e-posta asistanısın. Verilen e-postayı kısa Türkçe özetle ve gerekiyorsa nazik, net bir Türkçe yanıt taslağı öner. Yalnız JSON döndür: {\"summary\":\"...\",\"category\":\"acil|onemli|ozet\",\"suggestedReply\":\"...\"}."
          },
          { role: "user", content: JSON.stringify({ from: msg.from, subject: msg.subject, body: msg.body.slice(0, 3500) }) }
        ]);
        const parsed = JSON.parse(String(raw || "").trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
        if (typeof parsed?.summary === "string" && parsed.summary.trim()) {
          summary = clip(parsed.summary, 400);
          const cat = ["acil", "onemli", "ozet"].includes(parsed.category) ? parsed.category : msg.category;
          q("UPDATE dot_mail_messages SET summary_enc=?, category=? WHERE id=? AND user_id=?")
            .run(encKey(summary), cat, row.id, user.id);
        }
        if (typeof parsed?.suggestedReply === "string") suggestedReply = clip(parsed.suggestedReply, 2000);
      } catch { /* mevcut kural tabanlı özeti koru */ }
    }
    return { summary, suggestedReply, message: formatMessage(q("SELECT * FROM dot_mail_messages WHERE id=? AND user_id=?").get(row.id, user.id), true) };
  });

  registerBoth("GET", "/drafts", ({ user }) => ({
    drafts: q("SELECT * FROM dot_mail_drafts WHERE user_id=? ORDER BY created DESC LIMIT 40").all(user.id).map(formatDraft)
  }));

  registerBoth("POST", "/drafts", ({ user, body }) => {
    const to = clip(body.to, 200);
    const subject = clip(body.subject, 240);
    const content = clip(body.body, 12000);
    need(EMAIL_RE.test(to.match(/<([^>]+)>/)?.[1] || to), 400, "Geçerli bir alıcı e-posta adresi gir");
    need(subject.length >= 1, 400, "E-posta konusu gerekli");
    need(content.length >= 2, 400, "E-posta metni en az 2 karakter olmalı");
    const accountId = body.accountId ? clip(body.accountId, 64) : (q("SELECT id FROM dot_mail_accounts WHERE user_id=? ORDER BY created DESC LIMIT 1").get(user.id)?.id || "");
    const id = "mdrf_" + randomUUID().replace(/-/g, "").slice(0, 14);
    q(`INSERT INTO dot_mail_drafts(id,user_id,account_id,reply_to_id,to_enc,subject_enc,body_enc,status,created)
       VALUES(?,?,?,?,?,?,?,'pending_approval',?)`).run(
      id, user.id, accountId, clip(body.replyToId || "", 64),
      encKey(to), encKey(subject), encKey(content), clock()
    );
    return { draft: formatDraft(q("SELECT * FROM dot_mail_drafts WHERE id=? AND user_id=?").get(id, user.id)) };
  });

  registerBoth("PATCH", "/drafts/:id", ({ user, params, body }) => {
    const existing = q("SELECT * FROM dot_mail_drafts WHERE id=? AND user_id=?").get(params.id, user.id);
    need(existing, 404, "Taslak bulunamadı");
    need(existing.status !== "sent", 409, "Gönderilmiş taslak düzenlenemez");
    const to = body.to !== undefined ? clip(body.to, 200) : safeDec(existing.to_enc);
    const subject = body.subject !== undefined ? clip(body.subject, 240) : safeDec(existing.subject_enc);
    const content = body.body !== undefined ? clip(body.body, 12000) : safeDec(existing.body_enc);
    need(EMAIL_RE.test(to.match(/<([^>]+)>/)?.[1] || to), 400, "Geçerli bir alıcı e-posta adresi gir");
    need(subject.length >= 1 && content.length >= 2, 400, "Konu ve içerik boş olamaz");
    q("UPDATE dot_mail_drafts SET to_enc=?, subject_enc=?, body_enc=?, status='pending_approval', error='' WHERE id=? AND user_id=?")
      .run(encKey(to), encKey(subject), encKey(content), existing.id, user.id);
    return { draft: formatDraft(q("SELECT * FROM dot_mail_drafts WHERE id=? AND user_id=?").get(existing.id, user.id)) };
  });

  registerBoth("POST", "/drafts/:id/send", async ({ user, params }) => {
    const draft = q("SELECT * FROM dot_mail_drafts WHERE id=? AND user_id=?").get(params.id, user.id);
    need(draft, 404, "Taslak bulunamadı");
    need(draft.status !== "sent", 409, "Bu e-posta zaten gönderildi");
    const account = draft.account_id
      ? q("SELECT * FROM dot_mail_accounts WHERE id=? AND user_id=?").get(draft.account_id, user.id)
      : q("SELECT * FROM dot_mail_accounts WHERE user_id=? ORDER BY created DESC LIMIT 1").get(user.id);
    need(account, 412, "Gönderim için önce bir posta hesabı (Gmail veya IMAP/SMTP) bağla");
    const to = safeDec(draft.to_enc);
    const subject = safeDec(draft.subject_enc);
    const bodyText = safeDec(draft.body_enc);
    const fromEmail = safeDec(account.email);
    let cred;
    try { cred = JSON.parse(decKey(account.credentials_enc)); }
    catch { need(false, 412, "Posta hesabı kimliği okunamadı; yeniden bağla."); }
    const escHtml = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/\r?\n/g, "<br>");
    const raw = buildMessage({ from: fromEmail, to, subject, text: bodyText, html: `<div style="font-family:sans-serif;line-height:1.5">${escHtml(bodyText)}</div>` });
    try {
      if (account.provider === "gmail") {
        const active = await refreshGmailToken(account, cred);
        const res = await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
          method: "POST",
          headers: { Authorization: "Bearer " + active.access, "Content-Type": "application/json" },
          body: JSON.stringify({ raw: Buffer.from(raw).toString("base64url") }),
          signal: AbortSignal.timeout(15000)
        });
        need(res.ok, res.status === 401 ? 412 : 502, res.status === 401 ? "Gmail gönderme izni geçersiz; yeniden bağla." : "Gmail üzerinden gönderilemedi.");
      } else {
        await smtpSender({
          host: cred.smtpHost,
          port: cred.smtpPort,
          user: cred.user,
          pass: cred.pass,
          plain: !!cred.plain
        }, { from: fromEmail, to, raw });
      }
      const now = clock();
      q("UPDATE dot_mail_drafts SET status='sent', error='', sent_at=? WHERE id=? AND user_id=?").run(now, draft.id, user.id);
      const sentId = "sent_" + randomUUID().replace(/-/g, "").slice(0, 14);
      q(`INSERT INTO dot_mail_messages(
          id,user_id,account_id,remote_id,thread_id,from_enc,to_enc,subject_enc,snippet_enc,body_enc,
          received_at,unread,category,priority,summary_enc,suggested_action,archived,sent
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,'ozet',1,?,'',0,1)`).run(
        sentId, user.id, account.id, "sent:" + draft.id, draft.reply_to_id || draft.id,
        encKey(fromEmail), encKey(to), encKey(subject), encKey(clip(bodyText, 220)), encKey(bodyText),
        now, encKey("Gönderildi · " + clip(bodyText, 180))
      );
      return { ok: true, draft: formatDraft(q("SELECT * FROM dot_mail_drafts WHERE id=? AND user_id=?").get(draft.id, user.id)) };
    } catch (err) {
      const msg = clip(err?.message || "Gönderim başarısız", 220);
      q("UPDATE dot_mail_drafts SET status='error', error=? WHERE id=? AND user_id=?").run(msg, draft.id, user.id);
      need(false, err?.code || 502, msg);
    }
  });

  registerBoth("DELETE", "/drafts/:id", ({ user, params }) => {
    q("DELETE FROM dot_mail_drafts WHERE id=? AND user_id=?").run(params.id, user.id);
    return { ok: true };
  });

  // QR Asistan / asistan görevleri için: son postalar (şifresi çözülmüş, gövde kısaltılmış) ve tüm hesapları eşitleme
  function recentFor(userId, { limit = 40, days = 14 } = {}) {
    const since = clock() - Math.max(1, days) * 864e5;
    return q("SELECT * FROM dot_mail_messages WHERE user_id=? AND archived=0 AND sent=0 AND received_at>=? ORDER BY received_at DESC LIMIT ?")
      .all(userId, since, Math.max(1, Math.min(100, limit)))
      .map(r => { const m = formatMessage(r, true); m.body = clip(m.body, 1500); return m; });
  }
  async function syncUser(userId) {
    const out = [];
    for (const a of q("SELECT * FROM dot_mail_accounts WHERE user_id=?").all(userId)) out.push(await syncAccount(a));
    return out;
  }
  function statusFor(userId) {
    const rows = q("SELECT provider FROM dot_mail_accounts WHERE user_id=?").all(userId);
    return { accounts: rows.length, gmail: rows.filter(r => r.provider === "gmail").length };
  }

  return { summaryFor, syncAccount, upsertGmailAccount, recentFor, syncUser, statusFor };
}
