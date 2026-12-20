import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function loadProjectWorkspace() {
  const ctx = { window: {} };
  vm.runInNewContext(read("spectrum/project-workspace.js"), ctx, {
    filename: "spectrum/project-workspace.js",
  });
  return ctx.window.GitmappProjectWorkspace;
}

function loadChrome() {
  const ctx = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-chrome.js"), ctx, {
    filename: "spectrum/antigravity-chrome.js",
  });
  return ctx.window.GitmappAntigravityChrome;
}

test("resolveNewChatAction yönlendirme kuralları (Proje içi / Genel / Yeni proje)", () => {
  const { resolveNewChatAction } = loadProjectWorkspace();
  const plain = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(plain(resolveNewChatAction({ explicitKind: "new_project" })), { action: "new_project" });

  const proj = { id: "prj_1", label: "Portal" };
  assert.deepEqual(plain(resolveNewChatAction({ targetProject: proj })), { action: "project_chat", project: proj });

  // Stüdyo'da aktif bir proje varken yeni sohbet aynı projede kalır
  assert.deepEqual(plain(resolveNewChatAction({ view: "studio", cp: false, studioHasProject: true })), {
    action: "project_chat",
    project: null,
  });

  // Asistan açıkken veya proje dışındayken genel sohbet açar
  assert.deepEqual(plain(resolveNewChatAction({ view: "studio", cp: true, studioHasProject: true })), {
    action: "general_chat",
  });
  assert.deepEqual(plain(resolveNewChatAction({ view: "ana", cp: false, studioHasProject: false })), {
    action: "general_chat",
  });
});

test("mergeSidebarProjects boş projeleri, kaynak sayılarını ve tekrarları tekilleştirir", () => {
  const { mergeSidebarProjects } = loadProjectWorkspace();
  const merged = mergeSidebarProjects({
    workspaceProjects: [
      {
        id: "prj_empty",
        title: "Boş Proje",
        emoji: "🚀",
        updated: 500,
        resources: [{ kind: "github_repo", ref: "acme/bos" }],
      },
      {
        id: "prj_main",
        title: "Ana Ürün",
        emoji: "📁",
        updated: 100,
        resources: [{ kind: "gitmapp_app", ref: "app_1" }],
      },
    ],
    organizedGroups: [
      {
        key: "proj:prj_main",
        label: "Ana Ürün",
        projectId: "prj_main",
        appId: "app_1",
        latest: 900,
        items: [{ key: "s1", name: "Sepet akışı" }],
      },
      {
        key: "acme/bos",
        label: "acme/bos",
        repo: "acme/bos",
        latest: 700,
        items: [{ key: "s2", name: "CI düzeltme" }],
      },
      {
        key: "proje dışı sohbetler",
        label: "Proje dışı sohbetler",
        latest: 999,
        items: [{ key: "s3", name: "Genel soru" }],
      },
    ],
    myApps: [{ id: "app_1", title: "Ana Ürün" }],
  });

  assert.equal(merged.length, 3);
  assert.equal(merged[0].projectId, "prj_main");
  assert.equal(merged[0].items.length, 1);
  assert.equal(merged[0].resourceCount, 1);

  // acme/bos reposuna bağlı boş proje tekilleşmeli
  assert.equal(merged[1].projectId, "prj_empty");
  assert.equal(merged[1].items.length, 1);
  assert.equal(merged[1].items[0].key, "s2");

  // Proje dışı sohbetler en sonda kalmalı
  assert.equal(merged[2].isUnassigned, true);
  assert.equal(merged[2].label, "Proje dışı sohbetler");
});

test("buildConversationSyncPayload mesajları sadeleştirir ve sınırlar", () => {
  const { buildConversationSyncPayload } = loadProjectWorkspace();
  const payload = buildConversationSyncPayload({
    chatId: "chat-abc",
    projectId: "prj_1",
    sessionKey: "studio:u1:app1",
    kind: "dev",
    branch: "feat/x",
    workMode: "planli",
    msgs: Array.from({ length: 75 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `Mesaj ${i}`,
      extraHuge: "x".repeat(500),
    })),
  });
  assert.equal(payload.id, "chat-abc");
  assert.equal(payload.project_id, "prj_1");
  assert.equal(payload.work_mode, "planli");
  assert.equal(payload.msgs.length, 60);
  assert.equal("extraHuge" in payload.msgs[0], false);
  assert.equal(payload.title, "Mesaj 16");

  const metaPayload = buildConversationSyncPayload({
    session_key: "k1",
    project_id: "prj_1",
    title: "Taşınan",
  });
  assert.equal("msgs" in metaPayload, false);
  assert.equal(metaPayload.project_id, "prj_1");
  assert.equal(metaPayload.title, "Taşınan");
});

