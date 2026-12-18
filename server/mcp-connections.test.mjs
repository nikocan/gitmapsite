import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { MCP_PRESETS, validateMcpUrl, parseMcpRpcBody, registerMcpConnections } from "./mcp-connections.mjs";

function makeHarness({ allowLocal = true, fetchImpl = fetch } = {}) {
  const db = new DatabaseSync(":memory:");
  const routes = new Map();
  const route = (method, path, handler) => routes.set(method + " " + path, handler);
  const need = (cond, status, msg) => {
    if (!cond) { const e = new Error(msg); e.status = status; throw e; }
  };
  const encKey = s => "enc:" + Buffer.from(s).toString("base64");
  const decKey = s => s && s.startsWith("enc:") ? Buffer.from(s.slice(4), "base64").toString("utf8") : "";
  const api = registerMcpConnections({ db, route, need, encKey, decKey, fetchImpl, allowLocal });
  const call = (method, path, ctx = {}) => {
    const h = routes.get(method + " " + path);
    assert.ok(h, "route missing: " + method + " " + path);
    return h(ctx);
  };
  return { db, call, api };
}

test("MCP URL doğrulaması SSRF ve yerel ağ adreslerini engeller", () => {
  assert.equal(validateMcpUrl("https://mcp.canva.com/mcp").ok, true);
  assert.equal(validateMcpUrl("http://mcp.canva.com/mcp").ok, false);
  assert.equal(validateMcpUrl("https://127.0.0.1/mcp").ok, false);
  assert.equal(validateMcpUrl("https://localhost:3000/mcp").ok, false);
  assert.equal(validateMcpUrl("https://192.168.1.5/mcp").ok, false);
  assert.equal(validateMcpUrl("https://user:pass@mcp.canva.com/mcp").ok, false);
  assert.ok(MCP_PRESETS.some(p => p.id === "canva"));
  assert.equal(MCP_PRESETS.some(p => p.id === "higgsfield"), false);
});

test("Kaldırılan yapay zekâ model MCP kayıtları yeni, yeniden adlandırılmış ve eski çağrılarda ağdan önce durur", async () => {
  let requests = 0;
  const { db, call, api } = makeHarness({ fetchImpl: async () => { requests++; throw new Error("must not reach provider"); } });
  const user = { id: "u1" };
  for (const body of [
    { preset: "higgsfield", name: "Eski görsel" },
    { preset: "custom", name: "Özel model", url: "https://mcp.higgsfield.ai/mcp" },
    { preset: "custom", name: "Özel model", url: "https://api.anthropic.com/mcp" },
    { preset: "custom", name: "Özel model", url: "https://api.openai.com/mcp" },
    { preset: "custom", name: "Özel model", url: "https://chatgpt.com/mcp" }
  ]) await assert.rejects(() => call("POST", "/api/me/mcp-servers", { user, body }), e => e.status === 409);
  db.prepare("INSERT INTO user_mcp_servers(id,user_id,preset,name,url,enc_token,enabled,tools_json) VALUES(?,?,?,?,?,?,1,?)")
    .run("legacy", user.id, "higgsfield", "Önceki model", "https://mcp.higgsfield.ai/mcp", "enc:preserved", '[{"name":"generate_video"}]');
  const list = call("GET", "/api/me/mcp-servers", { user });
  assert.equal(list.servers[0].enabled, false);
  assert.equal(list.servers[0].status, "disabled");
  assert.equal(list.servers[0].toolCount, 0);
  assert.equal(api.listActiveForUser(user.id).length, 0);
  assert.equal(api.promptContextForUser(user.id), "");
  for (const path of ["/api/me/mcp-servers/:id/test", "/api/me/mcp-servers/:id/call"])
    await assert.rejects(() => call("POST", path, { user, params: { id: "legacy" }, body: { tool: "generate_video" } }), e => e.status === 409);
  assert.throws(() => call("PATCH", "/api/me/mcp-servers/:id", { user, params: { id: "legacy" }, body: { enabled: true } }), e => e.status === 409);
  assert.equal(db.prepare("SELECT enc_token FROM user_mcp_servers WHERE id='legacy'").get().enc_token, "enc:preserved");
  call("PATCH", "/api/me/mcp-servers/:id", { user, params: { id: "legacy" }, body: { enabled: false, clearToken: true } });
  assert.equal(db.prepare("SELECT enc_token FROM user_mcp_servers WHERE id='legacy'").get().enc_token, null);
  assert.equal(requests, 0);
  db.close();
});

