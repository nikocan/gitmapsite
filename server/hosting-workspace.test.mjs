import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerHostingWorkspace, cleanServerPath } from "./hosting-workspace.mjs";

function makeHarness(overrides = {}) {
  const db = new DatabaseSync(":memory:");
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ method, rx, keys, handler });
  };
  const need = (cond, status, message) => {
    if (!cond) {
      const err = new Error(message);
      err.status = status;
      throw err;
    }
  };
  const encKey = (s) => "enc:" + Buffer.from(String(s)).toString("base64");
  const decKey = (s) => Buffer.from(String(s).replace(/^enc:/, ""), "base64").toString("utf8");

  registerHostingWorkspace({
    db, route, need, encKey, decKey,
    readKey: overrides.readKey || (() => null),
    base: (id) => `https://mock.${id}.test`,
    fetchFn: overrides.fetchFn || (async () => ({ ok: false, status: 404, json: async () => null })),
    probeTcp: overrides.probeTcp || (async () => ({ ok: true, ms: 18, banner: "SSH-2.0-OpenSSH_9.6" })),
    mailSender: overrides.mailSender || (async () => ({ ok: true, via: "smtp" })),
    allowLocal: overrides.allowLocal ?? false,
    mailOutbox: overrides.mailOutbox || ""
  });

  async function call(method, rawUrl, { user = null, body = {} } = {}) {
    const url = new URL("https://api.gitmapp.test" + rawUrl);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.rx.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      try {
        const data = await r.handler({ user, body, params, url });
        return { status: 200, data };
      } catch (err) {
        return { status: err.status || 500, data: { error: err.message } };
      }
    }
    return { status: 404, data: { error: "Yol bulunamadı" } };
  }
  return { call, db };
}

test("cleanServerPath güvenli POSIX normalizasyonu yapar ve .. engeller", () => {
  assert.equal(cleanServerPath("public_html//app/"), "/public_html/app");
  assert.equal(cleanServerPath("/public_html/index.html"), "/public_html/index.html");
  assert.equal(cleanServerPath("/public_html/../etc/passwd"), null);
  assert.equal(cleanServerPath("/foo/\x00bar"), null);
});

test("sunucu ve mail uç noktaları girişsiz 401, başka kullanıcıya 403 döner", async () => {
  const { call } = makeHarness();
  assert.equal((await call("GET", "/api/me/servers")).status, 401);
  assert.equal((await call("GET", "/api/me/mail-config")).status, 401);
  assert.equal((await call("GET", "/api/me/hostinger/overview")).status, 401);

  const u1 = { id: "u1", email: "a@test.com" };
  const u2 = { id: "u2", email: "b@test.com" };
  const created = await call("POST", "/api/me/servers", {
    user: u1,
    body: { name: "Ana Hostinger", provider: "hostinger", domain: "ornek.com", secret: "test-secret-value-1234567890" }
  });
  assert.equal(created.status, 200);
  assert.equal(created.data.server.secretSet, true);
  assert.equal(created.data.server.secretLast4, "7890");
  assert.equal("secret_enc" in created.data.server, false);

  const srvId = created.data.server.id;
  assert.equal((await call("GET", `/api/me/servers/${srvId}/files`, { user: u2 })).status, 403);
  assert.equal((await call("DELETE", `/api/me/servers/${srvId}`, { user: u2 })).status, 403);
});

