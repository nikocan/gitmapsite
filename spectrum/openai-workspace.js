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
  function normalizeChoice(choice) {
    if (!choice || !["gitmapp","gemini","openai","openrouter","pending","choose"].includes(choice.provider)) return {...AUTO};
    if (["pending","choose"].includes(choice.provider)) return choice;
    const raw = String(choice.model || "").trim();
    if (choice.provider === "gitmapp" && /^antigravity\/(?!neon-orchestrator$)[a-z0-9-]+$/i.test(raw)) {
      return {...choice,model:raw,autoModel:false};
    }
    if (raw && (/^(?:antigravity\/neon-orchestrator|gopilot)$/i.test(raw) || /^antigravity\//i.test(raw) || !isTextModel(raw))) {
      return choice.provider === "gitmapp" ? {...AUTO} : {...choice,model:"",autoModel:true};
    }
    return {...choice,model:raw,autoModel:!raw || !!choice.autoModel};
  }
  const ANTIGRAVITY_EFFORTS = Object.freeze([
    {id:"low",detail:"kisa",label:"Hızlı",description:"Düşük gecikmeli hızlı yanıt ve küçük yamalar"},
    {id:"medium",detail:"dengeli",label:"Dengeli",description:"Günlük geliştirme için hız ve kalite dengesi"},
    {id:"high",detail:"ayrintili",label:"Derin",description:"Tam yığın mimari, tasarım ve karmaşık mantık"},
    {id:"xhigh",detail:"ayrintili",label:"En yüksek",description:"Zor hatalar, 3B/oyun ve kapsamlı yeniden kurulum"},
  ]);
  const ANTIGRAVITY_WORK_MODES = Object.freeze([
    {id:"hizli",composerMode:"build",policy:"auto",label:"Otomatik",description:"Sorunu yanıtlar, işi doğrudan üretir ve doğrular"},
    {id:"planli",composerMode:"plan",policy:"approved",label:"Planla",description:"Önce planı gösterir, onaylayınca uygular"},
    {id:"sohbet",composerMode:"chat",policy:"auto",label:"Sohbet",description:"Kod yazmadan fikir geliştirir ve analiz eder"},
  ]);
  const COPILOT_SPEEDS = Object.freeze([
    {id:"kisa",label:"Hızlı",description:"Hızlı yanıt ve doğrudan küçük güncellemeler"},
    {id:"dengeli",label:"Dengeli",description:"Hız ve kalite arasında otomatik denge"},
    {id:"ayrintili",label:"Ayrıntılı",description:"Daha derin analiz ve kapsamlı üretim"},
  ]);
  const COPILOT_WORK_MODES = Object.freeze([
    {id:"planli",label:"Planlama",description:"Önce plan çıkarır, onaylayınca uygular"},
    {id:"hizli",label:"Doğrudan uygula",description:"Değişiklikleri doğrudan uygular"},
  ]);
  function modes(models, provider = "gitmapp") {
    const list = (models || []).filter(isTextModel);
    if (!list.length && provider !== "gitmapp") return [];
    const fast = list.find(m => m.tier === "hizli" || /flash|luna|mini|nano|haiku/i.test(m.id));
    const deep = list.find(m => m.tier === "guclu" || /gemini-.*pro|neon|astra|pro|sonnet|gpt-5\.5/i.test(m.id));
    const isPlatform = provider === "gitmapp";
    return [
      ...(isPlatform ? [{id:"",label:"Antigravity",description:"Varsayılan · İşe göre Neon, Carbon ve Hydrogen arasında otomatik geçiş."}] : []),
      ...(fast ? [{id:fast.id,label:"Hızlı",description:isPlatform ? "Hızlı yanıt ve doğrudan küçük güncellemeler" : (fast.label || fast.name || fast.id)}] : []),
      ...(deep && deep.id !== fast?.id ? [{id:deep.id,label:"Ayrıntılı",description:isPlatform ? "Derin analiz ve kapsamlı üretim" : (deep.label || deep.name || deep.id)}] : [])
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
  root.GitmappOpenAIWorkspace = {AUTO,VIDEO_UNAVAILABLE,ANTIGRAVITY_EFFORTS,ANTIGRAVITY_WORK_MODES,COPILOT_SPEEDS,COPILOT_WORK_MODES,isTextModel,catalog,normalizeChoice,modes,imageCatalog,imageModel,mediaReference,hydrateMedia,appendTurn,installConversation};
})(typeof window !== "undefined" ? window : globalThis);
