#!/usr/bin/env node
// Reproducible, isolated clean-workspace QA. No live provider calls or credentials.
// node tools/acceptance/v6281.mjs --logic
// node tools/acceptance/v6281.mjs --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor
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
  // The appearance controller tests already belong to the v6279 group.
  // Collect each test file once, including the current v6281 regressions.
  const files=fs.readdirSync(path.join(root,"tools/acceptance"))
    .filter(name=>/^(?:v627[6789].*|v628[01]-.*)\.test\.mjs$/.test(name))
    .sort().map(name=>"tools/acceptance/"+name);
  if(!files.length)throw new Error("No workspace logic tests found");
  run(["--test",...files]);
  process.exit(0);
}

const value=name=>{const i=args.indexOf(name);return i<0?null:args[i+1]};
const target=value("--prepare"),vendor=value("--vendor");
if(!target||!vendor||!path.isAbsolute(target)||!path.isAbsolute(vendor)){
  throw new Error("Use --logic or --prepare /absolute/qa-checkout --vendor /absolute/pinned-vendor");
}
if(path.resolve(target)===path.resolve(root))throw new Error("Use a separate disposable QA checkout");
const manifest=path.join(target,".openai/hosting.json");
if(fs.existsSync(manifest)&&JSON.parse(fs.readFileSync(manifest,"utf8")).project_id){
  throw new Error("Use an isolated QA folder; a registered Site must keep its hosting identity");
}

run(["tools/acceptance/v6280.mjs",...args]);
const fixturePath=path.join(target,"dist/workspace-fixture.js");
let fixture=fs.readFileSync(fixturePath,"utf8");
const version='const version="6.28.0"';
const oldReply="Forma mağaza çalışması hazır. Sağdaki alanda inceleyebilirsin.";
if(!fixture.includes(version)||!fixture.includes(oldReply)||!fixture.includes('id:"qa-workspace"')){
  throw new Error("The upstream fixture changed; review its version, account and result-opening guidance");
}
fixture=fixture.replace(version,'const version="6.28.1"')
  .replaceAll("qa-workspace","qa-clean-workspace-6281")
  .replace(oldReply,"Forma mağaza çalışması hazır. Önizleme, Tasarım veya Kod ile çalışmayı açabilirsin.");
fs.writeFileSync(fixturePath,fixture);
process.stdout.write("v6.28.1 clean-workspace fixture prepared. Use the managed preview and supported browser tool.\n");
process.stdout.write("Provider responses, account state and credits are local examples; no paid generation or live publication occurs.\n");
