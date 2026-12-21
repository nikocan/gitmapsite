// Gitmapp — Oti salt okunur kod/şema kanıt toplama, proje sağlık denetimi ve kalıcı yol haritası (v9.52.25)
// Yalnız Node.js yerleşik modülleri; dış bağımlılık yok. Gizli dosya/anahtar değerleri asla okunmaz.

const REPO_RE = /^([A-Za-z0-9](?:[A-Za-z0-9._-]{0,38}))\/([A-Za-z0-9._-]{1,100})$/;
const SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]{1,120}$/;
const CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_TREE_ITEMS = 600;
const MAX_FILES_TO_READ = 4;
const MAX_FILE_BYTES = 12000;
const MAX_TOTAL_SNIPPET_CHARS = 7000;
const MAX_FINDINGS = 8;
const MAX_PHASES = 6;

const SECRET_FILE_RE = /(?:^|\/)(?:\.env(?!\.(?:example|sample|template)$)(?:\..*)?|.*\.(?:pem|key|p12|pfx|crt|keystore|jks)|id_(?:rsa|ed25519|ecdsa)|credentials\.json|secrets?\.(?:json|ya?ml|toml))$/i;
const SAFE_ENV_TEMPLATE_RE = /(?:^|\/)\.env\.(?:example|sample|template)$/i;
const BINARY_EXT_RE = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|mp[34]|wav|ogg|webm|pdf|zip|tar|gz|lock|sqlite3?|db|wasm|map)$/i;

const DEMO_AUTH_PATH_RE = /(?:test[-_]?login|demo[-_]?auth|demo[-_]?login|mock[-_]?auth|seed[-_]?admin|bypass[-_]?auth)/i;
const MOCK_CATALOG_PATH_RE = /(?:^|\/)(?:catalog|mock[-_]?data|sample[-_]?data|seed[-_]?data|fake[-_]?data|dummy[-_]?data)\.(?:[cm]?[jt]sx?|json)$/i;
const DB_SCHEMA_PATH_RE = /(?:drizzle\/migrations\/|supabase\/migrations\/|prisma\/schema\.prisma|schema\.sql|migrations\/.*\.sql)/i;
const BACKUP_CRON_PATH_RE = /(?:backup|pg_dump|cron|crontab|nightly|yedek)/i;
const WORKFLOW_PATH_RE = /^\.github\/workflows\/.+\.ya?ml$/i;
const FLEET_CONFIG_RE = /(?:GITMAPP_FLEET_TOKEN|GITMAPP_HUB_URL|gitmapp[-_]?signal)/i;
const ROUTE_FILE_RE = /^(?:src\/routes|app|pages|src\/pages)\/([^.]+\.(?:[jt]sx?|vue|svelte|astro|html))$/i;

const RISKY_APPROVAL_RE = /(?:yay[ıi]n|deploy|birle[şs]tir|merge|veritaban|migration|sql|pg_dump|[öo]deme|payment|iyzico|stripe|g[üu]venlik|auth|giri[şs]|personel|yetki|izin|silme|delete)/i;

const evidenceCache = new Map();

export function resetEvidenceCache() {
  evidenceCache.clear();
}