test("projectGroupLabel projectId, projectName, git.repo, ws.label, appId+title ve sohbet ayrımını çözer", () => {
  const { projectGroupLabel, organizeThreads } = loadChrome();
  const projectsById = new Map([["prj_9", { id: "prj_9", title: "Özel Proje" }]]);

  assert.equal(projectGroupLabel({ projectId: "prj_9", ws: { kind: "github", label: "x/y" } }, projectsById), "Özel Proje");
  assert.equal(projectGroupLabel({ projectName: "Sipariş Paneli" }), "Sipariş Paneli");
  assert.equal(projectGroupLabel({ git: { repo: "acme/web" } }), "acme/web");
  assert.equal(projectGroupLabel({ ws: { kind: "github", label: "acme/api" } }), "acme/api");
  assert.equal(projectGroupLabel({ ws: { kind: "gitmapp", label: "Vitrin" } }), "Vitrin");
  assert.equal(projectGroupLabel({ appId: "a1", title: "Klinik Uygulaması" }), "Klinik Uygulaması");
  assert.equal(projectGroupLabel({ kind: "chat" }), "Proje dışı sohbetler");
  assert.equal(projectGroupLabel({}), "Taslaklar");

  const grouped = organizeThreads(
    [
      { key: "k1", ws: { kind: "github", label: "acme/api" }, at: 200 },
      { key: "k2", projectId: "prj_9", at: 300 },
      { key: "k3", kind: "chat", at: 100 },
    ],
    { groupBy: "project", projectsById }
  );
  assert.equal(grouped.groups[0].projectId, "prj_9");
  assert.equal(grouped.groups[1].repo, "acme/api");
  assert.equal(grouped.groups[2].label, "Proje dışı sohbetler");
  assert.equal(grouped.groups[2].projectId, null);
});

test("v9.52.21 sözleşme: sürüm, script yükleme, diyaloglar, K10 ve K2b/K2c kuralları", () => {
  const html = read("index.html");
  const chrome = read("spectrum/antigravity-chrome.js");
  const pw = read("spectrum/project-workspace.js");
  const craftCss = read("spectrum/antigravity-craft.css");

  assert.match(html, /const VERSION="9\.(?:52\.(?:2[4-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(html, /\{v:"9\.52\.24",date:"2026-12-20",/);
  assert.match(html, /<script src="spectrum\/project-workspace\.js\?v=9\.52\.24"><\/script>/);
  assert.match(html, /ProjectCreateDialog/);
  assert.match(html, /MoveToProjectDialog/);
  assert.match(html, /LS\.get\("gm:sbGroup","project"\)/);
  assert.match(html, /aria-label="Projeye taşı"/);
  assert.match(chrome, /<span>Projeler<\/span>/);
  assert.doesNotMatch(chrome, /Proje \/ depo/);
  assert.match(pw, /ör\. kullanici\/proje/);
  assert.doesNotMatch(pw, /nikocan\//);
  assert.match(pw, /<dialog\b/);
  assert.match(pw, /showModal\b/);
  assert.doesNotMatch(
    craftCss,
    /border-(?:left|inline-start|top|bottom|block-start|block-end)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/
  );
  assert.match(pw, /ProjectDetailDialog/);
  assert.match(pw, /Proje ayarları/);
  assert.match(pw, /Proje kuralları ve hafızası/);
  assert.match(html, /ProjectDetailDialog/);
  assert.match(html, /mergeSessionsWithConversations/);
  assert.match(html, /gm:conversations-refresh/);
  assert.match(read("server/server.mjs"), /projectsService\.promptContextForUser/);
  assert.match(read("server/dot.mjs"), /workspaceProject/);
  assert.match(read("server/dot-brain.mjs"), /PROJE BAĞLAMI/);
  assert.match(read("spectrum/dot.js"), /workspaceProjectId/);
});

test("mergeSessionsWithConversations tekil eşleşmeyi zenginleştirir ve çoklu sohbetleri ayrı satır gösterir", () => {
  const { mergeSessionsWithConversations } = loadProjectWorkspace();
  const projectsById = new Map([
    [
      "prj_a",
      {
        id: "prj_a",
        title: "Portal",
        resources: [{ kind: "github_repo", ref: "acme/portal" }],
      },
    ],
  ]);

  const merged = mergeSessionsWithConversations({
    sessions: [
      { key: "s_single", name: "Tekil", projectId: null, at: 100, u: 100 },
      { key: "s_multi", name: "Eski Grup", projectId: "prj_a", at: 200, u: 200 },
    ],
    conversations: [
      { id: "c1", session_key: "s_single", project_id: "prj_a", title: "Tekil", kind: "dev", msg_count: 4, updated: 300 },
      { id: "c2", session_key: "s_multi", project_id: "prj_a", title: "Giriş ekranı", kind: "dev", msg_count: 2, updated: 500 },
      { id: "c3", session_key: "s_multi", project_id: "prj_a", title: "Ödeme akışı", kind: "dev", msg_count: 6, updated: 700 },
      { id: "c4", session_key: "other-device", project_id: "prj_a", title: "Mobilden gelen sohbet", kind: "chat", msg_count: 1, updated: 600 },
      { id: "c_arch", session_key: "s_arch", project_id: "prj_a", title: "Arşivli", archived: true, updated: 999 },
    ],
    projectsById,
  });

  // Tekil (c1) + Çoklu (c2, c3) + Başka cihazdan (c4) = 4 satır (arşivli hariç)
  assert.equal(merged.length, 4);
  assert.equal(merged[0].convId, "c3");
  assert.equal(merged[0].key, "conv:c3");
  assert.equal(merged[0].projectName, "Portal");
  assert.equal(merged[1].convId, "c4");
  assert.equal(merged[1].git.repo, "acme/portal");
  assert.equal(merged[2].convId, "c2");
  const single = merged.find((x) => x.key === "s_single");
  assert.ok(single);
  assert.equal(single.convId, "c1");
  assert.equal(single.projectId, "prj_a");
  assert.equal(single.msgCount, 4);
});
