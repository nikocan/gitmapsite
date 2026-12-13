import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const read=path=>readFileSync(new URL("../"+path,import.meta.url));
const catalog=read("spectrum/seven-catalog.js").toString();
const css=read("catalog/template-showcase.css").toString();
const section=(begin,end)=>catalog.slice(catalog.indexOf(begin),catalog.indexOf(end,catalog.indexOf(begin)));
// Inspect the actual htm template arguments without loading a CDN or a browser.
const html=(parts,...values)=>({
 component:values[0],values,
 prop:name=>values[parts.findIndex(part=>part.endsWith(" "+name+"="))]
});
const ui=runInNewContext([
 section("const TEMPLATE_LIB=","const TEMPLATE_USE_CASES="),
 section("const templateSectorSlug=","function templateThemeOptions("),
 section("function TplThumb(","const templateScreenUrl="),
 read("catalog/gallery.js").toString(),
 "({TEMPLATE_LIB,TPL_APPEARANCES,TPL_THEMES,TemplateTile,TemplateStage,TemplateCover,TplThumb,GalleryTile,templateStageLayout,templateStagePhotos,catalogTemplateAppearance})"
].join("\n"),{html,useRef:()=>({}),useState:v=>[v,()=>{}],useEffect:()=>{},clearTimeout,TplThemeThumbnail(){}});
function webp(path){
 const buf=read(path);
 assert.equal(buf.toString("ascii",0,4),"RIFF",path);
 assert.equal(buf.toString("ascii",8,12),"WEBP",path);
 assert.equal(buf.readUInt32LE(4)+8,buf.length,path);
}

test("Şablonlar: every real template has a working source and a full pair of cover captures in each static theme",()=>{
 const ids=new Set(ui.TEMPLATE_LIB.map(t=>t.id));
 assert.equal(ids.size,ui.TEMPLATE_LIB.length);
 assert.ok(ids.size>=41);
 const layouts=new Set();
 for(const t of ui.TEMPLATE_LIB){
  assert.ok(read("templates/"+t.id+".html").length,t.id);
  const layout=ui.templateStageLayout(t);
  layouts.add(layout);
  assert.ok(css.includes('[data-composition="'+layout+'"]'),layout);
  const stage=ui.TemplateStage({t});
  assert.equal(stage.prop("data-composition"),layout);
  assert.ok(stage.values.includes(ui.TplThumb),t.id);
  if(ui.templateStagePhotos[t.id])webp(stage.values.find(child=>child?.prop?.("src")).prop("src"));
  for(const [appearance] of ui.TPL_APPEARANCES){
   const thumb=ui.TplThumb({t:{...t,appearance}});
   const media=thumb.values.find(child=>child?.prop?.("src"));
   webp(media.prop("src"));
   webp(media.values.find(child=>child?.prop?.("src")).prop("src"));
  }
 }
 assert.ok(layouts.size>=5);
});

test("Şablonlar: original, dynamic and recommended themes reach the same details dialog without losing the template",()=>{
 for(const entry of ui.TEMPLATE_LIB){
  const recommended=ui.catalogTemplateAppearance(entry,"recommended");
  assert.ok(ui.TPL_THEMES.has(recommended));
  for(const appearance of ["",recommended,...ui.TPL_THEMES.keys()]){
   const t={...entry,appearance};
   let selected;
   const tile=ui.TemplateTile({t,onDemo:next=>selected=next});
   assert.equal(tile.component,ui.GalleryTile);
   assert.equal(tile.prop("art").component,ui.TemplateStage);
   assert.equal(tile.prop("art").prop("t"),t);
   assert.equal(tile.prop("preview").prop("t"),t);
   const view=ui.GalleryTile({title:tile.prop("title"),action:tile.prop("action")});
   assert.equal(view.prop("aria-label"),t.name+" · Ayrıntılar");
   view.prop("onClick")();
   assert.equal(selected.id,t.id);
   assert.equal(selected.appearance,appearance);
   assert.equal(selected.showDetails,true);
   assert.equal(t.showDetails,undefined);
  }
  assert.equal(ui.TemplateTile({t:entry,reason:"Öneri"}).prop("meta"),"Öneri");
  assert.ok(ui.TemplateCover({t:entry,eager:true}).values.includes(ui.TemplateStage));
 }
});
