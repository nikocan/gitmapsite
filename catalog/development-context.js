/* User goals and saved instructions remain separate from generated project data. */
(function (root) {
  "use strict";
  const text = (value, limit) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, limit) : "";
  const messages = state => Array.isArray(state?.msgs) ? state.msgs : [];
  function firstUserGoal(state) {
    const history = messages(state);
    for (let i = 0; i < history.length; i++) {
      const message = history[i];
      if (message?.role !== "user" || message.err || message.kind === "chat") continue;
      // A known conversational exchange is not the initial development brief.
      const following = history[i + 1];
      if (following?.role === "assistant" && following.log?.kind === "chat") continue;
      const value = text(message.content, 2400);
      if (value) return value;
    }
    return "";
  }
  const BOILERPLATE_GOAL_RE = /^(?:Ekli görselin renk paletini|Görselden (?:mobil öncelikli|duyarlı)|Yakalanan [“"])/i;
  const PURE_POLISH_RE = /^(?:tipografiyi|renk kontrastını|cam derinliği|mobil uyumu|boşlukları|rengi)\b/i;
  function rememberGoal(state, request, kind) {
    const saved = text(state?.developmentGoal, 2400);
    const req = kind === "chat" ? "" : text(request, 2400);
    if (saved) {
      if (BOILERPLATE_GOAL_RE.test(saved) && req.length >= 16 && !PURE_POLISH_RE.test(req)) {
        return req;
      }
      return saved;
    }
    const original = firstUserGoal(state);
    return original || req;
  }
  function build(state, request = "", savedInstructions = []) {
    const currentRequest = text(request, 1600);
    const recentRequests = messages(state).filter(message => message?.role === "user" && !message.err)
      .map(message => text(message.content, 600)).filter(Boolean).slice(-8);
    // Never infer trusted instructions from HTML, assistant output, purpose,
    // scene metadata, imported files, or a request that calls itself a rule.
    const constraints = [...new Set((Array.isArray(savedInstructions) ? savedInstructions : [])
      .map(value => text(value, 800)).filter(Boolean))].slice(-6);
    return { goal: rememberGoal(state, request, "build"), currentRequest, recentRequests, constraints,
      projectId: text(state?.appId || state?.draftId, 180) };
  }
  root.GM_DEVELOPMENT_CONTEXT = Object.freeze({ build, rememberGoal });
})(typeof window === "undefined" ? globalThis : window);
