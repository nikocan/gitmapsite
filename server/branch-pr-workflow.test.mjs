import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDotSovereignPrompt, parseSovereignReply } from "./dot-brain.mjs";

const serverFile = fileURLToPath(new URL("server.mjs", import.meta.url));

test("Local branch lifecycle: create branch, commit, idempotent PR open/update, Dot insights, and manual PR merge", async t => {
  const dir = mkdtempSync(path.join(tmpdir(), "gitmapp-branch-pr-"));
  const child = spawn(process.execPath, [serverFile], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      DB_PATH: path.join(dir, "db"),
      SECRET: randomBytes(32).toString("hex"),
      SIGNUP_CREDITS: "50",
      AI_BASE: "",
      AI_KEY: ""
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stderr = "";
  child.stderr.on("data", b => { stderr += b; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
    rmSync(dir, { recursive: true, force: true });
  });

  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => String(b)),
    once(child, "exit").then(() => { throw new Error("Server exited early: " + stderr); })
  ]);
  const match = ready.match(/API :(\d+)/);
  assert.ok(match, "Expected server port in stdout: " + ready);
  const base = "http://127.0.0.1:" + match[1];

  const req = async (method, urlPath, body = null, token = "") => {
    const res = await fetch(base + urlPath, {
      method,
      headers: {
        ...(body !== null ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {})
      },
      ...(body !== null ? { body: JSON.stringify(body) } : {})
    });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : {} };
  };

  // 1. Register user & create initial project on main
  const reg = await req("POST", "/api/auth/register", {
    email: "dal-test@example.test",
    password: "Password123!",
    name: "Dal Test"
  });
  assert.equal(reg.status, 200);
  const token = reg.data.token;
  assert.ok(token);

  const initialHtml = "<!doctype html><html><body><h1>Ana Sürüm</h1></body></html>";
  const createdApp = await req("POST", "/api/apps", {
    title: "Sipariş Takibi",
    html: initialHtml,
    category: "diger"
  }, token);
  assert.equal(createdApp.status, 200);
  const appId = createdApp.data.app.id;

  // 2. Read main branch and open working branch
  const mainBranch = await req("GET", `/api/apps/${appId}/git/branch?source=gitmapp&name=main`, null, token);
  assert.equal(mainBranch.status, 200);
  assert.ok(mainBranch.data.head);

  const branchName = "oti/siparis-v2";
  const newBr = await req("POST", `/api/apps/${appId}/git/branches?source=gitmapp`, {
    name: branchName,
    base: "main",
    head: mainBranch.data.head
  }, token);
  assert.equal(newBr.status, 200);
  assert.equal(newBr.data.head, mainBranch.data.head);

  // 3. Open local PR before/after commits (idempotent create + update)
  const pr1 = await req("POST", `/api/apps/${appId}/git/pulls?source=gitmapp`, {
    head: branchName,
    base: "main",
    title: "Sipariş akışı v2",
    body: "## Amaç\nİlk dal taslağı"
  }, token);
  assert.equal(pr1.status, 200);
  assert.equal(pr1.data.number, 1);
  assert.equal(pr1.data.state, "open");
  assert.equal(pr1.data.updated, false);

  const updatedHtml = "<!doctype html><html><body><h1>Sipariş Takibi V2</h1><p>Yeni kart</p></body></html>";
  const commit = await req("POST", `/api/apps/${appId}/git/commits?source=gitmapp`, {
    name: branchName,
    head: newBr.data.head,
    message: "Sipariş kartı eklendi",
    html: updatedHtml
  }, token);
  assert.equal(commit.status, 200);
  assert.notEqual(commit.data.head, newBr.data.head);

  const prUpdate = await req("POST", `/api/apps/${appId}/git/pulls?source=gitmapp`, {
    head: branchName,
    base: "main",
    title: "Sipariş akışı v2 (güncel)",
    body: "## Amaç\nCommit sonrası güncellendi"
  }, token);
  assert.equal(prUpdate.status, 200);
  assert.equal(prUpdate.data.number, 1, "Repeat PR save must update existing open PR #1");
  assert.equal(prUpdate.data.updated, true);
  assert.equal(prUpdate.data.headSha, commit.data.head);

  // 4. Verify compare, pulls list, and Dot branch overview
  const compare = await req("GET", `/api/apps/${appId}/git/compare?source=gitmapp&from=${branchName}&into=main`, null, token);
  assert.equal(compare.status, 200);
  assert.equal(compare.data.ahead, 1);
  assert.equal(compare.data.pr?.number, 1);
  assert.equal(compare.data.pr?.state, "open");

  const pulls = await req("GET", `/api/apps/${appId}/git/pulls?source=gitmapp`, null, token);
  assert.equal(pulls.status, 200);
  assert.equal(pulls.data.pulls.length, 1);
  assert.equal(pulls.data.pulls[0].title, "Sipariş akışı v2 (güncel)");

  const dotOverview = await req("GET", `/api/dot/apps/${appId}/branches`, null, token);
  assert.equal(dotOverview.status, 200);
  assert.equal(dotOverview.data.source, "gitmapp");
  assert.equal(dotOverview.data.pulls?.length, 1);
  const featEntry = dotOverview.data.branches.find(b => b.name === branchName);
  assert.equal(featEntry?.pr?.number, 1);
  assert.ok(dotOverview.data.recommendations.some(r => r.kind === "confirm_merge" && Array.isArray(r.branches) && r.branches.includes(branchName)));

  // 5. Verify main remains untouched until human explicitly merges PR
  const beforeMergeApp = await req("GET", `/api/apps/${appId}`, null, token);
  assert.equal(beforeMergeApp.data.app.html, initialHtml);

  const merged = await req("POST", `/api/apps/${appId}/git/pulls/1/merge?source=gitmapp`, {}, token);
  assert.equal(merged.status, 200);
  assert.equal(merged.data.merged, true);
  assert.equal(merged.data.pull?.state, "merged");

  const afterMergeApp = await req("GET", `/api/apps/${appId}`, null, token);
  assert.equal(afterMergeApp.data.app.html, updatedHtml);

  // Double-merge of an already closed PR is rejected
  const reMerge = await req("POST", `/api/apps/${appId}/git/pulls/1/merge?source=gitmapp`, {}, token);
  assert.equal(reMerge.status, 409);
});

test("dot-brain supports create_branch/switch_branch/open_pr and prohibits leaking raw model names", () => {
  const prompt = buildDotSovereignPrompt({
    canWork: true,
    allowWorkspace: true,
    policy: "ask"
  });
  assert.match(prompt, /dal|PR|çekme isteği/i);
  assert.match(prompt, /model ad(ını|larını)/i);

  const parsed = parseSovereignReply(JSON.stringify({
    reply: "Yeni dal açıp çalışmaya geçiyorum.",
    branchAction: {
      action: "create_branch",
      appId: "app-123",
      branch: "oti/yeni-akis",
      base: "main"
    },
    uiActions: [
      { type: "create_branch", appId: "app-123", branch: "oti/yeni-akis", base: "main", label: "Yeni dal aç" },
      { type: "open_pr", appId: "app-123", branch: "oti/yeni-akis", base: "main", title: "Yeni akış", label: "PR aç" }
    ]
  }), { canWork: true, allowWorkspace: true });

  assert.equal(parsed.branchAction?.action, "create_branch");
  assert.equal(parsed.branchAction?.branch, "oti/yeni-akis");
  assert.equal(parsed.uiActions.length, 2);
  assert.equal(parsed.uiActions[0].type, "create_branch");
  assert.equal(parsed.uiActions[1].type, "open_pr");
});
