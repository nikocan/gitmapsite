// Birleşik Web + Görsel (Openverse/Brave/Commons) + GitHub Repo/Dosya Araştırma ve Ortak Yakalama Sepeti
import { randomUUID } from "node:crypto";
import { searchWeb } from "./flow-research.mjs";
import { publicUrl as defaultPublicUrl } from "./web-reference.mjs";

const UA = "Gitmapp-Research/1.0 (https://gitmapp.com)";
const MAX_JSON_BYTES = 900_000;
const MAX_FILE_CHARS = 40_000;
const MAX_CAPTURES_PER_USER = 60;
const MAX_PAYLOAD_BYTES = 24_000;

export const CAPTURE_KINDS = new Set([
  "web_page",
  "web_result",
  "image",
  "design_dna",
  "github_repo",
  "github_file",
  "snippet"
]);

const clip = (value, max = 240) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, max);

const makeErr = (status, message) => Object.assign(new Error(message), { status, code: status });

function safePublicHref(raw, publicUrl, base) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const u = publicUrl(raw.trim(), base);
    return u && (u.protocol === "https:" || u.protocol === "http:") ? u.href : "";
  } catch {
    return "";
  }
}

async function readBoundedText(response, limit = MAX_JSON_BYTES) {
  const len = Number(response.headers?.get?.("content-length"));
  if (Number.isFinite(len) && len > limit) {
    throw makeErr(502, "Araştırma yanıtı boyut sınırını aştı.");
  }
  if (typeof response.text === "function" && !response.body?.getReader) {
    const txt = await response.text();
    if (Buffer.byteLength(txt, "utf8") > limit) {
      throw makeErr(502, "Araştırma yanıtı boyut sınırını aştı.");
    }
    return txt;
  }
  const reader = response.body?.getReader?.();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw makeErr(502, "Araştırma yanıtı boyut sınırını aştı.");
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock?.();
  }
}

async function fetchJson(url, { fetcher = fetch, signal, headers = {}, timeoutMs = 8000 } = {}) {
  signal?.throwIfAborted?.();
  const mergedSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);
  const res = await fetcher(url, {
    signal: mergedSignal,
    redirect: "follow",
    headers: {
      Accept: "application/json",
      "User-Agent": UA,
      ...headers
    }
  });
  if (res.status === 403 || res.status === 429) {
    throw makeErr(429, "Kaynak hız sınırına ulaştı. Biraz sonra tekrar dene.");
  }
  if (res.status === 404) {
    throw makeErr(404, "İstenen depo veya dosya bulunamadı.");
  }
  if (!res.ok) {
    throw makeErr(502, "Kaynak şu anda yanıt veremiyor. Yeniden dene.");
  }
  const text = await readBoundedText(res);
  try {
    return JSON.parse(text);
  } catch {
    throw makeErr(502, "Kaynak yanıtı okunamadı.");
  }
}

export function parseGithubRepoRef(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  let owner = "";
  let repo = "";
  let branch = "";
  let filePath = "";

  const urlMatch = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/(tree|blob)\/([^/?#\s]+)(?:\/([^?#\s]+))?)?(?:[/?#].*)?$/i);
  if (urlMatch) {
    owner = urlMatch[1];
    repo = urlMatch[2];
    if (urlMatch[4]) branch = decodeURIComponent(urlMatch[4]);
    if (urlMatch[5]) filePath = urlMatch[5].split("/").map((p) => { try { return decodeURIComponent(p); } catch { return p; } }).join("/");
  } else {
    const shortMatch = s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/);
    if (!shortMatch) return null;
    owner = shortMatch[1];
    repo = shortMatch[2];
  }

  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner)) return null;
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo === "." || repo === "..") return null;
  if (filePath.includes("..")) filePath = "";

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    branch: clip(branch, 120),
    path: clip(filePath, 260)
  };
}

