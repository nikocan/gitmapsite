/* Only short links belong to the home screen. Lighting is CSS-only. */
window.GitmappHomeLight = function ({ html, Icon }) {
  const links = [
    ["posta", "mail", "Posta Kutusu"],
    ["gunluk", "radar", "Günlük Brifing"],
    ["baglantilar", "globe", "Google Workspace"],
    ["studio", "sparkles", "Stüdyo"]
  ];
  function HomeQuickDock({ go }) {
    return html`<nav class="gm-home-links" aria-label="Hızlı erişim">
      ${links.map(([route,icon,label]) => html`
        <button type="button" key=${route} onClick=${()=>go(route)}>
          <${Icon} n=${icon} s=${16}/>${label}
        </button>`)}
    </nav>`;
  }
  return { HomeQuickDock };
};
