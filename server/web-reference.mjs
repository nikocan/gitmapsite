// Read one public page as inert structured data for the Studio reference panel.
import { BlockList, isIP } from "node:net";
import { attrs, decode, makeFetcher, theme } from "./depo.mjs";
import { registerFlowResearch } from "./flow-research.mjs";

const webAccept = "text/html,application/xhtml+xml";
const blocked = new BlockList();
for (const [ip,bits] of [
  ["0.0.0.0",8], ["10.0.0.0",8], ["100.64.0.0",10], ["127.0.0.0",8], ["169.254.0.0",16], ["172.16.0.0",12],
  ["192.0.0.0",24], ["192.0.2.0",24], ["192.88.99.0",24], ["192.168.0.0",16], ["198.18.0.0",15],
  ["198.51.100.0",24], ["203.0.113.0",24], ["224.0.0.0",3]
]) blocked.addSubnet(ip,bits,"ipv4");
for (const [ip,bits] of [["2001::",23],["2001:db8::",32],["2002::",16],["3fff::",20]]) blocked.addSubnet(ip,bits,"ipv6");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::",3,"ipv6");

function isPrivate(address) {
  const family = isIP(address);
  if (family === 4) return blocked.check(address,"ipv4");
  return family !== 6 || !globalV6.check(address,"ipv6") || blocked.check(address,"ipv6");
}

export function publicUrl(raw, base) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 2000) return null;
  try {
    const url = new URL(raw.trim(),base);
    const host = url.hostname.replace(/^\[|\]$/g,"").replace(/\.$/,"");
    if (!["http:","https:"].includes(url.protocol) || url.port || url.username || url.password ||
        (isIP(host) ? isPrivate(host) : !host.includes(".") || /(?:^|\.)(?:localhost|local|internal|test|invalid|onion)$/i.test(host))) return null;
    return url;
  } catch {
    return null;
  }
}

export const fetchPage = makeFetcher({
  isPrivate,
  validateUrl(url) {
    if (!publicUrl(url.href)) throw Object.assign(new Error("Geçersiz web yönlendirmesi"), { code: "EPRIVATE" });
  }
});

const attributes = String.raw`(?:[^<>"']|"[^"<]*"|'[^'<]*')*`;
const tagPattern = new RegExp("<" + attributes + ">", "gu");
function* closedElements(source,names) {
  const tokens = new RegExp("<(/?)(" + names + ")\\b" + attributes + ">", "gi");
  let open = null;
  for (const match of source.matchAll(tokens)) {
    const [,closing,name] = match;
    const tag = name.toLowerCase();
    if (!closing) open = {tag,index:match.index,opening:match[0],bodyStart:match.index+match[0].length};
    else if (open?.tag === tag) {
      yield {...open,text:source.slice(open.bodyStart,match.index),end:match.index+match[0].length};
      open = null;
    }
  }
}
const removedContent = /<(script|style|template|iframe|object|noscript|svg|textarea|select)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|<!--[\s\S]*?(?:-->|$)/gi;
const cleanText = (source, max) => decode(String(source || "").replace(tagPattern," ")).replace(/\s+/gu," ").trim().slice(0,max);

function sectionActions(source) {
  const controls = [];
  const seen = new Set();
  const add = (kind,label) => {
    const text = label.trim().slice(0,100);
    const id = kind + ":" + text;
    if (!text || seen.has(id) || controls.length >= 10) return;
    seen.add(id);
    controls.push({kind,label:text});
  };
  const fragment = source.slice(0,100000);
  const controlsAt = [...closedElements(fragment,"a|button|label")];
  const singles = new RegExp("<(img|input|form|audio|video|details)\\b" + attributes + ">", "gi");
  for (const match of fragment.matchAll(singles)) controlsAt.push({tag:match[1].toLowerCase(),index:match.index,opening:match[0]});
  controlsAt.sort((a,b) => a.index-b.index);
  for (const item of controlsAt) {
    const name = item.tag;
    const a = attrs(item.opening);
    if (name === "input" && /^(hidden|password)$/i.test(a.type)) continue;
    const kind = { a:"Bağlantı",button:"Düğme",label:"Form alanı",input:"Form alanı",img:"Görsel",form:"Form",audio:"Ses",video:"Video",details:"Açılır içerik" }[name];
    const text = cleanText(item.text,100);
    add(kind,a["aria-label"]||a.alt||text||a.placeholder||kind);
  }
  return controls;
}

