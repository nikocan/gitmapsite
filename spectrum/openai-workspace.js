/* Shared OpenAI account, image and conversation contracts. No credentials live here. */
(function (root) {
  "use strict";
  const AUTO = Object.freeze({provider:"gitmapp",model:"",autoModel:true});
  const VIDEO_UNAVAILABLE = "Bu sürümde video üretimi kullanılamıyor; mevcut videonu yükleyip düzenleyebilirsin.";
  const BYOK_LIST = ["gemini","openai","openrouter"];
  const UNUSABLE = /image|imagen|veo|realtime|audio|native-audio|transcri|tts|whisper|dall|embedding|moderation|lyria|banana|nano-banana|:batch\b/i;
  const isTextModel = model => {
    const id = String(model?.id || model || "").trim();
    if (!id || UNUSABLE.test(id)) return false;
    return /^(?:gpt-|o\d+(?:[-.]|$)|(?:google\/|models\/)?gemini-|antigravity\/|gopilot$|[a-z0-9-]+\/[a-z0-9._:-]+$)/i.test(id);
  };
  function catalog(data = {}) {
    return {
      ...data,
      platform:(data.platform || []).filter(isTextModel),
      antigravityModels:Array.isArray(data.antigravityModels) ? data.antigravityModels : [],
      chatgptEnabled:false,
      byok:(data.byok || []).filter(account => BYOK_LIST.includes(account.provider)),
    };
  }
  const SPEEDS = Object.freeze(["auto","fast","deep"]);
  function normalizeSpeed(speed) {
    return speed === "fast" || speed === "deep" ? speed : "auto";
  }
  function effortForSpeed(speed) {
    if (speed === "fast") return "low";
    if (speed === "deep") return "xhigh";
    return undefined;
  }
  function normalizeChoice(choice) {
    if (!choice || !["gitmapp","gemini","openai","openrouter","pending","choose"].includes(choice.provider)) return {...AUTO};
    if (["pending","choose"].includes(choice.provider)) return choice;
    const speed = normalizeSpeed(choice.speed);
    if (choice.model && (/^(?:antigravity\/|gopilot$)/i.test(choice.model) || !isTextModel(choice.model))) {
      const base = choice.provider === "gitmapp" ? {...AUTO} : {...choice,model:"",autoModel:true};
      if (base.provider === "gitmapp" && (speed === "fast" || speed === "deep")) return {...base,speed};
      const clean = {...base}; delete clean.speed; return clean;
    }
    const model = choice.model || "";
    const autoModel = !model || !!choice.autoModel;
    const out = {...choice,model,autoModel};
    if (out.provider === "gitmapp" && autoModel && (speed === "fast" || speed === "deep")) out.speed = speed;
    else delete out.speed;
    return out;
  }
  function modes(models, provider = "gitmapp") {
    const list = (models || []).filter(isTextModel);
    if (provider === "gitmapp") {
      return [
        {id:"",speed:"auto",effort:undefined,label:"Otomatik (Önerilen)",description:"Göreve göre hız ve kaliteyi dengeler, kesintisiz yedekli çalışır."},
        {id:"",speed:"fast",effort:"low",label:"Hızlı",description:"Kısa yanıtlar, arayüz ince ayarları ve anlık düzenlemeler."},
        {id:"",speed:"deep",effort:"xhigh",label:"Derin",description:"Çok adımlı uygulamalar, mimari kararlar ve zor hata ayıklama."}
      ];
    }
    if (!list.length) return [];
    return [
      {id:"",speed:"auto",effort:undefined,label:"Otomatik",description:"Bu hesaptaki en uygun model"}
    ];
  }
  function imageCatalog(data = {}) {
    const models = (data.models || []).filter(model => /^gpt-image-/i.test(model.id));
    return {...data,models,available:data.available !== false && models.length > 0};
  }
  function imageModel(selected, data) {
    if (!selected || selected === "auto" || /gemini|nano|banana|ideogram/i.test(selected)) return "auto";
    return data?.models?.some(model => model.id === selected) ? selected : "auto";
  }
  function mediaReference(media) {
    if (media?.assetId) return {assetId:media.assetId,type:media.type || "image",src:"openai"};
    return /^https:\/\//i.test(media?.url || "") ? {url:media.url,type:media.type || "image",src:media.src || ""} : null;
  }
  async function hydrateMedia(media, api) {
    if (!media?.assetId || media.url) return media;
    const asset = await api("GET","/api/media/assets/" + encodeURIComponent(media.assetId));
    if (!/^data:image\//.test(asset?.data || "")) throw new Error("Kayıtlı görsel açılamadı. Yeniden deneyebilirsin.");
    return {...media,url:asset.data};
  }
  function voiceTurn(turn) {
    if (!turn || !["user","assistant"].includes(turn.role) || typeof turn.content !== "string" || !turn.content.trim()) return null;
    return {role:turn.role,content:turn.content.trim(),voice:true,channel:"voice",at:Date.now(),
      ...(turn.id ? {voiceTurnId:String(turn.id)} : {}),...(turn.model ? {model:String(turn.model)} : {})};
  }
  function appendTurn(messages, turn) {
    const next = voiceTurn(turn);
    if (!next || next.voiceTurnId && messages.some(message => message.voiceTurnId === next.voiceTurnId)) return messages;
    return [...messages,next];
  }
  function installConversation({scope,getMessages,getContext,getBusy,onTurn,sendText,focusComposer,getProgress,stop}) {
    let active = true;
    const owns = () => active && root.__gmConversation === bridge;
    const bridge = {
      scope,getMessages:() => owns() ? getMessages() : [],getContext:() => owns() ? {...getContext(),conversationScope:scope} : {},
      get busy(){return owns() && !!getBusy?.()},
      appendVoiceTurn(turn){
        if (!owns() || turn?.scope && turn.scope !== scope) return false;
        const before = getMessages(), after = appendTurn(before,turn);
        if (after !== before) onTurn(after);
        return true;
      },
      progress:() => owns() && getBusy?.() ? getProgress?.() || null : null,
      stop:() => {
        if (!owns() || !getBusy?.() || !stop) return false;
        return stop() !== false;
      },
      sendText:text => owns() ? sendText?.(text) : false,
      focusComposer:() => owns() && focusComposer?.()
    };
    root.__gmConversation = bridge;
    root.dispatchEvent(new CustomEvent("gm:conversation-changed",{detail:{scope,provider:getContext()?.provider || "gitmapp"}}));
    return () => {
      active = false;
      if (root.__gmConversation !== bridge) return;
      root.__gmConversation = null;
      root.dispatchEvent(new CustomEvent("gm:conversation-changed",{detail:{scope:null}}));
    };
  }
  root.GitmappOpenAIWorkspace = {AUTO,VIDEO_UNAVAILABLE,isTextModel,catalog,normalizeSpeed,effortForSpeed,normalizeChoice,modes,imageCatalog,imageModel,mediaReference,hydrateMedia,appendTurn,installConversation};
})(typeof window !== "undefined" ? window : globalThis);
