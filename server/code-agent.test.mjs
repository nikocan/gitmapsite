import test from "node:test";
import assert from "node:assert/strict";
import { runAgent, parseStep, lessonFromFailure, PROTECTED, agentSystem, runScriptLocal, safePath } from "./code-agent.mjs";

function fakeGh(files, script = {}) {
  const prs = [];
  let checks = [...(script.checks || ["success"])];
  return {
    prs,
    merged: [],
    async tree() { return Object.keys(files).map((path) => ({ path, size: files[path].length })); },
    async read(p) { if (!(p in files)) throw new Error(p + " yok"); return files[p]; },
    async commitAndPR({ branch, files: changed, title }) { const n = prs.length + 1; prs.push({ n, branch, changed, title }); return { number: n, url: "https://github.com/x/y/pull/" + n, sha: "sha" + n }; },
    async check() { return { state: checks.shift() || "success", job: 7 }; },
    async jobLog() { return "2026-11-29T21:41:27Z psql:/tmp/mig/0637.sql:6: ERROR:  invalid input value for enum release_kind: \"feature\"\n##[error]Process completed with exit code 3."; },
    async merge(n) { this.merged.push(n); return "msha" + n; },
    async dispatch() { return Date.now(); },
    async runFor() { return { id: 1, status: "completed", conclusion: script.deploy || "success", html_url: "https://run" }; },
    async runJobs() { return [{ id: 9, name: "deploy", conclusion: script.deploy || "success", steps: [] }]; },
  };
}
const llmFrom = (steps) => { let i = 0; return async () => JSON.stringify(steps[Math.min(i++, steps.length - 1)]); };
const base = { repo: "nikocan/eczab2b", branch: "main", test_check: "verify", deploy_workflow: "deploy-vps.yml", workflows: ["db-inspect.yml"], auto_deploy: true };

test("protokol: JSON eylemi kod çiti ve önsöz içinden ayıklanır", () => {
  assert.deepEqual(parseStep('Tamam.\n```json\n{"say":"bakıyorum","action":{"type":"read","path":"a.ts"}}\n```').action, { type: "read", path: "a.ts" });
  assert.equal(parseStep("düz metin"), null);
  assert.equal(parseStep('{"say":"x"}'), null);
});

test("korumalı yollar ve güvenli yol denetimi", () => {
  for (const p of [".github/workflows/deploy.yml", ".env", "x/.env.local", "package-lock.json", "a/id_rsa"]) assert.ok(PROTECTED.test(p), p);
  assert.ok(!PROTECTED.test("src/lib/cano/x.ts"));
  assert.ok(!safePath("../etc/passwd")); assert.ok(!safePath("/abs")); assert.ok(safePath("src/a.ts"));
});

test("CI hatasından kalıcı ders çıkarılır (bugünkü enum hatası)", () => {
  const l = lessonFromFailure("Yayın", "2026Z psql: ERROR:  invalid input value for enum release_kind: \"feature\"");
  assert.match(l, /release_kind/);
});

