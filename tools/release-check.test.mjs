import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./release-check.mjs", import.meta.url));
const main = "refs/heads/main";
const develop = "refs/heads/develop";

function command(cwd, exe, ...args) {
  return spawnSync(exe, args, { cwd, encoding: "utf8" });
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gitmapp-release-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const remote = join(root, "origin.git");
  const work = join(root, "work");
  const summary = join(root, "summary.md");
  const run = (cwd, ...args) => {
    const result = command(cwd, "git", ...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  run(root, "init", "-q", "--bare", remote);
  run(root, "init", "-q", "-b", "main", work);
  const git = (...args) => run(work, ...args);
  const bare = (...args) => run(remote, ...args);
  git("config", "user.name", "Gitmapp Test");
  git("config", "user.email", "gitmapp@example.test");
  git("remote", "add", "origin", remote);
  const save = (file, text) => writeFileSync(join(work, file), text);
  const snapshot = (change, files) => {
    for (const [file, body] of Object.entries(files)) save(file, body);
    git("add", "--all");
    git("commit", "-qm", change);
    return git("rev-parse", "HEAD");
  };
  const index = (version = "6.33.0", sidebar = "sidebar", footer = "footer") =>
    `const VERSION="${version}"\nconst CHANGELOG=[{v:"${version}",date:"2026-12-02",items:["Sürüm için açıklayıcı test notu"]}]\n\n<header>gitmapp</header>\n\n<aside>${sidebar}</aside>\n\n<main>app</main>\n\n<footer>${footer}</footer>\n`;
  const base = snapshot("İlk commit", { "index.html": index(), "ortak dosya.txt": "base\n" });
  git("branch", "develop");
  git("push", "-q", "origin", "main", "develop");

  const check = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd: work, encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
  });
  const push = (sha, ref) => git("push", "-q", "origin", `${sha}:${ref}`);
  const candidate = (head) => {
    git("checkout", "-q", "--detach", bare("rev-parse", main));
    git("merge", "-q", "--no-ff", "--no-edit", head);
    return git("rev-parse", "HEAD");
  };
  const remoteSha = (ref) => bare("rev-parse", ref);
  const contains = (ref, sha) => bare("merge-base", "--is-ancestor", sha, ref);
  const hook = (which, name, content) => {
    const path = join(which === "remote" ? remote : join(work, ".git"), "hooks", name);
    writeFileSync(path, "#!/bin/sh\n" + content + "\n");
    chmodSync(path, 0o755);
    return () => rmSync(path);
  };
  return {
    git, bare, base, index, snapshot, check, push, candidate, remoteSha, contains, hook,
    readSummary: () => readFileSync(summary, "utf8"),
  };
}

test("temiz PR kontrolü GitHub merge ve squash adaylarını sınar, uzak dallara yazmaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "ozellik.txt": "pr\n" });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "develop");
  const dev = f.snapshot("Eşzamanlı iş", { "gelistirme.txt": "develop\n" });
  f.push(dev, develop);

  const result = f.check("pr", f.base, pr, candidate, dev);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(f.readSummary(), /uyumlu \(merge ve squash\)/);
  assert.equal(f.remoteSha(main), f.base);
  assert.equal(f.remoteSha(develop), dev);
});

test("main'e alınması planlanan PR, eşzamanlı develop değişikliğiyle çakışan dosyayı gösterir", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "ortak dosya.txt": "new from main\n" });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "develop");
  const dev = f.snapshot("Eşzamanlı iş", { "ortak dosya.txt": "different in develop\n" });
  f.push(dev, develop);

  const result = f.check("pr", f.base, pr, candidate, dev);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Yayın \(merge\) → develop çakışıyor/);
  assert.match(f.readSummary(), /"ortak dosya.txt"/);
  assert.equal(f.remoteSha(main), f.base);
  assert.equal(f.remoteSha(develop), dev);
});

test("PR geçmişi develop'da olsa bile squash yöntemiyle oluşacak çakışma bulunur", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "ortak dosya.txt": "ilk özellik\n" });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "develop");
  f.git("merge", "-q", "--ff-only", pr);
  const dev = f.snapshot("PR üstüne geliştirme", { "ortak dosya.txt": "geliştirilmiş özellik\n" });
  f.push(dev, develop);

  const result = f.check("pr", f.base, pr, candidate, dev);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Yayın \(squash\) → develop çakışıyor/);
});

