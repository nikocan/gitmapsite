// Exercise the real finder and its rendered event handlers without a browser or live API.
// node --test tools/acceptance/v6279-skills.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const files = ["finder", "erp-modules", "business", "sectors", "catalog", "erp-panel"];
const sources = files.map(name => [name, fs.readFileSync(new URL("../../skills/" + name + ".js", import.meta.url), "utf8")]);

function harness(serverSkills = []) {
  const slots = [], navigations = [];
  let cursor = 0;
  const context = vm.createContext({
    console,
    location: {hash:""},
    LS: {get: (_key, fallback) => fallback, set: () => true},
    Icon: () => null,
    skillsOn: () => [],
    html: (strings, ...values) => ({strings:[...strings], values}),
    useState(initial) {
      const key = cursor++;
      if (!(key in slots)) slots[key] = {value:typeof initial === "function" ? initial() : initial};
      return [slots[key].value, value => { slots[key].value = typeof value === "function" ? value(slots[key].value) : value; }];
    },
    useMemo(create, deps) {
      const key = cursor++, old = slots[key];
      if (!old || deps.some((value, index) => !Object.is(value, old.deps[index]))) slots[key] = {value:create(), deps:[...deps]};
      return slots[key].value;
    },
    useEffect() { cursor++; }
  });
  for (const [name, source] of sources) vm.runInContext(source, context, {filename:name + ".js"});
  const api = vm.runInContext("({SkillFinderView, skillFinderIndex})", context);
  return {
    api, navigations,
    render(next = serverSkills) {
      serverSkills = next; cursor = 0;
      return api.SkillFinderView({serverSkills, toast() {}, go: (view, options) => navigations.push({view, ...options})});
    }
  };
}

function* templates(value) {
  if (Array.isArray(value)) { for (const child of value) yield* templates(child); }
  else if (value && Array.isArray(value.strings)) { yield value; for (const child of value.values) yield* templates(child); }
}
function plain(value) {
  if (Array.isArray(value)) return value.map(plain).join("");
  if (value && Array.isArray(value.strings)) return value.strings.map((part, index) => part + plain(value.values[index])).join("");
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
const label = node => plain(node).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const find = (tree, match) => [...templates(tree)].find(match);
const attribute = (node, name) => {
  const slot = node.strings.findIndex(part => new RegExp("(?:^|\\s)" + name + "\\s*=\\s*$").test(part));
  assert.notEqual(slot, -1, name + " must be rendered");
  return node.values[slot];
};
const resultItems = tree => [...templates(tree)].filter(node => node.strings.some(part => part.includes('class="finder-item"')));
const status = tree => label(find(tree, node => node.strings[0].startsWith('<p class="sub" role="status"')));
const query = (tree, value) => attribute(find(tree, node => node.strings.some(part => part.includes('id="finder-text"'))), "onInput")({target:{value}});
const selectType = (tree, name) => {
  const button = find(tree, node => node.strings[0].startsWith('<button type="button" key=') && label(node).startsWith(name));
  assert.ok(button, name + " filter must be available"); attribute(button, "onClick")();
};
const allSelected = tree => attribute(find(tree, node => node.strings[0].startsWith('<div class="finder-bar"')), "aria-pressed");

test("Changing bordro → otel clears an ERP filter and shows the matching workflows", () => {
  const h = harness(); let tree = h.render();
  query(tree, "bordro"); tree = h.render();
  selectType(tree, "ERP modülü"); tree = h.render();
  assert.ok(resultItems(tree).length > 0);
  assert.match(status(tree), /ERP modülü/);
  query(tree, "otel"); tree = h.render();
  assert.ok(resultItems(tree).some(node => label(node).includes("Otel rezervasyon ve resepsiyon")));
  assert.equal(allSelected(tree), true, "A new search must visibly select all result types");
  assert.equal(status(tree), resultItems(tree).length + " beceri bulundu.");
});

test("Choosing an example also clears the previous filter and reports the displayed count", () => {
  const h = harness(); let tree = h.render();
  query(tree, "bordro"); tree = h.render();
  selectType(tree, "ERP modülü"); tree = h.render();
  const example = find(tree, node => node.strings[0].startsWith('<button type="button" class="chip"') && label(node).includes("Kuaför salonum"));
  attribute(example, "onClick")(); tree = h.render();
  assert.ok(resultItems(tree).some(node => label(node).includes("Salon randevu ve personel takvimi")));
  assert.equal(allSelected(tree), true);
  assert.equal(status(tree), resultItems(tree).length + " beceri bulundu.");
});

test("No matching skills has an explicit empty state and preserves the request when continuing", () => {
  const h = harness(), request = "zzzzqxwvvvnnn"; let tree = h.render();
  query(tree, request); tree = h.render();
  assert.equal(resultItems(tree).length, 0);
  assert.equal(status(tree), "0 beceri bulundu.");
  const empty = find(tree, node => node.strings[0].startsWith('<div class="box skl-empty"'));
  assert.match(label(empty), /Eşleşen beceri bulunamadı/);
  attribute(empty, "onClick")();
  assert.deepEqual(h.navigations, [{view:"studio", prompt:request}]);
});

test("A same-sized catalogue update replaces old searchable names, instructions and detail references", () => {
  const {api} = harness();
  const previous = {id:"qa-skill", name:"Zeppelinraporu", kind:"gelistirme", who:"", body:"Eski açıklama"};
  const next = {...previous, name:"Kuarkraporu", body:"Yeni açıklama"};
  const oldIndex = api.skillFinderIndex([previous]);
  assert.equal(oldIndex.search(previous.name).find(result => result.doc.id === previous.id)?.doc.ref, previous);
  const updatedIndex = api.skillFinderIndex([next]);
  const hit = updatedIndex.search(next.name).find(result => result.doc.id === next.id);
  assert.equal(hit?.doc.ref, next);
  assert.equal(hit?.doc.body, "Yeni açıklama");
  assert.equal(updatedIndex.search(previous.name).some(result => result.doc.id === next.id), false);
});

test("Refreshing results cannot leave an unavailable type filter hidden and active", () => {
  const before = {id:"qa-filter", name:"Zeppelinraporu", kind:"tasarim", who:"", body:""};
  const h = harness([before]); let tree = h.render();
  query(tree, before.name); tree = h.render();
  selectType(tree, "Tasarım"); tree = h.render();
  assert.equal(resultItems(tree).length, 1);
  tree = h.render([{...before, kind:"kalite"}]);
  assert.equal(resultItems(tree).length, 1);
  assert.equal(allSelected(tree), true);
  assert.equal(status(tree), "1 beceri bulundu.");
});
