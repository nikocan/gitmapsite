#!/usr/bin/env node
// Current workspace gate and isolated preview; no real accounts or provider requests.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const root=fileURLToPath(new URL("../../",import.meta.url));
const args=process.argv.slice(2);
function run(commandArgs){
  const result=spawnSync(process.execPath,commandArgs,{cwd:root,stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
}
if(args.includes("--logic")){
  const files=fs.readdirSync(path.join(root,"tools/acceptance"))
    .filter(name=>/^(?:v627[6789].*|v628[012]-.*)\.test\.mjs$/.test(name))
    .sort().map(name=>"tools/acceptance/"+name);
  if(!files.length)throw new Error("No workspace logic tests found");
  run(["--test",...files]);
  process.exit(0);
}

// The upstream preparer enforces an isolated absolute target and pinned vendor assets.
run(["tools/acceptance/v6281.mjs",...args]);
const target=args[args.indexOf("--prepare")+1];
const fixturePath=path.join(target,"dist/workspace-fixture.js");
let fixture=fs.readFileSync(fixturePath,"utf8");
if(!fixture.includes('const version="6.28.1"')||!fixture.includes('id:"qa-clean-workspace-6281"')){
  throw new Error("The upstream fixture changed; review its account and version before preparing QA");
}
fixture=fixture.replace('const version="6.28.1"','const version="6.28.2"')
  .replaceAll("qa-clean-workspace-6281","qa-verified-workspace-6282");
fs.writeFileSync(fixturePath,fixture);
process.stdout.write("v6.28.2 workspace fixture prepared. Use the supported preview/browser tools.\n");
process.stdout.write("Account, credit and provider responses are isolated test data.\n");
