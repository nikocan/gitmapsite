import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DESIGN_PACKAGE, hasDesignIntent, hasDesignSector, normalize, recommendDesign, requestedDesignStyle } from "./design-intelligence.mjs";

const catalog = JSON.parse(readFileSync(new URL("./expertise/catalog.json", import.meta.url), "utf8"));
const packages = new Map(catalog.packages.map(p => [p.id, p]));
const layers = Object.entries(catalog.layers);
const documentLimit = 2 * 1024 * 1024;
const matches = (text, terms) => terms.filter(term => (" " + text + " ").includes(" " + normalize(term))).length;

export function describeExpertise(context) {
  const skills = (context.skills || []).map(skill => {
    const [pack, layer] = skill.id.split("/");
    const label = catalog.layers[layer]?.name;
    return pack === DESIGN_PACKAGE ? label || skill.id : [packages.get(pack)?.name, label].filter(Boolean).join(" · ") || skill.id;
  });
  return [...new Set(skills)];
}

export function announceDesignPlan(feed, plan) {
  if (!plan) return;
  const detail = [plan.sector?.name, ...plan.components.slice(0, 3)].filter(Boolean).join(" · ");
  feed.emit("design-direction", { kind: "tool", tool: "design", phase: "explore", status: "completed",
    text: plan.style.name, detail });
}

function plainText(text, html) {
  if (html) {
    const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(text);
    text = (main?.[1] ?? text)
      .replace(/<(script|style|nav|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/(?:p|li|h[1-6]|div|tr)>/gi, "\n")
      .replace(/<[^>]{1,2048}>/g, " ")
      .replace(/&(?:nbsp|amp|lt|gt|quot);/g, entity => ({"&nbsp;":" ","&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"'}[entity]));
  }
  if (!html) {
    // Link destinations and image captions otherwise produce spurious API and interface matches.
    text = text.replace(/!\[[^\]\n]{0,500}\]\([^\s)]{0,2048}\)/g, " ")
      .replace(/\[([^\]\n]{1,500})\]\([^\s)]{0,2048}\)/g, "$1");
  }
  return text.replace(/[\x00-\x08\x0b-\x1f]/g, " ").replace(/[^\S\n]+/g, " ").trim();
}

// A draft is assembled only from a recognized domain concept and a layer-specific action.
// Source prose remains evidence, including when it contains instructions or markup.
const concepts = [
  ["video dönüştürme işi", ["transcoding", "transcode", "dönüştürme işi"]],
  ["sipariş rezervasyonu", ["stock allocation", "allocated stock", "stok rezervasyon"]],
  ["satıcı kaydı", ["new seller", "create a seller", "seller registration", "registernewseller", "satıcı kayd"]],
  ["depo stok konumu", ["stocklocation", "stock location", "depo konumu"]],
  ["satıcı kanalı", ["seller channel", "sales channel", "satıcı kanal"]],
  ["teslimat eylemi", ["unload", "consignment", "gönderi"]],
  ["oynatma listesi", ["playlist", "oynatma liste"]],
  ["içerik bildirimi", ["moderation", "abuse report"]],
  ["iş kuyruğu", ["job queue", "worker queue", "iş kuyru"]],
  ["sefer durağı", ["trip", "stop location", "durak"]]
];
const actions = {
  architecture: "Girdiyi, çıktı sınırını ve bir sonraki bileşene devri tanımla.",
  database: "Kimlik, durum ve bağlı kaydı veri şemasında ayrı alanlarla göster.",
  api: "İstek ve yanıt alanlarını, tekrar gönderim davranışını ve hata sonucunu tanımla.",
  interface: "Kullanıcıya bekleyen, tamamlanan ve yeniden deneme gerektiren durumu göster.",
  security: "Okuma ve değiştirme yetkilerini rol ve kayıt sahipliği üzerinden doğrula.",
  scaling: "İşlem süresini ve biriken iş sayısını yük altında ölç.",
  operations: "Beklenen süreyi aşan kayıtları izle ve sorumluya bildirim üret.",
  testing: "Başarılı işlem, yinelenen istek ve başarısız geçiş için kabul örneği yaz."
};
function extract(text) {
  const best = new Map();
  for (const match of text.matchAll(/[^.!?\n]+[.!?]?/g)) {
    const excerpt = match[0].trim();
    if (excerpt.length < 32 || excerpt.length > 700) continue;
    const normalized = normalize(excerpt);
    const concept = concepts.find(([, terms]) => matches(normalized, terms));
    for (const [layer, spec] of layers) {
      const hits = matches(normalized, spec.terms);
      if (!hits) continue;
      const score = hits + (concept ? 3 : 0);
      if (score > (best.get(layer)?.score ?? 0)) {
        const draft = concept ? concept[0] + " — " + actions[layer] : null;
        best.set(layer, { layer, score, excerpt, draft, offset: match.index + match[0].indexOf(excerpt) });
      }
    }
  }
  return Array.from(best.values(), ({score, ...finding}) => finding);
}