test("Git metni temiz birleştirse bile ayrı işler aynı VERSION değerini alamaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "index.html": f.index("6.33.1", "PR sidebar") });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "develop");
  const dev = f.snapshot("Develop", { "index.html": f.index("6.33.1", "sidebar", "Develop footer") });
  f.push(dev, develop);
  f.git("merge-tree", "--write-tree", dev, candidate);

  const result = f.check("pr", f.base, pr, candidate, dev);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /iki dal da v6\.33\.1 sürümünü kullanıyor/);
  assert.match(f.readSummary(), /"index.html"/);
});

test("birleşen ağacın CHANGELOG başlığı güncel VERSION ile uyuşmalıdır", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "index.html": f.index().replace('VERSION="6.33.0"', 'VERSION="6.33.1"') });
  const candidate = f.candidate(pr);

  const result = f.check("pr", f.base, pr, candidate, f.base);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /VERSION \(6\.33\.1\) ve CHANGELOG \(6\.33\.0\)/);
});

test("main ilerlediğinde eski birleştirme adayı reddedilir", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "pr.txt": "pr" });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "main");
  const newer = f.snapshot("Yeni main", { "main.txt": "new" });
  f.push(newer, main);

  const result = f.check("pr", newer, pr, candidate, f.base);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /birleştirme adayı güncel main .*eşleşmiyor/);
});

test("PR kontrolü başladığından beri develop ilerlediyse eski sonuç yeşil kalmaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-qb", "feature");
  const pr = f.snapshot("PR", { "pr.txt": "pr" });
  const candidate = f.candidate(pr);
  f.git("checkout", "-q", "develop");
  const newer = f.snapshot("Yeni develop", { "new.txt": "new" });
  f.push(newer, develop);

  const result = f.check("pr", f.base, pr, candidate, f.base);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Kontrol sırasında main veya develop ilerledi/);
});

test("testler sürerken gelen develop commit'i test edilmeden yayımlanamaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-q", "develop");
  const tested = f.snapshot("Test edilecek", { "tested.txt": "tested\n" });
  f.push(tested, develop);
  assert.equal(f.check("release", f.base, tested).status, 0);
  const newer = f.snapshot("Test sırasında push", { "new.txt": "new\n" });
  f.push(newer, develop);

  const result = f.check("publish", f.base, tested, "v6.33.1");
  assert.equal(result.status, 1);
  assert.equal(f.remoteSha(main), f.base);
  assert.equal(f.remoteSha(develop), newer);
  assert.equal(f.bare("tag", "--list"), "");
});

test("testten sonra main'e gelen sıcak düzeltme korunur", (t) => {
  const f = fixture(t);
  f.git("checkout", "-q", "develop");
  const tested = f.snapshot("Yayın adayı", { "tested.txt": "tested\n" });
  f.push(tested, develop);
  assert.equal(f.check("release", f.base, tested).status, 0);
  f.git("checkout", "-q", "main");
  const hotfix = f.snapshot("Acil düzeltme", { "hotfix.txt": "hotfix\n" });
  f.push(hotfix, main);

  assert.equal(f.check("publish", f.base, tested, "v6.33.1").status, 1);
  assert.equal(f.remoteSha(main), hotfix);
  assert.equal(f.bare("tag", "--list"), "");
});

test("başarılı yayın main ve açıklamalı etiketi test edilen commit'e yönlendirir", (t) => {
  const f = fixture(t);
  f.git("checkout", "-q", "develop");
  const tested = f.snapshot("Test edilecek", { "tested.txt": "tested\n" });
  f.push(tested, develop);

  const result = f.check("publish", f.base, tested, "v6.33.1");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(f.remoteSha(main), tested);
  assert.equal(f.remoteSha("refs/tags/v6.33.1^{commit}"), tested);
  assert.equal(f.bare("cat-file", "-t", "refs/tags/v6.33.1"), "tag");
});

test("yarışta etiket rezerve edilirse atomik push main'i ileri taşımaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-q", "develop");
  const tested = f.snapshot("Test edilecek", { "tested.txt": "tested\n" });
  f.push(tested, develop);
  f.bare("update-ref", "refs/tags/v6.33.1", f.base);

  const result = f.check("publish", f.base, tested, "v6.33.1");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /atomic|already exists/);
  assert.equal(f.remoteSha(main), f.base);
  assert.equal(f.remoteSha(develop), tested);
  assert.equal(f.remoteSha("refs/tags/v6.33.1"), f.base);
});

