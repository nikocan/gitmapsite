window.GitmappTopMenuDrawer = function ({ React, html, Icon }) {
  const { useEffect } = React;

  const POLICY_META = {
    auto: { label: "Otomatik", desc: "Güvenli adımları uygular" },
    approved: { label: "Onaylı", desc: "Her adımda onay ister" },
    turbo: { label: "Turbo", desc: "Uçtan uca kesintisiz" }
  };

  function TopWorkspaceDrawer(props) {
    const {
      open,
      onClose,
      mode = "musteri",
      view = "ana",
      cp = false,
      isAdm = false,
      appearance = "system",
      onSetAppearance,
      onStudioTheme,
      ShellAccentPicker,
      contextBar = null,
      workspaceContext = null,
      onGo,
      onNewWork,
      onSearch,
      onOpenDot,
      onOpenSettings,
      onSwitchMode,
      onStudioPower,
      onToggleChat
    } = props || {};

    useEffect(() => {
      if (!open) return;
      const onKey = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose?.();
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    const currentPolicy = workspaceContext?.executionPolicy || "auto";
    const policyInfo = POLICY_META[currentPolicy] || POLICY_META.auto;

    const customerCreate = [
      { id: "ana", label: "Ana Sayfa", icon: "home", active: view === "ana" && !cp },
      { id: "studio", label: "Stüdyo", icon: "code", active: view === "studio" && !cp },
      { id: "$chat", label: "Oti Yan Sohbet", icon: "chat", active: !!cp, onClick: () => { onClose?.(); if (typeof window !== "undefined" && window.GitmappOtiDock) dispatchEvent(new CustomEvent("gm:oti-dock", { detail: { open: true } })); else onToggleChat?.(); } },
      { id: "dot-fabrika", label: "Kişisel Ajanlar", icon: "sparkles", active: view === "dot-fabrika" && !cp },
      { id: "qr-asistan", label: "QR Asistan", icon: "scan", active: view === "qr-asistan" && !cp },
      { id: "posta", label: "Posta", icon: "mail", active: view === "posta" && !cp },
      { id: "gunluk", label: "Günlük Brifing", icon: "radar", active: view === "gunluk" && !cp },
      { id: "uygulamalarim", label: "Projelerim", icon: "folder", active: view === "uygulamalarim" && !cp },
      { id: "kod-ajani", label: "Kod Ajanı", icon: "bot", active: view === "kod-ajani" && !cp },
      { id: "kreator", label: "Kreatör Stüdyosu", icon: "image", active: view === "kreator" && !cp }
    ];

    const customerExplore = [
      { id: "magaza", label: "Keşfet", icon: "compass", active: view === "magaza" && !cp },
      { id: "modeller", label: "Antigravity Modelleri", icon: "sparkles", active: view === "modeller" && !cp },
      { id: "pro", label: "Gitmapp Pro · $199", icon: "gem", active: view === "pro" && !cp },
      { id: "sablonlar", label: "Şablonlar", icon: "layout", active: view === "sablonlar" && !cp },
      { id: "temalar", label: "Temalar", icon: "palette", active: view === "temalar" && !cp },
      { id: "baglantilar", label: "Bağlantılar & MCP", icon: "plug", active: view === "baglantilar" && !cp },
      { id: "otomasyon", label: "Otomasyon (Git8)", icon: "automation", active: view === "otomasyon" && !cp },
      { id: "eylem", label: "Eylem Merkezi", icon: "clock", active: view === "eylem" && !cp },
      { id: "araclar", label: "Araç Takımı", icon: "wrench", active: view === "araclar" && !cp }
    ];

    const adminCore = [
      { id: "yonetim", label: "Yönetim Merkezi", icon: "shield", active: view === "yonetim" },
      { id: "yonetim-komuta", label: "Yönetim Komuta", icon: "sparkles", active: view === "yonetim-komuta" },
      { id: "siparisler", label: "Siparişler", icon: "inbox", active: view === "siparisler" },
      { id: "kullanicilar", label: "Kullanıcılar", icon: "users", active: view === "kullanicilar" },
      { id: "yonetim-projeler", label: "Projeler", icon: "folder", active: view === "yonetim-projeler" },
      { id: "odemeler", label: "Ödemeler", icon: "wallet", active: view === "odemeler" },
      { id: "maliyetler", label: "Maliyetler", icon: "coins", active: view === "maliyetler" }
    ];

    const adminOps = [
      { id: "filo", label: "Ajan Filosu", icon: "layers", active: view === "filo" },
      { id: "kesfet", label: "GitHub Radar", icon: "radar", active: view === "kesfet" },
      { id: "google-ayar", label: "Google & Workspace", icon: "globe", active: view === "google-ayar" },
      { id: "ux", label: "Kullanım & UX", icon: "chart", active: view === "ux" },
      { id: "ayar", label: "Yönetici Ayarları", icon: "sliders", active: view === "ayar" }
    ];

    const sahne = typeof window !== "undefined" ? window.GitmappSahne : null;

    const renderNavButton = (item) => html`
      <button
        key=${item.id}
        type="button"
        class=${"gm-td-nav-item" + (item.active ? " is-active" : "")}
        aria-current=${item.active ? "page" : undefined}
        onClick=${() => {
          if (item.onClick) {
            item.onClick();
            return;
          }
          onClose?.();
          onGo?.(item.id);
        }}
      >
        <${Icon} n=${item.icon} s=${17}/>
        <span>${item.label}</span>
      </button>
    `;

    return html`<div
      id="gm-top-drawer-backdrop"
      class="gm-top-drawer-backdrop"
      onClick=${() => onClose?.()}
    >
      <div
        id="gm-top-drawer"
        class="gm-top-drawer glass"
        role="dialog"
        aria-modal="true"
        aria-label="Üst çalışma menüsü"
        onClick=${(e) => e.stopPropagation()}
      >
        <div class="gm-td-inner">
          <div class="gm-td-head">
            <div class="gm-td-brand">
              <strong>Gitmapp</strong>
              <span>Üst Menü</span>
              ${workspaceContext?.title ? html`<em class="gm-td-ctx-pill">${workspaceContext.title}</em>` : null}
            </div>
            <div class="gm-td-quick">
              <button type="button" class="btn g s" onClick=${() => { onClose?.(); onSearch?.(); }}>
                <${Icon} n="search" s=${14}/>
                <span>Ara</span>
                <kbd>⌘K</kbd>
              </button>
              <button type="button" class="btn s" onClick=${() => { onClose?.(); onNewWork?.(); }}>
                <${Icon} n="plus" s=${14}/>
                <span>Yeni çalışma</span>
              </button>
              ${isAdm ? html`<div class="gm-td-mode-seg" role="group" aria-label="Görünüm kipi">
                <button type="button" class=${mode === "musteri" ? "is-active" : ""} onClick=${() => { onClose?.(); onSwitchMode?.("musteri"); }}>Kullanıcı</button>
                <button type="button" class=${mode === "admin" ? "is-active" : ""} onClick=${() => { onClose?.(); onSwitchMode?.("admin"); }}>Yönetici</button>
              </div>` : null}
              <button
                type="button"
                class="ib"
                aria-label="Üst menüyü kapat"
                title="Kapat (Esc)"
                onClick=${() => onClose?.()}
              >
                <${Icon} n="x" s=${18}/>
              </button>
            </div>
          </div>

          ${mode === "musteri" ? html`<div class="gm-td-section">
            <div class="gm-td-section-head">
              <span>Çalışma alanı ve Stüdyo araçları</span>
            </div>
            <div class="gm-td-context-row">
              ${contextBar ? html`<div class="gm-td-context-slot">${contextBar}</div>` : null}
              <div class="gm-td-power" role="group" aria-label="Stüdyo güç araçları">
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("pipeline", { tab: "repo" })}>
                  <${Icon} n="github" s=${15}/>
                  <span>Depo & Plan</span>
                </button>
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("connectors", { tab: "delivery" })}>
                  <${Icon} n="plug" s=${15}/>
                  <span>Bağlantılar & Masaüstü</span>
                </button>
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("award")}>
                  <${Icon} n="star" s=${15}/>
                  <span>Ödüllü Web & Sunum</span>
                </button>
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("jury")}>
                  <${Icon} n="sparkles" s=${15}/>
                  <span>/jüri Puanla</span>
                </button>
                <button
                  type="button"
                  class="gm-td-pill"
                  title=${"Denetmen kipi: " + policyInfo.label + " — " + policyInfo.desc}
                  onClick=${() => onStudioPower?.("policy")}
                >
                  <${Icon} n="shield" s=${15}/>
                  <span>Denetmen: ${policyInfo.label}</span>
                </button>
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("memory")}>
                  <${Icon} n="bookOpen" s=${15}/>
                  <span>Hafıza${workspaceContext?.memCount ? " · " + workspaceContext.memCount : ""}</span>
                </button>
                <button type="button" class="gm-td-pill" onClick=${() => onStudioPower?.("skills")}>
                  <${Icon} n="layers" s=${15}/>
                  <span>Beceriler${workspaceContext?.skillCount ? " · " + workspaceContext.skillCount : ""}</span>
                </button>
              </div>
            </div>
          </div>` : null}

          <div class="gm-td-nav-sections">
            <div class="gm-td-nav-group">
              <div class="gm-td-group-label">${mode === "admin" ? "Yönetim" : "Üretim"}</div>
              <div class="gm-td-nav-grid">${(mode === "admin" ? adminCore : customerCreate).map(renderNavButton)}</div>
            </div>
            <div class="gm-td-nav-group">
              <div class="gm-td-group-label">${mode === "admin" ? "Otonom Sistemler" : "Katalog ve Araçlar"}</div>
              <div class="gm-td-nav-grid">${(mode === "admin" ? adminOps : customerExplore).map(renderNavButton)}</div>
            </div>
          </div>

          <div class="gm-td-foot">
            <div class="gm-td-appearance" role="group" aria-label="Görünüm">
              ${[
                ["system", "monitor", "Sistem"],
                ["light", "sun", "Açık"],
                ["dark", "moon", "Koyu"]
              ].map(([id, icon, label]) => html`
                <button
                  key=${id}
                  type="button"
                  class=${appearance === id ? "is-active" : ""}
                  aria-pressed=${appearance === id}
                  onClick=${() => onSetAppearance?.(id)}
                >
                  <${Icon} n=${icon} s=${14}/>
                  <span>${label}</span>
                </button>
              `)}
            </div>
            ${sahne && Array.isArray(sahne.SAHNE_MODES) && html`<div class="gm-td-appearance" role="group" aria-label="Gitmapp Sahne">
              ${sahne.SAHNE_MODES.map((m) => {
                const isOn = sahne.getSahne?.() === m.id;
                return html`<button
                  key=${m.id}
                  type="button"
                  class=${isOn ? "is-active" : ""}
                  aria-pressed=${isOn}
                  title=${m.name + " — " + m.badge}
                  onClick=${() => {
                    sahne.setSahne?.(m.id, { sync: true, adoptAccent: true });
                    onClose?.();
                  }}
                >
                  <${Icon} n=${m.icon} s=${13}/>
                  <span>${m.shortLabel}</span>
                </button>`;
              })}
            </div>`}
            ${onStudioTheme && html`<button type="button" class="btn g s gm-drawer-theme" onClick=${onStudioTheme}>
              <${Icon} n="palette" s=${16}/> Renk teması
            </button>`}
            ${ShellAccentPicker ? html`<div class="gm-td-accent"><${ShellAccentPicker} compact=${true}/></div>` : null}
            <div class="gm-td-foot-actions">
              <button type="button" class="btn g s" onClick=${() => { onClose?.(); onOpenDot?.(); }}>
                <${Icon} n="headphones" s=${15}/>
                <span>Canlı Asistan</span>
              </button>
              <button type="button" class="btn g s" onClick=${() => { onClose?.(); onOpenSettings?.("genel"); }}>
                <${Icon} n="cog" s=${15}/>
                <span>Ayarlar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }

  return { TopWorkspaceDrawer };
};
