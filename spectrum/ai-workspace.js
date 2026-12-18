(function(root){
  const AUTO = Object.freeze({provider:"gitmapp",model:"",autoModel:true});
  const BYOK_LIST = ["gemini","openrouter"];
  const VIDEO_UNAVAILABLE = "Video üretimi şu an kullanılamıyor. İstersen aynı fikir için görsel veya çoklu ekran tasarımı üretebilirsin.";
  const BLOCKED_OPENAI = /^(?:openai\/|chatgpt\/)|(?:^|\/)(?:gpt-|chatgpt|o[1-9](?:[-.]|$)|dall-e|whisper|sora|tts-1)/i;
  const UNUSABLE = /image|imagen|veo|realtime|audio|native-audio|transcri|tts|whisper|dall|embedding|moderation|lyria|banana|nano-banana|:batch\b/i;
  const isBlockedOpenAIModel = (item) => {
    const id = typeof item === "string" ? item : (item?.id || "");
    const provider = typeof item === "object" ? String(item?.provider || item?.upstream || "") : "";
    return /^(?:openai|chatgpt)$/i.test(provider) || BLOCKED_OPENAI.test(String(id || "").trim());
  };
  const isTextModel = (item) => {
    const id = typeof item === "string" ? item : (item?.id || "");
    if (!id || UNUSABLE.test(id) || isBlockedOpenAIModel(item)) return false;
    return /^(?:(?:google\/|models\/)?gemini-|antigravity\/|gopilot$|[a-z0-9-]+\/[a-z0-9._:-]+$)/i.test(id);
  };
  const catalog = (data = {}) => ({
    ...data,
    platform:(data.platform || []).filter(isTextModel),
    antigravityModels:Array.isArray(data.antigravityModels) ? data.antigravityModels.filter(m => !isBlockedOpenAIModel(m)) : [],
    byok:(data.byok || []).filter(account => BYOK_LIST.includes(account.provider)).map(account => ({
      ...account,
      models:Array.isArray(account.models) ? account.models.filter(isTextModel) : account.models
    })),
  });
  const normalizeChoice = (raw) => {
    if (!raw || typeof raw !== "object" || !raw.provider) return {...AUTO};
    if (["openai","chatgpt"].includes(String(raw.provider).toLowerCase())) return {...AUTO};
    const choice = {provider:String(raw.provider),model:typeof raw.model === "string" ? raw.model : "",autoModel:!!raw.autoModel};
    if (isBlockedOpenAIModel(choice.model)) return {...AUTO};
    if (choice.model && (/^(?:antigravity\/|gopilot$)/i.test(choice.model) || !isTextModel(choice.model))) {
      return choice.provider === "gitmapp" ? {...AUTO} : {...choice,model:"",autoModel:true};
    }
    return {...choice,model:choice.model || "",autoModel:!choice.model || !!choice.autoModel};
  };
  const modes = (list = [],provider = "gitmapp") => {
    const clean = (Array.isArray(list) ? list : []).filter(isTextModel);
    const fast = clean.find(m => m.tier === "hizli") || clean.find(m => /flash|haiku|mini/i.test(m.id)) || clean[0] || null;
    const deep = clean.find(m => m.tier === "guclu" && m.id !== fast?.id) || clean.find(m => (/pro|opus|sonnet|carbon|neon/i.test(m.id)) && m.id !== fast?.id) || clean[1] || null;
    return [
      ...(provider === "gitmapp" ? [{id:"",label:"Gopilot (Neon Orkestra)",description:"Varsayılan · Uygulama, web sitesi ve oyun geliştirici."}] : []),
      ...(fast ? [{id:fast.id,label:"Hızlı",description:fast.label || fast.name || fast.id}] : []),
      ...(deep && deep.id !== fast?.id ? [{id:deep.id,label:"Ayrıntılı",description:deep.label || deep.name || deep.id}] : [])
    ];
  };
  const imageCatalog = (data = {}) => {
    const models = (Array.isArray(data?.models) ? data.models : []).filter(m => !isBlockedOpenAIModel(m));
    return {...data,models,available:data?.available !== false && models.length > 0};
  };
  const imageModel = (selected,data) => {
    return data?.models?.some(model => model.id === selected && !isBlockedOpenAIModel(model)) ? selected : "auto";
  };
  const mediaReference = (media) => {
    if (media?.assetId) return {assetId:media.assetId,type:media.type || "image",src:"gemini"};
    return /^https:\/\//i.test(media?.url || "") ? {url:media.url,type:media.type || "image",src:media.src || ""} : null;
  };
  const hydrateMedia = async (media,api) => {
    if (!media) return null;
    if (/^data:image\//.test(media.url || "") || /^https:\/\//i.test(media.url || "")) return media;
    if (!media.assetId || typeof api !== "function") return null;
    const asset = await api("GET","/api/media/assets/" + encodeURIComponent(media.assetId));
    if (!/^data:image\//.test(asset?.data || "")) throw new Error("Kayıtlı görsel açılamadı. Yeniden deneyebilirsin.");
    return {...media,url:asset.data};
  };
  const appendTurn = (list,turn) => {
    const base = Array.isArray(list) ? list : [];
    if (!turn || !["user","assistant"].includes(turn.role) || !String(turn.content || "").trim()) return base;
    if (turn.id && base.some(item => item?.voiceTurnId && item.voiceTurnId === String(turn.id))) return base;
    const cleanModel = turn.model && !isBlockedOpenAIModel(turn.model) ? String(turn.model) : "";
    return [...base,{
      role:turn.role,content:String(turn.content).trim(),voice:true,channel:"voice",at:Date.now(),
      ...(turn.id ? {voiceTurnId:String(turn.id)} : {}),
      ...(cleanModel ? {model:cleanModel} : {})
    }];
  };
  const installConversation = ({scope,getMessages,getContext,getBusy,getProgress,stop,sendText,focusComposer}) => {
    const owns = () => root.__gmConversation?.scope === scope;
    const api = {
      scope,
      getMessages:() => owns() ? getMessages() : [],
      getContext:() => owns() ? {...getContext(),conversationScope:scope} : {},
      progress:() => owns() && getBusy?.() ? getProgress?.() || null : null,
      stop:() => { if (!owns()) return false; stop?.(); return true; },
      sendText:text => owns() ? sendText?.(text) : false,
      focusComposer:() => owns() && focusComposer?.()
    };
    root.__gmConversation = api;
    try {
      root.dispatchEvent(new CustomEvent("gm:conversation-changed",{detail:{scope,provider:getContext?.()?.provider || "gitmapp"}}));
    } catch {}
    return () => {
      if (root.__gmConversation !== api) return;
      root.__gmConversation = null;
      try { root.dispatchEvent(new CustomEvent("gm:conversation-changed",{detail:{scope:null}})); } catch {}
    };
  };
  const exported = {AUTO,BYOK_LIST,VIDEO_UNAVAILABLE,isBlockedModel:isBlockedOpenAIModel,isBlockedOpenAIModel,isTextModel,catalog,normalizeChoice,modes,imageCatalog,imageModel,mediaReference,hydrateMedia,appendTurn,installConversation};
  root.GitmappAiWorkspace = exported;
  if (typeof module === "object" && module && module.exports) module.exports = exported;
})(typeof window !== "undefined" ? window : globalThis);
