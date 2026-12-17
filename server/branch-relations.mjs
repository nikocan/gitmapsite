// Dal ve Pull Request ilişkileri çözümleyicisi:
// Üst üste kurulu (stacked) PR'ları, sembol bağımlılıklarını, çakışmaları,
// geride kalan dalları ve önerilen birleştirme sırasını hesaplar.
import { merge3, matchLines } from "./merge3.mjs";

const SYM_KIND = {
  v: "değerini",
  id: "öğesini",
  fn: "işlevini",
  ls: "kaydını"
};

function clip(value, max = 140) {
  return String(value ?? "").replace(/[<>`]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

function providedSymbols(text) {
  const out = new Map();
  const add = (kind, name) => {
    if (name && name.length >= 3 && !out.has(name)) out.set(name, kind);
  };
  const src = String(text || "");
  for (const m of src.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) add("v", m[1]);
  for (const m of src.matchAll(/\bid=["']?([A-Za-z][\w-]*)/g)) add("id", m[1]);
  for (const m of src.matchAll(/\b(?:function|class)\s+([A-Za-z_$][\w$]*)/g)) add("fn", m[1]);
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) add("v", m[1]);
  for (const m of src.matchAll(/localStorage\.setItem\(\s*["'`]([^"'`]+)/g)) add("ls", m[1]);
  return out;
}

const hasWord = (text, word) =>
  new RegExp("(^|[^\\w$-])" + String(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w$-])").test(String(text || ""));

const usesId = (text, id) => {
  const escaped = String(id).replace(/[-]/g, "\\-");
  return new RegExp(
    "getElementById\\(\\s*[\"'`]" + escaped + "[\"'`]|[\"'`(\\s,]#" + escaped + "(?![\\w-])|\\bfor=[\"']?" + escaped + "\\b"
  ).test(String(text || ""));
};

function formatPull(p) {
  if (!p) return null;
  return {
    number: p.number,
    title: clip(p.title, 140),
    body: clip(p.body || "", 400),
    state: p.state || "open",
    head: p.head,
    base: p.base || "main",
    url: p.url || null,
    source: p.source || "gitmapp"
  };
}

function labelFor(branch, pullMap) {
  const pr = pullMap.get(branch);
  return pr?.number ? `PR #${pr.number} (${branch})` : branch;
}

function buildMergeOrder(candidates, edges, conflictsByBranch, pullMap) {
  if (!candidates.length) return [];
  const inDegree = new Map();
  const depsOf = new Map();
  const dependents = new Map();
  for (const b of candidates) {
    inDegree.set(b.name, 0);
    depsOf.set(b.name, new Set());
    dependents.set(b.name, new Set());
  }
  for (const [from, toSet] of edges.entries()) {
    if (!inDegree.has(from)) continue;
    for (const to of toSet) {
      if (!inDegree.has(to) || from === to || depsOf.get(to).has(from)) continue;
      depsOf.get(to).add(from);
      dependents.get(from).add(to);
      inDegree.set(to, inDegree.get(to) + 1);
    }
  }

  const remaining = new Set(candidates.map(b => b.name));
  const byName = new Map(candidates.map(b => [b.name, b]));
  const ordered = [];
  const rank = name => {
    const b = byName.get(name);
    const pr = pullMap.get(name);
    return [
      inDegree.get(name) || 0,
      pr?.number || 9999,
      b?.behind || 0,
      name
    ];
  };
  const cmpRank = (a, b) => {
    const ra = rank(a), rb = rank(b);
    for (let i = 0; i < 3; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return ra[3].localeCompare(rb[3]);
  };

  while (remaining.size) {
    const ready = [...remaining].filter(n => (inDegree.get(n) || 0) === 0).sort(cmpRank);
    const pick = ready[0] || [...remaining].sort(cmpRank)[0];
    remaining.delete(pick);
    const item = byName.get(pick);
    const pr = pullMap.get(pick) || item?.pr || null;
    const reqs = [...(depsOf.get(pick) || [])];
    const confs = [...(conflictsByBranch.get(pick) || [])];
    const leads = [...(dependents.get(pick) || [])];
    const notes = [];
    if (leads.length) notes.push(`${leads.map(d => labelFor(d, pullMap)).join(", ")} bu çalışmaya dayanıyor`);
    if (reqs.length) notes.push(`önce ${reqs.map(d => labelFor(d, pullMap)).join(", ")} birleşmeli`);
    if (confs.length) notes.push(`${confs.map(c => labelFor(c, pullMap)).join(", ")} ile çakışma kontrolü gerekli`);
    if (!notes.length && item?.behind > 0) notes.push(`ana dal ${item.behind} commit ileride; birleşim öncesi güncelleme önerilir`);
    if (!notes.length) notes.push("bağımsız ilerleyebilir");
    ordered.push({
      order: ordered.length + 1,
      branch: pick,
      prNumber: pr?.number || null,
      title: pr?.title || item?.lastCommit?.message || pick,
      ahead: item?.ahead || 0,
      behind: item?.behind || 0,
      live: !!item?.live,
      blockedBy: reqs,
      conflictsWith: confs,
      reason: notes.join("; ")
    });
    for (const next of dependents.get(pick) || []) {
      inDegree.set(next, Math.max(0, (inDegree.get(next) || 1) - 1));
    }
  }
  return ordered;
}

function summarizeAnalysis({ candidates, relations, conflicts, mergeOrder, defaultBranch, pullMap }) {
  if (!candidates.length) {
    return `${defaultBranch} dışında bekleyen dal veya açık PR yok.`;
  }
  const parts = [];
  const live = candidates.filter(b => b.live);
  parts.push(`${candidates.length} aktif çalışma dalı${live.length ? ` (${live.map(b => b.name).join(", ")} şu an çalışıyor)` : ""} incelendi.`);
  const deps = relations.filter(r => r.kind === "stacked_base" || r.kind === "symbol_dep");
  if (deps.length) {
    parts.push(deps[0].reason);
  }
  if (conflicts.length) {
    parts.push(conflicts[0].reason);
  }
  if (mergeOrder.length > 1) {
    const seq = mergeOrder.map(m => labelFor(m.branch, pullMap)).join(" → ");
    parts.push(`Önerilen sıra: ${seq}.`);
  }
  return parts.join(" ");
}

export function analyzeLocalBranchRelations(db, appId, defaultBranch = "main") {
  const empty = {
    defaultBranch,
    branches: [],
    pulls: [],
    relations: [],
    conflicts: [],
    mergeOrder: [],
    summary: `${defaultBranch} dışında bekleyen dal veya açık PR yok.`
  };
  if (!db || !appId) return empty;

  const safeAll = (sql, ...args) => {
    try { return db.prepare(sql).all(...args) || []; } catch { return []; }
  };
  const safeGet = (sql, ...args) => {
    try { return db.prepare(sql).get(...args) || null; } catch { return null; }
  };

  const rows = safeAll(
    "SELECT name, head FROM project_branches WHERE app_id=? ORDER BY (name='main') DESC, name ASC",
    appId
  );
  if (!rows.length) return empty;

  const resolvedDefault = rows.some(r => r.name === defaultBranch)
    ? defaultBranch
    : (rows.some(r => r.name === "main") ? "main" : rows[0].name);

  const pullRows = safeAll(
    "SELECT number, head, base, title, body, state, created, updated, merged_at FROM project_pulls WHERE app_id=? ORDER BY (state='open') DESC, number DESC LIMIT 40",
    appId
  );
  const pulls = pullRows.map(formatPull);
  const pullMap = new Map();
  for (const p of pulls) {
    if (!pullMap.has(p.head)) pullMap.set(p.head, p);
  }
  const openPullMap = new Map();
  for (const p of pulls) {
    if (p.state === "open" && !openPullMap.has(p.head)) openPullMap.set(p.head, p);
  }

  // Aktif çalışan dalları job_commits ve varsa agent_runs üzerinden bul.
  const liveBranches = new Set();
  for (const row of safeAll(
    "SELECT branch, review_branch FROM job_commits WHERE app_id=? AND status IN ('running', 'saving')",
    appId
  )) {
    if (row.branch) liveBranches.add(row.branch);
    if (row.review_branch) liveBranches.add(row.review_branch);
  }
  const appRow = safeGet("SELECT github_repo FROM apps WHERE id=?", appId);
  if (appRow?.github_repo) {
    for (const run of safeAll(
      `SELECT r.target, r.result FROM agent_runs r
       JOIN agent_projects p ON p.id=r.project_id
       WHERE p.repo=? AND r.status IN ('running','waiting','waiting_ci')`,
      appRow.github_repo
    )) {
      try {
        const t = run.target ? JSON.parse(run.target) : null;
        if (t?.branch) liveBranches.add(t.branch);
      } catch { }
      try {
        const res = run.result ? JSON.parse(run.result) : null;
        if (res?.branch) liveBranches.add(res.branch);
      } catch { }
    }
  }

  const commitCache = new Map();
  const readCommit = sha => {
    if (!sha) return null;
    if (commitCache.has(sha)) return commitCache.get(sha);
    const row = safeGet("SELECT sha, parent, message, html, created FROM project_commits WHERE app_id=? AND sha=?", appId, sha);
    commitCache.set(sha, row);
    return row;
  };
  const chain = head => {
    const out = [];
    const seen = new Set();
    let sha = head;
    while (sha && !seen.has(sha) && out.length < 400) {
      seen.add(sha);
      const c = readCommit(sha);
      if (!c) break;
      out.push(c);
      sha = c.parent;
    }
    return out;
  };
  const ancestorsOf = head => {
    const set = new Set();
    for (const c of chain(head)) set.add(c.sha);
    return set;
  };
  const mergeBase = (aHead, bHead) => {
    const aSet = ancestorsOf(aHead);
    let cur = bHead;
    let guard = 0;
    while (cur && !aSet.has(cur) && guard++ < 400) {
      cur = readCommit(cur)?.parent || null;
    }
    return aSet.has(cur) ? cur : null;
  };

  const mainHead = rows.find(r => r.name === resolvedDefault)?.head || rows[0]?.head || null;
  const mainChain = chain(mainHead);
  const mainSet = new Set(mainChain.map(c => c.sha));
  const mainIndex = new Map(mainChain.map((c, idx) => [c.sha, idx]));
  const baseText = mainHead ? (readCommit(mainHead)?.html ?? "") : "";

  const chainByBranch = new Map();
  const forkShaByBranch = new Map();

  const branches = rows.map(({ name, head }) => {
    const own = chain(head);
    chainByBranch.set(name, own);
    const isDefault = name === resolvedDefault;
    const forkAt = own.findIndex(c => mainSet.has(c.sha));
    const ahead = isDefault ? 0 : (forkAt < 0 ? own.length : forkAt);
    const forkSha = isDefault || forkAt < 0 ? null : own[forkAt].sha;
    if (forkSha) forkShaByBranch.set(name, forkSha);
    const behind = isDefault ? 0 : (forkSha ? Math.max(0, mainIndex.get(forkSha) ?? 0) : mainChain.length);
    const last = own[0] || null;
    return {
      name,
      head,
      isDefault,
      ahead,
      behind,
      live: liveBranches.has(name),
      lastCommit: last ? { sha: last.sha, message: clip(last.message || "", 180), date: last.created || null } : null,
      pr: isDefault ? null : (pullMap.get(name) || null)
    };
  });

  const candidates = branches.filter(b => !b.isDefault && (b.ahead > 0 || b.pr?.state === "open"));
  const candidateByName = new Map(candidates.map(b => [b.name, b]));
  const addedByBranch = new Map();
  const htmlByBranch = new Map();

  for (const b of candidates) {
    const html = readCommit(b.head)?.html ?? "";
    htmlByBranch.set(b.name, html);
    const forkSha = forkShaByBranch.get(b.name);
    const forkText = forkSha ? (readCommit(forkSha)?.html ?? "") : "";
    const aLines = forkText.split("\n");
    const bLines = html.split("\n");
    const kept = new Set(matchLines(aLines, bLines).map(p => p[1]));
    addedByBranch.set(b.name, bLines.filter((_, idx) => !kept.has(idx)).join("\n"));
  }

  const relations = [];
  const conflicts = [];
  const seenKeys = new Set();
  const edges = new Map();
  const addEdge = (from, to) => {
    if (!from || !to || from === to) return;
    if (!edges.has(from)) edges.set(from, new Set());
    edges.get(from).add(to);
  };
  const conflictsByBranch = new Map();
  const addConflictPair = (a, b) => {
    if (!conflictsByBranch.has(a)) conflictsByBranch.set(a, new Set());
    if (!conflictsByBranch.has(b)) conflictsByBranch.set(b, new Set());
    conflictsByBranch.get(a).add(b);
    conflictsByBranch.get(b).add(a);
  };

  // 1) Üst üste kurulu (stacked) PR ve dal zincirleri
  for (const b of candidates) {
    const prB = b.pr;
    if (prB && prB.base && prB.base !== resolvedDefault && candidateByName.has(prB.base)) {
      const a = candidateByName.get(prB.base);
      const key = `stack:${a.name}>${b.name}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        addEdge(a.name, b.name);
        relations.push({
          key,
          kind: "stacked_base",
          fromBranch: a.name,
          toBranch: b.name,
          fromPr: a.pr?.number || null,
          toPr: prB.number || null,
          reason: `${labelFor(b.name, openPullMap)}, ${labelFor(a.name, openPullMap)} üzerine kurulu; önce ${labelFor(a.name, openPullMap)} birleştirilmeli.`
        });
      }
      continue;
    }

    const bChain = chainByBranch.get(b.name) || [];
    for (const a of candidates) {
      if (a.name === b.name || !a.head || a.head === mainHead || mainSet.has(a.head)) continue;
      // b'nin geçmişinde (kendisinden sonra gelen atalarda) a'nın uç commit'i varsa b, a'dan türetilmiştir.
      const idx = bChain.findIndex(c => c.sha === a.head);
      if (idx > 0) {
        const key = `stack:${a.name}>${b.name}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          addEdge(a.name, b.name);
          relations.push({
            key,
            kind: "stacked_base",
            fromBranch: a.name,
            toBranch: b.name,
            fromPr: a.pr?.number || null,
            toPr: b.pr?.number || null,
            reason: `${labelFor(b.name, openPullMap)}, ${labelFor(a.name, openPullMap)} dalından türetilmiş; önce ${labelFor(a.name, openPullMap)} birleştirilmeli.`
          });
        }
      }
    }
  }

  // 2) Sembol bağımlılıkları (bir çalışmanın eklediği işlev/öğe/değeri diğeri kullanıyorsa)
  for (const a of candidates) {
    const prov = providedSymbols(addedByBranch.get(a.name));
    if (!prov.size) continue;
    for (const b of candidates) {
      if (a.name === b.name) continue;
      const bAdded = addedByBranch.get(b.name) || "";
      if (!bAdded) continue;
      const bProv = providedSymbols(bAdded);
      for (const [sym, symKind] of prov) {
        if (hasWord(baseText, sym) || bProv.has(sym)) continue;
        if (symKind === "id" ? !usesId(bAdded, sym) : !hasWord(bAdded, sym)) continue;
        const key = `sym:${a.name}>${b.name}:${sym}`;
        if (seenKeys.has(key)) break;
        seenKeys.add(key);
        addEdge(a.name, b.name);
        relations.push({
          key,
          kind: "symbol_dep",
          fromBranch: a.name,
          toBranch: b.name,
          fromPr: a.pr?.number || null,
          toPr: b.pr?.number || null,
          symbol: sym,
          symKind,
          reason: `${labelFor(b.name, openPullMap)}, ${labelFor(a.name, openPullMap)} çalışmasının eklediği "${sym}" ${SYM_KIND[symKind] || "öğesini"} kullanıyor; önce ${labelFor(a.name, openPullMap)} birleştirilmeli.`
        });
        break;
      }
    }
  }

  // 3) Üç yönlü çakışma kontrolü (ortak ata üzerinden kardeş dallar)
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (!a.head || !b.head || a.ahead === 0 || b.ahead === 0) continue;
      const lca = mergeBase(a.head, b.head);
      if (lca === a.head || lca === b.head) continue;
      const r = merge3(lca ? (readCommit(lca)?.html ?? "") : "", htmlByBranch.get(a.name) || "", htmlByBranch.get(b.name) || "");
      if (r.conflicts.length) {
        const key = `conflict:${a.name}<>${b.name}`;
        addConflictPair(a.name, b.name);
        const item = {
          key,
          kind: "conflict",
          fromBranch: a.name,
          toBranch: b.name,
          fromPr: a.pr?.number || null,
          toPr: b.pr?.number || null,
          count: r.conflicts.length,
          reason: `${labelFor(a.name, openPullMap)} ve ${labelFor(b.name, openPullMap)} aynı bölümü farklı biçimde değiştiriyor (${r.conflicts.length} çakışma); birleştirmeden önce birlikte önizle.`
        };
        conflicts.push(item);
        relations.push(item);
      }
    }
  }

  // 4) Ana dalın gerisinde kalan dallar (stale_base)
  for (const b of candidates) {
    if (b.behind > 0) {
      relations.push({
        key: `stale:${b.name}`,
        kind: "stale_base",
        fromBranch: resolvedDefault,
        toBranch: b.name,
        fromPr: null,
        toPr: b.pr?.number || null,
        behind: b.behind,
        reason: `${labelFor(b.name, openPullMap)} dalı ${resolvedDefault} dalının ${b.behind} commit gerisinde; çakışma riskini azaltmak için güncellenmesi önerilir.`
      });
    }
  }

  const mergeOrder = buildMergeOrder(candidates, edges, conflictsByBranch, openPullMap);
  const summary = summarizeAnalysis({ candidates, relations, conflicts, mergeOrder, defaultBranch: resolvedDefault, pullMap: openPullMap });

  return {
    defaultBranch: resolvedDefault,
    branches,
    pulls,
    relations,
    conflicts,
    mergeOrder,
    summary
  };
}