export function extractReadmeImages(markdown, { owner, repo, branch = "main", publicUrl = defaultPublicUrl } = {}) {
  const text = String(markdown || "");
  if (!text) return [];
  const rawBase = owner && repo
    ? `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/`
    : undefined;
  const out = [];
  const seen = new Set();

  const pushImg = (rawUrl, alt) => {
    if (out.length >= 12) return;
    let candidate = String(rawUrl || "").trim().replace(/^<|>$/g, "");
    if (!candidate || /^data:/i.test(candidate)) return;
    // Badge/shield SVG'lerini atla
    if (/(?:shields\.io|badgen\.net|badge\.fury\.io|travis-ci|codecov\.io|coveralls\.io)/i.test(candidate)) return;
    if (/\.svg(?:[?#]|$)/i.test(candidate) && /badge|shield|stars|license|version|workflow/i.test(candidate + " " + (alt || ""))) return;
    if (!/^https?:\/\//i.test(candidate) && rawBase) {
      candidate = candidate.replace(/^\.?\//, "");
      if (candidate.startsWith("github.com/")) return;
      candidate = rawBase + candidate;
    }
    const safe = safePublicHref(candidate, publicUrl);
    if (!safe || seen.has(safe)) return;
    seen.add(safe);
    out.push({
      url: safe,
      thumbnail: safe,
      title: clip(alt, 120) || "README Görseli",
      sourceUrl: owner && repo ? `https://github.com/${owner}/${repo}` : safe,
      provider: "GitHub README"
    });
  };

  for (const m of text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
    pushImg(m[2], m[1]);
  }
  for (const m of text.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    const alt = tag.match(/\balt=["']([^"']*)["']/i)?.[1] || "";
    if (src) pushImg(src, alt);
  }
  return out;
}

export async function searchOpenverseImages(query, { publicUrl = defaultPublicUrl, fetcher = fetch, signal, limit = 12 } = {}) {
  const q = clip(query, 200);
  if (q.length < 2) return { provider: "Openverse", items: [] };
  const url = new URL("https://api.openverse.org/v1/images/");
  url.search = new URLSearchParams({
    q,
    page_size: String(Math.min(20, Math.max(1, limit))),
    mature: "false"
  });
  const data = await fetchJson(url.href, { fetcher, signal, timeoutMs: 7000 });
  const results = Array.isArray(data?.results) ? data.results : [];
  const items = [];
  const seen = new Set();
  for (const item of results) {
    const imgUrl = safePublicHref(item?.url, publicUrl);
    if (!imgUrl || seen.has(imgUrl)) continue;
    const sourceUrl = safePublicHref(item?.foreign_landing_url || item?.detail_url || imgUrl, publicUrl) || imgUrl;
    const thumb = safePublicHref(item?.thumbnail, publicUrl) || imgUrl;
    seen.add(imgUrl);
    items.push({
      url: imgUrl,
      thumbnail: thumb,
      sourceUrl,
      title: clip(item?.title || item?.creator || "Lisanslı görsel", 160),
      license: clip(item?.license ? `${String(item.license).toUpperCase()}${item.license_version ? " " + item.license_version : ""}` : "", 80),
      credit: clip(item?.creator || item?.source || "", 120),
      provider: "Openverse",
      width: Number(item?.width) || undefined,
      height: Number(item?.height) || undefined
    });
    if (items.length >= limit) break;
  }
  return { provider: "Openverse", items };
}

export async function searchGithubRepos(query, { fetcher = fetch, signal, token = "", language = "", sort = "stars", perPage = 10, publicUrl = defaultPublicUrl } = {}) {
  const q = clip(query, 200);
  if (q.length < 2) return { items: [], totalCount: 0 };
  const cleanLang = clip(language, 40).replace(/[^A-Za-z0-9_+#.-]/g, "");
  const fullQ = cleanLang ? `${q} language:${cleanLang}` : q;
  const safeSort = sort === "updated" ? "updated" : "stars";
  const url = new URL("https://api.github.com/search/repositories");
  url.search = new URLSearchParams({
    q: fullQ,
    sort: safeSort,
    order: "desc",
    per_page: String(Math.min(20, Math.max(1, perPage)))
  });
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const data = await fetchJson(url.href, { fetcher, signal, headers, timeoutMs: 8000 });
  const rawItems = Array.isArray(data?.items) ? data.items : [];
  const items = rawItems.map((x) => {
    const repoUrl = safePublicHref(x?.html_url || (x?.full_name ? `https://github.com/${x.full_name}` : ""), publicUrl);
    const homepage = safePublicHref(x?.homepage, publicUrl);
    const avatarUrl = safePublicHref(x?.owner?.avatar_url, publicUrl);
    return {
      id: x?.id || x?.full_name,
      fullName: clip(x?.full_name, 140),
      name: clip(x?.name, 100),
      owner: clip(x?.owner?.login, 60),
      avatarUrl,
      url: repoUrl,
      homepage,
      description: clip(x?.description, 320),
      stars: Number(x?.stargazers_count) || 0,
      forks: Number(x?.forks_count) || 0,
      language: clip(x?.language, 40),
      license: clip(x?.license?.spdx_id && x.license.spdx_id !== "NOASSERTION" ? x.license.spdx_id : (x?.license?.name || ""), 60),
      topics: Array.isArray(x?.topics) ? x.topics.slice(0, 6).map((t) => clip(t, 32)) : [],
      defaultBranch: clip(x?.default_branch || "main", 80),
      updatedAt: clip(x?.updated_at, 40)
    };
  }).filter((x) => x.fullName);
  return { items, totalCount: Number(data?.total_count) || items.length };
}

function detectStackFromFiles(files, description = "", topics = []) {
  const names = new Set(files.map((f) => f.path.toLowerCase()));
  const anyMatch = (re) => files.some((f) => re.test(f.path));
  const hay = `${description} ${(topics || []).join(" ")}`.toLowerCase();
  const stack = new Set();
  if (names.has("package.json")) stack.add("Node.js");
  if (anyMatch(/next\.config\./i) || /\bnext\.?js\b/.test(hay)) stack.add("Next.js");
  if (anyMatch(/vite\.config\./i) || /\bvite\b/.test(hay)) stack.add("Vite");
  if (anyMatch(/tailwind\.config\./i) || /\btailwind\b/.test(hay)) stack.add("Tailwind");
  if (anyMatch(/\.tsx$/) || /\breact\b/.test(hay)) stack.add("React");
  if (names.has("tsconfig.json") || anyMatch(/\.tsx?$/)) stack.add("TypeScript");
  if (anyMatch(/\.vue$/) || /\bvue\b/.test(hay)) stack.add("Vue");
  if (anyMatch(/\.svelte$/) || /\bsvelte\b/.test(hay)) stack.add("Svelte");
  if (/\bthree\.?js\b|\bwebgl\b/.test(hay)) stack.add("Three.js");
  if (names.has("pyproject.toml") || names.has("requirements.txt") || anyMatch(/\.py$/)) stack.add("Python");
  if (names.has("cargo.toml")) stack.add("Rust");
  if (names.has("go.mod")) stack.add("Go");
  if (names.has("index.html")) stack.add("Web HTML");
  return [...stack].slice(0, 8);
}

function prioritizeTreeFiles(entries) {
  const score = (p) => {
    const low = p.toLowerCase();
    if (low === "readme.md") return 0;
    if (low === "package.json") return 1;
    if (low === "index.html") return 2;
    if (/^(src|app|components|pages|lib|styles)\//.test(low)) return 3;
    if (/\.(tsx?|jsx?|mjs|css|html|vue|svelte)$/i.test(low)) return 4;
    if (/\.(png|jpe?g|webp|gif)$/i.test(low)) return 5;
    if (/\.md$/i.test(low)) return 6;
    return 7;
  };
  return entries
    .filter((e) => e && e.type === "blob" && typeof e.path === "string" && !e.path.startsWith(".git/"))
    .map((e) => ({ path: clip(e.path, 220), size: Number(e.size) || 0 }))
    .sort((a, b) => score(a.path) - score(b.path) || a.path.localeCompare(b.path))
    .slice(0, 160);
}

function decodeBase64Utf8(b64) {
  try {
    return Buffer.from(String(b64 || "").replace(/\s+/g, ""), "base64").toString("utf8");
  } catch {
    return "";
  }
}

export async function inspectGithubRepo(repoRef, { path = "", branch = "", fetcher = fetch, signal, token = "", publicUrl = defaultPublicUrl } = {}) {
  const parsed = parseGithubRepoRef(repoRef);
  if (!parsed) throw makeErr(400, "Geçerli bir GitHub deposu yaz (ör. vercel/next.js).");

  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const base = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;

  const meta = await fetchJson(base, { fetcher, signal, headers });
  const targetBranch = clip(branch || parsed.branch || meta?.default_branch || "main", 120);
  const targetPath = clip(path || parsed.path || "", 260).replace(/^\/+/, "");
  if (targetPath.includes("..")) throw makeErr(400, "Geçersiz dosya yolu.");

  const encodedPath = targetPath.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const [readmeRes, treeRes, fileRes] = await Promise.allSettled([
    fetchJson(`${base}/readme?ref=${encodeURIComponent(targetBranch)}`, { fetcher, signal, headers }),
    fetchJson(`${base}/git/trees/${encodeURIComponent(targetBranch)}?recursive=1`, { fetcher, signal, headers }),
    encodedPath ? fetchJson(`${base}/contents/${encodedPath}?ref=${encodeURIComponent(targetBranch)}`, { fetcher, signal, headers }) : Promise.resolve(null)
  ]);

  const readmeRaw = readmeRes.status === "fulfilled" && readmeRes.value?.content
    ? decodeBase64Utf8(readmeRes.value.content)
    : "";
  const readmeImages = extractReadmeImages(readmeRaw, {
    owner: parsed.owner,
    repo: parsed.repo,
    branch: targetBranch,
    publicUrl
  });

  const rawTree = treeRes.status === "fulfilled" && Array.isArray(treeRes.value?.tree)
    ? treeRes.value.tree
    : [];
  const files = prioritizeTreeFiles(rawTree);

  const repoInfo = {
    fullName: clip(meta?.full_name || parsed.fullName, 140),
    owner: clip(meta?.owner?.login || parsed.owner, 60),
    name: clip(meta?.name || parsed.repo, 100),
    avatarUrl: safePublicHref(meta?.owner?.avatar_url, publicUrl),
    url: safePublicHref(meta?.html_url || `https://github.com/${parsed.fullName}`, publicUrl),
    homepage: safePublicHref(meta?.homepage, publicUrl),
    description: clip(meta?.description, 400),
    stars: Number(meta?.stargazers_count) || 0,
    forks: Number(meta?.forks_count) || 0,
    language: clip(meta?.language, 40),
    license: clip(meta?.license?.spdx_id && meta.license.spdx_id !== "NOASSERTION" ? meta.license.spdx_id : (meta?.license?.name || ""), 60),
    topics: Array.isArray(meta?.topics) ? meta.topics.slice(0, 8).map((t) => clip(t, 32)) : [],
    defaultBranch: targetBranch,
    updatedAt: clip(meta?.updated_at, 40)
  };

  let file = null;
  if (encodedPath && fileRes.status === "fulfilled" && fileRes.value && !Array.isArray(fileRes.value)) {
    const f = fileRes.value;
    const isImage = /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(targetPath);
    const rawUrl = safePublicHref(f.download_url, publicUrl);
    if (isImage) {
      file = { path: targetPath, size: Number(f.size) || 0, isImage: true, rawUrl, content: "" };
    } else {
      const content = f.encoding === "base64" && f.content ? decodeBase64Utf8(f.content) : "";
      const truncated = content.length > MAX_FILE_CHARS;
      file = {
        path: targetPath,
        size: Number(f.size) || content.length,
        isImage: false,
        rawUrl,
        content: truncated ? content.slice(0, MAX_FILE_CHARS) : content,
        truncated
      };
    }
  } else if (encodedPath && fileRes.status === "rejected") {
    file = {
      path: targetPath,
      error: fileRes.reason?.message || "Dosya okunamadı.",
      content: ""
    };
  }

  return {
    repo: repoInfo,
    readme: {
      text: readmeRaw.slice(0, 6000),
      truncated: readmeRaw.length > 6000,
      images: readmeImages
    },
    stack: detectStackFromFiles(files, repoInfo.description, repoInfo.topics),
    files,
    file
  };
}

function formatCaptureRow(row) {
  let payload = {};
  try {
    payload = row.payload_json ? JSON.parse(row.payload_json) : {};
  } catch {
    payload = {};
  }
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    url: row.url || "",
    repo: row.repo || "",
    filePath: row.file_path || "",
    summary: row.summary || "",
    imageUrl: row.image_url || "",
    payload,
    sourceSurface: row.source_surface || "web_panel",
    createdAt: Number(row.created_at) || 0
  };
}

function mergeImages(primary = [], secondary = [], max = 18) {
  const out = [];
  const seen = new Set();
  for (const item of [...primary, ...secondary]) {
    if (!item?.url || seen.has(item.url)) continue;
    seen.add(item.url);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

export function registerWebGithubResearch({
  db,
  route,
  need,
  publicUrl = defaultPublicUrl,
  braveKey = process.env.BRAVE_SEARCH_API_KEY,
  fetcher = fetch,
  ghTokenFor = () => "",
  now = Date.now
}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS research_captures (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT DEFAULT '',
      repo TEXT DEFAULT '',
      file_path TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      payload_json TEXT DEFAULT '{}',
      source_surface TEXT DEFAULT 'web_panel',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_research_captures_user_time ON research_captures(user_id, created_at DESC);
  `);

  const hits = new Map();
  let windowStart = 0;
  function limitRate(key, maxPerMin = 30) {
    const t = now();
    if (!windowStart || t - windowStart >= 60_000) {
      hits.clear();
      windowStart = t;
    }
    const n = hits.get(key) || 0;
    need(n < maxPerMin && (hits.has(key) || hits.size < 2000), 429, "Araştırma modülü şu an yoğun. Kısa süre sonra tekrar dene.");
    hits.set(key, n + 1);
  }

  // 1) Birleşik Web + Görsel (Brave/Commons + Openverse) + GitHub Repo Arama
  route("POST", "/api/research/hub", async ({ user, body, res }) => {
    const query = clip(body?.query, 200);
    need(query.length >= 2, 400, "En az 2 karakterlik bir arama sorgusu yaz.");
    const mode = ["all", "web", "images", "github"].includes(body?.mode) ? body.mode : "all";
    const language = clip(body?.language, 40);
    const sort = body?.sort === "updated" ? "updated" : "stars";
    const rateKey = user?.id || "guest";
    limitRate(rateKey, user ? 40 : 18);

    const controller = new AbortController();
    const onClose = () => { if (res && !res.writableEnded) controller.abort(); };
    res?.once?.("close", onClose);
    const token = user ? (ghTokenFor(user) || "") : "";

    try {
      const wantWeb = mode === "all" || mode === "web";
      const wantImages = mode === "all" || mode === "images";
      const wantGithub = mode === "all" || mode === "github";

      const tasks = await Promise.allSettled([
        wantWeb
          ? searchWeb(query, { publicUrl, braveKey, fetcher, signal: controller.signal, type: "web" })
          : Promise.resolve(null),
        wantImages
          ? searchWeb(query, { publicUrl, braveKey, fetcher, signal: controller.signal, type: "images" })
          : Promise.resolve(null),
        wantImages
          ? searchOpenverseImages(query, { publicUrl, fetcher, signal: controller.signal, limit: 12 })
          : Promise.resolve(null),
        wantGithub
          ? searchGithubRepos(query, { fetcher, signal: controller.signal, token, language, sort, perPage: 10, publicUrl })
          : Promise.resolve(null)
      ]);

      const webRes = tasks[0];
      const imgRes = tasks[1];
      const ovRes = tasks[2];
      const ghRes = tasks[3];

      const primaryImages = imgRes.status === "fulfilled" && Array.isArray(imgRes.value?.images) ? imgRes.value.images : [];
      const openverseImages = ovRes.status === "fulfilled" && Array.isArray(ovRes.value?.items) ? ovRes.value.items : [];
      const mergedImages = mergeImages(primaryImages, openverseImages, 18);
      const imageProviders = [
        primaryImages.length ? (imgRes.value?.provider || "Görsel") : "",
        openverseImages.length ? "Openverse" : ""
      ].filter(Boolean);

      return {
        query,
        mode,
        web: wantWeb ? {
          provider: webRes.status === "fulfilled" ? (webRes.value?.provider || "Web") : "",
          sources: webRes.status === "fulfilled" ? (webRes.value?.sources || []) : [],
          ...(webRes.status === "rejected" ? { error: clip(webRes.reason?.message || "Web araması tamamlanamadı.", 180) } : {})
        } : null,
        images: wantImages ? {
          provider: imageProviders.join(" + ") || "Görsel arama",
          items: mergedImages,
          ...(wantImages && !mergedImages.length && imgRes.status === "rejected" && ovRes.status === "rejected"
            ? { error: clip(imgRes.reason?.message || ovRes.reason?.message || "Görsel araması tamamlanamadı.", 180) }
            : {})
        } : null,
        github: wantGithub ? {
          items: ghRes.status === "fulfilled" ? (ghRes.value?.items || []) : [],
          totalCount: ghRes.status === "fulfilled" ? (ghRes.value?.totalCount || 0) : 0,
          ...(ghRes.status === "rejected" ? { error: clip(ghRes.reason?.message || "GitHub araması tamamlanamadı.", 180) } : {})
        } : null
      };
    } finally {
      res?.removeListener?.("close", onClose);
    }
  });

  // 2) GitHub Depo ve Dosya Derin İnceleme
  route("POST", "/api/research/github/inspect", async ({ user, body, res }) => {
    need(user, 401, "GitHub deposunu derinlemesine incelemek için giriş yap.");
    const repoRef = clip(body?.repo, 260);
    need(repoRef.length >= 3, 400, "Geçerli bir GitHub deposu yaz (ör. vercel/next.js).");
    limitRate("gh:" + user.id, 30);

    const controller = new AbortController();
    const onClose = () => { if (res && !res.writableEnded) controller.abort(); };
    res?.once?.("close", onClose);
    const token = ghTokenFor(user) || "";

    try {
      return await inspectGithubRepo(repoRef, {
        path: clip(body?.path, 260),
        branch: clip(body?.branch, 120),
        fetcher,
        signal: controller.signal,
        token,
        publicUrl
      });
    } catch (err) {
      if (controller.signal.aborted) return null;
      need(false, err?.status || 502, err?.status ? err.message : "GitHub deposu okunamadı.");
    } finally {
      res?.removeListener?.("close", onClose);
    }
  });

  // 3) Ortak Yakalama Sepeti (Web, Görsel, Tasarım DNA, GitHub Repo & Dosya)
  route("GET", "/api/research/captures", ({ user }) => {
    need(user, 401, "Yakalananları görmek için giriş yap.");
    const rows = db.prepare(
      "SELECT * FROM research_captures WHERE user_id=? ORDER BY created_at DESC LIMIT 40"
    ).all(user.id);
    return { captures: rows.map(formatCaptureRow) };
  });

  route("POST", "/api/research/captures", ({ user, body }) => {
    need(user, 401, "Yakalama kaydetmek için giriş yap.");
    const kind = String(body?.kind || "").trim();
    need(CAPTURE_KINDS.has(kind), 400, "Geçersiz yakalama türü.");
    const title = clip(body?.title, 180);
    need(title.length >= 1, 400, "Yakalama başlığı gerekli.");
    const url = body?.url ? safePublicHref(String(body.url), publicUrl) : "";
    const imageUrl = body?.imageUrl ? safePublicHref(String(body.imageUrl), publicUrl) : "";
    const repo = clip(body?.repo, 140);
    const filePath = clip(body?.filePath, 260);
    const summary = clip(body?.summary, 1200);
    const sourceSurface = clip(body?.sourceSurface || "web_panel", 40);

    let payloadJson = "{}";
    if (body?.payload && typeof body.payload === "object") {
      try {
        payloadJson = JSON.stringify(body.payload);
      } catch {
        payloadJson = "{}";
      }
      need(Buffer.byteLength(payloadJson, "utf8") <= MAX_PAYLOAD_BYTES, 413, "Yakalama verisi boyut sınırını aştı.");
    }

    const ts = now();
    const existing = db.prepare(
      "SELECT id FROM research_captures WHERE user_id=? AND kind=? AND url=? AND repo=? AND file_path=?"
    ).get(user.id, kind, url, repo, filePath);

    let id = existing?.id || "";
    if (id) {
      db.prepare(`
        UPDATE research_captures
        SET title=?, summary=?, image_url=?, payload_json=?, source_surface=?, created_at=?
        WHERE id=? AND user_id=?
      `).run(title, summary, imageUrl, payloadJson, sourceSurface, ts, id, user.id);
    } else {
      id = randomUUID();
      db.prepare(`
        INSERT INTO research_captures (id, user_id, kind, title, url, repo, file_path, summary, image_url, payload_json, source_surface, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, user.id, kind, title, url, repo, filePath, summary, imageUrl, payloadJson, sourceSurface, ts);
      // Kullanıcı başına en fazla MAX_CAPTURES_PER_USER kayıt tut
      db.prepare(`
        DELETE FROM research_captures
        WHERE user_id=? AND id NOT IN (
          SELECT id FROM research_captures WHERE user_id=? ORDER BY created_at DESC LIMIT ?
        )
      `).run(user.id, user.id, MAX_CAPTURES_PER_USER);
    }

    const saved = db.prepare("SELECT * FROM research_captures WHERE id=? AND user_id=?").get(id, user.id);
    return { capture: formatCaptureRow(saved), duplicate: !!existing };
  });

  route("DELETE", "/api/research/captures/:id", ({ user, params }) => {
    need(user, 401, "Yakalama silmek için giriş yap.");
    const info = db.prepare("DELETE FROM research_captures WHERE id=? AND user_id=?").run(params.id, user.id);
    return { ok: true, deleted: Number(info?.changes || 0) > 0 };
  });

  route("DELETE", "/api/research/captures", ({ user }) => {
    need(user, 401, "Yakalamaları temizlemek için giriş yap.");
    const info = db.prepare("DELETE FROM research_captures WHERE user_id=?").run(user.id);
    return { ok: true, deleted: Number(info?.changes || 0) };
  });
}
