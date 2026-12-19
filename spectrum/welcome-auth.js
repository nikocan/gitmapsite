/* Gitmapp — ortak oturum, kayıt ve parola sıfırlama ekranı */
window.GitmappWelcomeGate = function ({ React, html, Icon, api, API, LS }) {
  const { useState, useEffect, useLayoutEffect, useRef } = React;

  function GoogleIcon() {
    return html`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/>
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/>
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/>
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/>
    </svg>`;
  }

  function WelcomeGate({ auth, health, toast, onDone, onGuest, onDismiss, initMode = "giris", reason = "", closable = true, apiBase }) {
    // Davet kodu kabukta "gms_ref" anahtarıyla saklanır (index.html LS öneki); bu ekrana verilen LS öneksizdir.
    const inviteRef = (() => { let r = ""; try { r = JSON.parse(localStorage.getItem("gms_ref") || "\"\""); } catch { } return /^[A-Za-z0-9]{12}$/.test(r) ? r : ""; })();
    const [mode, setMode] = useState(initMode === "kayit" || (inviteRef && !reason) ? "kayit" : "giris");
    const [invite, setInvite] = useState(null);
    useEffect(() => {
      if (!inviteRef) return;
      let alive = true;
      api("GET", "/api/invite/info?ref=" + inviteRef).then((j) => { if (alive && j.valid) setInvite(j); }).catch(() => {});
      return () => { alive = false; };
    }, []);
    const [email, setEmail] = useState("");
    const [pw, setPw] = useState("");
    const [name, setName] = useState("");
    const [consent, setConsent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [sent, setSent] = useState(null);

    const modal = useRef(null);
    const dismiss = onDismiss || onGuest;
    useLayoutEffect(() => {
      const dialog = modal.current;
      dialog.showModal();
      return () => dialog.close();
    }, []);

    const oauthUrl = (prov) => (apiBase || API || "") + "/api/auth/oauth/" + prov + "/start" + (inviteRef ? "?ref=" + inviteRef : "");

    function startGoogle(e) {
      if (!health?.google) {
        e.preventDefault();
        setNotice(auth?.user?.admin ? "google-admin" : "Google girişi bu sunucuda henüz yapılandırılmadı; hemen aşağıdaki e-posta formuyla giriş yapabilirsin.");
        return;
      }
      LS.set("afterAuth", location.hash.slice(1) || "ana");
    }

    function startGithub(e) {
      if (!health?.github) {
        e.preventDefault();
        setNotice("GitHub girişi bu sunucuda henüz yapılandırılmadı.");
        return;
      }
      LS.set("afterAuth", location.hash.slice(1) || "ana");
    }

    async function submitEmail(e) {
      e.preventDefault();
      if (busy) return;
      if (mode === "kayit" && !consent) {
        setError("Devam etmek için Kullanım Koşulları ve Gizlilik / KVKK metinlerini onaylamalısın.");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const j = await api("POST", mode === "kayit" ? "/api/auth/register" : "/api/auth/login", {
          email,
          password: pw,
          name,
          ref: inviteRef || undefined,
          ...(mode === "kayit" ? { termsAccepted: true, termsVersion: "2026-12-18", privacyVersion: "2026-12-18" } : {})
        });
        auth.login(j.token, j.user);
        toast("Hoş geldiniz!");
        onDone && onDone();
      } catch (er) {
        setError(er.message);
      } finally {
        setBusy(false);
      }
    }

    async function submitForgot(e) {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        const j = await api("POST", "/api/auth/forgot", { email });
        setSent(j.mail === false ? "nomail" : "ok");
      } catch (er) {
        setError(er.message);
      } finally {
        setBusy(false);
      }
    }

    return ReactDOM.createPortal(html`
      <dialog class="gm-welcome-gate" ref=${modal} aria-label="Gitmapp hesabı"
        onCancel=${e=>{e.preventDefault();if(closable)dismiss?.()}}
        onKeyDown=${e=>e.stopPropagation()}>
          <section class="gm-welcome-auth" aria-label="Oturum Aç veya Hesap Oluştur">
            ${closable && html`
              <button type="button" class="gm-wa-close" aria-label=${onDismiss?"Tanıtıma dön":"Misafir olarak stüdyoya geç"} onClick=${dismiss}>
                <${Icon} n="x" s=${17}/>
              </button>
            `}

            ${mode === "unuttum" ? html`
              <div class="gm-wa-head">
                <h2>Şifreni sıfırla</h2>
                <p>E-posta adresini yaz, şifre sıfırlama bağlantısını gönderelim.</p>
              </div>
              ${sent ? html`
                <div class="gm-wa-note" role="status">
                  ${sent === "nomail"
                    ? "E-posta gönderimi şu an kapalı. Destek ile iletişime geçebilirsin."
                    : html`<b>${email}</b> adresine kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi.`}
                </div>
              ` : html`
                <form class="gm-wa-form" onSubmit=${submitForgot}>
                  <input type="email" autocomplete="username" aria-label="E-posta adresi" required placeholder="E-posta adresin" value=${email} onInput=${(e) => setEmail(e.target.value)}/>
                  ${error && html`<p class="gm-wa-err" role="alert">${error}</p>`}
                  <button type="submit" class="gm-wa-submit" disabled=${busy}>${busy ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}</button>
                </form>
              `}
              <div class="gm-wa-foot">
                <button type="button" class="gm-wa-link" onClick=${() => { setMode("giris"); setSent(null); setError(""); }}>← Giriş ekranına dön</button>
                ${closable && html`<button type="button" class="gm-wa-guest" onClick=${onGuest}>Misafir devam et →</button>`}
              </div>
            ` : html`
              <div class="gm-wa-tabs" role="group" aria-label="Giriş veya kayıt">
                <button type="button" aria-pressed=${mode === "giris"} onClick=${() => { setMode("giris"); setError(""); }}>Giriş yap</button>
                <button type="button" aria-pressed=${mode === "kayit"} onClick=${() => { setMode("kayit"); setError(""); }}>Ücretsiz kayıt</button>
              </div>

              <div class="gm-wa-head">
                <h2>${mode === "kayit" ? "Stüdyo hesabını oluştur" : "Tekrar hoş geldin"}</h2>
                <p>${reason || (mode === "kayit" ? (invite ? "Davetle geldin: kayıt olunca " + invite.credits + " kredi hediye. Asistanını kur, ilk uygulamalarını yap." : "Projelerini hesabında sakla ve kaldığın yerden devam et.") : "E-posta adresinle veya bağlı hesabınla giriş yap.")}</p>
              </div>

              <div class="gm-wa-providers">
                <a class="gm-wa-prov google" href=${health?.google ? oauthUrl("google") : "#"} onClick=${startGoogle}>
                  <${GoogleIcon}/>
                  <span>Google ile devam et</span>
                </a>
                ${health?.github && html`
                  <a class="gm-wa-prov" href=${oauthUrl("github")} onClick=${startGithub}>
                    <${Icon} n="github" s=${17}/>
                    <span>GitHub ile devam et</span>
                  </a>
                `}
              </div>

              ${notice && html`<div class="gm-wa-note" role="status">${notice === "google-admin" ? html`Google OAuth henüz kurulmadı. <a href="#google-ayar" onClick=${() => { onGuest && onGuest(); }}>Yönetim › Google & Workspace</a> üzerinden hemen açabilirsin.` : notice}</div>`}

              <div class="gm-wa-sep">veya e-posta ile</div>

              <form class="gm-wa-form" onSubmit=${submitEmail}>
                ${mode === "kayit" && html`
                  <input type="text" autocomplete="name" aria-label="Adın" placeholder="Adın" value=${name} onInput=${(e) => setName(e.target.value)}/>
                `}
                <input type="email" autocomplete="username" aria-label="E-posta adresi" required placeholder="E-posta adresin" value=${email} onInput=${(e) => setEmail(e.target.value)}/>
                <input type="password" autocomplete=${mode === "kayit" ? "new-password" : "current-password"} aria-label="Şifre" required minLength=${mode === "kayit" ? 8 : 1} placeholder=${mode === "kayit" ? "Şifre (en az 8 karakter)" : "Şifre"} value=${pw} onInput=${(e) => setPw(e.target.value)}/>
                ${mode === "kayit" && html`
                  <label class="gm-consent-row">
                    <input type="checkbox" aria-label="Kullanım Koşulları, Gizlilik ve KVKK onayı" checked=${consent} onChange=${(e) => setConsent(e.target.checked)}/>
                    <span><a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşulları</a>, <a href="yasal/#gizlilik" target="_blank" rel="noopener">Gizlilik Politikası</a> ve <a href="yasal/#kvkk" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>’ni okudum, kabul ediyorum.</span>
                  </label>
                `}
                ${error && html`<p class="gm-wa-err" role="alert">${error}</p>`}
                <button type="submit" class="gm-wa-submit" disabled=${busy || (mode === "kayit" && !consent)}>
                  ${busy ? "Bekleyin…" : mode === "kayit" ? "Hesap oluştur ve başla" : "E-posta ile giriş yap"}
                </button>
              </form>

              <div class="gm-wa-foot">
                ${mode === "giris"
                  ? html`<button type="button" class="gm-wa-link" onClick=${() => { setMode("unuttum"); setError(""); }}>Şifremi unuttum</button>`
                  : html`<button type="button" class="gm-wa-link" onClick=${() => { setMode("giris"); setError(""); }}>Zaten hesabım var</button>`}
                ${closable && html`
                  <button type="button" class="gm-wa-guest" onClick=${onGuest}>Misafir olarak keşfet →</button>
                `}
              </div>
            `}
          </section>
      </dialog>
    `,document.body);
  }

  return { WelcomeGate };
};
