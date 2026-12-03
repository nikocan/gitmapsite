import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL("../../catalog/workspace-navigation.js", import.meta.url), "utf8"), context);
const React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }) };
const { ContextNavigation, WorkspaceModePicker } = context.GM_WORKSPACE_NAVIGATION({ React });
function* nodes(tree) { if (Array.isArray(tree)) { for (const child of tree) yield* nodes(child); } else if (tree && typeof tree === "object") { yield tree; yield* nodes(tree.children); } }
const plain = tree => Array.isArray(tree) ? tree.map(plain).join(" ") : tree && typeof tree === "object" ? plain(tree.children) : tree == null || tree === false ? "" : String(tree);
const find = (tree, fn) => [...nodes(tree)].find(fn);

test("The mode picker forwards only a supported explicit user choice", () => {
  const selected = [], picker = WorkspaceModePicker({ mode: "unknown", onMode: mode => selected.push(mode) });
  const buttons = [...nodes(picker)].filter(node => node.type === "button");
  assert.equal(picker.props["aria-label"], "Çalışma modu");
  assert.deepEqual(buttons.map(node => node.props["aria-label"]), ["Sohbet", "Çalışma", "Tasarım", "Proje asistanı"]);
  assert.equal(buttons[1].props["aria-pressed"], true);
  buttons[2].props.onClick();
  const disabled = WorkspaceModePicker({ mode: "chat", disabled: true, onMode: mode => selected.push(mode) });
  const code = find(disabled, node => node.props["aria-label"] === "Çalışma");
  assert.equal(code.props.disabled, true);
  code.props.onClick();
  assert.deepEqual(selected, ["design"]);
});
test("Changing navigation renders no document, resets no state, and triggers only the selected callback", () => {
  const calls = [], project = Object.freeze({ title: "Proje", branch: "feature/current", hasDocument: true });
  const props = { project, onAction: action => calls.push(action), onMode: mode => calls.push(mode) };
  const code = ContextNavigation({ ...props, mode: "code" });
  assert.equal(find(code, node => node.type === "iframe" || node.type === "textarea"), undefined);
  find(code, node => node.type === "button" && plain(node).trim() === "Önizleme").props.onClick();
  const design = ContextNavigation({ ...props, mode: "design" });
  find(design, node => node.type === "button" && plain(node).trim() === "Özellikler").props.onClick();
  find(design, node => node.type === "button" && plain(node).trim() === "Sohbet").props.onClick();
  assert.deepEqual(calls, ["preview", "properties", "chat"]);
  assert.equal(project.branch, "feature/current");
});
test("Tools requiring a document stay disabled in an empty workspace", () => {
  const calls = [], tree = ContextNavigation({ mode: "code", onAction: id => calls.push(id) });
  const code = find(tree, node => node.type === "button" && plain(node).trim() === "Dosya ve kod");
  assert.equal(code.props.disabled, true); code.props.onClick(); assert.deepEqual(calls, []);
  assert.equal(find(tree, node => node.type === "button" && plain(node).trim() === "Beceriler").props.disabled, false);
});
test("Account tasks and project progress are labeled separately", () => {
  const tree = ContextNavigation({ mode: "code", project: { title: "A" }, current: { busy: true, queue: 2, title: "Başlığı düzelt" }, tasks: { running: [{ project: "B" }, { project: "C" }] }, onTasks() {} });
  assert.match(plain(tree), /Hesabındaki işler/);
  assert.match(plain(tree), /2 sürüyor/);
  assert.match(plain(tree).replace(/\s+/g, " "), /Çalışma sürüyor · 2 istek sırada/);
  assert.match(plain(ContextNavigation({ current: { awaiting: true } })), /Onayını bekliyor/);
});
test("Stored credentials and Google sign-in never appear as verified tool access", () => {
  const calls = [], connectors = [{ id: "google", name: "Google", status: "linked", connected: true }, { id: "higgsfield", name: "Higgsfield", status: "unknown", connected: true }, { id: "github", name: "GitHub", status: "connected" }, { id: "bad", name: "Bad", status: "toString" }];
  const tree = ContextNavigation({ mode: "chat", connectors, onConnector: id => calls.push(id) });
  const google = find(tree, node => node.props["aria-label"] === "Google bağlantısını incele");
  assert.match(plain(google), /Giriş hesabı/); assert.doesNotMatch(plain(google), /Bağlı/);
  assert.match(plain(find(tree, node => node.props["aria-label"] === "Higgsfield bağlantısını incele")), /Doğrulanmadı/);
  assert.match(plain(find(tree, node => node.props["aria-label"] === "Bad bağlantısını incele")), /Doğrulanmadı/);
  google.props.onClick(); assert.deepEqual(calls, ["google"]);
  const design = ContextNavigation({ mode: "design", connectors });
  assert.match(plain(design), /Higgsfield/); assert.doesNotMatch(plain(design), /GitHub|Google/);
});