test("İş bağlantısı adresi sonradan başka model sağlayıcısına çevrilemez", async () => {
  const { db, call } = makeHarness();
  const user = { id: "u1" };
  const { server } = await call("POST", "/api/me/mcp-servers", { user, body: { preset: "canva", autoTest: false } });
  assert.throws(() => call("PATCH", "/api/me/mcp-servers/:id", { user, params: { id: server.id }, body: { url: "https://mcp.higgsfield.ai/mcp" } }), e => e.status === 409);
  assert.equal(call("GET", "/api/me/mcp-servers", { user }).servers[0].url, "https://mcp.canva.com/mcp");
  db.close();
});

test("parseMcpRpcBody hem JSON hem text/event-stream SSE yanıtlarını çözer", () => {
  const json = parseMcpRpcBody(JSON.stringify({ jsonrpc: "2.0", id: "1", result: { tools: [{ name: "create_design" }] } }), "application/json");
  assert.equal(json.result.tools[0].name, "create_design");
  const sse = parseMcpRpcBody("event: message\ndata: {\"jsonrpc\":\"2.0\",\"id\":\"2\",\"result\":{\"tools\":[{\"name\":\"generate_video\"}]}}\n\n", "text/event-stream");
  assert.equal(sse.result.tools[0].name, "generate_video");
});

test("MCP sunucu kaydı giriş ister, şifreli saklar, kullanıcıları izole eder ve canlı araç keşfi yapar", async () => {
  const seenAuth = [];
  const srv = http.createServer(async (req, res) => {
    seenAuth.push(req.headers.authorization || "");
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (req.headers.authorization !== "Bearer test-secret-token-1234") {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    res.setHeader("Mcp-Session-Id", "sess-canva-1");
    if (body.method === "initialize") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { serverInfo: { name: "Canva MCP" } } }));
      return;
    }
    if (body.method === "tools/list") {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end("event: message\ndata: " + JSON.stringify({
        jsonrpc: "2.0", id: body.id,
        result: { tools: [{ name: "create_design", description: "Canva tasarımı oluşturur" }, { name: "export_design", description: "PNG dışa aktarır" }] }
      }) + "\n\n");
      return;
    }
    if (body.method === "tools/call") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: "Tasarım hazır: design_42" }] } }));
      return;
    }
    res.writeHead(404); res.end();
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  const url = `http://127.0.0.1:${srv.address().port}/mcp`;

  try {
    const { call, api } = makeHarness({ allowLocal: true });
    const u1 = { id: "u1" }, u2 = { id: "u2" };

    // Girişsiz 401
    assert.throws(() => call("GET", "/api/me/mcp-servers", { user: null }), e => e.status === 401);

    // Canva MCP ekle ve otomatik test et
    const created = await call("POST", "/api/me/mcp-servers", {
      user: u1,
      body: { preset: "canva", name: "Canva MCP", url, token: "test-secret-token-1234", autoTest: true }
    });
    assert.equal(created.server.status, "connected");
    assert.equal(created.server.toolCount, 2);
    assert.equal(created.server.last4, "1234");
    assert.equal("enc_token" in created.server, false);
    assert.equal(JSON.stringify(created.server).includes("test-secret-token-1234"), false);

    // Başka kullanıcı göremez ve silemez
    const u2List = call("GET", "/api/me/mcp-servers", { user: u2 });
    assert.equal(u2List.servers.length, 0);
    assert.throws(() => call("DELETE", "/api/me/mcp-servers/:id", { user: u2, params: { id: created.server.id } }), e => e.status === 404);

    // Araç çağrısı çalışır
    const called = await call("POST", "/api/me/mcp-servers/:id/call", {
      user: u1, params: { id: created.server.id }, body: { tool: "create_design", arguments: { title: "Hero" } }
    });
    assert.equal(called.ok, true);
    assert.match(called.result.content[0].text, /design_42/);

    // AI bağlam özeti aktif sunucuyu ve araçlarını içerir
    const promptCtx = api.promptContextForUser("u1");
    assert.match(promptCtx, /Canva MCP/);
    assert.match(promptCtx, /create_design/);

    // Yanlış anahtarla auth_required döner
    await call("PATCH", "/api/me/mcp-servers/:id", { user: u1, params: { id: created.server.id }, body: { token: "wrong-token-9999" } });
    const failed = await call("POST", "/api/me/mcp-servers/:id/test", { user: u1, params: { id: created.server.id } });
    assert.equal(failed.server.status, "auth_required");

    // Silme
    const del = call("DELETE", "/api/me/mcp-servers/:id", { user: u1, params: { id: created.server.id } });
    assert.equal(del.ok, true);
    assert.ok(seenAuth.length >= 2);
  } finally {
    srv.close();
  }
});
