/* A deliberately small Markdown renderer. All content becomes React text nodes. */
(function (root) {
  "use strict";
  function safeUrl(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f]/.test(value)) return null;
    try { const url = new URL(value); return /^(https:|http:)$/.test(url.protocol) && url.hostname ? url.href : null; }
    catch { return null; }
  }
  function splitRow(value) {
    let line = value.trim();
    if (line.startsWith("|")) line = line.slice(1);
    if (line.endsWith("|") && !line.endsWith("\\|")) line = line.slice(0, -1);
    const cells = []; let current = "", ticks = 0;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === "\\" && i + 1 < line.length) { current += char + line[++i]; continue; }
      if (char === "`") { let n = 1; while (line[i + n] === "`") n++; ticks = ticks === n ? 0 : ticks || n; current += "`".repeat(n); i += n - 1; continue; }
      if (char === "|" && !ticks) { cells.push(current.trim()); current = ""; } else current += char;
    }
    cells.push(current.trim()); return cells;
  }
  function tableDivider(line) {
    if (!line || !line.includes("|")) return null;
    const cells = splitRow(line);
    return cells.length && cells.every(cell => /^:?-{3,}:?$/.test(cell)) ? cells.map(cell => cell.startsWith(":") && cell.endsWith(":") ? "center" : cell.endsWith(":") ? "right" : "left") : null;
  }
  function linkAt(source, start) {
    const end = source.indexOf("](", start + 1);
    if (end < 0 || end - start > 1000) return null;
    let depth = 1, i = end + 2;
    for (; i < source.length && i - end < 2200; i++) {
      if (source[i] === "\\") { i++; continue; }
      if (source[i] === "(") depth++;
      if (source[i] === ")" && !--depth) break;
    }
    if (depth !== 0) return null;
    const href = safeUrl(source.slice(end + 2, i));
    return href ? { label: source.slice(start + 1, end), href, end: i + 1 } : null;
  }
  function createReply(React) {
    const h = React.createElement;
    function inline(value, depth = 0) {
      const source = String(value || "");
      if (depth > 10 || source.length > 24000) return [source];
      const result = []; let plain = "";
      const flush = () => { if (plain) result.push(plain); plain = ""; };
      const append = (type, props, children) => { flush(); result.push(h(type, { key: result.length, ...props }, ...children)); };
      for (let i = 0; i < source.length;) {
        const char = source[i];
        if (char === "\\" && /[\\`*_{}[\]()#+.!>|~-]/.test(source[i + 1] || "")) { plain += source[i + 1]; i += 2; continue; }
        if (char === "\n") { append("br", {}, []); i++; continue; }
        if (char === "`") {
          const marker = source.slice(i).match(/^`+/)[0], end = source.indexOf(marker, i + marker.length);
          if (end >= 0) { append("code", {}, [source.slice(i + marker.length, end)]); i = end + marker.length; continue; }
        }
        if (char === "[" && source[i - 1] !== "!") {
          const link = linkAt(source, i);
          if (link) { append("a", { href: link.href, target: "_blank", rel: "noopener noreferrer" }, inline(link.label, depth + 1)); i = link.end; continue; }
        }
        if (char === "<") {
          const end = source.indexOf(">", i + 1), href = end >= 0 && safeUrl(source.slice(i + 1, end));
          if (href) { append("a", { href, target: "_blank", rel: "noopener noreferrer" }, [source.slice(i + 1, end)]); i = end + 1; continue; }
        }
        let matched = false;
        for (const [marker, tag] of [["**", "strong"], ["__", "strong"], ["~~", "del"], ["*", "em"], ["_", "em"]]) {
          if (!source.startsWith(marker, i) || /\s/.test(source[i + marker.length] || " ") || (marker.includes("_") && /[\p{L}\p{N}]/u.test(source[i - 1] || ""))) continue;
          const end = source.indexOf(marker, i + marker.length);
          if (end <= i + marker.length) continue;
          append(tag, {}, inline(source.slice(i + marker.length, end), depth + 1)); i = end + marker.length; matched = true; break;
        }
        if (!matched) { plain += char; i++; }
      }
      flush(); return result;
    }
    function CodeBlock({ code, language }) {
      const [copyState, setCopyState] = React.useState("");
      const alive = React.useRef(true), current = React.useRef(code); current.current = code;
      React.useEffect(() => () => { alive.current = false; }, []);
      React.useEffect(() => { setCopyState(""); }, [code]);
      async function copy() {
        try {
          if (!root.navigator?.clipboard?.writeText) throw new Error("Clipboard unavailable");
          await root.navigator.clipboard.writeText(code);
          if (alive.current && current.current === code) setCopyState("copied");
        } catch { if (alive.current && current.current === code) setCopyState("failed"); }
      }
      return h("div", { className: "conversation-code" },
        h("div", { className: "conversation-code-bar" }, h("span", null, language || "Kod"), h("button", { type: "button", onClick: copy, "aria-label": "Kodu kopyala" }, copyState === "copied" ? "Kopyalandı" : "Kopyala")),
        copyState === "failed" && h("p", { role: "status", className: "conversation-copy-status" }, "Kopyalanamadı. Kodu seçip kopyalayabilirsin."),
        h("pre", { tabIndex: 0, "aria-label": language ? language + " kodu" : "Kod" }, h("code", null, code)));
    }
    function blocks(value, depth = 0) {
      const lines = String(value || "").replace(/\r\n?/g, "\n").split("\n"), result = [];
      if (depth > 8) return [h("p", { key: 0 }, ...inline(lines.join("\n")))];
      const fence = line => line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      const heading = line => line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      const list = line => line.match(/^ {0,3}([-+*]|\d{1,6}[.)])\s+(.+)$/);
      const quote = line => /^ {0,3}> ?/.test(line);
      const special = (line, index) => !line.trim() || fence(line) || heading(line) || list(line) || quote(line) || /^ {0,3}(?:---+|___+|\*\*\*+)\s*$/.test(line) || (line.includes("|") && tableDivider(lines[index + 1]));
      for (let i = 0; i < lines.length;) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }
        const opened = fence(line);
        if (opened) {
          const marker = opened[1], code = [], closing = new RegExp("^ {0,3}" + (marker[0] === "`" ? "`" : "~") + "{" + marker.length + ",}\\s*$"); i++;
          while (i < lines.length && !closing.test(lines[i])) code.push(lines[i++]);
          if (i < lines.length) i++;
          result.push(h(CodeBlock, { key: result.length, code: code.join("\n"), language: opened[2].trim().slice(0, 80) })); continue;
        }
        const title = heading(line);
        if (title) { result.push(h("h" + title[1].length, { key: result.length }, ...inline(title[2]))); i++; continue; }
        if (/^ {0,3}(?:---+|___+|\*\*\*+)\s*$/.test(line)) { result.push(h("hr", { key: result.length })); i++; continue; }
        const align = line.includes("|") && tableDivider(lines[i + 1]);
        if (align && splitRow(line).length === align.length) {
          const headers = splitRow(line), rows = []; i += 2;
          while (i < lines.length && lines[i].trim() && lines[i].includes("|")) rows.push(splitRow(lines[i++]));
          const headerCells = headers.map((cell, col) => h("th", { key: col, scope: "col", style: { textAlign: align[col] } }, ...inline(cell)));
          const bodyRows = rows.map((row, index) => h("tr", { key: index }, headers.map((_, col) => h("td", { key: col, style: { textAlign: align[col] } }, ...inline(row[col] || "")))));
          const table = h("table", null, h("thead", null, h("tr", null, headerCells)), h("tbody", null, bodyRows));
          result.push(h("div", { className: "conversation-table", key: result.length, tabIndex: 0, role: "region", "aria-label": "Yanıt tablosu" }, table)); continue;
        }
        if (quote(line)) {
          const quoted = []; while (i < lines.length && quote(lines[i])) quoted.push(lines[i++].replace(/^ {0,3}> ?/, ""));
          result.push(h("blockquote", { key: result.length }, ...blocks(quoted.join("\n"), depth + 1))); continue;
        }
        const item = list(line);
        if (item) {
          const ordered = /^\d/.test(item[1]), items = [], start = ordered ? parseInt(item[1], 10) : undefined;
          while (i < lines.length) {
            const match = list(lines[i]); if (!match || /^\d/.test(match[1]) !== ordered) break;
            items.push(match[2]); i++;
          }
          result.push(h(ordered ? "ol" : "ul", { key: result.length, ...(ordered && start !== 1 ? { start } : {}) }, items.map((text, index) => h("li", { key: index }, ...inline(text))))); continue;
        }
        const paragraph = [line]; i++;
        while (i < lines.length && !special(lines[i], i)) paragraph.push(lines[i++]);
        result.push(h("p", { key: result.length }, ...inline(paragraph.join("\n"))));
      }
      return result;
    }
    return function ConversationReply({ text }) { return h("div", { className: "conversation-reply" }, ...blocks(typeof text === "string" ? text : "")); };
  }
  root.GM_CONVERSATION_FORMAT = Object.freeze({ createReply, safeUrl });
})(typeof window === "undefined" ? globalThis : window);
