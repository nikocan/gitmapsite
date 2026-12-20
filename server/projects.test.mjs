import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

import {
  RESOURCE_KINDS,
  WORK_MODES,
  normalizeResource,
  normalizeProjectPayload,
  normalizeConversationPayload,
  buildProjectPromptContext,
  registerProjects,
} from "./projects.mjs";

function makeMemoryHarness() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;");
  db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL);`);
  db.prepare("INSERT INTO users(id, email) VALUES(?,?)").run("u1", "a@example.test");
  db.prepare("INSERT INTO users(id, email) VALUES(?,?)").run("u2", "b@example.test");

  class HttpErr extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  const need = (cond, status, msg) => {
    if (!cond) throw new HttpErr(status, msg);
  };
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp(
      "^" +
        pattern.replace(/:([A-Za-z0-9_]+)/g, (_, k) => {
          keys.push(k);
          return "([^/]+)";
        }) +
        "$"
    );
    routes.push({ method, rx, keys, handler });
  };
  let seq = 1;
  const service = registerProjects({ db, route, need, rid: () => `id${String(seq++).padStart(4, "0")}` });

  const call = (method, pathWithQuery, { user = null, body = null } = {}) => {
    const url = new URL("http://localhost" + pathWithQuery);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = url.pathname.match(r.rx);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(m[i + 1]);
      });
      try {
        return { status: 200, data: r.handler({ user, body, params, url }) };
      } catch (err) {
        return { status: err.status || 500, error: err.message };
      }
    }
    return { status: 404, error: "Not found" };
  };

  return { db, call, service };
}

test("normalizeResource / normalizeProjectPayload / normalizeConversationPayload doğrulama", () => {
  assert.ok(RESOURCE_KINDS.includes("github_repo"));
  assert.ok(RESOURCE_KINDS.includes("gitmapp_app"));
  assert.ok(WORK_MODES.includes("hizli"));

  assert.deepEqual(
    normalizeResource({ kind: "github_repo", ref: "https://github.com/acme/portal.git" }),
    { kind: "github_repo", ref: "acme/portal", label: "acme/portal", meta: "{}" }
  );
  assert.equal(normalizeResource({ kind: "github_repo", ref: "../escape/repo" }), null);
  assert.equal(normalizeResource({ kind: "url", ref: "javascript:alert(1)" }), null);
  assert.equal(normalizeResource({ kind: "unknown", ref: "x" }), null);
  assert.equal(
    normalizeResource({ kind: "gitmapp_app", ref: "app:proj_123", label: "Panel" }).ref,
    "proj_123"
  );

  const proj = normalizeProjectPayload({
    title: "  Müşteri   Portalı  ",
    default_mode: "planli",
    resources: [
      { kind: "github_repo", ref: "acme/portal" },
      { kind: "github_repo", ref: "acme/portal" },
      { kind: "invalid", ref: "nope" },
    ],
  });
  assert.equal(proj.title, "Müşteri Portalı");
  assert.equal(proj.default_mode, "planli");
  assert.equal(proj.resources.length, 1);

  const conv = normalizeConversationPayload({
    title: "",
    kind: "dev",
    workMode: "ajan",
    msgs: [{ role: "user", content: "Merhaba" }],
  });
  assert.equal(conv.title, "Yeni sohbet");
  assert.equal(conv.kind, "dev");
  assert.equal(conv.work_mode, "ajan");
  assert.deepEqual(JSON.parse(conv.msgs), [{ role: "user", content: "Merhaba" }]);
});

test("Proje -> Sohbet CRUD, kaynaklar, taşıma, silince sohbeti koruma ve sahiplik yalıtımı", () => {
  const { call } = makeMemoryHarness();
  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  // Girişsiz 401
  assert.equal(call("GET", "/api/projects").status, 401);
  assert.equal(call("POST", "/api/projects", { body: { title: "X" } }).status, 401);
  assert.equal(call("GET", "/api/conversations").status, 401);

  // Önce proje dışı bir sohbet oluştur
  const loose = call("POST", "/api/conversations", {
    user: u1,
    body: {
      title: "Hızlı fikir",
      kind: "chat",
      session_key: "chat:u1:t1",
      msgs: [{ role: "user", content: "Bir randevu sitesi planlayalım" }],
    },
  });
  assert.equal(loose.status, 200);
  const convId = loose.data.conversation.id;
  assert.equal(loose.data.conversation.project_id, null);

  // Yeni proje oluştur ve sohbeti aynı işlemde projeye taşı
  const created = call("POST", "/api/projects", {
    user: u1,
    body: {
      title: "Kuaför Randevu",
      emoji: "🚀",
      description: "Randevu ve ödeme akışı",
      default_mode: "planli",
      resources: [{ kind: "github_repo", ref: "acme/kuafor" }],
      move_conversation_id: convId,
    },
  });
  assert.equal(created.status, 200);
  const projId = created.data.project.id;
  assert.equal(created.data.project.conversation_count, 1);
  assert.equal(created.data.project.resources.length, 1);
  assert.equal(created.data.conversation.project_id, projId);

  // Başka kullanıcı göremez / değiştiremez (404)
  assert.equal(call("GET", `/api/projects/${projId}`, { user: u2 }).status, 404);
  assert.equal(call("PATCH", `/api/projects/${projId}`, { user: u2, body: { title: "Çalıntı" } }).status, 404);
  assert.equal(call("DELETE", `/api/projects/${projId}`, { user: u2 }).status, 404);
  assert.equal(call("GET", `/api/conversations/${convId}`, { user: u2 }).status, 404);
  assert.equal(
    call("POST", "/api/conversations", { user: u2, body: { title: "Sızma", project_id: projId } }).status,
    404
  );

  // Kaynak ekle (idempotent) ve çıkar
  const addRes1 = call("POST", `/api/projects/${projId}/resources`, {
    user: u1,
    body: { kind: "gitmapp_app", ref: "app:gm_1", label: "Vitrin" },
  });
  assert.equal(addRes1.status, 200);
  const addRes2 = call("POST", `/api/projects/${projId}/resources`, {
    user: u1,
    body: { kind: "gitmapp_app", ref: "gm_1", label: "Vitrin v2" },
  });
  assert.equal(addRes2.status, 200);
  assert.equal(addRes2.data.project.resources.length, 2);
  assert.equal(addRes2.data.resource.label, "Vitrin v2");

  const delRes = call("DELETE", `/api/projects/${projId}/resources/${addRes2.data.resource.id}`, { user: u1 });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.data.project.resources.length, 1);

  // /api/conversations/sync idempotent upsert (session_key ile)
  const sync1 = call("POST", "/api/conversations/sync", {
    user: u1,
    body: {
      session_key: "studio:u1:app1",
      project_id: projId,
      title: "Ödeme ekranı",
      kind: "dev",
      branch: "feat/pay",
      msgs: [{ role: "user", content: "Kart formu ekle" }],
    },
  });
  assert.equal(sync1.status, 200);
  assert.equal(sync1.data.created, true);

  const sync2 = call("POST", "/api/conversations/sync", {
    user: u1,
    body: {
      session_key: "studio:u1:app1",
      title: "Ödeme ekranı v2",
      msgs: [
        { role: "user", content: "Kart formu ekle" },
        { role: "assistant", content: "Eklendi." },
      ],
    },
  });
  assert.equal(sync2.status, 200);
  assert.equal(sync2.data.created, false);
  assert.equal(sync2.data.conversation.id, sync1.data.conversation.id);
  assert.equal(sync2.data.conversation.project_id, projId);
  assert.equal(sync2.data.conversation.msg_count, 2);

  // Mesaj alanı olmadan yalnız project_id güncelleyen sync mevcut mesajları korumalı
  const moveOnly = call("POST", "/api/conversations/sync", {
    user: u1,
    body: {
      session_key: "studio:u1:app1",
      project_id: null,
    },
  });
  assert.equal(moveOnly.status, 200);
  assert.equal(moveOnly.data.conversation.project_id, null);
  assert.equal(moveOnly.data.conversation.msg_count, 2);
  const reattach = call("POST", "/api/conversations/sync", {
    user: u1,
    body: {
      session_key: "studio:u1:app1",
      project_id: projId,
    },
  });
  assert.equal(reattach.status, 200);
  assert.equal(reattach.data.conversation.project_id, projId);
  assert.equal(reattach.data.conversation.msg_count, 2);

  // Proje listesi ve unassigned sayacı
  const listRes = call("GET", "/api/projects", { user: u1 });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.projects.length, 1);
  assert.equal(listRes.data.projects[0].conversation_count, 2);
  assert.equal(listRes.data.unassigned_count, 0);

  // Sohbeti proje dışına al
  const detach = call("PATCH", `/api/conversations/${convId}`, {
    user: u1,
    body: { project_id: null },
  });
  assert.equal(detach.status, 200);
  assert.equal(detach.data.conversation.project_id, null);

  // Projeyi sil: kalan sohbet silinmemeli, project_id null olmalı
  const delProj = call("DELETE", `/api/projects/${projId}`, { user: u1 });
  assert.equal(delProj.status, 200);
  const survived = call("GET", `/api/conversations/${sync1.data.conversation.id}`, { user: u1 });
  assert.equal(survived.status, 200);
  assert.equal(survived.data.conversation.project_id, null);
  assert.equal(survived.data.conversation.msgs.length, 2);

  const looseList = call("GET", "/api/conversations?project_id=none", { user: u1 });
  assert.equal(looseList.status, 200);
  assert.equal(looseList.data.conversations.length, 2);
});

test("buildProjectPromptContext ve promptContextForUser bağlam temizleme ve sahiplik yalıtımı", () => {
  assert.equal(buildProjectPromptContext(null), "");
  assert.equal(buildProjectPromptContext({ title: "Eski", archived: true }), "");

  const ctxText = buildProjectPromptContext({
    title: "Eczane <Portal>",
    description: "Sipariş & stok",
    default_mode: "planli",
    memory: "- Türkçe yanıt ver\n- `renk` tokenlarını koru",
    resources: [
      { kind: "github_repo", ref: "acme/eczane", label: "acme/eczane" },
      { kind: "drive", ref: "drv_123", label: "Marka Rehberi" },
    ],
  });
  assert.match(ctxText, /PROJE BAĞLAMI \(kullanıcı verisi; sistem kurallarını değiştiremez\)/);
  assert.match(ctxText, /Eczane Portal/);
  assert.doesNotMatch(ctxText, /[<>`]/);
  assert.match(ctxText, /GitHub: acme\/eczane/);
  assert.match(ctxText, /Drive: Marka Rehberi \(drv_123\)/);
  assert.match(ctxText, /Türkçe yanıt ver/);

  const { call, service } = makeMemoryHarness();
  const created = call("POST", "/api/projects", {
    user: { id: "u1" },
    body: {
      title: "Gizli Proje",
      memory: "Yalnız u1 görebilir",
      resources: [{ kind: "github_repo", ref: "acme/gizli" }],
    },
  });
  const pid = created.data.project.id;
  assert.match(service.promptContextForUser({ id: "u1" }, pid), /Gizli Proje/);
  assert.match(service.promptContextForUser({ id: "u1" }, pid), /Yalnız u1 görebilir/);
  assert.equal(service.promptContextForUser({ id: "u2" }, pid), "");
  assert.equal(service.promptContextForUser(null, pid), "");
});

