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

const LEAKED_JS_RE = /\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=|document\.(?:getElementById|querySelector|querySelectorAll|documentElement|createElement|addEventListener)\b|window\.(?:addEventListener|matchMedia|localStorage)\b|\.(?:addEventListener|setAttribute|removeAttribute|getAttribute)\s*\(|localStorage\.(?:getItem|setItem|removeItem)\s*\(|\bfunction\s*[A-Za-z_$]?[\w$]*\s*\([^)]{0,80}\)\s*\{|\}\s*\)\s*\(\s*\)\s*;|\}\s*\)\s*;|=>\s*\{/g;

// <script>, <style>, <pre>, <code> dışındaki görünür metne ham JavaScript sızıp sızmadığını denetler.
export function detectLeakedCode(html) {
  const src = String(html || "");
  if (!src.trim()) return { leaked: false, matches: 0, snippet: "" };
  const bodyMatch = src.match(/<body\b[^>]*>([\s\S]*?)(?:<\/body>|$)/i);
  const region = bodyMatch ? bodyMatch[1] : src;
  const visible = region
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|pre|code|textarea|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!visible) return { leaked: false, matches: 0, snippet: "" };
  const hits = [...visible.matchAll(LEAKED_JS_RE)];
  const matches = hits.length;
  const compactLen = visible.replace(/\s+/g, "").length;
  const hasDomOrIife = /document\.(?:getElementById|querySelector|documentElement)|addEventListener\s*\(|\}\s*\)\s*\(\s*\)\s*;|localStorage\.(?:get|set)Item/.test(visible);
  const leaked = matches >= 5 || (matches >= 3 && hasDomOrIife && matches * 24 > compactLen * 0.04);
  const firstIdx = hits[0]?.index ?? 0;
  const snippet = leaked ? visible.slice(Math.max(0, firstIdx - 40), firstIdx + 280).trim() : "";
  return { leaked, matches, snippet };
}

export function inspectDocumentTags(html) {
  const clean = String(html || "").replace(/<!--[\s\S]*?-->/g, "");
  const hasCloseHtml = /<\/html\s*>/i.test(clean);
  const scriptOpen = (clean.match(/<script\b/gi) || []).length;
  const scriptClose = (clean.match(/<\/script\s*>/gi) || []).length;
  const styleOpen = (clean.match(/<style\b/gi) || []).length;
  const styleClose = (clean.match(/<\/style\s*>/gi) || []).length;
  const balanced = scriptOpen === scriptClose && styleOpen === styleClose;
  return { hasCloseHtml, balanced, scriptOpen, scriptClose, styleOpen, styleClose };
}

