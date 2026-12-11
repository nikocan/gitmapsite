// Full-stack çalışma kuralları (v6.108.0): Stüdyo planı, yapılacaklar listesi ve üretimi
// "tek dosya + localStorage" yerine katmanlı bir uygulama olarak düşünür.
// Önizleme yine tek dosyada çalışır; ama veri modeli, roller, yetki (RLS) ve sunucu işleri
// plana yazılır, kod tek bir veri katmanından geçer ve Supabase şeması dosyaya gömülür.
// Saf fonksiyonlardır; fullstack.test.mjs ile test edilir.

export const LAYERS = Object.freeze(["db", "auth", "api", "ui", "realtime", "storage", "test", "deploy"]);
export const LAYER_LABELS = Object.freeze({ db: "Veritabanı", auth: "Giriş", api: "Sunucu", ui: "Arayüz", realtime: "Canlı", storage: "Dosya", test: "Test", deploy: "Yayın" });

// Bir site ya da oyunun sunucu tarafına ihtiyaç duyduğunu gösteren sözcükler.
const BACKEND_WORDS = /üye|uye|giriş yap|giris yap|kayıt ol|kayit ol|hesap|oturum|panel|yönetim|yonetim|admin|rol(ler|ü|u)?\b|rezervasyon|randevu|sipariş|siparis|sepet|ödeme|odeme|abonelik|mesaj|sohbet|bildirim|pazar ?yeri|marketplace|ilan|teklif|başvuru|basvuru|kampanya|influencer|marka|müşteri|musteri|crm|stok|envanter|fatura|çok kullanıcı|cok kullanici|ekip|takım|takim|liderlik tablosu|leaderboard|çok oyunculu|cok oyunculu|multiplayer|yorum|beğeni|begeni|takip/i;
const NO_BACKEND = /sadece (ön ?yüz|on ?yuz|tasarım|tasarim)|backend (istemiyorum|yok|olmasın|olmasin)|tek dosya( olsun|lık html)|statik( site)?\b|localstorage (kullan|yeter)/i;

// Uygulamalar her zaman full-stack düşünülür; site ve oyun yalnız istek gerektiriyorsa.
export function needsBackend({ prompt = "", kind = "app" } = {}) {
  const text = String(prompt || "");
  if (NO_BACKEND.test(text)) return false;
  if (kind === "app") return true;
  return BACKEND_WORDS.test(text);
}

// Ürünün ne olduğunu tek cümlede anlatır; istemlerdeki "tek dosyalık HTML" çerçevesinin yerini alır.
export function productFrame(kind = "app", backend = true) {
  const noun = kind === "game" ? "oyun" : kind === "site" ? "web sitesi" : "uygulama";
  return backend
    ? `Supabase arka uçlu (Postgres, Auth, RLS, Storage, Realtime, Edge Functions) ve React/Tailwind ön yüzlü full-stack bir ${noun}`
    : `derleme gerektirmeyen, kendi içinde çalışan bir ${noun}`;
}

export const FULLSTACK_PLAN_RULE = `
FULL-STACK PLAN (Lovable/Emergent/Antigravity yöntemi):
- Planı katman katman yaz: 1) Roller ve ana kullanıcı akışı, 2) Veri modeli (tablolar, önemli alanlar, ilişkiler, durum enum'ları), 3) Yetki: her tablo için RLS kuralı (kim okur, kim yazar), 4) Sunucu işleri: gerekiyorsa Edge Function adı ve tetikleyicisi (ödeme webhook'u, e-posta, yapay zekâ çağrısı), 5) Ekranlar ve rotalar, 6) Entegrasyonlar ve gereken bağlantılar (Supabase, ödeme sağlayıcısı vb.), 7) Kabul testleri.
- Kalıcı veri depolama olarak localStorage önerme; o yalnız Supabase bağlanana kadar önizleme deposudur. "Tek dosyalık HTML" deme: önizleme tek dosyada çalışır ama ürün full-stack tasarlanır.
- Ödeme, kimlik doğrulama ve çok kullanıcılı veri gerçek akış olarak planlanır; ödeme test modunda başlar, kart bilgisi uygulamada toplanmaz.
- Sonucu önemli ölçüde değiştiren belirsizlik (ödeme sağlayıcısı, roller, web/mobil) varsa tek soruyla sor; değilse varsayımı yaz.`;

