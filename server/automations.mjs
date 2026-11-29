// Project changes and the resulting inbox messages commit in the same transaction.
export function registerAutomations({ db, route, need, str, rid }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS automation_rules (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event TEXT NOT NULL, title_filter TEXT NOT NULL, message TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS automation_match ON automation_rules(user_id, event, enabled);
    CREATE TABLE IF NOT EXISTS automation_messages (
      id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event TEXT NOT NULL, project TEXT NOT NULL, message TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS automation_inbox ON automation_messages(user_id, id DESC);
    CREATE TRIGGER IF NOT EXISTS automation_trim AFTER INSERT ON automation_messages BEGIN
      DELETE FROM automation_messages WHERE user_id=NEW.user_id AND id <= (
        SELECT id FROM automation_messages WHERE user_id=NEW.user_id ORDER BY id DESC LIMIT 1 OFFSET 100
      );
    END;
  `);
  const events = {
    created: "AFTER INSERT ON apps",
    published: "AFTER UPDATE OF status ON apps WHEN NEW.status='published' AND OLD.status IS NOT 'published'",
  };
  for (const [event, trigger] of Object.entries(events)) {
    db.exec(`CREATE TRIGGER IF NOT EXISTS automation_${event} ${trigger} BEGIN
      INSERT INTO automation_messages(user_id,event,project,message)
      SELECT user_id,event,NEW.title,message FROM automation_rules
      WHERE user_id=NEW.owner_id AND event='${event}' AND enabled=1
        AND instr(NEW.title,title_filter)>0;
    END;`);
  }

  route("GET", "/api/automations", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const rules = db.prepare("SELECT id,event,title_filter,message,enabled FROM automation_rules WHERE user_id=? ORDER BY rowid DESC").all(user.id);
    const messages = db.prepare("SELECT id,event,project,message,created FROM automation_messages WHERE user_id=? ORDER BY id DESC LIMIT 100").all(user.id);
    return { rules, messages };
  });
  route("POST", "/api/automations", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(Object.hasOwn(events, body.event), 400, "Geçerli bir tetikleyici seçin");
    const filter = str(body.title_filter, 80, "Proje adı filtresi")?.trim() || "";
    const message = str(body.message, 240, "Bildirim metni", true).trim();
    need(message, 400, "Bildirim metni gerekli");
    const id = rid();
    const result = db.prepare(`INSERT INTO automation_rules(id,user_id,event,title_filter,message)
      SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM automation_rules WHERE user_id=?) < 50`)
      .run(id, user.id, body.event, filter, message, user.id);
    need(result.changes, 409, "Hesap başına en fazla 50 kural oluşturulabilir");
    return { id };
  });
  route("PATCH", "/api/automations/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    need(typeof body.enabled === "boolean", 400, "Kural durumu geçersiz");
    const result = db.prepare("UPDATE automation_rules SET enabled=? WHERE id=? AND user_id=?")
      .run(Number(body.enabled), params.id, user.id);
    need(result.changes, 404, "Kural bulunamadı");
    return { ok: true };
  });
  route("DELETE", "/api/automations/:id", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const result = db.prepare("DELETE FROM automation_rules WHERE id=? AND user_id=?").run(params.id, user.id);
    need(result.changes, 404, "Kural bulunamadı");
    return { ok: true };
  });
}
