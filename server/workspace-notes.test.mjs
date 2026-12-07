import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerWorkspaceNotes, sanitizeSteeringNotes, formatSteeringPrompt } from "./workspace-notes.mjs";
import { registerCodeAgent, runAgent } from "./code-agent.mjs";

function makeNeed() {
  return (cond, status, message) => {
    if (!cond) {
      const err = new Error(message || "Hata");
      err.status = status;
      throw err;
    }
  };
}

function makeRouter() {
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:([a-zA-Z0-9_]+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ method, re, keys, handler });
  };
  const call = (method, rawPath, { user = null, body = {}, req = {} } = {}) => {
    const u = new URL("http://test" + rawPath);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = u.pathname.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      return r.handler({ user, body, params, url: u, req });
    }
    throw new Error(`Rota bulunamadı: ${method} ${rawPath}`);
  };
  return { route, call };
}

test("sanitizeSteeringNotes ve formatSteeringPrompt güvenli ve açık yönlendirme bloğu üretir", () => {
  const cleaned = sanitizeSteeringNotes([
    { id: "n1", text: "  <script>Butonları</script>   daha `belirgin` yap  ", targetSection: "Önizleme", branch: "feat/ui", status: "active" },
    { id: "n2", text: "Butonları daha belirgin yap", targetSection: "Önizleme", branch: "feat/ui", status: "active" }, // duplicate
    { id: "n3", text: "Çözülmüş not", targetSection: "Genel", status: "resolved" },
    { id: "n4", text: "x", status: "active" }, // too short
    { id: "n5", text: "Mobil menüyü tek satırda tut", targetSection: "Üst çubuk", branch: "main", status: "seen" }
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].text, "Butonları daha belirgin yap");
  assert.equal(cleaned[1].text, "Mobil menüyü tek satırda tut");

  const block = formatSteeringPrompt(cleaned);
  assert.match(block, /YÖNLENDİRME NOTLARI/);
  assert.match(block, /Bölüm: Önizleme · Dal: feat\/ui/);
  assert.match(block, /Mobil menüyü tek satırda tut/);
  assert.ok(!block.includes("<script>"));
  assert.ok(!block.includes("`"));
});

test("workspace_notes API: girişsiz 401, başka kullanıcı 404, ekle/listele/güncelle/sil ve resolveSteering çalışır", () => {
  const db = new DatabaseSync(":memory:");
  const { route, call } = makeRouter();
  const need = makeNeed();
  let seq = 0;
  const store = registerWorkspaceNotes({ db, route, need, rid: () => `wn_${++seq}` });

  const u1 = { id: "user-1", name: "Ayşe" };
  const u2 = { id: "user-2", name: "Mehmet" };

  assert.throws(() => call("GET", "/api/workspace/notes?scope=app:1", { user: null }), { status: 401 });
  assert.throws(() => call("POST", "/api/workspace/notes", { user: null, body: { scope: "app:1", text: "Deneme notu" } }), { status: 401 });

  const created = call("POST", "/api/workspace/notes", {
    user: u1,
    body: { scope: "app:1", branch: "feat/nav", targetSection: "Üst menü", text: "Arama kutusunu sağa yasla" }
  });
  assert.equal(created.note.status, "active");
  assert.equal(created.note.branch, "feat/nav");
  assert.equal(created.note.targetSection, "Üst menü");

  const list1 = call("GET", "/api/workspace/notes?scope=app:1", { user: u1 });
  assert.equal(list1.notes.length, 1);
  assert.equal(list1.notes[0].text, "Arama kutusunu sağa yasla");

  // Kullanıcı izolasyonu: u2 ne görebilir ne değiştirebilir ne silebilir
  assert.equal(call("GET", "/api/workspace/notes?scope=app:1", { user: u2 }).notes.length, 0);
  assert.throws(() => call("PATCH", `/api/workspace/notes/${created.note.id}`, { user: u2, body: { status: "resolved" } }), { status: 404 });
  assert.throws(() => call("DELETE", `/api/workspace/notes/${created.note.id}`, { user: u2 }), { status: 404 });

  // resolveSteering notu algılayıp sunucuda "seen" olarak işaretlemeli
  const resolved = store.resolveSteering({ workspaceScope: "app:1", steeringNotes: [{ id: "local-1", text: "Koyu temada kontrastı artır", targetSection: "Kartlar" }] }, u1);
  assert.equal(resolved.notes.length, 2);
  assert.match(resolved.promptBlock, /Arama kutusunu sağa yasla/);
  assert.match(resolved.promptBlock, /Koyu temada kontrastı artır/);
  assert.equal(resolved.ack.count, 2);

  const afterSeen = call("GET", "/api/workspace/notes?scope=app:1", { user: u1 });
  assert.equal(afterSeen.notes[0].status, "seen");
  assert.match(afterSeen.notes[0].aiAck, /algıladı/i);

  // Durum güncelleme ve silme
  const patched = call("PATCH", `/api/workspace/notes/${created.note.id}`, { user: u1, body: { status: "resolved" } });
  assert.equal(patched.note.status, "resolved");
  const afterResolved = store.resolveSteering({ workspaceScope: "app:1" }, u1);
  assert.equal(afterResolved.notes.length, 0);

  const del = call("DELETE", `/api/workspace/notes/${created.note.id}`, { user: u1 });
  assert.equal(del.ok, true);
  assert.equal(call("GET", "/api/workspace/notes?scope=app:1", { user: u1 }).notes.length, 0);
});

