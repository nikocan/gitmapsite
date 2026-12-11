import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// v6.114 — model yanıtı uzunluk sınırında biterse istemci "Yanıt kesildi · Devam et" gösterebilsin diye `cut` işaretlenir.
test("Copilot marks a reply cut at the length limit and leaves complete replies unmarked", async t => {
  let finish = "length";
  const router = createServer(async (req, res) => {
    if (req.url.endsWith("/models")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ data: [{ id: "test" }] })); }
    for await (const _ of req);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "Yarım kalan yan" }, finish_reason: finish }] }));
  });
  router.listen(0, "127.0.0.1");
  await once(router, "listening");
  t.after(() => router.close());
  const dir = await mkdtemp(join(tmpdir(), "gitmapp-cut-"));
  const server = spawn(process.execPath, [fileURLToPath(new URL("server.mjs", import.meta.url))], {
    env: { ...process.env, DB_PATH: join(dir, "db"), PORT: "0", COPILOT_MODEL: "test",
      AI_KEY: "local-test", AI_BASE: "http://127.0.0.1:" + router.address().port },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) { const end = once(server, "exit"); server.kill(); await end; }
    await rm(dir, { recursive: true, force: true });
  });
  const [start] = await once(server.stdout, "data");
  const port = start.toString().match(/API :(\d+)/)[1];
  const ask = () => fetch("http://127.0.0.1:" + port + "/api/ai/copilot", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Uzun anlat" }] }),
  }).then(r => { assert.equal(r.status, 200); return r.json(); });
  const cut = await ask();
  assert.equal(cut.cut, true);
  assert.equal(cut.reply, "Yarım kalan yan");
  finish = "stop";
  assert.equal((await ask()).cut, undefined);
});
