import test from "node:test";
import assert from "node:assert/strict";
import { parseGh, isPublicImportHost, registerGithubImport } from "./github-import.mjs";

test("github-import.mjs: parseGh formats and isPublicImportHost SSRF guards", () => {
  assert.deepEqual(parseGh("https://github.com/nikocan/gitmapsite.git"), { owner: "nikocan", repo: "gitmapsite", ref: null, path: "" });
  assert.deepEqual(parseGh("https://github.com/a/b/tree/main/src/ui"), { owner: "a", repo: "b", ref: "main", path: "src/ui" });
  assert.deepEqual(parseGh("https://raw.githubusercontent.com/a/b/dev/index.html"), { owner: "a", repo: "b", ref: "dev", path: "index.html" });
  assert.deepEqual(parseGh("https://nikocan.github.io/demo/"), { owner: "nikocan", repo: "demo", ref: null, path: "" });
  assert.deepEqual(parseGh("owner/repo@v2"), { owner: "owner", repo: "repo", ref: "v2", path: "" });
  assert.equal(parseGh("123/456"), null);

  assert.equal(isPublicImportHost("github.com"), true);
  assert.equal(isPublicImportHost("localhost"), false);
  assert.equal(isPublicImportHost("127.0.0.1"), false);
  assert.equal(isPublicImportHost("169.254.169.254"), false);
  assert.equal(isPublicImportHost("10.0.0.5"), false);
  assert.equal(isPublicImportHost("172.16.0.1"), false);
  assert.equal(isPublicImportHost("service.internal"), false);
  assert.equal(isPublicImportHost("localhost", true), true);
  assert.equal(typeof registerGithubImport, "function");
});