export function normalizeRepoName(raw) {
  let s = String(raw || "").trim();
  if (!s) return "";
  s = s.replace(/^https?:\/\/(?:www\.)?github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");
  const m = REPO_RE.exec(s);
  if (!m) return "";
  const owner = m[1];
  const repo = m[2];
  if (owner === "." || owner === ".." || repo === "." || repo === "..") return "";
  return `${owner}/${repo}`;
}

export function isSafeRepoPath(filePath) {
  const p = String(filePath || "").trim().replace(/^\/+/, "");
  if (!p || p.length > 260) return false;
  if (p.includes("\0") || p.includes("\\") || p.startsWith("/")) return false;
  const segs = p.split("/");
  if (segs.some(seg => !seg || seg === "." || seg === "..")) return false;
  if (SECRET_FILE_RE.test(p)) return false;
  if (BINARY_EXT_RE.test(p)) return false;
  return true;
}

export function isSecretFilePath(filePath) {
  return SECRET_FILE_RE.test(String(filePath || "").trim());
}

function clip(value, maxLen) {
  const s = String(value ?? "").replace(/\s+/g, " ").trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function extractEnvKeyNames(content) {
  const keys = [];
  const seen = new Set();
  for (const line of String(content || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = /^([A-Z][A-Z0-9_]{2,60})\s*=/.exec(trimmed);
    if (m && !seen.has(m[1])) {
      seen.add(m[1]);
      keys.push(m[1]);
    }
    if (keys.length >= 24) break;
  }
  return keys;
}

function sanitizeCodeSnippet(content, filePath) {
  if (SAFE_ENV_TEMPLATE_RE.test(filePath)) {
    const keys = extractEnvKeyNames(content);
    return keys.length ? `Ortam değişken adları (değerler okunmaz): ${keys.join(", ")}` : "";
  }
  return String(content || "")
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1[GİZLENDİ]")
    .replace(/((?:api[-_]?key|secret|token|password|passwd|şifre)\s*[:=]\s*["'`])([^"'`\r\n]{6,})(["'`])/gi, "$1[GİZLENDİ]$3")
    .slice(0, MAX_FILE_BYTES);
}

function extractRoutesFromPaths(paths) {
  const routes = [];
  const seen = new Set();
  for (const p of paths) {
    const m = ROUTE_FILE_RE.exec(p);
    if (!m) continue;
    let route = "/" + m[1]
      .replace(/\.(?:[jt]sx?|vue|svelte|astro|html)$/i, "")
      .replace(/(?:^|\/)index$/i, "")
      .replace(/\[([^\]]+)\]/g, ":$1")
      .replace(/\$([A-Za-z0-9_]+)/g, "$$$1");
    route = route.replace(/\/+/g, "/") || "/";
    if (seen.has(route)) continue;
    seen.add(route);
    routes.push(route);
    if (routes.length >= 20) break;
  }
  return routes;
}

function extractTableNamesFromSql(snippets) {
  const tables = [];
  const seen = new Set();
  const re = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`]?[a-zA-Z_][a-zA-Z0-9_]*["`]?\.)?["`]?([a-zA-Z_][a-zA-Z0-9_]*)["`]?/gi;
  for (const snip of snippets) {
    let m;
    while ((m = re.exec(snip.content || "")) !== null) {
      const name = m[1];
      if (!seen.has(name) && name.length >= 2 && name.length <= 64) {
        seen.add(name);
        tables.push(name);
      }
      if (tables.length >= 24) return tables;
    }
  }
  return tables;
}

function extractMentionedFiles(query, treePaths) {
  const q = String(query || "").toLowerCase();
  if (!q) return [];
  const scored = [];
  const tokens = [...new Set(q.match(/[a-z0-9_.-]{3,60}/g) || [])];
  for (const p of treePaths) {
    if (!isSafeRepoPath(p)) continue;
    const lp = p.toLowerCase();
    const base = lp.slice(lp.lastIndexOf("/") + 1);
    let score = 0;
    if (q.includes(lp)) score += 20;
    else if (base.length >= 4 && q.includes(base)) score += 14;
    for (const tok of tokens) {
      if (tok.length < 4) continue;
      if (base.includes(tok)) score += 5;
      else if (lp.includes(tok)) score += 2;
    }
    if (score > 0) scored.push({ path: p, score });
  }
  scored.sort((a, b) => b.score - a.score || a.path.length - b.path.length);
  return scored.slice(0, MAX_FILES_TO_READ).map(s => s.path);
}

function choosePriorityFiles(treePaths, query = "") {
  const chosen = [];
  const add = (p) => {
    if (!p || chosen.length >= MAX_FILES_TO_READ || chosen.includes(p)) return;
    if (!isSafeRepoPath(p)) return;
    chosen.push(p);
  };
  for (const p of extractMentionedFiles(query, treePaths)) add(p);
  for (const p of treePaths) {
    if (DEMO_AUTH_PATH_RE.test(p)) add(p);
  }
  for (const p of treePaths) {
    if (SAFE_ENV_TEMPLATE_RE.test(p)) add(p);
  }
  for (const p of treePaths) {
    if (MOCK_CATALOG_PATH_RE.test(p)) add(p);
  }
  for (const p of treePaths) {
    if (p === "package.json" || p === "README.md") add(p);
  }
  for (const p of treePaths) {
    if (DB_SCHEMA_PATH_RE.test(p)) add(p);
  }
  return chosen;
}

export function auditRepoSignals({ repo = "", branch = "main", paths = [], snippets = [] } = {}) {
  const findings = [];
  const envKeysSet = new Set();
  const routes = extractRoutesFromPaths(paths);
  const tables = extractTableNamesFromSql(snippets);
  const allText = snippets.map(s => `${s.path}\n${s.content}`).join("\n");

  for (const s of snippets) {
    if (SAFE_ENV_TEMPLATE_RE.test(s.path)) {
      const list = Array.isArray(s.envKeys) ? s.envKeys : extractEnvKeyNames(s.raw || s.content);
      for (const k of list) envKeysSet.add(k);
    } else {
      const refMatches = String(s.content || "").matchAll(/process\.env\.([A-Z][A-Z0-9_]{2,60})|\b(GITMAPP_FLEET_TOKEN|GITMAPP_HUB_URL)\b/g);
      for (const m of refMatches) envKeysSet.add(m[1] || m[2]);
    }
  }

  const demoAuthFiles = paths.filter(p => DEMO_AUTH_PATH_RE.test(p));
  if (demoAuthFiles.length > 0) {
    findings.push({
      id: "demo_auth",
      severity: "critical",
      category: "security",
      title: "Demo veya test giriş dosyası mevcut",
      evidence: demoAuthFiles.slice(0, 3).join(", "),
      phaseHint: "Aşama 1 — Güvenlik ve gerçek personel girişi"
    });
  }

  const riskyPassSnippet = snippets.find(s => /password\s*[:=]\s*["'`]\[GİZLENDİ\]["'`]|sabit\s+şifre|hardcoded/i.test(s.content || "") && !/test\.mjs|spec\./i.test(s.path));
  if (riskyPassSnippet && !demoAuthFiles.length) {
    findings.push({
      id: "hardcoded_secret_pattern",
      severity: "critical",
      category: "security",
      title: "Kaynak dosyada sabit şifre veya anahtar kalıbı görüldü",
      evidence: riskyPassSnippet.path,
      phaseHint: "Aşama 1 — Güvenlik temizliği"
    });
  }

  const dbFiles = paths.filter(p => DB_SCHEMA_PATH_RE.test(p));
  const mockCatalogFiles = paths.filter(p => MOCK_CATALOG_PATH_RE.test(p));
  if (mockCatalogFiles.length > 0 && dbFiles.length > 0) {
    findings.push({
      id: "static_catalog_with_db",
      severity: "high",
      category: "data",
      title: "Veritabanı göçleri var ancak sabit katalog/örnek veri dosyası da bulunuyor",
      evidence: `${mockCatalogFiles.slice(0, 2).join(", ")} + ${dbFiles.length} şema/göç dosyası`,
      phaseHint: "Aşama 1 — Canlı veri bağlantısı"
    });
  } else if (mockCatalogFiles.length > 0) {
    findings.push({
      id: "static_catalog_only",
      severity: "medium",
      category: "data",
      title: "Sabit katalog veya örnek veri dosyası tespit edildi",
      evidence: mockCatalogFiles.slice(0, 3).join(", "),
      phaseHint: "Aşama 1 — Canlı veri kaynağına geçiş"
    });
  }

  const hasBackupSignal = paths.some(p => BACKUP_CRON_PATH_RE.test(p)) || /pg_dump|mysqldump|backup[-_]?cron/i.test(allText);
  if (dbFiles.length > 0 && !hasBackupSignal) {
    findings.push({
      id: "missing_backup_cron",
      severity: "high",
      category: "ops",
      title: "Veritabanı dosyaları var fakat otomatik yedekleme (cron/pg_dump) izi görülmedi",
      evidence: `${dbFiles.slice(0, 2).join(", ")}`,
      phaseHint: "Aşama 1 — Otomatik yedekleme"
    });
  }

  const hasWorkflows = paths.some(p => WORKFLOW_PATH_RE.test(p));
  const hasFleetSignal = FLEET_CONFIG_RE.test(allText) || paths.some(p => /gitmapp[-_]?signal/i.test(p)) || envKeysSet.has("GITMAPP_FLEET_TOKEN");
  if (!hasFleetSignal && (dbFiles.length > 0 || hasWorkflows)) {
    findings.push({
      id: "missing_fleet_monitoring",
      severity: "medium",
      category: "ops",
      title: "Gitmapp izleme bağlantısı (GITMAPP_FLEET_TOKEN / sinyal) görülmedi",
      evidence: hasWorkflows ? "İş akışı dosyaları mevcut" : "İzleme dosyası yok",
      phaseHint: "Aşama 1 — İzleme ve hata bildirimi"
    });
  }

  const hasPwaManifest = paths.some(p => /(?:^|\/)(?:manifest\.webmanifest|manifest\.json|sw\.js|service-worker\.[jt]s)$/i.test(p));
  if (routes.length >= 3 && !hasPwaManifest) {
    findings.push({
      id: "no_pwa_manifest",
      severity: "low",
      category: "ux",
      title: "PWA bildirimi veya çevrimdışı servis çalışanı görülmedi",
      evidence: `${routes.length} ekran rotası bulundu`,
      phaseHint: "Aşama 4 — PWA ve çevrimdışı dayanıklılık"
    });
  }

  const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  findings.sort((a, b) => (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9));

  return {
    repo,
    branch,
    fileCount: paths.length,
    routes: routes.slice(0, 12),
    tables: tables.slice(0, 16),
    envKeysSeen: [...envKeysSet].slice(0, 16),
    hasBackupSignal,
    hasFleetSignal,
    hasPwaManifest,
    findings: findings.slice(0, MAX_FINDINGS),
    readFiles: snippets.map(s => s.path),
    checkedAt: Date.now()
  };
}

export function resolveCandidateRepos({ workspaceProject = null, activeRepo = "", project = null, multiRepos = [] } = {}) {
  const out = [];
  const add = (raw) => {
    const clean = normalizeRepoName(raw);
    if (clean && !out.includes(clean)) out.push(clean);
  };
  add(activeRepo);
  add(project?.repo);
  if (Array.isArray(workspaceProject?.resources)) {
    for (const r of workspaceProject.resources) {
      if (r?.kind === "github_repo" && r.ref) add(r.ref);
    }
  }
  if (Array.isArray(multiRepos)) {
    for (const r of multiRepos) {
      const name = typeof r === "string" ? r : (r?.repo || r?.full_name || "");
      if (name && (typeof r === "string" || r?.isActive || r?.active || !out.length)) add(name);
    }
  }
  return out.slice(0, 3);
}

export function shouldCollectRepoEvidence({ query = "", taskMode = "", repos = [] } = {}) {
  if (!Array.isArray(repos) || repos.length === 0) return false;
  if (["diagnose", "architect", "status", "research"].includes(taskMode)) return true;
  const q = String(query || "");
  return /(?:dosya|kod|tablo|veritaban|schema|migration|güvenlik|auth|login|giriş|yedek|backup|cron|katalog|api|rota|route|geliştir|iyileştir|denet|incele|nasıl\s+çevir|plan|mimari|hata|sorun|eksik|\.(?:ts|tsx|js|jsx|mjs|sql|json|yml|yaml)\b)/i.test(q);
}

export async function collectRepoEvidence({
  ghApi,
  token,
  userId = "anon",
  repo,
  branch = "",
  query = "",
  now = Date.now()
} = {}) {
  const cleanRepo = normalizeRepoName(repo);
  if (!cleanRepo || typeof ghApi !== "function" || !token) {
    return { evidence: null, trace: [] };
  }
  const trace = [];
  const cacheKey = `${userId}:${cleanRepo.toLowerCase()}:${branch || "default"}`;
  const cached = evidenceCache.get(cacheKey);
  const tStart = Date.now();

  if (cached && now - cached.at < CACHE_TTL_MS) {
    trace.push({
      kind: "read_tree",
      label: "Depo önbellekten okundu",
      target: cleanRepo,
      status: "done",
      ms: 0
    });
    if (cached.evidence.findings?.length) {
      trace.push({
        kind: "audit",
        label: `${cached.evidence.findings.length} teknik bulgu hazır`,
        target: cleanRepo,
        status: cached.evidence.findings.some(f => f.severity === "critical") ? "warn" : "done",
        ms: 0
      });
    }
    return { evidence: cached.evidence, trace, fromCache: true };
  }

  let resolvedBranch = SAFE_BRANCH_RE.test(String(branch || "").trim()) ? String(branch).trim() : "";
  try {
    if (!resolvedBranch) {
      const repoRes = await ghApi(token, "GET", `/repos/${cleanRepo}`);
      if (!repoRes?.ok || !repoRes?.data?.default_branch) {
        trace.push({ kind: "read_tree", label: "Depo bilgisi okunamadı", target: cleanRepo, status: "warn", ms: Date.now() - tStart });
        return { evidence: null, trace };
      }
      resolvedBranch = SAFE_BRANCH_RE.test(repoRes.data.default_branch) ? repoRes.data.default_branch : "main";
    }

    const tTree = Date.now();
    const treeRes = await ghApi(token, "GET", `/repos/${cleanRepo}/git/trees/${encodeURIComponent(resolvedBranch)}?recursive=1`);
    if (!treeRes?.ok || !Array.isArray(treeRes?.data?.tree)) {
      trace.push({ kind: "read_tree", label: "Dosya ağacı alınamadı", target: `${cleanRepo}@${resolvedBranch}`, status: "warn", ms: Date.now() - tTree });
      return { evidence: null, trace };
    }
    const paths = treeRes.data.tree
      .filter(item => item && item.type === "blob" && typeof item.path === "string")
      .map(item => item.path)
      .slice(0, MAX_TREE_ITEMS);
    trace.push({
      kind: "read_tree",
      label: `${paths.length} dosya tarandı`,
      target: `${cleanRepo}@${resolvedBranch}`,
      status: "done",
      ms: Date.now() - tTree
    });

    const targetFiles = choosePriorityFiles(paths, query);
    const snippets = [];
    let totalChars = 0;

    for (const filePath of targetFiles) {
      if (totalChars >= MAX_TOTAL_SNIPPET_CHARS) break;
      const tFile = Date.now();
      const encodedPath = filePath.split("/").map(seg => encodeURIComponent(seg)).join("/");
      const fileRes = await ghApi(token, "GET", `/repos/${cleanRepo}/contents/${encodedPath}?ref=${encodeURIComponent(resolvedBranch)}`);
      if (!fileRes?.ok || !fileRes?.data?.content || fileRes.data.encoding !== "base64") continue;
      if (Number(fileRes.data.size || 0) > 120000) continue;
      const raw = Buffer.from(String(fileRes.data.content), "base64").toString("utf8");
      const safe = sanitizeCodeSnippet(raw, filePath);
      if (!safe) continue;
      const remaining = MAX_TOTAL_SNIPPET_CHARS - totalChars;
      const clipped = safe.slice(0, Math.min(2200, remaining));
      totalChars += clipped.length;
      snippets.push({ path: filePath, content: clipped, ...(SAFE_ENV_TEMPLATE_RE.test(filePath) ? { envKeys: extractEnvKeyNames(raw) } : {}) });
      trace.push({
        kind: "read_file",
        label: "Dosya incelendi",
        target: filePath,
        status: "done",
        ms: Date.now() - tFile
      });
    }

    const tAudit = Date.now();
    const evidence = auditRepoSignals({ repo: cleanRepo, branch: resolvedBranch, paths, snippets });
    const hasCritical = evidence.findings.some(f => f.severity === "critical");
    trace.push({
      kind: "audit",
      label: evidence.findings.length ? `${evidence.findings.length} sağlık ve güvenlik bulgusu` : "Kritik risk bulgusu yok",
      target: cleanRepo,
      status: hasCritical ? "warn" : "done",
      ms: Date.now() - tAudit
    });

    if (evidenceCache.size > 120) evidenceCache.delete(evidenceCache.keys().next().value);
    evidenceCache.set(cacheKey, { at: now, evidence });
    return { evidence, trace, fromCache: false };
  } catch {
    trace.push({ kind: "read_tree", label: "Depo incelemesi zaman aşımına uğradı", target: cleanRepo, status: "warn", ms: Date.now() - tStart });
    return { evidence: null, trace };
  }
}

export function sanitizeTrace(rawTrace) {
  if (!Array.isArray(rawTrace)) return [];
  const validKinds = new Set(["read_tree", "read_file", "audit", "roadmap", "verify"]);
  const validStatuses = new Set(["done", "warn", "info"]);
  return rawTrace.slice(0, 12).map((ev) => {
    if (!ev || typeof ev !== "object") return null;
    const kind = validKinds.has(ev.kind) ? ev.kind : "info";
    const status = validStatuses.has(ev.status) ? ev.status : "done";
    const label = clip(ev.label, 120);
    if (!label) return null;
    const out = { kind: kind === "info" ? "verify" : kind, label, status };
    if (ev.target) out.target = clip(ev.target, 160);
    if (Number.isFinite(Number(ev.ms)) && Number(ev.ms) >= 0) out.ms = Math.round(Number(ev.ms));
    return out;
  }).filter(Boolean);
}

// ---------- Adım 3: Kalıcı Konuşma Yol Haritası (Roadmap) ----------

export function sanitizeRoadmapPhases(rawPhases) {
  if (!Array.isArray(rawPhases)) return [];
  const validStatuses = new Set(["pending", "in_progress", "done", "blocked", "skipped"]);
  return rawPhases.slice(0, MAX_PHASES).map((p, idx) => {
    if (!p || typeof p !== "object") return null;
    const title = clip(p.title || p.label || "", 90);
    if (title.length < 2) return null;
    const summary = clip(p.summary || p.detail || "", 200);
    const status = validStatuses.has(String(p.status || "").toLowerCase()) ? String(p.status).toLowerCase() : "pending";
    const approvalRequired = Boolean(p.approvalRequired ?? RISKY_APPROVAL_RE.test(`${title} ${summary}`));
    return {
      index: idx + 1,
      title,
      ...(summary ? { summary } : {}),
      status,
      approvalRequired
    };
  }).filter(Boolean);
}

export function parseRoadmapCommand(query = "") {
  const q = String(query || "").trim();
  if (!q) return null;
  if (/(?:yol\s*haritas[ıi]n[ıi]|plan[ıi])\s*(?:iptal|temizle|sil|kapat)/i.test(q)) {
    return { action: "clear" };
  }
  const jumpMatch = /(?:^|\s)([1-6])\s*(?:['’]?(?:d[ae]n|t[ae]n)|\.?\s*(?:a[şs]ama|faz|ad[ıi]m)(?:d[ae]n|y[ae])?)\s*(?:ba[şs]la|devam|ge[çc])/i.exec(q)
    || /^(?:a[şs]ama|faz|ad[ıi]m)\s*([1-6])\b/i.exec(q);
  if (jumpMatch) {
    return { action: "jump", phaseNumber: Number(jumpMatch[1]) };
  }
  if (/^(?:s[ıi]rayla\s+(?:ba[şs]la|devam(?:\s+et)?|uygula|yap)|s[ıi]radaki(?:ne)?\s+ge[çc]|bir\s+sonraki\s+(?:a[şs]ama|faz|ad[ıi]m)|devam(?:\s+et)?)[.!]?$/i.test(q)) {
    return { action: "next" };
  }
  return null;
}

export function applyRoadmapCommand(roadmap, cmd) {
  if (!roadmap || !Array.isArray(roadmap.phases) || !cmd) return null;
  const phases = roadmap.phases.map(p => ({ ...p }));
  if (cmd.action === "clear") {
    return { ...roadmap, status: "cleared", phases };
  }
  let targetIdx = -1;
  if (cmd.action === "jump") {
    targetIdx = cmd.phaseNumber - 1;
    if (targetIdx < 0 || targetIdx >= phases.length) return roadmap;
  } else if (cmd.action === "next") {
    targetIdx = phases.findIndex(p => p.status === "in_progress");
    if (targetIdx === -1) targetIdx = phases.findIndex(p => p.status === "pending");
    if (targetIdx === -1) return { ...roadmap, status: "done", currentIndex: phases.length - 1, phases };
  } else {
    return roadmap;
  }
  for (let i = 0; i < phases.length; i++) {
    if (i === targetIdx) phases[i].status = "in_progress";
    else if (cmd.action === "next" && i < targetIdx && phases[i].status === "in_progress") phases[i].status = "done";
  }
  const allDone = phases.every(p => p.status === "done" || p.status === "skipped");
  return {
    ...roadmap,
    phases,
    currentIndex: targetIdx,
    status: allDone ? "done" : "active"
  };
}

export function ensureRoadmapTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_roadmaps (
      user_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      id TEXT NOT NULL,
      title TEXT NOT NULL,
      source_msg_id TEXT NOT NULL DEFAULT '',
      phases_json TEXT NOT NULL DEFAULT '[]',
      current_index INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      updated INTEGER NOT NULL,
      PRIMARY KEY(user_id, project_id)
    );
  `);
}

export function loadActiveRoadmap(db, userId, threadId) {
  const row = db.prepare(
    "SELECT id,title,source_msg_id,phases_json,current_index,status,updated FROM dot_roadmaps WHERE user_id=? AND project_id=? AND status='active'"
  ).get(userId, threadId);
  if (!row) return null;
  let phases = [];
  try { phases = sanitizeRoadmapPhases(JSON.parse(row.phases_json || "[]")); } catch { phases = []; }
  if (!phases.length) return null;
  return {
    id: row.id,
    title: row.title,
    sourceMsgId: row.source_msg_id || "",
    phases,
    currentIndex: Number.isInteger(row.current_index) ? Math.max(0, Math.min(phases.length - 1, row.current_index)) : 0,
    status: row.status,
    updated: row.updated
  };
}

export function saveRoadmap(db, userId, threadId, roadmap, now = Date.now()) {
  const phases = sanitizeRoadmapPhases(roadmap?.phases || []);
  if (!phases.length || roadmap?.status === "cleared") {
    db.prepare("DELETE FROM dot_roadmaps WHERE user_id=? AND project_id=?").run(userId, threadId);
    return null;
  }
  const id = clip(roadmap.id || `rm_${now}`, 64);
  const title = clip(roadmap.title || "Geliştirme yol haritası", 120);
  const sourceMsgId = clip(roadmap.sourceMsgId || "", 128);
  const currentIndex = Number.isInteger(roadmap.currentIndex)
    ? Math.max(0, Math.min(phases.length - 1, roadmap.currentIndex))
    : Math.max(0, phases.findIndex(p => p.status === "in_progress"));
  const status = ["active", "done"].includes(roadmap.status) ? roadmap.status : (phases.every(p => p.status === "done" || p.status === "skipped") ? "done" : "active");
  db.prepare(`
    INSERT INTO dot_roadmaps(user_id,project_id,id,title,source_msg_id,phases_json,current_index,status,updated)
    VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id,project_id) DO UPDATE SET
      id=excluded.id,
      title=excluded.title,
      source_msg_id=excluded.source_msg_id,
      phases_json=excluded.phases_json,
      current_index=excluded.current_index,
      status=excluded.status,
      updated=excluded.updated
  `).run(userId, threadId, id, title, sourceMsgId, JSON.stringify(phases), currentIndex, status, now);
  return { id, title, sourceMsgId, phases, currentIndex, status, updated: now };
}
