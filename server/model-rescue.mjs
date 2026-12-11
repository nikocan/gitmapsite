// Kesintisiz üretim (v6.113): boş model yanıtında denenecek yedekler ve Neon Orkestratör rol etiketi.
// Saf mantık; ağ çağrısı server.mjs içindeki rescueEmpty'dedir.

// Neon Orkestratör seçiliyken işi hangi rolün (planlayıcı/yazıcı) hangi modelle yaptığı açıkça görünür; seçicideki ad ile ayrıntıdaki model adı çelişmez.
export function modelDetail(rt) {
  const o = rt?.orchestrator; if (!o) return rt?.model;
  const role = rt.model === o.plannerModel ? "Neon planlayıcı" : rt.model === o.executorModel ? "Hydrogen yazıcı" : "yedek model";
  return `Neon Orkestratör → ${role} · ${rt.model}`;
}
export function rescueCandidates(rt, out, { fallbackModel = null, base = null, key = null } = {}) {
  if (String(out?.text || "").trim() || rt.chatOnly || rt.noRescue) return [];
  const list = [], seen = new Set();
  const add = (c, why) => { const k = c.model + "|" + (c.reasoningEffort || ""); if (!c.model || seen.has(k)) return; seen.add(k); list.push({ c, why }); };
  seen.add(rt.model + "|" + (rt.reasoningEffort || ""));
  if (rt.reasoningEffort) add({ model: rt.model, reasoningEffort: undefined }, "akıl yürütme bütçesi yanıtı tüketti; aynı model akıl yürütmesiz deneniyor");
  if (rt.provider === "gitmapp") { // kilitli seçimde de: boş yanıtta iş durmaz, geçiş açıkça bildirilir
    const o = rt.orchestrator;
    if (o?.plannerModel && o.plannerModel !== rt.model) add({ model: o.plannerModel, base: o.plannerBase || rt.base, key: o.plannerKey || rt.key, upstream: o.plannerUpstream || undefined, reasoningEffort: undefined }, "Neon Orkestratör işi planlayıcı modele devretti");
    if (fallbackModel && fallbackModel !== rt.model) add({ model: fallbackModel, base, key, upstream: undefined, servedBy: undefined, reasoningEffort: undefined }, "ana yedek modele geçildi");
  }
  return list;
}
