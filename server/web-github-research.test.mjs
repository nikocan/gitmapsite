import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  parseGithubRepoRef,
  extractReadmeImages,
  searchOpenverseImages,
  searchGithubRepos,
  inspectGithubRepo,
  registerWebGithubResearch
} from "./web-github-research.mjs";

function makeJsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Map([["content-type", "application/json"]]),
    async text() { return JSON.stringify(body); }
  };
}

function makeHarness({ fetcher } = {}) {
  const db = new DatabaseSync(":memory:");
  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, code, msg) => {
    if (!cond) {
      const err = new Error(msg);
      err.status = code;
      err.code = code;
      throw err;
    }
  };
  registerWebGithubResearch({
    db,
    route,
    need,
    braveKey: "",
    fetcher: fetcher || (async () => makeJsonResponse({ items: [], results: [] }))
  });
  return {
    db,
    call: async (method, path, ctx = {}) => {
      const fn = routes.get(`${method} ${path}`);
      assert.ok(fn, `route missing: ${method} ${path}`);
      return await fn({ params: {}, body: {}, user: null, ...ctx });
    }
  };
}

test("parseGithubRepoRef parses owner/repo and full GitHub URLs safely", () => {
  assert.deepEqual(parseGithubRepoRef("vercel/next.js"), {
    owner: "vercel",
    repo: "next.js",
    fullName: "vercel/next.js",
    branch: "",
    path: ""
  });
  assert.deepEqual(parseGithubRepoRef("https://github.com/tailwindlabs/tailwindcss/tree/main/packages"), {
    owner: "tailwindlabs",
    repo: "tailwindcss",
    fullName: "tailwindlabs/tailwindcss",
    branch: "main",
    path: "packages"
  });
  assert.equal(parseGithubRepoRef("not a repo"), null);
  assert.equal(parseGithubRepoRef("https://evil.com/owner/repo"), null);
  assert.equal(parseGithubRepoRef("owner/.."), null);
});

test("extractReadmeImages resolves relative paths, skips badges and filters private IPs", () => {
  const md = `
  ![Build](https://img.shields.io/badge/build-passing-green.svg)
  ![Preview](./docs/preview.png)
  <img src="http://127.0.0.1/secret.png" alt="private"/>
  <img src="https://cdn.example.org/hero.webp" alt="Hero Screen"/>
  ![Dup](https://cdn.example.org/hero.webp)
  `;
  const imgs = extractReadmeImages(md, { owner: "acme", repo: "ui", branch: "main" });
  const urls = imgs.map((i) => i.url);
  assert.equal(urls.length, 2);
  assert.ok(urls.includes("https://raw.githubusercontent.com/acme/ui/main/docs/preview.png"));
  assert.ok(urls.includes("https://cdn.example.org/hero.webp"));
});

test("searchOpenverseImages returns deduplicated public licensed images", async () => {
  const fetcher = async () => makeJsonResponse({
    results: [
      { url: "https://images.example.org/a.jpg", thumbnail: "https://images.example.org/a-t.jpg", foreign_landing_url: "https://openverse.org/a", title: "Modern Cafe", license: "cc0", creator: "Ali" },
      { url: "https://images.example.org/a.jpg", title: "Duplicate" },
      { url: "http://10.0.0.1/internal.png", title: "Private" }
    ]
  });
  const res = await searchOpenverseImages("cafe", { fetcher });
  assert.equal(res.provider, "Openverse");
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].title, "Modern Cafe");
  assert.equal(res.items[0].license, "CC0");
});

test("searchGithubRepos normalizes GitHub search results", async () => {
  const fetcher = async () => makeJsonResponse({
    total_count: 1,
    items: [{
      id: 42,
      full_name: "acme/dashboard",
      name: "dashboard",
      owner: { login: "acme", avatar_url: "https://avatars.githubusercontent.com/u/1" },
      html_url: "https://github.com/acme/dashboard",
      homepage: "https://dashboard.example.org",
      description: "Clean React admin dashboard",
      stargazers_count: 1200,
      forks_count: 88,
      language: "TypeScript",
      license: { spdx_id: "MIT" },
      topics: ["react", "dashboard"],
      default_branch: "main",
      updated_at: "2026-12-01T00:00:00Z"
    }]
  });
  const res = await searchGithubRepos("dashboard", { fetcher, language: "TypeScript", sort: "stars" });
  assert.equal(res.totalCount, 1);
  assert.equal(res.items[0].fullName, "acme/dashboard");
  assert.equal(res.items[0].stars, 1200);
  assert.equal(res.items[0].license, "MIT");
});

