import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { topEntry, version } from "./rules-check.mjs";

const mainRef = "refs/heads/main";
const developRef = "refs/heads/develop";

function runGit(args, env) {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, env });
  if (result.error) throw result.error;
  return result;
}

function git(args, env) {
  const result = runGit(args, env);
  if (result.status === 0) return result.stdout.trim();
  throw new Error(`git ${args[0]} başarısız. ${result.stderr.trim()}`);
}

function log(message, paths = []) {
  const lines = paths.map((path) => "- " + JSON.stringify(path).replaceAll("`", "\\u0060"));
  console.log([message, ...lines].join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const details = lines.length ? ["", "```text", ...lines, "```"] : [];
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [message, ...details, "", ""].join("\n"));
  }
}

class ReleaseBlocked extends Error {
  constructor(message, paths = []) {
    super(message);
    this.paths = paths;
  }
}

function stop(message, paths) {
  throw new ReleaseBlocked(message, paths);
}

function commit(ref) {
  return git(["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`]);
}

function ancestor(base, tip) {
  const result = runGit(["merge-base", "--is-ancestor", base, tip]);
  if (result.status === 0 || result.status === 1) return result.status === 0;
  throw new Error(`Commit geçmişi karşılaştırılamadı. ${result.stderr.trim()}`);
}

function tree(left, right, label) {
  const result = runGit(["merge-tree", "--write-tree", "--name-only", "--messages", "-z", left, right]);
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`${label} denenemedi. ${result.stderr.trim()}`);
  }

  const [oid, ...records] = result.stdout.split("\0");
  if (result.status === 0) return oid;

  const paths = new Set();
  let index = 0;
  while (records[index]) paths.add(records[index++]);
  index++;
  while (records[index]) {
    const count = Number(records[index++]);
    const affected = records.slice(index, index + count);
    index += count;
    if (records[index++].startsWith("CONFLICT")) {
      for (const path of affected) paths.add(path);
    }
    index++; // İnsan tarafından okunabilir Git mesajı.
  }
  stop(`${label} çakışıyor. Bu dosyaları güncel dallarla birlikte çöz ve kontrolü yeniden çalıştır.`, [...paths].sort());
}

function indexInfo(ref) {
  const oid = git(["rev-parse", "--verify", `${ref}:index.html`]);
  const html = git(["cat-file", "blob", oid]);
  const number = version(html);
  if (!number) stop("index.html içinde geçerli Gitmapp VERSION değeri okunamadı.", ["index.html"]);
  return { oid, number, changelog: topEntry(html)?.v };
}

function compareVersion(left, right) {
  const rightParts = right.split(".").map(BigInt);
  return left.split(".").map(BigInt).reduce((order, part, index) => {
    if (order) return order;
    return part < rightParts[index] ? -1 : part > rightParts[index] ? 1 : 0;
  }, 0);
}

function checkVersion(left, right, mergedTree, label) {
  const base = indexInfo(git(["merge-base", left, right]));
  const a = indexInfo(left), b = indexInfo(right);
  const merged = indexInfo(mergedTree);
  if (a.oid !== b.oid && a.number === b.number && a.number !== base.number) {
    stop(`${label} için iki dal da v${a.number} sürümünü kullanıyor. VERSION ve CHANGELOG'u birlikte güncelle.`, ["index.html"]);
  }
  if (compareVersion(merged.number, a.number) < 0 || compareVersion(merged.number, b.number) < 0 ||
      (merged.number !== base.number && merged.changelog !== merged.number)) {
    stop(`${label} için birleşen VERSION (${merged.number}) ve CHANGELOG (${merged.changelog ?? "eksik"}) değerlerini düzelt.`, ["index.html"]);
  }
}

function mergeCommit(mergedTree, parents, message) {
  const identity = { ...process.env };
  for (const role of ["AUTHOR", "COMMITTER"]) {
    identity[`GIT_${role}_NAME`] = "gitmapp-yayin";
    identity[`GIT_${role}_EMAIL`] = "actions@users.noreply.github.com";
  }
  return git(["commit-tree", mergedTree, ...parents.flatMap((parent) => ["-p", parent]), "-m", message], identity);
}

function remoteHeads() {
  const lines = git(["ls-remote", "--refs", "origin", mainRef, developRef]).split("\n").filter(Boolean);
  return Object.fromEntries(lines.map((line) => line.split("\t").reverse()));
}

