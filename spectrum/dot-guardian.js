// Dot Koruyucu (v6.114.0) — Dot paneli kapalıyken de Stüdyo işlerini izler ve hata olunca kendiliğinden devreye girer.
// Saf karar mantığı: hangi hatada yeniden denenir, hangisinde model değiştirilir, hangisinde kullanıcı onayı istenir.
// Yayın, birleştirme, ödeme, hesap ve kredi/anahtar işleri Koruyucu'nun kendi başına yapabileceği işler değildir.
(function (root) {
  "use strict";
  const KEY = "gm.dot.guardian";
  const MAX_TRIES = 3;
  // Kredi, anahtar, yetki ve oturum hataları yeniden denemeyle çözülmez; insan kararı gerekir.
  const needsHuman = run => [401, 402, 403].includes(run?.code) || /kredi|bakiye|anahtar|yetki|giriş yap|oturum/i.test(run?.error || "");
  // Model kaynaklı hatalar: boş yanıt, kesilme, zaman aşımı, sağlayıcı/5xx. Bunlarda ikinci denemede model değişir.
  const modelFault = run => run?.code >= 500 || run?.code === 429 || /boş yanıt|model|sağlayıcı|gecikti|zaman aşımı|kesildi|yarıda|length|provider|timeout/i.test(run?.error || "");

  function enabled(storage = root.localStorage) {
    try { return storage?.getItem(KEY) !== "off"; } catch { return true; }
  }
  function setEnabled(on, storage = root.localStorage) {
    try { storage?.setItem(KEY, on ? "on" : "off"); } catch { /* yerel depo kapalı */ }
  }

  // state: { attempts, task, switched } · ctx: { auto, provider, autoModel }
  // Dönen: { type: "none"|"retry"|"switch_retry"|"ask"|"exhausted"|"recovered", note, state }
  function decide(run, state = {}, ctx = {}) {
    const st = { attempts: 0, task: "", switched: false, ...state };
    if (!run || run.status === "running") return { type: "none", state: st };
    if (run.status === "ok") {
      const recovered = st.attempts > 0;
      return { type: recovered ? "recovered" : "none", note: recovered ? "Dot Koruyucu işi kurtardı; Stüdyo işi tamamladı." : "", state: { attempts: 0, task: "", switched: false } };
    }
    if (run.status !== "error" || run.cancelled || run.code === 499) return { type: "none", state: st };
    if (st.task && run.task && st.task !== run.task) Object.assign(st, { attempts: 0, switched: false });
    st.task = run.task || st.task;
    const reason = (run.error || "neden bildirilmedi") + (run.code ? " (" + run.code + ")" : "");
    if (needsHuman(run) || run.canRetry === false) return { type: "ask", note: "İş durdu: " + reason + ". Bu kredi, anahtar veya yetki kararı; senin onayın gerekiyor.", state: st };
    if (!ctx.auto) return { type: "ask", note: "İş hata verdi: " + reason + ". Onaylı kiptesin; “yeniden dene” dersen hemen başlatırım.", state: st };
    if (st.attempts >= MAX_TRIES) return { type: "exhausted", note: MAX_TRIES + " deneme de olmadı: " + reason + ". İsteği küçültmeyi ya da başka bir yol seçmeyi birlikte konuşalım.", state: st };
    st.attempts++;
    const canSwitch = !st.switched && st.attempts >= 2 && ctx.provider === "gitmapp" && !ctx.autoModel && modelFault(run);
    if (canSwitch) {
      st.switched = true;
      return { type: "switch_retry", note: "Model yanıt vermedi (" + reason + "). Dot Koruyucu Neon Orkestratör'e (otomatik model) geçip yeniden deniyor (" + st.attempts + "/" + MAX_TRIES + ").", state: st };
    }
    return { type: "retry", note: "Hata algılandı: " + reason + ". Dot Koruyucu son işi kendisi yeniden deniyor (" + st.attempts + "/" + MAX_TRIES + ").", state: st };
  }

  const api = { KEY, MAX_TRIES, enabled, setEnabled, decide, needsHuman, modelFault };
  root.GitmappDotGuardian = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
