// Explicit, account-owned design instructions. Saving never promotes a style
// into a mandatory project or platform rule; callers select it when needed.
export function registerDesignSkills({ db, route, need, str, defaults = [] }) {
  db.exec("CREATE TABLE IF NOT EXISTS design_skills(owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, instruction TEXT NOT NULL, PRIMARY KEY(owner,name))");
  const q = sql => db.prepare(sql);
  const personal = row => ({ ...row, personal: true, tags: [] });
  const catalog = user => [...defaults, ...(user ? q("SELECT name,instruction FROM design_skills WHERE owner=? ORDER BY name").all(user.id).map(personal) : [])];
  function input(body) {
    need(body && typeof body === "object" && !Array.isArray(body), 400, "Ad ve talimat bir nesne olarak gönderilmeli");
    const name = str(body.name, 80, "Ad", true).trim();
    const instruction = str(body.instruction, 600, "Talimat", true).trim();
    need(name && instruction, 400, "Ad ve talimat gerekli");
    // These names must survive encodeURIComponent and URL path normalization
    // so a newly saved entry can always be edited or removed again.
    need(name !== "." && name !== ".." && name.isWellFormed() && !/[\u0000-\u001f\u007f]/u.test(name), 400, "Geçerli bir tasarım talimatı adı gir");
    return { name, instruction };
  }
  function owned(user, encodedName) {
    need(user, 401, "Tasarım talimatlarını yönetmek için giriş yapın");
    let name;
    try { name = decodeURIComponent(encodedName); } catch { need(false, 400, "Geçersiz tasarım talimatı adı"); }
    need(typeof name === "string" && name.length > 0 && name.length <= 80, 400, "Geçersiz tasarım talimatı adı");
    const row = q("SELECT name,instruction FROM design_skills WHERE owner=? AND name=?").get(user.id, name);
    need(row, 404, "Kişisel tasarım talimatı bulunamadı");
    return row;
  }
  route("GET", "/api/design-skills", ({ user }) => ({ skills: catalog(user) }));
  route("POST", "/api/design-skills", ({ user, body }) => {
    need(user, 401, "Tasarım talimatını hesabına kaydetmek için giriş yap");
    const { name, instruction } = input(body), items = catalog(user);
    const existing = items.find(item => item.name === name);
    if (existing?.personal && existing.instruction === instruction) return { skill: existing };
    need(!existing, 409, "Bu ad kullanılıyor. Kayıtlı talimatı düzenle veya başka bir ad seç.");
    need(items.length - defaults.length < 100, 409, "Kişisel tasarım talimatı sınırına ulaştın");
    q("INSERT INTO design_skills(owner,name,instruction) VALUES(?,?,?)").run(user.id, name, instruction);
    return { skill: personal({ name, instruction }) };
  });
  route("PUT", "/api/design-skills/:name", ({ user, body, params }) => {
    const current = owned(user, params.name), next = input(body);
    need(!defaults.some(item => item.name === next.name), 409, "Bu ad Gitmapp talimatlarında kullanılıyor. Başka bir ad seç.");
    if (next.name !== current.name) {
      need(!q("SELECT 1 FROM design_skills WHERE owner=? AND name=?").get(user.id, next.name), 409, "Bu ad kullanılıyor. Başka bir ad seç.");
    }
    q("UPDATE design_skills SET name=?,instruction=? WHERE owner=? AND name=?").run(next.name, next.instruction, user.id, current.name);
    return { skill: personal(next) };
  });
  route("DELETE", "/api/design-skills/:name", ({ user, params }) => {
    const current = owned(user, params.name);
    q("DELETE FROM design_skills WHERE owner=? AND name=?").run(user.id, current.name);
    return { ok: true, name: current.name };
  });
  return { catalog };
}
