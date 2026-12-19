(function (root) {
  "use strict";

  const design = root.GitmappNextDesign;
  const modeLabels = { system: "Sistem", light: "Açık", dark: "Koyu" };
  const selects = [
    ["font", "Yazı tipi", { system: "Sistem", serif: "Serif", mono: "Eş aralıklı" }],
    ["finish", "Yüzey", { solid: "Düz", glass: "Cam", gradient: "Geçişli" }],
    ["layout", "Yerleşim", { split: "Yan yana", stack: "Alt alta" }],
    ["shadow", "Gölge", { none: "Yok", soft: "Yumuşak", hard: "Keskin" }],
    ["motion", "Hareket", { off: "Kapalı", subtle: "Yumuşak", lift: "Yükselen" }],
  ];
  const ranges = [
    ["radius", "Köşe", 0, 40, 1, " px"], ["spacing", "Boşluk", 8, 36, 1, " px"],
    ["weight", "Başlık kalınlığı", 400, 800, 100, ""], ["duration", "Geçiş süresi", 100, 800, 20, " ms"],
  ];
  const buttonLabels = {
    solid: "Birincil", minimal: "Minimal", pill: "Pill", soft: "Soft", glass: "Glass",
    // v9.38.0 Renk anayasası: "Jelly" (alt iç çizgi) ve "Spatial" (sert ofset gölge çizgisi) kaldırıldı;
    // kayıtlı seçimler "solid"e döner. Durum ve vurgu çizgiyle değil renkle gösterilir.
    gradient: "Gradient", glow: "Glow", outline: "Outline", ghost: "Ghost",
    floating: "Floating", animated: "Animated", icon: "Yalnızca ikon",
  };
  const slots = ["10.00", "13.30", "16.00"];

  root.GitmappNextStyleStudio = function ({ React, html, Icon, store, download }) {
    const { useEffect, useState } = React;

    function Preview({ theme, mode, button }) {
      const [slot, setSlot] = useState(slots[0]);
      const [reserved, setReserved] = useState(null);
      const [follow, setFollow] = useState(false);
      const { layout, finish } = theme.tokens;
      return html`<div class="next-style-preview" data-layout=${layout} data-finish=${finish}
        style=${{ ...design.variables(theme, mode), colorScheme: mode }} aria-label="Canlı stil örneği">
        <div class="next-style-preview-intro">
          <span class="next-style-preview-kicker">Mihenk Atölye</span>
          <h3>Seramikle<br/>bir sabah.</h3>
          <p>Ellerinle şekillendir. Rehber eşliğinde ilk seramik parçanı tasarla.</p>
          <button type="button" class="next-style-sample-action" data-variant="ghost"
            aria-label="Atölyeyi favorilere ekle" aria-pressed=${follow} onClick=${() => setFollow(!follow)}>
            <${Icon} n="heart" s=${18}/><span>${follow ? "Favorilerde" : "Favorilerime ekle"}</span>
          </button>
        </div>
        <form class="next-style-sample-card" onSubmit=${event => { event.preventDefault(); setReserved(slot); }}>
          <h4>Atölye saati seç</h4><p>Cumartesi · 75 dakika</p>
          <div class="next-style-slots" role="group" aria-label="Atölye saatleri">
            ${slots.map(time => html`<button key=${time} type="button" aria-pressed=${time === slot}
              onClick=${() => { setSlot(time); setReserved(null); }}>${time}</button>`)}
          </div>
          <button class="next-style-sample-action next-style-book" data-variant=${button} type="submit"
            aria-label="Yer ayır">
            ${button !== "icon" && "Yer ayır"} <${Icon} n="arrowRight" s=${18}/>
          </button>
          <p role="status" class="next-style-receipt">${reserved ? reserved + " için örnek seçim tamamlandı." : ""}</p>
        </form>
      </div>`;
    }

    return function NextStyleStudio({ account, go, project, onProjectTheme }) {
      const storageKey = "next-style-v1:" + account;
      const [saved, setSaved] = useState(() => {
        const entry = store.get(storageKey, null);
        return typeof entry?.name === "string" && entry.name.trim() && entry.theme
          ? { name: entry.name.slice(0, 48), theme: design.normalize(entry.theme), button: Object.hasOwn(buttonLabels, entry.button) ? entry.button : "solid" }
          : null;
      });
      const [theme, setTheme] = useState(() => saved?.theme || design.normalize({ preset: "aurora" }));
      const [button, setButton] = useState(() => saved?.button || "solid");
      const [name, setName] = useState(() => saved?.name || "");
      const [selected, setSelected] = useState(() => saved ? "custom" : "aurora");
      const [mixPreset, setMixPreset] = useState("editorial-luxury");
      const [feedback, setFeedback] = useState("");
      const [systemDark, setSystemDark] = useState(() => root.matchMedia("(prefers-color-scheme: dark)").matches);
      useEffect(() => {
        const system = root.matchMedia("(prefers-color-scheme: dark)");
        const update = event => setSystemDark(event.matches);
        system.addEventListener("change", update);
        return () => system.removeEventListener("change", update);
      }, []);

      const preset = design.presets.find(item => item.id === theme.preset);
      const mode = theme.mode === "system" ? (systemDark ? "dark" : "light") : theme.mode;
      const palette = theme[mode];
      const isCustomized = JSON.stringify(theme) !== JSON.stringify(design.normalize({ preset: theme.preset, mode: theme.mode })) || button !== "solid";
      function pick(value) {
        setSelected(value);
        setFeedback("");
        if (value === "custom" && saved) {
          setTheme(saved.theme);
          setButton(saved.button);
          setName(saved.name);
          return;
        }
        setTheme(design.normalize({ preset: value, mode: theme.mode }));
        setButton("solid");
        setName("");
      }
      function changeTheme(next) {
        setTheme(next);
        setFeedback("");
      }
      function save(event) {
        event.preventDefault();
        if (!name.trim()) return;
        const entry = { name: name.trim(), theme, button };
        if (!store.set(storageKey, entry)) {
          setFeedback("Tarayıcı temayı kaydedemedi.");
          return;
        }
        setSaved(entry);
        setName(entry.name);
        setSelected("custom");
        setFeedback("Özel teman bu cihazda kaydedildi.");
      }
      const ratios = [
        ["Gövde", Math.min(design.ratio(palette.text, palette.background), design.ratio(palette.text, palette.surface))],
        ["İkincil", Math.min(design.ratio(palette.muted, palette.background), design.ratio(palette.muted, palette.surface))],
        ["Düğme", ["minimal", "glass", "outline", "ghost"].includes(button)
          ? design.ratio(palette.text, palette.surface)
          : design.ratio(palette.onAccent, palette.accent)],
      ];
      const contrastNeedsWork = ratios.some(([, ratio]) => ratio < 4.5);
      const compatibleProject = design.projectTheme(project?.html);

      return html`<section class="next-style" aria-labelledby="next-style-title">
        <header class="next-style-head">
          <div><h2 id="next-style-title">Stil Stüdyosu</h2><p>Renk, yazı ve hareketi aynı rezervasyon akışında karşılaştır.</p></div>
          <div class="next-style-actions">
            <button type="button" class="next-style-button" onClick=${() => download(design.css(theme), "text/css", "gitmapp-proje-temasi.css")}>CSS indir</button>
            <button type="button" class="next-style-button next-style-primary"
              onClick=${() => go("studio", { skillRequest: design.brief(theme, name.trim() || preset.name, buttonLabels[button], !!project?.html) })}>
              Stüdyo’da istek hazırla <${Icon} n="arrowRight" s=${17}/>
            </button>
          </div>
        </header>
        ${compatibleProject && html`<div class="next-style-target">
          <p><strong>${project.title || "Açık proje"}</strong>${project.gitContext?.name ? " · " + project.gitContext.name : ""}<span> · Proje taslağı</span></p>
          <button type="button" class="next-style-button" onClick=${() => onProjectTheme(project, theme)}>Temayı taslağa uygula</button>
          ${compatibleProject.applied && html`<button type="button" class="next-style-reset"
            onClick=${() => onProjectTheme(project, null)}>Uygulanan temayı kaldır</button>`}
        </div>`}
        <div class="next-style-grid">
          <div class="next-style-stage">
            <div class="next-style-stage-bar">
              <p>${selected === "custom" ? saved.name : preset.name}</p>
              <div class="next-style-modes" role="group" aria-label="Proje görünümü">
                ${Object.entries(modeLabels).map(([id, label]) => html`<button type="button" key=${id}
                  aria-pressed=${theme.mode === id} onClick=${() => changeTheme({ ...theme, mode: id })}>${label}</button>`)}
              </div>
            </div>
            <${Preview} theme=${theme} mode=${mode} button=${button}/>
            <div class="next-style-contrast" aria-label="Düz renk kontrastı">
              <span>Düz renk kontrastı</span>
              ${ratios.map(([label, value]) => html`<span key=${label} data-low=${value < 4.5 ? "true" : undefined}>
                ${label} <b>${(Math.floor(value * 100) / 100).toFixed(2)}:1</b></span>`)}
              ${contrastNeedsWork && html`<p role="status">Bir renk çifti 4.5:1 metin kontrastı eşiğinin altında.</p>`}
            </div>
          </div>
          <aside class="next-style-controls" aria-label="Stil ayarları">
            <label class="next-style-field">Tasarım karakteri
              <select aria-label="Tasarım karakteri" value=${selected} onChange=${event => pick(event.target.value)}>
                ${design.presets.map(item => html`<option key=${item.id} value=${item.id}>${item.name}</option>`)}
                ${saved && html`<option value="custom">${saved.name} · Özel tema</option>`}
              </select>
            </label>
            <p>${preset.description}</p>
            <details class="next-style-details">
              <summary>Karakterleri birleştir</summary>
              <div class="next-style-mix">
                <label class="next-style-field">Kaynak karakter
                  <select aria-label="Kaynak karakter" value=${mixPreset} onChange=${event => setMixPreset(event.target.value)}>
                    ${design.presets.map(item => html`<option key=${item.id} value=${item.id}>${item.name}</option>`)}
                  </select>
                </label>
                <div>
                  ${[["palette", "Paleti al"], ["form", "Biçimi al"], ["motion", "Hareketi al"]].map(([group, label]) => html`
                    <button key=${group} type="button" class="next-style-button"
                      onClick=${() => changeTheme(design.combine(theme, mixPreset, group))}>${label}</button>`)}
                </div>
              </div>
            </details>
            <div class="next-style-swatches" aria-label=${modeLabels[mode] + " renk paleti"}>
              ${design.colors.map(([id, label]) => html`<label key=${id} title=${label + " " + palette[id]}>
                <input type="color" value=${palette[id]} aria-label=${label + " rengi"} onInput=${event => {
                  changeTheme({ ...theme, [mode]: { ...palette, [id]: event.target.value } });
                }}/>
                <span>${label}</span>
              </label>`)}
            </div>
            <label class="next-style-field">Birincil düğme
              <select aria-label="Birincil düğme" value=${button} onChange=${event => { setButton(event.target.value); setFeedback(""); }}>
                ${Object.entries(buttonLabels).map(([id, label]) => html`<option key=${id} value=${id}>${label}</option>`)}
              </select>
            </label>
            <details class="next-style-details">
              <summary>Tipografi, yüzey ve hareket</summary>
              <div class="next-style-fields">
                ${selects.map(([id, label, options]) => html`<label class="next-style-field" key=${id}>${label}
                  <select aria-label=${label} value=${theme.tokens[id]} onChange=${event => changeTheme({ ...theme, tokens: { ...theme.tokens, [id]: event.target.value } })}>
                    ${Object.entries(options).map(([value, description]) => html`<option key=${value} value=${value}>${description}</option>`)}
                  </select>
                </label>`)}
                ${ranges.map(([id, label, min, max, step, unit]) => html`<label class="next-style-field" key=${id}>
                  <span>${label} <small>${theme.tokens[id] + unit}</small></span>
                  <input type="range" aria-label=${label} min=${min} max=${max} step=${step} value=${theme.tokens[id]}
                    onInput=${event => changeTheme({ ...theme, tokens: { ...theme.tokens, [id]: Number(event.target.value) } })}/>
                </label>`)}
              </div>
            </details>
            <form class="next-style-save" onSubmit=${save}>
              <label class="next-style-field">Özel tema adı <input required maxLength="48" value=${name} placeholder="Temama ad ver"
                onInput=${event => { setName(event.target.value); setFeedback(""); }}/></label>
              <div>
                <button class="next-style-button" type="submit" disabled=${!name.trim()}>Bu cihazda kaydet</button>
                ${isCustomized && html`<button type="button" class="next-style-reset" onClick=${() => {
                  changeTheme(design.normalize({ preset: preset.id, mode: theme.mode }));
                  setButton("solid");
                  setSelected(preset.id);
                  setName("");
                }}>Karaktere dön</button>`}
              </div>
              <p role="status">${feedback}</p>
            </form>
          </aside>
        </div>
      </section>`;
    };
  };
})(window);
