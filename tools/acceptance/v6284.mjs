#!/usr/bin/env node
// Real workspace UI with controllable local design replies; no live provider calls.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const root=fileURLToPath(new URL("../../",import.meta.url)),args=process.argv.slice(2);
function run(commandArgs){
  const result=spawnSync(process.execPath,commandArgs,{cwd:root,stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
}
if(args.includes("--logic")){
  const files=fs.readdirSync(path.join(root,"tools/acceptance"))
    .filter(name=>/^(?:v627[6789].*|v628[01234]-.*)\.test\.mjs$/.test(name))
    .sort().map(name=>"tools/acceptance/"+name);
  if(!files.length)throw new Error("No workspace logic tests found");
  run(["--test",...files]);process.exit(0);
}
run(["tools/acceptance/v6283.mjs",...args]);
const target=args[args.indexOf("--prepare")+1],dist=path.join(target,"dist"),fixturePath=path.join(dist,"workspace-fixture.js");
let fixture=fs.readFileSync(fixturePath,"utf8");
if(!fixture.includes('const version="6.28.3"')||!fixture.includes('id:"qa-navigation-workspace-6283"'))throw new Error("Review the upstream fixture before preparing cursor QA");
fixture=fixture.replace('const version="6.28.3"','const version="6.28.4"').replaceAll("qa-navigation-workspace-6283","qa-cursor-workspace-6284");
fs.writeFileSync(fixturePath,fixture);
fs.copyFileSync(path.join(root,"tools/acceptance/v6284-fixture.js"),path.join(dist,"design-cursor-fixture.js"));
const pagePath=path.join(dist,"index.html"),page=fs.readFileSync(pagePath,"utf8"),marker='<script src="workspace-fixture.js"></script>';
if(!page.includes(marker))throw new Error("The workspace fixture loader changed");
fs.writeFileSync(pagePath,page.replace(marker,marker+'\n<script src="design-cursor-fixture.js"></script>'));
process.stdout.write("v6.28.4 cursor preview prepared. Use the QA controls to hold/complete/fail the local design reply. No real provider, publication or microphone call occurs.\n");
