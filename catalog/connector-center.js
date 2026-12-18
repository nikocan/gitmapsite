/*
 * Bağlantılar: the host owns authentication, credentials and provider actions.
 *
 * const ConnectorCenter = GM_CONNECTOR_CENTER({ React, Icon });
 * Props:
 *   accountKey, signedIn, refreshKey?
 *   loadConnectors({ fresh, provider?, signal }) -> { items, checkedAt?, cached? }
 *   onAction({ connector, action }) -> Promise<void | { refresh?: boolean }>
 *   onPrompt(prompt, { connectorId, capabilityId }), onSignIn()
 *   onOpenIntegrations(), onManageCustom?(), onEvent?(name, nonPersonalMetadata)
 *
 * Resolving onAction never marks an account connected. Returning refresh:false
 * lets the host finish an OAuth or settings dialog and then change refreshKey.
 */
(function (root) {
  "use strict";

  const PROVIDERS = Object.freeze([
    { id: "github", name: "GitHub", category: "development", icon: "github", description: "Depolarını projelerine getir; kod ve yayın akışını birlikte yönet." },
    { id: "canva", name: "Canva", category: "creative", monogram: "C", description: "Tasarım oluştur, çalışmalarını dışa aktar ve projende kullan." },
    { id: "google", name: "Google", category: "productivity", monogram: "G", description: "Google ile giriş yaptığın hesabı yönet." },
    { id: "hostinger", name: "Hostinger", category: "development", icon: "server", description: "Hosting hesabını bağla, aboneliklerini ve alan adı seçeneklerini incele." }
  ]);
  const RETIRED_AI = new Set(["higgsfield","anthropic","gemini","openrouter","lmstudio","ollama","deepseek"]);
  const STATES = Object.freeze({
    connected: { label: "Bağlı", icon: "checkCircle", tone: "ready" },
    linked: { label: "Giriş hesabı", icon: "user", tone: "neutral" },
    disconnected: { label: "Bağlı değil", icon: "plug", tone: "neutral" },
    unconfigured: { label: "Kurulum gerekli", icon: "wrench", tone: "attention" },
    expired: { label: "Yeniden bağla", icon: "key", tone: "attention" },
    limited: { label: "Erişim sınırlı", icon: "lock", tone: "attention" },
    rate_limited: { label: "Daha sonra dene", icon: "clock", tone: "attention" },
    error: { label: "Kontrol edilemedi", icon: "alert", tone: "attention" },
    unknown: { label: "Doğrulanmadı", icon: "help", tone: "neutral" }
  });
  const STATE_ALIASES = Object.freeze({ ok: "connected", not_connected: "disconnected", missing: "disconnected", setup_required: "unconfigured", reauthentication_required: "expired", insufficient_scope: "limited", forbidden: "limited", unavailable: "error" });
  const ACTIONS = new Set(["connect", "reconnect", "retry", "manage", "disconnect", "billing"]);
  const ACTION_LABELS = { connect: "Bağla", reconnect: "Yeniden bağla", retry: "Tekrar dene", manage: "Yönet", disconnect: "Bağlantıyı kes", billing: "Kullanımı yönet" };
  const EFFECTS = Object.freeze({ read: { label: "Okuma", icon: "eye" }, write: { label: "Yazma", icon: "edit" }, charge: { label: "Ücretli işlem", icon: "coins" }, unknown: { label: "İşlem", icon: "plug" } });
  const FILTERS = [["all", "Tümü"], ["connected", "Bağlı"], ["development", "Kod ve yayın"], ["creative", "Tasarım ve medya"], ["productivity", "Hesap ve üretkenlik"]];
  const text = (value, max = 500) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "";
  const fold = value => text(value, 6000).toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
  function timestamp(value) {
    if (value == null || value === "") return null;
    const number = typeof value === "number" ? (value < 1e12 ? value * 1000 : value) : Date.parse(value);
    return Number.isFinite(number) && !Number.isNaN(new Date(number).getTime()) ? new Date(number).toISOString() : null;
  }
  function category(value, fallback) {
    const key = fold(value);
    if (/development|code|hosting|publish|gelistirme|yayin/.test(key)) return "development";
    if (/creative|design|media|tasarim|medya/.test(key)) return "creative";
    if (/productivity|account|workspace|google|verimlilik|hesap/.test(key)) return "productivity";
    return fallback || "other";
  }
  function normalizeConnector(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = text(raw.id, 80);
    if (!id || !/^[a-z0-9][a-z0-9_-]*$/i.test(id)) return null;
    const base = PROVIDERS.find(provider => provider.id === id) || {};
    const incomingStatus = text(raw.status, 60);
    const status = Object.hasOwn(STATES, incomingStatus) ? incomingStatus : Object.hasOwn(STATE_ALIASES, incomingStatus) ? STATE_ALIASES[incomingStatus] : "unknown";
    const account = typeof raw.account === "string" ? text(raw.account, 180) : text(raw.account?.label, 180);
    const scopeList = value => (Array.isArray(value) ? value : []).map(scope => text(scope, 160)).filter(Boolean).slice(0, 30);
    const scopes = {
      requested: scopeList(Array.isArray(raw.scopes) ? raw.scopes : raw.scopes?.requested),
      granted: Array.isArray(raw.scopes?.granted) ? scopeList(raw.scopes.granted) : null,
      verified: raw.scopes?.verified === true
    };
    const capabilities = (Array.isArray(raw.capabilities) ? raw.capabilities : []).slice(0, 30).map(capability => {
      if (!capability || typeof capability !== "object") return null;
      const capabilityId = text(capability.id, 100), label = text(capability.label, 180);
      if (!capabilityId || !label) return null;
      const effect = capability.kind || capability.effect;
      const kind = effect === "charged" ? "charge" : Object.hasOwn(EFFECTS, effect) ? effect : "unknown";
      return { id: capabilityId, label, description: text(capability.description), kind, available: capability.available === true, verified: capability.verified === true, reason: text(capability.reason), prompt: text(capability.prompt, 5000) };
    }).filter(Boolean);
    const actions = (Array.isArray(raw.actions) ? raw.actions : []).slice(0, 10).map(action => {
      if (!action || !ACTIONS.has(action.id)) return null;
      return { id: action.id, label: text(action.label, 100) || ACTION_LABELS[action.id], kind: text(action.kind, 30), target: text(action.target, 2000), method: text(action.method, 10), enabled: action.enabled !== false && action.disabled !== true, reason: text(action.reason) };
    }).filter(Boolean);
    return {
      id, name: text(raw.name, 100) || base.name || id, description: text(raw.description) || base.description || "Bu hizmetin erişimini ve kullanılabilir işlerini incele.",
      category: category(raw.category, base.category), icon: base.icon || "plug", monogram: base.monogram || "", status,
      configured: raw.configured === true, connected: raw.connected === true, account: account || null,
      authType: text(raw.authType, 40), message: text(raw.message || raw.detail || raw.reason),
      limitation: text(raw.limitation, 1200), scopes,
      checkedAt: timestamp(raw.checkedAt), verifiedAt: timestamp(raw.verifiedAt), capabilities, actions
    };
  }
  function normalizeCatalog(payload) {
    const incoming = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.connectors) ? payload.connectors : null;
    if (!incoming) throw new Error("Bağlantı bilgileri okunamadı.");
    const seen = new Set();
    const supported = incoming.filter(item => !RETIRED_AI.has(item?.id));
    const items = supported.map(normalizeConnector).filter(item => item && !seen.has(item.id) && seen.add(item.id));
    if (supported.length && !items.length) throw new Error("Bağlantı bilgileri okunamadı.");
    return { items, checkedAt: timestamp(payload.checkedAt), cached: payload.cached === true };
  }
  function matches(connector, query, filter) {
    if (filter === "connected" && connector.status !== "connected") return false;
    if (filter !== "all" && filter !== "connected" && connector.category !== filter) return false;
    const needle = fold(query);
    return !needle || fold([connector.name, connector.description, ...connector.capabilities.map(capability => capability.label)].join(" ")).includes(needle);
  }
  function loadError(error) {
    const status = Number(error?.status) || 0;
    if (status === 401) return { status, message: "Oturumun süresi dolmuş. Bağlantılarını görmek için yeniden giriş yap." };
    if (status === 403) return { status, message: "Bu hesaptaki bağlantıları görüntüleme iznin yok. Hesabını kontrol et." };
    if (status === 429) return { status, message: "Çok sık kontrol yapıldı. Biraz bekleyip yeniden dene." };
    return { status, message: "Bağlantı bilgileri alınamadı. İnternet bağlantını kontrol edip yeniden dene." };
  }
  const emptySnapshot = scope => ({ scope, items: null, checkedAt: null, cached: false, loading: false, error: null });

  // The request generation is checked as well as AbortSignal: some hosts and
  // cached responses cannot abort an already-completed provider request.
  function createCatalogResource({ load, onChange }) {
    let scope = "", generation = 0, controller = null, disposed = false;
    let snapshot = emptySnapshot(scope);
    const publish = next => { snapshot = next; onChange?.(next); };
    return {
      setScope(next) {
        if (disposed || next === scope) return;
        generation++; controller?.abort(); scope = next;
        publish(emptySnapshot(scope));
      },
      async refresh({ fresh = false, provider } = {}) {
        if (disposed || !scope) return null;
        controller?.abort(); controller = new AbortController();
        const request = ++generation, requestScope = scope;
        const current = () => !disposed && request === generation && requestScope === scope;
        publish({ ...snapshot, loading: true, error: null });
        try {
          const payload = await load({ fresh, ...(provider ? { provider } : {}), signal: controller.signal });
          if (!current()) return null;
          const normalized = normalizeCatalog(payload);
          publish({ scope, ...normalized, loading: false, error: null });
          return snapshot;
        } catch (error) {
          if (!current()) return null;
          publish({ ...snapshot, loading: false, error: loadError(error) });
          return null;
        }
      },
      getSnapshot() { return snapshot; },
      dispose() { disposed = true; generation++; controller?.abort(); }
    };
  }

  root.GM_CONNECTOR_MODEL = Object.freeze({ normalizeConnector, normalizeCatalog, matches, createCatalogResource });
  root.GM_CONNECTOR_CENTER = function createConnectorCenter({ React, Icon }) {
    const h = React.createElement;
    const { useEffect, useRef, useState, useId } = React;
    const icon = (name, size = 18) => Icon ? h(Icon, { n: name, s: size }) : null;
    const button = (label, onClick, options = {}) => {
      const { symbol, primary, quiet, ...attrs } = options;
      return h("button", { type: "button", className: "gcc-button" + (primary ? " gcc-button-primary" : "") + (quiet ? " gcc-button-quiet" : ""), onClick, ...attrs }, symbol && icon(symbol), h("span", null, label));
    };
    const brand = (item, large = false) => h("span", { className: "gcc-brand" + (large ? " gcc-brand-large" : "") + (item.id === "canva" ? " gcc-brand-canva" : ""), "aria-hidden": true }, item.monogram || icon(item.icon, large ? 28 : 24));
    const statusBadge = (item, loading = false) => {
      const state = loading ? { icon: "clock", label: "Kontrol ediliyor", tone: "neutral" } : STATES[item.status];
      return h("span", { className: "gcc-status gcc-status-" + state.tone }, icon(state.icon, 14), state.label);
    };
    function timeLabel(value) {
      if (!value) return "";
      return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
    }

    return function ConnectorCenter(props) {
      const { accountKey, signedIn = false, refreshKey, onSignIn, onOpenIntegrations, onManageCustom } = props;
      const scope = signedIn && accountKey != null ? String(accountKey) : "";
      const [snapshot, setSnapshot] = useState(() => emptySnapshot(scope));
      const [inspected,inspect]=useState(""),[pane,setPane]=useState("general");
      const [query, setQuery] = useState(""), [filter, setFilter] = useState("all");
      const [selection, setSelection] = useState(null), [actionState, setActionState] = useState(null);
      const callbacks = useRef(props), currentScope = useRef(scope), resource = useRef(null), actionTicket = useRef(0), pendingAction = useRef(null);
      const dialog = useRef(null), returnFocus = useRef(null), input = useRef(null), refreshRevision = useRef(refreshKey);
      const initialSelection = useRef(null);
      const uid = useId();
      callbacks.current = props; currentScope.current = scope;
      const state = snapshot.scope === scope ? snapshot : emptySnapshot(scope);
      const items = state.items || PROVIDERS.map(provider => normalizeConnector(provider));
      const hasData = state.items !== null;
      const selected = selection?.scope === scope ? items.find(item => item.id === selection.id) : null;
      const currentAction = actionState?.scope === scope ? actionState : null;
      const filtered = items.filter(item => matches(item, query, filter));
      const active=filtered.find(x=>x.id===inspected)||filtered[0];
      const connectedCount = items.filter(item => item.status === "connected").length;
      const emit = (name, metadata = {}) => { try { callbacks.current.onEvent?.(name, metadata); } catch { /* Analytics must not break a connection flow. */ } };

      useEffect(() => {
        let alive = true;
        actionTicket.current++; pendingAction.current = null;
        setSelection(null); setActionState(null); setQuery(""); setFilter("all");
        const model = createCatalogResource({
          load: options => {
            if (typeof callbacks.current.loadConnectors !== "function") throw new Error("Bağlantı hizmeti kullanılamıyor.");
            return callbacks.current.loadConnectors(options);
          },
          onChange: next => { if (alive && currentScope.current === next.scope) setSnapshot(next); }
        });
        resource.current = model; model.setScope(scope);
        if (scope) model.refresh();
        else setSnapshot(emptySnapshot(scope));
        emit("connector_center_opened", { signedIn: !!scope });
        return () => { alive = false; actionTicket.current++; pendingAction.current = null; model.dispose(); if (resource.current === model) resource.current = null; };
      }, [scope]);

      useEffect(() => {
        if (refreshRevision.current === refreshKey) return;
        refreshRevision.current = refreshKey;
        if (scope) resource.current?.refresh({ fresh: true });
      }, [refreshKey, scope]);

      // The contextual menu may open one provider. Wait for this account's
      // catalog; refreshing or closing details must not repeatedly reopen it.
      useEffect(() => {
        const provider = text(props.initialProvider, 80);
        if (!scope || !provider || state.items === null || !items.some(item => item.id === provider)) return;
        if (initialSelection.current?.scope === scope && initialSelection.current?.provider === provider && initialSelection.current?.request === props.providerRequest) return;
        initialSelection.current = { scope, provider, request: props.providerRequest };
        returnFocus.current = null;
        setSelection({ id: provider, scope });
      }, [scope, props.initialProvider, props.providerRequest, state.items]);

      useEffect(() => {
        const node = dialog.current;
        if (!selected || !node) return;
        if (!node.open) node.showModal();
        const previous = returnFocus.current;
        return () => {
          if (node.open) node.close();
          if (returnFocus.current === previous && previous?.isConnected) previous.focus({ preventScroll: true });
        };
      }, [selected?.id, scope, selection?.attempt]);

      function openDetails(item, event) {
        if (currentScope.current !== scope) return;
        returnFocus.current = event.currentTarget;
        setSelection({ id: item.id, scope });
        emit("connector_details_opened", { connectorId: item.id, status: item.status });
      }
      function closeDetails({ handoff = false } = {}) {
        // Close synchronously before the host can open its own settings sheet.
        if (handoff) returnFocus.current = null;
        if (dialog.current?.open) dialog.current.close();
        setSelection(null);
      }
      function refresh(provider) {
        if (!scope || currentScope.current !== scope) return;
        emit("connector_check_requested", { ...(provider ? { connectorId: provider } : {}) });
        return resource.current?.refresh({ fresh: true, provider });
      }
      function failedHandoff(item, ticket, focus) {
        returnFocus.current = focus;
        setSelection({ id: item.id, scope, attempt: ticket });
        setActionState({ scope, busy: false, connectorId: item.id, message: "İstek çalışma alanına aktarılamadı. Açık işini kontrol edip yeniden dene." });
        emit("connector_handoff_failed", { connectorId: item.id });
      }
      async function perform(item, action) {
        if (!action.enabled || pendingAction.current || !scope || currentScope.current !== scope) return;
        if (action.id === "retry") { await refresh(item.id); return; }
        if (typeof callbacks.current.onAction !== "function") return;
        const ticket = ++actionTicket.current, requestScope = scope, focus = returnFocus.current;
        pendingAction.current = ticket;
        setActionState({ scope, busy: true, connectorId: item.id, actionId: action.id, message: "" });
        closeDetails({ handoff: true });
        emit("connector_action_requested", { connectorId: item.id, action: action.id });
        try {
          const outcome = await callbacks.current.onAction({ connector: item, action });
          if (ticket !== actionTicket.current || currentScope.current !== requestScope) return;
          if (outcome === false) { failedHandoff(item, ticket, focus); return; }
          setActionState(null);
          if (outcome?.refresh !== false) await refresh(item.id);
        } catch (error) {
          if (ticket !== actionTicket.current || currentScope.current !== requestScope) return;
          setActionState({ scope, busy: false, connectorId: item.id, actionId: action.id, message: text(error?.message, 400) || "İşlem tamamlanamadı. Bağlantı ayarlarını kontrol edip yeniden dene." });
          emit("connector_action_failed", { connectorId: item.id, action: action.id });
        } finally { if (pendingAction.current === ticket) pendingAction.current = null; }
      }
      async function useCapability(item, capability) {
        if (!capability.available || !capability.prompt || !callbacks.current.onPrompt || pendingAction.current || !scope || currentScope.current !== scope) return;
        const ticket = ++actionTicket.current, requestScope = scope, focus = returnFocus.current;
        pendingAction.current = ticket;
        setActionState(null);
        closeDetails({ handoff: true });
        try {
          const outcome = await callbacks.current.onPrompt(capability.prompt, { connectorId: item.id, capabilityId: capability.id });
          if (ticket !== actionTicket.current || currentScope.current !== requestScope) return;
          if (outcome === false) { failedHandoff(item, ticket, focus); return; }
          emit("connector_prompt_prepared", { connectorId: item.id, capabilityId: capability.id });
        } catch (error) {
          if (ticket === actionTicket.current && currentScope.current === requestScope) setActionState({ scope, busy: false, connectorId: item.id, message: text(error?.message, 400) || "Sohbet açılamadı. Yeniden dene." });
        } finally { if (pendingAction.current === ticket) pendingAction.current = null; }
      }
      function capabilityRow(item, capability) {
        const effect = EFFECTS[capability.kind];
        const opensWorkspace = item.id === "canva" || item.id === "higgsfield";
        const taskLabel = opensWorkspace ? "Çalışma alanında aç" : "Sohbete taşı";
        return h("li", { key: capability.id, className: "gcc-capability" },
          h("div", { className: "gcc-capability-title" }, h("strong", null, capability.label), h("span", { className: "gcc-effect" }, icon(effect.icon, 14), effect.label)),
          capability.description && h("p", null, capability.description),
          capability.available ? h("div", { className: "gcc-capability-bottom" }, h("span", { className: "gcc-availability" + (capability.verified ? " gcc-availability-verified" : "") }, icon(capability.verified ? "check" : "info", 14), capability.verified ? "Erişim doğrulandı" : "Erişim doğrulanmadı"), capability.prompt && props.onPrompt && button(taskLabel, () => useCapability(item, capability), { quiet: true, symbol: "arrowUp", "aria-label": opensWorkspace ? capability.label + ": " + taskLabel : capability.label + " isteğini sohbete taşı", disabled: !!currentAction?.busy || !scope })) : h("p", { className: "gcc-capability-reason" }, icon("lock", 14), capability.reason || "Bu iş için bağlantı ve erişim ayarlarını tamamla."),
          capability.available && capability.reason && h("p", { className: "gcc-capability-reason" }, icon("info", 14), capability.reason)
        );
      }
      function card(item) {
        const preview = item.capabilities.filter(capability => capability.available).slice(0, 2);
        return h("li", { key: item.id }, h("button", { type: "button", className: "gcc-card", "data-brand":item.id, "aria-pressed":active?.id===item.id, "data-category": item.category, onClick: event => {
          if(!window.matchMedia?.("(min-width: 1000px)").matches || active?.id===item.id) openDetails(item,event);
          else {inspect(item.id);setPane("general")}
        }, "aria-label": item.name + " bağlantısını incele", "aria-describedby": uid + "-" + item.id + "-status" },
          h("span", { className: "gcc-card-top" }, brand(item), h("span", { className: "gcc-card-title" }, h("strong", null, item.name), h("span", null, ({ development: "Kod ve yayın", creative: "Tasarım ve medya", productivity: "Hesap ve üretkenlik" })[item.category] || "Bağlantı")), icon("chevRight", 18)),
          h("span", { className: "gcc-card-description" }, item.description),
          h("span", { className: "gcc-card-capabilities" }, preview.length ? preview.map(capability => h("span", { key: capability.id }, icon(EFFECTS[capability.kind].icon, 13), capability.label)) : h("span", null, hasData ? item.status === "linked" ? "Yalnız hesap girişi" : "Erişim ve kurulumu incele" : "Bağlantı ayrıntıları")),
          h("span", { className: "gcc-card-bottom", id: uid + "-" + item.id + "-status" }, statusBadge(item, !hasData && state.loading), item.account && h("span", { className: "gcc-card-account", title: item.account }, item.account))
        ));
      }

      const selectedActions = selected?.actions || [];
      const preferredAction = ["connected", "linked"].includes(selected?.status) ? "manage" : ["error", "rate_limited", "unknown"].includes(selected?.status) ? "retry" : selected?.connected ? "reconnect" : "connect";
      const primaryAction = selectedActions.find(action => action.enabled && action.id === preferredAction) || selectedActions.find(action => action.enabled && action.id !== "disconnect" && action.id !== "billing");
      const orderedActions = primaryAction ? [primaryAction, ...selectedActions.filter(action => action !== primaryAction)] : selectedActions;
      return h("section", { className: "gm-connector-center", "aria-labelledby": uid + "-title" },
        h("header", { className: "gcc-heading" },
          h("div", null, h("h1", { id: uid + "-title" }, "Bağlantılar"), h("p", { className: "gcc-intro" }, "Hesaplarını bağla ve hangi araçları kullanabildiğini gör.")),
          scope && button(state.loading ? "Kontrol ediliyor" : "Durumu yenile", () => refresh(), { symbol: "refresh", disabled: state.loading || !!currentAction?.busy })
        ),
        h("div", { className: "gcc-summary", "aria-live": "polite" },
          h("span", null, icon("plug", 16), hasData ? connectedCount + " doğrulanmış bağlantı" : scope ? "Bağlantı durumu kontrol edildiğinde burada görünür." : "Araçlarını keşfet, hesabından bağla."),
          state.checkedAt && h("span", { className: "gcc-checked" }, (state.error ? "Son alınan bilgi · " : "Son kontrol · "), h("time", { dateTime: state.checkedAt }, timeLabel(state.checkedAt)))
        ),
        !scope && h("div", { className: "gcc-notice" }, icon("user", 20), h("div", null, h("strong", null, "Bağlantıların hesabına ait"), h("p", null, signedIn ? "Hesap bilgilerin hazırlanıyor. Biraz sonra yeniden kontrol et." : "Bağlantılarını görmek ve yönetmek için giriş yap.")), !signedIn && onSignIn && button("Giriş yap", onSignIn, { primary: true })),
        state.error && h("div", { className: "gcc-notice gcc-notice-error", role: "alert" }, icon("alert", 20), h("div", null, h("strong", null, "Durum yenilenemedi"), h("p", null, state.error.message), hasData && h("p", { className: "gcc-stale" }, "Son alınan bilgiler gösteriliyor; bağlantı durumu değişmiş olabilir.")), state.error.status === 401 && onSignIn ? button("Giriş yap", onSignIn) : button("Tekrar dene", () => refresh(), { disabled: state.loading, symbol: "refresh" })),
        currentAction?.message && h("div", { className: "gcc-notice gcc-notice-error", role: "alert" }, icon("alert", 20), h("div", null, h("strong", null, "İşlem tamamlanamadı"), h("p", null, currentAction.message)), button("Kapat", () => setActionState(null), { quiet: true })),
        currentAction?.busy && h("p", { className: "gcc-action-progress", role: "status" }, icon("clock", 16), "Bağlantı işlemi açılıyor…"),
        h("div", { className: "gcc-directory-controls" },
          h("label", { className: "gcc-search" }, icon("search", 18), h("span", { className: "gcc-sr-only" }, "Bağlantılarda ara"), h("input", { ref: input, type: "search", value: query, placeholder: "Araç veya yapabileceğin bir işi ara", onChange: event => setQuery(event.target.value), autoComplete: "off", spellCheck: false, "aria-controls": uid + "-directory" }), query && h("button", { type: "button", "aria-label": "Aramayı temizle", onClick: () => { setQuery(""); input.current?.focus(); } }, icon("x", 16))),
          h("div", { className: "gcc-filters", role: "group", "aria-label": "Bağlantı filtresi" }, FILTERS.map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": filter === id, onClick: () => { setFilter(id); emit("connector_directory_filtered", { filter: id }); } }, label, id === "connected" && hasData && h("span", { className: "gcc-filter-count" }, connectedCount))))
        ),
        h("div", { className: "gcc-directory-meta", role: "status" }, query || filter !== "all" ? filtered.length + " bağlantı bulundu" : "Hesaplar ve araçlar"),
        h("div",{className:"pr-split pr-connect"},
        h("ul", { id: uid + "-directory", className: "gcc-directory", "aria-busy": state.loading }, filtered.map(card)),
        active&&h("aside",{className:"pr-side","data-brand":active.id,"aria-label":"Bağlantı özeti"},
          h("div",{className:"pr-line"},brand(active,true),h("strong",null,active.name),statusBadge(active,!hasData&&state.loading)),
          h("div",{className:"pr-tabs"},[["general","Genel"],["access","İzinler"],["use","Kullanım"]].map(([k,t])=>h("button",{type:"button",key:k,"aria-pressed":pane===k,onClick:()=>setPane(k)},t))),
          pane==="general"?h("p",null,active.message||active.description):pane==="access"?h("div",null,
            h("h3",null,active.scopes.verified?"Doğrulanan izinler":"İstenen izinler"),
            (active.scopes.verified?active.scopes.granted:active.scopes.requested)?.length?
            h("ul",null,(active.scopes.verified?active.scopes.granted:active.scopes.requested).map(x=>h("li",{key:x},x))):h("p",null,"İzin bilgisi yok.")):
            active.capabilities.length?active.capabilities.map(c=>h("p",{key:c.id},c.label||c.name||c.id," · ",c.available?"Kullanılabilir":"Erişim gerekli")):h("p",null,"Kullanım bilgisi yok."),
          h("button",{type:"button",className:"pr-primary",onClick:e=>openDetails(active,e)},"Bağlantıyı yönet →"))),
        !filtered.length && h("div", { className: "gcc-empty" }, icon(filter === "connected" ? "plug" : "search", 28), h("h2", null, filter === "connected" && !query ? "Henüz doğrulanmış bağlantın yok" : "Bu aramayla bir bağlantı bulunamadı"), h("p", null, filter === "connected" && !query ? "Tüm araçları açıp kullanmak istediğin hizmetin erişimini inceleyebilirsin." : "Araç adıyla tekrar ara veya farklı bir filtre seç."), button("Tümünü göster", () => { setQuery(""); setFilter("all"); }, { quiet: true })),
        (onOpenIntegrations || onManageCustom) && h("section", { className: "gcc-integrations", "aria-labelledby": uid + "-integrations" }, h("span", { className: "gcc-integrations-icon", "aria-hidden": true }, icon("puzzle", 24)), h("div", null, h("h2", { id: uid + "-integrations" }, "Uygulamana daha fazlasını ekle"), h("p", null, "Ödeme, randevu, mesajlaşma ve veri servislerini uygulama eklentilerinde bul.")), h("div", { className: "gcc-integrations-actions" }, onOpenIntegrations && button("Eklentileri aç", onOpenIntegrations, { symbol: "arrowRight" }), onManageCustom && button("Özel bağlantılar", onManageCustom, { quiet: true }))),
        h("p", { className: "gcc-footnote" }, icon("info", 15), "Bağlantı açıldığında yalnız izin verdiğin işler kullanılabilir. Her aracın erişimini ayrıntılarından inceleyebilirsin."),
        h("dialog", { ref: dialog, className: "gcc-dialog", "aria-labelledby": uid + "-detail-title", "aria-describedby": uid + "-detail-description", onCancel: event => { event.preventDefault(); closeDetails(); }, onClick: event => { if (event.target === dialog.current) { const box = dialog.current.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeDetails(); } } },
          selected && h(React.Fragment, null,
            h("header", { className: "gcc-dialog-heading" }, brand(selected, true), h("div", null, h("h2", { id: uid + "-detail-title" }, selected.name), statusBadge(selected, !hasData && state.loading)), h("button", { type: "button", className: "gcc-close", "aria-label": "Bağlantı ayrıntılarını kapat", onClick: closeDetails, autoFocus: true }, icon("x", 20))),
            h("div", { className: "gcc-dialog-body" },
              h("p", { id: uid + "-detail-description", className: "gcc-detail-description" }, selected.description),
              state.loading && h("p", { className: "gcc-action-progress", role: "status" }, icon("clock", 16), "Bağlantı durumu kontrol ediliyor…"),
              state.error && h("div", { className: "gcc-notice gcc-notice-error", role: "alert" }, icon("alert", 20), h("div", null, h("strong", null, "Durum yenilenemedi"), h("p", null, state.error.message), hasData && h("p", { className: "gcc-stale" }, "Son alınan bilgiler gösteriliyor.")), state.error.status === 401 && onSignIn ? button("Giriş yap", () => { closeDetails({ handoff: true }); onSignIn(); }) : button("Tekrar dene", () => refresh(selected.id), { disabled: state.loading, symbol: "refresh" })),
              currentAction?.message && currentAction.connectorId === selected.id && h("div", { className: "gcc-notice gcc-notice-error", role: "alert" }, icon("alert", 20), h("div", null, h("strong", null, "İşlem tamamlanamadı"), h("p", null, currentAction.message))),
              h("section", { className: "gcc-detail-status", "aria-label": "Hesap ve erişim durumu" },
                selected.account && h("dl", { className: "gcc-account" }, h("dt", null, selected.status === "linked" ? "Giriş hesabı" : "Hesap"), h("dd", null, selected.account)),
                h("p", null, selected.message || (!scope ? "Bu bağlantının durumunu görmek için hesabına giriş yap." : !hasData ? "Bağlantı bilgisi henüz alınamadı. Durumu yenileyerek yeniden kontrol et." : selected.status === "unknown" && selected.connected ? "Bağlantı bilgisi kayıtlı. Hizmete erişim henüz doğrulanmadı." : "Kullanılabilir işleri ve bağlantı seçeneklerini aşağıda incele.")),
                selected.verifiedAt && h("p", { className: "gcc-detail-time" }, "Son doğrulama · ", h("time", { dateTime: selected.verifiedAt }, timeLabel(selected.verifiedAt))),
                !selected.verifiedAt && selected.checkedAt && h("p", { className: "gcc-detail-time" }, "Son kontrol · ", h("time", { dateTime: selected.checkedAt }, timeLabel(selected.checkedAt))),
                selected.limitation && h("p", { className: "gcc-limitation" }, icon("info", 16), selected.limitation),
                selected.status === "linked" && !selected.limitation && h("p", { className: "gcc-limitation" }, icon("info", 16), "Bu bağlantı yalnız hesap girişi içindir. Google Drive, Gmail ve Takvim erişimi sağlamaz.")
              ),
              h("section", { className: "gcc-capabilities", "aria-labelledby": uid + "-capabilities" }, h("h3", { id: uid + "-capabilities" }, "Bu bağlantıyla yapabileceklerin"), selected.capabilities.length ? h("ul", null, selected.capabilities.map(capability => capabilityRow(selected, capability))) : h("p", { className: "gcc-capabilities-empty" }, hasData ? "Bu bağlantı için kullanılabilir iş bildirilmedi. Kurulum ve erişim seçeneklerini kontrol et." : "Hesabına ait erişim bilgileri alındığında burada listelenir.")),
              selected.capabilities.some(capability => capability.kind === "charge") && h("p", { className: "gcc-cost-note" }, icon("coins", 16), "Ücretli işler sağlayıcı kredisi veya kullanım ücreti gerektirebilir. Maliyet, seçtiğin hizmete ve işe göre değişir."),
              (selected.scopes.requested.length > 0 || selected.scopes.granted?.length > 0) && h("details", { className: "gcc-permissions" },
                h("summary", null, "Erişim izinleri", icon("chevDown", 16)),
                h("p", null, selected.scopes.verified && selected.scopes.granted ? "Doğrulanan izinler:" : "Bağlantıda istenen izinler. Verilen izinler henüz doğrulanmadı:"),
                h("ul", null, (selected.scopes.verified && selected.scopes.granted ? selected.scopes.granted : selected.scopes.requested).map(permission => h("li", { key: permission }, h("code", null, permission))))
              )
            ),
            h("footer", { className: "gcc-dialog-footer" },
              !scope && onSignIn ? button("Giriş yap", () => { closeDetails({ handoff: true }); onSignIn(); }, { primary: true }) : orderedActions.length ? orderedActions.map(action => button(action.label, () => perform(selected, action), { key: action.id, primary: primaryAction === action, quiet: action.id === "disconnect", symbol: action.id === "retry" ? "refresh" : action.id === "disconnect" ? "link" : action.kind === "external" ? "external" : undefined, disabled: !action.enabled || !!currentAction?.busy || state.loading || (action.id !== "retry" && !props.onAction), title: action.reason || undefined })) : scope && button("Durumu yenile", () => refresh(selected.id), { symbol: "refresh", disabled: state.loading }),
              selectedActions.some(action => !action.enabled && action.reason) && h("p", { className: "gcc-action-reason" }, selectedActions.filter(action => !action.enabled && action.reason).map(action => action.reason).join(" "))
            )
          )
        )
      );
    };
  };
})(typeof window === "undefined" ? globalThis : window);