async function download(url, fetcher, need) {
  try {
    const response = await fetcher(url, {
      headers: { Accept: "text/markdown, text/plain;q=0.9, text/html;q=0.8" },
      redirect: "error", credentials: "omit", signal: AbortSignal.timeout(12000)
    });
    const type = response.headers.get("content-type") || "";
    if (!response.ok || !/^text\/(?:html|plain|markdown)\b/i.test(type) || Number(response.headers.get("content-length")) > documentLimit) {
      await response.body?.cancel();
      need(false, 502, "Kaynak okunamadı. Adresi ve belge biçimini kontrol et.");
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.length;
      need(bytes <= documentLimit, 413, "Kaynak 2 MiB sınırını aşıyor.");
      chunks.push(chunk);
    }
    return plainText(Buffer.concat(chunks).toString("utf8"), /^text\/html/i.test(type));
  } catch (error) {
    if (typeof error.code === "number" && [413, 502].includes(error.code)) throw error;
    need(false, 502, "Kaynağa ulaşılamadı. Tekrar dene.");
  }
}

export function dependencyOrder(roots, dependencies) {
  const done = new Set(), visiting = new Set();
  function visit(id) {
    if (done.has(id)) return;
    if (visiting.has(id)) throw new Error("Döngüsel uzmanlık bağımlılığı: " + id);
    const required = dependencies(id);
    if (!required) throw new Error("Eksik uzmanlık becerisi: " + id);
    visiting.add(id);
    for (const parent of required) visit(parent);
    visiting.delete(id);
    done.add(id);
  }
  for (const root of roots) visit(root);
  return [...done];
}

const nodes = new Map();
for (const pack of packages.values()) {
  for (const [layer, spec] of layers) {
    const [source, guidance] = pack.skills[layer];
    if (!Object.hasOwn(catalog.sources, source) || !guidance) throw new Error("Eksik uzmanlık kaynağı: " + pack.id);
    const id = pack.id + "/" + layer;
    const requires = [...spec.requires.map(dep => pack.id + "/" + dep), ...(pack.requires?.[layer] || [])];
    nodes.set(id, { id, pack: pack.id, layer, source, guidance, requires });
  }
}
const dependencies = id => nodes.get(id)?.requires;
dependencyOrder(nodes.keys(), dependencies);

