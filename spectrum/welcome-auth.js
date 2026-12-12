/* Gitmapp v6.72.0 — Photoshop + Antigravity Studio Welcome & Sign-In Gate (Google · ChatGPT · E-posta) */
window.GitmappWelcomeGate = function ({ React, html, Icon, api, API, LS, VERSION }) {
  const { useState, useEffect } = React;

  function GoogleIcon() {
    return html`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/>
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/>
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z"/>
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/>
    </svg>`;
  }

  function ChatGPTIcon() {
    return html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3a4.5 4.5 0 0 1 4.2 2.9 4.5 4.5 0 0 1 3.3 6.8 4.5 4.5 0 0 1-1.3 6.2 4.5 4.5 0 0 1-6.2 2.1A4.5 4.5 0 0 1 5.8 18.1a4.5 4.5 0 0 1-1.3-6.8A4.5 4.5 0 0 1 7.8 5.1 4.5 4.5 0 0 1 12 3z"/>
      <circle cx="12" cy="12" r="2.6"/>
    </svg>`;
  }

  function WelcomeGate({ auth, health, toast, onDone, onGuest, initMode = "giris", reason = "", closable = true, apiBase }) {
    const [mode, setMode] = useState(initMode === "kayit" ? "kayit" : "giris");
    const [email, setEmail] = useState("");
    const [pw, setPw] = useState("");
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [sent, setSent] = useState(null);
    const [wantChatgpt, setWantChatgpt] = useState(false);

    useEffect(() => {
      if (!closable) return;
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onGuest && onGuest();
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [closable, onGuest]);

    const oauthUrl = (prov) => (apiBase || API || "") + "/api/auth/oauth/" + prov + "/start";

    function startGoogle(e) {
      if (!health?.google) {
        e.preventDefault();
        setNotice(auth?.user?.admin ? "google-admin" : "Google girişi bu sunucuda henüz yapılandırılmadı; hemen aşağıdaki e-posta formuyla giriş yapabilirsin.");
        return;
      }
      if (wantChatgpt) LS.set("afterAuthChatgpt", "1");
      LS.set("afterAuth", location.hash.slice(1) || "studio");
    }

    function startGithub(e) {
      if (!health?.github) {
        e.preventDefault();
        setNotice("GitHub girişi bu sunucuda henüz yapılandırılmadı.");
        return;
      }
      if (wantChatgpt) LS.set("afterAuthChatgpt", "1");
      LS.set("afterAuth", location.hash.slice(1) || "studio");
    }

    async function handleChatgpt() {
      setError("");
      if (auth?.user) {
        setBusy(true);
        try {
          const j = await api("POST", "/api/chatgpt/start", {});
          sessionStorage.setItem("gm:chatgpt-state", j.state);
          location.assign(j.url);
        } catch (er) {
          setNotice(er.message || "ChatGPT plan bağlantısı bu sunucuda henüz açık değil.");
        } finally {
          setBusy(false);
        }
        return;
      }
      setWantChatgpt(true);
      setNotice("ChatGPT planını bağlamak için önce Google veya e-posta ile Gitmapp oturumunu aç; giriş tamamlanınca ChatGPT yetkilendirmesi otomatik başlar.");
    }

    async function submitEmail(e) {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        const j = await api("POST", mode === "kayit" ? "/api/auth/register" : "/api/auth/login", {
          email,
          password: pw,
          name,
          ref: LS.get("ref", "") || undefined
        });
        auth.login(j.token, j.user);
        toast("Hoş geldiniz!");
        if (wantChatgpt) {
          try {
            const cg = await api("POST", "/api/chatgpt/start", {});
            sessionStorage.setItem("gm:chatgpt-state", cg.state);
            location.assign(cg.url);
            return;
          } catch (er) {
            toast(er.message || "Giriş yapıldı · ChatGPT bağlantısı Hesabım ekranından açılabilir");
          }
        }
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

    return html`
      <div class="gm-welcome-gate" role="dialog" aria-modal="true" aria-label="Gitmapp Stüdyo Açılış ve Giriş">
        <div class="gm-welcome-card">
          <section class="gm-welcome-visual" aria-label="Gitmapp Stüdyo Tanıtımı">
            <div class="gm-wv-top">
              <span class="gm-wv-brand">
                <img src="brand/app-icon.svg?v=ambient" alt="" width="30" height="30"/>
                <span>gitmapp</span>
              </span>
              <span class="gm-wv-ver">Studio v${VERSION || "7.5.0"}</span>
            </div>

            <div class="gm-wv-copy">
              <span class="gm-wv-eyebrow"><${Icon} n="sparkles" s=${12}/> Nano Banana 3 · 3B Stüdyo & Google Workspace</span>
              <h1>Hayal et. Tasarla.<br/><span>Tek tıkla canlıya al.</span></h1>
              <p>3 boyutlu Nano Banana sahnesi, Google Drive, Sheets, Gmail ve Takvim entegrasyonu, günlük GitHub & ChatGPT teknoloji brifingi ve tam ekran tasarım stüdyosu.</p>
            </div>

            <div class="gm-wv-stage" aria-hidden="true">
              <div class="gm-wv-canvas">
                <div class="gm-wv-dots"><i></i><i></i><i></i><span>Canlı Tuval · 60fps</span></div>
                <div class="gm-wv-grid">
                  <div class="gm-wv-kpi"><small>Şablonlar</small><strong>50+ Mobil</strong></div>
                  <div class="gm-wv-kpi"><small>Workspace</small><strong>Google Auth</strong></div>
                  <div class="gm-wv-kpi"><small>Yayın</small><strong>1 Tık</strong></div>
                </div>
                <div class="gm-wv-bars">
                  <b style=${{ height: "42%" }}></b>
                  <b style=${{ height: "68%" }}></b>
                  <b style=${{ height: "54%" }}></b>
                  <b style=${{ height: "88%" }}></b>
                  <b style=${{ height: "74%" }}></b>
                  <b style=${{ height: "96%" }}></b>
                </div>
              </div>
              <div class="gm-wv-phone">
                <div class="gm-wv-notch"></div>
                <div class="gm-wv-ph-hero"><small>Mobil UI/UX</small><strong>Hazır Akış</strong></div>
                <div class="gm-wv-ph-row"></div>
                <div class="gm-wv-ph-row s"></div>
              </div>
            </div>

            <div class="gm-wv-pills">
              <span><${Icon} n="sparkles" s=${12}/> Nano Banana 3 · 3B</span>
              <span><${Icon} n="mail" s=${12}/> Posta & Gmail</span>
              <span><${Icon} n="radar" s=${12}/> Günlük Brifing</span>
              <span><${Icon} n="scan" s=${12}/> Tam Ekran Tuval</span>
            </div>
          </section>

          <section class="gm-welcome-auth" aria-label="Oturum Aç veya Hesap Oluştur">
            ${closable && html`
              <button type="button" class="gm-wa-close" aria-label="Misafir olarak stüdyoya geç" title="Kapat ve misafir olarak devam et" onClick=${onGuest}>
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
              <div class="gm-wa-tabs" role="tablist" aria-label="Giriş veya kayıt">
                <button type="button" role="tab" aria-selected=${mode === "giris"} onClick=${() => { setMode("giris"); setError(""); }}>Giriş yap</button>
                <button type="button" role="tab" aria-selected=${mode === "kayit"} onClick=${() => { setMode("kayit"); setError(""); }}>Ücretsiz kayıt</button>
              </div>

              <div class="gm-wa-head">
                <h2>${mode === "kayit" ? "Stüdyo hesabını oluştur" : "Tekrar hoş geldin"}</h2>
                <p>${reason || (mode === "kayit" ? "25 hoş geldin kredisi hediye · kredi kartı gerekmez." : "Google, ChatGPT planın veya e-posta adresinle devam et.")}</p>
              </div>

              <div class="gm-wa-providers">
                <a class="gm-wa-prov google" href=${health?.google ? oauthUrl("google") : "#"} onClick=${startGoogle}>
                  <${GoogleIcon}/>
                  <span>Google ile devam et</span>
                </a>
                <button type="button" class="gm-wa-prov chatgpt" disabled=${busy} onClick=${handleChatgpt}>
                  <${ChatGPTIcon}/>
                  <span>${wantChatgpt ? "ChatGPT bağlantısı hazır · oturum aç" : "ChatGPT ile devam et"}</span>
                </button>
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
                ${error && html`<p class="gm-wa-err" role="alert">${error}</p>`}
                <button type="submit" class="gm-wa-submit" disabled=${busy}>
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
        </div>
      </div>
    `;
  }

  return { WelcomeGate };
};
