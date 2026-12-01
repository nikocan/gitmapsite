#!/usr/bin/env node
// Logic gate and isolated UI fixture. Browser interaction uses the supported browser tool.
// node tools/acceptance/v6279.mjs --logic
// node tools/acceptance/v6279.mjs --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const root=fileURLToPath(new URL("../../",import.meta.url));
if(process.argv.includes("--logic")){
 const tests=fs.readdirSync(path.join(root,"tools/acceptance")).filter(x=>/^v627[6789].*\.test\.mjs$/.test(x)).map(x=>"tools/acceptance/"+x);
 const result=spawnSync(process.execPath,["--test",...tests],{cwd:root,stdio:"inherit"});process.exit(result.status??1);
}
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const target=arg("--prepare"),vendor=arg("--vendor");
if(!target||!vendor||!path.isAbsolute(target)||!path.isAbsolute(vendor))throw new Error("Use --logic or --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor");
if(path.resolve(target)===path.resolve(root))throw new Error("Use a separate disposable QA checkout");
const dist=path.join(target,"dist");fs.mkdirSync(dist,{recursive:true});
for(const name of ["brand","catalog","skills","templates","pwa","kilavuz","manifest.webmanifest"]){const from=path.join(root,name);if(fs.existsSync(from))fs.cpSync(from,path.join(dist,name),{recursive:true})}
fs.cpSync(vendor,path.join(dist,"vendor"),{recursive:true});
fs.copyFileSync(path.join(root,"tools/acceptance/v6279-fixture.js"),path.join(dist,"workspace-fixture.js"));
fs.writeFileSync(path.join(dist,"config.js"),"window.GMS_CONFIG={api:location.origin};\n");
let page=fs.readFileSync(path.join(root,"index.html"),"utf8");
for(const [remote,local] of [["https://unpkg.com/react@18.3.1/umd/react.production.min.js","react.production.min.js"],["https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js","react-dom.production.min.js"],["https://unpkg.com/htm@3.1.1/dist/htm.umd.js","htm.umd.js"]]){
 if(!fs.existsSync(path.join(dist,"vendor",local)))throw new Error("Missing pinned asset: "+local);page=page.replace(remote,"vendor/"+local);
}
page=page.replace('<script src="config.js"></script>','<script src="config.js"></script>\n<script src="workspace-fixture.js"></script>').replace('content="index,follow"','content="noindex,nofollow"');
const start=page.indexOf('<script>\nconst {useState'),end=page.lastIndexOf('</script>');
if(start<0||end<=start)throw new Error("Main application script not found");
fs.writeFileSync(path.join(dist,"app-main.js"),page.slice(start+8,end));
fs.writeFileSync(path.join(dist,"index.html"),page.slice(0,start)+'<script src="app-main.js"></script>'+page.slice(end+9));
fs.writeFileSync(path.join(dist,"responsive.html"),`<!doctype html><html lang="tr"><meta charset="utf-8"><title>Gitmapp responsive QA</title><style>body{margin:0;font:14px system-ui;background:#dde2e8}nav{height:48px;display:flex;gap:8px;align-items:center;justify-content:center}button{height:36px;padding:0 14px}iframe{display:block;border:0;margin:auto;background:white;max-width:100%;height:702px;width:1194px}</style><nav aria-label="Test ekranı"><button data-w="1194" data-h="702">Tablet 1194 × 702</button><button data-w="390" data-h="700">Telefon 390 × 700</button><button data-w="1366" data-h="850">Masaüstü 1366 × 850</button></nav><iframe title="Gitmapp test ekranı" src="index.html?show=forma#studio"></iframe><script>for(const b of document.querySelectorAll('button'))b.onclick=()=>{const f=document.querySelector('iframe');f.style.width=b.dataset.w+'px';f.style.height=b.dataset.h+'px'};</script></html>`);
fs.mkdirSync(path.join(target,".openai"),{recursive:true});
fs.writeFileSync(path.join(target,".openai/hosting.json"),JSON.stringify({static:{directory:"dist"}},null,2)+"\n");
process.stdout.write("Prepared isolated UI fixture: "+target+"\nUse the managed preview and supported browser tool; API responses are local test data.\n");
