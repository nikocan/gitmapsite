// Gitmapp v9.19.0 — Her Modül ve Bölüm İçin Bağlamsal "i" Bilgi ve Kullanım Rehberi
(function (global) {
  "use strict";

  const TOPICS = {
    ana: {
      title: "Ana Sayfa ve Hızlı Başlangıç",
      subtitle: "Fikrini yaz, seç veya hemen üret",
      what: "Buradan sıfırdan uygulama, web sitesi ya da oyun başlatabilir; kişisel asistanını kurabilir ve hazır koleksiyonlara tek dokunuşla geçebilirsin.",
      steps: [
        "Ortadaki kutuya yapmak istediğin ürünü sade Türkçe ile yaz (istersen ekran görüntüsü ekle).",
        "Altındaki hızlı kısayollardan şablon, asistan veya hazır vitrin seçebilirsin.",
        "Başlat’a bastığında Stüdyo otomatik olarak açılır ve çalışmayı canlı önizlemeyle kurar."
      ],
      tip: "Uzun tariflere gerek yok; önce kısa bir fikirle başla, ardından Stüdyo’da adım adım büyüt."
    },
    magaza: {
      title: "Keşfet Vitrini",
      subtitle: "Hazır çalışan projeler ve oyunlar",
      what: "Sektörlere göre hazırlanmış çalışan web siteleri, yönetim panelleri ve oyunları inceleyip kendi çalışmana başlangıç yapabileceğin vitrindir.",
      steps: [
        "Kategori veya arama kutusuyla aradığın sektörü bul.",
        "Beğendiğin kartı açıp canlı ekranları incele.",
        "‘Stüdyo’da düzenle’ ile kendi markana göre anında uyarla."
      ],
      tip: "Bir vitrin tasarımını kendi mevcut projene yeni bir sayfa veya bölüm olarak da aktarabilirsin."
    },
    studio: {
      title: "Stüdyo Akışı",
      subtitle: "Sohbet ederek canlı ürün geliştirme",
      what: "Stüdyo sohbeti fikrini çalışan HTML/uygulama koduna çevirir; sağdaki önizlemede sonucu anında görüp dokunarak düzenlemeni sağlar.",
      steps: [
        "Alt alandan istediğin değişikliği yaz; @ ile bağlam, / ile hızlı komut ekle.",
        "Sohbet uzadıkça üstteki sabit durum çubuğundan plan belgesine, adımlara ve akış geçmişine tek tıkla dön.",
        "Teknik hatalar arka planda otomatik olarak iyileştirilir."
      ],
      tip: "Üstteki sabit çubuktaki PLAN.md veya DNA kısayolları sayfa yukarıda kalsa bile her an elinin altındadır."
    },
    preview: {
      title: "Canlı Önizleme ve Hızlı Araçlar",
      subtitle: "Masaüstü, tablet, telefon ve hızlı geçişler",
      what: "Üretilen tasarımı gerçek cihaz ölçülerinde deneyebileceğin ve üst çubuktaki düğmelerle Düzenle, Web veya Plan ekranlarına tek tıkla geçebileceğin alandır.",
      steps: [
        "Sol üstten Telefon, Tablet veya Masaüstü görünümünü seçerek uyumu kontrol et.",
        "Sağ üstteki ‘Düzenle’, ‘Web’ ve ‘Plan’ ikonlarıyla doğrudan ilgili çalışma moduna geç.",
        "Öğe seç veya Metni düzenle ile sayfadaki yazıya ya da bileşene doğrudan dokun."
      ],
      tip: "Bir görseli değiştirmek için ‘Görseller’ menüsünü veya Tasarım Düzenleyici içindeki ‘Görseli değiştir’ düğmesini kullanabilirsin."
    },
    design: {
      title: "Tasarım Düzenleyici",
      subtitle: "Kod yazmadan görsel düzenleme",
      what: "Sayfadaki herhangi bir başlığı, düğmeyi, bölümü veya görseli seçip rengini, boyutunu, konumunu, animasyonunu ve görselini anında değiştirmeni sağlar.",
      steps: [
        "‘Seç’ açıkken sayfadaki bir öğeye dokun.",
        "Yüzen araç kutusundan veya sağdaki Özellikler panelinden renk, yazı, boşluk ve animasyon ayarla.",
        "İşin bitince sağ üstteki ‘Kaydet’ ile değişiklikleri canlı taslağa işle."
      ],
      tip: "Görsel bir öğe seçiliyken alt satırdaki ‘Görseli değiştir’ düğmesiyle kredi harcamadan yeni görsel yükleyebilirsin."
    },
    web: {
      title: "Web Gezgini ve Tasarım DNA’sı",
      subtitle: "Herhangi bir web sitesini tara, DNA ve şablon çıkar",
      what: "Bir web adresini açıp sayfanın tüm renklerini, yazı tiplerini, banner yerleşimini, ikonlarını ve etkileşim DNA’sını çıkararak kendi tasarımına dönüştürür.",
      steps: [
        "Adres çubuğuna incelemek istediğin site adresini yaz veya ara.",
        "‘Sihirli Yakala’ veya alt şeritteki DNA düğmesiyle sitenin tam tasarım DNA’sını çıkar.",
        "‘DNA ile Örnek HTML Oluştur & Şablonlara Ekle’ ile aynı renklerde örnek sayfa üret veya Stüdyo’ya aktar."
      ],
      tip: "Yakalanan sitenin masaüstü, mobil ve tam sayfa ekran görüntüleri farklı isimlerle otomatik kaydedilir; dilediğin görseli değiştirebilirsin."
    },
    screenshots: {
      title: "Ekran Görüntüleri ve Görsel Akışları",
      subtitle: "Görüntü yakala, değiştir, arka plana koy veya geliştir",
      what: "Taranan sitenin masaüstü, mobil ve tam sayfa ekran görüntülerini ve sayfadaki görselleri farklı adlarla sunar; her görsel için hazır tasarım akışları sağlar.",
      steps: [
        "‘Tasarımı geliştir’: Seçilen ekran görüntüsünü referans alarak Stüdyo’da geliştirme başlatır.",
        "‘Arka planda kullan’: Görseli önizlemeye gönderip arka plan veya banner alanına tek tıkla yerleştirir.",
        "‘Görseli değiştir’: Sayfa içindeki bir görseli kendi görselinle veya galeriden seçtiğin yeni bir görselle değiştirir."
      ],
      tip: "‘Atölyede aç’ ile ekran görüntüsünün eğikliğini düzeltebilir, kırpabilir veya temizleyebilirsin."
    },
    desk: {
      title: "Plan ve Dağıtım Merkezi",
      subtitle: "PLAN.md belgesi, paketleme ve canlıya çıkış",
      what: "Projenin PLAN.md yol haritasını inceleyip notlar ekleyeceğin, ZIP/GitHub/mobil paket hazırlayacağın ve siteni canlı yayına alacağın merkezdir.",
      steps: [
        "‘PLAN.md’ sekmesinde yapım kapsamını oku, kendi notlarını ekle veya indir.",
        "‘Dağıtım’ sekmesinde kontrolleri çalıştır, paketi indir veya GitHub PR oluştur.",
        "‘Web’de yayınla’ ile çalışmanı anında canlı bağlantıya taşı."
      ],
      tip: "Projenin gelişim sürecinde sohbetten uzaklaşsan bile üst çubuktaki PLAN.md kısayolundan bu ekrana dönebilirsin."
    },
    sablonlar: {
      title: "Tasarım Şablonları ve DNA Örnekleri",
      subtitle: "Hazır çalışan şablonlar ve kendi çıkardığın DNA sayfaları",
      what: "Hazır çalışan sektör şablonlarını ve Web Gezgini’nden DNA çıkararak oluşturduğun örnek HTML sayfalarını tek koleksiyonda sunar.",
      steps: [
        "Üst bölümdeki ‘Tasarlanan & DNA Şablonlarım’ alanında webden ürettiğin örnek HTML şablonlarını hemen gör.",
        "Kategori, tür veya arama ile çalışan şablonlar arasından dilediğini seç.",
        "‘Önizle’ ile tüm ekranlara bak, ‘Kullan’ ile Stüdyo’da düzenlemeye başla."
      ],
      tip: "Artık örnek şablonlar 3 adetle sınırlı değildir; tüm uyumlu şablonları ve DNA örneklerini burada bulabilirsin."
    },
    image: {
      title: "Görsel Atölyesi",
      subtitle: "Kırp, perspektif düzelt, iyileştir ve sayfaya yerleştir",
      what: "Ekran görüntüsü veya ürün fotoğraflarını düzenlemeni, eğik çekilmiş ekranları düzeltmeni, arka plan saydamlaştırmanı ve doğrudan sayfana yerleştirmeni sağlar.",
      steps: [
        "‘Yükle’ veya proje görsellerinden düzenlemek istediğin resmi seç.",
        "‘Ekranı düzelt’ veya ‘İyileştir’ araçlarıyla görseli hazırla.",
        "‘Önizlemeye yerleştir’ veya ‘Görselden tasarla’ ile projene uygula."
      ],
      tip: "Üçlü yan yana ekran görüntülerinde üst menüden tekil ekranı otomatik bölebilirsin."
    },
    form: {
      title: "Formlar Görünümü",
      subtitle: "Sayfadaki form alanlarının yapısı",
      what: "Üretilen web sayfası veya uygulama içindeki tüm form alanlarını, türlerini ve zorunluluk kurallarını özetler.",
      steps: [
        "Sayfadaki her formun alan listesini buradan kontrol et.",
        "Eksik gördüğün alanlar varsa ‘Canlıda dene’ ile test et veya Stüdyo sohbetinden yeni form iste."
      ],
      tip: "JavaScript ile açılan modallardaki formlar canlı önizleme açıldığında görünür."
    },
    activity: {
      title: "Proje Alanı ve Etkinlik",
      subtitle: "Medya, geçmiş ve proje güncellemeleri",
      what: "Bu proje içindeki tüm görselleri, değişiklik özetlerini, sürümleri ve son güncelleme kayıtlarını bir arada sunar.",
      steps: [
        "Proje görsellerini buradan sürükleyip önizlemeye bırakabilirsin.",
        "Güncellemeler listesinden önceki adımlarda nelerin değiştiğini incele."
      ],
      tip: "Görseli önizlemedeki bir kartın üzerine bırakarak veya dokunarak kolayca değiştirebilirsin."
    },
    tools: {
      title: "Araçlar, Görsel Üretici ve Canva",
      subtitle: "Projene özel görsel, ikon ve medya üret",
      what: "Sayfan veya uygulaman için sıfırdan görsel üretebileceğin, mevcut görselleri yönetebileceğin ve Canva bağlantılarını kullanabileceğin araç kutusudur.",
      steps: [
        "İhtiyacın olan görsel sahnesini Türkçe tarif ederek üret.",
        "Çıkan görseli doğrudan önizlemeye yerleştir veya Görsel Atölyesi’nde düzenle."
      ],
      tip: "Üretilen her görsel projenin medya çekmecesinde otomatik saklanır."
    },
    code: {
      title: "Kod ve Dosyalar",
      subtitle: "Kaynak kodu incele, karşılaştır ve düzenle",
      what: "Projenin HTML/CSS/JS dosyalarını satır satır görmeni, önceki sürümle farkları incelemeni ve GitHub’a kaydetmeni sağlar.",
      steps: [
        "‘İncele’ sekmesinde son değişen satırları gör.",
        "‘Kod’ sekmesinde dosyayı doğrudan düzenleyip kaydedebilirsin.",
        "Hazır olduğunda sağ üstten ‘Kaydet’ veya ‘Commit’ ile sürüm al."
      ],
      tip: "Küçük metin veya etiket düzeltmelerini burada kredi harcamadan yapabilirsin."
    },
    server: {
      title: "Sunucu ve E-posta Ayarları",
      subtitle: "Barındırma, alan adı ve SMTP yönetimi",
      what: "Hostinger veya kendi VPS/cPanel sunucunu bağlayarak projelerini tek yerden barındırmanı ve sunucu e-posta hesaplarını yönetmeni sağlar.",
      steps: [
        "‘Yeni Sunucu Ekle’ ile sunucu profilini veya Hostinger bağlantını kaydet.",
        "‘Sunucu Mail Ayarları’ sekmesinden SMTP testini ve alan adı e-postalarını yönet."
      ],
      tip: "Sunucu anahtarların sunucu tarafında şifreli olarak saklanır, tarayıcıda açık tutulmaz."
    },
    oti: {
      title: "Oti Asistan — Sessiz Takip ve Hata Analizi",
      subtitle: "İstemedikçe konuşmaz, arka planda yaptıklarını ve hataları izler",
      what: "Oti artık kendi kendine sürekli konuşmaz veya sesli bildirim yağdırmaz. Bunun yerine Gitmapp içinde gezdiğin sayfaları, çalıştırdığın adımları ve oluşan tüm hataları sessizce takip eder.",
      steps: [
        "Oti’yi açıp ‘Arka Plan Takibi & Hatalar’ bölümünden son işlemlerini ve yakalanan hataları tek listede gör.",
        "Bir hata varsa ‘Oti ile çöz’ düğmesiyle hatayı doğrudan düzelttir.",
        "Sesli görüşmek istediğinde sağ üstteki telefon/mikrofon düğmesine bas; simgeye küçülttüğünde mikrofon otomatik sessize alınır."
      ],
      tip: "‘Arka planda neler yaptım, hata var mı?’ diye yazarak da anında özet alabilirsin."
    },
    "dot-fabrika": {
      title: "Asistanlarım (Kişisel Ajan Stüdyosu)",
      subtitle: "Telefonuna özel sesli ve mini uygulama asistanı",
      what: "Kendin veya ekibin için CRM, randevu, stok, kasa ya da özel iş akışlarına sahip kişisel mobil asistanlar kurmanı sağlar.",
      steps: [
        "‘Adım adım kur’ ile asistanının amacını seç veya hazır şablonlardan birini dene.",
        "Telefon önizlemesinde dokunmatik ekranları ve araçları test et.",
        "Hazır olduğunda QR kod veya bağlantı ile cep telefonuna kur."
      ],
      tip: "148+ hazır araç kataloğundan asistanına yeni özellikler ekleyebilirsin."
    },
    ajanlar: {
      title: "Ajan Operasyon Merkezi",
      subtitle: "Otomatik çalışan görev ajanları",
      what: "Web sitelerini ve sunucularını düzenli kontrol eden, güvenlik, SEO ve performans görevlerini yürüten özel ajanları yönetmeni sağlar.",
      steps: [
        "‘Yeni ajan’ ile hazır şablonlardan bir görev ajanı oluştur.",
        "Çalışma saatlerini ve bildirim tercihlerini belirle.",
        "‘Tüm çalıştırmalar’ sekmesinden geçmiş sonuçları incele."
      ],
      tip: "Tüm ajanlar otomatik olarak Neon Orkestra akıllı yönlendirmesiyle çalışır."
    },
    yonetim: {
      title: "Yönetim Merkezi",
      subtitle: "Sistem sağlığı, kullanıcılar ve Core Agent",
      what: "Platform yöneticisinin tüm siparişleri, projeleri, Core Agent bulgularını ve yapay zekâ altyapısını tek ekrandan izlediği yönetim alanıdır.",
      steps: [
        "Üst kartlardan bekleyen siparişleri, kullanıcıları ve yayındaki projeleri aç.",
        "Core Agent sekmesinden otomatik denetim bulgularını incele ve onayla.",
        "Sol menüden ‘Yapay zekâ sağlayıcıları’ ekranına geçerek arka plan modellerini yönet."
      ],
      tip: "Düzenli bakım ve maliyet kontrolleri yalnız yönetici yetkisiyle görünür."
    },
    "yapay-zeka": {
      title: "Yönetici Yapay Zekâ ve Neon Orkestra Ayarları",
      subtitle: "Yalnız yönetici görür · Kullanıcılarda her zaman otomatiktir",
      what: "Gitmapp genelinde tüm kullanıcılar Antigravity Neon Orkestra motorunu otomatik kullanır ve dil modeli seçimi görmez. Sağlayıcı anahtarlarını ve arka plan rol modellerini yalnız buradan yönetirsin.",
      steps: [
        "Gemini, OpenAI ve OpenRouter anahtarlarını tanımlayıp test et.",
        "Neon Orkestra yönlendirme sırasını ve görev bazlı arka plan modellerini ihtiyacına göre ayarla.",
        "Canlı trafik ve maliyet tablosundan aktif sağlayıcıyı anlık takip et."
      ],
      tip: "Kullanıcı tarafındaki tüm ekranlarda dil modeli seçicileri gizlidir; her şey arka planda kesintisiz yönetilir."
    }
  };

  function getTopic(id) {
    return TOPICS[id] || TOPICS.ana;
  }

  function makeComponent({ React, html, Icon }) {
    const { useState, useRef, useEffect, useId } = React;

    function InfoHelp({ topic = "ana", compact = true, label = "", className = "" }) {
      const info = getTopic(topic);
      const [open, setOpen] = useState(false);
      const btnRef = useRef(null);
      const popRef = useRef(null);
      const popId = useId();

      const positionPopover = () => {
        const btn = btnRef.current;
        const pop = popRef.current;
        if (!btn || !pop) return;
        const r = btn.getBoundingClientRect();
        const pw = Math.min(360, window.innerWidth - 24);
        const ph = pop.offsetHeight || 260;
        const below = r.bottom + 8 + ph <= window.innerHeight - 12;
        const top = below ? r.bottom + 8 : Math.max(12, r.top - ph - 8);
        const left = Math.max(12, Math.min(r.right - pw, window.innerWidth - pw - 12));
        pop.style.top = Math.round(top) + "px";
        pop.style.left = Math.round(left) + "px";
      };

      const close = () => setOpen(false);

      useEffect(() => {
        const pop = popRef.current;
        if (!pop) return;
        if (open) {
          try {
            if (typeof pop.showPopover === "function" && !pop.matches(":popover-open")) {
              pop.showPopover();
            } else {
              pop.classList.add(":popover-open");
              pop.style.display = "block";
            }
          } catch {
            pop.classList.add(":popover-open");
            pop.style.display = "block";
          }
          requestAnimationFrame(positionPopover);
        } else {
          try {
            if (typeof pop.hidePopover === "function" && pop.matches(":popover-open")) {
              pop.hidePopover();
            }
          } catch {}
          pop.classList.remove(":popover-open");
          pop.style.display = "";
        }
      }, [open]);

      useEffect(() => {
        if (!open) return;
        const onDown = (e) => {
          if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
          close();
        };
        const onKey = (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            close();
            btnRef.current?.focus?.({ preventScroll: true });
          }
        };
        const onReposition = () => positionPopover();
        document.addEventListener("pointerdown", onDown, true);
        document.addEventListener("keydown", onKey, true);
        window.addEventListener("resize", onReposition);
        window.addEventListener("scroll", onReposition, true);
        return () => {
          document.removeEventListener("pointerdown", onDown, true);
          document.removeEventListener("keydown", onKey, true);
          window.removeEventListener("resize", onReposition);
          window.removeEventListener("scroll", onReposition, true);
        };
      }, [open]);

      const btnTitle = `${info.title} · Nasıl çalışır?`;
      return html`<span class=${"gm-info-tip-wrap" + (className ? " " + className : "")}>
        <button
          ref=${btnRef}
          type="button"
          class=${"gm-info-tip-btn" + (compact && !label ? " is-compact" : "")}
          aria-label=${btnTitle}
          title=${btnTitle}
          aria-expanded=${open}
          aria-controls=${popId}
          onClick=${(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
            try {
              global.__gmTrack?.("help_open", { query: topic, category: "help" });
            } catch {}
          }}
        >
          <${Icon} n="info" s=${15}/>
          ${label && html`<span>${label}</span>`}
        </button>
        <div
          ref=${popRef}
          id=${popId}
          class="gm-info-popover"
          popover="manual"
          role="dialog"
          aria-label=${info.title}
        >
          <div class="gm-info-pop-head">
            <div class="gm-info-pop-title">
              <span class="gm-info-pop-badge" aria-hidden="true"><${Icon} n="info" s=${14}/></span>
              <div>
                <strong>${info.title}</strong>
                ${info.subtitle && html`<small>${info.subtitle}</small>`}
              </div>
            </div>
            <button type="button" class="gm-info-pop-close" aria-label="Yardımı kapat" onClick=${close}>
              <${Icon} n="x" s=${15}/>
            </button>
          </div>
          <div class="gm-info-pop-sec">
            <h4>Ne yapar?</h4>
            <p>${info.what}</p>
          </div>
          ${info.steps?.length > 0 && html`<div class="gm-info-pop-sec">
            <h4>Nasıl kullanılır?</h4>
            <ol>${info.steps.map((s, idx) => html`<li key=${idx}>${s}</li>`)}</ol>
          </div>`}
          ${info.tip && html`<div class="gm-info-pop-tip"><strong>İpucu:</strong> ${info.tip}</div>`}
        </div>
      </span>`;
    }

    global.GitmappInfoHelp = {
      ...(global.GitmappInfoHelp || {}),
      TOPICS,
      getTopic,
      Button: InfoHelp
    };

    return { InfoHelp, TOPICS, getTopic };
  }

  global.GitmappInfoHelp = {
    ...(global.GitmappInfoHelp || {}),
    TOPICS,
    getTopic,
    makeComponent,
    Button: function MissingInfoHelp() { return null; }
  };
})(typeof window !== "undefined" ? window : globalThis);
