// Dot Koruyucu (v6.116.0) — Dot paneli kapalıyken de Stüdyo işlerini izler ve hata olunca kendiliğinden devreye girer.
// Saf karar mantığı: hangi hatada yeniden denenir, hangisinde model değiştirilir, hangisinde kullanıcı onayı istenir.
// Yayın, birleştirme, ödeme, hesap ve kredi/anahtar işleri Koruyucu'nun kendi başına yapabileceği işler değildir.
(function (root) {
  "use strict";
  const KEY = "gm.dot.guardian";
  const MAX_TRIES = 3;
  // Kredi (yönetici hariç), anahtar, yetki ve oturum hataları yeniden denemeyle çözülmez; insan kararı gerekir.
  const needsHuman = (run, ctx = {}) => [401, 403].includes(run?.code)
    || (!ctx?.isAdmin && (run?.code === 402 || /kredi|bakiye/i.test(run?.error || "")))
    || /anahtar|yetki|giriş yap|oturum/i.test(run?.error || "");
  // Model kaynaklı hatalar: boş yanıt, kesilme, zaman aşımı, 404 bulunamadı, sağlayıcı/5xx. Bunlarda ikinci denemede Gopilot'a geçilir.
  const modelFault = run => run?.code >= 500 || run?.code === 429 || run?.code === 404 || /boş yanıt|model|bulunamadı|kullanılamıyor|sağlayıcı|gecikti|zaman aşımı|kesildi|yarıda|length|provider|timeout|not found/i.test(run?.error || "");

  function enabled(storage = root.localStorage) {
    try { return storage?.getItem(KEY) !== "off"; } catch { return true; }
  }
  function setEnabled(on, storage = root.localStorage) {
    try { storage?.setItem(KEY, on ? "on" : "off"); } catch { /* yerel depo kapalı */ }
  }

  // state: { attempts, task, switched } · ctx: { auto, provider, autoModel, isAdmin }
  // Dönen: { type: "none"|"retry"|"switch_retry"|"ask"|"exhausted"|"recovered", note, state }
  function decide(run, state = {}, ctx = {}) {
    const st = { attempts: 0, task: "", switched: false, ...state };
    if (!run || run.status === "running") return { type: "none", state: st };
    if (run.status === "ok") {
      const recovered = st.attempts > 0;
      return { type: recovered ? "recovered" : "none", note: recovered ? "Oti Koruyucu işi kurtardı; Stüdyo işi tamamladı." : "", state: { attempts: 0, task: "", switched: false } };
    }
    if (run.status !== "error" || run.cancelled || run.code === 499) return { type: "none", state: st };
    if (st.task && run.task && st.task !== run.task) Object.assign(st, { attempts: 0, switched: false });
    st.task = run.task || st.task;
    const stripDot = s => String(s || "").trim().replace(/\.+$/, "");
    const reason = stripDot(run.error || "neden bildirilmedi") + (run.code ? " (" + run.code + ")" : "");
    if (needsHuman(run, ctx)) return { type: "ask", note: "İş durdu: " + reason + ". Bu kredi, anahtar veya yetki kararı; senin onayın gerekiyor.", state: st };
    if (run.canRetry === false) {
      const canSwitch = !st.switched && (run.code === 404 || modelFault(run)) && ctx.provider === "gitmapp" && !ctx.autoModel;
      if (canSwitch && ctx.auto) {
        st.switched = true;
        st.attempts++;
        return { type: "switch_retry", note: "Seçili model yanıt vermedi (" + reason + "). Oti Koruyucu Gopilot'a (Neon Orkestra) geçip yeniden deniyor.", state: st };
      }
      return { type: "ask", note: "İş durdu: " + reason + ". Bu adım otomatik yenilenemiyor; doğrudan Stüdyo’da tekrar çalıştırabilirsin.", state: st };
    }
    if (!ctx.auto) return { type: "ask", note: "İş hata verdi: " + reason + ". Onaylı kiptesin; “yeniden dene” dersen hemen başlatırım.", state: st };
    if (st.attempts >= MAX_TRIES) return { type: "exhausted", note: MAX_TRIES + " deneme de olmadı (model değişimi dahil): " + reason + ".", state: st };
    st.attempts++;
    const canSwitch = !st.switched && (st.attempts >= 2 || run.code === 404) && ctx.provider === "gitmapp" && !ctx.autoModel && modelFault(run);
    if (canSwitch) {
      st.switched = true;
      return { type: "switch_retry", note: "Seçili model yanıt vermedi (" + reason + "). Oti Koruyucu Gopilot'a (Neon Orkestra) geçip yeniden deniyor (" + st.attempts + "/" + MAX_TRIES + ").", state: st };
    }
    return { type: "retry", note: "Hata algılandı: " + reason + ". Oti Koruyucu son işi kendisi yeniden deniyor (" + st.attempts + "/" + MAX_TRIES + ").", state: st };
  }

  // v6.117.0 — Denemeler tükenince sıradaki somut adım. Hepsi geri alınabilir: Kod Ajanı yalnız kendi dalına yazar ve PR açar
  // (birleştirme, yayın, iş akışı değişikliği onaylı kalır); bölme yalnız adım listesi çıkarır; kontrol yalnız taslağı düzeltir.
  // ctx: { run, request, hasDocument, project: {id, repo, title}|null, auto }
  const COUNTDOWN = 10;
  function handoffText(run, request, project) {
    const err = String(run?.error || "neden bildirilmedi").slice(0, 400);
    const task = String(request || run?.task || "").slice(0, 2600);
    return [
      "Gitmapp Stüdyo'da bu iş " + MAX_TRIES + " denemede (model değişimi dahil) tamamlanamadı; Oti Koruyucu işi sana devrediyor.",
      "Hata: " + err + (run?.code ? " (" + run.code + ")" : ""),
      "İstek: " + (task || "(istek metni yok)"),
      "Yapılacak: nedeni bul, " + (project?.repo || "projenin") + " deposunda kendi dalında düzelt, testleri çalıştır, CI sonucunu kontrol et ve PR aç.",
      "Birleştirme, canlıya yayın ve .github/workflows değişikliği yapma; bunlar kullanıcının onayıyla yapılır."
    ].join("\n");
  }
  function escalation(ctx = {}) {
    const request = String(ctx.request || ctx.run?.task || "").trim();
    const countdown = ctx.auto ? COUNTDOWN : 0;
    if (ctx.project?.id) return {
      kind: "handoff", label: "Kod Ajanı'na devret", countdown, text: handoffText(ctx.run, request, ctx.project),
      note: "Kod Ajanı " + (ctx.project.repo || "projede") + " kendi dalında nedeni bulup düzeltecek, testleri çalıştırıp PR açacak. Birleştirme ve yayın senin onayınla."
    };
    if (!ctx.hasDocument && request.length >= 60) return {
      kind: "split", label: "Adımlara bölüp yeniden başlat", countdown, text: request,
      note: "İstek tek seferde üretilemeyecek kadar büyük görünüyor. Ajan modunda adımlara bölüyorum; listeyi onaylayınca sırayla uygulanır."
    };
    if (ctx.hasDocument) return {
      kind: "review", label: "Kontrol et ve düzelt", countdown,
      note: "Mevcut taslağı kontrol edip bulunan hataları düzeltiyorum; değişiklik sürüm geçmişinde geri alınabilir."
    };
    return null;
  }

  const api = { KEY, MAX_TRIES, COUNTDOWN, enabled, setEnabled, decide, needsHuman, modelFault, escalation, handoffText };
  root.GitmappDotGuardian = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
