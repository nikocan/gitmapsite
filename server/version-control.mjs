import {registerDelivery} from "./studio-delivery.mjs";
import { randomBytes, createHash } from "node:crypto";
import { merge3, matchLines } from "./merge3.mjs";

export const MAX_PROJECT_HTML = 1_500_000;
const changed = "Dal başka bir işlemle güncellendi. Dalı yenileyip değişiklikleri karşılaştırın.";
const encode = encodeURIComponent;
function checkBranch(name, need) {
  need(typeof name === "string" && name.length > 0 && name.length <= 250 &&
    !/[\x00-\x20\x7f~^:?*\[\\]/.test(name) && !name.includes("..") && !name.includes("@{") &&
    !name.startsWith("-") && !name.endsWith(".") && !["@", "HEAD"].includes(name) &&
    name.split("/").every(part => part && !part.startsWith(".") && !part.endsWith(".lock")),
    400, "Geçerli bir dal adı girin. Örnek: tasarim/yeni-menu");
  return name;
}

// A project uses its own exported repository. An imported upstream may belong to another person.
export function linkedRepo(app, user, need) {
  const match = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)$/.exec(app.github_repo || "");
  need(match && match[1].toLowerCase() === user.github_login?.toLowerCase() && ![".", ".."].includes(match[2]),
    409, "Bu projenin deposuyla eşleşen GitHub hesabını bağlayın.");
  return match[1] + "/" + match[2];
}

