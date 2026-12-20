/* Gitmapp route-loader.js (v9.52.9) — Sıfır bağımlılıklı, isteğe bağlı (lazy) CSS/JS yükleyici */
(function (root) {
  "use strict";

  const loadedStyles = new Map();
  const loadedScripts = new Map();
  const bundlePromises = new Map();
  const bundles = Object.create(null);

  function normalizeKey(url) {
    return String(url || "").split(/[?#]/)[0].replace(/^\.\//, "");
  }

  function hasMatchingLink(key) {
    if (typeof document === "undefined" || !document.querySelectorAll) return false;
    const links = document.querySelectorAll('link[rel="stylesheet"][href]');
    for (let i = 0; i < links.length; i++) {
      if (normalizeKey(links[i].getAttribute("href")) === key) return true;
    }
    return false;
  }

  function hasMatchingScript(key) {
    if (typeof document === "undefined" || !document.querySelectorAll) return false;
    const scripts = document.querySelectorAll("script[src]");
    for (let i = 0; i < scripts.length; i++) {
      if (normalizeKey(scripts[i].getAttribute("src")) === key) return true;
    }
    return false;
  }

  function loadStyle(href) {
    const key = normalizeKey(href);
    if (!key) return Promise.resolve();
    if (loadedStyles.has(key)) return loadedStyles.get(key);
    if (hasMatchingLink(key)) {
      const done = Promise.resolve();
      loadedStyles.set(key, done);
      return done;
    }
    const p = new Promise(resolve => {
      if (typeof document === "undefined" || !document.createElement || !document.head) {
        resolve();
        return;
      }
      const el = document.createElement("link");
      el.rel = "stylesheet";
      el.href = href;
      el.dataset.gmLazyStyle = key;
      const finish = () => resolve();
      el.addEventListener("load", finish, { once: true });
      el.addEventListener("error", finish, { once: true });
      document.head.appendChild(el);
    });
    loadedStyles.set(key, p);
    return p;
  }

  function loadScript(src) {
    const key = normalizeKey(src);
    if (!key) return Promise.resolve();
    if (loadedScripts.has(key)) return loadedScripts.get(key);
    if (hasMatchingScript(key)) {
      const done = Promise.resolve();
      loadedScripts.set(key, done);
      return done;
    }
    const p = new Promise((resolve, reject) => {
      if (typeof document === "undefined" || !document.createElement || !document.head) {
        reject(new Error("Betik yüklenemedi: " + src));
        return;
      }
      const el = document.createElement("script");
      el.src = src;
      el.async = false;
      el.dataset.gmLazyScript = key;
      el.addEventListener("load", () => resolve(), { once: true });
      el.addEventListener("error", () => {
        loadedScripts.delete(key);
        if (el.parentNode) el.parentNode.removeChild(el);
        reject(new Error("Betik yüklenemedi: " + src));
      }, { once: true });
      document.head.appendChild(el);
    });
    loadedScripts.set(key, p);
    return p;
  }

  function registerBundles(map) {
    if (!map || typeof map !== "object") return bundles;
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const def = map[k];
      if (!def || typeof def !== "object") continue;
      bundles[k] = {
        css: Array.isArray(def.css) ? def.css.slice() : [],
        js: Array.isArray(def.js) ? def.js.slice() : []
      };
    }
    return bundles;
  }

  function getBundles() {
    const out = {};
    const keys = Object.keys(bundles);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = { css: bundles[k].css.slice(), js: bundles[k].js.slice() };
    }
    return out;
  }

  function loadBundle(name) {
    if (bundlePromises.has(name)) return bundlePromises.get(name);
    const def = bundles[name];
    if (!def) return Promise.resolve();
    const cssTask = Promise.all((def.css || []).map(loadStyle));
    const jsTask = (async () => {
      const list = def.js || [];
      for (let i = 0; i < list.length; i++) {
        await loadScript(list[i]);
      }
    })();
    const combined = Promise.all([cssTask, jsTask]).then(() => undefined);
    bundlePromises.set(name, combined);
    combined.catch(() => {
      bundlePromises.delete(name);
    });
    return combined;
  }

  function prefetch(name) {
    loadBundle(name).catch(() => {});
  }

  function createLazyComponent({ React, html, bundle, resolve, label }) {
    function LazyHost(props) {
      const [Comp, setComp] = React.useState(() => {
        try {
          const found = resolve();
          return found || null;
        } catch {
          return null;
        }
      });
      const [err, setErr] = React.useState("");
      const [attempt, setAttempt] = React.useState(0);

      React.useEffect(() => {
        if (Comp) return;
        let alive = true;
        loadBundle(bundle)
          .then(() => {
            if (!alive) return;
            const found = resolve();
            if (found) setComp(() => found);
            else setErr("Bileşen başlatılamadı.");
          })
          .catch(e => {
            if (!alive) return;
            setErr((e && e.message) || "Modül yüklenemedi.");
          });
        return () => {
          alive = false;
        };
      }, [Comp, attempt]);

      if (Comp) return React.createElement(Comp, props);
      if (err) {
        return html`<div class="blank" role="alert" data-lazy-bundle=${bundle}><p>${err}</p><button type="button" class="btn s" onClick=${() => { setErr(""); setAttempt(a => a + 1); }}>Tekrar dene</button></div>`;
      }
      return html`<div class="blank" role="status" data-lazy-bundle=${bundle}>${label || "Yükleniyor…"}</div>`;
    }
    LazyHost.displayName = "Lazy(" + bundle + ")";
    return React.memo ? React.memo(LazyHost) : LazyHost;
  }

  function _resetForTest() {
    loadedStyles.clear();
    loadedScripts.clear();
    bundlePromises.clear();
    for (const k of Object.keys(bundles)) delete bundles[k];
  }

  const api = {
    normalizeKey,
    loadStyle,
    loadScript,
    registerBundles,
    getBundles,
    loadBundle,
    prefetch,
    createLazyComponent,
    _resetForTest
  };

  root.GMRouteLoader = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
