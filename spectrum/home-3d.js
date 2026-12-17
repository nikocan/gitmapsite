/* Only short links belong to the home screen. Lighting is CSS-only. */
window.GitmappHomeLight = function ({ html, Icon }) {
  const links = [
    ["asistan-olustur", "sparkles", "Asistan Oluştur"],
    ["magaza", "compass", "Keşfet"],
    ["studio", "codeXml", "Stüdyo"],
    ["uygulamalarim", "folder", "Projeler"]
  ];
  function HomeQuickDock({ go, onCreateAssistant }) {
    return html`<nav class="gm-home-links" aria-label="Hızlı erişim">
      ${links.map(([route,icon,label]) => html`
        <button type="button" key=${route} onClick=${()=>route==="asistan-olustur"&&onCreateAssistant?onCreateAssistant():go(route==="asistan-olustur"?"dot-fabrika":route)}>
          <${Icon} n=${icon} s=${16}/>${label}
        </button>`)}
    </nav>`;
  }
  return { HomeQuickDock };
};
