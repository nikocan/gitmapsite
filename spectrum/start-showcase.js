/* Gitmapp v9.29.0 · Başlangıç vitrini
   - useTypewriter: istem kutusunda örnek fikirleri hızlı daktilo hareketiyle değiştirir (Lovable tarzı).
     Hareket azaltma tercihinde ve sekme gizliyken durur; yalnız placeholder metnini değiştirir.
   - StartKindCards: Uygulama / Web / Oyun / Asistan seçilince gerçek görselli kartlar.
     Kartta açıklama yazısı yok; görselin üstünde küçük ikon ve ad var. Görseller depodaki
     gerçek ürün/cihaz fotoğraflarıdır (templates/art/catalog, catalog/inspiration, catalog). */
(function (global) {
  "use strict";

  const PHRASES = Object.freeze({
    app: [
      "Kafem için masa ve adisyon uygulaması yap",
      "Depomdaki stokları barkodla takip eden uygulama",
      "Kliniğime online randevu uygulaması",
      "Satış ekibim için müşteri takip (CRM) uygulaması",
      "Günlük kasa ve gider takibi yapan uygulama"
    ],
    site: [
      "Restoranım için menülü ve rezervasyonlu site",
      "Emlak ofisim için ilan sitesi",
      "Pilates stüdyom için ders programı sitesi",
      "Kuaför salonum için randevu alınan site",
      "Çiçekçim için siparişli vitrin sitesi"
    ],
    game: [
      "Neon şehirde geçen bir araba yarışı oyunu",
      "Uçan adalarda kule savunma oyunu",
      "Kristalleri eşleştirdiğin bir bulmaca oyunu",
      "Arkadaşlarla bilgi yarışması oyunu",
      "Uzayda gezegen keşfi oyunu"
    ],
    assistant: [
      "WhatsApp'tan sipariş alan bir asistan",
      "Telefonda randevu veren sesli asistan",
      "Sitemde müşteri sorularını yanıtlayan asistan",
      "Gelen e-postaları özetleyen asistan",
      "Telegram'da duyuru yapan asistan"
    ]
  });

  const CARDS = Object.freeze({
    app: [
      { id: "adisyon", label: "Adisyon", icon: "receipt", img: "templates/art/catalog/adisyon.webp", prompt: "Kafem için masa, sipariş ve hesap bölme özellikli bir adisyon uygulaması yap." },
      { id: "stok", label: "Stok", icon: "box", img: "templates/art/catalog/stok.webp", prompt: "Depomdaki ürünleri barkodla sayan ve azalan stokta uyaran bir stok takip uygulaması yap." },
      { id: "kasa", label: "Kasa", icon: "wallet", img: "templates/art/catalog/kasa.webp", prompt: "Günlük kasa, kart ve nakit tahsilatlarını özetleyen bir kasa uygulaması yap." },
      { id: "crm", label: "CRM", icon: "users", img: "templates/art/catalog/crm.webp", prompt: "Satış ekibim için müşteri ve teklif aşamalarını izleyen bir CRM uygulaması yap." },
      { id: "klinik", label: "Klinik", icon: "clinic", img: "templates/art/catalog/klinik.webp", prompt: "Kliniğim için hasta randevu ve hatırlatma uygulaması yap." },
      { id: "fatura", label: "Fatura", icon: "file", img: "templates/art/catalog/fatura.webp", prompt: "Müşterilerime fatura kesip ödemeleri takip ettiğim bir uygulama yap." }
    ],
    site: [
      { id: "restoran", label: "Restoran", icon: "dining", img: "templates/art/catalog/restoran.webp", prompt: "Restoranım için menü, rezervasyon ve konum bölümü olan bir web sitesi yap." },
      { id: "emlak", label: "Emlak", icon: "realty", img: "templates/art/catalog/emlak.webp", prompt: "Emlak ofisim için filtrelenebilir ilanlar ve danışman iletişimi olan bir web sitesi yap." },
      { id: "pilates", label: "Pilates", icon: "heart", img: "templates/art/catalog/pilates.webp", prompt: "Pilates stüdyom için ders programı ve online kayıt olan bir web sitesi yap." },
      { id: "percem", label: "Kuaför", icon: "scissors", img: "templates/art/catalog/percem.webp", prompt: "Kuaför salonum için hizmetler, fiyatlar ve randevu alma olan bir web sitesi yap." },
      { id: "cicek", label: "Çiçekçi", icon: "flower", img: "templates/art/catalog/cicek.webp", prompt: "Çiçekçim için ürün vitrini ve teslimat tarihli sipariş olan bir web sitesi yap." },
      { id: "mimari", label: "Mimarlık", icon: "layers", img: "templates/art/catalog/mimari.webp", prompt: "Mimarlık ofisim için proje portfolyosu ve iletişim olan bir web sitesi yap." }
    ],
    game: [
      { id: "neon-drift", label: "Yarış", icon: "car", img: "catalog/inspiration/game-neon-drift.png", prompt: "Neon şehirde geçen, hızlanan ve skor tutan bir araba yarışı oyunu yap." },
      { id: "sky-defense", label: "Kule savunma", icon: "shield", img: "catalog/inspiration/game-sky-defense.png", prompt: "Uçan adalarda dalga dalga gelen düşmanlara karşı kule savunma oyunu yap." },
      { id: "crystal-puzzle", label: "Bulmaca", icon: "puzzle", img: "catalog/inspiration/game-crystal-puzzle.png", prompt: "Kristalleri eşleştirip zincir yaptığın, seviyeli bir bulmaca oyunu yap." },
      { id: "arena-trivia", label: "Bilgi yarışması", icon: "brain", img: "catalog/inspiration/game-arena-trivia.png", prompt: "Süreli sorular, jokerler ve skor tablosu olan bir bilgi yarışması oyunu yap." },
      { id: "uzay", label: "Uzay keşfi", icon: "rocket", img: "catalog/oyun.webp", prompt: "Astronotla gezegenleri keşfettiğin, kaynak topladığın bir macera oyunu yap." },
      { id: "koloni", label: "Koloni", icon: "map", img: "catalog/oyun-2.webp", prompt: "Mars'ta üs kurup kaynak yönettiğin bir strateji oyunu yap." }
    ],
    assistant: [
      { id: "whatsapp", label: "WhatsApp", icon: "chat", img: "templates/art/catalog/conn-whatsapp.webp", name: "WhatsApp asistanı", prompt: "WhatsApp'tan gelen müşteri mesajlarını yanıtlayan ve sipariş alan bir asistan." },
      { id: "sesli", label: "Sesli asistan", icon: "mic", img: "templates/art/catalog/conn-voice.webp", name: "Sesli asistan", prompt: "Telefonda arayanlara randevu veren ve soruları yanıtlayan sesli bir asistan." },
      { id: "canli-destek", label: "Canlı destek", icon: "headphones", img: "templates/art/catalog/conn-livechat.webp", name: "Canlı destek asistanı", prompt: "Web sitemde müşteri sorularını anında yanıtlayan canlı destek asistanı." },
      { id: "telegram", label: "Telegram", icon: "send", img: "templates/art/catalog/conn-telegram.webp", name: "Telegram asistanı", prompt: "Telegram kanalımda duyuru yapan ve gelen sorulara yanıt veren bir asistan." },
      { id: "eposta", label: "E-posta", icon: "mail", img: "templates/art/catalog/conn-email.webp", name: "E-posta asistanı", prompt: "Gelen e-postaları özetleyen ve yanıt taslağı hazırlayan bir asistan." },
      { id: "takvim", label: "Takvim", icon: "calendar", img: "templates/art/catalog/conn-calendar.webp", name: "Randevu asistanı", prompt: "Takvimime göre randevuları planlayan ve hatırlatma gönderen bir asistan." }
    ]
  });

  function reducedMotion() {
    try { return !!global.matchMedia?.("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
  }

  function create({ React, html, Icon }) {
    const { useEffect } = React;

    // Daktilo: yazar (hızlı), kısa bekler, siler, sonraki örneğe geçer.
    // React durumunu değiştirmez; yalnız alanın placeholder özniteliğini günceller (sayfa yeniden çizilmez).
    function useTypewriter(hostRef, kind, enabled = true) {
      const list = PHRASES[kind] || PHRASES.app;
      useEffect(() => {
        const field = () => hostRef.current?.querySelector?.("textarea, input");
        const write = (value) => { const el = field(); if (el && el.placeholder !== value) el.placeholder = value; };
        if (!enabled || reducedMotion()) { write(list[0]); return undefined; }
        let index = 0, length = 0, deleting = false, timer = 0, stopped = false;
        const tick = () => {
          if (stopped) return;
          const el = field();
          if (global.document?.hidden || !el || el.value) { timer = setTimeout(tick, 500); return; }
          const phrase = list[index];
          if (!deleting) {
            length = Math.min(phrase.length, length + 1);
            write(phrase.slice(0, length) + "▍");
            if (length === phrase.length) { deleting = true; timer = setTimeout(tick, 1400); return; }
            timer = setTimeout(tick, 32);
          } else {
            length = Math.max(0, length - 3);
            write(phrase.slice(0, length) + "▍");
            if (length === 0) { deleting = false; index = (index + 1) % list.length; timer = setTimeout(tick, 220); return; }
            timer = setTimeout(tick, 16);
          }
        };
        timer = setTimeout(tick, 260);
        return () => { stopped = true; clearTimeout(timer); write(list[0]); };
      }, [kind, enabled]);
      return list[0];
    }

    function StartKindCards({ kind = "app", onPick }) {
      const cards = CARDS[kind] || CARDS.app;
      const title = { app: "Uygulama örnekleri", site: "Web sitesi örnekleri", game: "Oyun örnekleri", assistant: "Asistan örnekleri" }[kind] || "Örnekler";
      return html`<div class="gm-kind-cards" data-kind=${kind} role="list" aria-label=${title}>
        ${cards.map((card) => html`<div role="listitem" key=${kind + card.id} class="gm-kind-card-item">
          <button type="button" class="gm-kind-card" aria-label=${card.label + " örneğiyle başla"} onClick=${() => onPick && onPick(card, kind)}>
            <img src=${card.img} alt="" loading="lazy" decoding="async" width="320" height="240"/>
            <span class="gm-kind-card-tag"><${Icon} n=${card.icon} s=${13}/><span>${card.label}</span></span>
          </button>
        </div>`)}
      </div>`;
    }

    return { useTypewriter, StartKindCards, CARDS, PHRASES };
  }

  global.GitmappStartShowcase = create;
  global.GitmappStartShowcase.CARDS = CARDS;
  global.GitmappStartShowcase.PHRASES = PHRASES;
})(typeof window !== "undefined" ? window : globalThis);
