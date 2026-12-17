import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
const src = path => readFile(new URL("../spectrum/" + path, import.meta.url), "utf8");
const [pages, css, dock, night] = await Promise.all(["seven-pages.js","studio-eight.css","home-3d.js","night-stage.js"].map(src));
const home = pages.slice(0,pages.indexOf("<${SevenGallery}"));
test("Home has one centered composer and no scene or personal image renderer",()=>{
 assert.doesNotMatch(home,/Home3DBackdrop|HomeSculpture|homeScene8|gm_nb3_scene/);
 assert.doesNotMatch(css,/padding-inline:2% 33%|data-scene=studio/);
 assert.match(css,/gm-composer-shell\{[^}]+max-width:760px!important;margin:0 auto!important/);
 assert.equal(home.match(/<form class=/g)?.length,1);
 assert.match(home,/class="gm-home-light" aria-hidden="true"/);
 assert.match(css,/data-spectrum=light[^{}]+home-reference-hero/);
});
test("Quick links route to existing pages and trigger assistant creator without requesting any images",()=>{
 const window={};runInNewContext(dock,{window});
 const {HomeQuickDock}=window.GitmappHomeLight({html:(_, ...args)=>args});
 const routes=[];
 const [buttons]=HomeQuickDock({go:target=>routes.push(target)});
 for (const button of buttons) button.find(x=>typeof x==="function")();
 assert.deepEqual(routes,["dot-fabrika","magaza","studio","uygulamalarim"]);
 const created=[];
 const routes2=[];
 const [buttons2]=HomeQuickDock({go:target=>routes2.push(target),onCreateAssistant:()=>created.push("open")});
 for (const button of buttons2) button.find(x=>typeof x==="function")();
 assert.deepEqual(created,["open"]);
 assert.deepEqual(routes2,["magaza","studio","uygulamalarim"]);
});
test("Home light respects pause, text focus and motion preferences",()=>{
 assert.match(css,/prefers-reduced-motion:no-preference[^{}]*\{[^{}]*\.gm-home-light::before\{\s*animation:gm-light-air/);
 assert.match(css,/\[data-still=true\],:has\(textarea:focus\).*animation-play-state:paused/);
 assert.match(night,/home-reference-hero\[data-still=false\]/);
 assert.match(night,/pointerType!=="mouse"/);
});