test("Hostinger canlı özet, DNS ve sunucu bağlantı testi çalışır", async () => {
  const { call } = makeHarness({
    readKey: (uid, prov) => prov === "hostinger" ? { key: "mock-hostinger-api-token-0001", last4: "0001" } : null,
    fetchFn: async (url) => {
      if (url.includes("/subscriptions")) return { ok: true, status: 200, json: async () => [{ id: "sub1", name: "Business Web Hosting", status: "active" }] };
      if (url.includes("/portfolio")) return { ok: true, status: 200, json: async () => [{ domain: "ornek.com", status: "active" }] };
      if (url.includes("/websites")) return { ok: true, status: 200, json: async () => [{ domain: "ornek.com", root_directory: "/public_html", is_enabled: true }] };
      if (url.includes("/dns/v1/zones/ornek.com")) return { ok: true, status: 200, json: async () => [{ type: "MX", name: "@", records: [{ content: "mx1.hostinger.com" }] }] };
      return { ok: false, status: 404, json: async () => null };
    }
  });
  const u1 = { id: "u1", email: "a@test.com" };
  const ov = await call("GET", "/api/me/hostinger/overview", { user: u1 });
  assert.equal(ov.status, 200);
  assert.equal(ov.data.connected, true);
  assert.equal(ov.data.subscriptions.length, 1);
  assert.equal(ov.data.domains[0].domain, "ornek.com");
  assert.equal(ov.data.websites[0].rootPath, "/public_html");

  const dnsRes = await call("GET", "/api/me/hostinger/dns?domain=ornek.com", { user: u1 });
  assert.equal(dnsRes.status, 200);
  assert.equal(dnsRes.data.records.length, 1);
});

test("özel sunucu dosya yönetimi, uygulama kurulumu ve SSRF koruması çalışır", async () => {
  const { call } = makeHarness({ allowLocal: false });
  const u1 = { id: "u1", email: "a@test.com" };
  const srv = await call("POST", "/api/me/servers", {
    user: u1,
    body: { name: "VPS Deneme", provider: "vps", host: "127.0.0.1", port: 22, username: "deploy", rootPath: "/var/www/app" }
  });
  assert.equal(srv.status, 200);
  const id = srv.data.server.id;

  // Yerel IP testi SSRF korumasıyla reddedilmeli
  const blocked = await call("POST", `/api/me/servers/${id}/test`, { user: u1 });
  assert.equal(blocked.status, 400);

  // Dosya ekleme ve listeleme
  const putFile = await call("PUT", `/api/me/servers/${id}/files`, {
    user: u1,
    body: { path: "/var/www/app/config/site.json", kind: "file", content: '{"ok":true}' }
  });
  assert.equal(putFile.status, 200);

  // Stüdyo uygulamasını dağıtma
  const dep = await call("POST", `/api/me/servers/${id}/deploy-app`, {
    user: u1,
    body: { kind: "studio", title: "Klinik Web", html: "<!doctype html><style>body{color:#fff}</style><h1>Klinik</h1><script>console.log(1)</script>" }
  });
  assert.equal(dep.status, 200);
  assert.ok(dep.data.deployment.fileCount >= 3);

  const list = await call("GET", `/api/me/servers/${id}/files`, { user: u1 });
  assert.equal(list.status, 200);
  assert.ok(list.data.files.some((f) => f.path === "/var/www/app/index.html"));
  assert.ok(list.data.files.some((f) => f.path === "/var/www/app/styles/extracted.css"));
  assert.ok(list.data.files.some((f) => f.path === "/var/www/app/config/site.json"));

  const del = await call("DELETE", `/api/me/servers/${id}/files?path=/var/www/app/config/site.json`, { user: u1 });
  assert.equal(del.status, 200);
  assert.equal(del.data.removed, 1);
});

