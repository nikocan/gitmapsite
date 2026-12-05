// Run the real UI functions and their event/effect handlers; no live API or browser.
// node --test tools/acceptance/v6279-navigation.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const finder = fs.readFileSync(new URL("../../skills/finder.js", import.meta.url), "utf8");
const erp = fs.readFileSync(new URL("../../skills/erp-panel.js", import.meta.url), "utf8");
function section(text, start, end) {
  const a = text.indexOf(start), b = text.indexOf(end, a);
  assert.ok(a >= 0 && b > a, "Actual source section must exist: " + start);
  return text.slice(a, b);
}
const functions = [
  source.match(/^const searchSector=.*$/m)?.[0],
  source.match(/^const projectSearchMatch=.*$/m)?.[0],
  section(source, "function UiDialog(", "\n// Tasarım galerisi"),
  section(source, "function ProjectsPage(", "\n// Eylem merkezi"),
  section(source, "function CommandPalette(", "\n// Görsel düzenleme:"),
  section(source, "function ToolButton(", "\nfunction RequestMode("),
  section(source, "function HomePage(", "\nfunction AuthScreen("),
  section(source, "function SkillsModal(", "\n// Açılış ekranı: seçilen kategoriye göre şablon paneli"),
  section(erp, "function rankSkillList(", "\nfunction useSkillToggle(")
];
assert.ok(functions.every(Boolean));

