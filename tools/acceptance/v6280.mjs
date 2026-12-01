#!/usr/bin/env node
// Isolated connector/workspace preview. No real accounts, provider writes or paid calls.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const root=fileURLToPath(new URL("../../",import.meta.url));
if(process.argv.includes("--logic")){
  const files=fs.readdirSync(path.join(root,"tools/acceptance")).filter(x=>/^v6280-.*\.test\.mjs$/.test(x)).map(x=>"tools/acceptance/"+x);
  const result=spawnSync(process.execPath,["--test",...files],{cwd:root,stdio:"inherit"});process.exit(result.status??1);
}
const args=process.argv.slice(2);
const result=spawnSync(process.execPath,["tools/acceptance/v6279.mjs",...args],{cwd:root,stdio:"inherit"});
if(result.status)process.exit(result.status);
const target=args[args.indexOf("--prepare")+1];
fs.copyFileSync(path.join(root,"tools/acceptance/v6280-fixture.js"),path.join(target,"dist/workspace-fixture.js"));
fs.writeFileSync(path.join(target,"dist/canva-sample.html"),'<!doctype html><html lang="tr"><meta charset="utf-8"><title>Canva dönüş örneği</title><body><h1>Örnek tasarım</h1><p>Bu test gerçek Canva hesabı kullanmaz.</p><button onclick="opener?.postMessage({gm:\'canva-return\'},location.origin);window.close()">Gitmapp’e dön</button></body></html>');
process.stdout.write("v6.28.0 connector scenarios installed. Use ?connectorError=1 for unavailable service.\n");