// v5.87 / v9.9.0 — Açık çalışmalar ve PR'lar arasındaki ilişkiler (ortak kaynak: version-control, dot-brain, dot)
const SYM_KIND = { v: "değerini", id: "öğesini", fn: "işlevini", ls: "kaydını" };
function provided(text) {
  const out = new Map(), add = (k, n) => { if (n && n.length >= 3 && !out.has(n)) out.set(n, k); };
  const s = String(text || "");
  for (const m of s.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) add("v", m[1]);
  for (const m of s.matchAll(/\bid=["']?([A-Za-z][\w-]*)/g)) add("id", m[1]);
  for (const m of s.matchAll(/\b(?:function|class)\s+([A-Za-z_$][\w$]*)/g)) add("fn", m[1]);
  for (const m of s.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g)) add("v", m[1]);
  for (const m of s.matchAll(/localStorage\.setItem\(\s*["'`]([^"'`]+)/g)) add("ls", m[1]);
  return out;
}
const hasWord = (text, w) => new RegExp("(^|[^\\w$-])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w$-])").test(String(text || ""));
const usesId = (text, id) => { const e = id.replace(/[-]/g, "\\-"); return new RegExp("getElementById\\(\\s*[\"'`]" + e + "[\"'`]|[\"'`(\\s,]#" + e + "(?![\\w-])|\\bfor=[\"']?" + e + "\\b").test(String(text || "")); };
function relate(works, baseText, hidden = new Set()) {
  const relations = [];
  for (const a of works) {
    const prov = provided(a.added);
    for (const b of works) {
      if (a === b) continue;
      for (const [sym, k] of prov) {
        if (hasWord(baseText, sym) || provided(b.added).has(sym)) continue;
        if (k === "id" ? !usesId(b.added, sym) : !hasWord(b.added, sym)) continue;
        const key = a.branch + ">" + b.branch;
        if (hidden.has(key)) continue;
        relations.push({
          key,
          type: "depends_on",
          provider: a.branch,
          providerPr: a.prNumber ?? null,
          user: b.branch,
          userPr: b.prNumber ?? null,
          symbol: sym,
          kind: k,
          reason: "“" + b.title + "”, “" + a.title + "” çalışmasının eklediği " + sym + " " + SYM_KIND[k] + " kullanıyor."
        });
        break;
      }
    }
  }
  return relations;
}

export function analyzeLocalBranchRelations(db, appId, { into = "main", hidden = new Set() } = {}) {
  const empty = { into, intoHead: null, works: [], syncedBranches: [], stacked: [], relations: [], conflicts: [], mergeOrder: [], summaryLines: [] };
  if (!db || !appId) return empty;
  const safeGet = (stmt, ...args) => { try { return db.prepare(stmt).get(...args) || null; } catch { return null; } };
  const safeAll = (stmt, ...args) => { try { return db.prepare(stmt).all(...args) || []; } catch { return []; } };
  const localHead = name => safeGet("SELECT head FROM project_branches WHERE app_id=? AND name=?", appId, name)?.head || null;
  const ih = localHead(into);
  if (!ih) return empty;

  const commitMetaStmt = (() => { try { return db.prepare("SELECT sha,parent,message,created FROM project_commits WHERE app_id=? AND sha=?"); } catch { return null; } })();
  const commitHtmlStmt = (() => { try { return db.prepare("SELECT html FROM project_commits WHERE app_id=? AND sha=?"); } catch { return null; } })();
  const chain = (head, limit = 400) => {
    const out = [];
    const seen = new Set();
    let cur = head;
    while (cur && !seen.has(cur) && out.length < limit && commitMetaStmt) {
      seen.add(cur);
      let row = null;
      try { row = commitMetaStmt.get(appId, cur) || null; } catch { row = null; }
      if (!row) break;
      out.push(row);
      cur = row.parent;
    }
    return out;
  };
  const ancestors = (head, limit = 400) => new Set(chain(head, limit).map(c => c.sha));
  const mergeBase = (a, b) => {
    const set = ancestors(a);
    let cur = b, n = 0;
    while (cur && !set.has(cur) && n++ < 400 && commitMetaStmt) {
      let row = null;
      try { row = commitMetaStmt.get(appId, cur) || null; } catch { row = null; }
      cur = row?.parent || null;
    }
    return set.has(cur) ? cur : null;
  };
  const commitHtml = sha => {
    if (!sha || !commitHtmlStmt) return "";
    try { return commitHtmlStmt.get(appId, sha)?.html ?? ""; } catch { return ""; }
  };
  const addedText = (fromHead, intoHead) => {
    const lca = mergeBase(fromHead, intoHead);
    const a = String(lca ? commitHtml(lca) : "").split("\n");
    const b = String(commitHtml(fromHead)).split("\n");
    const kept = new Set(matchLines(a, b).map(p => p[1]));
    return b.filter((_, i) => !kept.has(i)).join("\n");
  };

  const intoChain = chain(ih);
  const intoSet = new Set(intoChain.map(c => c.sha));
  const baseText = commitHtml(ih);

  const pullRows = safeAll("SELECT number,head,base,title,body,state,head_sha,created,updated FROM project_pulls WHERE app_id=? ORDER BY (state='open') DESC, number DESC LIMIT 60", appId);
  const prByHead = new Map();
  for (const p of pullRows) if (p.head && !prByHead.has(p.head)) prByHead.set(p.head, p);

  const branchRows = safeAll("SELECT name,head FROM project_branches WHERE app_id=? AND name<>? ORDER BY name ASC LIMIT 24", appId, into);
  const allWorks = branchRows.map(w => {
    const own = chain(w.head);
    const ownSet = new Set(own.map(c => c.sha));
    const forkAt = own.findIndex(c => intoSet.has(c.sha));
    const ahead = own.length ? (forkAt < 0 ? own.length : forkAt) : (intoSet.has(w.head) ? 0 : 1);
    const baseSha = forkAt < 0 ? null : own[forkAt].sha;
    const behind = baseSha ? Math.max(0, intoChain.findIndex(c => c.sha === baseSha)) : intoChain.length;
    const pr = prByHead.get(w.name) || null;
    const first = safeGet("SELECT message, status FROM job_commits WHERE app_id=? AND (branch=? OR review_branch=?) ORDER BY created ASC LIMIT 1", appId, w.name, w.name);
    const last = safeGet("SELECT status FROM job_commits WHERE app_id=? AND (branch=? OR review_branch=?) ORDER BY created DESC LIMIT 1", appId, w.name, w.name);
    const msg = own[0]?.message || safeGet("SELECT message FROM project_commits WHERE app_id=? AND sha=?", appId, w.head)?.message || pr?.title || w.name;
    const emptyOrSynced = ahead === 0 || intoSet.has(w.head);
    const added = emptyOrSynced ? "" : addedText(w.head, ih);
    return {
      branch: w.name,
      head: w.head,
      title: String(first?.message || msg).split("\n")[0].slice(0, 90),
      status: last?.status || null,
      review: /-inceleme-[0-9a-f]{6}$/.test(w.name),
      ahead,
      behind,
      emptyOrSynced,
      prNumber: pr?.number ?? null,
      prTitle: pr?.title ? String(pr.title).slice(0, 120) : null,
      prBase: pr?.base || null,
      prState: pr?.state || null,
      added,
      ancestorSet: ownSet,
      created: own[0]?.created || ""
    };
  });
  allWorks.sort((a, b) => String(b.created).localeCompare(String(a.created)));

  const works = allWorks.filter(w => !w.emptyOrSynced).slice(0, 12);
  const syncedBranches = allWorks.filter(w => w.emptyOrSynced).map(w => ({ branch: w.branch, prNumber: w.prNumber, prState: w.prState, ahead: 0, behind: w.behind }));
  const byBranch = new Map(allWorks.map(w => [w.branch, w]));

  const stacked = [];
  const stackedKeys = new Set();
  const stackedPairs = new Set();
  for (const a of allWorks) {
    for (const b of allWorks) {
      if (a === b) continue;
      const explicitTarget = b.prBase && b.prBase === a.branch && b.prState !== "merged";
      const commitStacked = !a.emptyOrSynced && !b.emptyOrSynced && a.head !== b.head && b.ancestorSet.has(a.head);
      if (!explicitTarget && !commitStacked) continue;
      const key = `${a.branch}>${b.branch}`;
      if (stackedKeys.has(key)) continue;
      stackedKeys.add(key);
      stackedPairs.add(`${a.branch}|${b.branch}`);
      stackedPairs.add(`${b.branch}|${a.branch}`);
      const childLbl = b.prNumber ? `PR #${b.prNumber} (${b.branch})` : b.branch;
      const baseLbl = a.prNumber ? `PR #${a.prNumber} (${a.branch})` : a.branch;
      stacked.push({
        key,
        baseBranch: a.branch,
        basePr: a.prNumber,
        childBranch: b.branch,
        childPr: b.prNumber,
        reason: `${childLbl}, ${baseLbl} üzerine kurulu; önce ${a.prNumber ? `PR #${a.prNumber}` : a.branch} birleşmeli.`
      });
    }
  }

  const relations = relate(works, baseText, hidden);
  const conflicts = [];
  for (let i = 0; i < works.length; i++) {
    for (let j = i + 1; j < works.length; j++) {
      const a = works[i], b = works[j];
      if (stackedPairs.has(`${a.branch}|${b.branch}`)) continue;
      const la = mergeBase(a.head, ih);
      const aHtml = commitHtml(a.head);
      const first = la === ih ? aHtml : merge3(la ? commitHtml(la) : "", baseText, aHtml);
      const ah = typeof first === "string" ? first : first.html;
      const lb = mergeBase(b.head, ih);
      const r = merge3(lb ? commitHtml(lb) : "", ah, commitHtml(b.head));
      if (r.conflicts.length) {
        conflicts.push({
          a: a.branch,
          prA: a.prNumber,
          b: b.branch,
          prB: b.prNumber,
          count: r.conflicts.length,
          reason: `“${a.title}” ve “${b.title}” aynı yeri farklı biçimde değiştiriyor (${r.conflicts.length} çakışma).`
        });
      }
    }
  }

  // Topolojik birleştirme sırası (öncelik: bağımlı kılan / taban dallar -> çakışmasız -> eski PR)
  const activeSet = new Set(works.map(w => w.branch));
  const blockedByMap = new Map(works.map(w => [w.branch, new Set()]));
  const dependentsCount = new Map(works.map(w => [w.branch, 0]));
  const conflictsMap = new Map(works.map(w => [w.branch, new Set()]));
  for (const s of stacked) {
    if (activeSet.has(s.baseBranch) && activeSet.has(s.childBranch) && s.baseBranch !== s.childBranch) {
      blockedByMap.get(s.childBranch).add(s.baseBranch);
    }
  }
  for (const rel of relations) {
    if (activeSet.has(rel.provider) && activeSet.has(rel.user) && rel.provider !== rel.user) {
      blockedByMap.get(rel.user).add(rel.provider);
    }
  }
  for (const [br, blockers] of blockedByMap) {
    for (const p of blockers) dependentsCount.set(p, (dependentsCount.get(p) || 0) + 1);
  }
  for (const c of conflicts) {
    conflictsMap.get(c.a)?.add(c.b);
    conflictsMap.get(c.b)?.add(c.a);
  }

  const remaining = new Set(works.map(w => w.branch));
  const resolved = new Set();
  const mergeOrder = [];
  const prRank = w => (w.prState === "open" && w.prNumber ? w.prNumber : (w.prNumber ? 10000 + w.prNumber : 99999));
  while (remaining.size) {
    const candidates = [...remaining].map(br => {
      const blockers = [...(blockedByMap.get(br) || [])].filter(p => !resolved.has(p));
      return { br, unblocked: blockers.length };
    });
    const minWait = Math.min(...candidates.map(c => c.unblocked));
    const tier = candidates.filter(c => c.unblocked === minWait).map(c => c.br);
    tier.sort((aName, bName) => {
      const wa = byBranch.get(aName), wb = byBranch.get(bName);
      const ca = conflictsMap.get(aName)?.size || 0, cb = conflictsMap.get(bName)?.size || 0;
      if (ca !== cb) return ca - cb;
      const da = dependentsCount.get(aName) || 0, dbCount = dependentsCount.get(bName) || 0;
      if (da !== dbCount) return dbCount - da;
      const pa = prRank(wa), pb = prRank(wb);
      if (pa !== pb) return pa - pb;
      return aName.localeCompare(bName);
    });
    const pick = tier[0];
    const w = byBranch.get(pick);
    const blockedBy = [...(blockedByMap.get(pick) || [])];
    const conflictsWith = [...(conflictsMap.get(pick) || [])];
    mergeOrder.push({
      branch: w.branch,
      prNumber: w.prNumber,
      prState: w.prState,
      ahead: w.ahead,
      behind: w.behind,
      blockedBy,
      conflictsWith,
      ready: blockedBy.length === 0 && conflictsWith.length === 0
    });
    remaining.delete(pick);
    resolved.add(pick);
  }

  const summaryLines = [];
  for (const s of stacked.slice(0, 3)) summaryLines.push(s.reason);
  for (const r of relations.slice(0, 3)) summaryLines.push(r.reason);
  for (const c of conflicts.slice(0, 2)) summaryLines.push(c.reason);
  for (const sb of syncedBranches.slice(0, 2)) {
    summaryLines.push(`${sb.branch} dalı ${into} ile aynı (+0 ileride), henüz yeni değişiklik yok.`);
  }
  if (mergeOrder.length >= 2) {
    summaryLines.push(
      "Önerilen birleştirme sırası: " +
      mergeOrder.map(m => m.prNumber ? `PR #${m.prNumber} (${m.branch})` : m.branch).join(" → ") + "."
    );
  }

  return {
    into,
    intoHead: ih,
    works: works.map(({ added, ancestorSet, created, ...w }) => w),
    syncedBranches,
    stacked,
    relations,
    conflicts,
    mergeOrder,
    summaryLines: summaryLines.slice(0, 8)
  };
}

export function registerVersions({ db, route, ownApp, need, ghApi, slugify, confirmRemoteCommit, userById, appHost = "app.gitmapp.com" }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_git_remotes (
      app_id TEXT PRIMARY KEY REFERENCES apps(id) ON DELETE CASCADE, url TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS project_git_names (
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE, login TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY(app_id,login));
    CREATE TABLE IF NOT EXISTS project_commits (
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
      sha TEXT NOT NULL, parent TEXT, message TEXT NOT NULL, html TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), PRIMARY KEY(app_id,sha));
    CREATE TABLE IF NOT EXISTS project_branches (
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE, name TEXT NOT NULL, head TEXT NOT NULL,
      PRIMARY KEY(app_id,name), FOREIGN KEY(app_id,head) REFERENCES project_commits(app_id,sha));
    CREATE TABLE IF NOT EXISTS project_pulls (
      app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
      number INTEGER NOT NULL,
      head TEXT NOT NULL,
      base TEXT NOT NULL DEFAULT 'main',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT 'open',
      head_sha TEXT,
      merge_sha TEXT,
      created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      merged_at TEXT,
      PRIMARY KEY(app_id, number));
  `);
  const sql = statement => db.prepare(statement);
  const localHead = (id, name) => sql("SELECT head FROM project_branches WHERE app_id=? AND name=?").get(id, name)?.head;
  const formatLocalPull = p => p ? ({
    number: p.number, title: p.title, body: p.body || "", state: p.state,
    head: p.head, base: p.base, draft: false, url: null, source: "gitmapp",
    headSha: p.head_sha || null, mergeSha: p.merge_sha || null,
    created: p.created, updated: p.updated, mergedAt: p.merged_at || null
  }) : null;
  const localPulls = appId => sql("SELECT * FROM project_pulls WHERE app_id=? ORDER BY (state='open') DESC, number DESC LIMIT 40").all(appId).map(formatLocalPull);
  const localPrForBranch = (appId, head) => {
    const p = sql("SELECT * FROM project_pulls WHERE app_id=? AND head=? ORDER BY (state='open') DESC, number DESC LIMIT 1").get(appId, head);
    return p ? formatLocalPull(p) : null;
  };
  const insertCommit = (id, parent, message, html) => {
    const sha = randomBytes(20).toString("hex");
    sql("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES(?,?,?,?,?)").run(id, sha, parent, message, html);
    return sha;
  };
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try { const value = fn(); db.exec("COMMIT"); return value; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  }
  function project(ctx) {
    need(ctx.user, 401, "Sürüm kontrolünü kullanmak için giriş yapın.");
    const app = ownApp(ctx.user, ctx.params.id);
    need(app.owner_id === ctx.user.id, 403, "Sürüm kontrolü proje sahibine aittir.");
    return app;
  }
  async function github(user, method, path, body) {
    need(user.github_token, 412, "GitHub hesabınızı bağlayın.");
    const result = await ghApi(user.github_token, method, path, body);
    if (result.ok) return result.data;
    if (result.status === 401) need(false, 412, "GitHub oturumunun süresi doldu. Hesabı yeniden bağlayın.");
    if (result.status === 403 || result.status === 429) need(false, result.status, "GitHub işlemi engelledi. Depo iznini, dal korumasını ve istek sınırını kontrol edin.");
    if (path === "/user/repos" && result.status === 422) need(false, 409, "GitHub bu depo adını kabul etmedi. Başka bir ad dene.");
    if (result.status === 409 || result.status === 422) need(false, 409, "GitHub değişikliği kabul etmedi. Dal adını, dal korumasını ve son commit’i kontrol edin.");
    if (result.status === 404) need(false, 404, "GitHub deposu, dalı veya dosyası bulunamadı.");
    need(false, 502, "GitHub şu anda yanıt veremiyor.");
  }
  function source(ctx) {
    const value = ctx.url.searchParams.get("source") || "gitmapp";
    need(["gitmapp","github"].includes(value), 400, "Sürüm kaynağı geçersiz.");
    return value;
  }
  function localInit(app) {
    if (localHead(app.id, "main")) return;
    transaction(() => {
      if (localHead(app.id, "main")) return;
      const sha = insertCommit(app.id, null, "Projenin ilk kaydı", app.html);
      sql("INSERT INTO project_branches VALUES(?,?,?)").run(app.id, "main", sha);
    });
  }
  function binding(app, ctx) {
    const custom = sql("SELECT url FROM project_git_remotes WHERE app_id=?").get(app.id);
    const url = custom?.url || app.github_repo;
    if (!url) return null;
    const repo = linkedRepo({github_repo:url}, ctx.user, need);
    return { repo, custom:!!custom };
  }
  function target(app, ctx) {
    const current = binding(app, ctx);
    need(current && ctx.body.repo === current.repo, 409, "Bağlı depo değişti. Sürüm panelini yenileyin.");
    return "/repos/" + current.repo;
  }
  // v5.77 — Yeni sohbet penceresindeki depo seçici: bağlı hesabın yazabildiği depolar (Claude Code tarzı ortam seçimi)
  route("GET", "/api/me/github/repos", async ctx => {
    need(ctx.user, 401, "Depoları görmek için giriş yapın.");
    if (!ctx.user.github_token) return { setup:"account", repos:[] };
    const q = String(ctx.url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
    const page = Number(ctx.url.searchParams.get("page") || 1);
    need(Number.isSafeInteger(page) && page >= 1, 400, "Geçersiz depo sayfası.");
    const list = await github(ctx.user, "GET", "/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator" + (page > 1 ? "&page=" + page : ""));
    const repos = (Array.isArray(list) ? list : [])
      .filter(r => r && r.full_name && !r.archived && !r.disabled && r.permissions?.push !== false)
      .filter(r => !q || r.full_name.toLowerCase().includes(q) || String(r.description || "").toLowerCase().includes(q))
      .map(r => ({ full_name:r.full_name, name:r.name, private:!!r.private, default_branch:r.default_branch || "main",
        description:String(r.description || "").slice(0, 140), pushed_at:r.pushed_at || null, url:r.html_url }));
    return { login:ctx.user.github_login || null, repos, nextPage:list?.length === 100 ? page + 1 : null };
  });
  route("POST", "/api/me/github/repos", async ctx => {
    need(ctx.user, 401, "Depo oluşturmak için giriş yap.");
    const name = String(ctx.body.name || "").trim();
    need(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(name), 400, "Depo adını harf veya rakamla başlat. Nokta, tire ve alt çizgi kullanabilirsin.");
    const repo = await github(ctx.user, "POST", "/user/repos", { name, private:true, auto_init:true });
    return { full_name:repo.full_name, name:repo.name, default_branch:repo.default_branch, private:repo.private, url:repo.html_url };
  });
  const root = "/api/apps/:id/git";
  registerDelivery({route,root,project,target,github,need,remoteHead,confirmRemoteCommit});
  route("POST", root + "/link", async ctx => {
    const app = project(ctx);
    const input = String(ctx.body.repo || "").trim().replace(/\.git\/?$/i, "");
    const match = /^(?:https:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)\/?$/.exec(input);
    need(match && match[1].toLowerCase() === ctx.user.github_login?.toLowerCase() && ![".", ".."].includes(match[2]),
      400, "Bağlı GitHub hesabınıza ait bir depo girin. Örnek: kullanici/proje");
    const path = "/repos/" + match[1] + "/" + match[2];
    const info = await github(ctx.user, "GET", path);
    need(info.owner?.login.toLowerCase() === ctx.user.github_login.toLowerCase() && info.permissions?.push && !info.archived && !info.disabled,
      403, "Bu depo için yazma yetkisi gerekli.");
    const branches = await github(ctx.user, "GET", path + "/branches?per_page=1");
    need(branches.length, 409, "Bu depo henüz boş. İlk commit içeren bir depo seçin veya panelden yeni depo oluşturun.");
    sql("INSERT INTO project_git_remotes VALUES(?,?) ON CONFLICT(app_id) DO UPDATE SET url=excluded.url").run(app.id, info.html_url);
    return { repo:info.full_name };
  });
  route("POST", root + "/unlink", ctx => {
    const app = project(ctx);
    const url = "https://github.com/" + String(ctx.body.repo || "");
    need(sql("DELETE FROM project_git_remotes WHERE app_id=? AND url=?").run(app.id, url).changes, 409, "Depo bağlantısı değişti. Paneli yenileyin.");
    return { ok:true };
  });
  route("POST", root + "/repository", async ctx => {
    const app = project(ctx), { body } = ctx;
    if (app.github_repo) return { repo: linkedRepo(app, ctx.user, need) };
    const login = ctx.user.github_login;
    need(login && ctx.user.github_token, 412, "GitHub hesabınızı bağlayın.");
    const requestedName = typeof body?.name === "string" ? body.name.trim() : "";
    if (requestedName) {
      need(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(requestedName), 400, "Depo adını harf veya rakamla başlat. Nokta, tire ve alt çizgi kullanabilirsin.");
    }
    const defaultReserved = requestedName || ("gitmapp-" + slugify(app.title) + "-" + randomBytes(8).toString("hex"));
    // Reserve the generated destination before the API call so a lost response can be retried.
    sql("INSERT OR IGNORE INTO project_git_names VALUES(?,?,?)").run(app.id, login, defaultReserved);
    const {name} = sql("SELECT name FROM project_git_names WHERE app_id=? AND login=?").get(app.id, login);
    const path = "/repos/" + login + "/" + name;
    let repo;
    const existing = await ghApi(ctx.user.github_token, "GET", path);
    if (existing.ok) repo = existing.data;
    else {
      need(existing.status === 404, existing.status === 401 ? 412 : 502, "Depo bilgisi okunamadı. GitHub bağlantısını kontrol edin.");
      repo = await github(ctx.user, "POST", "/user/repos", { name, private: body?.private === true, auto_init: true, description: app.title + " · Gitmapp" });
    }
    need(repo.full_name?.toLowerCase() === (login + "/" + name).toLowerCase(), 409, "GitHub hesabı ve hedef depo eşleşmiyor.");
    const initialHtml = typeof body?.initialHtml === "string" && body.initialHtml.length <= MAX_PROJECT_HTML ? body.initialHtml : (body?.pushCurrent === true ? app.html : "");
    if (initialHtml) {
      confirmRemoteCommit?.(app, initialHtml);
      const curFile = await ghApi(ctx.user.github_token, "GET", path + "/contents/index.html");
      await ghApi(ctx.user.github_token, "PUT", path + "/contents/index.html", {
        message: "Gitmapp: ilk proje sürümü",
        content: Buffer.from(initialHtml).toString("base64"),
        ...(curFile.ok && curFile.data?.sha ? { sha: curFile.data.sha } : {})
      });
    }
    sql("UPDATE apps SET github_repo=? WHERE id=? AND github_repo IS NULL").run(repo.html_url, app.id);
    return { repo: linkedRepo(project(ctx), ctx.user, need) };
  });

  route("GET", root, async ctx => {
    const app = project(ctx);
    if (source(ctx) === "gitmapp") {
      localInit(app);
      return { repo: null, defaultBranch: "main", branches: sql("SELECT name FROM project_branches WHERE app_id=? ORDER BY name").all(app.id).map(b => b.name) };
    }
    if (!ctx.user.github_token) return { setup:"account" };
    const remote = binding(app, ctx);
    if (!remote) return { setup:"repository" };
    const {repo} = remote;
    const base = "/repos/" + repo;
    const page = Number(ctx.url.searchParams.get("page") || 1);
    need(Number.isSafeInteger(page) && page >= 1, 400, "Geçersiz sayfa.");
    const [info, branches] = await Promise.all([github(ctx.user, "GET", base), github(ctx.user, "GET", base + "/branches?per_page=100&page=" + page)]);
    return { repo, custom:remote.custom, defaultBranch: info.default_branch, branches: branches.map(b => b.name), more: branches.length === 100 };
  });

  route("GET", root + "/branches", async ctx => {
    const app = project(ctx);
    if (source(ctx) === "gitmapp") {
      localInit(app);
      const rows = sql(`SELECT b.name, b.head, c.message, c.created
        FROM project_branches b LEFT JOIN project_commits c ON c.app_id=b.app_id AND c.sha=b.head
        WHERE b.app_id=? ORDER BY (b.name='main') DESC, b.name`).all(app.id);
      return {
        source: "gitmapp",
        defaultBranch: "main",
        branches: rows.map(r => ({
          name: r.name, sha: r.head, isDefault: r.name === "main", protected: r.name === "main",
          message: r.message || "", updated: r.created || null
        }))
      };
    }
    if (!ctx.user.github_token) return { setup: "account", source: "github", branches: [] };
    const remote = binding(app, ctx);
    if (!remote) return { setup: "repository", source: "github", branches: [] };
    const reqRepo = ctx.url.searchParams.get("repo");
    need(!reqRepo || remote.repo === reqRepo, 409, "Bağlı depo değişti. Paneli yenileyin.");
    const base = "/repos/" + remote.repo;
    const [info, branches] = await Promise.all([
      github(ctx.user, "GET", base),
      github(ctx.user, "GET", base + "/branches?per_page=60")
    ]);
    const def = info.default_branch || "main";
    const list = (Array.isArray(branches) ? branches : []).map(b => ({
      name: b.name, sha: b.commit?.sha || "", protected: !!b.protected, isDefault: b.name === def
    })).sort((a, b) => (a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1));
    return { source: "github", repo: remote.repo, defaultBranch: def, branches: list };
  });

  route("DELETE", root + "/branches", async ctx => {
    const app = project(ctx);
    const rawName = ctx.url.searchParams.get("name") || ctx.body?.name;
    const name = checkBranch(rawName, need);
    const src = ctx.url.searchParams.get("source") || (ctx.body?.repo ? "github" : "gitmapp");
    need(["gitmapp", "github"].includes(src), 400, "Sürüm kaynağı geçersiz.");
    if (src === "gitmapp") {
      need(name !== "main", 400, "Varsayılan dal silinemez.");
      localInit(app);
      const del = sql("DELETE FROM project_branches WHERE app_id=? AND name=?").run(app.id, name);
      need(del.changes > 0, 404, "Dal bulunamadı.");
      return { ok: true, deleted: name, source: "gitmapp" };
    }
    const remote = binding(app, ctx);
    const reqRepo = ctx.url.searchParams.get("repo") || ctx.body?.repo;
    need(remote && (!reqRepo || remote.repo === reqRepo), 409, "Bağlı depo değişti. Paneli yenileyin.");
    const base = "/repos/" + remote.repo;
    const info = await github(ctx.user, "GET", base);
    need(name !== (info.default_branch || "main"), 400, "Varsayılan dal silinemez.");
    await github(ctx.user, "DELETE", base + "/git/refs/heads/" + name.split("/").map(encode).join("/"));
    return { ok: true, deleted: name, source: "github", repo: remote.repo };
  });

  async function remoteHead(user, base, name) {
    const ref = await github(user, "GET", base + "/git/ref/heads/" + name.split("/").map(encode).join("/"));
    need(ref.ref === "refs/heads/" + name && ref.object?.type === "commit", 404, "Dal bulunamadı.");
    return ref.object.sha;
  }
  route("GET", root + "/branch", async ctx => {
    const app = project(ctx);
    const name = checkBranch(ctx.url.searchParams.get("name"), need);
    if (source(ctx) === "gitmapp") {
      localInit(app);
      const head = localHead(app.id, name);
      need(head, 404, "Dal bulunamadı.");
      const {html} = sql("SELECT html FROM project_commits WHERE app_id=? AND sha=?").get(app.id, head);
      const history = sql(`WITH RECURSIVE chain(sha,parent,message,created,depth) AS (
        SELECT sha,parent,message,created,1 FROM project_commits WHERE app_id=? AND sha=?
        UNION ALL SELECT c.sha,c.parent,c.message,c.created,p.depth+1 FROM chain p JOIN project_commits c ON c.app_id=? AND c.sha=p.parent WHERE p.depth<20
      ) SELECT sha,message,created FROM chain ORDER BY depth`).all(app.id, head, app.id);
      return { head, html, history };
    }
    const remote = binding(app, ctx);
    need(remote && remote.repo === ctx.url.searchParams.get("repo"), 409, "Bağlı depo değişti. Paneli yenileyin.");
    const base = "/repos/" + remote.repo;
    const head = await remoteHead(ctx.user, base, name);
    const [file, history] = await Promise.all([
      ghApi(ctx.user.github_token, "GET", base + "/contents/index.html?ref=" + head),
      github(ctx.user, "GET", base + "/commits?per_page=20&sha=" + head)
    ]);
    need(file.ok || file.status === 404, 502, "index.html GitHub’dan okunamadı.");
    let html = null;
    if (file.ok) {
      need(file.data?.type === "file" && file.data.size <= MAX_PROJECT_HTML * 4, 422, "Bu index.html Stüdyo’da açılamıyor.");
      const blob = file.data.encoding === "none" ? await github(ctx.user, "GET", base + "/git/blobs/" + file.data.sha) : file.data;
      need(blob.encoding === "base64" && typeof blob.content === "string", 422, "GitHub dosya içeriğini döndürmedi.");
      html = Buffer.from(blob.content, "base64").toString("utf8");
      need(html.length <= MAX_PROJECT_HTML, 413, "index.html Stüdyo boyut sınırını aşıyor.");
    }
    return { head, html, history: history.map(c => ({ sha:c.sha, message:c.commit.message, created:c.commit.author?.date })) };
  });

  // Dal haritası: her dalın ana dala göre konumu, yükü, PR'ı ve canlıya çıkış hattı.
  const insightCache = new Map();
  const ago = iso => iso ? Date.now() - Date.parse(iso) : Infinity;
  const DAY = 86400000;
  const refPath = name => name.split("/").map(encode).join("/");
  function activity(lastDate, ahead, isDefault) {
    if (!isDefault && ahead === 0) return "birlesti";
    const age = ago(lastDate);
    return age < 3 * DAY ? "aktif" : age < 14 * DAY ? "beklemede" : "durgun";
  }
  function relation(ahead, behind) {
    if (!ahead && !behind) return "esit";
    if (ahead && !behind) return "onde";
    if (!ahead && behind) return "geride";
    return "ayristi";
  }
  function lineDiff(base, head) {
    const count = text => { const m = new Map(); for (const l of String(text || "").split("\n")) { const k = l.trim(); if (k) m.set(k, (m.get(k) || 0) + 1); } return m; };
    const a = count(base), b = count(head);
    let additions = 0, deletions = 0;
    for (const [k, n] of b) additions += Math.max(0, n - (a.get(k) || 0));
    for (const [k, n] of a) deletions += Math.max(0, n - (b.get(k) || 0));
    return { additions, deletions };
  }
  function localInsights(app) {
    localInit(app);
    const rows = sql("SELECT name, head FROM project_branches WHERE app_id=? ORDER BY name").all(app.id);
    const commit = sql("SELECT sha,parent,message,created FROM project_commits WHERE app_id=? AND sha=?");
    const htmlOf = sha => sql("SELECT html FROM project_commits WHERE app_id=? AND sha=?").get(app.id, sha)?.html || "";
    const chain = head => { const out = []; let sha = head; while (sha && out.length < 400) { const c = commit.get(app.id, sha); if (!c) break; out.push(c); sha = c.parent; } return out; };
    const mainHead = localHead(app.id, "main");
    const mainChain = chain(mainHead), mainSet = new Set(mainChain.map(c => c.sha));
    const branches = rows.map(({ name, head }) => {
      const own = chain(head), isDefault = name === "main";
      const forkAt = own.findIndex(c => mainSet.has(c.sha));
      const ahead = isDefault ? 0 : forkAt < 0 ? own.length : forkAt;
      const base = isDefault || forkAt < 0 ? null : own[forkAt].sha;
      const behind = isDefault ? 0 : base ? mainChain.findIndex(c => c.sha === base) : mainChain.length;
      const last = own[0];
      const diff = isDefault ? { additions:0, deletions:0 } : lineDiff(htmlOf(mainHead), htmlOf(head));
      const changed = diff.additions + diff.deletions;
      return { name, head, isDefault, ahead, behind, relation:relation(ahead, behind), state:activity(last?.created, ahead, isDefault),
        mergeBase: base, additions:diff.additions, deletions:diff.deletions,
        files: changed ? [{ name:"index.html", status:"modified", additions:diff.additions, deletions:diff.deletions }] : [],
        last: last ? { sha:last.sha, message:last.message, date:last.created, author:null } : null,
        commits: own.slice(0, isDefault ? 8 : Math.min(ahead, 8)).map(c => ({ sha:c.sha, message:c.message, date:c.created, author:null })), pr: isDefault ? null : localPrForBranch(app.id, name) };
    });
    const live = app.pages_url || (app.status === "published" && app.slug ? "https://" + appHost + "/" + app.slug : null);
    return { source:"gitmapp", repo:null, defaultBranch:"main", branches, pulls: localPulls(app.id),
      pipeline:{ commit: branches.find(b => b.isDefault)?.last || null,
        saved: app.updated || null, published: app.published_at || null, status: app.status || "draft", live, runs:[], deployments:[] } };
  }
  async function githubInsights(app, ctx) {
    if (!ctx.user.github_token) return { setup:"account" };
    const remote = binding(app, ctx);
    if (!remote) return { setup:"repository" };
    const base = "/repos/" + remote.repo, token = ctx.user.github_token;
    const soft = async path => { try { const r = await ghApi(token, "GET", path); return r.ok ? r.data : null; } catch { return null; } };
    const [info, list] = await Promise.all([github(ctx.user, "GET", base), github(ctx.user, "GET", base + "/branches?per_page=30")]);
    const main = info.default_branch;
    const [mainLog, pulls, runs, deps] = await Promise.all([
      soft(base + "/commits?per_page=8&sha=" + encode(main)),
      soft(base + "/pulls?state=all&per_page=30&sort=updated&direction=desc"),
      soft(base + "/actions/runs?per_page=10"),
      soft(base + "/deployments?per_page=5")]);
    const prOf = name => {
      const all = (pulls || []).filter(p => p.head?.ref === name && p.head?.repo?.full_name === remote.repo);
      const p = all.find(x => x.state === "open") || all[0];
      return p ? { number:p.number, title:p.title, state:p.merged_at ? "merged" : p.state, draft:!!p.draft, url:p.html_url, author:p.user?.login || null } : null;
    };
    const short = c => c && ({ sha:c.sha, message:String(c.commit?.message || "").split("\n")[0].slice(0, 200), date:c.commit?.author?.date || c.commit?.committer?.date || null, author:c.author?.login || c.commit?.author?.name || null });
    const others = list.filter(b => b.name !== main).slice(0, 12);
    const compared = await Promise.all(others.map(b => soft(base + "/compare/" + refPath(main) + "..." + refPath(b.name))));
    const head = mainLog?.[0];
    const branches = [{ name:main, head:list.find(b => b.name === main)?.commit?.sha || head?.sha || null, isDefault:true, ahead:0, behind:0, relation:"esit",
      state:activity(head?.commit?.author?.date, 0, true), mergeBase:null, additions:0, deletions:0, files:[],
      last:short(head), commits:(mainLog || []).map(short), pr:null }];
    others.forEach((b, i) => {
      const c = compared[i];
      if (!c) { branches.push({ name:b.name, head:b.commit?.sha || null, isDefault:false, ahead:null, behind:null, relation:"bilinmiyor", state:"bilinmiyor", files:[], commits:[], last:null, pr:prOf(b.name), additions:0, deletions:0 }); return; }
      const files = (c.files || []).slice(0, 30).map(f => ({ name:f.filename, status:f.status, additions:f.additions, deletions:f.deletions }));
      const commits = (c.commits || []).slice(-8).reverse().map(short);
      const last = c.ahead_by ? short(c.commits[c.commits.length - 1]) : short(c.merge_base_commit);
      branches.push({ name:b.name, head:b.commit?.sha || null, isDefault:false, ahead:c.ahead_by, behind:c.behind_by, relation:relation(c.ahead_by, c.behind_by),
        state:activity(last?.date, c.ahead_by, false), mergeBase:c.merge_base_commit?.sha || null,
        additions:(c.files || []).reduce((n, f) => n + (f.additions || 0), 0), deletions:(c.files || []).reduce((n, f) => n + (f.deletions || 0), 0),
        files, commits, last, pr:prOf(b.name), compareUrl:c.html_url || null });
    });
    const deployments = await Promise.all((deps || []).slice(0, 3).map(async d => {
      const st = (await soft(base + "/deployments/" + d.id + "/statuses?per_page=1"))?.[0];
      return { id:d.id, environment:d.environment, ref:d.ref, sha:d.sha, created:d.created_at, state:st?.state || "pending", url:st?.environment_url || null, updated:st?.created_at || d.updated_at };
    }));
    return { source:"github", repo:remote.repo, url:info.html_url, defaultBranch:main, more:list.length === 30 || list.length - 1 > others.length, branches,
      pipeline:{ commit:short(head), live:deployments.find(d => d.state === "success" && d.url)?.url || app.pages_url || null, published:app.published_at || null, status:app.status || "draft",
        runs:(runs?.workflow_runs || []).map(r => ({ id:r.id, name:r.name || r.display_title, branch:r.head_branch, sha:r.head_sha, event:r.event, status:r.status, conclusion:r.conclusion,
          started:r.run_started_at || r.created_at, updated:r.updated_at, url:r.html_url })), deployments, actions:!!runs } };
  }
  route("GET", root + "/insights", async ctx => {
    const app = project(ctx), src = source(ctx);
    const key = app.id + ":" + src + ":" + ctx.user.id, hit = insightCache.get(key);
    if (src === "github" && hit && Date.now() - hit.at < 45000 && ctx.url.searchParams.get("fresh") !== "1") return { ...hit.data, cached:true };
    const data = src === "gitmapp" ? localInsights(app) : await githubInsights(app, ctx);
    data.checked = new Date().toISOString();
    if (src === "github" && !data.setup) { insightCache.set(key, { at:Date.now(), data }); if (insightCache.size > 500) insightCache.delete(insightCache.keys().next().value); }
    return data;
  });

  route("POST", root + "/branches", async ctx => {
    const app = project(ctx), { body } = ctx;
    const baseName = checkBranch(body.base, need), name = checkBranch(body.name, need);
    if (source(ctx) === "gitmapp") {
      return transaction(() => {
        const head = localHead(app.id, baseName);
        need(head && head === body.head, 409, changed);
        const conflict = sql(`SELECT 1 FROM project_branches WHERE app_id=? AND
          (name=? OR instr(name,?||'/')=1 OR instr(?,name||'/')=1)`).get(app.id, name, name, name);
        need(!conflict, 409, "Bu dal adı mevcut bir dalla çakışıyor.");
        sql("INSERT INTO project_branches VALUES(?,?,?)").run(app.id, name, head);
        return { name, head };
      });
    }
    const base = target(app, ctx);
    const head = await remoteHead(ctx.user, base, baseName);
    need(head === body.head, 409, changed);
    await github(ctx.user, "POST", base + "/git/refs", { ref: "refs/heads/" + name, sha: head });
    return { name, head };
  });

  route("POST", root + "/commits", async ctx => {
    const app = project(ctx), { body } = ctx;
    const name = checkBranch(body.name, need);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    need(message && message.length <= 200, 400, "1–200 karakterlik bir commit mesajı yazın.");
    need(typeof body.html === "string" && body.html.length > 0 && body.html.length <= MAX_PROJECT_HTML, 400, "Geçerli bir Stüdyo dosyası gerekli.");
    if (source(ctx) === "gitmapp") {
      return transaction(() => {
        const head = localHead(app.id, name);
        need(head && head === body.head, 409, changed);
        const old = sql("SELECT html FROM project_commits WHERE app_id=? AND sha=?").get(app.id, head);
        need(old.html !== body.html, 409, "Commit edilecek bir değişiklik yok.");
        const next = insertCommit(app.id, head, message, body.html);
        sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, name);
        return { head: next };
      });
    }
    confirmRemoteCommit?.(app, body.html);
    const base = target(app, ctx);
    const head = await remoteHead(ctx.user, base, name);
    need(head === body.head, 409, changed);
    const parent = await github(ctx.user, "GET", base + "/git/commits/" + head);
    const tree = await github(ctx.user, "POST", base + "/git/trees", { base_tree: parent.tree.sha, tree: [{ path:"index.html", mode:"100644", type:"blob", content:body.html }] });
    need(tree.sha !== parent.tree.sha, 409, "Commit edilecek bir değişiklik yok.");
    const commit = await github(ctx.user, "POST", base + "/git/commits", { message, tree:tree.sha, parents:[head] });
    await github(ctx.user, "PATCH", base + "/git/refs/heads/" + name.split("/").map(encode).join("/"), { sha:commit.sha, force:false });
    return { head:commit.sha };
  });

  // v5.80 — Oturum dalları: Gitmapp'te karşılaştır ve birleştir, GitHub'da PR durumu, PR aç ve birleştir
  const ancestors = (id, head, limit = 400) => {
    const seen = new Set(); let cur = head;
    const parent = sql("SELECT parent FROM project_commits WHERE app_id=? AND sha=?");
    while (cur && !seen.has(cur) && seen.size < limit) { seen.add(cur); cur = parent.get(id, cur)?.parent; }
    return seen;
  };
  route("GET", root + "/compare", async ctx => {
    const app = project(ctx);
    const from = checkBranch(ctx.url.searchParams.get("from"), need);
    const into = checkBranch(ctx.url.searchParams.get("into") || "main", need);
    if (source(ctx) === "gitmapp") {
      localInit(app);
      const fh = localHead(app.id, from), ih = localHead(app.id, into);
      need(fh && ih, 404, "Dal bulunamadı.");
      const intoSet = ancestors(app.id, ih), fromSet = ancestors(app.id, fh);
      const ahead = [...fromSet].filter(x => !intoSet.has(x)).length, behind = [...intoSet].filter(x => !fromSet.has(x)).length;
      return { source:"gitmapp", from, into, ahead, behind, merged: intoSet.has(fh), head: fh, intoHead: ih, pr: localPrForBranch(app.id, from) };
    }
    const remote = binding(app, ctx);
    need(remote && remote.repo === ctx.url.searchParams.get("repo"), 409, "Bağlı depo değişti. Paneli yenileyin.");
    const base = "/repos/" + remote.repo, owner = remote.repo.split("/")[0];
    const [cmp, pulls, fromHead] = await Promise.all([
      github(ctx.user, "GET", base + "/compare/" + encode(into) + "..." + encode(from)),
      github(ctx.user, "GET", base + "/pulls?state=all&per_page=5&head=" + encode(owner + ":" + from)),
      remoteHead(ctx.user, base, from).catch(() => null)
    ]);
    const pr = (Array.isArray(pulls) ? pulls : []).find(p => p.head?.ref === from) || null;
    return { source:"github", from, into, head: fromHead, ahead: cmp.ahead_by || 0, behind: cmp.behind_by || 0, merged: !!pr?.merged_at,
      pr: pr ? { number: pr.number, state: pr.merged_at ? "merged" : pr.state, url: pr.html_url, title: pr.title, draft: !!pr.draft, base: pr.base?.ref || into } : null };
  });
  // v5.86 — ortak atadan üç yönlü birleşim; hedef, kaynağın atasıysa ileri sarma
  const commitHtml = (id, sha) => sql("SELECT html FROM project_commits WHERE app_id=? AND sha=?").get(id, sha)?.html ?? "";
  function mergeBase(id, a, b) {
    const set = ancestors(id, a); const parent = sql("SELECT parent FROM project_commits WHERE app_id=? AND sha=?");
    let cur = b, n = 0; while (cur && !set.has(cur) && n++ < 400) cur = parent.get(id, cur)?.parent; return set.has(cur) ? cur : null;
  }
  function mergedHtml(id, fh, ih) {
    const lca = mergeBase(id, fh, ih);
    if (lca === ih) return commitHtml(id, fh);
    const r = merge3(lca ? commitHtml(id, lca) : "", commitHtml(id, ih), commitHtml(id, fh));
    need(!r.conflicts.length, 409, "Çakışma: iki çalışma aynı satırları farklı biçimde değiştirmiş (" + r.conflicts.length + " yer). Önce birlikte deneyip birini güncelle.");
    return r.html;
  }
  // Birleşimin önizlemesi: hiçbir dalı değiştirmeden birleşik dosyayı döndürür
  // v5.89 — GitHub: dosya okuma ve uzak birleşik önizleme
  async function remoteHtml(user, base, ref) {
    const file = await ghApi(user.github_token, "GET", base + "/contents/index.html?ref=" + encode(ref));
    if (!file.ok) { need(file.status === 404, 502, "index.html GitHub’dan okunamadı."); return ""; }
    const blob = file.data.encoding === "none" ? await github(user, "GET", base + "/git/blobs/" + file.data.sha) : file.data;
    need(blob.encoding === "base64" && typeof blob.content === "string", 422, "GitHub dosya içeriğini döndürmedi.");
    return Buffer.from(blob.content, "base64").toString("utf8");
  }
  async function remoteCombine(user, base, into, names) {
    const ih = await remoteHead(user, base, into); let html = await remoteHtml(user, base, ih); const heads = { [into]: ih };
    for (const n of names) {
      const fh = await remoteHead(user, base, n); heads[n] = fh;
      const cmp = await github(user, "GET", base + "/compare/" + encode(ih) + "..." + encode(fh));
      if (cmp.status === "identical" || cmp.status === "behind" || !cmp.ahead_by) continue;
      const mb = cmp.merge_base_commit?.sha;
      const r = merge3(mb ? await remoteHtml(user, base, mb) : "", html, await remoteHtml(user, base, fh));
      if (r.conflicts.length) return { ok: false, conflict: n, conflicts: r.conflicts.slice(0, 5), heads };
      html = r.html;
    }
    return { ok: true, html, heads };
  }
  route("GET", root + "/merge-preview", async ctx => {
    const app = project(ctx);
    const names = String(ctx.url.searchParams.get("branches") || "").split(",").filter(Boolean).map(n => checkBranch(n, need));
    const into = checkBranch(ctx.url.searchParams.get("into") || "main", need);
    need(names.length >= 1 && names.length <= 5, 400, "1–5 dal seçin.");
    if (source(ctx) === "github") {
      const remote = binding(app, ctx); need(remote && remote.repo === ctx.url.searchParams.get("repo"), 409, "Bağlı depo değişti. Paneli yenileyin.");
      return remoteCombine(ctx.user, "/repos/" + remote.repo, into, names);
    }
    localInit(app);
    let head = localHead(app.id, into); need(head, 404, "Dal bulunamadı.");
    let html = commitHtml(app.id, head); const heads = { [into]: head };
    for (const n of names) {
      const fh = localHead(app.id, n); need(fh, 404, "Dal bulunamadı: " + n); heads[n] = fh;
      if (ancestors(app.id, head).has(fh)) continue;
      const lca = mergeBase(app.id, fh, head);
      const r = merge3(lca ? commitHtml(app.id, lca) : "", html, commitHtml(app.id, fh));
      if (r.conflicts.length) return { ok: false, conflict: n, conflicts: r.conflicts.slice(0, 5), heads };
      html = r.html;
    }
    return { ok: true, html, heads };
  });
  async function remoteRelations(ctx, app, into) {
    const remote = binding(app, ctx); need(remote && remote.repo === ctx.url.searchParams.get("repo"), 409, "Bağlı depo değişti. Paneli yenileyin.");
    const base = "/repos/" + remote.repo, user = ctx.user;
    const names = String(ctx.url.searchParams.get("branches") || "").split(",").filter(Boolean).slice(0, 8).map(n => checkBranch(n, need)).filter(n => n !== into);
    const hidden = new Set(String(ctx.url.searchParams.get("hide") || "").split(",").filter(Boolean));
    const ih = await remoteHead(user, base, into), baseText = await remoteHtml(user, base, ih);
    const works = [];
    for (const n of names) {
      const fh = await remoteHead(user, base, n).catch(() => null); if (!fh) continue;
      const cmp = await github(user, "GET", base + "/compare/" + encode(ih) + "..." + encode(fh));
      if (!cmp.ahead_by) continue;
      const mbHtml = cmp.merge_base_commit?.sha ? await remoteHtml(user, base, cmp.merge_base_commit.sha) : "", html = await remoteHtml(user, base, fh);
      const a = mbHtml.split("\n"), b = html.split("\n"), kept = new Set(matchLines(a, b).map(p => p[1]));
      const first = sql("SELECT message FROM job_commits WHERE app_id=? AND branch=? ORDER BY created ASC LIMIT 1").get(app.id, n);
      works.push({ branch: n, head: fh, title: (first?.message || cmp.commits?.at(-1)?.commit?.message || n).split("\n")[0].slice(0, 90), status: null, review: /-inceleme-[0-9a-f]{6}$/.test(n), added: b.filter((_, i) => !kept.has(i)).join("\n"), html, mbHtml });
    }
    const relations = relate(works, baseText, hidden), conflicts = [];
    for (let i = 0; i < works.length; i++) for (let j = i + 1; j < works.length; j++) {
      const a = works[i], b = works[j]; const first = merge3(a.mbHtml, baseText, a.html);
      const r = merge3(b.mbHtml, first.html, b.html);
      if (r.conflicts.length || first.conflicts.length) conflicts.push({ a: a.branch, b: b.branch, count: r.conflicts.length, reason: "“" + a.title + "” ve “" + b.title + "” aynı yeri farklı biçimde değiştiriyor." });
    }
    return { into, intoHead: ih, works: works.map(({ added, html, mbHtml, ...w }) => w), relations, conflicts };
  }
  route("GET", root + "/relations", async ctx => {
    const app = project(ctx);
    const into = checkBranch(ctx.url.searchParams.get("into") || "main", need);
    if (source(ctx) === "github") return remoteRelations(ctx, app, into);
    localInit(app);
    const ih = localHead(app.id, into); need(ih, 404, "Dal bulunamadı.");
    const hidden = new Set(String(ctx.url.searchParams.get("hide") || "").split(",").filter(Boolean));
    const rel = analyzeLocalBranchRelations(db, app.id, { into, hidden });
    return {
      into: rel.into,
      intoHead: rel.intoHead,
      works: rel.works,
      relations: rel.relations,
      conflicts: rel.conflicts,
      stacked: rel.stacked,
      mergeOrder: rel.mergeOrder
    };
  });

  // v5.89 — GitHub: birlikte doğrulanan çalışmalardan tek “birlikte” dalı ve PR (ana dal değişmez, birleştirme PR'dan)
  route("POST", root + "/together", async ctx => {
    const app = project(ctx), { body } = ctx;
    need(source(ctx) === "github", 400, "Gitmapp projelerinde çalışmalar doğrudan birleştirilir.");
    const base = target(app, ctx), owner = base.split("/")[2];
    const into = checkBranch(body.into || "main", need);
    const names = (Array.isArray(body.branches) ? body.branches : []).map(n => checkBranch(n, need));
    need(names.length >= 2 && names.length <= 5, 400, "2–5 çalışma seçin.");
    const r = await remoteCombine(ctx.user, base, into, names);
    // önizlenen sürüm değişmediyse devam: başka biri dalı ilerlettiyse eski önizleme geçersiz
    for (const n of [into, ...names]) need(body.heads?.[n] === r.heads[n], 409, "“" + n + "” dalı sen önizlerken ilerledi. Birlikte önizlemeyi yenile ve yeniden kontrol et.");
    need(r.ok, 409, "Çakışma: “" + r.conflict + "” diğerleriyle aynı satırları değiştiriyor.");
    confirmRemoteCommit?.(app, r.html);
    const name = "gitmapp/birlikte-" + createHash("sha1").update(names.slice().sort().join(",")).digest("hex").slice(0, 8);
    const ref = base + "/git/refs/heads/" + name.split("/").map(encode).join("/");
    const existing = await ghApi(ctx.user.github_token, "GET", base + "/git/ref/heads/" + name.split("/").map(encode).join("/"));
    const parent = existing.ok ? existing.data.object.sha : r.heads[into];
    if (!existing.ok) await github(ctx.user, "POST", base + "/git/refs", { ref: "refs/heads/" + name, sha: parent });
    const pc = await github(ctx.user, "GET", base + "/git/commits/" + parent);
    const tree = await github(ctx.user, "POST", base + "/git/trees", { base_tree: pc.tree.sha, tree: [{ path: "index.html", mode: "100644", type: "blob", content: r.html }] });
    let head = parent;
    if (tree.sha !== pc.tree.sha) {
      const commit = await github(ctx.user, "POST", base + "/git/commits", { message: "Birlikte: " + names.join(" + ") + " → " + into, tree: tree.sha, parents: [parent] });
      await github(ctx.user, "PATCH", ref, { sha: commit.sha, force: false }); head = commit.sha;
    }
    const titles = body.titles && typeof body.titles === "object" ? body.titles : {};
    const text = "## Amaç\nBirbirine bağlı çalışmaları birlikte yayına almak.\n\n## Kapsadığı çalışmalar\n" + names.map(n => "- " + String(titles[n] || n).slice(0, 140) + " (`" + n + "` @ " + r.heads[n].slice(0, 7) + ")").join("\n")
      + "\n\n## Çalıştırılan kontroller\n- Gitmapp birlikte önizleme: " + names.length + " çalışma `" + into + "` @ " + r.heads[into].slice(0, 7) + " üzerine çakışmasız birleşti\n" + String(body.checks || "").slice(0, 1500);
    const title = "Birlikte: " + names.map(n => String(titles[n] || n).slice(0, 40)).join(" + ");
    const open = await github(ctx.user, "GET", base + "/pulls?state=open&per_page=5&head=" + encode(owner + ":" + name));
    const found = (Array.isArray(open) ? open : []).find(p => p.head?.ref === name);
    if (found) { const u = await github(ctx.user, "PATCH", base + "/pulls/" + found.number, { title: title.slice(0, 200), body: text }); return { branch: name, head, number: found.number, url: u.html_url || found.html_url, updated: true }; }
    const pr = await github(ctx.user, "POST", base + "/pulls", { title: title.slice(0, 200), head: name, base: into, body: text });
    return { branch: name, head, number: pr.number, url: pr.html_url, updated: false };
  });

  route("POST", root + "/merge", async ctx => {
    const app = project(ctx), { body } = ctx;
    need(source(ctx) === "gitmapp", 400, "GitHub dalları çekme isteğiyle birleştirilir.");
    const from = checkBranch(body.from, need), into = checkBranch(body.into || "main", need);
    need(from !== into, 400, "Bir dal kendisiyle birleştirilemez.");
    localInit(app);
    return transaction(() => {
      const fh = localHead(app.id, from), ih = localHead(app.id, into);
      need(fh && ih, 404, "Dal bulunamadı.");
      need(!body.head || body.head === fh, 409, changed);
      // v5.86 — inceleme sonrası hedef dal ilerlediyse eski önizleme/test geçersizdir
      need(!body.intoHead || body.intoHead === ih, 409, "“" + into + "” dalı sen incelerken ilerledi. Birleşimi yeniden önizle ve kontrol et.");
      const syncingDefault = (from === "main" || from === "master") && into !== "main" && into !== "master";
      need(!ancestors(app.id, ih).has(fh), 409, syncingDefault ? "Bu dal zaten ana dalla güncel." : "Bu dal zaten birleştirilmiş.");
      const html = mergedHtml(app.id, fh, ih);
      if (syncingDefault) {
        // Tek ebeveynli geçmişte dalı ana dalın ucuna taşır: main dokunulmaz, behind 0 olur.
        const next = ancestors(app.id, fh).has(ih)
          ? fh
          : insertCommit(app.id, fh, "Güncelle: " + into + " ← " + from, html);
        sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, into);
        sql("UPDATE project_pulls SET head_sha=?, updated=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE app_id=? AND head=? AND base=? AND state='open'").run(next, app.id, into, from);
        return { head: next, into, from, synced: true };
      }
      const next = insertCommit(app.id, ih, "Birleştir: " + from + " → " + into, html);
      sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, into);
      // Birleştirilen dalın başı da birleştirme commit'ini gösterir: dal "birleştirildi" olarak görünür, üzerinde devam edilebilir
      sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, from);
      sql("UPDATE project_pulls SET state='merged', head_sha=?, merge_sha=?, merged_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE app_id=? AND head=? AND base=? AND state='open'").run(fh, next, app.id, from, into);
      if (into === "main") sql("UPDATE apps SET html=? WHERE id=?").run(html, app.id);
      return { head: next, into, from };
    });
  });
  // ---------- v5.86 — Sunucu tarafı iş kaydı: sekme kapalı olsa da üretilen sonuç doğru dala yazılır ----------
  db.exec(`CREATE TABLE IF NOT EXISTS job_commits(job_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, app_id TEXT NOT NULL, source TEXT NOT NULL, repo TEXT,
    branch TEXT NOT NULL, base_head TEXT NOT NULL, message TEXT NOT NULL, html TEXT, status TEXT NOT NULL, sha TEXT, review_branch TEXT, error TEXT,
    tries INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL)`);
  const JC_COLS = "job_id,app_id,source,repo,branch,base_head,message,status,sha,review_branch,error,tries,created,updated";
  const jobRow = id => sql("SELECT " + JC_COLS + " FROM job_commits WHERE job_id=?").get(id) || null;
  const jcSet = (id, f) => { const k = Object.keys(f); sql("UPDATE job_commits SET " + k.map(x => x + "=?").join(",") + ",updated=? WHERE job_id=?").run(...k.map(x => f[x]), Date.now(), id); };
  const MARK = id => "Gitmapp-Job: " + id;
  const reviewName = (row) => row.branch.slice(0, 80) + "-inceleme-" + row.job_id.slice(0, 6);
  // Sunucu tarafı kontrol: yarıda kesilmiş ya da bozuk sonuç dala yazılmaz
  const shapeOk = h => typeof h === "string" && h.trim().length >= 200 && /<\/(html|body)>\s*$/i.test(h.trim()) && (h.match(/<script\b/gi) || []).length === (h.match(/<\/script>/gi) || []).length && (h.match(/<style\b/gi) || []).length === (h.match(/<\/style>/gi) || []).length;

  function jobSpec(user, spec) {
    if (!spec || typeof spec !== "object" || !user) return null;
    const app = ownApp(user, String(spec.appId || ""));
    need(app.owner_id === user.id, 403, "Sürüm kontrolü proje sahibine aittir.");
    const src = spec.source === "github" ? "github" : "gitmapp";
    const branch = checkBranch(spec.branch, need);
    need(typeof spec.head === "string" && /^[0-9a-f]{7,64}$/i.test(spec.head), 400, "Başlangıç sürümü geçersiz.");
    if (src === "github") { const remote = binding(app, { user }); need(remote && remote.repo === spec.repo, 409, "Bağlı depo değişti. Sürüm panelini yenileyin."); }
    const message = String(spec.message || "Stüdyo değişikliği").replace(/\s+/g, " ").trim().slice(0, 120) || "Stüdyo değişikliği";
    return { app_id: app.id, source: src, repo: src === "github" ? spec.repo : null, branch, base_head: spec.head, message };
  }
  function localSave(row, html) {
    return transaction(() => {
      const cur = jobRow(row.job_id); if (["saved", "review", "nochange"].includes(cur?.status)) return cur;
      const head = localHead(row.app_id, row.branch);
      if (!head) { jcSet(row.job_id, { status: "failed", error: "Dal bulunamadı.", html: null }); return jobRow(row.job_id); }
      if (commitHtml(row.app_id, row.base_head) === html) { jcSet(row.job_id, { status: "nochange", sha: head, html: null, error: null }); return jobRow(row.job_id); }
      const sha = insertCommit(row.app_id, row.base_head, row.message, html);
      if (head === row.base_head) {
        sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(sha, row.app_id, row.branch);
        jcSet(row.job_id, { status: "saved", sha, html: null, error: null });
      } else {
        // Dal bu iş sürerken ilerledi: diğer değişiklikleri ezme, sonucu ayrı inceleme dalında sakla
        const name = reviewName(row);
        sql("INSERT OR REPLACE INTO project_branches VALUES(?,?,?)").run(row.app_id, name, sha);
        jcSet(row.job_id, { status: "review", sha, review_branch: name, html: null, error: "“" + row.branch + "” dalı bu iş sürerken ilerledi." });
      }
      return jobRow(row.job_id);
    });
  }
  async function remoteSave(row, html, user, app) {
    const remote = binding(app, { user }); need(remote && remote.repo === row.repo, 409, "Bağlı depo değişti.");
    const base = "/repos/" + remote.repo, mark = MARK(row.job_id);
    const head = await remoteHead(user, base, row.branch);
    // Önceki deneme (ör. zaman aşımı) aslında uygulanmış mı? Dalın son commit'lerinde iş işaretini ara
    if (head !== row.base_head) {
      const recent = await ghApi(user.github_token, "GET", base + "/commits?per_page=15&sha=" + encode(row.branch));
      const hit = recent.ok && Array.isArray(recent.data) ? recent.data.find(c => String(c.commit?.message || "").includes(mark)) : null;
      const top = hit ? null : await github(user, "GET", base + "/git/commits/" + head);
      if (hit || String(top?.message || "").includes(mark)) return { status: "saved", sha: hit ? hit.sha : head };
    }
    confirmRemoteCommit?.(app, html);
    const parent = await github(user, "GET", base + "/git/commits/" + row.base_head);
    const tree = await github(user, "POST", base + "/git/trees", { base_tree: parent.tree.sha, tree: [{ path: "index.html", mode: "100644", type: "blob", content: html }] });
    if (tree.sha === parent.tree.sha) return { status: "nochange", sha: row.base_head };
    const commit = await github(user, "POST", base + "/git/commits", { message: row.message + "\n\n" + mark, tree: tree.sha, parents: [row.base_head] });
    if (head === row.base_head) {
      try { await github(user, "PATCH", base + "/git/refs/heads/" + row.branch.split("/").map(encode).join("/"), { sha: commit.sha, force: false }); return { status: "saved", sha: commit.sha }; }
      catch (e) { if ((e.code ?? e.status) !== 409) throw e; }
    }
    const name = reviewName(row);
    const made = await ghApi(user.github_token, "POST", base + "/git/refs", { ref: "refs/heads/" + name, sha: commit.sha });
    if (!made.ok && made.status !== 422) need(false, 502, "İnceleme dalı oluşturulamadı.");
    return { status: "review", sha: commit.sha, review_branch: name, error: "“" + row.branch + "” dalı bu iş sürerken ilerledi." };
  }
  const saving = new Map();
  function saveJob(id) {
    if (saving.has(id)) return saving.get(id);
    const p = (async () => {
      const full = sql("SELECT * FROM job_commits WHERE job_id=?").get(id);
      if (!full || !full.html || !["saving", "failed"].includes(full.status)) return jobRow(id);
      jcSet(id, { status: "saving", tries: full.tries + 1 });
      if (!shapeOk(full.html)) { jcSet(id, { status: "rejected", error: "Sonuç yarıda kesilmiş ya da bozuk geldi; dala yazılmadı." }); return jobRow(id); }
      try {
        if (full.source === "gitmapp") return localSave(full, full.html);
        const user = userById?.(full.user_id); const app = user && sql("SELECT * FROM apps WHERE id=?").get(full.app_id);
        need(user && app, 404, "Proje bulunamadı.");
        const r = await remoteSave(full, full.html, user, app);
        jcSet(id, { status: r.status, sha: r.sha || null, review_branch: r.review_branch || null, error: r.error || null, html: null });
      } catch (e) {
        const known = typeof (e.code ?? e.status) === "number";
        jcSet(id, { status: "failed", error: known ? e.message : "GitHub yanıt vermedi. Yeniden denemede önce ilk isteğin uygulanıp uygulanmadığı kontrol edilir." });
      }
      return jobRow(id);
    })().finally(() => saving.delete(id));
    saving.set(id, p); return p;
  }
  // aiJob kancaları: iş başlarken kayıt satırı açılır, bitince sonuç dala yazılır
  function jobHooks(user, rawSpec) {
    const spec = jobSpec(user, rawSpec); if (!spec) return null;
    return {
      start(j) { sql("INSERT OR IGNORE INTO job_commits(job_id,user_id,app_id,source,repo,branch,base_head,message,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(j.id, user.id, spec.app_id, spec.source, spec.repo, spec.branch, spec.base_head, spec.message, "running", Date.now(), Date.now()); },
      async done(j, result) {
        const cur = jobRow(j.id); if (!cur) return null;
        if (!["running", "dropped"].includes(cur.status)) return cur.status === "failed" ? saveJob(j.id) : cur; // aynı iş ikinci kez işlenirse tek kayıt
        if (!result?.html) { jcSet(j.id, { status: "nochange", error: null }); return jobRow(j.id); }
        jcSet(j.id, { status: "saving", html: result.html });
        return saveJob(j.id);
      },
      fail(j) { const r = jobRow(j.id); if (r && r.status === "running") jcSet(j.id, { status: "dropped", error: "İş tamamlanamadı; dala bir şey yazılmadı." }); }
    };
  }
  // Sunucu yeniden başladıysa: sonucu üretilmiş ama kaydı bitmemiş işler sürdürülür; yarıda kalan üretimler düşürülür
  sql("UPDATE job_commits SET status='dropped', error='Sunucu yeniden başladı; iş tamamlanamadı.', updated=? WHERE status='running'").run(Date.now());
  setTimeout(() => { try { for (const r of sql("SELECT job_id FROM job_commits WHERE status='saving'").all()) saveJob(r.job_id).catch(() => {}); } catch { } }, 1500).unref?.();

  route("GET", root + "/jobs", ctx => {
    const app = project(ctx); const br = ctx.url.searchParams.get("branch");
    const rows = br ? sql("SELECT " + JC_COLS + " FROM job_commits WHERE app_id=? AND branch=? ORDER BY created DESC LIMIT 50").all(app.id, br)
      : sql("SELECT " + JC_COLS + " FROM job_commits WHERE app_id=? ORDER BY created DESC LIMIT 100").all(app.id);
    return { jobs: rows };
  });
  route("GET", root + "/jobs/:job", ctx => {
    const app = project(ctx); const r = jobRow(String(ctx.params.job)); need(r && r.app_id === app.id, 404, "Kayıt bulunamadı."); return r;
  });
  route("POST", root + "/jobs/:job/retry", async ctx => {
    const app = project(ctx); const r = jobRow(String(ctx.params.job)); need(r && r.app_id === app.id, 404, "Kayıt bulunamadı.");
    need(r.status === "failed", 409, r.status === "saving" ? "Kayıt sürüyor." : "Bu iş zaten sonuçlandı.");
    return saveJob(r.job_id);
  });

  const prSource = ctx => {
    const explicit = ctx.url.searchParams.get("source");
    if (explicit) {
      need(["gitmapp", "github"].includes(explicit), 400, "Sürüm kaynağı geçersiz.");
      return explicit;
    }
    return ctx.body?.repo ? "github" : "gitmapp";
  };
  route("GET", root + "/pulls", async ctx => {
    const app = project(ctx);
    const src = ctx.url.searchParams.get("source") || "gitmapp";
    need(["gitmapp", "github"].includes(src), 400, "Sürüm kaynağı geçersiz.");
    if (src === "gitmapp") {
      localInit(app);
      const st = ctx.url.searchParams.get("state") || "all";
      const all = localPulls(app.id);
      const filtered = st === "open" ? all.filter(p => p.state === "open") : st === "closed" ? all.filter(p => p.state !== "open") : all;
      return { source: "gitmapp", pulls: filtered };
    }
    const remote = binding(app, ctx);
    const qRepo = ctx.url.searchParams.get("repo");
    need(remote && (!qRepo || remote.repo === qRepo), 409, "Bağlı depo değişti. Sürüm panelini yenileyin.");
    const state = ["open", "closed", "all"].includes(ctx.url.searchParams.get("state")) ? ctx.url.searchParams.get("state") : "open";
    const list = await github(ctx.user, "GET", "/repos/" + remote.repo + "/pulls?state=" + encode(state) + "&per_page=25");
    const pulls = (Array.isArray(list) ? list : []).map(p => ({
      number: p.number, title: p.title, state: p.state, draft: !!p.draft, merged: !!p.merged_at, url: p.html_url,
      head: p.head?.ref || "", base: p.base?.ref || "", headSha: p.head?.sha || "", source: "github",
      author: p.user?.login || null,
      labels: Array.isArray(p.labels) ? p.labels.map(l => ({ name: l.name, color: l.color || "" })) : [],
      comments: (p.comments || 0) + (p.review_comments || 0),
      created: p.created_at || null, updated: p.updated_at || null, mergedAt: p.merged_at || null,
      body: String(p.body || "").slice(0, 1200)
    }));
    return { source: "github", repo: remote.repo, pulls };
  });
  route("GET", root + "/pulls/:n", async ctx => {
    const app = project(ctx);
    const n = Number(ctx.params.n);
    need(Number.isSafeInteger(n) && n > 0, 400, "Geçersiz çekme isteği.");
    const src = ctx.url.searchParams.get("source") || "gitmapp";
    need(["gitmapp", "github"].includes(src), 400, "Sürüm kaynağı geçersiz.");
    if (src === "gitmapp") {
      localInit(app);
      const pr = sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, n);
      need(pr, 404, "Çekme isteği bulunamadı.");
      const fh = localHead(app.id, pr.head), ih = localHead(app.id, pr.base);
      const diff = fh && ih ? lineDiff(commitHtml(app.id, ih), commitHtml(app.id, fh)) : { additions: 0, deletions: 0 };
      const changed = diff.additions + diff.deletions;
      return {
        source: "gitmapp",
        pull: { ...formatLocalPull(pr), merged: pr.state === "merged", mergeable: pr.state === "open", additions: diff.additions, deletions: diff.deletions, changedFiles: changed ? 1 : 0 },
        files: changed ? [{ filename: "index.html", status: "modified", additions: diff.additions, deletions: diff.deletions }] : [],
        checks: { total: 0, passed: 0, failed: 0, running: 0, items: [] }
      };
    }
    const remote = binding(app, ctx);
    const qRepo = ctx.url.searchParams.get("repo");
    need(remote && (!qRepo || remote.repo === qRepo), 409, "Bağlı depo değişti. Sürüm panelini yenileyin.");
    const base = "/repos/" + remote.repo;
    const pr = await github(ctx.user, "GET", base + "/pulls/" + n);
    const soft = async p => { try { const r = await ghApi(ctx.user.github_token, "GET", p); return r.ok ? r.data : null; } catch { return null; } };
    const [filesData, checksData] = await Promise.all([
      soft(base + "/pulls/" + n + "/files?per_page=50"),
      pr.head?.sha ? soft(base + "/commits/" + encode(pr.head.sha) + "/check-runs?per_page=30") : Promise.resolve(null)
    ]);
    const rawRuns = Array.isArray(checksData?.check_runs) ? checksData.check_runs : [];
    const items = rawRuns.map(c => ({
      id: c.id, name: c.name, status: c.status, conclusion: c.conclusion || null,
      url: c.html_url || null, startedAt: c.started_at || null, completedAt: c.completed_at || null
    }));
    const passed = items.filter(c => ["success", "neutral", "skipped"].includes(c.conclusion)).length;
    const failed = items.filter(c => ["failure", "timed_out", "action_required", "cancelled"].includes(c.conclusion)).length;
    const running = items.filter(c => c.status !== "completed").length;
    return {
      source: "github", repo: remote.repo,
      pull: {
        number: pr.number, title: pr.title, body: String(pr.body || ""), state: pr.state,
        draft: !!pr.draft, merged: !!pr.merged, mergeable: pr.mergeable ?? null, mergeableState: pr.mergeable_state || "unknown",
        head: pr.head?.ref || "", base: pr.base?.ref || "", headSha: pr.head?.sha || "",
        author: pr.user?.login || null,
        labels: Array.isArray(pr.labels) ? pr.labels.map(l => ({ name: l.name, color: l.color || "" })) : [],
        additions: pr.additions || 0, deletions: pr.deletions || 0, changedFiles: pr.changed_files || 0,
        commits: pr.commits || 0, comments: (pr.comments || 0) + (pr.review_comments || 0),
        url: pr.html_url, created: pr.created_at || null, updated: pr.updated_at || null, mergedAt: pr.merged_at || null
      },
      files: (Array.isArray(filesData) ? filesData : []).slice(0, 50).map(f => ({
        filename: f.filename, status: f.status, additions: f.additions || 0, deletions: f.deletions || 0, patch: String(f.patch || "").slice(0, 3000)
      })),
      checks: { total: items.length, passed, failed, running, items }
    };
  });
  route("POST", root + "/pulls", async ctx => {
    const app = project(ctx), { body } = ctx;
    const head = checkBranch(body.head, need), baseRef = checkBranch(body.base || "main", need);
    need(head !== baseRef, 400, "Çekme isteği aynı dalda açılamaz.");
    const title = String(body.title || "").trim().slice(0, 200) || head;
    const text = String(body.body || "").slice(0, 8000);
    if (prSource(ctx) === "gitmapp") {
      localInit(app);
      const fh = localHead(app.id, head), bh = localHead(app.id, baseRef);
      need(fh && bh, 404, "Dal bulunamadı.");
      return transaction(() => {
        const existing = sql("SELECT * FROM project_pulls WHERE app_id=? AND head=? AND base=? AND state='open' ORDER BY number DESC LIMIT 1").get(app.id, head, baseRef);
        if (existing) {
          sql("UPDATE project_pulls SET title=?, body=?, head_sha=?, updated=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE app_id=? AND number=?").run(title, text, fh, app.id, existing.number);
          return { ...formatLocalPull(sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, existing.number)), updated: true };
        }
        const nextNo = Number(sql("SELECT COALESCE(MAX(number),0)+1 AS n FROM project_pulls WHERE app_id=?").get(app.id)?.n || 1);
        sql("INSERT INTO project_pulls(app_id,number,head,base,title,body,state,head_sha) VALUES(?,?,?,?,?,?,'open',?)").run(app.id, nextNo, head, baseRef, title, text, fh);
        return { ...formatLocalPull(sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, nextNo)), updated: false };
      });
    }
    const path = target(app, ctx);
    // v5.87 — tekrar tıklama ya da ağ hatası yinelenen PR açmasın: aynı dal için açık PR varsa onu güncelle
    const owner = path.split("/")[2];
    const open = await github(ctx.user, "GET", path + "/pulls?state=open&per_page=5&head=" + encode(owner + ":" + head));
    const found = (Array.isArray(open) ? open : []).find(p => p.head?.ref === head && (p.base?.ref || baseRef) === baseRef);
    if (found) {
      const upd = await github(ctx.user, "PATCH", path + "/pulls/" + found.number, { title, body: text });
      return { number: found.number, url: upd.html_url || found.html_url, state: upd.state || found.state, updated: true };
    }
    const pr = await github(ctx.user, "POST", path + "/pulls", { title, head, base: baseRef, body: text, ...(body.draft === true ? { draft: true } : {}) });
    return { number: pr.number, url: pr.html_url, state: pr.state, draft: !!pr.draft };
  });
  route("POST", root + "/pulls/:n/merge", async ctx => {
    const app = project(ctx);
    const n = Number(ctx.params.n);
    need(Number.isSafeInteger(n) && n > 0, 400, "Geçersiz çekme isteği.");
    if (prSource(ctx) === "gitmapp") {
      localInit(app);
      const pr = sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, n);
      need(pr, 404, "Çekme isteği bulunamadı.");
      need(pr.state === "open", 409, "Bu çekme isteği artık açık değil.");
      return transaction(() => {
        const fh = localHead(app.id, pr.head), ih = localHead(app.id, pr.base);
        need(fh && ih, 404, "Dal bulunamadı.");
        let next = ih;
        if (!ancestors(app.id, ih).has(fh)) {
          const html = mergedHtml(app.id, fh, ih);
          next = insertCommit(app.id, ih, "PR #" + n + " birleştir: " + pr.head + " → " + pr.base, html);
          sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, pr.base);
          sql("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run(next, app.id, pr.head);
          if (pr.base === "main") sql("UPDATE apps SET html=? WHERE id=?").run(html, app.id);
        }
        sql("UPDATE project_pulls SET state='merged', head_sha=?, merge_sha=?, merged_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE app_id=? AND number=?").run(fh, next, app.id, n);
        if (ctx.body?.deleteBranch === true && pr.head !== "main") {
          sql("DELETE FROM project_branches WHERE app_id=? AND name=?").run(app.id, pr.head);
        }
        const updatedPr = formatLocalPull(sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, n));
        return { merged: true, sha: next, head: next, into: pr.base, from: pr.head, number: n, pull: updatedPr };
      });
    }
    const path = target(app, ctx);
    const mergeMethod = ["merge", "squash", "rebase"].includes(ctx.body?.merge_method) ? ctx.body.merge_method : "merge";
    const r = await github(ctx.user, "PUT", path + "/pulls/" + n + "/merge", { merge_method: mergeMethod });
    let deletedBranch = false;
    if (r.merged && ctx.body?.deleteBranch === true && typeof ctx.body?.head === "string" && ctx.body.head) {
      try {
        const branchName = checkBranch(ctx.body.head, need);
        const del = await ghApi(ctx.user.github_token, "DELETE", path + "/git/refs/heads/" + branchName.split("/").map(encode).join("/"));
        deletedBranch = !!del.ok;
      } catch {}
    }
    return { merged: !!r.merged, sha: r.sha || null, mergeMethod, deletedBranch };
  });
  route("POST", root + "/pulls/:n/state", async ctx => {
    const app = project(ctx);
    const n = Number(ctx.params.n);
    need(Number.isSafeInteger(n) && n > 0, 400, "Geçersiz çekme isteği.");
    const nextState = ctx.body?.state;
    need(["open", "closed"].includes(nextState), 400, "Geçersiz PR durumu.");
    if (prSource(ctx) === "gitmapp") {
      localInit(app);
      const pr = sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, n);
      need(pr, 404, "Çekme isteği bulunamadı.");
      need(pr.state !== "merged", 409, "Birleştirilmiş PR yeniden açılamaz veya kapatılamaz.");
      sql("UPDATE project_pulls SET state=?, updated=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE app_id=? AND number=?").run(nextState, app.id, n);
      return { number: n, state: nextState, pull: formatLocalPull(sql("SELECT * FROM project_pulls WHERE app_id=? AND number=?").get(app.id, n)) };
    }
    const path = target(app, ctx);
    const upd = await github(ctx.user, "PATCH", path + "/pulls/" + n, { state: nextState });
    return { number: upd.number || n, state: upd.state || nextState, url: upd.html_url || null };
  });

  // GitHub Actions: iş akışları, çalıştırmalar, adımlar ve tetikleme
  const actionsBase = ctx => {
    const app = project(ctx);
    const remote = binding(app, ctx);
    const reqRepo = ctx.body?.repo || ctx.url.searchParams.get("repo");
    need(remote && (!reqRepo || remote.repo === reqRepo), 409, "Bağlı depo değişti. Sürüm panelini yenileyin.");
    return { app, repo: remote.repo, base: "/repos/" + remote.repo };
  };
  route("GET", root + "/actions", async ctx => {
    const { repo, base } = actionsBase(ctx);
    const branch = String(ctx.url.searchParams.get("branch") || "").trim();
    const qs = new URLSearchParams({ per_page: "20" });
    if (branch) qs.set("branch", branch);
    const soft = async p => { try { const r = await ghApi(ctx.user.github_token, "GET", p); return r.ok ? r.data : null; } catch { return null; } };
    const [runsData, wfData] = await Promise.all([
      soft(base + "/actions/runs?" + qs.toString()),
      soft(base + "/actions/workflows?per_page=20")
    ]);
    const runs = (Array.isArray(runsData?.workflow_runs) ? runsData.workflow_runs : []).map(r => ({
      id: r.id, name: r.name || r.display_title || "İş akışı", displayTitle: r.display_title || r.name || "",
      runNumber: r.run_number || r.id, event: r.event || "push", branch: r.head_branch || "",
      sha: r.head_sha || "", status: r.status || "queued", conclusion: r.conclusion || null,
      actor: r.actor?.login || null, startedAt: r.run_started_at || r.created_at || null,
      updatedAt: r.updated_at || null, url: r.html_url || null, workflowId: r.workflow_id || null
    }));
    const workflows = (Array.isArray(wfData?.workflows) ? wfData.workflows : []).map(w => ({
      id: w.id, name: w.name, path: w.path, state: w.state, url: w.html_url || null
    }));
    return { repo, runs, workflows, enabled: runsData !== null };
  });
  route("GET", root + "/actions/:runId/jobs", async ctx => {
    const { repo, base } = actionsBase(ctx);
    const runId = Number(ctx.params.runId);
    need(Number.isSafeInteger(runId) && runId > 0, 400, "Geçersiz çalıştırma numarası.");
    const data = await github(ctx.user, "GET", base + "/actions/runs/" + runId + "/jobs?per_page=50");
    const jobs = (Array.isArray(data?.jobs) ? data.jobs : []).map(j => ({
      id: j.id, name: j.name, status: j.status, conclusion: j.conclusion || null,
      startedAt: j.started_at || null, completedAt: j.completed_at || null, url: j.html_url || null,
      steps: (Array.isArray(j.steps) ? j.steps : []).map(s => ({
        number: s.number, name: s.name, status: s.status, conclusion: s.conclusion || null
      }))
    }));
    return { repo, runId, jobs };
  });
  route("POST", root + "/actions/:runId/rerun", async ctx => {
    const { repo, base } = actionsBase(ctx);
    const runId = Number(ctx.params.runId);
    need(Number.isSafeInteger(runId) && runId > 0, 400, "Geçersiz çalıştırma numarası.");
    const suffix = ctx.body?.failedOnly ? "/rerun-failed-jobs" : "/rerun";
    await github(ctx.user, "POST", base + "/actions/runs/" + runId + suffix, {});
    return { ok: true, repo, runId, failedOnly: !!ctx.body?.failedOnly };
  });
  route("POST", root + "/actions/:runId/cancel", async ctx => {
    const { repo, base } = actionsBase(ctx);
    const runId = Number(ctx.params.runId);
    need(Number.isSafeInteger(runId) && runId > 0, 400, "Geçersiz çalıştırma numarası.");
    await github(ctx.user, "POST", base + "/actions/runs/" + runId + "/cancel", {});
    return { ok: true, repo, runId };
  });
  route("POST", root + "/workflows/:wid/dispatch", async ctx => {
    const { repo, base } = actionsBase(ctx);
    const wid = String(ctx.params.wid || "").trim();
    need(/^[a-zA-Z0-9._-]{1,120}$/.test(wid), 400, "Geçersiz iş akışı kimliği.");
    const ref = checkBranch(ctx.body?.ref || "main", need);
    await github(ctx.user, "POST", base + "/actions/workflows/" + encode(wid) + "/dispatches", { ref });
    return { ok: true, repo, workflowId: wid, ref };
  });
  return { jobHooks, saveJob, jobRow };
}
