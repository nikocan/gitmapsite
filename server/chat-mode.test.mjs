import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// v6.9.0 Sohbet modu: tam sayfa sohbetten gelen istekte model eylem bloğu üretmemesi için uyarılır;
// Stüdyo'daki Asistan istekleri eskisi gibi kalır.
test("Sohbet modu istekleri sohbet kuralıyla gider, diğerleri değişmez", async t => {
  const received = [];
  const router = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    received.push(JSON.parse(raw).messages);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "Merhaba" } }] }));
  });
  router.listen(0, "127.0.0.1");
  await once(router, "listening");
  t.after(() => router.close());
  const dir = await mkdtemp(join(tmpdir(), "gitmapp-chat-"));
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
  const ask = (extra) => fetch("http://127.0.0.1:" + port + "/api/ai/copilot", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Kuaförüm, randevu işini çözmek istiyorum" }], ...extra }),
  });
  assert.equal((await ask({ mode: "sohbet" })).status, 200);
  assert.ok(received.at(-1)[0].content.includes("SOHBET MODU"));
  assert.equal((await ask({})).status, 200);
  assert.ok(!received.at(-1)[0].content.includes("SOHBET MODU"));
});
