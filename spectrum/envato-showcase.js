/* Gitmapp v6.72.0 — Envato Market / Elements Style Mobile App UI/UX Showcase */
window.GitmappEnvatoShowcase = function ({ React, ReactDOM, html, Icon, LS, copyText, toast }) {
  const { useState, useEffect, useMemo } = React;

  function MobileAppShowcase({ onLaunchPrompt, onFillPrompt }) {
    const data = window.GM_PREMIUM_MOBILE_50 || { SECTORS: [], TEMPLATES: [] };
    const [sector, setSector] = useState("all");
    const [query, setQuery] = useState("");
    const [showAll, setShowAll] = useState(false);
    const [active, setActive] = useState(null);
    const [activeScreen, setActiveScreen] = useState(0);
    const [savedIds, setSavedIds] = useState(() => LS.get("gmSavedMobileApps", []) || []);

    useEffect(() => {
      if (!active) return;
      setActiveScreen(0);
      const docEl = typeof document !== "undefined" ? document.documentElement : null;
      if (docEl) docEl.dataset.evModal = "open";
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setActive(null);
        }
      };
      addEventListener("keydown", onKey);
      return () => {
        removeEventListener("keydown", onKey);
        if (docEl && docEl.dataset.evModal === "open") delete docEl.dataset.evModal;
      };
    }, [active]);

    const filtered = useMemo(() => {
      const q = query.trim().toLocaleLowerCase("tr");
      return (data.TEMPLATES || []).filter((t) => {
        if (sector !== "all" && t.sector !== sector) return false;
        if (!q) return true;
        return [t.title, t.subtitle, t.sectorLabel, ...(t.skills || []), ...(t.screens || [])]
          .join(" ")
          .toLocaleLowerCase("tr")
          .includes(q);
      });
    }, [data.TEMPLATES, sector, query]);

    const visible = showAll || query.trim() || sector !== "all" ? filtered : filtered.slice(0, 9);

    function toggleSave(id) {
      setSavedIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
        LS.set("gmSavedMobileApps", next);
        toast && toast(prev.includes(id) ? "Favorilerden çıkarıldı" : "Vitrin favorilerine kaydedildi");
        return next;
      });
    }

    function styleVars(t) {
      return {
        "--ev-bg": t.palette.bg,
        "--ev-surface": t.palette.surface,
        "--ev-primary": t.palette.primary,
        "--ev-accent": t.palette.accent,
        "--ev-ink": t.palette.ink
      };
    }

    return html`
      <section class="gm-envato-wrap" id="gm-mobile-showcase" aria-labelledby="gm-envato-title">
        <div class="gm-envato-head">
          <div>
            <span class="gm-envato-eyebrow"><${Icon} n="phone" s=${12}/> Mobil UI/UX Vitrini · 50 Hazır Uygulama</span>
            <h2 id="gm-envato-title">Cep Telefonu Uygulamaları &amp; Tasarım Kitleri</h2>
            <p>Envato Market kalitesinde hazırlanmış 50 mobil uygulama konseptini ekran ekran incele, tek tıkla Stüdyo’ya alıp yapay zekâyla geliştir.</p>
          </div>
          <div class="gm-envato-tools">
            <label class="gm-envato-search">
              <${Icon} n="search" s=${15}/>
              <input
                type="search"
                aria-label="Mobil uygulamalarda ara"
                placeholder="Uygulama veya sektör ara…"
                value=${query}
                onInput=${(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div class="gm-envato-cats" role="group" aria-label="Sektör filtresi">
          ${(data.SECTORS || []).map((s) => html`
            <button
              type="button"
              key=${s.id}
              class="gm-envato-cat"
              aria-pressed=${sector === s.id}
              onClick=${() => setSector(s.id)}
            >${s.label}</button>
          `)}
        </div>

        <div class="gm-envato-grid">
          ${visible.map((t) => html`
            <button
              type="button"
              key=${t.id}
              class="gm-ev-card"
              style=${styleVars(t)}
              aria-label=${t.title + " mobil uygulamasını incele"}
              onClick=${() => setActive(t)}
            >
              <div class="gm-ev-stage">
                <span class="gm-ev-badge">${t.sectorLabel}</span>
                <span class="gm-ev-scrcount">${t.screens.length} Ekran</span>
                <div class="gm-ev-phone" aria-hidden="true">
                  <div class="gm-ev-phone-notch"></div>
                  <div class="gm-ev-phone-top">
                    <span>${t.title.split(" ")[0]}</span>
                    <span class="gm-ev-phone-dot"></span>
                  </div>
                  <div class="gm-ev-phone-hero">
                    <small>${t.screens[0] || "Özet"}</small>
                    <strong>${t.metric}</strong>
                  </div>
                  <div class="gm-ev-phone-chips">
                    ${t.screens.slice(0, 3).map((sc) => html`<span key=${sc}>${sc}</span>`)}
                  </div>
                  <div class="gm-ev-phone-rows">
                    <div class="gm-ev-phone-row"><i></i><b></b><em></em></div>
                    <div class="gm-ev-phone-row"><i></i><b></b><em></em></div>
                  </div>
                </div>
              </div>
              <div class="gm-ev-meta">
                <div class="gm-ev-meta-top">
                  <div>
                    <h3>${t.title}</h3>
                    <p>${t.subtitle}</p>
                  </div>
                  <span class="gm-ev-swatches" aria-hidden="true">
                    <i style=${{ background: t.palette.bg }}></i>
                    <i style=${{ background: t.palette.primary }}></i>
                    <i style=${{ background: t.palette.accent }}></i>
                  </span>
                </div>
                <div class="gm-ev-foot">
                  <div class="gm-ev-tags">
                    ${t.skills.slice(0, 2).map((sk) => html`<span key=${sk}>${sk}</span>`)}
                  </div>
                  <span class="gm-ev-cta">İncele <${Icon} n="arrowRight" s=${14}/></span>
                </div>
              </div>
            </button>
          `)}
        </div>

        ${!filtered.length && html`
          <p style=${{ color: "var(--spectrum-muted)", textAlign: "center", padding: "28px 0" }}>
            “${query}” ile eşleşen mobil uygulama bulunamadı.
          </p>
        `}

        ${!query.trim() && sector === "all" && filtered.length > 9 && html`
          <div class="gm-envato-more">
            <button type="button" onClick=${() => setShowAll((v) => !v)}>
              ${showAll ? "Daha az göster" : "Tüm 50 Mobil Uygulamayı Göster"}
              <${Icon} n=${showAll ? "chevUp" : "chevDown"} s=${15}/>
            </button>
          </div>
        `}

        ${active && (() => {
          const modalNode = html`
            <div class="gm-ev-overlay" role="dialog" aria-modal="true" aria-label=${active.title + " UI/UX Önizlemesi"} onClick=${() => setActive(null)}>
              <div class="gm-ev-modal" style=${styleVars(active)} onClick=${(e) => e.stopPropagation()}>
                <div class="gm-ev-mbar">
                  <button type="button" class="gm-ev-mbtn ic" aria-label="Pencereyi kapat" onClick=${() => setActive(null)}>
                    <${Icon} n="x" s=${17}/>
                  </button>
                  <div class="gm-ev-mbar-r">
                    <button
                      type="button"
                      class="gm-ev-mbtn ic"
                      aria-label="Uygulama istemini kopyala"
                      title="Uygulama istemini kopyala"
                      onClick=${() => { copyText && copyText(active.prompt); toast && toast("Uygulama promptu kopyalandı"); }}
                    ><${Icon} n="link" s=${16}/></button>
                    <button
                      type="button"
                      class="gm-ev-mbtn"
                      aria-pressed=${savedIds.includes(active.id)}
                      onClick=${() => toggleSave(active.id)}
                    >
                      <${Icon} n=${savedIds.includes(active.id) ? "bookmarkOn" : "bookmark"} s=${15}/>
                      <span>${savedIds.includes(active.id) ? "Kaydedildi" : "Kaydet"}</span>
                    </button>
                  </div>
                </div>

                <div class="gm-ev-mbody">
                  <div class="gm-ev-mstage-col">
                    <div class="gm-ev-mstage">
                      <div class="gm-ev-bigphone">
                        <div class="gm-ev-bp-notch"></div>
                        <div class="gm-ev-bp-head">
                          <b>${active.title}</b>
                          <span>${active.screens[activeScreen] || active.screens[0]}</span>
                        </div>
                        <div class="gm-ev-bp-card">
                          <small>${active.screens[activeScreen] || "Özet"} · ${active.sectorLabel}</small>
                          <strong>${activeScreen === 0 ? active.metric : activeScreen === 1 ? active.skills[0] || "Canlı Akış" : active.skills[1] || "Detay"}</strong>
                        </div>
                        <div class="gm-ev-bp-list">
                          ${active.skills.map((sk, idx) => html`
                            <div class="gm-ev-bp-item" key=${sk}>
                              <b>${sk}</b>
                              <em>${idx === activeScreen ? "Aktif" : "Hazır"}</em>
                            </div>
                          `)}
                        </div>
                        <div class="gm-ev-bp-nav" role="tablist" aria-label="Önizleme ekranları">
                          ${active.screens.map((sc, idx) => html`
                            <button
                              type="button"
                              role="tab"
                              key=${sc}
                              aria-selected=${activeScreen === idx}
                              onClick=${() => setActiveScreen(idx)}
                            >${sc}</button>
                          `)}
                        </div>
                      </div>
                    </div>

                    <div class="gm-ev-thumbs" role="tablist" aria-label="Ekran küçük resimleri">
                      ${active.screens.map((sc, idx) => html`
                        <button
                          type="button"
                          role="tab"
                          key=${sc}
                          class="gm-ev-thumb"
                          aria-selected=${activeScreen === idx}
                          onClick=${() => setActiveScreen(idx)}
                        >
                          <small>Ekran 0${idx + 1}</small>
                          <span>${sc}</span>
                        </button>
                      `)}
                    </div>
                  </div>

                  <aside class="gm-ev-info" aria-label="Uygulama ayrıntıları">
                    <div>
                      <h3>${active.title}</h3>
                    </div>

                    <div class="gm-ev-pack">
                      <div>
                        <b>Gitmapp Mobil UI/UX Kiti</b>
                        <small>${active.sectorLabel} · 50 premium seri</small>
                      </div>
                      <span class="gm-ev-swatches" aria-label="Renk paleti">
                        <i style=${{ background: active.palette.bg }}></i>
                        <i style=${{ background: active.palette.surface }}></i>
                        <i style=${{ background: active.palette.primary }}></i>
                        <i style=${{ background: active.palette.accent }}></i>
                      </span>
                    </div>

                    <button
                      type="button"
                      class="gm-ev-primary-cta"
                      onClick=${() => {
                        const promptText = active.prompt;
                        setActive(null);
                        onLaunchPrompt && onLaunchPrompt(promptText, active);
                      }}
                    >
                      <${Icon} n="sparkles" s=${17}/>
                      <span>Stüdyo’da Aç ve Geliştir</span>
                    </button>

                    <button
                      type="button"
                      class="gm-ev-sec-cta"
                      onClick=${() => {
                        const promptText = active.prompt;
                        setActive(null);
                        onFillPrompt && onFillPrompt(promptText, active);
                      }}
                    >
                      <${Icon} n="edit" s=${15}/>
                      <span>Prompt Kutusuna Aktar ve Düzenle</span>
                    </button>

                    <div class="gm-ev-mtags">
                      <span>Mobil Uygulama</span>
                      <span>${active.sectorLabel}</span>
                      ${active.skills.map((sk) => html`<span key=${sk}>${sk}</span>`)}
                    </div>

                    <div class="gm-ev-specs">
                      <div><${Icon} n="phone" s=${14}/><span>390 × 844 px Mobil</span></div>
                      <div><${Icon} n="layers" s=${14}/><span>${active.screens.length} Etkileşimli Ekran</span></div>
                      <div><${Icon} n="code" s=${14}/><span>HTML · CSS · JS</span></div>
                      <div><${Icon} n="palette" s=${14}/><span>${active.isDark ? "Koyu Tema" : "Açık Tema"}</span></div>
                    </div>

                    <p class="gm-ev-desc">${active.subtitle}. Temiz tonal butonlar, yüksek kontrast, mobil-öncelikli yerleşim ve gerçekçi Türkçe verilerle Stüdyo’da tek tıkla üretilip düzenlenmeye hazırdır.</p>

                    <div class="gm-ev-license">Stüdyo’da sınırsız özelleştirme · Tek tıkla canlı yayın</div>
                  </aside>
                </div>
              </div>
            </div>
          `;
          const createPortal = (ReactDOM || (typeof window !== "undefined" ? window.ReactDOM : null))?.createPortal;
          return createPortal && typeof document !== "undefined" && document.body
            ? createPortal(modalNode, document.body)
            : modalNode;
        })()}
      </section>
    `;
  }

  return { MobileAppShowcase };
};
