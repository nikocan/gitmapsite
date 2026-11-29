import { profiles } from "./profiles.js";

const taxonomyURL = new URL("../sector-taxonomy.json", import.meta.url);
export const formats = {
  mobile:{ label:"Mobil uygulama", short:"Mobil", device:"phone", kind:"app", action:"Listeyi aç", description:"Telefonda seçenekleri incele, bir kayıt oluştur ve durumunu takip et." },
  web:{ label:"Web sitesi", short:"Web", device:"desktop", kind:"site", action:"Hizmetleri keşfet", description:"Hizmetleri tanıtan geniş ekran vitrininde ziyaretçiden örnek talep al ve başvuruları görüntüle." },
  premium:{ label:"Premium · Cam", short:"Premium", device:"desktop", kind:"app", action:"Çalışma alanını aç", description:"Cam yüzeyli çalışma alanında toplamları gör, kayıtları ara ve durumlarını yönet." },
};
const accents = ["#8a66fc","#496cf1","#46d9ac","#faa855","#71d074","#c3e459","#fb77bf","#63d7fa","#fa6c94","#ffd36d"];

let catalogPromise;
export function getCatalog(){
  return catalogPromise ||= fetch(taxonomyURL).then(response=>{
    if(!response.ok)throw new Error("Sektörler yüklenemedi.");
    return response.json();
  }).then(({groups})=>{
    const entries=groups.flatMap(group=>group.sectors.flatMap((sector,position)=>{
      const profile=profiles[sector.id-1];
      if(!profile)throw new Error(`Sektör açıklaması eksik: ${sector.id}`);
      const [name,summary,record,...options]=profile;
      return Object.entries(formats).map(([format,meta])=>({
        id:`${sector.id}-${format}`, format, meta, group:group.id, groupName:group.name, position, sector, name, summary, record, options,
        accent:accents[group.id-1], art:new URL(`./art/group-${group.id}.webp`,import.meta.url).href,
      }));
    }));
    const kindOrder=Object.keys(formats);
    const rotation=entry=>(kindOrder.indexOf(entry.format)+entry.group-1)%kindOrder.length;
    entries.sort((a,b)=>a.position-b.position||rotation(a)-rotation(b)||a.group-b.group);
    return {groups,entries};
  }).catch(error=>{catalogPromise=null;throw error});
}

export async function findDesign(id){
  if(!/^\d{1,3}-(mobile|web|premium)$/.test(id||""))return null;
  const {entries}=await getCatalog();
  return entries.find(entry=>entry.id===id) || null;
}

export const esc = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
