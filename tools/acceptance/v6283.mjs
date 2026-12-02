#!/usr/bin/env node
// Current source with isolated accounts for the desktop navigation layout check.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const root=fileURLToPath(new URL("../../",import.meta.url));
const args=process.argv.slice(2);
const result=spawnSync(process.execPath,["tools/acceptance/v6282.mjs",...args],{cwd:root,stdio:"inherit"});
if(result.error)throw result.error;
if(result.status!==0)process.exit(result.status??1);
if(args.includes("--logic"))process.exit(0);
const target=args[args.indexOf("--prepare")+1];
const fixturePath=path.join(target,"dist/workspace-fixture.js");
let fixture=fs.readFileSync(fixturePath,"utf8");
if(!fixture.includes('const version="6.28.2"')||!fixture.includes('id:"qa-verified-workspace-6282"')){
  throw new Error("Review the upstream fixture before preparing navigation QA");
}
fixture=fixture.replace('const version="6.28.2"','const version="6.28.3"')
  .replaceAll("qa-verified-workspace-6282","qa-navigation-workspace-6283");
fs.writeFileSync(fixturePath,fixture);
process.stdout.write("v6.28.3 navigation preview prepared. Verify expanded and compact navigation on desktop/tablet and the phone sheet with the supported browser.\n");
