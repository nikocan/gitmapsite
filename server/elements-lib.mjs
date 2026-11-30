// v6.0 — Elementler kitaplığı: yönetici bir arayüz örnekleri sayfasının (ör. preview.tabler.io/all-elements.html) bağlantısını verir,
// sunucu sayfayı güvenli biçimde çeker (iç ağ engelli), tarayıcı bölümlere ayırır, yönetici seçtiklerini kaynak ve lisansıyla kaydeder.
// Kaydedilen kitaplıklar herkesin Elementler sayfasında görünür. Gitmapp ile gelen hazır kitaplıklar /elements/*.json dosyalarındadır.
import { makeFetcher } from "./depo.mjs";

const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, n);
const httpsUrl = (u) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };

export function cleanLibrary(b) {
  const groups = []; let count = 0;
  for (const g of Array.isArray(b.groups) ? b.groups : []) {
    const items = [];
    for (const it of Array.isArray(g?.items) ? g.items : []) {
      const html = clip(it?.html, 60000).replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      if (html.trim().length < 8) continue;
      items.push({ id: clip(it.id || "e" + (count + items.length + 1), 80), name: clip(it.name || "Element", 120), html });
      if (count + items.length >= 1500) break;
    }
    if (items.length) { groups.push({ id: clip(g.id || "g" + groups.length, 80), group: clip(g.group || "Elementler", 60), title: clip(g.title || "Bölüm", 120), summary: clip(g.summary, 300), items }); count += items.length; }
    if (count >= 1500 || groups.length >= 200) break;
  }
  return { groups, count };
}

export function registerElements({ db, route, need, isAdmin, rid, allowLocal = false }) {
  db.exec(`CREATE TABLE IF NOT EXISTS element_libs(id TEXT PRIMARY KEY, name TEXT NOT NULL, source TEXT, site TEXT, license TEXT NOT NULL, license_url TEXT,
    css TEXT DEFAULT '[]', js TEXT DEFAULT '[]', data TEXT NOT NULL, count INTEGER, created_by TEXT, created TEXT DEFAULT (datetime('now')))`);
  const q = (s) => db.prepare(s);
  const get = makeFetcher({ allowLocal });
  const admin = (user) => { need(user, 401, "Yönetici hesabınızla giriş yapın."); need(isAdmin(user), 403, "Bu işlem yalnızca yönetici içindir."); };
  const meta = (r) => ({ id: r.id, name: r.name, source: r.source, site: r.site, license: r.license, licenseUrl: r.license_url, count: r.count, created: r.created });

  route("GET", "/api/elements/libs", () => ({ libs: q("SELECT id,name,source,site,license,license_url,count,created FROM element_libs ORDER BY created DESC").all().map(meta) }));
  route("GET", "/api/elements/libs/:id", ({ params }) => {
    const r = q("SELECT * FROM element_libs WHERE id=?").get(params.id); need(r, 404, "Kitaplık bulunamadı");
    return { lib: { ...meta(r), css: JSON.parse(r.css), js: JSON.parse(r.js), groups: JSON.parse(r.data) } };
  });
  // Sayfayı çek: HTML'i ve stil/betik adreslerini mutlak yaparak döndür; bölümlere ayırma tarayıcıda (DOMParser) yapılır
  route("POST", "/api/admin/elements/fetch", async ({ user, body }) => {
    admin(user); const url = httpsUrl(body.url); need(url, 400, "Geçerli bir http(s) bağlantısı yapıştır");
    let r; try { r = await get(url, { max: 6_000_000, accept: "text/html,*/*" }); } catch (e) { need(false, 502, "Sayfa alınamadı: " + String(e.message || e).slice(0, 140)); }
    need(r.status >= 200 && r.status < 300, 502, "Sayfa alınamadı (HTTP " + r.status + ")");
    need(/html/.test(r.type) || /<html|<body/i.test(r.buf.slice(0, 2000).toString()), 415, "Bu bağlantı bir HTML sayfası değil");
    return { url: r.url, html: r.buf.toString("utf8").slice(0, 5_000_000) };
  });
  route("POST", "/api/admin/elements/libs", ({ user, body }) => {
    admin(user);
    const name = clip(body.name, 80).trim(); need(name, 400, "Kitaplığa bir ad ver");
    const license = clip(body.license, 120).trim(); need(license, 400, "Kaynağın lisansını yaz (ör. MIT). Lisansı bilinmeyen içeriği yayınlama.");
    const { groups, count } = cleanLibrary(body); need(count, 400, "Kaydedilecek element seçilmedi");
    const list = (a) => JSON.stringify((Array.isArray(a) ? a : []).map(httpsUrl).filter(Boolean).slice(0, 12));
    const id = rid();
    q("INSERT INTO element_libs(id,name,source,site,license,license_url,css,js,data,count,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, name, httpsUrl(body.source), httpsUrl(body.site), license, httpsUrl(body.licenseUrl), list(body.css), list(body.js), JSON.stringify(groups), count, user.id);
    return { lib: meta(q("SELECT * FROM element_libs WHERE id=?").get(id)) };
  });
  route("DELETE", "/api/admin/elements/libs/:id", ({ user, params }) => { admin(user); q("DELETE FROM element_libs WHERE id=?").run(params.id); return { ok: true }; });
}
