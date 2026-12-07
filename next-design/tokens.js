(function (root) {
  "use strict";

  const colors = [
    ["background", "Arka plan"], ["surface", "Yüzey"], ["text", "Metin"],
    ["muted", "İkincil metin"], ["accent", "Vurgu"], ["onAccent", "Düğme metni"], ["border", "Çizgi"],
  ];
  const styles = {
    font: ["system", "serif", "mono"],
    shadow: ["none", "soft", "hard"],
    finish: ["solid", "glass", "gradient"],
    layout: ["split", "stack"],
    motion: ["off", "subtle", "lift"],
  };
  const limits = { radius: [0, 40], spacing: [8, 36], weight: [400, 800], duration: [100, 800] };
  const defaults = { font: "system", shadow: "soft", finish: "solid", layout: "split", motion: "subtle", radius: 18, spacing: 20, weight: 700, duration: 240 };
  const appearance = ["system", "light", "dark"];

  // Each palette lists background, surface, foreground, secondary foreground, accent, on-accent and border.
  const definitions = [
    ["pure-white", "Pure White", "Beyaz yüzeyler ve net bir yazı hiyerarşisi.", "f7f7f5 ffffff 181919 535653 24473a ffffff 737a75", "161817 222523 f6f7f6 c1c8c3 aee1ca 102d20 86908a", { radius: 8, shadow: "none" }],
    ["midnight-luxe", "Midnight Luxe", "Gece mavisi, şampanya ve güçlü serif başlıklar.", "f6eee4 fffbf7 2b2031 645564 5f3f22 ffffff 89735d", "121421 1d2032 f9ead4 d1bdab e8be81 26170c 9e846b", { font: "serif", radius: 10, layout: "stack" }],
    ["liquid-glass", "Liquid Glass", "Saydam yüzeyler ve ışığın yumuşak kırılması.", "e8ebff f7f7ff 20204a 4d4d71 4730a1 ffffff 7574a6", "151530 211e41 f2efff c8c2ef c2afff 25104f 9187c5", { finish: "glass", radius: 30, motion: "lift" }],
    ["aurora", "Aurora", "Yeşil ve mor arasında uzanan renk geçişleri.", "e3f4ed f0fbf7 162b2d 395c55 274b61 ffffff 5e8078", "0c2825 143531 eefffb b8dfd4 81efc8 112f25 749d94", { finish: "gradient", radius: 25, motion: "lift" }],
    ["candy-jelly", "Candy Jelly", "Yumuşak hatlar ve ahududu tonlarında düğmeler.", "ffe8f2 fff5fa 3b182e 6a4058 a21e60 ffffff a56f89", "35192e 4a243e ffeafa f3bbda ffa8d1 44102c b77e9e", { radius: 40, weight: 800, motion: "lift" }],
    ["editorial-luxury", "Editorial Luxury", "Fildişi, bordo ve geniş okuma boşlukları.", "f6efe4 fffbf3 2d2020 675356 752b40 ffffff 927b78", "24191c 312226 fff2e8 e0bcbf f2aebd 391119 a78589", { font: "serif", radius: 2, spacing: 28, shadow: "none", layout: "stack" }],
    ["cinematic", "Cinematic", "Kömür tonları, spot ışığı ve sıcak vurgular.", "efebe8 fffaf6 281f1e 61534f 93381e ffffff 89756c", "1a1417 261d24 fbede9 dcc0bc f9ae91 38150d a28181", { finish: "gradient", font: "serif", weight: 800, duration: 420 }],
    ["spatial", "Spatial", "Derinleşen mavi yüzeyler ve geniş alanlar.", "e9f2fa f7fcff 152b41 415d73 254e80 ffffff 638198", "101c2c 192b43 eaf6ff b7cfe9 9ac9ff 132842 789abd", { finish: "glass", radius: 30, spacing: 26, motion: "lift" }],
    ["neo-brutalism", "Neo Brutalism", "Asimetrik gölge, keskin köşeler ve doğrudan renk.", "ffe78f fff8ca 18141e 554157 301666 ffffff 221832", "231b33 332649 fff4c0 ded0ec ffe56f 291947 b6a0ca", { shadow: "hard", radius: 0, weight: 800, motion: "off" }],
    ["organic", "Organic", "Toprak ve yosun renkleriyle akışkan köşeler.", "eaf0de f6f7eb 263021 46583b 385c38 ffffff 6d815e", "222b1e 2f3928 f0f5e6 c8d7b7 c3e49e 203017 859375", { font: "serif", radius: 36, spacing: 24 }],
    ["minimal", "Minimal", "Az renk, alçak kontrastlı süsleme ve açık düzen.", "f1f0ed fcfcfa 222221 54544c 323b32 ffffff 77786c", "1b1b1b 262626 f0f0ee c7c7c3 d0d5cd 232621 858681", { shadow: "none", radius: 6, layout: "stack", motion: "off" }],
    ["futuristic", "Futuristic", "Keskin monospaced yazı ve elektrik mavisi.", "e6f4fb f4fbff 132837 405e70 143e7a ffffff 62839a", "071b26 102a39 e0f7ff a8d3e5 78e5ff 102832 6993a8", { font: "mono", finish: "gradient", radius: 4, duration: 180 }],
    ["material", "Material", "Katmanlı yüzeyler ve belirgin birincil eylem.", "f1edf9 fbf8ff 29213b 5c5070 594286 ffffff 84759a", "1b172a 2b243c f4ebff d4c4eb d4bcff 22123c 9a87b5", { radius: 22, weight: 600, duration: 200 }],
    ["retro-digital", "Retro Digital", "Terminal yeşili ve köşeli arayüzler.", "e7f4d9 f5ffe6 192b12 39552e 27591b ffffff 5d7852", "111f10 1b2e17 ecffdb b9d9a7 b9f18c 17280e 77996a", { font: "mono", radius: 0, shadow: "hard", motion: "off" }],
    ["experimental", "Experimental", "Çarpıcı renk karşıtlığı ve serbest kompozisyon.", "f7e5ff fdf3ff 281b3b 5e3f70 68158a ffffff 906e9c", "23152f 352047 faedff d9b9ec eaa5ff 330e4c ad84bf", { finish: "gradient", radius: 14, shadow: "hard", layout: "stack", motion: "lift" }],
  ];

  function parsePalette(value) {
    const values = value.split(" ");
    return Object.fromEntries(colors.map(([key], index) => [key, "#" + values[index]]));
  }

  const presets = definitions.map(([id, name, description, light, dark, tokens]) => Object.freeze({
    id, name, description, light: Object.freeze(parsePalette(light)), dark: Object.freeze(parsePalette(dark)),
    tokens: Object.freeze({ ...defaults, ...tokens }),
  }));
  Object.freeze(presets);

  function normalize(value = {}) {
    const input = value && typeof value === "object" ? value : {};
    const preset = presets.find(item => item.id === input.preset) || presets[0];
    const theme = { preset: preset.id, mode: appearance.includes(input.mode) ? input.mode : "system" };
    for (const mode of ["light", "dark"]) {
      theme[mode] = Object.fromEntries(colors.map(([key]) => {
        const candidate = input[mode]?.[key];
        return [key, typeof candidate === "string" && /^#[\da-f]{6}$/i.test(candidate) ? candidate.toLowerCase() : preset[mode][key]];
      }));
    }
    theme.tokens = { ...preset.tokens };
    for (const [key, options] of Object.entries(styles)) {
      if (options.includes(input.tokens?.[key])) theme.tokens[key] = input.tokens[key];
    }
    for (const [key, [min, max]] of Object.entries(limits)) {
      const candidate = input.tokens?.[key];
      if (Number.isFinite(candidate)) theme.tokens[key] = Math.min(max, Math.max(min, Math.round(candidate)));
    }
    return theme;
  }

  function combine(value, source, group) {
    const theme = normalize(value);
    const preset = presets.find(item => item.id === source);
    if (!preset) return theme;
    if (group === "palette") return { ...theme, light: { ...preset.light }, dark: { ...preset.dark } };
    if (group === "form") {
      const { font, shadow, finish, layout, radius, spacing, weight } = preset.tokens;
      return { ...theme, tokens: { ...theme.tokens, font, shadow, finish, layout, radius, spacing, weight } };
    }
    if (group === "motion") {
      const { motion, duration } = preset.tokens;
      return { ...theme, tokens: { ...theme.tokens, motion, duration } };
    }
    return theme;
  }

  function ratio(first, second) {
    function luminance(color) {
      return [0.2126, 0.7152, 0.0722].reduce((total, weight, index) => {
        const channel = parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16) / 255;
        return total + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
      }, 0);
    }
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  const fonts = { system: "system-ui, sans-serif", serif: "Georgia, serif", mono: "ui-monospace, monospace" };
  const shadows = { none: "none", soft: "0 12px 32px -18px rgba(15,23,42,.22)", hard: "0 2px 10px rgba(15,23,42,.08)" };
  function variables(theme, mode) {
    const { tokens } = theme;
    const palette = theme[mode];
    return {
      "--next-project-background": palette.background, "--next-project-surface": palette.surface,
      "--next-project-text": palette.text, "--next-project-muted": palette.muted,
      "--next-project-accent": palette.accent, "--next-project-on-accent": palette.onAccent,
      "--next-project-border": palette.border, "--next-project-radius": tokens.radius + "px",
      "--next-project-space": tokens.spacing + "px", "--next-project-heading-weight": tokens.weight,
      "--next-project-font": fonts[tokens.font], "--next-project-shadow": shadows[tokens.shadow],
      "--next-project-finish": tokens.finish, "--next-project-layout": tokens.layout,
      "--next-project-scheme": mode,
      "--next-project-duration": (tokens.motion === "off" ? 0 : tokens.duration) + "ms",
      "--next-project-lift": tokens.motion === "lift" ? "-4px" : "0px",
    };
  }

  function themeSheet(theme, selector) {
    function block(mode) {
      const cssVariables = Object.entries(variables(theme, mode)).map(([key, value]) => "  " + key + ": " + value + ";");
      return selector + " {\n  color-scheme: " + mode + ";\n" + cssVariables.join("\n") + "\n}";
    }
    const reduced = "@media (prefers-reduced-motion: reduce) {\n  " + selector + " { --next-project-duration: 0ms; --next-project-lift: 0px; }\n}";
    if (theme.mode !== "system") return block(theme.mode) + "\n" + reduced;
    return block("light") + "\n@media (prefers-color-scheme: dark) {\n" +
      block("dark").split("\n").map(line => "  " + line).join("\n") + "\n}\n" + reduced;
  }

  const css = value => themeSheet(normalize(value), ".next-project-theme");

  // The Forma adapter also recognizes existing drafts from the catalog.
  const projectHead = /^(\s*(?:<!doctype html\s*>\s*)?<html\b[^<>]*>\s*<head\b[^<>]*>(\s*<!-- gitmapp-project-theme:v1 -->)?)(\n<style data-gm-next-project-theme>[^<]*<\/style>)?/i;
  const formaSignature = /^\s*<meta charset="utf-8">\s*<meta name="viewport" content="width=device-width,initial-scale=1">\s*<title>Forma Mağaza<\/title>\s*<!-- Gitmapp hazır şablonu · Özgün e-ticaret UI kiti -->/;
  const projectRoot = "html:root:has(> head > style[data-gm-next-project-theme])";
  const formaStyles = `
${projectRoot} {
  --pr: var(--next-project-accent); --ac: var(--next-project-accent);
  --bg: var(--next-project-background); --sf: var(--next-project-surface);
  --sf2: color-mix(in srgb, var(--sf) 92%, var(--pr));
  --tx: var(--next-project-text); --tx2: var(--next-project-muted);
  --ln: var(--next-project-border); --r: var(--next-project-radius);
  --gm-pr: var(--pr); --gm-ac: var(--ac);
  color-scheme: var(--next-project-scheme);
  color: var(--tx); background: var(--bg); font-family: var(--next-project-font);
}
${projectRoot} :is(body, header, footer, form) { color: var(--tx); background-color: transparent; }
${projectRoot} :is(button, input, select, textarea) { background-color: var(--sf); color: var(--tx); border-color: var(--ln); }
${projectRoot} :is(.lead, .lede, .low) { color: var(--tx2); }
${projectRoot} :is(header h1, h2, h3) { font-family: var(--next-project-font); font-weight: var(--next-project-heading-weight); }
${projectRoot} :is(.box, .product) { border-radius: var(--r); box-shadow: var(--next-project-shadow); }
${projectRoot} .grid { gap: var(--next-project-space); }
${projectRoot} :is(button[aria-current="true"], .primary) { background: var(--pr); color: var(--next-project-on-accent); }
${projectRoot} :is(button, .product img) { transition-duration: var(--next-project-duration); }
${projectRoot} #gm-template-mode { display: none; }
`;
  function projectTheme(source) {
    const match = typeof source === "string" ? projectHead.exec(source) : null;
    if (!match) return null;
    if (match[2]) return { kind: "tokens", applied: !!match[3] };
    if (formaSignature.test(source.slice(match[0].length))) return { kind: "forma", applied: !!match[3] };
    return null;
  }

  function writeProjectTheme(source, value) {
    const project = projectTheme(source);
    if (!project) return null;
    const adapter = project.kind === "forma" ? formaStyles : "";
    const sheet = value === null ? "" : "\n<style data-gm-next-project-theme>\n" + themeSheet(normalize(value), projectRoot) + adapter + "\n</style>";
    return source.replace(projectHead, (_, head) => head + sheet);
  }

  function brief(theme, name, button, existing = false) {
    const { tokens } = theme;
    return [
      existing
        ? "Açık projemin görünümünü şu tasarım yönüne uyarla: " + name + ". Mevcut kullanıcı akışlarını, verileri ve içerikleri koru."
        : "Projem için şu tasarım yönünü kullan: " + name + ". Önce projenin amacı ve ekranları konusunda benimle netleş.",
      "Yüzey: " + tokens.finish + ". Yerleşim: " + tokens.layout + ". Birincil düğme karakteri: " + button + ".",
      "Bu değişkenleri projenin bileşenlerine bağla. Türkçe arayüzü, klavye odağını, kontrastı ve azaltılmış hareket tercihini koru.",
      "Bileşenler bu değişkenleri kullandığında HTML köküne next-project-theme sınıfı ver ve <head> açılışından hemen sonra <!-- gitmapp-project-theme:v1 --> işaretini koy. Böylece Stüdyo gelecekte temayı doğrudan uygulayabilir.",
      css(theme),
    ].join("\n");
  }

  const engine = Object.freeze({ presets, colors: Object.freeze(colors.map(Object.freeze)), normalize, combine, ratio, variables, css, brief, projectTheme, writeProjectTheme });
  if (typeof module === "object" && module.exports) module.exports = engine;
  else root.GitmappNextDesign = engine;
})(globalThis);
