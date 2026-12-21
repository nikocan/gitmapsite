// Sunucu Bağla: kullanıcının sunucusuna SSH ile bağlanıp Gitmapp yayın ajanını (Docker + Caddy + ajan) kurar.
// İki yol: (1) Hostinger API anahtarı bağlıysa Gitmapp anahtarını VPS'e kendisi ekler,
// (2) herhangi bir Ubuntu/Debian sunucu: kullanıcı tek satırlık anahtar komutunu bir kez çalıştırır.
// Yalnız node: modülleri. SSH için sistemdeki OpenSSH istemcisi (ssh) kullanılır; npm paketi yok.
// Özel anahtar şifreli saklanır, yalnız bağlantı süresince 0600 izinli geçici dosyaya yazılır ve silinir.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { hostAllowed } from "./hostinger-deploy.mjs";

const USER_RE = /^[a-z_][a-z0-9_-]{0,31}$/;
const HOST_RE = /^[a-z0-9.-]{1,220}$|^[0-9a-f:]{2,45}$/i;
const ANSI_RE = /\x1b\[[0-9;]*m/g;

export const CONNECT_STEPS = [
  { step: 1, key: "hedef", title: "Sunucu bulunuyor" },
  { step: 2, key: "anahtar", title: "Gitmapp erişim anahtarı ekleniyor" },
  { step: 3, key: "baglanti", title: "Güvenli bağlantı kuruluyor" },
  { step: 4, key: "kurulum", title: "Docker, Caddy ve yayın ajanı kuruluyor" },
  { step: 5, key: "dogrulama", title: "Yayın ajanı doğrulanıyor" },
  { step: 6, key: "kayit", title: "Bağlantı kaydediliyor" }
];

function sshString(buf) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(buf.length);
  return Buffer.concat([len, buf]);
}
function mpint(b64url) {
  let b = Buffer.from(b64url, "base64url");
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return sshString(b);
}

// RSA 3072 anahtar çifti; özel anahtar OpenSSH'in okuduğu PKCS#1 PEM, açık anahtar "ssh-rsa ..." biçimindedir.
export function generateSshKeyPair(comment = "gitmapp") {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 3072,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" }
  });
  const jwk = crypto.createPublicKey(publicKey).export({ format: "jwk" });
  const blob = Buffer.concat([sshString(Buffer.from("ssh-rsa")), mpint(jwk.e), mpint(jwk.n)]);
  return {
    privateKey,
    publicKey: `ssh-rsa ${blob.toString("base64")} ${comment}`,
    fingerprint: "SHA256:" + crypto.createHash("sha256").update(blob).digest("base64").replace(/=+$/, "")
  };
}