test("inspectGithubRepo returns metadata, readme images, detected stack, tree, and file", async () => {
  const readmeB64 = Buffer.from("# Demo App\n![Shot](./shot.png)", "utf8").toString("base64");
  const fileB64 = Buffer.from("export const App = () => null;", "utf8").toString("base64");
  const fetcher = async (url) => {
    const u = String(url);
    if (u.endsWith("/repos/acme/demo")) {
      return makeJsonResponse({
        full_name: "acme/demo", name: "demo", owner: { login: "acme" },
        html_url: "https://github.com/acme/demo", homepage: "https://demo.example.org",
        description: "Next.js & Tailwind starter", stargazers_count: 55, default_branch: "main"
      });
    }
    if (u.includes("/readme?")) return makeJsonResponse({ content: readmeB64 });
    if (u.includes("/git/trees/")) {
      return makeJsonResponse({
        tree: [
          { type: "blob", path: "README.md", size: 40 },
          { type: "blob", path: "package.json", size: 200 },
          { type: "blob", path: "src/App.tsx", size: 30 },
          { type: "blob", path: "next.config.mjs", size: 25 }
        ]
      });
    }
    if (u.includes("/contents/src/App.tsx")) {
      return makeJsonResponse({ encoding: "base64", content: fileB64, size: 30, download_url: "https://raw.githubusercontent.com/acme/demo/main/src/App.tsx" });
    }
    return makeJsonResponse({}, 404);
  };

  const out = await inspectGithubRepo("acme/demo", { path: "src/App.tsx", fetcher });
  assert.equal(out.repo.fullName, "acme/demo");
  assert.ok(out.stack.includes("Next.js"));
  assert.ok(out.stack.includes("React"));
  assert.equal(out.readme.images.length, 1);
  assert.equal(out.file.path, "src/App.tsx");
  assert.match(out.file.content, /export const App/);
});

test("/api/research/hub, /api/research/github/inspect and /api/research/captures enforce auth and isolate users", async () => {
  const fetcher = async (url) => {
    const u = String(url);
    if (u.includes("api.github.com/search/repositories")) {
      return makeJsonResponse({ total_count: 1, items: [{ id: 1, full_name: "acme/kit", name: "kit", owner: { login: "acme" }, html_url: "https://github.com/acme/kit", stargazers_count: 10 }] });
    }
    if (u.includes("api.openverse.org")) {
      return makeJsonResponse({ results: [{ url: "https://cdn.example.org/p.jpg", title: "Poster", license: "by" }] });
    }
    if (u.includes("commons.wikimedia.org")) return makeJsonResponse({ batchcomplete: "", query: { pages: {} } });
    if (u.includes("duckduckgo.com")) return { ok: true, status: 200, headers: new Map(), async text() { return "no results found"; } };
    return makeJsonResponse({}, 404);
  };
  const h = makeHarness({ fetcher });

  // Hub works in github/images/all modes
  const hub = await h.call("POST", "/api/research/hub", { body: { query: "ui kit", mode: "all" } });
  assert.equal(hub.mode, "all");
  assert.equal(hub.github.items.length, 1);
  assert.equal(hub.images.items.length, 1);

  // Inspect requires sign-in (401)
  await assert.rejects(() => h.call("POST", "/api/research/github/inspect", { body: { repo: "acme/kit" } }), (e) => e.status === 401);
  await assert.rejects(() => h.call("POST", "/api/research/github/inspect", { user: { id: "u1" }, body: { repo: "bad" } }), (e) => e.status === 400);

  // Captures require sign-in (401) and isolate per user
  await assert.rejects(() => h.call("GET", "/api/research/captures"), (e) => e.status === 401);
  await assert.rejects(() => h.call("POST", "/api/research/captures", { body: { kind: "image", title: "x" } }), (e) => e.status === 401);

  const u1 = { id: "u1" };
  const u2 = { id: "u2" };
  await assert.rejects(() => h.call("POST", "/api/research/captures", { user: u1, body: { kind: "invalid_kind", title: "x" } }), (e) => e.status === 400);

  const c1 = await h.call("POST", "/api/research/captures", { user: u1, body: { kind: "github_repo", title: "acme/kit", repo: "acme/kit", url: "https://github.com/acme/kit" } });
  assert.equal(c1.duplicate, false);
  const dup = await h.call("POST", "/api/research/captures", { user: u1, body: { kind: "github_repo", title: "acme/kit updated", repo: "acme/kit", url: "https://github.com/acme/kit" } });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.capture.title, "acme/kit updated");

  const list1 = await h.call("GET", "/api/research/captures", { user: u1 });
  const list2 = await h.call("GET", "/api/research/captures", { user: u2 });
  assert.equal(list1.captures.length, 1);
  assert.equal(list2.captures.length, 0);

  // u2 cannot delete u1's capture
  const delOther = await h.call("DELETE", "/api/research/captures/:id", { user: u2, params: { id: c1.capture.id } });
  assert.equal(delOther.deleted, false);
  const delOwn = await h.call("DELETE", "/api/research/captures/:id", { user: u1, params: { id: c1.capture.id } });
  assert.equal(delOwn.deleted, true);
});
