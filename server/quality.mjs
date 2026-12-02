import vm from "node:vm";

// Üretilen dosyadaki satır içi JavaScript'in sözdizimini sunucuda denetler (çalıştırmaz, yalnızca derler).
export function inspectScripts(html) {
  const out = []; let checked = 0, skipped = 0, errorCount = 0;
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m;
  html = String(html || "");
  while ((m = re.exec(String(html || "")))) {
    const attrs = m[1] || "", code = m[2] || "";
    if (/\bsrc\s*=/i.test(attrs) || /type\s*=\s*["']?(module|text\/(babel|x-))/i.test(attrs)) { skipped++; continue; }
    if (/type\s*=\s*["']?(application\/(ld\+)?json|text\/template)/i.test(attrs) || !code.trim()) continue;
    checked++;
    try { new vm.Script(code, { filename: "index.html" }); }
    catch (e) {
      if (!(e instanceof SyntaxError)) continue;
      errorCount++;
      const before = html.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length - 1;
      const ln = +(String(e.stack || "").match(/index\.html:(\d+)/) || [])[1] || 1; const lines = code.split("\n");
      if (out.length < 3) out.push({ message: e.message, line: before + ln, snippet: lines.slice(Math.max(0, ln - 3), ln + 2).join("\n").slice(0, 600) });
    }
  }
  return { errors: out, checked, skipped, errorCount };
}
export function scriptErrors(html) { return inspectScripts(html).errors; }