test("eşitleme çakışması dosyaları gösterir ve çözümden sonra güvenle tekrar edilir", (t) => {
  const f = fixture(t);
  const hotfix = f.snapshot("Acil düzeltme", { "ortak dosya.txt": "hotfix\n" });
  f.push(hotfix, main);
  f.git("checkout", "-q", "develop");
  const dev = f.snapshot("Geliştirme", { "ortak dosya.txt": "dev\n" });
  f.push(dev, develop);

  const result = f.check("sync");
  assert.equal(result.status, 1);
  assert.match(f.readSummary(), /"ortak dosya.txt"/);
  assert.equal(f.remoteSha(develop), dev);
  assert.equal(f.remoteSha(main), hotfix);

  const conflict = command(f.git("rev-parse", "--show-toplevel"), "git", "merge", "origin/main");
  assert.equal(conflict.status, 1);
  const resolved = f.snapshot("Çakışmayı çöz", { "ortak dosya.txt": "dev\nhotfix\n" });
  f.push(resolved, develop);
  assert.equal(f.check("sync").status, 0);
  assert.equal(f.remoteSha(develop), resolved);
  f.contains(develop, dev);
  f.contains(develop, hotfix);
});

test("eşitleme push'u sırasında gelen geliştirme korunur ve yeniden denemede iki dal birleştirilir", (t) => {
  const f = fixture(t);
  const hotfix = f.snapshot("Acil düzeltme", { "hotfix.txt": "hotfix\n" });
  f.push(hotfix, main);
  f.git("checkout", "-q", "develop");
  const dev = f.snapshot("Geliştirme", { "dev.txt": "dev\n" });
  f.push(dev, develop);
  const concurrent = f.snapshot("Eşzamanlı geliştirme", { "extra.txt": "extra\n" });
  f.push(concurrent, "refs/heads/queued");
  const remove = f.hook("local", "pre-push", 'git --git-dir="$2" update-ref refs/heads/develop refs/heads/queued');

  const result = f.check("sync");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /failed to push/);
  assert.equal(f.remoteSha(develop), concurrent);
  assert.equal(f.remoteSha(main), hotfix);
  remove();

  const retry = f.check("sync");
  assert.equal(retry.status, 0, retry.stdout + retry.stderr);
  f.contains(develop, concurrent);
  f.contains(develop, hotfix);
  assert.equal(f.bare("show", `${develop}:extra.txt`), "extra");
  assert.equal(f.bare("show", `${develop}:hotfix.txt`), "hotfix");
});

test("uzak depo okunamadığında develop eski izleme referansından güncellenmez", (t) => {
  const f = fixture(t);
  f.git("remote", "set-url", "origin", join(f.git("rev-parse", "--show-toplevel"), "yok"));
  const result = f.check("sync");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /git fetch başarısız/);
  assert.equal(f.remoteSha(develop), f.base);
});

test("develop gerçekten yoksa eşitleme main'den oluşturur", (t) => {
  const f = fixture(t);
  f.bare("update-ref", "-d", develop);
  const result = f.check("sync");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(f.remoteSha(develop), f.base);
});

test("gönderim anında main ilerlerse atomik yayın etiketi de yazılmaz", (t) => {
  const f = fixture(t);
  f.git("checkout", "-q", "develop");
  const tested = f.snapshot("Test edilecek", { "tested.txt": "tested\n" });
  f.push(tested, develop);
  f.git("checkout", "-q", "main");
  const hotfix = f.snapshot("Bekleyen sıcak düzeltme", { "hotfix.txt": "hotfix\n" });
  f.push(hotfix, "refs/heads/queued");
  f.hook("local", "pre-push", 'git --git-dir="$2" update-ref refs/heads/main refs/heads/queued');

  const result = f.check("publish", f.base, tested, "v6.33.1");
  assert.equal(result.status, 1);
  assert.equal(f.remoteSha(main), hotfix);
  assert.equal(f.remoteSha(develop), tested);
  assert.equal(f.bare("tag", "--list"), "");
});

test("yeniden adlandırma ve silme çatışması Git'in bildirdiği dosya yollarını gösterir", (t) => {
  const f = fixture(t);
  f.git("mv", "ortak dosya.txt", "yeni dosya.txt");
  const hotfix = f.snapshot("Dosyayı taşı", {});
  f.push(hotfix, main);
  f.git("checkout", "-q", "develop");
  f.git("rm", "-q", "ortak dosya.txt");
  const dev = f.snapshot("Dosyayı sil", {});
  f.push(dev, develop);

  assert.equal(f.check("sync").status, 1);
  assert.match(f.readSummary(), /"yeni dosya.txt"/);
  assert.equal(f.remoteSha(main), hotfix);
  assert.equal(f.remoteSha(develop), dev);
});
