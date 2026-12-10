import assert from "node:assert/strict";
import test from "node:test";
import { parseAgentTodos } from "./prompts.mjs";

test("Ajan başlığı ve ayrıntısı aynı göreve aittir", () => {
  const input = JSON.stringify({todos:[{başlık:"Seans listesi",detay:"En yakın seansı göster."}]});
  assert.deepEqual(parseAgentTodos(input), [{title:"Seans listesi",detail:"En yakın seansı göster."}]);
  assert.equal(parseAgentTodos("1. Listeyi oluştur\n2. Detayları ekle").length, 2);
});
test("Eksik veya bozuk yapılandırılmış planda alan adları görev olmaz", () => {
  for (const value of ['[{\n"baslik":"Seans listesi",\n"detay":"', '[{"title":"A"},null]', '"detay": "Seans",', '[]'])
    assert.deepEqual(parseAgentTodos(value), []);
});
test("Token sınırında kesilen plandan tamamlanmış adımlar kurtarılır", async () => {
  const { completeTodoObjects } = await import("./prompts.mjs");
  const cut = 'Plan:\n```json\n[{"baslik":"Ana sayfa","detay":"3B banner {WebGL} kur."},{"baslik":"Hizmetler","detay":"Kartlar"},{"baslik":"SSS","de';
  assert.deepEqual(parseAgentTodos(cut), [{title:"Ana sayfa",detail:"3B banner {WebGL} kur."},{title:"Hizmetler",detail:"Kartlar"}]);
  assert.deepEqual(completeTodoObjects('[{"a":"x\\"}"},{"b":1'), [{a:'x"}'}]);
});
test("Plan okunamazsa önce onarılır, sonra tek adımlı plana düşülür", async () => {
  const { agentTodosWithRecovery, AGENT_TODOS_FALLBACK } = await import("./prompts.mjs");
  const ok = await agentTodosWithRecovery('[{"baslik":"A","detay":"B"}]', () => { throw new Error("çağrılmamalı"); });
  assert.deepEqual(ok, { todos: [{title:"A",detail:"B"}], recovery: null });
  const repaired = await agentTodosWithRecovery("{bozuk", async () => '[{"title":"Onarıldı"}]');
  assert.equal(repaired.recovery, "repaired");
  assert.equal(repaired.todos[0].title, "Onarıldı");
  const single = await agentTodosWithRecovery("{bozuk", async () => { throw new Error("model düştü"); });
  assert.deepEqual(single, { todos: [{ ...AGENT_TODOS_FALLBACK }], recovery: "single" });
  const abort = Object.assign(new Error("iptal"), { name: "AbortError" });
  await assert.rejects(agentTodosWithRecovery("{bozuk", async () => { throw abort; }), /iptal/);
});
test("İsteğe bağlı faz, alan, anlatım, kabul ve bağlantı metadata alanları korunur", () => {
  const input = JSON.stringify([{
    baslik: "Supabase bağlantısı ekle",
    detay: "Publishable anahtar ile istemciyi bağla",
    faz: "connect",
    alan: "connector",
    anlatim: "Supabase bağlantısı kuruluyor…",
    kabul: "GM_SUPABASE hazır olmalı",
    baglanti: "supabase"
  }]);
  assert.deepEqual(parseAgentTodos(input), [{
    title: "Supabase bağlantısı ekle",
    detail: "Publishable anahtar ile istemciyi bağla",
    phase: "connect",
    track: "connector",
    narration: "Supabase bağlantısı kuruluyor…",
    doneCriteria: "GM_SUPABASE hazır olmalı",
    connector: "supabase"
  }]);
});
