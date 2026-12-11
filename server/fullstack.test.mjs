import assert from "node:assert/strict";
import test from "node:test";
import { needsBackend, productFrame, extractSchema, schemaSummary, parseLayers, FULLSTACK_PLAN_RULE, FULLSTACK_TODOS_RULE, FULLSTACK_GEN_RULE, LAYERS } from "./fullstack.mjs";
import { parseAgentTodos } from "./prompts.mjs";

test("Uygulamalar full-stack, site ve oyun yalnız gerekirse", () => {
  assert.equal(needsBackend({ prompt: "influencer ve markalar arasında iş birliği uygulaması", kind: "app" }), true);
  assert.equal(needsBackend({ prompt: "basit bir hesap makinesi", kind: "app" }), true);
  assert.equal(needsBackend({ prompt: "kuaför için tanıtım sitesi", kind: "site" }), false);
  assert.equal(needsBackend({ prompt: "kuaför sitesi, online randevu alınsın", kind: "site" }), true);
  assert.equal(needsBackend({ prompt: "yılan oyunu", kind: "game" }), false);
  assert.equal(needsBackend({ prompt: "çok oyunculu liderlik tablosu olan yılan oyunu", kind: "game" }), true);
  assert.equal(needsBackend({ prompt: "sadece ön yüz, backend istemiyorum: görev listesi", kind: "app" }), false);
});

test("Ürün çerçevesi tek dosya HTML demez", () => {
  assert.match(productFrame("app", true), /Supabase arka uçlu.*full-stack bir uygulama/);
  assert.doesNotMatch(productFrame("app", true), /tek dosya/i);
  assert.match(productFrame("site", false), /web sitesi/);
});

test("Kurallar katmanları, RLS'yi ve localStorage sınırını söyler", () => {
  assert.match(FULLSTACK_PLAN_RULE, /RLS/);
  assert.match(FULLSTACK_PLAN_RULE, /localStorage önerme/);
  assert.match(FULLSTACK_TODOS_RULE, /DİKEY/);
  for (const l of LAYERS) assert.match(FULLSTACK_TODOS_RULE, new RegExp(l));
  assert.match(FULLSTACK_GEN_RULE, /gitmapp-schema/);
  assert.match(FULLSTACK_GEN_RULE, /window\.GM_SUPABASE/);
  assert.match(FULLSTACK_GEN_RULE, /Ekran kodu doğrudan localStorage'a dokunmaz/);
});

test("Gömülü şema çıkarılır ve RLS'siz tablo bulunur", () => {
  const html = `<html><body><main></main><script type="application/sql" id="gitmapp-schema">
create table if not exists public.campaigns (id uuid primary key default gen_random_uuid(), brand_id uuid);
create table if not exists offers (id uuid primary key);
alter table public.campaigns enable row level security;
create policy "marka kendi kampanyasını yazar" on campaigns for all using (auth.uid() = brand_id);
</script></body></html>`;
  const sql = extractSchema(html);
  assert.match(sql, /^create table/);
  assert.deepEqual(schemaSummary(sql), { tables: ["campaigns", "offers"], withoutRls: ["offers"], policies: 1 });
  assert.equal(extractSchema("<html></html>"), "");
});

test("Katman alanı doğrulanır", () => {
  assert.deepEqual(parseLayers(["DB", "ui", "ui", "uydurma", "test"]), ["db", "ui", "test"]);
  assert.deepEqual(parseLayers("db, auth|ui"), ["db", "auth", "ui"]);
  assert.deepEqual(parseLayers(null), []);
});

test("Ajan görevinde katman alanı korunur", () => {
  const todos = parseAgentTodos(JSON.stringify([{ baslik: "Giriş ve roller", detay: "Marka ve influencer rolleriyle kayıt kur.", katman: ["db", "auth", "ui", "bilinmeyen"], kabul: "Rolüne göre doğru panele yönlenir" }]));
  assert.deepEqual(todos[0].layers, ["db", "auth", "ui"]);
  const plain = parseAgentTodos(JSON.stringify([{ baslik: "A", detay: "B" }]));
  assert.equal("layers" in plain[0], false);
});

test("Örnek influencer şemasında her tablo RLS ile korunur", async () => {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(new URL("../docs/fullstack/influencer-marka-sema.sql", import.meta.url), "utf8");
  const s = schemaSummary(sql);
  assert.ok(s.tables.length >= 8);
  assert.deepEqual(s.withoutRls, []);
  assert.ok(s.policies >= 10);
});
