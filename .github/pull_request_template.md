## Özet

<!-- Ne değişti, kullanıcı ne görecek? -->

## Kural değerlendirmesi

<!-- CLAUDE.md (Gitmapp Anayasası) 3. bölüm: her geliştirme önce bu çerçeveden geçer. -->
- **Amaç:** Bu değişiklik bir işletmenin fikrinden yayındaki uygulamaya nasıl daha hızlı, daha güvenli ya da daha ucuz ulaşmasını sağlıyor?
- **İlgili kurallar:** (ör. 5. Tasarım: değişkenler, erişilebilirlik · 6. Mühendislik: sürüm, test)
- **Uyum / uyarlama:** Kurala uymayan bir şey yeniden düzenlendiyse ya da kural güncellendiyse gerekçesi.

## Testler

- [ ] `node --test server/*.test.mjs`
- [ ] `node tools/rules-check.mjs`
- [ ] Arayüz değiştiyse `tools/acceptance/vXYZ.mjs` ya da `node tools/ui-audit.mjs`
- [ ] `index.html` VERSION ve Güncellemeler notu