test("sunucu mail ayarı şifreli kaydedilir, DNS listesi üretir ve test maili gönderir", async () => {
  let sentPayload = null;
  const { call } = makeHarness({
    allowLocal: true,
    mailSender: async (cfg, msg) => { sentPayload = { cfg, msg }; return { ok: true, via: "smtp" }; }
  });
  const u1 = { id: "u1", email: "destek@ornek.com" };
  const saved = await call("PUT", "/api/me/mail-config", {
    user: u1,
    body: { label: "Hostinger Kurumsal", provider: "hostinger", domain: "ornek.com", smtpHost: "smtp.hostinger.com", smtpPort: 465, smtpUser: "destek@ornek.com", smtpPass: "secret-mail-pass-123" }
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.config.passSet, true);
  assert.equal("smtp_pass_enc" in saved.data.config, false);
  assert.ok(saved.data.config.dnsRecords.some((r) => r.type === "MX" && r.value.includes("hostinger")));

  const tested = await call("POST", `/api/me/mail-config/${saved.data.config.id}/test`, { user: u1, body: { to: "destek@ornek.com" } });
  assert.equal(tested.status, 200);
  assert.equal(tested.data.ok, true);
  assert.equal(sentPayload.cfg.pass, "secret-mail-pass-123");
  assert.equal(sentPayload.msg.to, "destek@ornek.com");
});

test("GitHub depo dosya ağacı ve dosya içeriği okuma çalışır", async () => {
  const { call } = makeHarness({
    fetchFn: async (url) => {
      if (url.endsWith("/repos/nikocan/demo")) return { ok: true, status: 200, json: async () => ({ default_branch: "main" }) };
      if (url.includes("/repos/nikocan/demo/branches")) return { ok: true, status: 200, json: async () => ([{ name: "develop", commit: { sha: "222" } }, { name: "main", protected: true, commit: { sha: "111" } }]) };
      if (url.includes("/git/trees/main")) return { ok: true, status: 200, json: async () => ({ tree: [{ path: "index.html", type: "blob", size: 42 }, { path: "spectrum", type: "tree" }, { path: "spectrum/app.css", type: "blob", size: 120 }] }) };
      if (url.includes("/contents/index.html")) return { ok: true, status: 200, json: async () => ({ type: "file", path: "index.html", sha: "abc", size: 14, encoding: "base64", content: Buffer.from("<h1>Hello</h1>").toString("base64") }) };
      return { ok: false, status: 404, json: async () => null };
    }
  });
  const u1 = { id: "u1", email: "a@test.com", github_token: "mock-token-value" };
  const tree = await call("GET", "/api/me/github/tree?repo=nikocan/demo", { user: u1 });
  assert.equal(tree.status, 200);
  assert.equal(tree.data.branch, "main");
  assert.equal(tree.data.items.length, 3);

  const file = await call("GET", "/api/me/github/file?repo=nikocan/demo&path=index.html&ref=main", { user: u1 });
  assert.equal(file.status, 200);
  assert.equal(file.data.content, "<h1>Hello</h1>");

  const br = await call("GET", "/api/me/github/branches?repo=nikocan/demo", { user: u1 });
  assert.equal(br.status, 200);
  assert.equal(br.data.defaultBranch, "main");
  assert.equal(br.data.branches[0].name, "main");
  assert.equal(br.data.branches[0].isDefault, true);
  assert.equal(br.data.branches[1].name, "develop");
});

test("GitHub depo PR, dal oluşturma/silme ve Actions yönetimi çalışır", async () => {
  let createdBranch = null, mergedMethod = null, dispatchedRef = null;
  const { call } = makeHarness({
    fetchFn: async (url, opts) => {
      const method = opts?.method || "GET";
      const body = opts?.body ? JSON.parse(opts.body) : {};
      if (url.endsWith("/repos/nikocan/demo/pulls?state=open&per_page=25")) {
        return { ok: true, status: 200, json: async () => [{ number: 5, title: "Özellik PR", state: "open", draft: false, html_url: "https://github.com/nikocan/demo/pull/5", head: { ref: "feat/x", sha: "s1" }, base: { ref: "main" }, user: { login: "nikocan" }, labels: [] }] };
      }
      if (url.endsWith("/repos/nikocan/demo/pulls/5")) {
        return { ok: true, status: 200, json: async () => ({ number: 5, title: "Özellik PR", body: "Açıklama", state: "open", draft: false, merged: false, mergeable: true, head: { ref: "feat/x", sha: "s1" }, base: { ref: "main" }, user: { login: "nikocan" }, additions: 10, deletions: 2, changed_files: 1 }) };
      }
      if (url.includes("/pulls/5/files")) return { ok: true, status: 200, json: async () => [{ filename: "index.html", status: "modified", additions: 10, deletions: 2 }] };
      if (url.includes("/check-runs")) return { ok: true, status: 200, json: async () => ({ check_runs: [{ id: 1, name: "CI", status: "completed", conclusion: "success" }] }) };
      if (method === "PUT" && url.endsWith("/pulls/5/merge")) { mergedMethod = body.merge_method; return { ok: true, status: 200, json: async () => ({ merged: true, sha: "m5" }) }; }
      if (method === "GET" && url.includes("/git/ref/heads/main")) return { ok: true, status: 200, json: async () => ({ object: { sha: "base1" } }) };
      if (method === "POST" && url.endsWith("/git/refs")) { createdBranch = body; return { ok: true, status: 201, json: async () => ({}) }; }
      if (method === "GET" && url.endsWith("/repos/nikocan/demo")) return { ok: true, status: 200, json: async () => ({ default_branch: "main" }) };
      if (method === "DELETE" && url.includes("/git/refs/heads/feat/x")) return { ok: true, status: 204, json: async () => ({}) };
      if (method === "GET" && url.includes("/actions/runs?")) return { ok: true, status: 200, json: async () => ({ workflow_runs: [{ id: 88, name: "Deploy", status: "completed", conclusion: "success", head_branch: "main", head_sha: "base1" }] }) };
      if (method === "GET" && url.includes("/actions/workflows")) return { ok: true, status: 200, json: async () => ({ workflows: [{ id: 3, name: "Deploy", path: ".github/workflows/deploy.yml", state: "active" }] }) };
      if (method === "GET" && url.includes("/actions/runs/88/jobs")) return { ok: true, status: 200, json: async () => ({ jobs: [{ id: 10, name: "build", status: "completed", conclusion: "success", steps: [{ number: 1, name: "Test", status: "completed", conclusion: "success" }] }] }) };
      if (method === "POST" && url.includes("/dispatches")) { dispatchedRef = body.ref; return { ok: true, status: 204, json: async () => ({}) }; }
      return { ok: false, status: 404, json: async () => null };
    }
  });
  const u1 = { id: "u1", email: "a@test.com", github_token: "mock-token-value" };
  assert.equal((await call("GET", "/api/me/github/pulls?repo=nikocan/demo")).status, 401);
  assert.equal((await call("GET", "/api/me/github/pulls?repo=../bad", { user: u1 })).status, 400);

  const pulls = await call("GET", "/api/me/github/pulls?repo=nikocan/demo&state=open", { user: u1 });
  assert.equal(pulls.status, 200);
  assert.equal(pulls.data.pulls[0].number, 5);

  const detail = await call("GET", "/api/me/github/pulls/5?repo=nikocan/demo", { user: u1 });
  assert.equal(detail.status, 200);
  assert.equal(detail.data.checks.passed, 1);

  const merge = await call("POST", "/api/me/github/pulls/5/merge", { user: u1, body: { repo: "nikocan/demo", merge_method: "rebase" } });
  assert.equal(merge.status, 200);
  assert.equal(mergedMethod, "rebase");

  const mkBr = await call("POST", "/api/me/github/branches", { user: u1, body: { repo: "nikocan/demo", name: "feat/y", base: "main" } });
  assert.equal(mkBr.status, 200);
  assert.deepEqual(createdBranch, { ref: "refs/heads/feat/y", sha: "base1" });

  assert.equal((await call("DELETE", "/api/me/github/branches?repo=nikocan/demo&name=main", { user: u1 })).status, 400);
  assert.equal((await call("DELETE", "/api/me/github/branches?repo=nikocan/demo&name=feat/x", { user: u1 })).status, 200);

  const act = await call("GET", "/api/me/github/actions?repo=nikocan/demo", { user: u1 });
  assert.equal(act.status, 200);
  assert.equal(act.data.runs[0].id, 88);

  const jobs = await call("GET", "/api/me/github/actions/88/jobs?repo=nikocan/demo", { user: u1 });
  assert.equal(jobs.status, 200);
  assert.equal(jobs.data.jobs[0].steps[0].name, "Test");

  const disp = await call("POST", "/api/me/github/workflows/3/dispatch", { user: u1, body: { repo: "nikocan/demo", ref: "main" } });
  assert.equal(disp.status, 200);
  assert.equal(dispatchedRef, "main");
});

test("mail env önizlemesi maskeli döner; Hostinger mail ve birleşik DNS yazımı açık onay ve SSRF koruması ister", async () => {
  const putCalls = [];
  const { call } = makeHarness({
    allowLocal: false,
    readKey: (uid, prov) => prov === "hostinger" ? { key: "mock-hostinger-token-9999", last4: "9999" } : null,
    fetchFn: async (url, opts) => {
      if (opts?.method === "PUT" && url.includes("/dns/v1/zones/")) {
        putCalls.push({ url, body: JSON.parse(opts.body) });
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      return { ok: false, status: 404, json: async () => null };
    }
  });
  const u1 = { id: "u1", email: "a@test.com" };
  const u2 = { id: "u2", email: "b@test.com" };

  const saved = await call("PUT", "/api/me/mail-config", {
    user: u1,
    body: {
      label: "Resend Kurumsal",
      provider: "resend",
      domain: "markam.com",
      smtpHost: "smtp.resend.com",
      smtpPort: 465,
      smtpUser: "resend",
      smtpPass: "re_test_dummy_value_1234",
      fromAddr: "Markam <info@markam.com>"
    }
  });
  assert.equal(saved.status, 200);
  const mailId = saved.data.config.id;

  // env-preview: 401, 403, 200 (maskeli)
  assert.equal((await call("GET", `/api/me/mail-config/${mailId}/env-preview`)).status, 401);
  assert.equal((await call("GET", `/api/me/mail-config/${mailId}/env-preview`, { user: u2 })).status, 403);
  const prev = await call("GET", `/api/me/mail-config/${mailId}/env-preview`, { user: u1 });
  assert.equal(prev.status, 200);
  assert.equal(prev.data.preview.SMTP_PASS, "••••••••");
  assert.equal(prev.data.preview.RESEND_API_KEY, "••••••••");
  assert.equal(prev.data.preview.SMTP_HOST, "smtp.resend.com");
  assert.ok(!JSON.stringify(prev.data).includes("re_test_dummy_value_1234"));

  // apply-dns: onay yoksa 400, başka kullanıcı 403, onaylı 200
  assert.equal((await call("POST", `/api/me/mail-config/${mailId}/apply-dns`, { user: u1, body: {} })).status, 400);
  assert.equal((await call("POST", `/api/me/mail-config/${mailId}/apply-dns`, { user: u2, body: { confirm: true } })).status, 403);
  const mailDns = await call("POST", `/api/me/mail-config/${mailId}/apply-dns`, { user: u1, body: { confirm: true } });
  assert.equal(mailDns.status, 200);
  assert.equal(mailDns.data.apex, "markam.com");
  assert.ok(mailDns.data.applied.some((z) => z.type === "TXT" && z.name === "@"));

  // Hostinger anahtarı yoksa 412
  const noKey = makeHarness({ allowLocal: false });
  const saved2 = await noKey.call("PUT", "/api/me/mail-config", {
    user: u1,
    body: { label: "HMail", provider: "hostinger", domain: "ornek.com", smtpHost: "smtp.hostinger.com", smtpPort: 465, smtpUser: "info@ornek.com" }
  });
  assert.equal((await noKey.call("POST", `/api/me/mail-config/${saved2.data.config.id}/apply-dns`, { user: u1, body: { confirm: true } })).status, 412);

  // Birleşik Web (A + www) + Mail DNS apply & SSRF koruması
  assert.equal((await call("POST", "/api/me/hostinger/dns/apply", { user: u1, body: { confirm: true, domain: "markam.com", vpsIp: "127.0.0.1" } })).status, 400);
  const combo = await call("POST", "/api/me/hostinger/dns/apply", {
    user: u1,
    body: { confirm: true, domain: "markam.com", vpsIp: "185.22.10.44", mailConfigId: mailId }
  });
  assert.equal(combo.status, 200);
  const lastPut = putCalls[putCalls.length - 1];
  assert.equal(lastPut.body.overwrite, false);
  assert.ok(lastPut.body.zone.some((z) => z.type === "A" && z.name === "@" && z.records[0].content === "185.22.10.44"));
  assert.ok(lastPut.body.zone.some((z) => z.type === "A" && z.name === "www"));
  assert.ok(lastPut.body.zone.some((z) => z.type === "TXT" && z.name === "_dmarc"));
});
