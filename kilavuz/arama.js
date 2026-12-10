/* Gitmapp Kullanım Kılavuzu v6.94.0 — Tema eşitleme, anlık arama, kategori filtresi ve aktif bölüm takibi */
(function () {
  const root = document.documentElement;
  const themeBtn = document.getElementById("kv-theme-btn");
  const tocNav = document.getElementById("konular");
  const tocToggle = document.getElementById("kv-toc-toggle");
  const input = document.getElementById("konu-ara");
  const status = document.getElementById("sonuc");
  const catButtons = [...document.querySelectorAll(".kv-cat-btn")];
  const sections = [...document.querySelectorAll("main section[data-cat]")];
  const groups = [...document.querySelectorAll("#konular ul")];

  function resolveInitialTheme() {
    try {
      const saved = localStorage.getItem("gms_kilavuzTheme");
      if (saved === "light" || saved === "dark") return saved;
      const appPref = localStorage.getItem("gms_workspaceAppearance");
      if (appPref === "light" || appPref === "dark") return appPref;
    } catch {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }

  function applyTheme(mode) {
    root.setAttribute("data-theme", mode);
    if (themeBtn) {
      themeBtn.textContent = mode === "light" ? "Koyu tema" : "Açık tema";
      themeBtn.setAttribute("aria-pressed", String(mode === "dark"));
    }
  }

  applyTheme(resolveInitialTheme());

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(next);
      try { localStorage.setItem("gms_kilavuzTheme", next); } catch {}
    });
  }

  if (tocToggle && tocNav) {
    const syncTocState = () => {
      const collapsed = tocNav.classList.contains("is-collapsed");
      tocToggle.setAttribute("aria-expanded", String(!collapsed));
      tocToggle.textContent = collapsed ? "İçindekiler" : "Listeyi gizle";
    };
    if (window.innerWidth <= 980) tocNav.classList.add("is-collapsed");
    syncTocState();
    tocToggle.addEventListener("click", () => {
      tocNav.classList.toggle("is-collapsed");
      syncTocState();
    });
  }

  const normalize = value =>
    String(value || "")
      .toLocaleLowerCase("tr")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("ı", "i");

  const entries = groups.flatMap(group => {
    const cat = group.dataset.cat || "";
    return [...group.children].map(item => {
      const link = item.querySelector("a");
      const id = link ? link.hash.slice(1) : "";
      const article = id ? document.getElementById(id) : null;
      return {
        item,
        link,
        article,
        cat,
        text: normalize((article ? article.textContent : "") + " " + (link ? link.textContent : ""))
      };
    });
  });

  let activeCat = "all";

  function applyFilters() {
    const words = normalize(input ? input.value : "").trim().split(/\s+/).filter(Boolean);
    let count = 0;

    for (const entry of entries) {
      const catOk = activeCat === "all" || entry.cat === activeCat;
      const qOk = !words.length || words.every(word => entry.text.includes(word));
      const visible = catOk && qOk;
      entry.item.hidden = !visible;
      if (entry.article) entry.article.hidden = !visible;
      if (visible) count++;
    }

    for (const group of groups) {
      group.hidden = !group.querySelector("li:not([hidden])");
      if (group.previousElementSibling) group.previousElementSibling.hidden = group.hidden;
    }

    for (const sec of sections) {
      sec.hidden = !sec.querySelector("article:not([hidden])");
    }

    if (status) {
      status.textContent = words.length || activeCat !== "all"
        ? (count ? count + " konu gösteriliyor." : "Eşleşen konu bulunamadı. Başka bir kelime dene.")
        : "";
    }
  }

  catButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.cat || "all";
      catButtons.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      applyFilters();
    });
  });

  const aramaBox = document.getElementById("arama");
  if (aramaBox) aramaBox.hidden = false;
  if (input) input.addEventListener("input", applyFilters);

  // Aktif başlığı kaydırırken sol içindekilerde vurgula
  if ("IntersectionObserver" in window) {
    const linkById = new Map(entries.filter(e => e.article && e.link).map(e => [e.article.id, e.link]));
    let currentLink = null;
    const observer = new IntersectionObserver(
      ioEntries => {
        const hit = ioEntries.find(e => e.isIntersecting);
        if (!hit) return;
        const nextLink = linkById.get(hit.target.id);
        if (!nextLink || nextLink === currentLink) return;
        if (currentLink) currentLink.removeAttribute("aria-current");
        nextLink.setAttribute("aria-current", "location");
        currentLink = nextLink;
      },
      { rootMargin: "-18% 0px -70% 0px", threshold: 0.01 }
    );
    entries.forEach(e => { if (e.article) observer.observe(e.article); });
  }
})();
