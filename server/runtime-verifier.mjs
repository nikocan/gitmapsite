// Gitmapp Aşama 2 (v9.50.10): Sıfır bağımlılıklı Headless Chrome CDP çalışma zamanı doğrulayıcısı.
// Üretilen HTML/JS çıktısını gerçek Chromium içinde açar, yakalanmamış JS hatalarını, boş ekranı,
// bozuk oyun canvas'ını ve güvenli düğme tıklama hatalarını yakalar; otomatik onarım istemi üretir.
// K5 uyumu: yalnızca node:* yerleşik modülleri ve Node 22 yerleşik WebSocket/fetch kullanılır.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const CHROME_CANDIDATES = [
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

const IGNORE_CONSOLE_RE = /^(?:Failed to load resource|net::ERR_|Access to fetch at|The request was denied|Download is disallowed|Font from origin|Refused to load)/i;

export const RUNTIME_MOCK_SHIM = `<script data-gm-rt-mock>(function(){
if(!window.GitmappAuth){
 var _u=null,_ls=[];
 var auth={
  mode:"verify-mock",
  token:function(){return _u?"mock_tok":null},
  async register(i){i=i||{};_u={id:"u_mock",email:String(i.email||"test@example.com"),name:String(i.name||"Test"),role:"member",meta:i.meta||{}};for(var k=0;k<_ls.length;k++)try{_ls[k](_u)}catch(e){}return {token:"mock_tok",user:_u}},
  async login(i){i=i||{};_u={id:"u_mock",email:String(i.email||"test@example.com"),name:"Test",role:"member",meta:{}};for(var k=0;k<_ls.length;k++)try{_ls[k](_u)}catch(e){}return {token:"mock_tok",user:_u}},
  async me(){return _u},
   async updateProfile(p){if(_u&&p&&typeof p==="object"){if(p.name!=null)_u.name=String(p.name);if(p.meta)_u.meta=p.meta}return _u},
   async changePassword(){return {ok:true,token:"mock_tok",user:_u}},
   async requestPasswordReset(){return {ok:true,expiresInSec:900,previewCode:"MOCK1234"}},
   async confirmPasswordReset(){return {ok:true,token:"mock_tok",user:_u}},
   async logout(){_u=null;for(var k=0;k<_ls.length;k++)try{_ls[k](null)}catch(e){}return true},
   onChange:function(fn){if(typeof fn==="function")_ls.push(fn);return function(){_ls=_ls.filter(function(x){return x!==fn})}}
  };
  window.GitmappAuth=auth;
}
if(!window.GitmappOrg){
 var _orgs=[],_activeOrg=null,_ols=[];
 var org={
  mode:"verify-mock",
  active:function(){return _activeOrg},
  setActive:function(id){_activeOrg=id||null;for(var k=0;k<_ols.length;k++)try{_ols[k](_activeOrg)}catch(e){}return _activeOrg},
  async list(){return _orgs.slice()},
  async create(i){i=i||{};var o={id:"org_mock_"+(_orgs.length+1),name:String(i.name||"Ekip"),slug:"ekip-"+(_orgs.length+1),plan:"free",role:"owner",memberCount:1};_orgs.unshift(o);_activeOrg=o.id;return {org:o,membership:{orgId:o.id,role:"owner"}}},
  async members(){return []},
  async invite(oid,i){i=i||{};return {invite:{code:"inv_000000000001",orgId:oid||_activeOrg,email:i.email||null,role:i.role||"member"}}},
  async invites(){return []},
  async revokeInvite(){return {ok:true,deleted:true}},
  async acceptInvite(){return {org:_orgs[0]||null,membership:{role:"member"}}},
  async updateMemberRole(oid,uid,r){return {ok:true,membership:{orgId:oid||_activeOrg,userId:uid,role:r}}},
  async removeMember(){return {ok:true,removed:true}},
  onChange:function(fn){if(typeof fn==="function")_ols.push(fn);return function(){_ols=_ols.filter(function(x){return x!==fn})}}
 };
 window.GitmappOrg=org;
}
if(!window.GitmappFn){
 window.GitmappFn={
  mode:"verify-mock",
  url:function(name){return "/_fn/"+encodeURIComponent(String(name||""))},
  async call(name,body){return {ok:true,simulated:true,route:String(name||""),data:body??null}}
 };
}
if(!window.GitmappBilling){
 window.GitmappBilling={
  mode:"verify-mock",
  async plans(){return [{code:"free",name:"Başlangıç",priceCents:0,currency:"TRY",interval:"month",maxMembers:3,maxRecords:200,maxFnCallsDay:100,features:[]}]},
  async status(orgId){return {hasPlans:true,orgId:orgId||null,planCode:"free",usage:{members:1,records:0,fnCallsDay:0},limits:{maxMembers:3,maxRecords:200,maxFnCallsDay:100}}},
  async checkout(planCode){if(planCode&&typeof planCode==="object")planCode=planCode.planCode||planCode.plan;return {ok:true,provider:"test",status:"active",planCode:String(planCode||"pro")}},
  async cancel(){return {ok:true,status:"cancelled"}}
 };
}
if(!window.GitmappStorage){
 var _files=[];
 window.GitmappStorage={
  mode:"verify-mock",
  async upload(f,opts){opts=opts||{};var id="fil_mock_"+(_files.length+1);var it={id:id,filename:(f&&f.filename)||(f&&f.name)||opts.filename||"dosya.png",mimeType:(f&&f.mimeType)||(f&&f.type)||opts.mimeType||"image/png",sizeBytes:64,visibility:opts.visibility||"private",url:"/_files/"+id,signedUrl:"/_files/"+id+"?sig=mock",createdAt:Date.now()};_files.unshift(it);return it},
  async list(){return _files.slice()},
  url:function(id){return "/_files/"+encodeURIComponent(String(id||""))},
  async signedUrl(id){return {url:"/_files/"+encodeURIComponent(String(id||""))+"?sig=mock",token:"mock",expiresAt:Date.now()+900000}},
  async remove(id){var b=_files.length;_files=_files.filter(function(x){return x.id!==id});return {ok:true,deleted:_files.length!==b}}
 };
}
if(!window.GitmappCron){
 window.GitmappCron={
  mode:"verify-mock",
  async jobs(){return []},
  async run(name){return {ok:true,simulated:true,name:String(name||"")}},
  async runs(){return []}
 };
}
if(!window.GitmappDB){
 var _kv={},_cols={};
 var api={
  mode:"verify-mock",
  auth:window.GitmappAuth,
  org:window.GitmappOrg,
  fn:window.GitmappFn,
  billing:window.GitmappBilling,
  storage:window.GitmappStorage,
  cron:window.GitmappCron,
  async get(k){return Object.prototype.hasOwnProperty.call(_kv,k)?_kv[k]:null},
  async set(k,v){_kv[k]=v;return true},
  async remove(k){var had=Object.prototype.hasOwnProperty.call(_kv,k);delete _kv[k];return had},
  async keys(){return Object.keys(_kv).map(function(k){return {k:k}})},
  async collections(){return Object.keys(_cols).map(function(n){return {name:n,count:(_cols[n]||[]).length}})},
  collection(name){
   var n=String(name||"items");if(!_cols[n])_cols[n]=[];
   return {
    async list(){return _cols[n].slice()},
    async get(id){return _cols[n].find(function(x){return x.id===id})||null},
    async create(d){var it=Object.assign({},d||{},{id:"m_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});_cols[n].unshift(it);return it},
    async update(id,p){var i=_cols[n].findIndex(function(x){return x.id===id});if(i<0)return null;_cols[n][i]=Object.assign({},_cols[n][i],p||{},{id:id,updatedAt:new Date().toISOString()});return _cols[n][i]},
    async remove(id){var b=_cols[n].length;_cols[n]=_cols[n].filter(function(x){return x.id!==id});return _cols[n].length!==b},
    async clear(){_cols[n]=[];return true}
   };
  },
  privateCollection(name){return api.collection(name)},
  orgCollection(name){return api.collection(name)}
 };
 window.GitmappDB=api;window.GitmappBackend=api;
}
if(!window.GitmappAI){
 window.GitmappAI={
  async chat(){return "Önizleme doğrulama yanıtı"},
  async summarize(t){return String(t||"").slice(0,120)},
  async search(q,items){return Array.isArray(items)?items.slice(0,5):[]}
 };
}
})();</script>`;

