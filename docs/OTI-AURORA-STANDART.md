# Oti Aurora Standart Animasyon ve Ortak Ajan İkonu

Gitmapp, EczaB2B ve Order OS Flow arasındaki tüm Oti/Dot konuşma ekranları, canlı ses sahneleri ve asistan rozetleri tek bir **Aurora Orb + OtiNightVeil + LiveVoiceDock** standardında birleştirildi.

## 1. Standart Renk Paletleri (`8 Hazır Palet + Özel #hex`)

| Anahtar | Ad | Kullanım / Örnek |
| --- | --- | --- |
| `aurora` | Aurora | Varsayılan Gitmapp çok renkli durum tepkili palet (`listening`, `speaking`, `thinking`, `working` geçişli) |
| `turkuaz` | Turkuaz | EczaB2B & sağlık/tıbbi akışlar (`#00b3a6` / `#15c7d6`) |
| `bakir` | Bakır | Order OS Flow / sıcak CRM & üretim teması (`#ea7c38` / `#f4ad53`) |
| `safir` | Safir | Kod Ajanı, yönetici ve kurumsal masaüstü (`#2563eb`) |
| `mor` | Mor | Stüdyo yaratıcı / analiz akışları (`#8a57ff`) |
| `yesil` | Yeşil | Finans, onay ve canlı doğrulama akışları (`#10b981`) |
| `inci` | İnci | Sakin / sade nötr asistan yüzeyi (`#94a3b8`) |
| `spektrum` | Spektrum | Çok tonlu dinamik vitrin (`#5979ff` / `#22d3ee` / `#ff9ecd`) |

- Ayrıca geçerli 3 veya 6 haneli `#RGB` / `#RRGGBB` hex renk değerleri `resolvePalette(palette, accent)` ile otomatik açık/koyu Aurora şerit ve perde tonlarına genişletilir.
- `paused`, `offline` ve `error` durumlarında kullanıcı seçimi ne olursa olsun sessiz durum semantiği korunur.

## 2. Ortak Bileşen Üçlüsü

1. **`Orb` / `OtiAuroraOrb`:** Cam küre içinde 3 bağımsız ipek şerit (`flow-a`, `flow-b`, `flow-c`), ses seviyesine bağlı (`0..1`) ölçekleme ve `working`/`navigating` durumlarında uydu yörüngesi + faset parıltısı.
2. **`AgentIcon`:** Her yüklü ajan/asistan için tek tip `Orb` sarmalayıcı ve isteğe bağlı durum noktası (`ok`, `warn`, `off`, `live`).
3. **`OtiNightVeil` + `LiveVoiceDock`:** Panel/sahne içine sınırlı yükselerek nefes alan aurora gece perdesi (`pointer-events: none`, `aria-hidden="true"`) ve 4 çubuklu canlı ses dalga göstergesi.

## 3. Hareket Azaltma ve Performans Kuralları

- Tüm animasyonlar yalnızca `@media (prefers-reduced-motion: no-preference)` altında etkinleşir.
- Animasyonlar yalnız compositor özelliklerini (`transform`, `opacity`) kullanır; `document.hidden === true` olduğunda `data-visible="false"` üzerinden duraklatılır.
- SVG `<defs>` kimlikleri `React.useId()` ile üretilir ve dekoratif tüm SVG öğeleri `aria-hidden="true"` + `focusable="false"` taşır.

## 4. Depo Entegrasyonları

- **`gitmapsite`:** `spectrum/dot-aurora.js`, `spectrum/antigravity-chrome.js`, `spectrum/admin-command-studio.js`, `spectrum/dot-factory.js`, `spectrum/seven-pages.js`.
- **`eczab2b`:** `src/components/brand/OtiAuroraOrb.tsx`, `OtiNightVeil.tsx`, `OtiAvatar.tsx`, `OtiAmbient.tsx`, `src/components/cano/OtiSiriOrb.tsx`, `OtiVoiceStage.tsx`, `OtiVoiceCall.tsx`, `src/components/admin/OtiAdminActions.tsx`.
- **`order-os-flow`:** `src/components/assistant/assistantColors.ts`, `OtiAuroraOrb.tsx`, `oti-aurora.css`; `CrmDot`, `SalesAssistantChat`, `SalesVoiceButton`, `AccountingAIAssistant`, `ProductAIAssistant`, `AIProductionPlanner`.