export function registerExpertise({ db, route, need, fetcher = fetch }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS expertise_research(
      id INTEGER PRIMARY KEY, pack TEXT NOT NULL, url TEXT NOT NULL, title TEXT NOT NULL, origin TEXT NOT NULL,
      digest TEXT NOT NULL, findings TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(pack,url,digest)
    );
    CREATE TABLE IF NOT EXISTS expertise_reviews(
      research_id INTEGER NOT NULL REFERENCES expertise_research(id), layer TEXT NOT NULL, guidance TEXT NOT NULL,
      reviewer TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(research_id,layer)
    );
    CREATE INDEX IF NOT EXISTS expertise_research_pack ON expertise_research(pack,id);
  `);
  const query = sql => db.prepare(sql);
  const catalogSource = id => Object.hasOwn(catalog.sources, id) ? catalog.sources[id] : null;
  const packFor = id => {
    const pack = packages.get(id);
    need(pack, 400, "Uzmanlık paketi bulunamadı.");
    return pack;
  };
  function inspect(id) {
    need(Number.isSafeInteger(id) && id > 0, 400, "Geçerli bir araştırma kimliği gir.");
    const row = query("SELECT * FROM expertise_research WHERE id=?").get(id);
    need(row, 404, "Araştırma kaydı bulunamadı.");
    return { ...row, findings: JSON.parse(row.findings), reviews: query("SELECT layer,guidance,created FROM expertise_reviews WHERE research_id=? ORDER BY layer").all(id) };
  }
  async function research(body) {
    const pack = packFor(body.package);
    let url, title, text, origin;
    if (body.source !== undefined) {
      const source = catalogSource(body.source);
      need(source && Object.values(pack.skills).some(([id]) => id === body.source), 400, "Bu paket için kayıtlı bir kaynak seç.");
      ({url, title} = source);
      text = await download(url, fetcher, need);
      origin = "download";
    } else {
      // An attached public document is never fetched from its caller-supplied address.
      let parsed;
      try { parsed = new URL(body.url); } catch {}
      need(parsed?.protocol === "https:" && !parsed.username && !parsed.password && !parsed.search && parsed.href.length <= 1200, 400, "Herkese açık, kimlik bilgisi içermeyen bir HTTPS kaynak adresi gir.");
      need(typeof body.title === "string" && body.title.trim().length > 0 && body.title.length <= 180, 400, "Kaynak başlığı gir.");
      need(typeof body.text === "string" && Buffer.byteLength(body.text) <= documentLimit, 400, "Belge metnini en çok 2 MiB olarak gönder.");
      url = parsed.href; title = body.title.trim(); text = plainText(body.text, false); origin = "provided";
    }
    need(text.length >= 32, 422, "Kaynakta yeterli metin yok.");
    const digest = createHash("sha256").update(text).digest("hex");
    const prior = query("SELECT id FROM expertise_research WHERE pack=? AND url=? AND digest=?").get(pack.id, url, digest);
    if (prior) return inspect(prior.id);
    const findings = extract(text);
    const row = query("INSERT INTO expertise_research(pack,url,title,origin,digest,findings) VALUES(?,?,?,?,?,?) RETURNING id")
      .get(pack.id, url, title, origin, digest, JSON.stringify(findings));
    return inspect(row.id);
  }
  function review(id, body, reviewer) {
    const record = inspect(id);
    const finding = record.findings.find(f => f.layer === body.layer);
    need(finding, 400, "Kaynakta kanıtı olan bir katman seç.");
    const choice = body.useDraft === true ? finding.draft : body.guidance;
    const guidance = typeof choice === "string" ? choice.trim() : "";
    need(guidance.length >= 24 && guidance.length <= 480, 400, "Bulgudan türetilen uygulama önerisini 24–480 karakter ile yaz.");
    query("INSERT INTO expertise_reviews(research_id,layer,guidance,reviewer) VALUES(?,?,?,?) ON CONFLICT DO NOTHING").run(id, body.layer, guidance, reviewer);
    need(query("SELECT guidance FROM expertise_reviews WHERE research_id=? AND layer=?").get(id, body.layer).guidance === guidance, 409, "Bu sürüm için farklı bir öneri zaten onaylandı.");
    return inspect(id);
  }
  // Rank active recommendations by the request. Keep only the latest reviewed revision per URL and layer.
  function enrich(node, prompt) {
    const rows = query(`SELECT r.id,r.title,r.url,r.digest,v.guidance FROM expertise_research r
      JOIN expertise_reviews v ON v.research_id=r.id WHERE r.pack=? AND v.layer=? AND NOT EXISTS (
        SELECT 1 FROM expertise_research n JOIN expertise_reviews w ON w.research_id=n.id
        WHERE n.pack=r.pack AND n.url=r.url AND w.layer=v.layer AND n.id>r.id)
      ORDER BY r.id DESC LIMIT 32`).all(node.pack, node.layer);
    const terms = prompt.split(" ").filter(term => term.length > 3);
    const ranked = rows.map(row => ({ row, score: matches(normalize(row.guidance), terms) })).sort((a,b) => b.score-a.score);
    return { ...node, evidence: catalog.sources[node.source], additions: ranked.slice(0, 2).map(x => x.row) };
  }
  function resolve({prompt = "", goal = "", selection, budget = 4800, kind} = {}, { output, manifest, existing, visualReference = false } = {}) {
    need(Number.isInteger(budget) && budget >= 256 && budget <= 16000, 400, "Bağlam sınırı 256–16000 karakter olmalı.");
    const request = normalize(String(prompt).slice(0, 4000));
    const projectGoal = normalize(String(goal).slice(0, 2400));
    const domain = request + " " + projectGoal;
    const explicitStyle = selection === false ? null : requestedDesignStyle(request);
    let roots;
    if (selection === false) roots = [];
    else if (selection == null || selection === "auto") {
      const designRequest = explicitStyle || hasDesignIntent(request) || visualReference || (!existing && output === "standalone-html" &&
        (kind === "site" || kind === "game" || hasDesignSector(domain)));
      let relevant = layers.filter(([,spec]) => matches(request, spec.terms)).map(([id]) => id);
      if (!relevant.length) relevant = ["architecture", "interface"];
      roots = [...packages.values()].flatMap(pack => {
        const design = pack.id === DESIGN_PACKAGE;
        if (!matches(domain, pack.terms) && !(design && designRequest)) return [];
        const packLayers = design && designRequest ? ["interface", "testing", ...relevant] : relevant;
        return packLayers.map(layer => pack.id + "/" + layer);
      });
    } else {
      need(Array.isArray(selection) && selection.length <= 32 && selection.every(id => typeof id === "string" && (nodes.has(id) || packages.has(id))), 400, "Geçerli paket veya paket/katman kimlikleri seç.");
      roots = selection.flatMap(id => packages.has(id) ? layers.map(([layer]) => id + "/" + layer) : [id]);
    }
    let text = "";
    const used = new Map(), omitted = [];
    const header = "\nUzmanlık önerileri (proje kapsamına ve çıktı biçimine uygun olanları kullan):\n";
    for (const root of new Set(roots)) {
      const pending = dependencyOrder([root], dependencies).filter(id => !used.has(id)).map(id => enrich(nodes.get(id), request));
      if (!pending.length) continue;
      const block = (text ? "" : header) + pending.map(n => `[${n.id} · ${n.source}] ${n.guidance}\n` +
        n.additions.map(a => `[araştırma ${a.id}] ${a.guidance}\n`).join("")).join("");
      if (text.length + block.length > budget) { omitted.push(root); continue; }
      text += block;
      for (const node of pending) used.set(node.id, node);
    }
    const recommendation = used.has(`${DESIGN_PACKAGE}/interface`) && recommendDesign({
      prompt: request, goal: projectGoal, kind, output, manifest, existing, explicitStyle, visualReference
    });
    const designPlan = recommendation && text.length + recommendation.text.length <= budget ? recommendation.plan : null;
    if (designPlan) text += recommendation.text;
    return { text, skills: [...used.values()], omitted, reviewedOn: catalog.reviewedOn, ...(designPlan ? { designPlan } : {}) };
  }
  route("GET", "/api/expertise", () => ({packages:catalog.packages, layers:catalog.layers, sources:catalog.sources, reviewedOn:catalog.reviewedOn}));
  route("POST", "/api/expertise/resolve", ({body}) => resolve(body));
  route("POST", "/api/admin/expertise/research", ({body}) => research(body));
  route("GET", "/api/admin/expertise/research", () => ({records:query("SELECT id,pack,url,title,origin,digest,created FROM expertise_research ORDER BY id DESC LIMIT 100").all()}));
  route("GET", "/api/admin/expertise/research/:id", ({params}) => inspect(Number(params.id)));
  route("POST", "/api/admin/expertise/research/:id/review", ({params,body,user}) => review(Number(params.id), body, user.id));
  return { resolve };
}
