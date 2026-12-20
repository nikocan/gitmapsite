/* A deliberately small, zero-dependency Markdown & visual presentation renderer.
 * All text content becomes React text nodes (zero innerHTML / zero script injection).
 * Shared by Studio chat replies, web research reports, and the PLAN.md blueprint view. */
(function (root) {
  "use strict";

  function safeUrl(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f]/.test(value)) return null;
    try {
      const url = new URL(value);
      return /^(https:|http:)$/.test(url.protocol) && url.hostname ? url.href : null;
    } catch { return null; }
  }

  function safeImageUrl(value) {
    const href = safeUrl(value);
    if (!href || !href.startsWith("https://")) return null;
    try {
      const url = new URL(href);
      const h = url.hostname.toLowerCase();
      if (url.username || url.password || (url.port && url.port !== "443")) return null;
      if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(?:\d+\.){3}\d+$/.test(h) || h.includes(":")) return null;
      return url.href;
    } catch { return null; }
  }

  function safeColor(value) {
    const raw = String(value || "").trim();
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return raw;
    if (/^(?:rgb|hsl)a?\(\s*[\d.%\s,\/]+\)$/i.test(raw) && raw.length <= 42) return raw;
    return null;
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
    return cells.length && cells.every(cell => /^:?-{3,}:?$/.test(cell))
      ? cells.map(cell => cell.startsWith(":") && cell.endsWith(":") ? "center" : cell.endsWith(":") ? "right" : "left")
      : null;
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

  const clip = (s, n = 120) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

  function parseJsonSafe(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || (trimmed[0] !== "[" && trimmed[0] !== "{")) return null;
    try { return JSON.parse(trimmed); } catch { return null; }
  }

  function parseNumber(val) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    const s = String(val || "").trim().replace(/\s/g, "");
    const m = s.match(/^-?\d+(?:[.,]\d+)?/);
    if (!m) return NaN;
    const n = parseFloat(m[0].replace(",", "."));
    return Number.isFinite(n) ? n : NaN;
  }

  function parseKpiBlock(raw) {
    const parsed = parseJsonSafe(raw);
    const items = [];
    if (Array.isArray(parsed)) {
      for (const row of parsed.slice(0, 8)) {
        if (!row || typeof row !== "object") continue;
        const label = clip(row.label || row.title || row.name, 60);
        const value = clip(row.value ?? row.metric ?? "", 40);
        if (label && value) items.push({ label, value, note: clip(row.note || row.detail || row.sub, 90), tone: /^(?:accent|ok|warn)$/.test(row.tone) ? row.tone : "" });
      }
    } else {
      for (const line of String(raw || "").split("\n")) {
        const clean = line.trim().replace(/^[-*•]\s+/, "");
        if (!clean || clean.startsWith("#")) continue;
        const parts = clean.split("|").map(s => s.trim());
        if (parts.length < 2) continue;
        const label = clip(parts[0], 60), value = clip(parts[1], 40), note = clip(parts[2] || "", 90);
        if (label && value) items.push({ label, value, note, tone: "" });
        if (items.length >= 8) break;
      }
    }
    return items.length >= 1 ? { type: "kpi", items } : null;
  }

  function parseChartBlock(raw) {
    const parsed = parseJsonSafe(raw);
    let title = "";
    const items = [];
    if (parsed) {
      title = clip(parsed.title || "", 80);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : Array.isArray(parsed.data) ? parsed.data : [];
      for (const row of list.slice(0, 10)) {
        if (!row || typeof row !== "object") continue;
        const label = clip(row.label || row.name || row.title, 64);
        const value = parseNumber(row.value ?? row.score ?? row.count);
        if (label && Number.isFinite(value) && value >= 0) {
          items.push({ label, value, unit: clip(row.unit || "", 20), note: clip(row.note || "", 80) });
        }
      }
    } else {
      for (const line of String(raw || "").split("\n")) {
        const clean = line.trim();
        if (!clean) continue;
        if (!title && /^#\s+/.test(clean)) { title = clip(clean.replace(/^#+\s*/, ""), 80); continue; }
        const parts = clean.replace(/^[-*•]\s+/, "").split("|").map(s => s.trim());
        if (parts.length < 2) continue;
        const label = clip(parts[0], 64);
        const numMatch = parts[1].match(/^(-?\d+(?:[.,]\d+)?)\s*(.*)$/);
        const value = numMatch ? parseFloat(numMatch[1].replace(",", ".")) : parseNumber(parts[1]);
        const unit = clip(parts[2] || (numMatch ? numMatch[2] : ""), 24);
        if (label && Number.isFinite(value) && value >= 0) items.push({ label, value, unit, note: clip(parts[3] || "", 80) });
        if (items.length >= 10) break;
      }
    }
    return items.length >= 2 ? { type: "chart", title, items } : null;
  }

  function cleanNodeSpec(token) {
    const raw = String(token || "").trim();
    if (!raw) return null;
    const bracket = raw.match(/^([A-Za-z0-9_-]{1,28})\s*[\[\(\{]\s*["']?([^\]\)\}]+?)["']?\s*[\]\)\}]$/);
    if (bracket) return { id: bracket[1], label: clip(bracket[2], 46) };
    const plain = clip(raw.replace(/^["']|["']$/g, ""), 46);
    return plain ? { id: plain.toLowerCase(), label: plain } : null;
  }

  function parseDiagramBlock(raw) {
    const parsed = parseJsonSafe(raw);
    let title = "";
    const nodeMap = new Map();
    const edges = [];
    const addNode = (spec) => {
      if (!spec || !spec.label) return null;
      const key = spec.id;
      if (!nodeMap.has(key)) {
        if (nodeMap.size >= 10) return null;
        nodeMap.set(key, { id: key, label: spec.label, sub: spec.sub || "" });
      } else if (spec.label.length > nodeMap.get(key).label.length && spec.label !== spec.id) {
        nodeMap.get(key).label = spec.label;
      }
      return key;
    };
    if (parsed && typeof parsed === "object") {
      title = clip(parsed.title || "", 80);
      if (Array.isArray(parsed.steps)) {
        let prev = null;
        for (const step of parsed.steps.slice(0, 10)) {
          const label = typeof step === "string" ? clip(step, 46) : clip(step?.label || step?.title, 46);
          const sub = typeof step === "object" ? clip(step?.sub || step?.detail, 42) : "";
          const id = addNode({ id: "s" + nodeMap.size, label, sub });
          if (id && prev) edges.push({ from: prev, to: id, label: "" });
          if (id) prev = id;
        }
      } else if (Array.isArray(parsed.nodes)) {
        for (const n of parsed.nodes.slice(0, 10)) {
          addNode({ id: clip(n.id || n.label, 28), label: clip(n.label || n.id, 46), sub: clip(n.sub || "", 42) });
        }
        for (const e of (Array.isArray(parsed.edges) ? parsed.edges : []).slice(0, 14)) {
          if (nodeMap.has(e.from) && nodeMap.has(e.to)) edges.push({ from: e.from, to: e.to, label: clip(e.label || "", 24) });
        }
      }
    } else {
      const lines = String(raw || "").split("\n");
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("%%")) continue;
        if (!title && /^#\s+/.test(line)) { title = clip(line.replace(/^#+\s*/, ""), 80); continue; }
        if (/^(?:graph|flowchart)\s+(?:LR|RL|TD|TB|BT)\b/i.test(line)) continue;
        if (/^(?:sequenceDiagram|gantt|erDiagram|classDiagram|pie|stateDiagram)\b/i.test(line)) return null;
        // Support chains: A -> B -> C or A -->|etiket| B or A -- etiket --> B
        const normalized = line.replace(/-->\|([^|]+)\|/g, " --$1--> ");
        const segments = normalized.split(/\s*(?:--[^-\n>]+-->|-->|->|→)\s*/);
        const arrowMatches = [...normalized.matchAll(/(?:--([^-\n>]+)-->|-->|->|→)/g)];
        if (segments.length < 2) continue;
        let prev = null;
        for (let idx = 0; idx < segments.length; idx++) {
          const spec = cleanNodeSpec(segments[idx]);
          const id = addNode(spec);
          if (id && prev && edges.length < 14) {
            const edgeLabel = clip(arrowMatches[idx - 1]?.[1] || "", 24);
            edges.push({ from: prev, to: id, label: edgeLabel });
          }
          if (id) prev = id;
        }
      }
    }
    const nodes = [...nodeMap.values()];
    return nodes.length >= 2 && edges.length >= 1 ? { type: "diagram", title, nodes, edges } : null;
  }

  function parsePaletteBlock(raw) {
    const parsed = parseJsonSafe(raw);
    const colors = [];
    const fonts = [];
    if (parsed) {
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.colors) ? parsed.colors : [];
      for (const item of list.slice(0, 8)) {
        const hex = safeColor(typeof item === "string" ? item : (item?.hex || item?.color || item?.value));
        if (hex) colors.push({ hex, role: clip(item?.role || item?.name || hex, 40), usage: clip(item?.usage || item?.note || "", 80) });
      }
      if (Array.isArray(parsed.fonts)) for (const f of parsed.fonts.slice(0, 3)) { const v = clip(f, 50); if (v) fonts.push(v); }
    } else {
      for (const line of String(raw || "").split("\n")) {
        const clean = line.trim().replace(/^[-*•]\s+/, "");
        if (!clean || clean.startsWith("# ")) continue;
        const fontMatch = clean.match(/^(?:font(?:lar)?|tipografi|yazı\s*tipi)\s*[:|]\s*(.+)$/i);
        if (fontMatch) {
          fontMatch[1].split(",").map(s => clip(s, 48)).filter(Boolean).slice(0, 3).forEach(f => fonts.push(f));
          continue;
        }
        const parts = clean.split("|").map(s => s.trim());
        const hex = safeColor(parts[0]);
        if (hex) {
          colors.push({ hex, role: clip(parts[1] || hex, 40), usage: clip(parts[2] || "", 80) });
          if (colors.length >= 8) break;
        }
      }
    }
    return colors.length >= 2 ? { type: "palette", colors, fonts } : null;
  }

  function parseCompareBlock(raw) {
    const items = [];
    for (const line of String(raw || "").split("\n")) {
      const clean = line.trim().replace(/^[-*•]\s+/, "");
      if (!clean || clean.startsWith("#")) continue;
      const parts = clean.split("|").map(s => s.trim());
      if (parts.length < 2) continue;
      items.push({ title: clip(parts[0], 60), pro: clip(parts[1], 140), con: clip(parts[2] || "", 140) });
      if (items.length >= 6) break;
    }
    return items.length >= 2 ? { type: "compare", items } : null;
  }

  function parseVisualBlock(language, code) {
    const lang = String(language || "").trim().toLowerCase().split(/\s+/)[0];
    if (lang === "kpi" || lang === "metrics") return parseKpiBlock(code);
    if (lang === "chart" || lang === "bar" || lang === "bars") return parseChartBlock(code);
    if (lang === "diagram" || lang === "flowchart" || lang === "flow" || lang === "mermaid") return parseDiagramBlock(code);
    if (lang === "palette" || lang === "colors" || lang === "renkler") return parsePaletteBlock(code);
    if (lang === "compare" || lang === "karsilastir") return parseCompareBlock(code);
    return null;
  }

  function createVisualComponents(React) {
    const h = React.createElement;

    function VisualKpi({ items, title }) {
      if (!items?.length) return null;
      return h("section", { className: "gm-vis-card gm-vis-kpi", "aria-label": title || "Özet göstergeler" },
        title && h("header", { className: "gm-vis-head" }, h("span", null, title)),
        h("div", { className: "gm-vis-kpi-grid" },
          items.map((item, i) => h("div", { key: i, className: "gm-vis-kpi-item", "data-tone": item.tone || undefined },
            h("span", { className: "gm-vis-kpi-label" }, item.label),
            h("strong", { className: "gm-vis-kpi-val" }, item.value),
            item.note && h("small", { className: "gm-vis-kpi-note" }, item.note)
          ))
        )
      );
    }

    function VisualChart({ title, items }) {
      if (!items?.length) return null;
      const max = Math.max(...items.map(x => x.value), 1);
      const summaryLabel = (title || "Karşılaştırma grafiği") + ": " + items.map(x => `${x.label} ${x.value}${x.unit ? " " + x.unit : ""}`).join(", ");
      return h("section", { className: "gm-vis-card gm-vis-chart", "aria-label": title || "Karşılaştırma grafiği" },
        h("header", { className: "gm-vis-head" },
          h("span", null, title || "Karşılaştırma grafiği"),
          h("small", null, items.length + " ölçüm")
        ),
        h("div", { className: "gm-vis-bars", role: "img", "aria-label": summaryLabel },
          items.map((item, idx) => {
            const pct = Math.max(4, Math.min(100, Math.round((item.value / max) * 100)));
            const formattedVal = String(item.value) + (item.unit ? (item.unit.startsWith("%") ? "" : " ") + item.unit : "");
            return h("div", { key: idx, className: "gm-vis-bar-row" },
              h("div", { className: "gm-vis-bar-meta" },
                h("span", { className: "gm-vis-bar-label" }, item.label),
                h("strong", { className: "gm-vis-bar-val" }, formattedVal)
              ),
              h("div", { className: "gm-vis-bar-track", "aria-hidden": "true" },
                h("div", { className: "gm-vis-bar-fill", style: { width: pct + "%" }, "data-rank": idx === 0 ? "top" : undefined })
              ),
              item.note && h("small", { className: "gm-vis-bar-note" }, item.note)
            );
          })
        )
      );
    }

    function VisualDiagram({ title, nodes, edges }) {
      if (!nodes?.length) return null;
      const cols = nodes.length <= 3 ? nodes.length : nodes.length === 4 ? 2 : 3;
      const rows = Math.ceil(nodes.length / cols);
      const nodeW = 186, nodeH = 58, gapX = 52, gapY = 44, padX = 20, padY = 20;
      const width = padX * 2 + cols * nodeW + Math.max(0, cols - 1) * gapX;
      const height = padY * 2 + rows * nodeH + Math.max(0, rows - 1) * gapY;
      const pos = new Map();
      nodes.forEach((n, idx) => {
        const r = Math.floor(idx / cols);
        const cInRow = idx % cols;
        // Snake layout on multi-row flows so adjacent steps stay visually close and readable.
        const c = r % 2 === 1 ? (cols - 1 - cInRow) : cInRow;
        const x = padX + c * (nodeW + gapX);
        const y = padY + r * (nodeH + gapY);
        pos.set(n.id, { x, y, cx: x + nodeW / 2, cy: y + nodeH / 2, r, c, idx });
      });
      const markerId = "gm-arr-" + nodes.length + "-" + edges.length;
      const ariaSummary = (title || "Akış diyagramı") + ": " + nodes.map(n => n.label).join(" → ");
      return h("section", { className: "gm-vis-card gm-vis-diagram", "aria-label": title || "Akış diyagramı" },
        h("header", { className: "gm-vis-head" },
          h("span", null, title || "Akış ve mimari diyagramı"),
          h("small", null, nodes.length + " adım")
        ),
        h("div", { className: "gm-vis-diagram-scroll", tabIndex: 0, role: "region", "aria-label": ariaSummary },
          h("svg", {
            className: "gm-vis-svg",
            viewBox: `0 0 ${width} ${height}`,
            role: "img",
            "aria-label": ariaSummary,
            style: { minWidth: Math.min(width, 520) + "px" }
          },
            h("defs", null,
              h("marker", { id: markerId, viewBox: "0 0 10 10", refX: "8.5", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" },
                h("path", { d: "M 1 1.5 L 8.5 5 L 1 8.5 z", fill: "currentColor", className: "gm-vis-edge-head" })
              )
            ),
            edges.map((e, i) => {
              const a = pos.get(e.from), b = pos.get(e.to);
              if (!a || !b) return null;
              let d = "", lx = (a.cx + b.cx) / 2, ly = (a.cy + b.cy) / 2;
              if (a.r === b.r) {
                const leftToRight = b.cx >= a.cx;
                const x1 = leftToRight ? a.x + nodeW : a.x;
                const x2 = leftToRight ? b.x - 4 : b.x + nodeW + 4;
                d = `M ${x1} ${a.cy} L ${x2} ${b.cy}`;
                ly = a.cy - 8;
              } else {
                const x1 = a.cx, y1 = a.y + nodeH;
                const x2 = b.cx, y2 = b.y - 4;
                const midY = (y1 + y2) / 2;
                d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
                lx = (x1 + x2) / 2;
                ly = midY - 4;
              }
              return h("g", { key: "e" + i, className: "gm-vis-edge" },
                h("path", { d, fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", markerEnd: `url(#${markerId})` }),
                e.label && h("text", { x: lx, y: ly, textAnchor: "middle", className: "gm-vis-edge-label" }, e.label)
              );
            }),
            nodes.map((n, idx) => {
              const p = pos.get(n.id);
              const label = n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label;
              const sub = n.sub && n.sub.length > 26 ? n.sub.slice(0, 25) + "…" : n.sub;
              return h("g", { key: n.id, className: "gm-vis-node", "data-first": idx === 0 ? "true" : undefined },
                h("rect", { x: p.x, y: p.y, width: nodeW, height: nodeH, rx: "12", className: "gm-vis-node-box" }),
                h("circle", { cx: p.x + 18, cy: p.y + (sub ? 22 : nodeH / 2), r: "9", className: "gm-vis-node-badge" }),
                h("text", { x: p.x + 18, y: p.y + (sub ? 25.5 : nodeH / 2 + 3.5), textAnchor: "middle", className: "gm-vis-node-num" }, String(idx + 1)),
                h("text", { x: p.x + 34, y: p.y + (sub ? 26 : nodeH / 2 + 4), className: "gm-vis-node-title" }, label),
                sub && h("text", { x: p.x + 34, y: p.y + 43, className: "gm-vis-node-sub" }, sub)
              );
            })
          )
        )
      );
    }

    function VisualPalette({ colors, fonts, title }) {
      const [copied, setCopied] = React.useState("");
      if (!colors?.length) return null;
      async function copyHex(hex) {
        try {
          if (root.navigator?.clipboard?.writeText) {
            await root.navigator.clipboard.writeText(hex);
            setCopied(hex);
            setTimeout(() => setCopied(prev => prev === hex ? "" : prev), 1800);
          }
        } catch {}
      }
      return h("section", { className: "gm-vis-card gm-vis-palette", "aria-label": title || "Renk paleti ve tipografi" },
        h("header", { className: "gm-vis-head" },
          h("span", null, title || "Renk paleti"),
          fonts?.length ? h("small", null, fonts.join(" · ")) : h("small", null, colors.length + " renk")
        ),
        h("div", { className: "gm-vis-swatch-grid" },
          colors.map((c, idx) => h("button", {
            key: c.hex + idx,
            type: "button",
            className: "gm-vis-swatch",
            onClick: () => copyHex(c.hex),
            "aria-label": `${c.role || c.hex} rengini kopyala (${c.hex})`
          },
            h("span", { className: "gm-vis-swatch-chip", style: { backgroundColor: c.hex }, "aria-hidden": "true" }),
            h("span", { className: "gm-vis-swatch-info" },
              h("b", null, c.role || c.hex),
              h("code", null, copied === c.hex ? "Kopyalandı" : c.hex),
              c.usage && h("small", null, c.usage)
            )
          ))
        ),
        fonts?.length > 0 && h("div", { className: "gm-vis-fonts" },
          fonts.map((font, idx) => h("span", { key: font + idx, className: "gm-vis-font-pill" },
            h("span", { className: "gm-vis-font-sample", style: { fontFamily: font + ", system-ui, sans-serif" } }, "Aa"),
            h("span", null, font)
          ))
        )
      );
    }

    function VisualCompare({ items }) {
      if (!items?.length) return null;
      return h("section", { className: "gm-vis-card gm-vis-compare", "aria-label": "Karşılaştırma kartları" },
        h("div", { className: "gm-vis-compare-grid" },
          items.map((item, idx) => h("article", { key: idx, className: "gm-vis-compare-item" },
            h("strong", null, item.title),
            h("p", { className: "gm-vis-compare-pro" }, item.pro),
            item.con && h("p", { className: "gm-vis-compare-con" }, item.con)
          ))
        )
      );
    }

    function SafeFigure({ src, alt }) {
      const [broken, setBroken] = React.useState(false);
      if (broken) {
        return h("a", { href: src, target: "_blank", rel: "noopener noreferrer", className: "gm-vis-img-fallback" }, alt || "Görseli aç");
      }
      return h("figure", { className: "gm-vis-figure" },
        h("img", { src, alt: alt || "Görsel", loading: "lazy", referrerPolicy: "no-referrer", onError: () => setBroken(true) }),
        alt && h("figcaption", null, alt)
      );
    }

    return { VisualKpi, VisualChart, VisualDiagram, VisualPalette, VisualCompare, SafeFigure };
  }

  function createReply(React) {
    const h = React.createElement;
    const { VisualKpi, VisualChart, VisualDiagram, VisualPalette, VisualCompare, SafeFigure } = createVisualComponents(React);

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
        if (char === "!" && source[i + 1] === "[") {
          const img = linkAt(source, i + 1);
          const safeSrc = img && safeImageUrl(img.href);
          if (safeSrc) {
            flush();
            result.push(h(SafeFigure, { key: result.length, src: safeSrc, alt: clip(img.label, 140) }));
            i = img.end;
            continue;
          }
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
        h("div", { className: "conversation-code-bar" },
          h("span", null, language || "Kod"),
          h("button", { type: "button", onClick: copy, "aria-label": "Kodu kopyala" }, copyState === "copied" ? "Kopyalandı" : "Kopyala")),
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
          const lang = opened[2].trim().slice(0, 80);
          const body = code.join("\n");
          const visual = parseVisualBlock(lang, body);
          if (visual) {
            if (visual.type === "kpi") result.push(h(VisualKpi, { key: result.length, items: visual.items }));
            else if (visual.type === "chart") result.push(h(VisualChart, { key: result.length, title: visual.title, items: visual.items }));
            else if (visual.type === "diagram") result.push(h(VisualDiagram, { key: result.length, title: visual.title, nodes: visual.nodes, edges: visual.edges }));
            else if (visual.type === "palette") result.push(h(VisualPalette, { key: result.length, colors: visual.colors, fonts: visual.fonts }));
            else if (visual.type === "compare") result.push(h(VisualCompare, { key: result.length, items: visual.items }));
            continue;
          }
          result.push(h(CodeBlock, { key: result.length, code: body, language: lang })); continue;
        }
        const title = heading(line);
        if (title) { result.push(h("h" + title[1].length, { key: result.length }, ...inline(title[2]))); i++; continue; }
        if (/^ {0,3}(?:---+|___+|\*\*\*+)\s*$/.test(line)) { result.push(h("hr", { key: result.length })); i++; continue; }
        const align = line.includes("|") && tableDivider(lines[i + 1]);
        if (align && splitRow(line).length === align.length) {
          const headers = splitRow(line), rows = []; i += 2;
          while (i < lines.length && lines[i].trim() && lines[i].includes("|")) rows.push(splitRow(lines[i++]));
          const headerCells = headers.map((cell, col) => h("th", { key: col, scope: "col", style: { textAlign: align[col] } }, ...inline(cell)));
          const bodyRows = rows.map((row, index) => h("tr", { key: index }, headers.map((hdr, col) =>
            col === 0
              ? h("th", { key: col, scope: "row", style: { textAlign: align[col] } }, ...inline(row[col] || ""))
              : h("td", { key: col, "data-label": clip(hdr, 48), style: { textAlign: align[col] } }, ...inline(row[col] || ""))
          )));
          const table = h("table", null, h("thead", null, h("tr", null, headerCells)), h("tbody", null, bodyRows));
          result.push(h("div", { className: "conversation-table", key: result.length, tabIndex: 0, role: "region", "aria-label": "Karşılaştırma tablosu" }, table)); continue;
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

  root.GM_CONVERSATION_FORMAT = Object.freeze({ createReply, createVisualComponents, parseVisualBlock, safeUrl, safeImageUrl, safeColor });
})(typeof window === "undefined" ? globalThis : window);
