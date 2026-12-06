import { isSpectrumSol } from "./model-policy.mjs";
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";

const issuer = "https://auth.openai.com";
const resource = "https://api.openai.com/v1";
const permission = "chatgpt.tokens.use.direct";
const random = () => randomBytes(32).toString("base64url");
const timeout = () => AbortSignal.timeout(20000);

// Only enable for a registered confidential client approved for direct plan usage.
export function registerChatGPT({ route, q, need, encKey, decKey, api, site, clientId, secret, request = fetch }) {
  const enabled = !!(clientId && secret);
  const redirect = api + "/api/chatgpt/callback";
  const pending = new Map(), refreshing = new Map();
  const read = uid => q("SELECT enc FROM user_keys WHERE user_id=? AND provider='chatgpt'").get(uid)?.enc;
  const active = attempt => Date.now() < attempt.until && q("SELECT 1 FROM users WHERE id=? AND session_version=?").get(attempt.uid, attempt.version);
  const available = () => need(enabled, 503, "ChatGPT plan bağlantısı bu sunucuda henüz açık değil.");
  async function exchange(params, previous) {
    const response = await request(issuer + "/api/accounts/oauth/token", {
      method: "POST", redirect: "error", signal: timeout(),
      headers: { Authorization: "Basic " + Buffer.from(clientId + ":" + secret).toString("base64") },
      body: new URLSearchParams({ ...params, client_id: clientId, resource })
    });
    need(response.ok, 412, "ChatGPT bağlantısını Hesabım sayfasından yenile.");
    const t = await response.json();
    const scopes = String(t.scope ?? previous?.scope ?? "").split(/\s+/);
    need(scopes.includes(permission) && scopes.includes("resource.invoke"), 403, "ChatGPT plan kullanımı için izin gerekiyor.");
    need(typeof t.access_token === "string" && t.access_token && t.token_type?.toLowerCase() === "bearer" && Number(t.expires_in) > 0, 502, "ChatGPT geçerli oturum vermedi.");
    return { idToken: t.id_token, saved: { access: t.access_token, refresh: t.refresh_token || previous?.refresh, scope: scopes.join(" "), expires: Date.now() + Number(t.expires_in) * 1000 } };
  }
  async function validateIdentity(jwt, nonce) {
    const fail = "ChatGPT hesabı doğrulanamadı.";
    const parts = String(jwt || "").split(".");
    need(parts.length === 3, 403, fail);
    const parse = part => {
      try { return JSON.parse(Buffer.from(part, "base64url").toString()); }
      catch { need(false, 403, fail); }
    };
    const header = parse(parts[0]);
    need(header?.alg === "RS256" && typeof header.kid === "string", 403, fail);
    const keys = await request(issuer + "/.well-known/jwks.json", { signal: timeout(), redirect: "error" });
    need(keys.ok, 502, fail);
    const jwk = (await keys.json()).keys.find(k => k.kid === header.kid && k.kty === "RSA" && (!k.use || k.use === "sig"));
    need(jwk && verify("RSA-SHA256", Buffer.from(parts.slice(0,2).join(".")), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(parts[2], "base64url")), 403, fail);
    const claims = parse(parts[1]), now = Date.now() / 1000;
    const aud = [claims?.aud].flat();
    need(claims?.iss === issuer && aud.includes(clientId) && (aud.length === 1 || claims.azp === clientId) && (!claims.azp || claims.azp === clientId) && claims.nonce === nonce && typeof claims.sub === "string" && claims.sub && claims.exp > now && (!claims.nbf || claims.nbf <= now), 403, fail);
  }
  route("POST", "/api/chatgpt/start", ({ user }) => {
    need(user, 401, "Giriş yap"); available();
    for (const [id, entry] of pending) if (entry.until <= Date.now() || entry.uid === user.id) pending.delete(id);
    const state = random(), verifier = random(), nonce = random();
    pending.set(state, { uid: user.id, version: user.session_version ?? 0, until: Date.now() + 600000, verifier, nonce });
    const query = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirect, resource,
      scope: "openid offline_access resource.invoke " + permission, state, nonce, code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url") });
    return { state, url: issuer + "/api/accounts/authorize?" + query };
  });
  route("GET", "/api/chatgpt/callback", ({ url, res }) => {
    const result = new URLSearchParams();
    for (const name of ["state","code","error"]) if (url.searchParams.has(name)) result.set(name, url.searchParams.get(name));
    res.writeHead(303, { Location: site + "/#chatgpt-link?" + result, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    res.end(); return null;
  });
  route("POST", "/api/chatgpt/finish", async ({ user, body }) => {
    need(user, 401, "Giriş yap"); available();
    const a = pending.get(body.state);
    need(a && a.uid === user.id && active(a) && !a.used, 403, "Bağlantı süresi doldu. ChatGPT hesabını yeniden bağla.");
    a.used = true;
    try {
      need(typeof body.code === "string" && body.code.length > 0 && body.code.length <= 4096, 400, "ChatGPT bağlantısı iptal edildi.");
      const { saved, idToken } = await exchange({ grant_type: "authorization_code", redirect_uri: redirect, code: body.code, code_verifier: a.verifier });
      await validateIdentity(idToken, a.nonce);
      need(pending.get(body.state) === a && active(a), 409, "Bağlantı değişti. Yeniden dene.");
      q("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,'chatgpt',?,'plan') ON CONFLICT(user_id,provider) DO UPDATE SET enc=excluded.enc,created=datetime('now')").run(user.id, encKey(JSON.stringify(saved)));
      return { ok: true };
    } finally { pending.delete(body.state); }
  });
  function cancel(uid) { for (const [id, a] of pending) if (a.uid === uid) pending.delete(id); }
  async function access(uid) {
    available();
    const ciphertext = read(uid);
    need(ciphertext, 412, "ChatGPT hesabını Hesabım sayfasından bağla.");
    const old = JSON.parse(decKey(ciphertext));
    if (old.expires > Date.now() + 30000) return old.access;
    need(old.refresh, 412, "ChatGPT bağlantısını yenile.");
    if (!refreshing.has(ciphertext)) refreshing.set(ciphertext, (async () => {
      const { saved } = await exchange({ grant_type: "refresh_token", refresh_token: old.refresh }, old);
      const result = q("UPDATE user_keys SET enc=? WHERE user_id=? AND provider='chatgpt' AND enc=?").run(encKey(JSON.stringify(saved)), uid, ciphertext);
      need(result.changes, 409, "ChatGPT bağlantısı değişti. Yeniden dene.");
      return saved.access;
    })().finally(() => refreshing.delete(ciphertext)));
    return refreshing.get(ciphertext);
  }
  return { enabled, access, cancel };
}

// Translate the plan's Responses event stream for the existing studio consumers.
export async function planCompletion(base, init, request = fetch) {
  const body = JSON.parse(init.body);
  const input = body.messages.filter(m => m.role !== "system").map(m => ({
    role: m.role, content: Array.isArray(m.content) ? m.content.map(p => p.type === "image_url" ?
      { type: "input_image", image_url: p.image_url.url } : { type: "input_text", text: p.text }) : m.content
  }));
  const instructions = body.messages.filter(m => m.role === "system").map(m => m.content).join("\n");
  const response = await request(base + "/responses", { ...init, redirect: "error", body: JSON.stringify({ model: body.model, input, instructions, stream: true, store: false, ...(isSpectrumSol(body.model) && body.reasoning_effort ? { reasoning: { effort: body.reasoning_effort } } : {}), ...(isSpectrumSol(body.model) && (body.max_completion_tokens ?? body.max_tokens) != null ? { max_output_tokens: body.max_completion_tokens ?? body.max_tokens } : {}) }) });
  if (!response.ok) return response;
  async function* chunks() {
    let buffer = "", done = false;
    for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
      buffer += part;
      let i;
      while ((i = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, i).trim(); buffer = buffer.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        const evt = JSON.parse(data);
        if (evt.type === "response.created" && evt.response?.model) yield { model: evt.response.model, choices: [] };
        if (evt.type === "response.output_text.delta") yield { choices: [{ delta: { content: evt.delta } }] };
        if (evt.type === "response.completed" || evt.type === "response.incomplete" && evt.response?.incomplete_details?.reason === "max_output_tokens") {
          const u = evt.response?.usage || {};
          yield { model: evt.response?.model, choices: [{ delta: {}, finish_reason: evt.type === "response.completed" ? "stop" : "length" }], usage: { prompt_tokens: u.input_tokens, completion_tokens: u.output_tokens, total_tokens: u.total_tokens } };
          done = true;
        }
        if (["error","response.failed","response.incomplete"].includes(evt.type) && !done) throw new Error("ChatGPT yanıtı tamamlayamadı. Plan kullanımını kontrol et.");
      }
    }
    if (!done) throw new Error("ChatGPT bağlantısı yanıt tamamlanmadan kesildi.");
  }
  if (body.stream) {
    async function* events() { for await (const chunk of chunks()) yield "data: " + JSON.stringify(chunk) + "\n\n"; }
    return new Response(events(), { headers: { "Content-Type": "text/event-stream" } });
  }
  let content = "", last, model;
  for await (const chunk of chunks()) { content += chunk.choices[0]?.delta?.content || ""; model = chunk.model || model; last = chunk; }
  return Response.json({ model, choices: [{ message: { content }, finish_reason: last.choices[0].finish_reason }], usage: last.usage });
}