test("uçtan uca: oku → düzenle → PR → test hatası → ders → onarım → testler geçer → otomatik yayın", async () => {
  const files = { "AGENTS.md": "- Every completed change adds a release_notes row.", "src/a.ts": "export const x = 1;\n", "drizzle/0001.sql": "insert 'feature'" };
  const gh = fakeGh(files, { checks: ["failure", "success"] });
  const events = [], lessons = [];
  const llm = llmFrom([
    { say: "Dosyayı okuyorum", action: { type: "read", path: "src/a.ts" } },
    { say: "Değiştiriyorum", action: { type: "edit", path: "src/a.ts", old: "x = 1", new: "x = 2" } },
    { say: "PR açıyorum", action: { type: "finish", title: "x'i 2 yap", summary: "x güncellendi", lessons: ["Sürüm notu türleri: new, improvement, fix"] } },
    { say: "Hatayı düzeltiyorum", action: { type: "edit", path: "drizzle/0001.sql", old: "'feature'", new: "'new'" } },
    { say: "Yeniden PR", action: { type: "finish", title: "Düzeltme", summary: "enum" } },
  ]);
  const r = await runAgent({ task: "x sabitini 2 yap ve yayınla", project: base, gh, llm, emit: (e) => events.push(e), ask: async () => ({}), lessons: () => lessons, learn: (t) => lessons.push(t), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "deployed");
  assert.equal(gh.prs.length, 2);
  assert.deepEqual(gh.merged, [2]);
  assert.equal(gh.prs[1].changed["drizzle/0001.sql"], "insert 'new'");
  assert.ok(lessons.some((l) => /release_kind/.test(l)), "CI dersi kaydedildi");
  assert.ok(lessons.some((l) => /Sürüm notu/.test(l)), "ajanın dersi kaydedildi");
  assert.ok(events.some((e) => e.t === "pr") && events.some((e) => e.kind === "deploy"));
});

test("otomatik yayın kapalıysa testler geçince PR hazır bırakılır; korumalı dosyaya yazılamaz", async () => {
  const gh = fakeGh({ "src/a.ts": "a" });
  const events = [];
  const llm = llmFrom([
    { say: "iş akışını değiştireyim", action: { type: "write", path: ".github/workflows/deploy-vps.yml", content: "x" } },
    { say: "doğrusu", action: { type: "write", path: "src/b.ts", content: "b" } },
    { say: "bitti", action: { type: "finish", title: "b", summary: "b eklendi" } },
  ]);
  const r = await runAgent({ task: "b dosyasını ekle", project: { ...base, auto_deploy: false }, gh, llm, emit: (e) => events.push(e), ask: async () => ({}), sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "pr_ready");
  assert.deepEqual(Object.keys(gh.prs[0].changed), ["src/b.ts"]);
  assert.ok(events.some((e) => e.kind === "error" && /korumalı/.test(e.text)));
});

test("soru kartı: ajan çoktan seçmeli sorar, yanıt modele döner; izinsiz iş akışı reddedilir", async () => {
  const gh = fakeGh({ "src/a.ts": "a" });
  const asked = [], seen = [];
  const steps = [
    { say: "Bir karar gerekiyor", action: { type: "ask", questions: [{ question: "Hangi renk?", header: "Renk", options: [{ label: "Mavi" }, { label: "Yeşil" }] }] } },
    { say: "DB'ye bakayım", action: { type: "run_workflow", workflow: "deploy-vps.yml" } },
    { say: "vazgeçtim", action: { type: "give_up", reason: "deneme" } },
  ];
  let i = 0;
  const llm = async (messages) => { seen.push(messages.at(-1).content); return JSON.stringify(steps[i++]); };
  const r = await runAgent({ task: "renk seçimi", project: base, gh, llm, emit: () => {}, ask: async (q) => { asked.push(q); return { "Hangi renk?": "Yeşil" }; }, sleep: async () => {}, pollMs: 0 });
  assert.equal(r.status, "gave_up");
  assert.equal(asked[0][0].options.length, 2);
  assert.ok(seen.some((m) => /Yeşil/.test(m)));
  assert.ok(seen.some((m) => /izinli değil/.test(m)));
});

test("sistem istemi dersleri ve depo kurallarını taşır", () => {
  const s = agentSystem({ project: base, lessons: ["enum değerlerini kontrol et"], guides: "# AGENTS.md\nkural", workflows: ["db-inspect.yml"] });
  assert.match(s, /enum değerlerini kontrol et/); assert.match(s, /db-inspect\.yml/); assert.match(s, /AGENTS\.md/);
});

test("yerel betik: Python ortam değişkeni ve gizli anahtar görmez, süre sınırı var", async () => {
  process.env.GIZLI_TEST = "s3cr3t";
  const r = await runScriptLocal({ language: "python", code: "import os\nprint(os.environ.get('GIZLI_TEST','yok'), 2+2)" });
  if (/Çalıştırılamadı/.test(r.output)) return; // python3 yoksa atla
  assert.equal(r.ok, true); assert.match(r.output, /yok 4/);
  const slow = await runScriptLocal({ language: "python", code: "while True: pass" }, { timeoutMs: 500 });
  assert.equal(slow.ok, false); assert.match(slow.output, /durduruldu/);
});
