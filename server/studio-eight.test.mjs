import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = name => readFile(new URL("../spectrum/" + name, import.meta.url), "utf8");
const window = {};
runInNewContext(await source("work-journal.js"), {window});
const {journalRows} = window.GitmappWorkJournal;

test("Active journal step uses the latest real tool event when no label was supplied", () => {
  for (const [tool, state] of [["read","reading"],["search","searching"],["validation","checking"]]) {
    const log = [{id:"old",status:"running",text:"Önceki adım"}, {id:"new",status:"running",tool,text:"Son adım",detail:"Dosya"}];
    const rows = journalRows(log, {running:true});
    assert.equal(rows.length,1);
    assert.equal(rows[0].state,state);
    assert.equal(rows[0].text,"Son adım");
    assert.equal(rows[0].detail,"Dosya");
  }
});

test("Unrecognized phases never break rendering and stale work is not announced", () => {
  const events = Array.from({length:10}, (_,i)=>({id:String(i),text:"Adım "+i,status:"completed"}));
  const rows = journalRows(events, {running:true,label:"Kontrol",phase:"constructor"});
  assert.equal(rows.length,6);
  assert.equal(rows.at(-1).state,"working");
  assert.equal(journalRows([{status:"running",text:"Eski"}],{running:false}).length,0);
  assert.equal(journalRows([], {failed:true,label:"Dosya okunamadı"}).at(-1).state,"failed");
});

test("Connector checks distinguish verified accounts and ignore stale responses", async () => {
  const src = await source("connect-pane.js");
  assert.doesNotMatch(src, /"linked",\s*"unknown"/);
  assert.match(src, /ticket !== request.current/);
  assert.match(src, /type="search"/);
  assert.match(src, /Gmail okuma izni/);
});

test("Right panel cannot take focus when closed or consume handled Escape", async () => {
  const src = await source("right-web-panel.js");
  assert.match(src, /inert=\$\{open \? undefined : ""\}/);
  assert.match(src, /e.key === "Escape" && !e.defaultPrevented/);
});