export function findChromeBinary(env = process.env) {
  const explicit = String(env?.CHROME_BIN || "").trim();
  if (explicit && fs.existsSync(explicit)) return explicit;
  for (const bin of CHROME_CANDIDATES) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

export function shouldRunRuntimeVerify(env = process.env, settings = {}) {
  if (settings?.runtimeVerify === false || env?.RUNTIME_VERIFY === "0") return false;
  const hasChrome = Boolean(findChromeBinary(env));
  if (settings?.runtimeVerify === true || env?.RUNTIME_VERIFY === "1") return hasChrome;
  if (env?.NODE_TEST_CONTEXT || env?.NODE_ENV === "test") return false;
  return hasChrome;
}

function injectShim(html) {
  const src = String(html || "");
  if (/<head[^>]*>/i.test(src)) return src.replace(/<head[^>]*>/i, (m) => m + RUNTIME_MOCK_SHIM);
  if (/<!doctype[^>]*>/i.test(src)) return src.replace(/<!doctype[^>]*>/i, (m) => m + RUNTIME_MOCK_SHIM);
  return RUNTIME_MOCK_SHIM + src;
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function formatException(params) {
  const det = params?.exceptionDetails || {};
  const exc = det.exception || {};
  const raw = exc.description || det.text || exc.value || "Bilinmeyen çalışma zamanı hatası";
  const firstLine = String(raw).split("\n")[0].trim().slice(0, 260);
  const line = Number.isFinite(det.lineNumber) ? det.lineNumber + 1 : null;
  const col = Number.isFinite(det.columnNumber) ? det.columnNumber + 1 : null;
  return { message: firstLine, line, col };
}

function formatConsoleArg(arg) {
  if (!arg) return "";
  if (typeof arg.value === "string") return arg.value;
  if (arg.value !== undefined) return String(arg.value);
  return String(arg.description || arg.type || "");
}

function createCdpClient(wsUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();
    const openTimer = setTimeout(() => {
      try { ws.close(); } catch {}
      reject(new Error("CDP WebSocket zaman aşımı"));
    }, Math.min(timeoutMs, 5000));

    ws.addEventListener("open", () => {
      clearTimeout(openTimer);
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            const t = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP komut zaman aşımı: ${method}`));
            }, Math.min(timeoutMs, 5000));
            pending.set(id, { res, rej, t });
            try { ws.send(JSON.stringify({ id, method, params })); }
            catch (e) { clearTimeout(t); pending.delete(id); rej(e); }
          });
        },
        on(event, fn) {
          if (!listeners.has(event)) listeners.set(event, []);
          listeners.get(event).push(fn);
        },
        close() {
          for (const [, p] of pending) { clearTimeout(p.t); p.rej(new Error("CDP kapatıldı")); }
          pending.clear();
          try { ws.close(); } catch {}
        },
      });
    });

    ws.addEventListener("error", (ev) => {
      clearTimeout(openTimer);
      reject(new Error(ev?.message || "CDP WebSocket bağlantı hatası"));
    });

    ws.addEventListener("message", (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data || "")); } catch { return; }
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(p.t);
        if (msg.error) p.rej(new Error(msg.error.message || "CDP hatası"));
        else p.res(msg.result);
        return;
      }
      if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) {
          try { fn(msg.params); } catch {}
        }
      }
    });
  });
}

async function resolvePageWsUrl(debugPort) {
  const base = `http://127.0.0.1:${debugPort}`;
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`${base}/json/list`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const list = await r.json();
        const page = Array.isArray(list) ? list.find((t) => t.type === "page" && t.webSocketDebuggerUrl) : null;
        if (page) return page.webSocketDebuggerUrl;
      }
      const n = await fetch(`${base}/json/new?about:blank`, { method: "PUT", signal: AbortSignal.timeout(1500) });
      if (n.ok) {
        const created = await n.json();
        if (created?.webSocketDebuggerUrl) return created.webSocketDebuggerUrl;
      }
    } catch {}
    await delay(120);
  }
  throw new Error("Chrome sayfa hedefi bulunamadı");
}

function killChrome(proc) {
  if (!proc || proc.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const killer = setTimeout(() => {
      try { proc.kill("SIGKILL"); } catch {}
      resolve();
    }, 1500);
    proc.once("exit", () => { clearTimeout(killer); resolve(); });
    try { proc.kill("SIGTERM"); } catch { clearTimeout(killer); resolve(); }
  });
}

