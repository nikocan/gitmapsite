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