test("runAgent canlı yönlendirme notunu sonraki LLM adımından önce algılar ve mesajlara ekler", async () => {
  const seenPrompts = [];
  const emitted = [];
  let stepCount = 0;
  const pendingNotes = [];
  const gh = {
    tree: async () => [{ path: "README.md", size: 20 }],
    read: async () => "Merhaba",
    branch: async () => ({ name: "agent/test" }),
    commit: async () => ({ sha: "abc1234" }),
    openPR: async () => ({ number: 12, url: "https://github.com/o/r/pull/12", sha: "abc1234" }),
    checks: async () => ({ state: "passed", items: [] })
  };
  const llm = async (messages) => {
    stepCount++;
    seenPrompts.push(messages.map((m) => m.content).join("\n---\n"));
    if (stepCount === 1) {
      // İlk adımdan hemen sonra kullanıcı çalışırken not bırakıyor
      pendingNotes.push({ id: 7, section: "Önizleme kartı", text: "Başlığı kısalt ve Türkçe sadeleştir" });
      return JSON.stringify({ say: "Dosyayı okuyorum.", action: { type: "read", path: "README.md" } });
    }
    return JSON.stringify({ say: "Yönlendirme notunu uyguladım.", action: { type: "give_up", reason: "Test tamamlandı" } });
  };

  await runAgent({
    task: "README içeriğini incele ve özetle",
    project: { repo: "o/r", branch: "main", workflows: [] },
    gh,
    llm,
    emit: (ev) => emitted.push(ev),
    ask: async () => ({}),
    takeSteeringNotes: () => pendingNotes.splice(0)
  });

  assert.equal(stepCount, 2);
  assert.ok(!seenPrompts[0].includes("Başlığı kısalt"));
  assert.match(seenPrompts[1], /CANLI YÖNLENDİRME NOTU/);
  assert.match(seenPrompts[1], /Bölüm: Önizleme kartı/);
  assert.match(seenPrompts[1], /Başlığı kısalt ve Türkçe sadeleştir/);
  assert.ok(emitted.some((e) => e.t === "activity" && e.event?.phase === "steer" && /algılandı/.test(e.event?.text || "")));
});

test("POST /api/agent/runs/:id/steer yetki kapısını (401/403) korur ve yönetici notunu kaydeder", () => {
  const db = new DatabaseSync(":memory:");
  const { route, call } = makeRouter();
  const need = makeNeed();
  let seq = 0;
  registerCodeAgent({
    db, route, need,
    isAdmin: (u) => !!u?.admin,
    rid: () => `id_${++seq}`,
    encKey: (x) => x,
    decKey: (x) => x,
    llmFor: async () => async () => JSON.stringify({ say: "bitti", action: { type: "give_up", reason: "ok" } }),
    userById: () => ({ id: "adm", github_token: "tok" })
  });
  db.prepare("INSERT INTO agent_projects(id,owner_id,repo,branch,title) VALUES('p1','adm','o/r','main','Proje')").run();
  db.prepare("INSERT INTO agent_runs(id,project_id,owner_id,task,status) VALUES('r1','p1','adm','Test görevi','done')").run();

  assert.throws(() => call("POST", "/api/agent/runs/r1/steer", { user: null, body: { text: "Kontrastı artır" } }), { status: 401 });
  assert.throws(() => call("POST", "/api/agent/runs/r1/steer", { user: { id: "u2", admin: false }, body: { text: "Kontrastı artır" } }), { status: 403 });

  const res = call("POST", "/api/agent/runs/r1/steer", {
    user: { id: "adm", name: "Yönetici", admin: true },
    body: { text: "Butonları daha okunaklı yap", section: "Üst şerit" }
  });
  assert.equal(res.ok, true);
  assert.equal(res.live, false);
  assert.equal(res.note.section, "Üst şerit");
  assert.equal(res.note.text, "Butonları daha okunaklı yap");

  const runView = call("GET", "/api/agent/runs/r1", { user: { id: "adm", admin: true } });
  assert.equal(runView.notes.length, 1);
  assert.equal(runView.notes[0].text, "Butonları daha okunaklı yap");
});