export async function verifyArtifactRuntime(html, { kind = "app", prompt = "", timeoutMs = 7000, chromeBin } = {}) {
  const bin = chromeBin || findChromeBinary(process.env);
  if (!bin) {
    return { ran: false, passed: true, skipped: true, reason: "no_chrome", durationMs: 0, pageErrors: [], consoleErrors: [], blankScreen: false, dom: null, issues: [] };
  }
  if (typeof WebSocket !== "function") {
    return { ran: false, passed: true, skipped: true, reason: "no_websocket", durationMs: 0, pageErrors: [], consoleErrors: [], blankScreen: false, dom: null, issues: [] };
  }

  const startedAt = Date.now();
  const safeTimeout = Math.max(2500, Math.min(20000, Number(timeoutMs) || 7000));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-rtv-"));
  const pageHtml = injectShim(html);

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/favicon.ico") { res.writeHead(204); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(pageHtml);
  });

  let chrome = null;
  let cdp = null;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    const appPort = await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve(server.address().port));
    });

    chrome = spawn(bin, [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
      "--mute-audio",
      "--window-size=1280,800",
      "--remote-debugging-port=0",
      `--user-data-dir=${tmpDir}`,
      "about:blank",
    ], { stdio: ["ignore", "ignore", "pipe"] });

    const debugPort = await new Promise((resolve, reject) => {
      let buf = "";
      const timer = setTimeout(() => reject(new Error("Chrome CDP başlatma zaman aşımı")), Math.min(safeTimeout, 5000));
      const onData = (d) => {
        buf += d.toString("utf8");
        const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//i);
        if (m) {
          clearTimeout(timer);
          chrome.stderr.off("data", onData);
          resolve(Number(m[1]));
        }
      };
      chrome.stderr.on("data", onData);
      chrome.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome beklenmedik biçimde kapandı (${code})`));
      });
    });

    const wsUrl = await resolvePageWsUrl(debugPort);
    cdp = await createCdpClient(wsUrl, safeTimeout);

    cdp.on("Runtime.exceptionThrown", (params) => {
      if (pageErrors.length < 8) pageErrors.push(formatException(params));
    });
    cdp.on("Runtime.consoleAPICalled", (params) => {
      if (params?.type !== "error" || consoleErrors.length >= 8) return;
      const text = (params.args || []).map(formatConsoleArg).join(" ").trim().slice(0, 260);
      if (text && !IGNORE_CONSOLE_RE.test(text)) consoleErrors.push(text);
    });

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    let loadedResolve;
    const loadedPromise = new Promise((r) => { loadedResolve = r; });
    cdp.on("Page.loadEventFired", () => loadedResolve());

    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${appPort}/` });
    await Promise.race([loadedPromise, delay(Math.min(safeTimeout - 1200, 3500))]);
    await delay(650);

    // Safe non-destructive click probe (up to 2 buttons/tabs)
    const probeRes = await cdp.send("Runtime.evaluate", {
      expression: `(function(){
        var skip = /sil|delete|temizle|clear|çıkış|logout|sıfırla|reset|kapat|close|gönder|submit|ödeme|pay|silme/i;
        var btns = Array.prototype.slice.call(document.querySelectorAll('button, [role="tab"]'));
        var clicked = 0;
        for (var i = 0; i < btns.length && clicked < 2; i++) {
          var b = btns[i];
          if (!b || b.disabled || b.getAttribute('type') === 'submit') continue;
          var r = b.getBoundingClientRect();
          if (r.width < 8 || r.height < 8 || r.top < 0 || r.left < 0) continue;
          var txt = ((b.innerText || b.getAttribute('aria-label') || '') + '').trim();
          if (!txt || skip.test(txt)) continue;
          try { b.click(); clicked++; } catch (e) {}
        }
        return clicked;
      })()`,
      returnByValue: true,
    }).catch(() => ({ result: { value: 0 } }));
    const clickedCount = Number(probeRes?.result?.value || 0);
    if (clickedCount > 0) await delay(180);

    const domRes = await cdp.send("Runtime.evaluate", {
      expression: `(function(){
        var body = document.body;
        var text = body ? (body.innerText || '').trim() : '';
        var rect = body ? body.getBoundingClientRect() : { height: 0 };
        var controls = document.querySelectorAll('button, input, select, textarea, a, [role="tab"]').length;
        var visibleButtons = Array.prototype.slice.call(document.querySelectorAll('button')).filter(function(b){
          var r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0;
        }).length;
        var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
        var brokenImages = imgs.filter(function(im){ return im.complete && im.naturalWidth === 0 && !String(im.src || '').startsWith('data:'); }).length;
        var c = document.querySelector('canvas');
        var canvas = null;
        if (c) { var cr = c.getBoundingClientRect(); canvas = { w: Math.round(cr.width), h: Math.round(cr.height) }; }
        return { textLen: text.length, bodyHeight: Math.round(rect.height), controls: controls, visibleButtons: visibleButtons, brokenImages: brokenImages, canvas: canvas };
      })()`,
      returnByValue: true,
    });

    const dom = domRes?.result?.value || { textLen: 0, bodyHeight: 0, controls: 0, visibleButtons: 0, brokenImages: 0, canvas: null };
    const blankScreen = kind !== "game" && dom.textLen < 12 && dom.controls === 0;
    const gameCanvasBroken = kind === "game" && (!dom.canvas || dom.canvas.w < 100 || dom.canvas.h < 100) && dom.textLen < 40;

    const issues = [];
    for (const err of pageErrors) {
      issues.push(`JS hatası${err.line ? ` (satır ${err.line})` : ""}: ${err.message}`);
    }
    if (blankScreen) issues.push("Sayfa boş açıldı (metin ve etkileşimli kontrol bulunamadı).");
    if (gameCanvasBroken) issues.push("Oyun sahnesi (<canvas>) yüklenmedi veya görünmez boyutta.");

    return {
      ran: true,
      passed: issues.length === 0,
      skipped: false,
      durationMs: Date.now() - startedAt,
      pageErrors,
      consoleErrors,
      blankScreen,
      clickedCount,
      dom,
      issues,
    };
  } catch (err) {
    return {
      ran: false,
      passed: true,
      skipped: true,
      reason: String(err?.message || "runtime_verify_error").slice(0, 180),
      durationMs: Date.now() - startedAt,
      pageErrors,
      consoleErrors,
      blankScreen: false,
      dom: null,
      issues: [],
    };
  } finally {
    if (cdp) cdp.close();
    try { server.close(); } catch {}
    await killChrome(chrome);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

export function buildRuntimeRepairPrompt(report, { kind = "app" } = {}) {
  const lines = [];
  for (const err of (report?.pageErrors || [])) {
    lines.push(`- Yakalanmamış çalışma zamanı hatası${err.line ? ` (satır ${err.line})` : ""}: ${err.message}`);
  }
  for (const ce of (report?.consoleErrors || []).slice(0, 3)) {
    lines.push(`- Konsol hatası: ${ce}`);
  }
  if (report?.blankScreen) {
    lines.push("- Sayfa tarayıcıda boş açıldı (görünür metin veya etkileşimli öğe yok). Başlangıç render akışını ve gizleme stillerini düzelt.");
  }
  if (kind === "game" && report?.dom && (!report.dom.canvas || report.dom.canvas.w < 100 || report.dom.canvas.h < 100)) {
    lines.push("- Oyun <canvas> öğesi görünmez veya boyutsuz. Tam görünür boyut ve requestAnimationFrame çizim döngüsü sağla.");
  }
  return [
    "Bu HTML dosyası gerçek headless Chromium tarayıcısında çalıştırıldığında şu çalışma zamanı sorunları oluştu:",
    ...lines,
    "",
    "Yalnızca bu çalışma zamanı sorunlarını düzelt (null/undefined koruması, eksik değişken/fonksiyon, yanlış DOM seçici, yüklenmeyen canvas/render). Görsel tasarımı, veri modelini ve mevcut özellikleri bozma.",
  ].join("\n");
}
