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
  const triggers = ["automation_created","automation_published","automation_trim","akis_first_publish","akis_new_key","akis_changed_value"];
  db.exec("BEGIN IMMEDIATE");
  try {
    const addColumns = (table, definitions) => {
      const existing = db.prepare(`PRAGMA table_info(${table})`).all();
      const missing = Object.entries(definitions).filter(([name]) => !existing.some(column => column.name === name));
      for (const [name, definition] of missing) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
      return missing.length;
    };
    addColumns("users", { akis_on: "INTEGER NOT NULL DEFAULT 0" });
    const ruleChanges = addColumns("automation_rules", {
      name: "TEXT NOT NULL DEFAULT ''", description: "TEXT NOT NULL DEFAULT ''", last_run_at: "TEXT"
    });
    const messageChanges = addColumns("automation_messages", {
      source: "TEXT NOT NULL DEFAULT ''", rule_name: "TEXT NOT NULL DEFAULT ''", read_at: "TEXT"
    });
    if (ruleChanges || messageChanges) {
      for (const name of triggers) if (name !== "automation_trim") db.exec(`DROP TRIGGER IF EXISTS ${name}`);
    }
    for (const [event, trigger] of Object.entries(events)) {
      const match = `user_id=NEW.owner_id AND event='${event}' AND enabled=1 AND instr(NEW.title,title_filter)>0`;
      db.exec(`CREATE TRIGGER IF NOT EXISTS automation_${event} ${trigger} BEGIN
        INSERT INTO automation_messages(user_id,event,project,message,source,rule_name)
        SELECT user_id,event,NEW.title,message,'rule',COALESCE(NULLIF(name,''), substr(message,1,80))
        FROM automation_rules WHERE ${match};
        UPDATE automation_rules SET last_run_at=CURRENT_TIMESTAMP WHERE ${match};
      END;`);
    }
    // A single account setting links both existing and future projects by their owner.
    db.exec(`CREATE TRIGGER IF NOT EXISTS akis_first_publish
      AFTER UPDATE OF status ON apps WHEN NEW.status='published' AND OLD.status IS NOT 'published'
      BEGIN
        INSERT INTO automation_messages(user_id,event,project,message,source)
        SELECT id,'published',NEW.title,'Proje yayımlandı.','automatic' FROM users WHERE id=NEW.owner_id AND akis_on=1;
      END;`);
    for (const [name, transition] of [
      ["new_key", "AFTER INSERT ON app_data"],
      ["changed_value", "AFTER UPDATE OF v ON app_data WHEN OLD.v IS NOT NEW.v"],
    ]) {
      const matchingRules = `FROM apps JOIN users ON users.id=apps.owner_id JOIN automation_rules AS rules ON rules.user_id=users.id
        WHERE apps.slug=NEW.slug AND apps.status='published' AND users.akis_on=1
          AND rules.event='data_saved' AND rules.enabled=1 AND instr(apps.title,rules.title_filter)>0`;
      db.exec(`CREATE TRIGGER IF NOT EXISTS akis_${name} ${transition} BEGIN
        INSERT INTO automation_messages(user_id,event,project,message,source,rule_name)
        SELECT rules.user_id,rules.event,apps.title,rules.message,'rule',COALESCE(NULLIF(rules.name,''), substr(rules.message,1,80))
        ${matchingRules};
        UPDATE automation_rules SET last_run_at=CURRENT_TIMESTAMP WHERE id IN (SELECT rules.id ${matchingRules});
      END;`);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const readDraft = (user, body) => {
    need(body.event === "data_saved" || Object.hasOwn(events, body.event), 400, "Geçerli bir tetikleyici seçin");
    if (body.event === "data_saved") need(user.akis_on, 409, "Önce Git8 bağlantısını etkinleştir");
    const name = str(body.name, 80, "Otomasyon adı")?.trim() || "";
    const description = str(body.description, 240, "Açıklama")?.trim() || "";
    const filter = str(body.title_filter, 80, "Proje adı filtresi")?.trim() || "";
    const message = str(body.message, 240, "Bildirim metni", true)?.trim();
    need(message, 400, "Bildirim metni gerekli");
    return { event: body.event, name, description, filter, message };
  };
  route("PUT", "/api/automations/connection", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(typeof body.on === "boolean", 400, "Bağlantı durumu geçersiz");
    db.prepare("UPDATE users SET akis_on=? WHERE id=?").run(Number(body.on),user.id);
    return { on: body.on };
  });

  route("GET", "/api/automations", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const rules = db.prepare("SELECT id,event,name,description,title_filter,message,enabled,last_run_at FROM automation_rules WHERE user_id=? ORDER BY rowid DESC").all(user.id);
    const messages = db.prepare("SELECT id,event,project,message,created,source,rule_name,read_at FROM automation_messages WHERE user_id=? ORDER BY id DESC LIMIT 100").all(user.id);
    return { rules, messages };
  });
  route("POST", "/api/automations", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const { event, name, description, filter, message } = readDraft(user, body);
    const id = rid();
    const result = db.prepare(`INSERT INTO automation_rules(id,user_id,event,name,description,title_filter,message)
      SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM automation_rules WHERE user_id=?) < 50`)
      .run(id, user.id, event, name, description, filter, message, user.id);
    need(result.changes, 409, "Hesap başına en fazla 50 kural oluşturulabilir");
    return { id };
  });
  route("PUT", "/api/automations/:id", ({ user, params, body }) => {
    need(user, 401, "Giriş yapın");
    const { event, name, description, filter, message } = readDraft(user, body);
    const result = db.prepare("UPDATE automation_rules SET event=?,name=?,description=?,title_filter=?,message=? WHERE id=? AND user_id=?")
      .run(event, name, description, filter, message, params.id, user.id);
    need(result.changes, 404, "Otomasyon bulunamadı");
    return { ok: true };
  });
  route("POST", "/api/automations/preview", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const { filter, message } = readDraft(user, body);
    const title = str(body.projectTitle, 80, "Örnek proje adı", true)?.trim();
    need(title, 400, "Örnek proje adı gerekli");
    const matches = Boolean(db.prepare("SELECT instr(?,?)>0 AS matches").get(title, filter).matches);
    return { matches, message: matches ? message : null };
  });
  route("PATCH", "/api/automations/messages/:id", ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const result = db.prepare("UPDATE automation_messages SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE id=? AND user_id=?").run(params.id, user.id);
    need(result.changes, 404, "Bildirim bulunamadı");
    return { ok: true };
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
  return {
    missingTriggers() {
      const installed = db.prepare("SELECT name FROM sqlite_schema WHERE type='trigger'").all();
      return triggers.filter(name => !installed.some(trigger => trigger.name === name));
    },
  };
}