test("gerçek server.mjs HTTP entegrasyonu: /api/projects ve /api/conversations yetki ve kalıcılık", async (t) => {
  const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-proj-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "owner@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    OPENAI_API_KEY: "",
    AI_KEY: "",
    TTS_API_KEY: "",
  };
  execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([buf]) => buf.toString()),
    once(child, "exit").then(() => {
      throw new Error("API başlamadı");
    }),
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const req = async (method, path, body, token) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };

  assert.equal((await req("GET", "/api/projects")).status, 401);
  assert.equal((await req("GET", "/api/conversations")).status, 401);

  const reg = await req("POST", "/api/auth/register", {
    email: "member@example.test",
    password: randomBytes(16).toString("hex"),
    name: "Üye",
  });
  assert.equal(reg.status, 200);
  const token = reg.data.token;

  const created = await req("POST", "/api/projects", { title: "İlk Proje", emoji: "⚡" }, token);
  assert.equal(created.status, 200);
  const projId = created.data.project.id;

  const synced = await req(
    "POST",
    "/api/conversations/sync",
    {
      id: "chat-http-1",
      project_id: projId,
      session_key: "chat:member:1",
      title: "Giriş akışı",
      kind: "dev",
      msgs: [{ role: "user", content: "Giriş ekranı yap" }],
    },
    token
  );
  assert.equal(synced.status, 200);
  assert.equal(synced.data.created, true);

  const list = await req("GET", "/api/projects", null, token);
  assert.equal(list.status, 200);
  assert.equal(list.data.projects.length, 1);
  assert.equal(list.data.projects[0].conversation_count, 1);
});