function* templates(value) {
  if (Array.isArray(value)) { for (const child of value) yield* templates(child); }
  else if (value && Array.isArray(value.strings)) { yield value; for (const child of value.values) yield* templates(child); }
}
function plain(value) {
  if (Array.isArray(value)) return value.map(plain).join("");
  if (value && Array.isArray(value.strings)) return value.strings.map((part, index) => part + plain(value.values[index])).join("");
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
const text = value => plain(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

// Preserve actual callback/ref values while inspecting each native element in htm.
function* elements(tree) {
  for (const node of templates(tree)) {
    const raw = node.strings.map((part, index) => part + (index < node.values.length ? "__VALUE_" + index + "__" : "")).join("");
    const resolve = value => {
      const match = /^__VALUE_(\d+)__$/.exec(value || "");
      return match ? node.values[Number(match[1])] : value;
    };
    for (const match of raw.matchAll(/<([a-z][\w-]*)\b([^>]*)>/g)) {
      const attrs = {};
      for (const attr of match[2].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        attrs[attr[1]] = resolve(attr[2] ?? attr[3] ?? attr[4]?.replace(/\/$/, "") ?? true);
      }
      const start = match.index + match[0].length, end = raw.indexOf("</" + match[1] + ">", start);
      const content = end < 0 ? "" : raw.slice(start, end).replace(/__VALUE_(\d+)__/g, (_all, index) => plain(node.values[Number(index)]));
      yield {tag:match[1], attrs, text:text(content)};
    }
  }
}
function element(tree, predicate) {
  const found = [...elements(tree)].find(predicate);
  assert.ok(found, "Expected rendered element is available");
  return found;
}
const input = (tree, label) => element(tree, node => node.tag === "input" && node.attrs["aria-label"] === label);
const button = (tree, label) => element(tree, node => node.tag === "button" && node.text === label);
const activeTab = tree => element(tree, node => node.tag === "button" && node.attrs.class === "pj-t on").text;
const options = tree => [...elements(tree)].filter(node => node.attrs.role === "option");
function componentProps(tree, component, name) {
  const values = [];
  for (const node of templates(tree)) {
    const raw = node.strings.map((part, index) => part + (index < node.values.length ? "__VALUE_" + index + "__" : "")).join("");
    for (const match of raw.matchAll(/<__VALUE_(\d+)__([^>]*)>/g)) {
      if (node.values[Number(match[1])] !== component) continue;
      const attr = new RegExp("(?:^|\\s)" + name + "=__VALUE_(\\d+)__").exec(match[2]);
      assert.ok(attr, "Component prop must be rendered: " + name);
      values.push(node.values[Number(attr[1])]);
    }
  }
  return values;
}

function harness(component, overrides = {}, initialProps = {}) {
  const slots = [], calls = {api:[], focus:0, scroll:[], modal:[], navigations:[], close:0};
  let cursor = 0, dirty = false, tree, props = initialProps, effects = [];
  const context = vm.createContext({
    console, setTimeout,
    API_ON:false, TEMPLATE_LIB:[], SKILLS:[], CONN:[{id:"akis", n:"Git8", how:"Otomasyon"}],
    HOME_CHIPS:[], GS:{sendKey:"enter"},
    LS:{get:(_key, fallback) => fallback, set:() => true},
    hasLocalDraft:() => false, skillsOn:() => [], activeIntegrations:() => [],
    ghFind:() => null, fmt:String, agoTR:() => "az önce", nsAgo:() => "az önce",
    api:(method, path) => {calls.api.push({method, path}); return Promise.resolve({apps:[], skills:[]});},
    ...Object.fromEntries(["Icon", "TplCard", "TplDemo", "ProjThumb", "BrandMark", "GalleryTile", "SkillCover", "GhostTA", "StartActions", "CatalogStarter"].map(name => [name, function Placeholder() {}])),
    document:{body:{}, activeElement:{isConnected:true, focus:opts => calls.modal.push({event:"restore", ...opts})}},
    ReactDOM:{createPortal:child => child},
    html:(strings, ...values) => ({strings:[...strings], values}),
    useState(initial) {
      const key = cursor++;
      if (!(key in slots)) slots[key] = {value:typeof initial === "function" ? initial() : initial};
      return [slots[key].value, next => {
        const value = typeof next === "function" ? next(slots[key].value) : next;
        if (!Object.is(value, slots[key].value)) {slots[key].value = value; dirty = true;}
      }];
    },
    useRef(initial) {
      const key = cursor++;
      return (slots[key] ||= {current:initial});
    },
    useMemo(create, deps) {
      const key = cursor++, old = slots[key];
      if (!old || deps.some((value, index) => !Object.is(value, old.deps[index]))) slots[key] = {value:create(), deps:[...deps]};
      return slots[key].value;
    },
    useEffect(run, deps) {
      const key = cursor++, old = slots[key];
      if (!old || deps.some((value, index) => !Object.is(value, old.deps[index]))) {
        slots[key] = {deps:[...deps], cleanup:old?.cleanup};
        effects.push(() => {slots[key].cleanup?.(); slots[key].cleanup = run();});
      }
    },
    ...overrides
  });
  vm.runInContext(finder, context, {filename:"skills/finder.js"});
  for (const code of functions) vm.runInContext(code, context, {filename:"index.html / actual function"});
  const defaults = {
    auth:{user:null}, close:() => calls.close++, toast() {}, openAuth() {}, newProject() {},
    openInStudio() {}, onTpl() {}, startTemplate() {},
    go:(view, detail) => calls.navigations.push({view, ...detail})
  };
  function bindRefs() {
    for (const node of elements(tree)) {
      const ref = node.attrs.ref;
      if (!ref || ref.current) continue;
      ref.current = {
        focus:() => calls.focus++, showModal:() => calls.modal.push({event:"open"}), close:() => calls.modal.push({event:"close"}),
        querySelector(selector) {
          const match = /^\[data-command-index="(\d+)"\]$/.exec(selector);
          if (!match || !options(tree).some(option => option.attrs["data-command-index"] === Number(match[1]))) return null;
          return {scrollIntoView:opts => calls.scroll.push({selector, ...opts})};
        }
      };
    }
  }
  const h = {
    context, calls,
    render(next = props) {
      props = next;
      for (let pass = 0; pass < 10; pass++) {
        dirty = false; cursor = 0; effects = [];
        tree = context[component]({...defaults, ...props});
        bindRefs(); for (const run of effects) run();
        if (!dirty) return tree;
      }
      assert.fail("UI effects did not settle");
    },
    async settle() {await new Promise(setImmediate); return h.render();},
    unmount() {for (const slot of slots) slot?.cleanup?.();}
  };
  return h;
}
function type(h, tree, label, value) {
  input(tree, label).attrs.onInput({target:{value}});
  return h.render();
}
function press(h, tree, key) {
  let prevented = false;
  input(tree, "Hızlı arama").attrs.onKeyDown({key, preventDefault() {prevented = true;}});
  assert.equal(prevented, true, "Command key must not scroll/submit the underlying page");
  return h.render();
}
function assertActiveOption(tree, index) {
  const combobox = input(tree, "Hızlı arama"), selected = options(tree).filter(option => option.attrs["aria-selected"]);
  assert.equal(combobox.attrs.role, "combobox");
  assert.equal(combobox.attrs["aria-controls"], "cmdk-results");
  assert.equal(element(tree, node => node.attrs.id === "cmdk-results").attrs.role, "listbox");
  assert.equal(selected.length, 1);
  assert.equal(selected[0].attrs["data-command-index"], index);
  assert.equal(combobox.attrs["aria-activedescendant"], selected[0].attrs.id);
}

test("Guest template search filters the current tab by name and sector without requesting sign-in", () => {
  const catalogue = [
    {id:"otel", name:"Butik Otel", sector:"Konaklama"},
    {id:"salon", name:"Güzellik Salonu", sector:"Kuaför"},
    {id:"fatura", name:"Fatura Takibi", sector:"Finans"}
  ];
  const h = harness("ProjectsPage", {TEMPLATE_LIB:catalogue}); let tree = h.render();
  button(tree, "Gitmapp şablonları").attrs.onClick(); tree = h.render();
  tree = type(h, tree, "Seçili listede ara", "konaklama");
  assert.equal(activeTab(tree), "Gitmapp şablonları");
  assert.deepEqual(componentProps(tree, h.context.TplCard, "t"), [catalogue[0]]);
  assert.doesNotMatch(text(tree), /Projelerini görmek için giriş yap/);
  tree = type(h, tree, "Seçili listede ara", "GUZELLIK");
  assert.deepEqual(componentProps(tree, h.context.TplCard, "t"), [catalogue[1]]);
  tree = type(h, tree, "Seçili listede ara", "zzzzqxwvvvnnn");
  assert.equal(activeTab(tree), "Gitmapp şablonları");
  assert.equal(componentProps(tree, h.context.TplCard, "t").length, 0);
  assert.match(element(tree, node => node.attrs.role === "status").text, /Bu aramayla şablon bulunamadı/);
});

test("Popular search remains public, filters popular apps and reports no matching rows", async () => {
  const apps = [{id:1, slug:"fatura", title:"Fatura Panosu", author:"Ada", opens:25}, {id:2, slug:"otel", title:"Ada Otel", author:"Mert", opens:10}];
  const requested = [];
  const h = harness("ProjectsPage", {API_ON:true, api:(method, path) => {requested.push({method, path}); return Promise.resolve({apps});}});
  let tree = h.render(); button(tree, "Bugün popüler").attrs.onClick(); h.render(); tree = await h.settle();
  assert.deepEqual(componentProps(tree, h.context.ProjThumb, "a"), apps);
  tree = type(h, tree, "Seçili listede ara", "otel");
  assert.equal(activeTab(tree), "Bugün popüler");
  assert.deepEqual(componentProps(tree, h.context.ProjThumb, "a"), [apps[1]]);
  assert.doesNotMatch(text(tree), /Projelerini görmek için giriş yap/);
  tree = type(h, tree, "Seçili listede ara", "zzzzqxwvvvnnn");
  assert.equal(activeTab(tree), "Bugün popüler");
  assert.match(text(tree), /Bu listede eşleşme bulunamadı/);
  assert.deepEqual(requested, [{method:"GET", path:"/api/store"}]);
});

test("Command keyboard selection scrolls the selected option and Enter runs that option", () => {
  const h = harness("CommandPalette"); let tree = h.render();
  assert.equal(tree.values[0], h.context.UiDialog);
  assert.equal(h.calls.focus, 1);
  for (let index = 1; index <= 15; index++) tree = press(h, tree, "ArrowDown");
  assertActiveOption(tree, 15);
  assert.match(options(tree)[15].text, /Eylem merkezi/);
  assert.deepEqual(h.calls.scroll.at(-1), {selector:'[data-command-index="15"]', block:"nearest"});
  press(h, tree, "Enter");
  assert.equal(h.calls.close, 1);
  assert.deepEqual(h.calls.navigations, [{view:"eylem"}]);
});

test("Command selection clamps to bounds and to a shrinking list, then resets on a new query", () => {
  const sessions = Array.from({length:5}, (_value, index) => ({id:index, title:"Eski sohbet " + index, at:index}));
  const openSession = () => {};
  const h = harness("CommandPalette", {}, {sessions, openSession}); let tree = h.render();
  for (let index = 0; index < 35; index++) tree = press(h, tree, "ArrowDown");
  assertActiveOption(tree, options(tree).length - 1);
  tree = h.render({sessions:[], openSession});
  assertActiveOption(tree, options(tree).length - 1);
  assert.deepEqual(h.calls.scroll.at(-1), {selector:'[data-command-index="20"]', block:"nearest"});
  for (let index = 0; index < 35; index++) tree = press(h, tree, "ArrowUp");
  assertActiveOption(tree, 0);
  tree = press(h, tree, "ArrowDown");
  const query = "zzzzqxwvvvnnn";
  tree = type(h, tree, "Hızlı arama", query);
  assert.equal(options(tree).length, 1);
  assertActiveOption(tree, 0);
  tree = press(h, tree, "ArrowDown");
  assertActiveOption(tree, 0);
  press(h, tree, "Enter");
  assert.deepEqual(h.calls.navigations, [{view:"studio", prompt:query}]);
});

test("Skills API failure is visible and retry preserves the query before rendering refreshed skills", async () => {
  const requests = [];
  const h = harness("SkillsModal", {API_ON:true, api:(method, path) => new Promise((resolve, reject) => requests.push({method, path, resolve, reject}))});
  let tree = h.render();
  assert.equal(tree.values[0], h.context.UiDialog);
  assert.match(text(tree), /Beceriler yükleniyor/);
  requests[0].reject(new Error("Network unavailable")); tree = await h.settle();
  assert.match(element(tree, node => node.attrs.role === "alert").text, /Beceri listesi yüklenemedi/);
  assert.doesNotMatch(text(tree), /Bu aramayla beceri bulunamadı/);
  tree = type(h, tree, "Beceri ara", "randevu");
  button(tree, "Tekrar dene").attrs.onClick(); tree = h.render();
  assert.equal(requests.length, 2);
  assert.equal(input(tree, "Beceri ara").attrs.value, "randevu");
  assert.match(text(tree), /Beceriler yükleniyor/);
  assert.equal([...elements(tree)].some(node => node.attrs.role === "alert"), false);
  requests[1].resolve({skills:[{id:"randevu", name:"Randevu Takvimi", who:"Salon randevu yönetimi", body:"Randevu ekle", kind:"gelistirme"}, {id:"stok", name:"Stok Takibi", who:"Depo kayıtları", body:"Stok ekle", kind:"gelistirme"}]});
  tree = await h.settle();
  assert.deepEqual(componentProps(tree, h.context.GalleryTile, "title"), ["Randevu Takvimi"]);
  assert.equal(input(tree, "Beceri ara").attrs.value, "randevu");
  assert.doesNotMatch(text(tree), /yüklenemedi|Beceriler yükleniyor|Bu aramayla beceri bulunamadı/);
  assert.ok(requests.every(request => request.method === "GET" && request.path === "/api/skills"));
  element(tree, node => node.tag === "button" && node.attrs["aria-label"] === "Becerileri kapat").attrs.onClick();
  assert.equal(h.calls.close, 1);
});

test("Home composer labels the integrations destination Eklentiler", () => {
  const h = harness("HomePage"), tree = h.render();
  const integrations = element(tree, node => node.tag === "button" && node.attrs.class === "hbw");
  assert.equal(integrations.text, "Eklentiler");
  integrations.attrs.onClick();
  assert.deepEqual(h.calls.navigations, [{view:"baglantilar"}]);
});

test("Shared dialog opens natively, handles cancel and restores the trigger on unmount", () => {
  const h = harness("UiDialog", {}, {label:"Hızlı arama", width:"680px", children:"Arama içeriği"});
  const tree = h.render(), dialog = element(tree, node => node.tag === "dialog");
  assert.equal(dialog.attrs["aria-label"], "Hızlı arama");
  assert.deepEqual(h.calls.modal, [{event:"open"}]);
  let prevented = false;
  dialog.attrs.onCancel({preventDefault() {prevented = true;}});
  assert.equal(prevented, true);
  assert.equal(h.calls.close, 1);
  const backdrop = {};
  dialog.attrs.onClick({target:{}, currentTarget:backdrop});
  assert.equal(h.calls.close, 1, "Clicking dialog content must not close it");
  dialog.attrs.onClick({target:backdrop, currentTarget:backdrop});
  assert.equal(h.calls.close, 2);
  h.unmount();
  assert.deepEqual(h.calls.modal, [{event:"open"}, {event:"close"}, {event:"restore", preventScroll:true}]);
});