function verifyRemote(main, develop) {
  const refs = remoteHeads();
  if (refs[mainRef] !== main || refs[developRef] !== develop) {
    stop("Kontrol sırasında main veya develop ilerledi. Son commit'lerle işlemi yeniden çalıştır.");
  }
}

function checkPr(main, head, candidate, develop) {
  const parents = git(["show", "-s", "--format=%P", candidate]);
  if (parents !== `${main} ${head}`) {
    stop("PR'ın GitHub birleştirme adayı güncel main ve PR commit'iyle eşleşmiyor. PR kontrolünü yenile.");
  }
  const candidateTree = git(["rev-parse", `${candidate}^{tree}`]);
  checkVersion(main, head, candidateTree, "PR → main");

  if (!ancestor(candidate, develop) && !ancestor(develop, candidate)) {
    const label = "Yayın (merge) → develop";
    checkVersion(develop, candidate, tree(develop, candidate, label), label);
  }

  // Squash aynı yayın ağacını kullanır, fakat PR'ın geçmişini main'e taşımaz.
  const squash = mergeCommit(candidateTree, [main], "Geçici squash yayın adayı");
  if (!ancestor(develop, squash)) {
    const label = "Yayın (squash) → develop";
    checkVersion(develop, squash, tree(develop, squash, label), label);
  }

  verifyRemote(main, develop);
  log(`PR ${head.slice(0, 12)} · main ${main.slice(0, 12)} · develop ${develop.slice(0, 12)} uyumlu (merge ve squash).`);
}

function assertRelease(main, tested) {
  if (main === tested) stop("Yayınlanacak yeni commit yok. main ve develop aynı.");
  if (!ancestor(main, tested)) {
    const label = "main → develop";
    checkVersion(tested, main, tree(tested, main, label), label);
    stop("develop güncel main'i içermiyor. Eşitlemeyi çalıştır ve yeni develop commit'ini yeniden test et.");
  }
  verifyRemote(main, tested);
}

function publish(main, tested, tag) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) stop("Yayın etiketi vX.Y.Z biçiminde olmalı.");
  assertRelease(main, tested);
  git(["-c", "user.name=gitmapp-yayin", "-c", "user.email=actions@users.noreply.github.com",
    "tag", "-a", tag, tested, "-m", `Gitmapp ${tag}`]);
  git(["push", "--atomic", "origin", `${tested}:${mainRef}`, `refs/tags/${tag}:refs/tags/${tag}`]);
}

function sync() {
  git(["fetch", "--prune", "--no-tags", "origin", "+refs/heads/*:refs/remotes/origin/*"]);
  const main = commit("refs/remotes/origin/main");
  const developResult = runGit(["show-ref", "--verify", "--quiet", "refs/remotes/origin/develop"]);
  if (![0, 1].includes(developResult.status)) throw new Error(developResult.stderr.trim());
  const develop = developResult.status === 0 ? commit("refs/remotes/origin/develop") : undefined;

  if (develop && ancestor(main, develop)) {
    verifyRemote(main, develop);
    log("develop zaten main'i içeriyor.");
    return;
  }

  let target = main;
  if (develop && !ancestor(develop, main)) {
    const label = "main → develop";
    const mergedTree = tree(develop, main, label);
    checkVersion(develop, main, mergedTree, label);
    target = mergeCommit(mergedTree, [develop, main], "main → develop senkron");
  }

  verifyRemote(main, develop);
  git(["push", "origin", `${target}:${developRef}`]);
  log(`develop eşitlendi (${target.slice(0, 12)}).`);
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === "pr" && args.length === 4) checkPr(...args.map(commit));
  else if (command === "release" && args.length === 2) assertRelease(...args.map(commit));
  else if (command === "publish" && args.length === 3) publish(commit(args[0]), commit(args[1]), args[2]);
  else if (command === "sync" && args.length === 0) sync();
  else throw new Error("Kullanım: release-check.mjs pr MAIN PR_HEAD ADAY DEVELOP | release MAIN TESTED | publish MAIN TESTED TAG | sync");
} catch (error) {
  if (error instanceof ReleaseBlocked) {
    log(error.message, error.paths);
  } else {
    log("Yayın güvenliği işlemi durdu. Git çıktısını incele ve güncel commit'lerle yeniden çalıştır.");
    console.error(error.message.split("\n").map((line) => "  " + line).join("\n"));
  }
  process.exitCode = 1;
}
