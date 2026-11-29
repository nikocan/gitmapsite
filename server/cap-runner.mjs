// v5.98 — Yetenek aracı çalıştırıcı. Ayrı süreçte, Node izin modeliyle (--permission) çalışır:
// dosya yazma, alt süreç ve worker kapalıdır; yalnızca bu dosya okunabilir. Kod stdin'den gelir, sonuç stdout'a JSON yazılır.
const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const out = (o) => process.stdout.write(JSON.stringify(o));
let job;
try { job = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { out({ ok: false, error: "Geçersiz iş" }); process.exit(0); }
const logs = [];
const log = (...a) => { if (logs.length < 40) logs.push(a.map((x) => (typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(" ").slice(0, 400)); };
console.log = console.info = console.warn = console.error = console.debug = log;
try {
  const AsyncFunction = (async () => {}).constructor;
  const fn = new AsyncFunction("args", "env", "fetch", '"use strict";\n' + String(job.code || ""));
  const r = await fn(job.args && typeof job.args === "object" ? job.args : {}, Object.freeze({ ...(job.env || {}) }), fetch);
  let result = r === undefined ? null : r;
  try { result = JSON.parse(JSON.stringify(result)); } catch { result = String(result); }
  out({ ok: true, result, logs });
} catch (e) {
  out({ ok: false, error: String((e && e.message) || e).slice(0, 600), logs });
}
