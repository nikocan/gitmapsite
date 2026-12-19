const help = [
  "Beceri ekle Özet: Metni üç maddede özetle",
  "Beceri güncelle Özet: Tek cümle yaz",
  "OpenRouter ile Özet: İşlenecek metin",
  "Beceri geri al Özet • Beceri kaldır Özet",
  "Çalıştırırken talimat ve metin kişisel OpenRouter hesabına gönderilir. Kullanım ücretli olabilir. Hassas veri yazma."
].join("\n");

export function assistantSkills({ db, need, audit, encKey, decKey, personalChat }) {
  db.exec("CREATE TABLE IF NOT EXISTS assistant_text_skills (" +
    "owner TEXT NOT NULL, agent TEXT NOT NULL REFERENCES dot_agents(id) ON DELETE CASCADE," +
    "name TEXT NOT NULL, current_enc TEXT NOT NULL, previous_enc TEXT, revision INTEGER NOT NULL DEFAULT 1," +
    "PRIMARY KEY(owner,agent,name))");
  const sql = s => db.prepare(s);
  return async function handle(user, agent, input, ownerSession) {
    const value = String(input).trim().normalize("NFC");
    const lower = value.toLocaleLowerCase("tr");
    if (!/^(?:becerilerim|beceri (?:ekle|güncelle|kaldır|geri al)|openrouter ile)(?:\s|$)/u.test(lower)) return null;
    need(ownerSession === true, 403, "Beceriler için Gitmapp hesabından asistanını aç.");
    need(value.length <= 3000, 400, "Komut en fazla 3000 karakter olabilir.");
    const scope = [user.id, agent.id];
    const log = kind => audit(...scope, "skill_" + kind, "Kişisel metin becerisi");
    const all = () => sql("SELECT name, revision FROM assistant_text_skills WHERE owner=? AND agent=? ORDER BY name").all(...scope);
    if (lower === "becerilerim") {
      const rows = all();
      return (rows.map(r => r.name + " · v" + r.revision).join("\n") || "Henüz beceri eklemedin.") + "\n\n" + help;
    }
    const op = /^(beceri ekle|beceri güncelle|beceri kaldır|beceri geri al|openrouter ile)\s+/u.exec(lower)?.[1];
    if (!op) return help;
    const rest = value.slice(op.length).trim();
    const split = rest.indexOf(":");
    const name = (split < 0 ? rest : rest.slice(0,split)).trim().toLocaleLowerCase("tr");
    const data = split < 0 ? "" : rest.slice(split+1).trim();
    const simple = op === "beceri kaldır" || op === "beceri geri al";
    if (!/^[\p{L}\d][\p{L}\d _-]{0,39}$/u.test(name) || (simple ? split >= 0 : !data)) return help;
    need(!/sk-(?:or-)?[a-z0-9_-]{12,}|Bearer\s+\S+|AIza[\w-]{20,}/i.test(value), 400, "API anahtarını sohbetten çıkar.");
    const key = [...scope, name];
    const row = sql("SELECT * FROM assistant_text_skills WHERE owner=? AND agent=? AND name=?").get(...key);
    if (op === "beceri ekle") {
      need(!row, 409, "Bu ad mevcut. Beceri güncelle komutunu kullan.");
      need(all().length < 30, 409, "Bu asistanda en fazla 30 beceri olabilir.");
      sql("INSERT INTO assistant_text_skills(owner,agent,name,current_enc) VALUES(?,?,?,?)").run(...key, encKey(data));
      log("create");
      return name + " eklendi · v1. Çalıştırmak için “OpenRouter ile " + name + ": metin” yaz. Kişisel OpenRouter bakiyen kullanılır.";
    }
    need(row, 404, "Beceri bulunamadı. “Becerilerim” yazarak listeyi aç.");
    if (op === "beceri kaldır") {
      sql("DELETE FROM assistant_text_skills WHERE owner=? AND agent=? AND name=?").run(...key);
      log("remove");
      return name + " kaldırıldı.";
    }
    if (op === "openrouter ile") {
      try {
        const output = await personalChat(user, [
          { role: "system", content: "Sadece metin üret. Dış işlem yapma. Kullanıcının metin dönüştürme talimatı\n" + decKey(row.current_enc) },
          { role: "user", content: data }
        ]);
        if (!output?.text?.trim()) throw new Error();
        log("run");
        return output.text.trim().slice(0, 6000);
      } catch {
        log("failed");
        return "Kişisel OpenRouter hesabından yanıt alınamadı. Bağlantını ve bakiyeni kontrol et. Gitmapp kredisi kullanılmadı.";
      }
    }
    const undo = op === "beceri geri al";
    need(!undo || row.previous_enc, 409, "Geri alınacak güncelleme yok.");
    sql("UPDATE assistant_text_skills SET current_enc=?,previous_enc=?,revision=revision+1 WHERE owner=? AND agent=? AND name=?")
      .run(undo ? row.previous_enc : encKey(data), undo ? null : row.current_enc, ...key);
    log(undo ? "undo" : "update");
    return name + (undo ? " önceki talimata döndü" : " güncellendi") + " · v" + (row.revision+1);
  };
}
