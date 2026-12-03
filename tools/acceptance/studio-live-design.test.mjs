import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const {extract,LIMIT}=require("../../catalog/live-design-preview.js");
test("only actual markup becomes previewable",()=>{
 assert.equal(extract("Bir tasarım hazırlıyorum."),"");
 assert.equal(extract("<main><h1>Kalite</h1><div"),"<main><h1>Kalite</h1>");
 assert.equal(extract('{"html":"<main class=\\"app\\"><h1>Kalite</h1><p>'),'<main class="app"><h1>Kalite</h1><p>');
});
test("partial JSON escape and complete response",()=>{
 assert.equal(extract('{"html":"<main>\\u00f'),"<main>");
 assert.equal(extract(JSON.stringify({html:"<main>İş emri</main>",summary:"Tamam"})),"<main>İş emri</main>");
 assert.equal(extract("x".repeat(LIMIT)+"<main>"),"");
});
test("integration uses current request, sandbox and guarded final output",()=>{
 const page=readFileSync(new URL("../../index.html",import.meta.url),"utf8");
 assert.ok(page.includes('src="catalog/live-design-preview.js"'));
 assert.ok(page.includes('sandbox="" referrerPolicy="no-referrer"'));
 assert.ok(page.includes('["build","update","review"].includes(m.log.kind)&&streamClock.current?.id===m.id&&live'));
 assert.ok(page.includes("htmlGuard(j.html,prev,text)"));
});
