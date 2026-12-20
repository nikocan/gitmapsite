# AI Üretim Mimarisi ve 6 Kapılı Doğrulama Koşum Takımı

**Sürüm:** v9.52.3 · **Tarih:** 20 Aralık 2026 · **Durum:** Faz 1–4 ve Stüdyo arayüz panelleri tamamlandı (v9.52.3 ile `main`'e birleştirildi)

Bu belge, YouTube geliştirici kanalları/yorumları, Reddit (`r/vibecoding`, `r/lovable`, `r/gamedev`, `r/webdev`, `r/AI_Agents`), Hacker News, 2025–2026 sektör raporları ve açık kaynak GitHub repolarından derlenen bulguları Gitmapp'in üretim mimarisine eşler. Amaç, kullanıcıların **%70 duvarı**, **ölüm döngüsü (doom loop)**, **bağlam çürümesi (context rot)** ve **güvenlik/izolasyon açıklarına** takılmadan fikirden yayına güvenli ve hızlı ulaşmasını sağlamaktır.

---

## 1. Araştırma Özeti (2025–2026)

### Kullanıcıların Gerçek İlerleyiş Eğrisi
1. **Hızlı İlk Kıvılcım (%0 → %60–70):** Birkaç istemle çalışan görsel prototip üretilir.
2. **%70 Duvarı:** Kimlik doğrulama, satır izolasyonu (RLS), ödeme/veri bütünlüğü, oyun fiziği/dengesi ve asistan doğruluğuna geçildiğinde ilerleme yavaşlar.
3. **Ölüm Döngüsü (Doom Loop):** Bir hatayı düzeltmek yeni bir hata doğurur; uzayan sohbette bağlam şişer (*context rot*), model kütüphane değiştirir veya halüsinasyon görür ve kredi/token hızla tükenir.
4. **Kırılma:** Başarılı olan kesim **Vibe Coding**'den (koda bakmadan istemek) **Agentic / Spec-Driven Engineering**'e (şartname + bağlam mühendisliği + otomatik doğrulama kapıları) geçer.

### Öne Çıkan Sayısal Bulgular ve Vakalar
- **Güvenlik (Veracode 2026):** Yapay zekâ modelleri sentaktik olarak ~%100 geçerli kod üretmesine rağmen görevlerin **%38–44'ünde** güvenlik açığı bırakıyor.
- **Veri Sızıntısı & Canlı Veritabanı:** Eksik Supabase RLS kuralları (CVE-2025-48757) ve test/prod ayrımı olmayan ortamlarda ajanın canlı veriyi silmesi, en sık tekrarlanan üretim felaketleri olarak öne çıktı.
- **Oyun Sektörü (GDC 2026):** Stüdyolar yapay zekâyı fikir/araştırma (%81), kod yardımı (%47) ve prototipte (%35) aktif kullanırken, oyuncu karşısına çıkan final sanat/ses varlıklarında insan kontrolünü koruyor.
- **Asistan / Ajan Güvenliği (EY 2026 & Gartner):** Şirketlerin %41'i yapay zekâ ajanlarına kritik karar yetkisi verirken yalnız %6'sı hatayı yakalayıp geri alabiliyor; yönetişimsiz ajan projelerinde 2027'ye kadar %40 iptal riski öngörülüyor.

### İncelenen Referans GitHub Repoları
- **Spec-Driven & İş Akışı:** `obra/superpowers`, `github/spec-kit`, `Fission-AI/OpenSpec`, `bmad-code-org/BMAD-METHOD`, `gsd-build/get-shit-done`, `eyaltoledano/claude-task-master`, `shanraisshan/claude-code-best-practice`, `coleam00/context-engineering-intro`, `BloopAI/vibe-kanban`
- **Web & Uygulama Üretimi:** `dyad-sh/dyad`, `stackblitz-labs/bolt.diy`
- **Oyun Geliştirme & MCP:** `Donchitos/Claude-Code-Game-Studios`, `gamedev-skills/awesome-gamedev-agent-skills`, `CoplayDev/unity-mcp`, `Coding-Solo/godot-mcp`
- **Asistan & Ajan Mühendisliği:** `langgenius/dify`, `humanlayer/12-factor-agents`, `Shubhamsaboo/awesome-llm-apps`, `vectara/awesome-agent-failures`

---

## 2. 5 Katmanlı Mimari → Gitmapp Modül Eşlemesi

| Katman | Sorumluluk | Gitmapp Modülleri |
| :--- | :--- | :--- |
| **1. Giriş & Şartname (Spec-First)** | Doğrudan belirsiz kod isteği yerine alan bazlı şartname ve kabul kriterleri üretir. | `server/prompts.mjs` (`STUDIO_COLLABORATION`, `KIND_RULES`), `server/production-harness.mjs` (`DOMAIN_SPECS`, `normalizeDomain`) |
| **2. Bağlam & Beceri (Context & Skills)** | Kalıcı proje anayasası (`AGENTS.md`), tasarım sistemi ve ilerlemeli beceri yükleme. | `CLAUDE.md`, `DESIGN.md`, `server/skills-catalog.mjs`, `server/production-harness.mjs` (`buildProjectAgentsMd`) |
| **3. 4 Dikey Üretim Hattı** | Web (`site`), Uygulama (`app`), Oyun (`game`) ve Asistan (`assistant`) için özelleşmiş kurallar ve güvenli varsayılanlar. | `server/prompts.mjs` (`KIND_RULES`, `BUILTIN_BACKEND_RULE`, `GitmappAI`), `server/studio-delivery.mjs` |
| **4. Doom Loop Kırıcı & İzolasyon** | Sürüm kontrolü, 3-deneme kırıcı (revert + Plan modu) ve satır bazlı veri izolasyonu. | `server/version-control.mjs`, `server/production-harness.mjs` (`assessDoomLoop`), `server/app-backend.mjs` (`GitmappAuth`, `privateCollection` / `owner_id`) |
| **5. 6 Kapılı Doğrulama Koşum Takımı** | Derleme/sözdizimi, alan işlevi, güvenlik/izolasyon, özgünlük/UX, döngü kırıcı ve dürüst insan/çalışma kapısı. | `server/quality.mjs`, `server/task-lifecycle.mjs`, `server/antigravity-agent.mjs`, `server/design-originality.mjs`, `server/production-harness.mjs` (`evaluateProductionHarness`) |

---

## 3. 6 Doğrulama Kapısı

1. **`build_syntax`** — HTML bütünlüğü, dengeli `<script>`/`<style>` etiketleri, gövdeye sızmayan ham JS ve satır içi JS sözdizimi derlemesi.
2. **`domain_functional`** — Seçilen alana (`site`, `app`, `game`, `assistant`) özgü temel işlev, kalıcılık, kontrol veya bağlam sinyalleri.
3. **`security_isolation`** — Sır/API anahtarı sızıntısı, çok kullanıcılı `GitmappAuth` uygulamalarında `privateCollection`/`ownerOnly` satır izolasyonu (CVE-2025-48757 önlemi), istemcide kart/CVV ve zararlı JS sink (`eval`, `new Function`, `document.write`) taraması.
4. **`originality_ux`** — Yapay zekâ görünümü (*AI slop*) taraması, responsive viewport ve erişilebilir düğme etiketleri.
5. **`doom_loop_guard`** — Ardışık hata (`>= 3`), tekrar eden aynı hata (`>= 2`) veya puan gerilemesinde (`>= 2`) yamayı durdurup geri dönüş ve Plan moduna geçiş önerisi.
6. **`human_runtime_gate`** — Tarayıcıda canlı etkileşim, iki farklı hesapla veri izolasyon testi, oyun playtest/FPS ve asistan eval seti. Bu kapı statik denetimle otomatik "geçti" yapılmaz; daima dürüstçe `not_run` kalır.

---

## 4. API Uç Noktaları

- `GET /api/studio/harness/templates` — 4 alanın (`site`, `app`, `game`, `assistant`) şartname şablonlarını, kabul kriterlerini, anti-desenlerini ve 6 kapı kimliğini döner.
- `POST /api/studio/harness/evaluate` — Giriş yapmış kullanıcı için verilen HTML üzerinde 6 kapılı doğrulama koşum takımını ve `assessDoomLoop` analizini çalıştırır.
- `POST /api/studio/harness/agents-md` — Giriş yapmış kullanıcı için projeye özel `AGENTS.md` ve `SPEC.md` başlangıç belgelerini üretir.
- `GET /api/studio/assistant-eval/templates` — 3 hazır altın soru-cevap eval paketini ve KPI eşiklerini döner.
- `GET / POST /api/studio/assistant-eval/suites` — Kullanıcıya izole eval setlerini listeler veya kaydeder/günceller.
- `POST /api/studio/assistant-eval/run` — Offline veya kredi kontrollü canlı eval koşusu yapar, önceki koşuya göre `drift` hesaplar ve kaydeder.
- `GET /api/studio/assistant-eval/runs` — Kullanıcının son 25 eval koşusunu döner.
- `POST /api/studio/assistant-eval/guard-check` — Bir aksiyonu `safe_read`, `requires_approval` veya `forbidden` olarak sınıflandırır.
- `GET /api/studio/game-harness/catalog` — 4 oyun arketipini (`arcade_2d`, `platformer_2d`, `three_3d`, `turn_strategy`) ve 4 motor MCP reçetesini (`godot`, `unity`, `unreal`, `blender`) döner.
- `POST /api/studio/game-harness/audit` — 7 maddelik oyun playtest hazırlık denetimini çalıştırır; `save: true` ise kullanıcıya izole kaydeder.
- `GET /api/studio/game-harness/runs` — Kullanıcının son 25 playtest denetim kaydını döner.
- `POST /api/studio/game-harness/mcp-config` — Seçilen motor için anahtarsız `.mcp.json`, güvenli iş akışı kuralları ve GDD şablonu üretir.

---

## 5. 4 Fazlı Yol Haritası ve Başarı Ölçütleri (KPI)

| Faz | Odak | Durum | Temel Çıktı | Hedef KPI |
| :--- | :--- | :--- | :--- | :--- |
| **Faz 1 — Çekirdek Koşum Takımı (Harness)** | Spec şablonları, `AGENTS.md` üretici, 6 kapılı doğrulama, doom-loop kırıcı, genişletilmiş sır ve satır izolasyonu denetimi | **Tamamlandı (v9.50.11)** | `server/production-harness.mjs`, API uç noktaları, `KIND_RULES.assistant`, denetmen entegrasyonu ve testler | Statik güvenlik/izolasyon kaçaklarını üretim öncesinde yakalamak; tekrar eden yama döngülerini kesmek |
| **Faz 2 — Web & Uygulama Hattı** | Stüdyo arayüzünde spec/AGENTS indirme kartı, otomatik güvenlik/RLS duman testi, tasarım referansından token kilidi | **Kısmen tamamlandı (v9.50.11: Stüdyo 6 kapı + AGENTS/SPEC indirme, dağıtım paketi güvenlik/izolasyon duman testi)** | `SupervisorScorecard` 6 kapı bölümü + `server/studio-delivery.mjs` (`AGENTS.md`, `SPEC.md`, `smoke.mjs` sır/RLS kontrolü) | Sıfır açık `collection` + auth sızıntısı; 390/834/1440 px taşmasız ilk teslim |
| **Faz 3 — Asistan & Ajan Hattı** | 12-Factor Agent uyumlu altın soru-cevap eval koşucusu, drift takibi, aksiyon risk ve onay kapısı + Stüdyo paneli | **Tamamlandı (v9.50.12 · UI v9.50.14)** | `server/assistant-eval.mjs`, `/api/studio/assistant-eval/*`, `SupervisorScorecard` Eval/Risk paneli ve testler | Eval doğruluk eşiği ≥ %90, yetkisiz aksiyon = 0 |
| **Faz 4 — Oyun Hattı & Çoklu Ajan** | 1 sayfalık GDD → gri-kutu → playtest denetimi, Playwright duman şablonu, motor MCP reçeteleri + Stüdyo paneli | **Tamamlandı (v9.50.13 · UI v9.50.14)** | `server/game-playtest.mjs`, `/api/studio/game-harness/*`, `PLAYTEST.md`, `SupervisorScorecard` Playtest/MCP paneli ve testler | İlk oynanabilir çekirdek döngü süresinin kısalması ve oynanış kaynaklı regresyonların azalması |