export function readReference(source, fetchedUrl) {
  let css = "";
  for (const style of closedElements(source,"style")) {
    css += " " + style.text.slice(0,24000-css.length);
    if (css.length >= 24000) break;
  }
  const palette = theme(css);
  const title = cleanText(closedElements(source,"title").next().value?.text,160);
  const metas = [...source.matchAll(/<meta\b[^>]*>/gi)].map(m => attrs(m[0]));
  const description = cleanText(metas.find(meta => (meta.name||"").toLowerCase() === "description")?.content,420);
  const url = new URL(fetchedUrl);
  const body = (source.match(/<body\b[^>]*>([\s\S]*)/i)?.[1] || source.replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i,"")).replace(removedContent," ");
  const headings = [];
  for (const heading of closedElements(body,"h[1-4]")) {
    headings.push(heading);
    if (headings.length === 33) break;
  }
  const sections = [];
  const makeSection = (heading, fragment) => {
    const text = cleanText(fragment,2200);
    const actions = sectionActions(fragment);
    if (!text && !actions.length && !heading) return;
    sections.push({id:"section-"+sections.length,heading:heading||"Sayfa başlangıcı",text,actions});
  };
  makeSection(headings.length?"":title || url.hostname, body.slice(0,headings[0]?.index));
  for (const [i, match] of headings.slice(0,32).entries()) {
    makeSection(cleanText(match.text,150), body.slice(match.end,headings[i+1]?.index));
  }
  const links = [];
  const seen = new Set([url.href]);
  for (const match of closedElements(body,"a")) {
    const a = attrs(match.opening);
    if (!a.href || a.href.trim().startsWith("#")) continue;
    const link = publicUrl(a.href,url);
    const label = cleanText(a["aria-label"]||match.text,110);
    if (!link || !label) continue;
    link.hash = "";
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    links.push({label,url:link.href});
    if (links.length === 28) break;
  }
  return {url:url.href,title:title||url.hostname,description,sections,links,
    palette:palette.palette.slice(0,6).map(c => c.hex),fonts:palette.fonts.slice(0,3).map(f => f.name)};
}

// Ortak, salt okunur sayfa okuyucu. Sohbet de panel ile aynı DNS/yönlendirme
// denetimini kullanır; kullanıcıdan gelen bir URL doğrudan fetch'e verilmez.
export async function fetchReference(raw, options = {}) {
  const { source, url, truncated } = await fetchHtml(raw, options);
  return { ...readReference(source, url), ...(truncated ? { truncated: true } : {}) };
}

// Ham HTML'i aynı adres/DNS/yönlendirme denetimiyle getirir. Özel okuyucular
// (ör. Dribbble) sayfa ayrıştırmasını kendileri yapar; ağ sınırı burada kalır.
export async function fetchHtml(raw, { get = fetchPage, signal } = {}) {
  const text = typeof raw === "string" ? raw.trim() : "";
  const target = publicUrl(text && !/^[a-z][a-z+.-]*:\/\//i.test(text) ? "https://" + text : text);
  const fail = (status, message) => { throw Object.assign(new Error(message), { status, code: status }); };
  if (!target) fail(400, "Herkese açık bir web sitesi adresi gir.");
  target.hash = "";
  signal?.throwIfAborted();
  let result;
  try {
    result = await get(target, { max: 900000, truncate: true, accept: webAccept,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000) });
  } catch (error) {
    signal?.throwIfAborted();
    fail(error.code === "EPRIVATE" ? 400 : error.name === "TimeoutError" ? 504 : 422,
      error.code === "EPRIVATE" ? "Bu adres herkese açık web panelinde açılamaz." :
      error.code === "EBIG" ? "Sayfa boyutu okuma sınırını aştı. Özgün sayfayı açabilirsin." :
      "Sayfa yüklenemedi. Adresi kontrol et veya özgün sayfayı aç.");
  }
  signal?.throwIfAborted();
  if (!(result.status >= 200 && result.status < 300) || !/^(text\/html|application\/xhtml\+xml)$/.test(result.type))
    fail(422, "Bu adreste herkese açık bir HTML sayfası okunamadı.");
  if (!publicUrl(result.url)) fail(422, "Sayfanın son adresi web panelinde açılamadı.");
  return { source: result.buf.toString("utf8"), url: result.url, truncated: !!result.truncated };
}

export function registerWebReference({route,need,get=fetchPage,now=Date.now,searchKey=process.env.BRAVE_SEARCH_API_KEY,searchFetch=fetch}) {
  let windowStart = 0, active = 0;
  const counts = new Map();
  function reserve(key, max) {
    const time = now();
    if (!windowStart || time - windowStart >= 60000) { counts.clear(); windowStart = time; }
    const count = counts.get(key)||0;
    need(active < 12 && count < max && (counts.has(key)||counts.size < 1000),429,"Web paneli şu anda yoğun. Bir dakika sonra tekrar dene.");
    counts.set(key,count+1);
    active++;
    return () => { active--; };
  }

  registerFlowResearch({ route, need, publicUrl, braveKey: searchKey, fetcher: searchFetch,
    reserve: user => reserve(user ? "search:" + user.id : "search:guest", user ? 8 : 12) });

  route("POST","/api/studio/web-reference", async ({user,body}) => {
    need(user,401,"Web referansı açmak için giriş yap.");
    const raw = typeof body?.url === "string" ? body.url.trim() : "";
    need(publicUrl(raw && !/^[a-z][a-z+.-]*:\/\//i.test(raw) ? "https://"+raw : raw),400,"Herkese açık bir web sitesi adresi gir.");
    const release = reserve("reference:" + user.id, 8);
    try {
      try {
        return { page: await fetchReference(raw, { get }) };
      } catch (error) {
        need(false, error.status || 422, error.message);
      }
    } finally {
      release();
    }
  });
}
