// Gitmapp v9.21.0 — $199 Gitmapp Pro, Hesap/Fatura Profili, Lisans Aktivasyonu ve Store Yayın Paneli
(function (global) {
  "use strict";

  function fmtMoney(minor, currency = "try") {
    const cur = String(currency || "try").toLowerCase();
    const val = (+minor || 0) / 100;
    if (cur === "usd") {
      return "$" + val.toLocaleString("en-US", { minimumFractionDigits: val % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
    }
    return val.toLocaleString("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function createStorePro({ React, html, Icon, api, toast, copyText, go, openAuth }) {
    const { useState, useEffect, useRef } = React;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const notify = (msg) => { if (toast && msg) toast(msg); };

    function AccountBillingSection({ auth, go: nav, openPro }) {
      const navigate = nav || go;
      const [proData, setProData] = useState(null);
      const [profile, setProfile] = useState(null);
      const [licKey, setLicKey] = useState("");
      const [busy, setBusy] = useState("");

      const load = async () => {
        if (!auth?.user) return;
        try {
          const [p, bp] = await Promise.all([
            api("GET", "/api/pro"),
            api("GET", "/api/me/billing-profile")
          ]);
          setProData(p);
          setProfile(bp.profile || {});
        } catch {}
      };

      useEffect(() => {
        load();
        const h = () => load();
        global.addEventListener?.("gm:credits", h);
        global.addEventListener?.("gm:pro-updated", h);
        return () => {
          global.removeEventListener?.("gm:credits", h);
          global.removeEventListener?.("gm:pro-updated", h);
        };
      }, [auth?.user?.id]);

      if (!auth?.user) return null;
      const activeLic = proData?.license?.status === "active" ? proData.license : null;

      async function saveProfile(e) {
        e.preventDefault();
        if (!profile || busy) return;
        setBusy("profile");
        try {
          const j = await api("PUT", "/api/me/billing-profile", profile);
          setProfile(j.profile);
          notify("Fatura ve hesap bilgileri kaydedildi ✓");
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      async function activateKey(e) {
        e.preventDefault();
        const k = licKey.trim().toUpperCase();
        if (!k || busy) return;
        setBusy("key");
        try {
          const j = await api("POST", "/api/billing/pro-activate", { licenseKey: k });
          setLicKey("");
          await load();
          auth.refresh?.();
          global.dispatchEvent?.(new CustomEvent("gm:pro-updated"));
          notify(j.alreadyActive ? "Bu Gitmapp Pro lisansı zaten hesabında aktif." : "Gitmapp Pro lisansı etkinleştirildi ✓");
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      return html`<section class="gm-billing-box" aria-label="Gitmapp Pro lisansı ve fatura profili">
        <div class="gm-pro-card">
          <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
            <div>
              <span class="gm-pro-pill"><${Icon} n="gem" s=${13}/> ${activeLic ? "Gitmapp Pro · Aktif Lisans" : "Gitmapp Pro · $199 Ömür Boyu"}</span>
              <h3 style=${{ marginTop: "6px" }}>${activeLic ? "Pro stüdyo ve Store yayın paketi aktif" : "Tek seferlik $199 ile tam stüdyo + 2.000 kredi"}</h3>
              <p>${activeLic ? "Tüm Gitmapp Sahne modları, BYOK anahtar desteği ve Store paketleyici hesabında açık." : "Abonelik yok; Stripe USD veya Havale/EFT ile ömür boyu ticari lisans al."}</p>
            </div>
            <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              ${!activeLic && html`<button type="button" class="btn s" onClick=${() => openPro ? openPro() : navigate("pro")}>
                <${Icon} n="gem" s=${14}/> $199 Pro Al
              </button>`}
              <button type="button" class="btn g s" onClick=${() => navigate("pro")}>
                <${Icon} n="globe" s=${14}/> Pro & Store Detayı
              </button>
            </div>
          </div>

          ${activeLic ? html`<div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
            <span class="gm-license-key">${activeLic.licenseKey}</span>
            <button type="button" class="btn g s" onClick=${() => copyText ? copyText(activeLic.licenseKey, notify, "Lisans anahtarı kopyalandı") : navigator.clipboard?.writeText(activeLic.licenseKey)}>
              <${Icon} n="copy" s=${13}/> Anahtarı Kopyala
            </button>
          </div>` : html`<form onSubmit=${activateKey} style=${{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginTop: "6px" }}>
            <input class="in" style=${{ maxWidth: "280px" }} aria-label="Gitmapp Pro lisans anahtarı" placeholder="GM-PRO-XXXX-XXXX-XXXX" value=${licKey} onInput=${(e) => setLicKey(e.target.value)}/>
            <button type="submit" class="btn g s" disabled=${busy === "key" || !licKey.trim()}>
              ${busy === "key" ? "Kontrol ediliyor…" : "Lisans Anahtarı Etkinleştir"}
            </button>
          </form>`}
        </div>

        ${profile && html`<form class="box" style=${{ margin: 0 }} onSubmit=${saveProfile}>
          <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px", flexWrap: "wrap" }}>
            <div>
              <b>Fatura ve Hesap Sahibi Bilgileri</b>
              <p class="sub" style=${{ margin: "2px 0 0", fontSize: "12px" }}>$199 Pro veya kredi ödemelerinde kesilecek fatura için kullanılır.</p>
            </div>
            <button type="submit" class="btn s" disabled=${busy === "profile"}>${busy === "profile" ? "Kaydediliyor…" : "Fatura Bilgilerini Kaydet"}</button>
          </div>
          <div class="gm-form-grid">
            <div class="gm-field">
              <label for="bp-fullName">Ad Soyad / Yetkili</label>
              <input id="bp-fullName" value=${profile.fullName || ""} onInput=${(e) => setProfile({ ...profile, fullName: e.target.value })} placeholder="Ad Soyad"/>
            </div>
            <div class="gm-field">
              <label for="bp-companyName">Şirket Ünvanı (Kurumsal ise)</label>
              <input id="bp-companyName" value=${profile.companyName || ""} onInput=${(e) => setProfile({ ...profile, companyName: e.target.value })} placeholder="Şirket / Ajans Adı"/>
            </div>
            <div class="gm-field">
              <label for="bp-taxOffice">Vergi Dairesi</label>
              <input id="bp-taxOffice" value=${profile.taxOffice || ""} onInput=${(e) => setProfile({ ...profile, taxOffice: e.target.value })} placeholder="Örn. Kadıköy"/>
            </div>
            <div class="gm-field">
              <label for="bp-taxId">VKN / TCKN</label>
              <input id="bp-taxId" value=${profile.taxId || ""} onInput=${(e) => setProfile({ ...profile, taxId: e.target.value })} placeholder="Vergi veya T.C. Kimlik No"/>
            </div>
            <div class="gm-field">
              <label for="bp-email">Fatura E-postası</label>
              <input id="bp-email" type="email" value=${profile.email || ""} onInput=${(e) => setProfile({ ...profile, email: e.target.value })} placeholder="fatura@sirket.com"/>
            </div>
            <div class="gm-field">
              <label for="bp-phone">Telefon</label>
              <input id="bp-phone" value=${profile.phone || ""} onInput=${(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+90 5xx xxx xx xx"/>
            </div>
            <div class="gm-field">
              <label for="bp-country">Ülke Kodu</label>
              <input id="bp-country" maxlength="6" value=${profile.country || "TR"} onInput=${(e) => setProfile({ ...profile, country: e.target.value.toUpperCase() })} placeholder="TR"/>
            </div>
            <div class="gm-field">
              <label for="bp-city">Şehir</label>
              <input id="bp-city" value=${profile.city || ""} onInput=${(e) => setProfile({ ...profile, city: e.target.value })} placeholder="İstanbul"/>
            </div>
          </div>
          <div class="gm-field" style=${{ marginTop: "8px" }}>
            <label for="bp-address">Açık Fatura Adresi</label>
            <input id="bp-address" value=${profile.address || ""} onInput=${(e) => setProfile({ ...profile, address: e.target.value })} placeholder="Cadde, mahalle, bina no, ilçe / il"/>
          </div>
          <div style=${{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "10px", fontSize: "12px" }}>
            <a href="/kurumsal/gizlilik.html" target="_blank" rel="noopener noreferrer">Gizlilik Politikası ↗</a>
            <a href="/kurumsal/kullanim-kosullari.html" target="_blank" rel="noopener noreferrer">Kullanım Koşulları &amp; İade ↗</a>
            <a href="/kurumsal/hesap-silme.html" target="_blank" rel="noopener noreferrer">Hesap ve Veri Silme ↗</a>
            <a href="/kurumsal/destek.html" target="_blank" rel="noopener noreferrer">Destek Merkezi ↗</a>
          </div>
        </form>`}
      </section>`;
    }

    function ProCheckoutModal({ auth, focus, close, onPurchased }) {
      const dlgRef = useRef(null);
      const [data, setData] = useState(null);
      const [profile, setProfile] = useState(null);
      const [termsAccepted, setTermsAccepted] = useState(false);
      const [method, setMethod] = useState("card");
      const [havaleCur, setHavaleCur] = useState("try");
      const [busy, setBusy] = useState(false);
      const [hv, setHv] = useState(null);
      const [ret, setRet] = useState(null);
      const [err, setErr] = useState("");

      useEffect(() => {
        const dlg = dlgRef.current;
        if (dlg && !dlg.open) {
          try { dlg.showModal(); } catch {}
        }
        return () => {
          if (dlg?.open) try { dlg.close(); } catch {}
        };
      }, []);

      useEffect(() => {
        api("GET", "/api/pro").then((j) => {
          setData(j);
          setProfile(j.billingProfile || { fullName: auth?.user?.name || "", email: auth?.user?.email || "", country: "TR" });
          setMethod(j.methods?.card ? "card" : j.methods?.havale ? "havale" : "card");
          if (j.methods?.havale?.usdIban && !j.methods?.havale?.iban) setHavaleCur("usd");
        }).catch((e) => setErr(e.message));
      }, [auth?.user?.id]);

      useEffect(() => {
        if (!focus?.id) return;
        let alive = true;
        setRet({ state: "checking", cancel: focus.cancel });
        (async () => {
          for (let i = 0; i < 6 && alive; i++) {
            try {
              const j = await api("POST", "/api/billing/payments/" + focus.id + "/verify");
              if (j.payment.status !== "pending" || focus.cancel || i === 5) {
                setRet({ state: j.payment.status, cancel: focus.cancel, payment: j.payment, license: j.license || null });
                if (j.payment.status === "paid") {
                  global.dispatchEvent?.(new CustomEvent("gm:pro-updated"));
                  onPurchased?.(j);
                }
                return;
              }
            } catch (e) {
              setRet({ state: "error", msg: e.message });
              return;
            }
            await wait(2000);
          }
        })();
        return () => { alive = false; };
      }, [focus?.id]);

      async function submitCheckout() {
        if (!data?.product || busy) return;
        setBusy(true);
        try {
          const prod = data.product;
          const currency = method === "card" ? "usd" : havaleCur;
          const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
          const j = await api("POST", "/api/billing/pro-checkout", {
            method,
            currency,
            termsAccepted: true,
            termsVersion: "2026-12-18",
            billingProfile: profile,
            returnUrl: location.origin + location.pathname,
            returnHash: "#pro",
            quote: { amount, currency }
          });
          if (j.url) {
            location.href = j.url;
            return;
          }
          setHv(j);
        } catch (e) {
          notify(e.message);
        } finally {
          setBusy(false);
        }
      }

      async function hvAct(kind) {
        if (!hv || busy) return;
        setBusy(true);
        try {
          const j = await api("POST", "/api/billing/payments/" + hv.payment.id + "/" + kind);
          setHv((prev) => ({ ...prev, payment: j.payment }));
          if (kind === "cancel") notify("Talep iptal edildi");
        } catch (e) {
          notify(e.message);
        } finally {
          setBusy(false);
        }
      }

      const prod = data?.product;
      const methods = data?.methods || {};
      const selectedAmount = prod
        ? (method === "card" || havaleCur === "usd" ? fmtMoney(prod.priceUsdCents, "usd") : fmtMoney(prod.priceTryKurus, "try"))
        : "$199";

      return html`<dialog ref=${dlgRef} class="authx" style=${{ width: "min(700px, calc(100vw - 24px))", padding: "20px", borderRadius: "18px" }} aria-label="Gitmapp Pro Satın Alma" onCancel=${(e) => { e.preventDefault(); close(); }}>
        <div class="bc" style=${{ padding: 0 }}>
          <div class="bc-h">
            <div>
              <b>${prod?.title || "Gitmapp Pro"} · ${prod ? fmtMoney(prod.priceUsdCents, "usd") : "$199"}</b>
              <small>${prod?.subtitle || "Ömür boyu stüdyo lisansı ve 2.000 başlangıç kredisi"}</small>
            </div>
            <button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x" s=${16}/></button>
          </div>

          ${ret ? html`<div class="bc-ret">
            ${ret.state === "checking" ? html`<span class="ccspin"></span><b>Stripe ödemesi doğrulanıyor…</b><p>Lisans anahtarın ve 2.000 kredin hazırlanıyor.</p>`
            : ret.state === "paid" ? html`<div class="bc-ok"><${Icon} n="checkCircle" s=${40}/></div>
              <b>Gitmapp Pro Aktif!</b>
              <p>${ret.payment.credits} kredi hesabına eklendi ve ömür boyu Pro lisansın oluşturuldu.</p>
              ${ret.license?.licenseKey && html`<div style=${{ display: "flex", gap: "8px", alignItems: "center", justifyContent: "center", flexWrap: "wrap", marginBottom: "10px" }}>
                <span class="gm-license-key">${ret.license.licenseKey}</span>
                <button type="button" class="btn g s" onClick=${() => copyText?.(ret.license.licenseKey, notify, "Lisans anahtarı kopyalandı")}><${Icon} n="copy" s=${13}/> Kopyala</button>
              </div>`}
              <button type="button" class="btn s" onClick=${close}>Stüdyoya Dön</button>`
            : html`<b>${ret.cancel ? "Ödeme sayfasından çıkıldı" : "Ödeme henüz tamamlanmadı"}</b>
              <p>${ret.msg || "İşlemi Hesabım bölümünden kontrol edebilir veya tekrar deneyebilirsin."}</p>
              <button type="button" class="btn s" onClick=${() => setRet(null)}>Tekrar Dene</button>`}
          </div>`
          : err ? html`<p class="bc-err">${err}</p>`
          : !data ? html`<div class="bc-ret"><span class="ccspin"></span></div>`
          : hv ? html`<div class="bc-hv">
            <p class="bc-lead">Aşağıdaki hesaba <b>${fmtMoney(hv.payment.amount, hv.payment.currency)}</b> gönder ve açıklamaya <b>${hv.payment.id}</b> yaz.</p>
            <div class="bc-hbox">
              <div class="bc-hr"><span>IBAN</span><b>${hv.havale.iban || "—"}</b><button type="button" class="ib sm" aria-label="IBAN kopyala" title="Kopyala" onClick=${() => copyText?.(hv.havale.iban, notify)}><${Icon} n="copy" s=${14}/></button></div>
              ${hv.havale.swiftCode && html`<div class="bc-hr"><span>SWIFT</span><b>${hv.havale.swiftCode}</b></div>`}
              <div class="bc-hr"><span>Alıcı</span><b>${hv.havale.name || "—"}</b></div>
              <div class="bc-hr"><span>Tutar</span><b>${fmtMoney(hv.payment.amount, hv.payment.currency)}</b></div>
              <div class="bc-hr"><span>Açıklama Kodu</span><b>${hv.payment.id}</b><button type="button" class="ib sm" aria-label="Açıklama kodu kopyala" title="Kopyala" onClick=${() => copyText?.(hv.payment.id, notify)}><${Icon} n="copy" s=${14}/></button></div>
            </div>
            ${hv.payment.notified && html`<div class="bc-note ok"><${Icon} n="check" s=${15}/> Bildirimin alındı. Onay sonrası GM-PRO lisansın ve 2.000 kredin otomatik aktifleşir.</div>`}
            <div class="bc-acts">
              <button type="button" class="btn g s" disabled=${busy} onClick=${() => hvAct("cancel")}>İptal Et</button>
              <span style=${{ flex: 1 }}></span>
              ${hv.payment.notified ? html`<button type="button" class="btn s" onClick=${close}>Tamam</button>`
              : html`<button type="button" class="btn s" disabled=${busy} onClick=${() => hvAct("notify")}><${Icon} n="check" s=${14}/> Ödemeyi Yaptım</button>`}
            </div>
          </div>`
          : html`<div style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div class="bc-m" role="radiogroup" aria-label="Pro ödeme yöntemi">
              <button type="button" role="radio" aria-checked=${method === "card"} class=${method === "card" ? "on" : ""} disabled=${!methods.card} onClick=${() => setMethod("card")}>
                <${Icon} n="card" s=${17}/>
                <span><b>Kart ile Öde (Stripe USD)</b><small>${methods.card ? fmtMoney(prod.priceUsdCents, "usd") + " · Anında GM-PRO lisansı" : "Yönetici › Ödemeler'den Stripe açılmamış"}</small></span>
              </button>
              <button type="button" role="radio" aria-checked=${method === "havale"} class=${method === "havale" ? "on" : ""} disabled=${!methods.havale} onClick=${() => setMethod("havale")}>
                <${Icon} n="wallet" s=${17}/>
                <span><b>Havale / EFT / SWIFT</b><small>${methods.havale ? fmtMoney(prod.priceTryKurus, "try") + " TRY veya USD IBAN" : "Banka bilgisi henüz eklenmemiş"}</small></span>
              </button>
            </div>

            ${method === "havale" && methods.havale?.usdIban && methods.havale?.iban && html`<div class="seg" role="group" aria-label="Havale para birimi">
              <button type="button" class=${havaleCur === "try" ? "on" : ""} onClick=${() => setHavaleCur("try")}>TRY (${fmtMoney(prod.priceTryKurus, "try")})</button>
              <button type="button" class=${havaleCur === "usd" ? "on" : ""} onClick=${() => setHavaleCur("usd")}>USD (${fmtMoney(prod.priceUsdCents, "usd")})</button>
            </div>`}

            ${profile && html`<div class="gm-form-grid">
              <div class="gm-field">
                <label for="pc-name">Fatura Ad Soyad / Firma</label>
                <input id="pc-name" value=${profile.fullName || profile.companyName || ""} onInput=${(e) => setProfile({ ...profile, fullName: e.target.value, companyName: "" })} placeholder="Ad Soyad veya Şirket"/>
              </div>
              <div class="gm-field">
                <label for="pc-email">Lisans &amp; Fatura E-postası</label>
                <input id="pc-email" type="email" value=${profile.email || ""} onInput=${(e) => setProfile({ ...profile, email: e.target.value })} placeholder="ornek@domain.com"/>
              </div>
              <div class="gm-field">
                <label for="pc-tax">Vergi No / TCKN (İsteğe bağlı)</label>
                <input id="pc-tax" value=${profile.taxId || ""} onInput=${(e) => setProfile({ ...profile, taxId: e.target.value })} placeholder="Kurumsal fatura için"/>
              </div>
              <div class="gm-field">
                <label for="pc-city">Şehir / Ülke</label>
                <input id="pc-city" value=${profile.city || ""} onInput=${(e) => setProfile({ ...profile, city: e.target.value })} placeholder="İstanbul / TR"/>
              </div>
            </div>`}

            <label for="pc-terms" class="gm-pro-consent" style=${{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "12.5px", lineHeight: 1.45, color: "var(--spectrum-muted)", cursor: "pointer" }}>
              <input id="pc-terms" type="checkbox" aria-label="Kullanım Koşulları ve İade Politikası onayı" checked=${termsAccepted} onChange=${(e) => setTermsAccepted(e.target.checked)} style=${{ marginTop: "2px" }}/>
              <span><a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşulları</a> ve <a href="yasal/#iade" target="_blank" rel="noopener">İade Politikası</a>’nı okudum, onaylıyorum.</span>
            </label>

            ${(!methods.card && !methods.havale) ? html`<div class="bc-note">Ödeme yöntemleri henüz aktif edilmemiş. Yönetim › Kredi ve ödemeler sayfasından Stripe veya IBAN ayarlanabilir.</div>` : null}

            <div class="bc-acts">
              <span class="bc-safe"><${Icon} n="lock" s=${13}/> Tek seferlik ödeme · ${prod.credits.toLocaleString("tr-TR")} kredi dahil</span>
              <span style=${{ flex: 1 }}></span>
              <button type="button" class="btn s bc-pay" disabled=${busy || !termsAccepted || (!methods.card && !methods.havale) || (method === "card" && !methods.card) || (method === "havale" && !methods.havale)} onClick=${submitCheckout}>
                ${busy ? "Hazırlanıyor…" : selectedAmount + " ile Satın Al"}
              </button>
            </div>
          </div>`}
        </div>
      </dialog>`;
    }

    function GitmappProPage({ auth, go: nav, openAuth: authTrigger, onBuyPro }) {
      const navigate = nav || go;
      const [pro, setPro] = useState(null);
      const [storePub, setStorePub] = useState(null);
      useEffect(() => {
        api("GET", "/api/pro").then(setPro).catch(() => {});
        api("GET", "/api/store-launch/public").then(setStorePub).catch(() => {});
      }, [auth?.user?.id]);

      const product = pro?.product || { title: "Gitmapp Pro", subtitle: "Ömür boyu stüdyo lisansı + Store paketi + 2.000 kredi", priceUsdCents: 19900, priceTryKurus: 706450, credits: 2000 };
      const econ = storePub?.economics;
      const activeLic = pro?.license?.status === "active" ? pro.license : auth?.user?.pro?.active ? auth.user.pro : null;
      const sahnes = global.GitmappSahne?.SAHNE_MODES || [];

      const buyClick = () => {
        if (!auth?.user) {
          (authTrigger || openAuth)?.("Gitmapp Pro ($199) satın almak için giriş yap veya ücretsiz hesap aç.");
          return;
        }
        if (onBuyPro) onBuyPro();
        else global.dispatchEvent?.(new Event("gm:buy-pro"));
      };

      return html`<section class="gm-pro-page" aria-label="Gitmapp Pro ve Store Sürümü">
        <div class="gm-pro-hero">
          <div class="gm-pro-hero-copy">
            <span class="gm-pro-pill"><${Icon} n="gem" s=${13}/> ${activeLic ? "Pro Lisansın Aktif ✓" : "App Store · Google Play · Web"}</span>
            <h1 style=${{ margin: 0, fontSize: "clamp(26px, 3.6vw, 38px)" }}>${product.title} — $199 Ömür Boyu Stüdyo</h1>
            <p class="sub" style=${{ margin: 0, maxWidth: "60ch" }}>${product.subtitle}. Aylık kiralama yok: Geliştirici, Hazır Asistan Oluşturucu ve Eğlenceli Gitmapp sahneleriyle sınırsız üretim yap ve Store'a çık.</p>
            <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
              ${activeLic ? html`<span class="gm-license-key">${activeLic.licenseKey}</span>` : html`<button type="button" class="btn s" onClick=${buyClick}><${Icon} n="gem" s=${14}/> $199 ile Şimdi Başla</button>`}
              <button type="button" class="btn g s" onClick=${() => navigate("ana")}><${Icon} n="sparkles" s=${14}/> Gitmapp Sahne'yi Dene</button>
              <button type="button" class="btn g s" onClick=${() => navigate("paketler")}><${Icon} n="card" s=${14}/> Tüm Paketler</button>
            </div>
          </div>

          <div class="gm-pro-price-card">
            <small style=${{ color: "var(--spectrum-muted)", fontWeight: 600 }}>TEK SEFERLİK LİSANS</small>
            <div class="gm-pro-price">${fmtMoney(product.priceUsdCents, "usd")} <small>USD</small></div>
            <small style=${{ color: "var(--spectrum-muted)" }}>Havale karşılığı ≈ ${fmtMoney(product.priceTryKurus, "try")} · ${product.credits.toLocaleString("tr-TR")} kredi dahil</small>
            <button type="button" class="btn s" onClick=${buyClick}>${activeLic ? "Ek Lisans veya Yükselt" : "$199 Pro Satın Al"}</button>
          </div>
        </div>

        <div class="gm-pro-grid">
          ${(pro?.features || [
            { title: "3 Gitmapp Sahne Modu", desc: "Geliştirici, Asistan Oluşturucu ve Eğlenceli Gitmapp arasında anında geçiş." },
            { title: "Antigravity 3'lü Denetmen", desc: "Plan → Kod → 3'lü Denetmen → Yayın akışıyla hatasız çıktı." },
            { title: "Kendi API'n (BYOK)", desc: "OpenAI / Gemini / Anthropic anahtarınla ek kredi harcamadan çalış." },
            { title: "Store & Capacitor Paketleyici", desc: "Web, Google Play AAB ve iOS App Store metadata + ZIP çıktısı." }
          ]).map((f) => html`<div key=${f.title} class="gm-pro-card">
            <h4><${Icon} n="checkCircle" s=${14}/> ${f.title}</h4>
            <p>${f.desc}</p>
          </div>`)}
        </div>

        ${sahnes.length > 0 && html`<div class="box" style=${{ margin: 0 }}>
          <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
            <b>Gitmapp Sahne ile 3 Farklı Deneyim</b>
            <small style=${{ color: "var(--spectrum-muted)" }}>Dokunarak anında aktif et</small>
          </div>
          <div class="gm-pro-grid">
            ${sahnes.map((m) => html`<div key=${m.id} class="gm-pro-card">
              <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <b><${Icon} n=${m.icon} s=${15}/> ${m.name}</b>
                <button type="button" class="btn g s" onClick=${() => { global.GitmappSahne?.setSahne(m.id, { sync: true, adoptAccent: true }); navigate("ana"); }}>Seç</button>
              </div>
              <p>${m.homeSubtitle}</p>
            </div>`)}
          </div>
        </div>`}

        ${auth?.user?.admin && econ && html`<div class="box" style=${{ margin: 0 }}>
          <b>Satış Kanalları ve $199 Birim Ekonomisi</b>
          <p class="sub" style=${{ margin: "4px 0 10px" }}>Web direkt (Stripe USD) ve resmi mobil mağaza komisyon karşılaştırması</p>
          <div class="gm-pro-grid">
            <div class="gm-pro-card">
              <b>${econ.webStripe.label}</b>
              <div style=${{ fontSize: "22px", fontWeight: 800 }}>${fmtMoney(econ.webStripe.netCents, "usd")} <small style=${{ fontSize: "12px", fontWeight: 500 }}>net (%${econ.webStripe.netPercent})</small></div>
              <p>Stripe tahmini işlem ücreti ${fmtMoney(econ.webStripe.feeCents, "usd")} · Önerilen birincil kanal</p>
            </div>
            <div class="gm-pro-card">
              <b>${econ.smallBusinessStore15.label}</b>
              <div style=${{ fontSize: "22px", fontWeight: 800 }}>${fmtMoney(econ.smallBusinessStore15.netCents, "usd")} <small style=${{ fontSize: "12px", fontWeight: 500 }}>net (%85)</small></div>
              <p>Apple / Play Small Business Program ile %15 mağaza kesintisi</p>
            </div>
            <div class="gm-pro-card">
              <b>${econ.standardStore30.label}</b>
              <div style=${{ fontSize: "22px", fontWeight: 800 }}>${fmtMoney(econ.standardStore30.netCents, "usd")} <small style=${{ fontSize: "12px", fontWeight: 500 }}>net (%70)</small></div>
              <p>Standart %30 dijital ürün mağaza payı</p>
            </div>
          </div>
        </div>`}

        ${auth?.user ? html`<${AccountBillingSection} auth=${auth} go=${navigate} openPro=${buyClick}/>` : null}
      </section>`;
    }

    function AdminStoreLaunchPanel({ billingData, onRefreshBilling }) {
      const [sl, setSl] = useState(null);
      const [busy, setBusy] = useState("");
      const [grantEmail, setGrantEmail] = useState("");
      const [grantCredits, setGrantCredits] = useState(2000);
      const [grantUnassigned, setGrantUnassigned] = useState(false);

      const loadStore = async () => {
        try {
          const j = await api("GET", "/api/admin/store-launch");
          setSl(j);
        } catch (e) {
          notify(e.message);
        }
      };

      useEffect(() => { loadStore(); }, []);

      const S = billingData?.settings || {};
      const licenses = billingData?.licenses || [];

      async function saveProSettings(e) {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("pro");
        try {
          await api("POST", "/api/admin/billing/settings", {
            proEnabled: !!fd.proEnabled,
            proTitle: fd.proTitle,
            proSubtitle: fd.proSubtitle,
            proPriceUsdCents: Math.round((+fd.proPriceUsd || 199) * 100),
            proCredits: Math.max(0, Math.floor(+fd.proCredits || 0)),
            usdTryRate: +fd.usdTryRate || 35.5,
            usdIban: fd.usdIban,
            swiftCode: fd.swiftCode,
            companyLegalName: fd.companyLegalName,
            companyTaxId: fd.companyTaxId,
            supportEmail: fd.supportEmail,
            companyAddress: fd.companyAddress
          });
          notify("$199 Pro ve şirket ayarları kaydedildi ✓");
          onRefreshBilling?.();
          loadStore();
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      async function saveStoreConfig(e) {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("store");
        try {
          const j = await api("POST", "/api/admin/store-launch", {
            ...fd,
            versionCode: Math.max(1, Math.floor(+fd.versionCode || 9210)),
            googlePlayAccountReady: !!fd.googlePlayAccountReady,
            appleDevAccountReady: !!fd.appleDevAccountReady,
            screenshotsReady: !!fd.screenshotsReady
          });
          setSl(j);
          notify("Store metadata ve kontrol listesi güncellendi ✓");
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      async function grantLicense(e) {
        e.preventDefault();
        setBusy("grant");
        try {
          const j = await api("POST", "/api/admin/billing/licenses/grant", {
            email: grantUnassigned ? "" : grantEmail,
            unassigned: grantUnassigned,
            credits: +grantCredits || 0
          });
          setGrantEmail("");
          notify("Lisans üretildi: " + j.license.licenseKey);
          onRefreshBilling?.();
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      async function revokeLicense(id) {
        if (!confirm("Bu Gitmapp Pro lisansı iptal edilsin mi?")) return;
        setBusy("rev:" + id);
        try {
          await api("POST", "/api/admin/billing/licenses/" + id + "/revoke", { note: "Yönetici iptali" });
          notify("Lisans iptal edildi");
          onRefreshBilling?.();
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      async function downloadReleaseZip() {
        setBusy("zip");
        try {
          const j = await api("POST", "/api/admin/store-launch/package", { format: "json" });
          const bin = atob(String(j.base64 || ""));
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: "application/zip" });
          const url = URL.createObjectURL(blob);
          const a = global.document.createElement("a");
          a.href = url;
          a.download = j.filename || "gitmapp-store-release.zip";
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          notify((j.filename || "gitmapp-store-release.zip") + " indirildi ✓");
        } catch (err) {
          notify(err.message);
        } finally {
          setBusy("");
        }
      }

      const cfg = sl?.config || {};
      const ready = sl?.readiness;
      const econ = sl?.economics;

      return html`<section class="gm-store-admin" aria-label="199 Dolar Gitmapp Pro ve Mağaza Yayını Yönetimi">
        <div class="adm-stats">
          <div class="box"><span>Aktif Pro Lisans</span><strong>${billingData?.stats?.proActive ?? 0}</strong><small>GM-PRO ömür boyu</small></div>
          <div class="box"><span>Pro USD Geliri</span><strong>${fmtMoney(billingData?.stats?.proRevenueUsdCents || 0, "usd")}</strong><small>Stripe USD + USD havale</small></div>
          <div class="box"><span>Store Hazırlık</span><strong>${ready ? ready.percent + "%" : "—"}</strong><small>${ready ? ready.readyCount + " / " + ready.totalCount + " madde hazır" : "Yükleniyor"}</small></div>
          <div class="box"><span>Web Stripe Net ($199)</span><strong>${econ ? fmtMoney(econ.webStripe.netCents, "usd") : "$192.93"}</strong><small>Store %15: ${econ ? fmtMoney(econ.smallBusinessStore15.netCents, "usd") : "$169.15"}</small></div>
        </div>

        <form class="box" style=${{ margin: 0 }} onSubmit=${saveProSettings}>
          <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
            <h3>$199 Gitmapp Pro &amp; Kurumsal Ödeme Ayarları</h3>
            <button type="submit" class="btn s" disabled=${busy === "pro"}>${busy === "pro" ? "Kaydediliyor…" : "Pro Ayarlarını Kaydet"}</button>
          </div>
          <div class="gm-form-grid">
            <div class="gm-field">
              <label for="adm-proTitle">Ürün Adı</label>
              <input id="adm-proTitle" name="proTitle" defaultValue=${S.proTitle || "Gitmapp Pro"}/>
            </div>
            <div class="gm-field">
              <label for="adm-proPriceUsd">Satış Fiyatı (USD)</label>
              <input id="adm-proPriceUsd" name="proPriceUsd" type="number" step="0.01" min="1" defaultValue=${((S.proPriceUsdCents || 19900) / 100).toFixed(2)}/>
            </div>
            <div class="gm-field">
              <label for="adm-proCredits">Pro Dahil Kredi</label>
              <input id="adm-proCredits" name="proCredits" type="number" min="0" defaultValue=${S.proCredits ?? 2000}/>
            </div>
            <div class="gm-field">
              <label for="adm-usdTryRate">Havale USD/TRY Kuru</label>
              <input id="adm-usdTryRate" name="usdTryRate" type="number" step="0.01" min="1" defaultValue=${S.usdTryRate ?? 35.5}/>
            </div>
            <div class="gm-field">
              <label for="adm-usdIban">USD IBAN (İsteğe bağlı)</label>
              <input id="adm-usdIban" name="usdIban" defaultValue=${S.usdIban || ""} placeholder="TR00 ..."/>
            </div>
            <div class="gm-field">
              <label for="adm-swift">SWIFT / BIC</label>
              <input id="adm-swift" name="swiftCode" defaultValue=${S.swiftCode || ""} placeholder="TGBATRIS"/>
            </div>
            <div class="gm-field">
              <label for="adm-legalName">Resmi Şirket Ünvanı</label>
              <input id="adm-legalName" name="companyLegalName" defaultValue=${S.companyLegalName || ""}/>
            </div>
            <div class="gm-field">
              <label for="adm-taxId">Vergi No / Dairesi</label>
              <input id="adm-taxId" name="companyTaxId" defaultValue=${S.companyTaxId || ""}/>
            </div>
            <div class="gm-field">
              <label for="adm-supEmail">Destek E-postası</label>
              <input id="adm-supEmail" name="supportEmail" type="email" defaultValue=${S.supportEmail || "destek@gitmapp.com"}/>
            </div>
            <div class="gm-field">
              <label for="adm-addr">Şirket Adresi</label>
              <input id="adm-addr" name="companyAddress" defaultValue=${S.companyAddress || ""}/>
            </div>
          </div>
          <div class="gm-field" style=${{ marginTop: "8px" }}>
            <label for="adm-proSub">Kısa Açıklama</label>
            <input id="adm-proSub" name="proSubtitle" defaultValue=${S.proSubtitle || ""}/>
          </div>
          <label class="bc-ck" style=${{ marginTop: "10px" }}>
            <input type="checkbox" name="proEnabled" aria-label="$199 Gitmapp Pro satışı açık" defaultChecked=${S.proEnabled !== false}/> $199 Gitmapp Pro satışı açık
          </label>
        </form>

        <div class="box" style=${{ margin: 0 }}>
          <h3>Pro Lisans Anahtarları (${licenses.length})</h3>
          <form onSubmit=${grantLicense} style=${{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginBottom: "10px" }}>
            <input class="in" style=${{ maxWidth: "240px" }} aria-label="Lisans verilecek e-posta" placeholder="kullanici@ornek.com" disabled=${grantUnassigned} value=${grantEmail} onInput=${(e) => setGrantEmail(e.target.value)}/>
            <input class="in" style=${{ maxWidth: "110px" }} type="number" min="0" aria-label="Tanımlanacak kredi" value=${grantCredits} onInput=${(e) => setGrantCredits(e.target.value)}/>
            <label class="bc-ck"><input type="checkbox" checked=${grantUnassigned} onChange=${(e) => setGrantUnassigned(e.target.checked)}/> Boş anahtar üret</label>
            <button type="submit" class="btn s" disabled=${busy === "grant" || (!grantUnassigned && !grantEmail.trim())}>Lisans Oluştur</button>
          </form>
          ${licenses.length ? html`<div class="adm-table"><table><thead><tr><th>Anahtar</th><th>Kullanıcı</th><th>Durum</th><th>Tutar</th><th></th></tr></thead><tbody>
            ${licenses.slice(0, 20).map((l) => html`<tr key=${l.id}>
              <td><code>${l.licenseKey}</code></td>
              <td>${l.email || "Atanmamış anahtar"}</td>
              <td><span class=${"bc-st " + (l.status === "active" ? "ok" : "n")}>${l.status === "active" ? "Aktif" : "İptal"}</span></td>
              <td>${fmtMoney(l.priceCents, l.currency)}</td>
              <td>${l.status === "active" && html`<button type="button" class="btn g s" disabled=${busy === "rev:" + l.id} onClick=${() => revokeLicense(l.id)}>İptal Et</button>`}</td>
            </tr>`)}
          </tbody></table></div>` : html`<p class="bc-empty">Henüz Pro lisans kaydı yok.</p>`}
        </div>

        ${sl && html`<form class="box" style=${{ margin: 0 }} onSubmit=${saveStoreConfig}>
          <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "10px", flexWrap: "wrap" }}>
            <div>
              <h3>App Store &amp; Google Play Yayın Merkezi</h3>
              <p class="sub" style=${{ margin: "2px 0 0", fontSize: "12px" }}>Web: ${ready?.byChannel?.web ? "Hazır ✓" : "Eksik"} · Google Play: ${ready?.byChannel?.googlePlay ? "Hazır ✓" : "Eksik"} · App Store: ${ready?.byChannel?.appStore ? "Hazır ✓" : "Eksik"}</p>
            </div>
            <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" class="btn g s" disabled=${busy === "zip"} onClick=${downloadReleaseZip}>
                <${Icon} n="download" s=${14}/> ${busy === "zip" ? "Paketleniyor…" : "Store Yayın Paketi İndir (ZIP)"}
              </button>
              <button type="submit" class="btn s" disabled=${busy === "store"}>${busy === "store" ? "Kaydediliyor…" : "Store Ayarlarını Kaydet"}</button>
            </div>
          </div>

          <div class="gm-check-list" style=${{ marginBottom: "12px" }}>
            ${(ready?.checks || []).map((c) => html`<div key=${c.id} class=${"gm-check-item" + (c.ok ? " is-ok" : "")}>
              <${Icon} n=${c.ok ? "checkCircle" : "alert"} s=${15}/>
              <span>${c.label}</span>
            </div>`)}
          </div>

          <div class="gm-form-grid">
            <div class="gm-field">
              <label for="st-appName">Uygulama Adı</label>
              <input id="st-appName" name="appName" defaultValue=${cfg.appName || "Gitmapp"}/>
            </div>
            <div class="gm-field">
              <label for="st-bundleId">iOS Bundle ID</label>
              <input id="st-bundleId" name="bundleId" defaultValue=${cfg.bundleId || "com.gitmapp.app"}/>
            </div>
            <div class="gm-field">
              <label for="st-androidPkg">Android Package ID</label>
              <input id="st-androidPkg" name="androidPackage" defaultValue=${cfg.androidPackage || "com.gitmapp.app"}/>
            </div>
            <div class="gm-field">
              <label for="st-ver">Sürüm &amp; Build Kodu</label>
              <div style=${{ display: "flex", gap: "6px" }}>
                <input id="st-ver" name="versionName" aria-label="Sürüm adı" defaultValue=${cfg.versionName || "9.21.0"}/>
                <input name="versionCode" type="number" aria-label="Build kodu" defaultValue=${cfg.versionCode || 9210} style=${{ maxWidth: "90px" }}/>
              </div>
            </div>
            <div class="gm-field">
              <label for="st-iosIap">Apple IAP ID ($199)</label>
              <input id="st-iosIap" name="iosProductId" defaultValue=${cfg.iosProductId || "com.gitmapp.pro.lifetime"}/>
            </div>
            <div class="gm-field">
              <label for="st-playIap">Google Play SKU ($199)</label>
              <input id="st-playIap" name="playProductId" defaultValue=${cfg.playProductId || "gitmapp_pro_lifetime"}/>
            </div>
            <div class="gm-field">
              <label for="st-teamId">Apple Team ID</label>
              <input id="st-teamId" name="appleTeamId" defaultValue=${cfg.appleTeamId || ""} placeholder="Örn. A1B2C3D4E5"/>
            </div>
            <div class="gm-field">
              <label for="st-privacy">Gizlilik URL</label>
              <input id="st-privacy" name="privacyUrl" defaultValue=${cfg.privacyUrl || ""}/>
            </div>
            <div class="gm-field">
              <label for="st-del">Hesap Silme URL</label>
              <input id="st-del" name="accountDeletionUrl" defaultValue=${cfg.accountDeletionUrl || ""}/>
            </div>
          </div>

          <div style=${{ display: "flex", gap: "14px", flexWrap: "wrap", marginTop: "10px" }}>
            <label class="bc-ck"><input type="checkbox" name="screenshotsReady" defaultChecked=${!!cfg.screenshotsReady}/> Ekran görüntüleri hazır</label>
            <label class="bc-ck"><input type="checkbox" name="googlePlayAccountReady" defaultChecked=${!!cfg.googlePlayAccountReady}/> Google Play ($25) hesabı açık</label>
            <label class="bc-ck"><input type="checkbox" name="appleDevAccountReady" defaultChecked=${!!cfg.appleDevAccountReady}/> Apple Developer ($99) hesabı açık</label>
          </div>
        </form>`}
      </section>`;
    }

    return {
      fmtMoney,
      GitmappProPage,
      ProCheckoutModal,
      AccountBillingSection,
      AdminStoreLaunchPanel
    };
  }

  global.GitmappStorePro = createStorePro;
})(typeof window !== "undefined" ? window : globalThis);
