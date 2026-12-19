// Davet (QR) ödülleri ve ücretsiz plan sınırı.
// - Davet bağlantısı/QR ile gelen yeni kullanıcı "inviteCredits" (varsayılan 20) hoş geldin kredisi alır.
// - Kötüye kullanımı sınırlamak için bir davetçinin 24 saatte getirebileceği ödüllü kayıt sayısı "inviteDailyCap" ile sınırlıdır;
//   sınır aşılınca yeni kişi standart hoş geldin kredisini alır (kayıt yine davetçiye bağlanır).
// - Ödeme yapmamış ve Pro lisansı olmayan hesap en fazla "freeAppLimit" (varsayılan 2) proje kaydedebilir; 0 = sınır yok.
// - Davet edene ödül (refCredits) mevcut akıştaki gibi: davet edilen kişi ilk uygulamasını yayınlayınca verilir.
import { renderQrSvg } from "./qr-svg.mjs";

export const REF_RE = /^[A-Za-z0-9]{12}$/;
export const INVITE_DEFAULTS = Object.freeze({ inviteCredits: 20, inviteDailyCap: 10, freeAppLimit: 2 });

const int = (v, d) => (Number.isInteger(+v) && +v >= 0 ? +v : d);

export function createReferrals({ db, settings = () => ({}), site = "https://gitmapp.com", HttpErr = Error, isAdmin = () => false }) {
  const q = (sql) => db.prepare(sql);
  const S = () => {
    const s = settings() || {};
    return {
      signup: int(s.signupCredits, 5),
      invite: int(s.inviteCredits, INVITE_DEFAULTS.inviteCredits),
      cap: int(s.inviteDailyCap, INVITE_DEFAULTS.inviteDailyCap),
      freeApps: int(s.freeAppLimit, INVITE_DEFAULTS.freeAppLimit),
      ref: int(s.refCredits, 50)
    };
  };
  const resolveRef = (ref) => (REF_RE.test(String(ref || "")) && q("SELECT 1 FROM users WHERE id=?").get(ref) ? String(ref) : null);
  const inviteUrl = (id) => String(site).replace(/\/+$/, "") + "/?ref=" + id;

  // Yeni hesabın hoş geldin kredisi: davetle gelirse inviteCredits (günlük sınır içinde), değilse signupCredits.
  function welcomeFor(ref) {
    const s = S(); const r = resolveRef(ref);
    if (r && s.invite > 0) {
      const recent = q("SELECT COUNT(*) n FROM users WHERE ref_by=? AND created>=datetime('now','-1 day')").get(r).n;
      if (recent < s.cap) return { ref: r, credits: Math.max(s.signup, s.invite), reason: "Davet hediyesi" };
    }
    return { ref: r, credits: s.signup, reason: "Hoş geldin kredisi" };
  }

  // Ücretsiz hesap: yönetici değil, ödenmiş ödemesi ve etkin Pro lisansı yok.
  function isFree(user) {
    if (!user || isAdmin(user)) return false;
    try { if (q("SELECT 1 FROM payments WHERE user_id=? AND status='paid' LIMIT 1").get(user.id)) return false; } catch { }
    try { if (q("SELECT 1 FROM user_licenses WHERE user_id=? AND status='active' LIMIT 1").get(user.id)) return false; } catch { }
    return true;
  }
  function plan(user) {
    const s = S(); const free = isFree(user);
    const apps = user ? q("SELECT COUNT(*) n FROM apps WHERE owner_id=?").get(user.id).n : 0;
    const limit = free && s.freeApps > 0 ? s.freeApps : null;
    return { free, apps, appLimit: limit, remaining: limit == null ? null : Math.max(0, limit - apps) };
  }
  function assertCanCreateApp(user) {
    const p = plan(user);
    if (p.appLimit != null && p.apps >= p.appLimit) {
      const e = new HttpErr(402, `Ücretsiz planda en fazla ${p.appLimit} proje kaydedebilirsin. Devam etmek için kredi paketi veya Gitmapp Pro al ya da eski bir projeni sil.`);
      e.reason = "free_limit"; e.extra = { reason: "free_limit", appLimit: p.appLimit }; throw e;
    }
    return p;
  }

  function summary(user) {
    const s = S(); const url = inviteUrl(user.id);
    const invited = q("SELECT COUNT(*) n FROM users WHERE ref_by=?").get(user.id).n;
    const rewarded = q("SELECT COUNT(*) n FROM users WHERE ref_by=? AND ref_paid=1").get(user.id).n;
    const earned = q("SELECT COALESCE(SUM(amount),0) n FROM credit_log WHERE user_id=? AND reason='Davet ödülü'").get(user.id).n;
    return {
      code: user.id, url,
      qrSvg: renderQrSvg(url, { size: 220, label: "Gitmapp davet QR kodu" }),
      inviteCredits: Math.max(s.signup, s.invite), refCredits: s.ref,
      invited, rewarded, earned, plan: plan(user)
    };
  }
  return { welcomeFor, resolveRef, isFree, plan, assertCanCreateApp, summary, inviteUrl, settings: S };
}

export function registerReferrals({ route, need, ...deps }) {
  const R = createReferrals(deps);
  // Giriş yapmış kullanıcının davet bağlantısı, QR kodu, istatistikleri ve ücretsiz plan durumu
  route("GET", "/api/me/invite", ({ user }) => { need(user, 401, "Davet bağlantını görmek için giriş yap."); return R.summary(user); });
  // Kayıt ekranı için: davet kodu geçerli mi ve kaç kredi hediye edilecek (davetçinin kimliği paylaşılmaz)
  route("GET", "/api/invite/info", ({ url }) => {
    const w = R.welcomeFor(url.searchParams.get("ref"));
    return { valid: !!w.ref, credits: w.credits, freeAppLimit: R.settings().freeApps };
  });
  return R;
}