export function installCommandFor(publicKey) {
  const key = String(publicKey).replace(/'/g, "");
  return `mkdir -p ~/.ssh && chmod 700 ~/.ssh && grep -qxF '${key}' ~/.ssh/authorized_keys 2>/dev/null || echo '${key}' >> ~/.ssh/authorized_keys; chmod 600 ~/.ssh/authorized_keys`;
}

// Kurulum çıktısındaki sırrı gizler; adım ilerlemesini (==> 3/6) yüzdeye çevirir.
export function readInstallLine(raw) {
  const line = String(raw || "").replace(ANSI_RE, "").replace(/\r/g, "").trimEnd();
  const secret = /Webhook Secret\s*:\s*(\S+)/.exec(line);
  const prog = /==>\s*(\d)\/(\d)\b/.exec(line);
  return {
    line: secret ? line.replace(secret[1], "••••••••") : line,
    secret: secret ? secret[1] : null,
    pct: prog ? Math.round((Number(prog[1]) / Number(prog[2])) * 100) : null
  };
}

export function cleanHost(raw) {
  const h = String(raw || "").trim().toLowerCase().replace(/^ssh:\/\//, "").replace(/^[^@]+@/, "").replace(/^\[|\]$/g, "");
  return HOST_RE.test(h) ? h : "";
}

// Sistemdeki ssh ile uzak komut çalıştırır; çıktıyı satır satır onLine'a verir.
export function defaultRunSsh({ host, port, username, privateKey, knownHosts, command, stdin, timeoutMs, onLine }) {
  return new Promise((resolve) => {
    let dir;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-ssh-"));
    } catch (e) {
      return resolve({ code: -1, error: "temp", knownHosts });
    }
    const keyFile = path.join(dir, "id");
    const khFile = path.join(dir, "known_hosts");
    fs.writeFileSync(keyFile, privateKey, { mode: 0o600 });
    fs.writeFileSync(khFile, knownHosts || "", { mode: 0o600 });
    const args = [
      "-i", keyFile, "-p", String(port),
      "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes", "-o", "PasswordAuthentication=no",
      "-o", "StrictHostKeyChecking=accept-new", "-o", `UserKnownHostsFile=${khFile}`,
      "-o", "ConnectTimeout=12", "-o", "ServerAliveInterval=15", "-o", "LogLevel=ERROR",
      `${username}@${host}`, command
    ];
    let child;
    let buf = "";
    let errBuf = "";
    const finish = (res) => {
      let kh = knownHosts;
      try { kh = fs.readFileSync(khFile, "utf8"); } catch {}
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
      resolve({ ...res, knownHosts: kh, stderr: errBuf.slice(-2000) });
    };
    try {
      child = spawn("ssh", args, { stdio: ["pipe", "pipe", "pipe"] });
    } catch {
      return finish({ code: -1, error: "no_ssh" });
    }
    const timer = setTimeout(() => { try { child.kill("SIGTERM"); } catch {} }, timeoutMs || 60000);
    const push = (chunk) => {
      buf += chunk.toString("utf8");
      const parts = buf.split("\n");
      buf = parts.pop() || "";
      for (const p of parts) onLine?.(p);
    };
    child.stdout.on("data", push);
    child.stderr.on("data", (c) => { errBuf += c.toString("utf8"); push(c); });
    child.on("error", (e) => { clearTimeout(timer); finish({ code: -1, error: e.code === "ENOENT" ? "no_ssh" : "spawn" }); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (buf) onLine?.(buf);
      finish({ code: code ?? -1 });
    });
    if (stdin) child.stdin.end(stdin);
    else child.stdin.end();
  });
}

function sshErrorText(r) {
  const e = String(r.stderr || "");
  if (r.error === "no_ssh") return "Gitmapp sunucusunda SSH istemcisi bulunamadı; yöneticiye bildir (openssh-client kurulmalı).";
  if (/Permission denied|publickey/i.test(e)) return "Sunucu Gitmapp anahtarını kabul etmedi. Anahtar komutunu sunucunda bir kez çalıştırıp tekrar dene.";
  if (/Host key verification failed|REMOTE HOST IDENTIFICATION HAS CHANGED/i.test(e)) return "Sunucunun kimliği önceki bağlantıdan farklı. Sunucu yeniden kurulduysa “Sunucu kimliğini sıfırla” ile tekrar dene.";
  if (/timed out|No route|Connection refused|Could not resolve/i.test(e)) return "Sunucuya ulaşılamadı. IP adresini, SSH portunu ve sunucunun açık olduğunu kontrol et.";
  return "SSH bağlantısı kurulamadı" + (e ? ": " + e.split("\n").filter(Boolean).pop().slice(0, 160) : ".");
}

export function registerServerConnect({
  db, route, need, encKey, decKey,
  readKey = () => null,
  saveAgentConfig = null,
  ownApp = null,
  scriptPath,
  hostingerBase = "https://developers.hostinger.com",
  fetchImpl = globalThis.fetch,
  runSsh = defaultRunSsh,
  allowLocal = false,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  keyWaitTries = 6,
  keyWaitMs = 10000,
  agentPort = 9090
}) {
  const q = (sql) => db.prepare(sql);
  const now = () => new Date().toISOString();
  db.exec(`
    CREATE TABLE IF NOT EXISTS server_connect_keys (
      user_id TEXT PRIMARY KEY,
      priv_enc TEXT NOT NULL,
      pub TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      hostinger_key_id TEXT,
      created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS server_known_hosts (
      user_id TEXT NOT NULL,
      host TEXT NOT NULL,
      port INTEGER NOT NULL,
      lines TEXT NOT NULL DEFAULT '',
      updated TEXT NOT NULL,
      PRIMARY KEY (user_id, host, port)
    );
    CREATE TABLE IF NOT EXISTS server_connect_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      method TEXT NOT NULL,
      host TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      error TEXT,
      steps_json TEXT NOT NULL DEFAULT '[]',
      created TEXT NOT NULL,
      finished TEXT
    );
  `);

  function keyFor(userId, rotate = false) {
    let row = q("SELECT * FROM server_connect_keys WHERE user_id=?").get(userId);
    if (!row || rotate) {
      const k = generateSshKeyPair("gitmapp-" + String(userId).slice(0, 12));
      q(`INSERT INTO server_connect_keys (user_id, priv_enc, pub, fingerprint, hostinger_key_id, created) VALUES (?, ?, ?, ?, NULL, ?)
         ON CONFLICT(user_id) DO UPDATE SET priv_enc=excluded.priv_enc, pub=excluded.pub, fingerprint=excluded.fingerprint, hostinger_key_id=NULL, created=excluded.created`)
        .run(userId, encKey(k.privateKey), k.publicKey, k.fingerprint, now());
      row = q("SELECT * FROM server_connect_keys WHERE user_id=?").get(userId);
    }
    return row;
  }
  const publicKey = (row) => ({ publicKey: row.pub, fingerprint: row.fingerprint, installCommand: installCommandFor(row.pub), created: row.created });

  const hostingerToken = (userId) => readKey(userId, "hostinger")?.key || "";
  async function hapi(token, method, p, body) {
    let r;
    try {
      r = await fetchImpl(hostingerBase + p, {
        method,
        headers: { Authorization: "Bearer " + token, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20000)
      });
    } catch {
      return { ok: false, status: 0, data: null };
    }
    let data = null;
    try { data = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, data };
  }
  const list = (d) => (Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []);
  const vmIp = (vm) => {
    const v4 = Array.isArray(vm?.ipv4) ? vm.ipv4 : [];
    return String(v4[0]?.address || v4[0] || vm?.ip_address || "").trim();
  };

  route("GET", "/api/server-connect/key", ({ user }) => {
    need(user, 401, "Giriş yapın");
    return publicKey(keyFor(user.id));
  });

  route("POST", "/api/server-connect/key/rotate", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(body?.confirm === true, 428, "Anahtarı yenilemek eski anahtarla bağlanan sunucuların bağlantısını keser; onaylayıp tekrar dene.");
    return publicKey(keyFor(user.id, true));
  });

  route("POST", "/api/server-connect/known-host/reset", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const host = cleanHost(body?.host);
    need(host, 400, "Geçerli bir sunucu adresi gir.");
    q("DELETE FROM server_known_hosts WHERE user_id=? AND host=?").run(user.id, host);
    return { ok: true };
  });

  route("GET", "/api/server-connect/hostinger/vms", async ({ user }) => {
    need(user, 401, "Giriş yapın");
    const token = hostingerToken(user.id);
    if (!token) return { connected: false, vms: [], message: "Hostinger API anahtarı bağlı değil. Bağlantılar › Hostinger'dan bağlarsan VPS'lerin burada listelenir." };
    const r = await hapi(token, "GET", "/api/vps/v1/virtual-machines");
    need(r.status !== 401 && r.status !== 403, 403, "Hostinger anahtarı VPS bilgilerini okuyamıyor; hPanel › API bölümünden VPS iznini aç.");
    need(r.ok, 502, "Hostinger VPS listesi alınamadı; biraz sonra tekrar dene.");
    const vms = list(r.data).slice(0, 30).map((vm) => ({
      id: Number(vm.id),
      hostname: String(vm.hostname || "VPS " + vm.id),
      ip: vmIp(vm),
      state: String(vm.state || "unknown"),
      plan: String(vm.plan || "")
    })).filter((v) => v.id);
    return { connected: true, vms };
  });

  route("GET", "/api/server-connect/runs", ({ user }) => {
    need(user, 401, "Giriş yapın");
    return { runs: q("SELECT id, method, host, status, error, created, finished FROM server_connect_runs WHERE user_id=? ORDER BY created DESC LIMIT 10").all(user.id) };
  });

  async function attachHostingerKey(user, keyRow, vmId, emit) {
    const token = hostingerToken(user.id);
    need(token, 412, "Hostinger API anahtarı bağlı değil.");
    let keyId = keyRow.hostinger_key_id;
    if (!keyId) {
      const created = await hapi(token, "POST", "/api/vps/v1/public-keys", { name: "Gitmapp " + keyRow.fingerprint.slice(7, 15), key: keyRow.pub });
      keyId = created.data?.id || created.data?.data?.id;
      if (!keyId) {
        const all = await hapi(token, "GET", "/api/vps/v1/public-keys");
        const body = keyRow.pub.split(" ")[1];
        keyId = list(all.data).find((k) => String(k.key || "").includes(body))?.id;
      }
      need(keyId, 502, "Gitmapp anahtarı Hostinger hesabına eklenemedi; API anahtarının VPS iznini kontrol et.");
      q("UPDATE server_connect_keys SET hostinger_key_id=? WHERE user_id=?").run(String(keyId), user.id);
    }
    const att = await hapi(token, "POST", `/api/vps/v1/public-keys/attach/${vmId}`, { ids: [Number(keyId)] });
    need(att.ok || att.status === 409 || att.status === 422, 502, "Anahtar VPS'e bağlanamadı (Hostinger " + att.status + ").");
    emit({ type: "log", line: "Gitmapp anahtarı Hostinger üzerinden VPS'e eklendi." });
  }

  // Sunucuya bağlanıp Gitmapp yayın ajanını kurar (SSE akışı).
  route("POST", "/api/server-connect/run", async ({ user, body, res, cors = {} }) => {
    need(user, 401, "Giriş yapın");
    need(body?.confirm === true, 428, "Kurulum sunucuna Docker, Caddy ve Gitmapp ajanını yükler. Onaylayıp başlat.");
    const method = body.method === "hostinger" ? "hostinger" : "ssh";
    const appId = String(body.appId || "").trim();
    if (appId && ownApp) ownApp(user, appId);
    const port = Number(body.port || 22);
    need(Number.isInteger(port) && (port === 22 || (port >= 1024 && port <= 65535)), 400, "SSH portu 22 ya da 1024–65535 arasında olmalı.");
    const username = String(body.username || "root").trim();
    need(USER_RE.test(username), 400, "Geçerli bir kullanıcı adı gir (ör. root).");
    need(fs.existsSync(scriptPath), 500, "Kurulum betiği bulunamadı.");

    const runId = "sc_" + crypto.randomBytes(6).toString("hex");
    const steps = [];
    const wantsStream = !!res && body.stream !== false;
    const emit = (ev) => {
      if (ev.type === "step") steps.push(ev);
      if (wantsStream && !res.destroyed && !res.writableEnded) res.write("data: " + JSON.stringify(ev) + "\n\n");
    };
    const step = (n, status, detail, extra) => emit({ type: "step", step: n, key: CONNECT_STEPS[n - 1].key, status, title: CONNECT_STEPS[n - 1].title, detail, ...(extra || {}) });
    if (wantsStream) {
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no", Connection: "keep-alive", ...cors });
    }
    q("INSERT INTO server_connect_runs (id, user_id, method, status, created) VALUES (?, ?, ?, 'running', ?)").run(runId, user.id, method, now());
    let current = 1;
    let host = "";
    try {
      // 1. Hedef
      step(1, "running", method === "hostinger" ? "Hostinger hesabındaki VPS aranıyor" : "Adres kontrol ediliyor");
      let vmId = null;
      if (method === "hostinger") {
        vmId = Number(body.vmId);
        need(Number.isInteger(vmId) && vmId > 0, 400, "Bir Hostinger VPS seç.");
        const token = hostingerToken(user.id);
        need(token, 412, "Hostinger API anahtarı bağlı değil.");
        const vm = await hapi(token, "GET", `/api/vps/v1/virtual-machines/${vmId}`);
        need(vm.ok, vm.status === 404 ? 404 : 502, "Seçilen VPS Hostinger hesabında bulunamadı.");
        host = cleanHost(vmIp(vm.data?.data || vm.data));
        need(host, 502, "VPS'in IP adresi okunamadı.");
      } else {
        host = cleanHost(body.host);
        need(host, 400, "Geçerli bir sunucu IP adresi ya da alan adı gir.");
      }
      need(await hostAllowed(host, allowLocal), 400, "Özel ağ veya yerel adreslere bağlanılmaz.");
      q("UPDATE server_connect_runs SET host=? WHERE id=?").run(host, runId);
      step(1, "done", `${username}@${host}:${port}`, { host });

      // 2. Anahtar
      current = 2;
      const keyRow = keyFor(user.id);
      step(2, "running", "Anahtar parmak izi " + keyRow.fingerprint);
      if (method === "hostinger") await attachHostingerKey(user, keyRow, vmId, emit);
      step(2, "done", method === "hostinger" ? "Hostinger üzerinden eklendi" : "Sunucuna eklediğin anahtar kullanılacak");

      // 3. Bağlantı
      current = 3;
      step(3, "running", "SSH ile bağlanılıyor");
      const khRow = q("SELECT lines FROM server_known_hosts WHERE user_id=? AND host=? AND port=?").get(user.id, host, port);
      let knownHosts = khRow?.lines || "";
      const privateKey = decKey(keyRow.priv_enc);
      const ssh = (command, stdin, timeoutMs, onLine) => runSsh({ host, port, username, privateKey, knownHosts, command, stdin, timeoutMs, onLine });
      const remember = (kh) => {
        if (!kh || kh === knownHosts) return;
        knownHosts = kh;
        q(`INSERT INTO server_known_hosts (user_id, host, port, lines, updated) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, host, port) DO UPDATE SET lines=excluded.lines, updated=excluded.updated`).run(user.id, host, port, kh.slice(0, 8000), now());
      };
      let probe;
      const out = [];
      const tries = method === "hostinger" ? keyWaitTries : 1;
      for (let i = 0; i < tries; i++) {
        out.length = 0;
        probe = await ssh("echo GM_OK; id -u; (. /etc/os-release 2>/dev/null; echo ${ID:-bilinmiyor} ${VERSION_ID:-})", null, 30000, (l) => out.push(l));
        remember(probe.knownHosts);
        if (probe.code === 0 && out.includes("GM_OK")) break;
        if (probe.error === "no_ssh" || /Host key verification/i.test(probe.stderr || "")) break;
        if (i < tries - 1) {
          emit({ type: "log", line: `Anahtarın sunucuya işlenmesi bekleniyor (${i + 1}/${tries - 1})…` });
          await sleep(keyWaitMs);
        }
      }
      if (!(probe.code === 0 && out.includes("GM_OK"))) {
        const err = new Error(sshErrorText(probe));
        err.code = /anahtar/i.test(err.message) ? "key_missing" : "ssh_failed";
        throw err;
      }
      const uid = out[out.indexOf("GM_OK") + 1];
      const osName = out[out.indexOf("GM_OK") + 2] || "";
      const asRoot = uid === "0";
      need(/ubuntu|debian/i.test(osName) || !osName.trim(), 422, `Otomatik kurulum Ubuntu/Debian sunucular için; bu sunucu: ${osName}.`);
      step(3, "done", `Bağlandı · ${osName.trim() || "Linux"}${asRoot ? "" : " · sudo ile"}`);

      // 4. Kurulum
      current = 4;
      step(4, "running", "Bu adım birkaç dakika sürebilir", { pct: 2 });
      const newSecret = crypto.randomBytes(32).toString("hex");
      const script = `export GITMAPP_WEBHOOK_SECRET='${newSecret}'\nexport AGENT_PORT='${agentPort}'\n` + fs.readFileSync(scriptPath, "utf8");
      let secret = "";
      let lastPct = 2;
      const inst = await ssh(asRoot ? "bash -s" : "sudo -n bash -s", script, 20 * 60 * 1000, (raw) => {
        const r = readInstallLine(raw);
        if (r.secret) secret = r.secret;
        if (r.pct && r.pct > lastPct) {
          lastPct = r.pct;
          emit({ type: "progress", step: 4, pct: Math.min(r.pct, 98) });
        }
        if (r.line.trim()) emit({ type: "log", line: r.line.slice(0, 400) });
      });
      remember(inst.knownHosts);
      if (inst.code !== 0) {
        if (!asRoot && /sudo: a password is required|sudo:/i.test(inst.stderr || "")) {
          throw new Error(`${username} kullanıcısı şifresiz sudo kullanamıyor. root kullanıcısıyla bağlan ya da sudo yetkisi ver.`);
        }
        throw new Error("Kurulum betiği hata ile bitti (çıkış " + inst.code + "). Yukarıdaki kayıtların son satırı nedeni gösterir.");
      }
      secret = secret || newSecret;
      step(4, "done", "Docker, Caddy ve ajan kuruldu", { pct: 100 });

      // 5. Doğrulama
      current = 5;
      step(5, "running", `http://${host}:${agentPort}/health`);
      const agentUrl = `http://${host.includes(":") ? "[" + host + "]" : host}:${agentPort}/deploy`;
      let health = null;
      for (let i = 0; i < 5 && !health; i++) {
        try {
          const r = await fetchImpl(agentUrl.replace(/\/deploy$/, "/health"), { signal: AbortSignal.timeout(6000) });
          const j = r.ok ? await r.json() : null;
          if (j?.ok && j.service === "gitmapp-agent") health = j;
        } catch {}
        if (!health && i < 4) await sleep(3000);
      }
      need(health, 502, `Ajan kuruldu ama ${agentPort} portundan yanıt vermiyor. Sunucu sağlayıcının güvenlik duvarında ${agentPort}/TCP portunu aç.`);
      step(5, "done", `Ajan yanıt veriyor · ${Array.isArray(health.detect) ? health.detect.length + " proje türü" : "hazır"}`);

      // 6. Kayıt
      current = 6;
      step(6, "running", "Yayın ayarlarına yazılıyor");
      const config = saveAgentConfig ? saveAgentConfig(user.id, appId, { vpsIp: host, agentUrl, webhookSecret: secret }) : null;
      step(6, "done", "Artık yayınlar bu sunucuya gider");
      q("UPDATE server_connect_runs SET status='done', steps_json=?, finished=? WHERE id=?").run(JSON.stringify(steps.slice(-20)), now(), runId);
      const done = { type: "done", runId, host, agentUrl, vpsIp: host, detect: health.detect || [], config };
      emit(done);
      if (wantsStream) { if (!res.writableEnded) res.end(); return null; }
      return { ...done, steps };
    } catch (err) {
      const msg = err?.message || String(err);
      step(current, "error", msg);
      q("UPDATE server_connect_runs SET status='error', error=?, steps_json=?, finished=? WHERE id=?").run(msg.slice(0, 500), JSON.stringify(steps.slice(-20)), now(), runId);
      const extra = err?.code === "key_missing" ? { code: "key_missing", installCommand: installCommandFor(keyFor(user.id).pub) } : {};
      if (wantsStream) {
        emit({ type: "error", error: msg, step: current, ...extra });
        if (!res.writableEnded) res.end();
        return null;
      }
      if (typeof err?.code === "number" || err?.status) throw err;
      need(false, 502, msg);
    }
  });

  return { keyFor };
}
