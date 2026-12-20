import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dotJs = fs.readFileSync(path.join(root, "spectrum/dot.js"), "utf8");

test("Oti dev/design direct routes skip questions and image attachments and log messages", () => {
  assert.match(
    dotJs,
    /if\s*\(composerRoute === "dev" && !fromSpeech && !isBuildQuestion && !pendingDotImgs\.length && text\.length >= 4\)/
  );
  assert.match(
    dotJs,
    /if\s*\(composerRoute === "design" && !fromSpeech && !isBuildQuestion && !pendingDotImgs\.length && text\.length >= 4\)/
  );
  assert.match(dotJs, /const recordDirectRoute = \(noteText\) => \{/);
  assert.ok(
    (dotJs.match(/recordDirectRoute\(/g) || []).length >= 5,
    "Every direct dev/design dispatch should record the user and assistant turn in Oti chat history"
  );
});

test("Oti keeps attached screenshots on the /chat pipeline instead of dropping them in canonical.sendText", () => {
  assert.match(
    dotJs,
    /if\s*\(!voice\.current && !callGate\.current\.active && !project && !isStatusCheck && !pendingDotImgs\.length && canonical\?\.scope && typeof canonical\.sendText === "function"\)/
  );
});

test("Oti deduplicates branchAction and matching uiActions so branch/PR calls never fire twice", () => {
  assert.match(dotJs, /const branchActHandled = new Set\(\);/);
  assert.match(dotJs, /branchActHandled\.add\("create_branch"\);/);
  assert.match(dotJs, /branchActHandled\.add\("switch_branch"\);/);
  assert.match(dotJs, /branchActHandled\.add\("open_pr"\);/);
  assert.match(dotJs, /branchActHandled\.add\("branch_inspect"\);/);
  assert.match(dotJs, /if\s*\(branchActHandled\.has\(act\.type\)\) return false;/);
});