export function analyzeRemotePullRelations(branches, pulls, defaultBranch = "main") {
  const safeBranches = Array.isArray(branches) ? branches : [];
  const safePulls = Array.isArray(pulls) ? pulls : [];
  const pullMap = new Map();
  for (const p of safePulls) {
    if (p?.state === "open" && p.head && !pullMap.has(p.head)) pullMap.set(p.head, p);
  }
  const candidates = safeBranches.filter(b => !b.isDefault && ((b.ahead || 0) > 0 || pullMap.has(b.name)));
  const candidateNames = new Set(candidates.map(b => b.name));
  const relations = [];
  const edges = new Map();
  const addEdge = (from, to) => {
    if (!from || !to || from === to) return;
    if (!edges.has(from)) edges.set(from, new Set());
    edges.get(from).add(to);
  };

  for (const p of safePulls) {
    if (p?.state !== "open" || !p.head || !p.base || p.base === defaultBranch) continue;
    if (!candidateNames.has(p.head)) continue;
    const basePr = pullMap.get(p.base) || null;
    addEdge(p.base, p.head);
    relations.push({
      key: `stack:${p.base}>${p.head}`,
      kind: "stacked_base",
      fromBranch: p.base,
      toBranch: p.head,
      fromPr: basePr?.number || null,
      toPr: p.number || null,
      reason: `${labelFor(p.head, pullMap)}, ${labelFor(p.base, pullMap)} üzerine kurulu; önce ${labelFor(p.base, pullMap)} birleştirilmeli.`
    });
  }

  for (const b of candidates) {
    if ((b.behind || 0) > 0) {
      relations.push({
        key: `stale:${b.name}`,
        kind: "stale_base",
        fromBranch: defaultBranch,
        toBranch: b.name,
        fromPr: null,
        toPr: pullMap.get(b.name)?.number || null,
        behind: b.behind,
        reason: `${labelFor(b.name, pullMap)} dalı ${defaultBranch} dalının ${b.behind} commit gerisinde; güncellenmesi önerilir.`
      });
    }
  }

  const mergeOrder = buildMergeOrder(candidates, edges, new Map(), pullMap);
  const summary = summarizeAnalysis({ candidates, relations, conflicts: [], mergeOrder, defaultBranch, pullMap });

  return {
    relations,
    conflicts: [],
    mergeOrder,
    summary
  };
}