export const FULLSTACK_TODOS_RULE = `
FULL-STACK GÖREVLER:
- Her görev DİKEY bir dilimdir: o özelliğin tablosu + yetkisi + ekranı + kontrolü aynı görevde biter. "Önce tüm arayüz, sonra veritabanı" diye bölme.
- Yeni projede ilk görev: veri modeli, giriş/kayıt ve rol seçimiyle ana ekranları kuran, örnek veriyle çalışan ilk sürüm. Son görev: kabul kontrolleri ve yayına hazırlık.
- Her görevde "katman" alanına dokunduğu katmanları yaz: ${LAYERS.join("|")} (dizi).
- "kabul" alanı gözlenebilir ve denenebilir olsun (ör. "Marka kampanya açar; influencer görür ama düzenleyemez"). Kalıcı depo olarak localStorage'ı görev yapma.`;

export const FULLSTACK_GEN_RULE = `
- FULL-STACK VERİ KATMANI (çok önemli): Kalıcı veriye yalnız tek bir veri katmanı nesnesinden eriş: const veri = { list(tablo, filtre), get(tablo, id), insert(tablo, kayıt), update(tablo, id, değişiklik), remove(tablo, id), subscribe(tablo, geriÇağırma), auth: { user(), signIn(eposta, parola), signUp(eposta, parola, rol), signOut() } } (hepsi async).
  • window.GM_SUPABASE ya da bağlı Supabase istemcisi varsa veri katmanı Supabase'i kullanır (supabase.from(tablo), supabase.auth, supabase.channel ile canlı güncelleme).
  • Yoksa aynı arayüzle çalışan "önizleme deposu" (localStorage, try/catch) kullanılır ve arayüzde küçük, sakin bir "Önizleme verisi" etiketi görünür. Ekran kodu doğrudan localStorage'a dokunmaz.
- ROLLER: Uygulamada birden fazla kullanıcı türü varsa (ör. marka/influencer, müşteri/işletme) giriş ve rol gerçek akış olarak kurulur; ekranlar role göre açılır. Önizleme deposunda rol değiştirici yalnız "Önizleme: rol" diye etiketlenir.
- ŞEMA: </body> etiketinden hemen önce <script type="application/sql" id="gitmapp-schema"> içine Supabase için çalıştırılabilir SQL yaz: CREATE TABLE IF NOT EXISTS (uuid birincil anahtar, created_at, ilişkiler), her tabloda ALTER TABLE ... ENABLE ROW LEVEL SECURITY ve rol/sahiplik bazlı CREATE POLICY kuralları, gerekiyorsa enum ve indeks. Kod ile şema aynı tablo ve alan adlarını kullanır. Bu blok çalıştırılmaz, gizli anahtar içermez.
- ÖZET'te hangi tabloları ve yetki kurallarını kurduğunu bir maddeyle yaz.`;

// Üretilen HTML'e gömülen Supabase şemasını çıkarır; yoksa "".
export function extractSchema(html) {
  const m = String(html || "").match(/<script\b[^>]*\bid=["']gitmapp-schema["'][^>]*>([\s\S]*?)<\/script>/i);
  return m ? m[1].trim().slice(0, 60000) : "";
}

// Şemanın tabloları ve RLS durumunu özetler (arayüz ve Core agent için).
export function schemaSummary(sql) {
  const text = String(sql || "");
  const tables = [...new Set([...text.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z_][a-z0-9_]*)"?/gi)].map((m) => m[1].toLowerCase()))];
  const rls = new Set([...text.matchAll(/alter\s+table\s+(?:public\.)?"?([a-z_][a-z0-9_]*)"?\s+enable\s+row\s+level\s+security/gi)].map((m) => m[1].toLowerCase()));
  const policies = (text.match(/create\s+policy\b/gi) || []).length;
  return { tables, withoutRls: tables.filter((t) => !rls.has(t)), policies };
}

// Görev satırındaki "katman" alanını doğrular: yalnız bilinen katmanlar, tekrar yok, en çok 8.
export function parseLayers(value) {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[\s,|/]+/) : [];
  const out = [];
  for (const raw of list) {
    const key = String(raw || "").trim().toLowerCase();
    if (LAYERS.includes(key) && !out.includes(key)) out.push(key);
  }
  return out.slice(0, LAYERS.length);
}
