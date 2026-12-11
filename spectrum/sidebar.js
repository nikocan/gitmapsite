(function (root) {
  "use strict";
  const normalize = value => String(value || "").toLocaleLowerCase("tr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ı/g, "i");
  function search({ query, pages = [], projects = [], sessions = [], pins = [] }) {
    const q = normalize(query).trim().slice(0, 120);
    if (!q) return [];
    const all = [
      ...pages.map(([id, label]) => ({ kind: "page", id, label, hint: "Sayfa" })),
      ...projects.map(project => ({ kind: "project", id: project.id, label: project.title || "Adsız proje", hint: pins.includes(project.id) ? "Sabitlenmiş proje" : "Proje", project })),
      ...sessions.map(session => ({ kind: "session", id: session.key, label: session.name || session.title || session.prompt || "Adsız çalışma", hint: ({ running: "Çalışıyor", done: "Tamamlandı", error: "İlgilenmen gerekiyor" })[session.status] || "Geçmiş", session }))
    ];
    const seen = new Set();
    return all.flatMap((item, order) => {
      const key = item.kind + ":" + item.id, label = normalize(item.label);
      if (!item.id || !label.includes(q) || seen.has(key)) return [];
      seen.add(key);
      return [{ ...item, key, score: label === q ? 0 : label.startsWith(q) ? 1 : 2, order }];
    }).sort((a, b) => a.score - b.score || a.order - b.order).slice(0, 20);
  }
  function createSearch({ React, html, Icon }) {
    return function SidebarSearch({ query, setQuery, items, choose }) {
      const input = React.useRef(null), list = React.useRef(null);
      function keys(event) {
        if (event.key === "Escape") { event.preventDefault(); setQuery(""); input.current?.focus(); return; }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
        const buttons = [...(list.current?.querySelectorAll("button") || [])];
        if (!buttons.length) return;
        if (event.target === input.current && !["ArrowDown", "ArrowUp"].includes(event.key)) return;
        event.preventDefault();
        const index = buttons.indexOf(event.target);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
      }
      return html`<section class="spectrum-side-search" aria-label="Yan menü araması" onKeyDown=${keys}>
        <div class="spectrum-side-search-field"><${Icon} n="search" s=${15}/><input ref=${input} type="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Yan menüde ara" placeholder="Proje veya çalışma ara…" maxLength="120" value=${query} onInput=${event => setQuery(event.target.value)}/>${query && html`<button type="button" aria-label="Yan menü aramasını temizle" onClick=${() => { setQuery(""); input.current?.focus(); }}><${Icon} n="x" s=${14}/></button>`}</div>
        ${query.trim() && html`<div class="spectrum-side-results" ref=${list}><p role="status">${items.length ? items.length + " sonuç" : "Eşleşen çalışma veya sayfa yok"}</p><ul>${items.map(item => html`<li key=${item.key}><button type="button" onClick=${() => choose(item)}><${Icon} n=${({ page: "compass", project: "folder", session: "history" })[item.kind]} s=${16}/><span><b>${String(item.label).slice(0, 100)}</b><small>${item.hint}</small></span></button></li>`)}</ul></div>`}
      </section>`;
    };
  }
  root.GitmappSmartSidebar = { search, normalize, createSearch };
})(window);
