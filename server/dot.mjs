import { registerOtiFollow } from "./oti-follow.mjs";
import { CAPS, MODES } from "./fleet-perms.mjs";
import { createHash, randomUUID } from "node:crypto";
import { newPushKey, pushSubscription, sendDotPush } from "./dot-push.mjs";
import {
  DOT_GROUNDING_RULES,
  buildDotSystemContext,
  buildDotSovereignPrompt,
  listOpenDevelopments,
  parseSovereignReply,
  runDotChatWithFailover,
  verifyLiveUrl,
  searchDotSkills,
  DOT_TOOL_CATALOG,
  USER_NAVIGATION_VIEWS,
  ADMIN_NAVIGATION_VIEWS
} from "./dot-brain.mjs";
import { createOpenAIRealtimeCall, openAIRealtimeVoice, OPENAI_TRANSCRIPTION_MODEL } from "./openai-realtime.mjs";
import { createGeminiLiveToken, geminiLiveModel } from "./gemini-live.mjs";
import { createDotVoiceQuota } from "./dot-voice-quota.mjs";
import { analyzeLocalBranchRelations } from "./version-control.mjs";
import {
  resolveCandidateRepos,
  shouldCollectRepoEvidence,
  collectRepoEvidence,
  sanitizeTrace,
  parseRoadmapCommand,
  applyRoadmapCommand,
  ensureRoadmapTable,
  loadActiveRoadmap,
  saveRoadmap,
  sanitizeRoadmapPhases
} from "./dot-evidence.mjs";

const prefix = "/api/admin/dot";
const liveStates = ["calisiyor", "soru"];
const workStates = ["acik", "hazir", "test", "durduruldu", "sorun"];
const ID = /^[A-Za-z0-9_-]{8,128}$/;
const tool = (name, description, properties = {}, required = Object.keys(properties)) => ({
  type: "function", name, description,
  parameters: { type: "object", properties, required, additionalProperties: false }
});
const string = description => ({ type: "string", description });
const baseInstructions = [
  "Sen Oti, Gitmapp'in sesli çalışma asistanısın. Doğal ve kısa Türkçe konuş, kullanıcıya sen diye hitap et.",
  "Adın Oti; Gitmapp'in Gemini 4 Live ses motoruyla çalışırsın. Kendini asla ChatGPT, OpenAI, GPT veya başka bir asistan olarak tanıtma.",
  "Kullanıcı geliştirmeni istediğinde kapsamı netleştir. Açık bir proje varsa kod_oner aracına tek başına anlaşılır bir görev özeti ver.",
  "Kod önerisi sadece ekranda onay bekler. Kullanıcı onaylayana kadar işe başladığını söyleme. Aktif bir işe ek istek gelirse yine kod_oner kullan.",
  "Bir işin durumunu sorarsa ve proje açıksa kod_durumu kullan. Aracın döndürdüğü durumu esas al. Yayın, birleştirme, hesap ve ödeme işlemi yapamazsın.",
  "Kullanıcı açıkça hatırlatma istiyorsa, tarih ve saat kesinleştiğinde hatirlatma_ekle aracını kullan. Saat belirsizse sor. Başarılı kayıt dönmeden kaydettiğini söyleme.",
  "Kullanıcı ekrandaki öneriyi sözle onaylarsa ('onayladım', 'evet başla') oneriyi_onayla aracını kullan; araç sonucu gelmeden işin başladığını söyleme.",
  ...DOT_GROUNDING_RULES
].join("\n");
const workspaceInstructions = [
  "Gelen kutusu, notlar, uygulama envanteri, 3B Uzamsal Beyin pencereleri, SLA gözcüsü ve interaktif Oti Sahnesi araçlarına erişimin var.",
  "Kullanıcı e-postalarını sorduğunda mail_kutusu_getir veya mail_oku kullan; acil, önemli ve özet başlıklarıyla kısaca sun ve sahne_goster ile mail kutusunu aç.",
  "Kullanıcı yanıt yazmak veya yeni mail göndermek istediğinde mail_yanit_taslagi aracını kullan. Gönderim her zaman ekranda kullanıcı onayı bekler; onaylanmadan gönderildiğini söyleme.",
  "Kullanıcı not almak istediğinde not_kaydet kullan; kayıtlı notları sorarsa notlari_getir kullan.",
  "Kullanıcı uygulamada kaç belge, ekran, web sayfası, istatistik, iş, PR, bağlantı/connector, beceri, şablon veya sunum olduğunu sorduğunda uygulama_envanteri aracını çağır ve sahne_goster ile ekranda tasarımsal, interaktif olarak sun.",
  "Kullanıcı mailleri, envanter/sunumu, kişisel ajanları, tasarımı, becerileri, MCP bağlantılarını veya canlı önizlemeyi 3B uzamsal sahnede açmak istediğinde uzamsal_pencere_ac aracını çağır.",
  "Kullanıcı SLA taraması, kritik bulgu, bekleyen Kişisel Ajanlar onayı veya 48 saati aşan talepleri sorduğunda sla_tara aracını çağırıp sonucu kısaca seslendir.",
  "Ekrana bir 3D bildirim geldiğinde veya ekranda bir sunum/mail açıkken, kullanıcının sesli yönlendirmesiyle aynı öğe üzerinden devam et (yanıt yaz, hatırlat, not al, sonraki slayta geç veya sahneyi güncelle)."
].join("\n");
const baseTextInstructions = [
  "Sen Oti, Gitmapp çalışma asistanısın. Kısa ve doğal Türkçe yaz.",
  "Yanıtını yalnız bir JSON nesnesi olarak ver: {\"reply\":\"yanıt\",\"proposal\":null}.",
  "Son kullanıcı mesajında açıkça üretim ya da değişiklik isteniyorsa ve bir proje veya Stüdyo oturumu açıksa proposal alanına {\"kind\":\"work\",\"text\":\"görev özeti\"} koy.",
  "Son kullanıcı mesajında açıkça hatırlatma isteniyorsa ve tarih ile saat kesinleştiyse proposal alanına {\"kind\":\"reminder\",\"title\":\"hatırlatma\",\"at\":\"saat farkı içeren ISO 8601 tarih\"} koy. Belirsiz saat için soru sor.",
  "Öneri ekranda onay bekler. İşe başladığını veya hatırlatmayı kaydettiğini söyleme. Yayın, birleştirme, hesap ve ödeme eylemi önerme. Çalışma durumunu verilen bağlamdan yanıtla."
].join("\n");
const workspaceTextInstructions = [
  "Eğer kullanıcı e-posta taslağı istiyorsa proposal alanına {\"kind\":\"mail_draft\",\"to\":\"alici@ornek.com\",\"subject\":\"konu\",\"body\":\"mesaj\"} koyabilirsin (onay bekler).",
  "Eğer kullanıcı not kaydetmek istiyorsa proposal alanına {\"kind\":\"note\",\"title\":\"başlık\",\"body\":\"içerik\"} koyabilirsin.",
  "Eğer kullanıcı mailleri, notları, hatırlatıcıları, uygulama envanterini (belge/ekran/PR/connector/beceri/şablon) veya sunumu ekranda görmek istiyorsa JSON içine isteğe bağlı \"stage\":{\"view\":\"ozet|mail|notlar|envanter|sunum\",\"title\":\"başlık\",\"topic\":\"konu\"} alanı ekle."
].join("\n");

function zoneOf(value) {
  try { return new Intl.DateTimeFormat("tr-TR", { timeZone: value || "Europe/Istanbul" }).resolvedOptions().timeZone; }
  catch { return "Europe/Istanbul"; }
}

function reminderTime(value) {
  if (typeof value !== "string") return NaN;
  const parts = value.match(/^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-]\d\d:\d\d)$/);
  if (!parts) return NaN;
  const [, year, month, day] = parts.map(Number);
  const calendarDay = new Date(Date.UTC(year, month - 1, day));
  if (calendarDay.getUTCMonth() + 1 !== month || calendarDay.getUTCDate() !== day) return NaN;
  return Date.parse(value);
}

const dotTime = (zone, now) => new Intl.DateTimeFormat("tr-TR", {
  timeZone: zone, dateStyle: "full", timeStyle: "long", hourCycle: "h23"
}).format(now) + " (" + zone + ")";

const STAGE_VIEWS = new Set(["ozet", "mail", "notlar", "envanter", "sunum"]);

function parseTextReply(value, canWork, now, allowWorkspace = false) {
  let parsed;
  try { parsed = JSON.parse(value.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "")); }
  catch { return { text: value }; }
  if (typeof parsed?.reply !== "string" || !parsed.reply.trim()) return { text: "Yanıt alınamadı. Mesajı yeniden gönderebilirsin." };
  const text = parsed.reply.trim();
  const out = { text };
  if (allowWorkspace && parsed.stage && STAGE_VIEWS.has(parsed.stage.view)) {
    out.stage = {
      view: parsed.stage.view,
      title: typeof parsed.stage.title === "string" ? parsed.stage.title.trim().slice(0, 140) : "",
      topic: typeof parsed.stage.topic === "string" ? parsed.stage.topic.trim().slice(0, 140) : ""
    };
  }
  const proposal = parsed.proposal;
  if (proposal?.kind === "work" && canWork && typeof proposal.text === "string" && proposal.text.trim().length >= 8) {
    return { ...out, proposal: { kind: "work", text: proposal.text.trim().slice(0, 4000) } };
  }
  if (proposal?.kind === "reminder" && typeof proposal.title === "string") {
    const title = proposal.title.trim();
    const due = reminderTime(proposal.at);
    if (title.length >= 2 && title.length <= 240 && due > now && due < now + 366 * 86400000) {
      return { ...out, proposal: { kind: "reminder", title, at: proposal.at } };
    }
  }
  if (allowWorkspace && proposal?.kind === "mail_draft" && typeof proposal.to === "string" && typeof proposal.subject === "string" && typeof proposal.body === "string") {
    const to = proposal.to.trim().slice(0, 200);
    const subject = proposal.subject.trim().slice(0, 240);
    const body = proposal.body.trim().slice(0, 8000);
    if (/@/.test(to) && subject.length >= 1 && body.length >= 2) {
      return { ...out, proposal: { kind: "mail_draft", to, subject, body } };
    }
  }
  if (allowWorkspace && proposal?.kind === "note" && (typeof proposal.title === "string" || typeof proposal.body === "string")) {
    const title = String(proposal.title || "").trim().slice(0, 180);
    const body = String(proposal.body || title).trim().slice(0, 4000);
    if (title.length >= 1 || body.length >= 2) {
      return { ...out, proposal: { kind: "note", title: title || body.slice(0, 60), body } };
    }
  }
  return out;
}

const optTool = (name, description, properties = {}, required = []) => ({
  type: "function", name, description,
  parameters: { type: "object", properties, required, additionalProperties: false }
});

function realtimeDot({ project, studio = false, orchestrate = false, policy = "auto", screen = "ana", zone, now = Date.now(), model = "gpt-realtime-2.1", workspace = false, mail = false, adminMode = false, workspaceMode = "", sysContext = null }) {
  const timing = dotTime(zone, now);
  const extraTools = [];
  if (mail && adminMode) {
    extraTools.push(
      tool("mail_kutusu_getir", "Kullanıcının gelen kutusunu okur ve özet, acil veya önemli e-postaları getirir.", {
        klasor: string("Klasör: ozet, acil, onemli, tumu veya gonderilenler"),
        arama: string("İsteğe bağlı arama kelimesi")
      }, ["klasor"]),
      tool("mail_oku", "Belirli bir e-postanın tam içeriğini okur.", {
        id: string("E-posta kimliği")
      }),
      tool("mail_yanit_taslagi", "E-posta yanıtı veya yeni e-posta taslağı oluşturur ve ekranda kullanıcı onayına sunar. Onaysız göndermez.", {
        alici: string("Alıcı e-posta adresi"),
        konu: string("E-posta konusu"),
        icerik: string("E-posta gövde metni"),
        yanitlanan_id: string("Yanıtlanan e-posta kimliği, yeni e-posta için boş bırakılabilir")
      }, ["alici", "konu", "icerik"])
    );
  }
  if (workspace) {
    extraTools.push(
      tool("not_kaydet", "Kullanıcının notlarına yeni bir not kaydeder.", {
        baslik: string("Kısa not başlığı"),
        icerik: string("Not içeriği"),
        etiketler: string("Virgülle ayrılmış isteğe bağlı etiketler")
      }, ["baslik", "icerik"]),
      tool("notlari_getir", "Kullanıcının kayıtlı notlarını listeler veya arar.", {
        arama: string("İsteğe bağlı arama metni")
      }, [])
    );
    if (adminMode) {
      extraTools.push(
        tool("uygulama_envanteri", "Uygulamadaki belgeler, ekranlar, web sayfaları, istatistikler, işler, PR'lar, bağlantılar, beceriler ve şablonların güncel sayı ve listesini okur.", {
          kapsam: string("Kapsam: all, apps, docs, work, stats, connectors, skills, templates, mail veya reminders")
        }, ["kapsam"]),
        tool("sahne_goster", "Çalışma sahnesini ekranda tasarımsal, interaktif bir sunum veya çalışma görünümü olarak açar ya da günceller.", {
          gorunum: string("Görünüm: ozet, mail, notlar, envanter, sunum"),
          baslik: string("Sahne başlığı"),
          odak_id: string("Varsa odaklanılacak mail, not, proje veya slayt kimliği"),
          komut: string("Varsa slayt/sahne komutu: sonraki_slayt, onceki_slayt, sunum_uret, yenile")
        }, ["gorunum"]),
        tool("bildirim_islem", "Ekrandaki bildirimi kapatır veya işlendi olarak işaretler.", {
          bildirim_id: string("Bildirim kimliği"),
          islem: string("İşlem: dismissed, acted veya read")
        }, ["bildirim_id", "islem"]),
        optTool("uzamsal_pencere_ac", "3B Uzamsal sahnede ilgili yüzen pencereyi açar veya odak büyütür.", {
          pencere: { type: "string", enum: ["mail", "stage", "factory", "design", "skills", "mcp", "code", "preview"], description: "Açılacak 3B pencere: mail, stage, factory, design, skills, mcp, code veya preview" },
          odakla: { type: "boolean", description: "True ise pencereyi merkez odak görünümüne büyütür" }
        }, ["pencere"]),
        optTool("sla_tara", "Kritik Core Agent bulguları, bekleyen Fabrika İnsan Onayları, acil e-postalar ve 48 saati aşan talepler için operasyon/SLA taraması çalıştırır.", {}, [])
      );
    }
  }
  const allowedViews = Object.keys(adminMode ? ADMIN_NAVIGATION_VIEWS : USER_NAVIGATION_VIEWS);
  if (orchestrate) {
    return {
      type: "realtime", model, output_modalities: ["audio"], max_output_tokens: 900,
      instructions: buildDotSovereignPrompt({ channel: "voice", timing, context: sysContext, policy, project, studio, adminMode, workspaceMode }) +
        (workspace && adminMode ? "\n" + workspaceInstructions : "") +
        (adminMode ? "\nYetki: Yönetici Modu (Yönetim + Stüdyo tam yetkili)." : "") +
        "\nAktif ekran: " + String(screen || "ana") + ".",
      audio: {
        input: { transcription: { model: OPENAI_TRANSCRIPTION_MODEL, language: "tr" },
          noise_reduction: { type: "near_field" },
          turn_detection: { type: "semantic_vad", eagerness: "auto", create_response: true, interrupt_response: true } },
        output: { voice: "marin" }
      },
      tool_choice: "auto",
      tools: [
        tool("ekran_durumu", "Kullanıcının şu an baktığı ekranı, açık Stüdyo/depo projesini, aktif çalışma dalını ve varsa son hatayı canlı okur."),
        optTool("yeni_proje_baslat", "Yalnızca ne üretileceği konuşularak netleştiğinde ve kullanıcı başlatmayı onayladığında sıfırdan yeni uygulama, web sitesi veya oyun projesi önerir/başlatır. 'Yeni bir çalışma yapabilir miyiz?' gibi genel veya belirsiz sorularda ASLA çağırma; önce sorarak fikri netleştir.", {
          text: string("Üretilecek uygulamanın, sitenin veya oyunun net ve kapsamlı Türkçe tarifi"),
          kind: { type: "string", enum: ["app", "site", "game"], description: "Hedef proje türü: app, site veya game" },
          template: string("İsteğe bağlı hazır şablon adı veya kimliği")
        }, ["text"]),
        tool("studyo_oner", "Yalnızca somut ve netleştirilmiş bir üretim/değişiklik görevi olduğunda Stüdyo önerisi hazırlar. Belirsiz veya sohbet amaçlı sorularda ASLA çağırma.", { text: string("Stüdyo için net görev metni") }),
        tool("studyo_durumu", "Açık Stüdyo oturumunun güncel çalışma durumunu, önizleme hazır mı bilgisini ve son hatayı okur."),
        optTool("studyo_ayar", "Stüdyo'da önizleme/tasarım/kod paneli açar, kontrol eder, kaydeder veya Canlıya Al çekmecesini hazırlar.", {
          action: { type: "string", enum: ["onizleme_ac", "tasarim_ac", "kod_ac", "kontrol_et", "kaydet", "yayin_hazirla"], description: "Uygulanacak Stüdyo eylemi" }
        }, ["action"]),
        optTool("dal_durumu", "Aktif veya seçili projenin dallarını, main farklarını ve açık çekme isteklerini (PR) listeler.", {
          appId: string("İsteğe bağlı proje kimliği")
        }, []),
        optTool("dal_ac", "Projede yeni bir çalışma dalı açar ve Geliştir ekranında bu dalda devam edilmesini sağlar.", {
          name: string("Dal adı, ör. ozellik/randevu-ekrani"),
          base: string("İsteğe bağlı kaynak dal (varsayılan mevcut dal veya main)"),
          appId: string("İsteğe bağlı proje kimliği")
        }, ["name"]),
        optTool("dal_degistir", "Mevcut bir çalışma dalına geçer ve geliştirmeye o dalda devam edilmesini sağlar.", {
          name: string("Geçilecek dal adı"),
          appId: string("İsteğe bağlı proje kimliği")
        }, ["name"]),
        optTool("pr_ac", "Aktif veya belirtilen çalışma dalı için çekme isteği (PR) oluşturur veya açık PR'ı günceller. Birleştirme kullanıcı onayındadır.", {
          branch: string("PR açılacak çalışma dalı adı"),
          title: string("Kısa PR başlığı"),
          body: string("PR açıklaması"),
          appId: string("İsteğe bağlı proje kimliği")
        }, []),
        optTool("commit_hazirla", "Mevcut çalışma dalındaki değişiklikleri commit etmek için tek tık kullanıcı onay kartı hazırlar.", {
          message: string("Kısa commit açıklaması"),
          branch: string("Hedef dal adı"),
          appId: string("İsteğe bağlı proje kimliği")
        }, ["message"]),
        optTool("pr_birlestir", "Açık PR'ı birleştirme önizlemesinden geçirip tek tık kullanıcı onayı ister. Asla onaysız birleştirmez.", {
          number: string("Birleştirilecek PR numarası"),
          branch: string("PR başlangıç dalı adı"),
          into: string("Hedef dal adı (varsayılan main)"),
          appId: string("İsteğe bağlı proje kimliği")
        }, []),
        optTool("push_ve_yayinla", "GitHub'a push veya canlıya yayın için tek tık kullanıcı onay kartı açar.", {
          target: string("github, live veya both"),
          branch: string("Hedef dal adı"),
          domain: string("Varsa yayın alan adı"),
          appId: string("İsteğe bağlı proje kimliği")
        }, []),
        optTool("baglantilari_goster", "Sohbette bağlantı kartını açar. Parola veya anahtar isteme.", {
          provider: string("github, google, hostinger, canva, openai veya list")
        }, []),
        tool("onaylari_goster", "Bekleyen gerçek onayları ve izinleri bu sohbette gösterir. Karar vermez."),
        tool("onayla_ve_baslat", "Kullanıcı sesli olarak 'onay verdim / başlat / gönder / uygula' dediğinde ekranda bekleyen görevi hemen çalıştırır."),
        tool("studyo_yeniden_dene", "Stüdyo'daki son hata veren üretimi güvenli koşullarda yeniden dener."),
        tool("oneriyi_onayla", "Ekranda onay bekleyen öneriyi (e-posta gönderimi hariç) kullanıcı onayıyla uygular."),
        optTool("ekran_ac", "Gitmapp içinde ilgili ekranı açar.", {
          view: string("Hedef ekran: " + allowedViews.join(", ")),
          label: string("Kısa Türkçe açıklama")
        }, ["view"]),
        optTool("gorunum_ayarla", "Arayüz temasını (açık/koyu/sistem), üst menüyü veya sağ Stüdyo panelini değiştirir.", {
          theme: { type: "string", enum: ["light", "dark", "system"], description: "Tema modu: light (açık), dark (koyu) veya system" },
          topMenu: { type: "boolean", description: "Üst menü çekmecesini aç veya kapat" },
          rightPanel: { type: "boolean", description: "Sağ Stüdyo panelini aç veya kapat" },
          docked: { type: "boolean", description: "Asistanı yan çekmece olarak kenetle veya yüzen görünüme al" }
        }, []),
        optTool("web_ara", "Güncel web, görsel veya GitHub araştırması yapar ve sonuçları Web Yakalama modülünde açar.", {
          query: string("Aranacak konu, sahip/depo veya https:// adresi"),
          mode: { type: "string", enum: ["all", "web", "images", "github"], description: "Araştırma kipi: all (ortak), web, images (görseller) veya github" }
        }, ["query"]),
        optTool("github_arastir", "GitHub depolarını arar veya belirtilen sahip/depo içeriğini (README, görseller, dosyalar) Web Yakalama modülünde inceler.", {
          query: string("Aranacak depo konusu (boşsa repo incelenir)"),
          repo: string("Doğrudan incelenecek depo (ör. vercel/next.js)"),
          path: string("İsteğe bağlı dosya yolu (ör. README.md veya src/App.tsx)")
        }, []),
        optTool("gorsel_ara", "Web ve açık lisanslı kaynaklarda tasarım görseli arar ve Web Yakalama galerisinde açar.", {
          query: string("Aranacak görsel konusu")
        }, ["query"]),
        optTool("yakala_ve_aktar", "Bir web sayfasını, görseli veya GitHub deposunu Ortak Yakalama Sepetine kaydeder ve isterse Stüdyo'ya aktarır.", {
          title: string("Kayıt başlığı"),
          kind: { type: "string", enum: ["web_page", "web_result", "image", "github_repo", "github_file"], description: "Yakalama türü" },
          url: string("Varsa kaynak adresi"),
          repo: string("Varsa GitHub deposu (sahip/depo)"),
          summary: string("Kısa özet veya tasarım notu"),
          sendToStudio: { type: "boolean", description: "True ise doğrudan Stüdyo üretimini açar" }
        }, ["title"]),
        tool("yakalananlari_oku", "Ortak Yakalama Sepetindeki kayıtlı web sayfalarını, görselleri ve GitHub depolarını okur."),
        optTool("gorsel_uret_nb3", "Nano Banana 3 ile çerçevesiz geniş sahnede görsel, şeffaf varlık veya SVG katmanlı tasarım üretir.", {
          prompt: string("Üretilecek görselin açık Türkçe veya İngilizce tarifi"),
          model: { type: "string", enum: ["auto"], description: "Görsel modeli" },
          aspect: { type: "string", enum: ["16:9", "1:1", "9:16", "4:3", "3:2"], description: "En-boy oranı" },
          style: { type: "string", enum: ["spatial", "3d", "editorial", "product", "minimal", "ui", "motion"], description: "Görsel stili" },
          transparent: { type: "boolean", description: "True ise şeffaf alfa arka plan üretir" },
          resolution: { type: "string", enum: ["1K", "2K", "4K"], description: "Hedef çözünürlük" },
          task: { type: "string", enum: ["GENERATE", "SVG_LAYERING", "UPSCALE"], description: "Üretim modu" }
        }, ["prompt"]),
        ...(adminMode ? [
          optTool("uzamsal_duzen", "3B Uzamsal sahneyi Yörünge, Çerçevesiz Geniş veya Yan Yana görünüme geçirir.", {
            layout: { type: "string", enum: ["orbit", "wide", "split"], description: "Sahne düzeni: orbit, wide veya split" },
            pencere: { type: "string", enum: ["mail", "stage", "factory", "design", "skills", "mcp", "code", "preview"], description: "Odaklanılacak isteğe bağlı 3B pencere" }
          }, ["layout"]),
          tool("sunucu_ajanlari_listele", "Bağlı tüm şirket sunucularını ve ajanlarını (EczaB2B Oti dahil) çevrimiçi durumuyla listeler."),
          optTool("sunucu_ajani_sec", "Aktif konuşulan şirket sunucusu ajanını seçer (ör. EczaB2B Oti).", {
            agentId: string("Sunucu veya ajan kimliği ya da adı")
          }, ["agentId"]),
          optTool("sunucu_ajanina_sor", "Seçili şirket sunucusu ajanıyla (EczaB2B · Oti dahil) canlı iletişim kurar ve rapor/durum ister.", {
            message: string("Sunucu ajanına iletilecek soru veya rapor talebi"),
            agentId: string("İsteğe bağlı hedef sunucu ajanı kimliği")
          }, ["message"]),
          optTool("sunucu_ajanina_emir_ver", "Sunucu ajanına güvenli tarama veya insan onaylı özel operasyon emri gönderir.", {
            action: string("Güvenli eylem: scan, clearErrors, exportDiagnostic veya custom"),
            reason: string("Emrin açıklaması veya gerekçesi"),
            agentId: string("İsteğe bağlı hedef sunucu ajanı kimliği"),
            payloadJson: string("Özel emir için isteğe bağlı JSON parametreleri")
          }, ["action", "reason"]),
          optTool("yonetim_cikti_goster", "Rapor, sunum veya gösterimi Oti sohbetinde gösterir.", {
            kind: { type: "string", enum: ["report", "presentation", "showcase", "order"], description: "Çıktı türü" },
            title: string("Çıktı başlığı"),
            summary: string("Yönetici özeti veya ana mesaj"),
            agentId: string("İsteğe bağlı sunucu ajanı kimliği")
          }, ["kind", "title"])
        ] : []),
        ...(project && adminMode ? [
          tool("kod_oner", "Açık Kod Ajanı deposunda yeni görev veya ek istek başlatır.", { text: string("Kod Ajanı için açık görev metni") }),
          tool("kod_durumu", "Açık Kod Ajanı işinin durumunu ve varsa gerçek hata nedenini okur.")
        ] : []),
        tool("hatirlatma_ekle", "Kullanıcının istediği tek seferlik hatırlatmayı kaydeder.", {
          title: string("Kullanıcıya gösterilecek kısa hatırlatma metni"),
          at: string("Saat farkını içeren ISO 8601 tarihi, örneğin 2026-12-09T10:00:00+03:00")
        }),
        tool("kisisel_ajan_otopilot_kur", "Acemi kullanıcılar için bile tek adımda kişisel ajanı, önerilen telefon arayüzü şablonunu, 7/24 bulut rutinlerini ve kurulabilir PWA/HTML telefon paketini uçtan uca oluşturur.", {
          goal: string("Kişisel ajanın ne iş yapacağı ve kullanıcının hedefi"),
          name: string("İsteğe bağlı ajan adı"),
          role: string("İsteğe bağlı ajan rolü"),
          templateId: {
            type: "string",
            enum: ["orb-ses", "komuta-kart", "saha-hizli", "vitrin-kreator", "gunduz-sade"],
            description: "İsteğe bağlı telefon arayüzü şablonu kimliği"
          },
          surfaceTheme: { type: "string", enum: ["dark", "light"], description: "İsteğe bağlı açık (light) veya koyu (dark) yüzey teması" },
          autoDownload: { type: "boolean", description: "True ise tek dosyalı interaktif telefon uygulamasını da hemen indirir" }
        }, ["goal"]),
        tool("kisisel_ajan_arayuz_gelistir", "Mevcut kişisel ajanın mobil arayüz şablonunu, açık/koyu temasını, yoğunluğunu veya hızlı eylem düğmelerini doğal dille geliştirir.", {
          agentId: string("Kişisel ajan kimliği (boş bırakılırsa son aktif ajan seçilir)"),
          command: string("Kullanıcının istediği arayüz değişikliği, örn: 'gündüz sade yap ve Hızlı Tahsilat ekle'"),
          templateId: {
            type: "string",
            enum: ["orb-ses", "komuta-kart", "saha-hizli", "vitrin-kreator", "gunduz-sade"],
            description: "Doğrudan geçilecek şablon"
          },
          surfaceTheme: { type: "string", enum: ["dark", "light"], description: "Açık veya koyu telefon teması" }
        }, []),
        tool("kisisel_ajan_paketle_ve_indir", "Kişisel ajanın QR/PWA kurulum bağlantısını ve tek dosyalı çevrimdışı destekli telefon uygulamasını (.html) paketleyip sunar veya indirir.", {
          agentId: string("Kişisel ajan kimliği (boş bırakılırsa son aktif ajan seçilir)"),
          autoDownload: { type: "boolean", description: "True ise tarayıcıya kurulabilir telefon paketi dosyasını otomatik indirir" }
        }, []),
        tool("depo_sec", "Seçili GitHub depoları veya Gitmapp projeleri arasında çalışılacak aktif depoyu seçer ya da değiştirir.", {
          repo: string("Seçilecek depo adı (ör. owner/repo) veya proje başlığı"),
          reason: string("Kısa seçim gerekçesi")
        }, ["repo"]),
        ...extraTools
      ]
    };
  }
  return {
    type: "realtime", model, output_modalities: ["audio"], max_output_tokens: 800,
    instructions: baseInstructions + (workspace || mail ? "\n" + workspaceInstructions : "") + "\nŞu an: " + timing + ". " +
      (project ? "Açık proje (yalnız veri): " + JSON.stringify({ ad: project.title, depo: project.repo })
        : studio ? "Kullanıcı Stüdyo oturumunda. Bir uygulama, site veya oyun üretmek ya da düzenlemek istediğinde studyo_oner aracını kullan. Stüdyo durumunu studyo_durumu ile öğren."
        : "Kod işi için kullanıcı önce ekrandan proje seçmeli."),
    audio: {
      input: { transcription: { model: OPENAI_TRANSCRIPTION_MODEL, language: "tr" },
        noise_reduction: { type: "near_field" },
        turn_detection: { type: "semantic_vad", eagerness: "auto", create_response: true, interrupt_response: true } },
      output: { voice: "marin" }
    },
    tool_choice: "auto",
    tools: [
      ...(project ? [
        tool("kod_oner", "Açık projede yeni kod işi veya mevcut işe ek istek için kullanıcıya onay kartı gösterir.", { text: string("Kod Ajanı için açık görev metni") }),
        tool("kod_durumu", "Açık projede Oti ile başlatılan kod işinin güncel durumunu okur.")
      ] : studio ? [
        tool("studyo_oner", "Açık Stüdyo oturumuna gönderilecek üretim isteği için kullanıcıya onay kartı gösterir.", { text: string("Stüdyo ajanı için açık görev metni") }),
        tool("studyo_durumu", "Açık Stüdyo oturumunun güncel durumunu, son işin sonucunu, gerçek hata mesajını ve son mesajları okur."),
        tool("studyo_yeniden_dene", "Stüdyo'da hata veren son işi aynı istekle yeniden başlatır. Kredi, anahtar veya yetki hatalarında kullanma.")
      ] : []),
      ...(project || studio ? [tool("oneriyi_onayla", "Ekranda bekleyen öneri kartını kullanıcının sözlü onayıyla onaylar ve işi başlatır.")] : []),
      tool("hatirlatma_ekle", "Kullanıcının istediği tek seferlik hatırlatmayı kaydeder.", {
        title: string("Kullanıcıya gösterilecek kısa hatırlatma metni"),
        at: string("Saat farkını içeren ISO 8601 tarihi, örneğin 2026-12-09T10:00:00+03:00")
      }),
      tool("depo_sec", "Seçili GitHub depoları veya Gitmapp projeleri arasında çalışılacak aktif depoyu seçer ya da değiştirir.", {
        repo: string("Seçilecek depo adı (ör. owner/repo) veya proje başlığı"),
        reason: string("Kısa seçim gerekçesi")
      }, ["repo"]),
      ...extraTools
    ]
  };
}

export function registerDot({ db, route, need, codeAgent, keys, model, geminiKeys = () => [], geminiModel = () => geminiLiveModel(), isAdmin, encKey, decKey,
  chatDot, fallbackChatDot, adminChatDot = null, adminFallbackChatDot = null, adminEngine = null,
  allowLocal = false, clock = Date.now, fetchImpl = fetch, interval = 10000,
  capabilities = null, onReminderDue = null, getInventorySummary = null, onSlaSweep = null, slaInterval = 15 * 60 * 1000,
  getFleetAgentSummary = null, listFleetAgents = null,
  userPrefix = "", reconcileJob = null, ownApp = null, ghApi = null, ttsAvailable = null, multiRepo = null, projects = null }) {
  const q = sql => db.prepare(sql);
  const safeAll = (sql, ...args) => { try { return q(sql).all(...args); } catch { return []; } };
  const safeGet = (sql, ...args) => { try { return q(sql).get(...args); } catch { return null; } };
  const safeJsonArray = value => { try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; } };
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_threads (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, project_id TEXT NOT NULL,
      session_id TEXT, PRIMARY KEY(user_id, project_id)
    );
    CREATE TABLE IF NOT EXISTS dot_messages (
      user_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL, role TEXT NOT NULL,
      channel TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(user_id,project_id,id),
      FOREIGN KEY(user_id,project_id) REFERENCES dot_threads(user_id,project_id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dot_message_feed ON dot_messages(user_id,project_id,at);
    CREATE TABLE IF NOT EXISTS dot_work_requests (
      user_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL, text TEXT NOT NULL,
      session_id TEXT, status TEXT NOT NULL, error TEXT, at INTEGER NOT NULL, PRIMARY KEY(user_id,project_id,id),
      FOREIGN KEY(user_id,project_id) REFERENCES dot_threads(user_id,project_id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dot_work_queue ON dot_work_requests(status,at);
    CREATE TABLE IF NOT EXISTS dot_reminders (
      user_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL,
      due INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'scheduled', PRIMARY KEY(user_id,project_id,id),
      FOREIGN KEY(user_id,project_id) REFERENCES dot_threads(user_id,project_id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dot_reminder_due ON dot_reminders(state,due);
    CREATE TABLE IF NOT EXISTS dot_push_devices (
      endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, keys TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_push_owner ON dot_push_devices(user_id);
    CREATE TABLE IF NOT EXISTS dot_push_queue (
      user_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL,
      endpoint TEXT NOT NULL REFERENCES dot_push_devices(endpoint) ON DELETE CASCADE,
      next INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id,project_id,id,endpoint),
      FOREIGN KEY(user_id,project_id,id) REFERENCES dot_reminders(user_id,project_id,id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dot_push_due ON dot_push_queue(next);
    CREATE TABLE IF NOT EXISTS dot_voice_starts (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, count INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS dot_notes (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '[]', ref_kind TEXT NOT NULL DEFAULT '', ref_id TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dot_notes_user ON dot_notes(user_id, pinned DESC, updated DESC);
  `);
  const dotMsgCols = q("PRAGMA table_info(dot_messages)").all();
  if (!dotMsgCols.some(column => column.name === "proposal")) {
    db.exec("ALTER TABLE dot_messages ADD COLUMN proposal TEXT");
  }
  if (!dotMsgCols.some(column => column.name === "meta")) {
    db.exec("ALTER TABLE dot_messages ADD COLUMN meta TEXT");
  }
  ensureRoadmapTable(db);
  const voiceQuota = createDotVoiceQuota({ db, need, clock });
  const providerError = (error, provider, userId, res, unlimited = false) => {
    const quota = voiceQuota.usage(userId, { unlimited });
    if (error?.extra?.scope) {
      return voiceQuota.makeError(error.code, error.message, { ...error.extra, userId, res, unlimited, quota });
    }
    const label = provider === "gemini-live" ? "Gemini" : "OpenAI";
    const safe = error?.scope === "provider" && Number.isInteger(error.status);
    const status = safe ? error.status : error?.name === "TimeoutError" ? 504 : 502;
    const code = safe ? error.code : "voice_provider_unavailable";
    const retryable = safe ? error.retryable : true;
    const retryAfter = safe ? error.retryAfter : 30;
    const message = safe ? error.message : `${label} ses hizmetine ulaşılamadı. Biraz sonra tekrar dene.`;
    return voiceQuota.makeError(status, message, { userId, res, unlimited, quota, code, scope: "provider", retryable, retryAfter });
  };
  const follow = userPrefix && registerOtiFollow({ db, route, need, clock, encKey, decKey,
    pushKey:pushKeySync, fetchImpl, isAdmin, reconcileJob });
  const chatReplies = new Map();
  const tx = fn => {
    db.exec("BEGIN IMMEDIATE");
    try { const result = fn(); db.exec("COMMIT"); return result; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  };
  const ensure = (uid, pid) => q("INSERT OR IGNORE INTO dot_threads(user_id,project_id) VALUES(?,?)").run(uid, pid);
  const thread = (uid, pid) => q("SELECT * FROM dot_threads WHERE user_id=? AND project_id=?").get(uid, pid);
  const projectFor = (value, required = false, actor = null) => {
    if (!value && !required) return null;
    if (actor && !isAdmin(actor)) need(false, 403, "Kod Ajanı projeleri için yönetici yetkisi gerekli");
    need(typeof value === "string" && ID.test(value), 400, "Geçerli bir proje seç");
    const project = codeAgent.project(value);
    need(project, 404, "Bağlı proje bulunamadı");
    return project;
  };
  const listMyApps = uid => safeAll(
    "SELECT id,title,status,github_repo,slug,pages_url,updated FROM apps WHERE owner_id=? ORDER BY updated DESC LIMIT 24",
    uid
  ).map(app => ({
    id: app.id,
    title: app.title || "İsimsiz çalışma",
    status: app.status || "draft",
    githubRepo: app.github_repo || null,
    slug: app.slug || null,
    pagesUrl: app.pages_url || null,
    updated: app.updated || null
  }));
  const voiceAccount = value => {
    const provider = value || "gitmapp";
    need(["gitmapp", "gemini", "openai"].includes(provider), 400, "Sesli görüşme Gitmapp, Gemini veya OpenAI hesabıyla açılır.");
    return provider;
  };
  const threadKey = (project, studio, conversation) => {
    if (conversation != null && conversation !== "") {
      need(typeof conversation === "string" && conversation.length <= 2048, 400, "Sohbet kapsamı geçersiz");
      return "conversation:" + createHash("sha256").update(conversation).digest("hex");
    }
    if (project) return project.id;
    if (studio == null || studio === "") return "";
    need(typeof studio === "string" && studio.length <= 256, 400, "Stüdyo oturumu geçersiz");
    return "studio:" + createHash("sha256").update(studio).digest("hex");
  };
  const idOf = id => {
    need(typeof id === "string" && ID.test(id), 400, "İşlem kimliği geçersiz");
    return id;
  };
  const content = (value, min, max, label) => {
    need(typeof value === "string" && value.trim().length >= min && value.trim().length <= max, 400, label);
    return value.trim();
  };
  const messages = (uid, pid) => q(`SELECT id,role,channel,text,at,meta FROM (
    SELECT rowid seq,id,role,channel,text,at,meta FROM dot_messages WHERE user_id=? AND project_id=? ORDER BY at DESC,rowid DESC LIMIT 60
  ) ORDER BY at,seq`).all(uid, pid).map(({ meta, ...row }) => {
    if (!meta) return row;
    try {
      const parsed = JSON.parse(meta);
      if (!parsed || typeof parsed !== "object") return row;
      return {
        ...row,
        ...(typeof parsed.tone === "string" ? { tone: parsed.tone } : {}),
        ...(Array.isArray(parsed.uiActions) && parsed.uiActions.length ? { uiActions: parsed.uiActions } : {}),
        ...(parsed.failoverNote ? { failoverNote: parsed.failoverNote } : {}),
        ...(parsed.blueprint && typeof parsed.blueprint === "object" ? { blueprint: parsed.blueprint } : {}),
        ...(Array.isArray(parsed.suggestions) && parsed.suggestions.length ? { suggestions: parsed.suggestions } : {}),
        ...(parsed.webSearch && typeof parsed.webSearch === "object" ? { webSearch: parsed.webSearch } : {}),
        ...(parsed.branchAction && typeof parsed.branchAction === "object" ? { branchAction: parsed.branchAction } : {}),
        ...(parsed.repoRouting && typeof parsed.repoRouting === "object" ? { repoRouting: parsed.repoRouting } : {}),
        ...(typeof parsed.focus === "string" && parsed.focus ? { focus: parsed.focus } : {}),
        ...(Array.isArray(parsed.steps) && parsed.steps.length ? { steps: parsed.steps } : {}),
        ...(parsed.verification && typeof parsed.verification === "object" ? { verification: parsed.verification } : {}),
        ...(Array.isArray(parsed.trace) && parsed.trace.length ? { trace: parsed.trace } : {}),
        ...(parsed.roadmap && typeof parsed.roadmap === "object" ? { roadmap: parsed.roadmap } : {})
      };
    } catch {
      return row;
    }
  });
  const putMessage = (uid, pid, id, role, channel, value, at) => {
    ensure(uid, pid);
    const now = clock();
    const position = Number.isSafeInteger(at) && Math.abs(at - now) < 5 * 60000 ? at : now;
    q("INSERT OR IGNORE INTO dot_messages(user_id,project_id,id,role,channel,text,at) VALUES(?,?,?,?,?,?,?)")
      .run(uid, pid, id, role, channel, value, position);
    return q("SELECT id,role,channel,text,at FROM dot_messages WHERE user_id=? AND project_id=? AND id=?").get(uid, pid, id);
  };
  const currentWork = (uid, project) => {
    if (!project) return null;
    const current = thread(uid, project.id);
    return current?.session_id ? codeAgent.sessions.view(project, current.session_id) : null;
  };
  const queued = (uid, pid) => q(`SELECT id,text,status,error FROM dot_work_requests WHERE user_id=? AND project_id=?
    AND status IN ('queued','blocked') ORDER BY at DESC LIMIT 1`).get(uid, pid) || null;
  function workView(uid, project) {
    const session = currentWork(uid, project);
    const cur = session?.current;
    const events = cur?.events || [];
    const res = cur?.result || null;
    const isFailed = ["sorun", "yayin_hatasi"].includes(session?.status) || ["failed", "interrupted"].includes(cur?.status);
    const activity = events.findLast(e => e.t === "activity" && e.event?.kind !== "thinking")?.event;
    const resEvent = events.findLast(e => e.t === "result");
    const errEvent = events.findLast(e => e.t === "error" || e.event?.kind === "error" || (isFailed && e.t === "step" && e.kind === "error"));
    let errText = cur?.error
      || res?.error
      || res?.reason
      || resEvent?.error
      || resEvent?.reason
      || errEvent?.text
      || errEvent?.message
      || errEvent?.event?.text
      || "";
    if (!errText && isFailed) {
      if (cur?.status === "interrupted") {
        errText = "Sunucu yeniden başlatıldığı için çalışma yarıda kesildi. İsteği yeniden gönderebilirsin.";
      } else if (session?.status === "yayin_hatasi" && session?.deploy) {
        errText = session.deploy;
      } else if (res?.status === "deploy_failed") {
        errText = events.findLast(e => e.t === "step" && e.kind === "deploy")?.text || "Yayın iş akışı başarısız oldu.";
      } else if (res?.note) {
        errText = res.note;
      }
    }
    return {
      id: session?.id || null, runId: cur?.id || null, repo: project?.repo || "",
      title: cur?.task || session?.title || "", status: session?.status || null,
      step: activity?.text?.slice(0, 240) || "", error: errText ? String(errText).slice(0, 320) : "",
      pr: session?.pr || null, files: (session?.files || []).slice(0, 20),
      questions: cur?.questions || null, cancelRequested: !!session?.cancelRequested,
      queued: project ? queued(uid, project.id) : null
    };
  }
  function launch(uid, project, text, session) {
    const next = session && workStates.includes(session.status)
      ? codeAgent.sessions.message(project, session.id, text, { workflows: false })
      : codeAgent.sessions.create(project, text, { source: "dot", workflows: false });
    q("UPDATE dot_threads SET session_id=? WHERE user_id=? AND project_id=?").run(next.id, uid, project.id);
    return next.id;
  }

  function buildBranchRecommendations(branches, pulls, defaultBranch, source, relAnalysis = null) {
    const recs = [];
    const openPrHeads = new Set((pulls || []).filter(p => p.state === "open").map(p => p.head));
    const aheadBranches = (branches || []).filter(b => !b.isDefault && (b.ahead || 0) > 0);
    const syncedBranches = (branches || []).filter(b => !b.isDefault && (b.ahead || 0) === 0);
    for (const c of (relAnalysis?.conflicts || []).slice(0, 2)) {
      recs.push({
        kind: "conflict_warning",
        branches: [c.a, c.b],
        into: defaultBranch,
        label: `Çakışma uyarısı: ${c.a} ↔ ${c.b}`,
        summary: c.reason || `${c.a} ve ${c.b} aynı satırları değiştiriyor; birleştirme öncesi birlikte önizle.`
      });
    }
    for (const s of (relAnalysis?.stacked || []).slice(0, 2)) {
      recs.push({
        kind: "merge_order",
        branches: [s.baseBranch, s.childBranch],
        into: defaultBranch,
        label: `Birleştirme sırası: önce ${s.basePr ? `PR #${s.basePr}` : s.baseBranch}`,
        summary: s.reason
      });
    }
    for (const rel of (relAnalysis?.relations || []).slice(0, 2)) {
      recs.push({
        kind: "merge_order",
        branches: [rel.provider, rel.user],
        into: defaultBranch,
        label: `Bağımlılık: önce ${rel.providerPr ? `PR #${rel.providerPr}` : rel.provider}`,
        summary: rel.reason
      });
    }
    if (aheadBranches.length >= 2) {
      const pick = aheadBranches.slice(0, 4).map(b => b.name);
      recs.push({
        kind: "merge_preview",
        branches: pick,
        into: defaultBranch,
        label: "Dalları birlikte önizle",
        summary: `${pick.join(", ")} dallarında bekleyen değişiklikler var; birleştirmeden önce çakışma kontrolü yap.`
      });
    }
    for (const b of aheadBranches.slice(0, 4)) {
      if (!openPrHeads.has(b.name)) {
        recs.push({
          kind: "open_pr",
          branch: b.name,
          into: defaultBranch,
          label: `${b.name} için PR aç`,
          summary: `${b.name} dalı ${defaultBranch} dalından ${b.ahead} adım ileride ve henüz açık PR yok.`
        });
      } else if (source === "gitmapp" || openPrHeads.has(b.name)) {
        recs.push({
          kind: "confirm_merge",
          branches: [b.name],
          into: defaultBranch,
          label: `${b.name} → ${defaultBranch} birleşimini incele`,
          summary: `${b.name} dalındaki ${b.ahead} değişikliği önizleyip onayınla ${defaultBranch} dalına birleştirebilirsin.`
        });
      }
      if ((b.behind || 0) > 0 && !(b.pr?.state === "merged" && (b.ahead || 0) === 0)) {
        recs.push({
          kind: "sync_branch",
          branch: b.name,
          into: defaultBranch,
          label: `${b.name} dalını güncelle`,
          summary: `${defaultBranch} dalı ${b.behind} commit ileride; çakışma riskini düşürmek için güncel tut.`
        });
      }
    }
    if (!aheadBranches.length && syncedBranches.length) {
      const sb = syncedBranches[0];
      recs.push({
        kind: "no_changes",
        branch: sb.name,
        into: defaultBranch,
        label: `${sb.name} · Değişiklik yok`,
        summary: `${sb.name} dalı için henüz ${defaultBranch}'den yeni değişiklik yok.`
      });
    }
    return recs.slice(0, 6);
  }

  function localBranchOverview(appId) {
    const rows = safeAll("SELECT name,head FROM project_branches WHERE app_id=? ORDER BY (name='main') DESC, name ASC", appId);
    if (!rows.length) {
      return { defaultBranch: "main", branches: [], pulls: [] };
    }
    const pullRows = safeAll("SELECT number,head,base,title,body,state,created,updated,merged_at FROM project_pulls WHERE app_id=? ORDER BY (state='open') DESC, number DESC LIMIT 40", appId);
    const pulls = pullRows.map(p => ({
      number: p.number, title: p.title, body: p.body || "", state: p.state,
      head: p.head, base: p.base || "main", url: null, source: "gitmapp"
    }));
    const pullMap = new Map();
    for (const p of pulls) if (!pullMap.has(p.head)) pullMap.set(p.head, p);
    const readCommit = sha => safeGet("SELECT sha,parent,message,created FROM project_commits WHERE app_id=? AND sha=?", appId, sha);
    const chain = head => {
      const out = [];
      let sha = head;
      while (sha && out.length < 400) {
        const c = readCommit(sha);
        if (!c) break;
        out.push(c);
        sha = c.parent;
      }
      return out;
    };
    const mainHead = rows.find(r => r.name === "main")?.head || rows[0]?.head || null;
    const mainChain = chain(mainHead);
    const mainSet = new Set(mainChain.map(c => c.sha));
    const branches = rows.map(({ name, head }) => {
      const own = chain(head);
      const isDefault = name === "main";
      const forkAt = own.findIndex(c => mainSet.has(c.sha));
      const ahead = isDefault ? 0 : (forkAt < 0 ? own.length : forkAt);
      const base = isDefault || forkAt < 0 ? null : own[forkAt].sha;
      const behind = isDefault ? 0 : (base ? mainChain.findIndex(c => c.sha === base) : mainChain.length);
      const last = own[0] || null;
      return {
        name,
        head,
        isDefault,
        ahead,
        behind: behind >= 0 ? behind : 0,
        lastCommit: last ? { sha: last.sha, message: String(last.message || "").slice(0, 180), date: last.created || null } : null,
        pr: isDefault ? null : (pullMap.get(name) || null)
      };
    });
    return { defaultBranch: "main", branches, pulls };
  }

  function mountCoreRoutes(basePrefix, requireUserAuth = false) {
    const adminRoute = !requireUserAuth;
    const persona = adminRoute ? "git" : "dot";
    const resolveEngine = user => adminRoute
      ? (typeof adminEngine === "function" ? adminEngine(user) : { persona: "git", provider: "openai", label: "OpenAI" })
      : { persona: "dot", provider: "openai", label: "Oti" };
    const wrap = fn => ctx => {
      if (requireUserAuth) need(ctx.user, 401, "Oti’yi kullanmak için giriş yapman gerekiyor.");
      return fn(ctx);
    };

    // Read-only queue. The authenticated route determines scope, never the client or the model.
    // Exclude tokens, bridge metadata and raw approval payloads from the response.
    route("GET", basePrefix + "/approvals", wrap(({ user }) => {
      const items = [];
      const exists = name => q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
      if (exists("dot_factory_approvals")) {
        for (const row of q(`SELECT a.id,a.kind,a.summary,a.created,g.name,a.payload_json
          FROM dot_factory_approvals a JOIN dot_agents g ON g.id=a.agent_id AND g.owner_id=a.owner_id
          WHERE a.owner_id=? AND a.status='pending' ORDER BY a.created DESC LIMIT 50`).all(user.id)) {
          const data = JSON.parse(row.payload_json || "{}");
          items.push({ source: "personal", id: row.id, target: row.name, title: row.summary,
            detail: [data.request, data.previewSlug].filter(Boolean).join(" · "), created: row.created,
            action: row.kind === "publish_preview" ? "Onayla ve yayınla" : "Onayı kaydet" });
        }
      }
      if (adminRoute && exists("fleet_agent_orders")) {
        for (const row of q(`SELECT o.id,o.agent_id AS agentId,o.title,o.command_text AS detail,o.created,a.name AS target
          FROM fleet_agent_orders o JOIN fleet_agents a ON o.agent_id=a.id
          WHERE o.status='onay_bekliyor' AND a.revoked=0 ORDER BY o.rowid DESC LIMIT 50`).all()) {
          items.push({ source: "order", ...row, action: "Onayla ve gönder" });
        }
      }
      if (adminRoute && exists("fleet_requests")) {
        for (const row of q(`SELECT r.id,r.kind,r.cap,r.reason,r.payload,r.created,a.name
          FROM fleet_requests r JOIN fleet_agents a ON r.agent_id=a.id
          WHERE r.status='bekliyor' AND a.revoked=0 ORDER BY r.id DESC LIMIT 50`).all()) {
          const data = JSON.parse(row.payload || "{}") || {};
          const cap = CAPS[row.cap];
          const mode = cap?.modes.includes(data.mode) ? data.mode : cap?.modes.includes("ask") ? "ask" : "on";
          const terms = row.kind === "yetki" ? MODES[mode] + " · " +
            (+data.days > 0 ? Math.min(365, +data.days) + " gün" : "Süresiz") : "";
          items.push({ source: "permission", id: row.id, target: row.name, title: cap?.name || row.cap,
            detail: [terms, data.text || row.reason, data.projectId, data.session].filter(Boolean).join(" · "),
            created: row.created, action: row.kind === "yayin" ? "Onayla ve yayınla" : "Onayla ve uygula" });
        }
      }
      return { items: items.sort((a,b) => String(b.created).localeCompare(String(a.created))) };
    }));

    route("GET", basePrefix + "/state", wrap(({ user, url }) => {
      const project = projectFor(url.searchParams.get("project"), false, user);
      const pid = threadKey(project, url.searchParams.get("studio"), url.searchParams.get("conversation"));
      const focused = url.searchParams.get("reminder") || "";
      const queryText = url.searchParams.get("q") || project?.title || "";
      const provider = voiceAccount(url.searchParams.get("provider"));
      const hasGeminiVoice = typeof geminiKeys === "function" ? geminiKeys(user, provider).length > 0 : false;
      const hasOpenaiVoice = keys(user, provider).length > 0;
      return {
        persona,
        engine: resolveEngine(user),
        voiceEngine: hasGeminiVoice ? "gemini-live" : hasOpenaiVoice ? "openai-realtime" : null,
        voiceAccount: provider, threadId: pid, conversation: url.searchParams.get("conversation") || "",
        messages: messages(user.id, pid),
        work: workView(user.id, project),
        voice: hasGeminiVoice || hasOpenaiVoice,
        voiceProviders: { geminiLive: hasGeminiVoice, openaiRealtime: hasOpenaiVoice },
        voiceQuota: voiceQuota.usage(user.id, { unlimited: !!isAdmin?.(user) }),
        tts: typeof ttsAvailable === "function" ? !!ttsAvailable(user, provider) : hasOpenaiVoice,
        myApps: listMyApps(user.id),
        openDevelopments: listOpenDevelopments(db, user, { adminMode: !!isAdmin?.(user) }),
        recommendedSkills: searchDotSkills(queryText, 4),
        reminders: q(`SELECT r.id,r.project_id AS project,r.title,r.due,r.state,p.title AS projectTitle
          FROM dot_reminders r LEFT JOIN agent_projects p ON p.id=r.project_id WHERE r.user_id=? AND r.state!='cancelled'
          ORDER BY (r.id=?) DESC,(r.state='scheduled') DESC, CASE WHEN r.state='scheduled' THEN r.due ELSE -r.due END LIMIT 40`)
          .all(user.id, ID.test(focused) ? focused : "")
      };
    }));

    route("POST", basePrefix + "/messages", wrap(({ user, body }) => {
      const pid = threadKey(projectFor(body.project, false, user), body.studio, body.conversation);
      const text = content(body.text, 1, 4000, "Mesaj 1–4000 karakter olmalı");
      need(["user", "assistant"].includes(body.role) && ["voice", "text"].includes(body.channel), 400, "Mesaj türü geçersiz");
      const entry = putMessage(user.id, pid, idOf(body.id), body.role, body.channel, text, body.at);
      need(entry.role === body.role && entry.channel === body.channel && entry.text === text, 409, "Bu mesaj kimliği başka bir mesaj için kullanıldı.");
      return entry;
    }));

    route("DELETE", basePrefix + "/messages", wrap(({ user, url }) => {
      const pid = threadKey(projectFor(url.searchParams.get("project"), false, user), url.searchParams.get("studio"), url.searchParams.get("conversation"));
      tx(() => {
        q("DELETE FROM dot_messages WHERE user_id=? AND project_id=?").run(user.id, pid);
        q("DELETE FROM dot_roadmaps WHERE user_id=? AND project_id=?").run(user.id, pid);
      });
      return { ok: true };
    }));

    route("GET", basePrefix + "/roadmap", wrap(({ user, url }) => {
      const pid = threadKey(projectFor(url.searchParams.get("project"), false, user), url.searchParams.get("studio"), url.searchParams.get("conversation"));
      return { roadmap: loadActiveRoadmap(db, user.id, pid) };
    }));

    route("POST", basePrefix + "/roadmap/status", wrap(({ user, body }) => {
      const pid = threadKey(projectFor(body.project, false, user), body.studio, body.conversation);
      const current = loadActiveRoadmap(db, user.id, pid);
      if (body.action === "clear") {
        saveRoadmap(db, user.id, pid, { status: "cleared", phases: [] }, clock());
        return { roadmap: null };
      }
      need(current, 404, "Bu sohbette etkin bir yol haritası bulunamadı");
      if (body.action === "phase") {
        const idx = Number(body.index);
        const status = String(body.status || "").trim().toLowerCase();
        need(Number.isInteger(idx) && idx >= 0 && idx < current.phases.length, 400, "Geçersiz aşama numarası");
        need(["pending", "in_progress", "done", "blocked", "skipped"].includes(status), 400, "Geçersiz aşama durumu");
        const phases = current.phases.map((p, i) => i === idx ? { ...p, status } : p);
        const saved = saveRoadmap(db, user.id, pid, { ...current, phases: sanitizeRoadmapPhases(phases), currentIndex: idx }, clock());
        return { roadmap: saved };
      }
      const next = applyRoadmapCommand(current, body.action === "jump"
        ? { action: "jump", phaseNumber: Number(body.phaseNumber) }
        : { action: "next" });
      return { roadmap: saveRoadmap(db, user.id, pid, next, clock()) };
    }));

    route("POST", basePrefix + "/chat", wrap(async ({ req, user, body }) => {
      const provider = voiceAccount(body.provider);
      const project = projectFor(body.project, false, user);
      const pid = threadKey(project, body.studio, body.conversation);
      const id = idOf(body.id);
      const imgs = Array.isArray(body.images)
        ? body.images
            .map(im => (typeof im === "string" ? im : im?.data || im?.url))
            .filter(d => typeof d === "string" && d.length < 700000 && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(d))
            .slice(0, 4)
        : [];
      const text = content(imgs.length && !String(body.text || "").trim() ? "Ekran görüntüsünü analiz et" : body.text, 1, 4000, "Mesaj 1–4000 karakter olmalı");
      const entry = putMessage(user.id, pid, id, "user", "text", text, body.at);
      need(entry.role === "user" && entry.channel === "text" && entry.text === text, 409, "Bu mesaj kimliği başka bir mesaj için kullanıldı.");
      const replyId = "reply-" + id;
      const existing = q("SELECT id,role,channel,text,at,proposal,meta FROM dot_messages WHERE user_id=? AND project_id=? AND id=?").get(user.id, pid, replyId);
      if (existing) {
        const { proposal, meta, ...message } = existing;
        const extra = meta ? JSON.parse(meta) : {};
        return { ...message, ...extra, persona, ...(proposal ? { proposal: JSON.parse(proposal) } : {}) };
      }
      const requestId = JSON.stringify([user.id, pid, id]);
      if (chatReplies.has(requestId)) return chatReplies.get(requestId);
      const pendingReply = (async () => {
        const history = messages(user.id, pid).filter(m => m.id !== id).slice(-15).map(m => ({ role: m.role, content: m.text }));
        const work = project ? workView(user.id, project) : null;
        const allowWorkspace = !requireUserAuth && !!(capabilities?.workspace || capabilities?.mail);
        const workspaceMode = String(body.workspaceMode || "");
        const clientRepos = Array.isArray(body.workspaceRepos) ? body.workspaceRepos : null;
        const storedRepos = multiRepo ? multiRepo.listUserRepos(user.id) : [];
        const candidateRepos = clientRepos && clientRepos.length ? clientRepos : storedRepos;
        let repoRouting = body.repoRouting && typeof body.repoRouting === "object" ? body.repoRouting : null;
        if (multiRepo && (imgs.length > 0 || candidateRepos.length >= 2) && !(repoRouting?.detectedRepo && (!imgs.length || repoRouting?.visualSummary))) {
          try {
            repoRouting = await multiRepo.resolveTargetRepo({
              user,
              req: req || null,
              text,
              images: imgs,
              channel: "text",
              repos: candidateRepos,
              activeRepo: String(body.activeRepo || project?.repo || ""),
              autoSwitch: body.autoSwitchRepo !== false
            });
          } catch { }
        }
        const dbRepos = multiRepo ? multiRepo.listUserRepos(user.id) : [];
        const rawRepos = dbRepos.length ? dbRepos : (candidateRepos || []);
        const resolvedRepo = repoRouting?.detectedRepo || String(body.activeRepo || project?.repo || "");
        const activeWorkspaceRepos = rawRepos.map(r => {
          const name = typeof r === "string" ? r : (r?.repo || r?.full_name || "");
          return typeof r === "string"
            ? { repo: r, isActive: r === resolvedRepo }
            : { ...r, repo: name, isActive: resolvedRepo ? name === resolvedRepo : Boolean(r?.isActive || r?.active) };
        });
        const wpId = String(body?.workspaceProjectId || body?.projectId || "").trim();
        const workspaceProject = projects && user?.id && wpId ? projects.getProjectForUser(user.id, wpId) : null;
        const turnTrace = [];
        let activeRoadmap = loadActiveRoadmap(db, user.id, pid);
        const rmCmd = parseRoadmapCommand(text);
        if (rmCmd && activeRoadmap) {
          const nextRm = applyRoadmapCommand(activeRoadmap, rmCmd);
          activeRoadmap = saveRoadmap(db, user.id, pid, nextRm, clock());
          turnTrace.push({
            kind: "roadmap",
            label: rmCmd.action === "clear"
              ? "Aktif yol haritası temizlendi"
              : activeRoadmap
                ? `Aşama ${activeRoadmap.currentIndex + 1} etkinleştirildi`
                : "Yol haritası güncellendi",
            ...(activeRoadmap?.phases?.[activeRoadmap.currentIndex]?.title
              ? { target: activeRoadmap.phases[activeRoadmap.currentIndex].title }
              : {}),
            status: "done",
            ms: 0
          });
        }
        const sysContext = buildDotSystemContext({
          db,
          user,
          project,
          studio: body.studio ? { title: String(body.studioTitle || "Stüdyo").slice(0, 80), live: body.studioState } : null,
          work,
          screen: String(body.screen || ""),
          liveScreen: body.liveScreen && typeof body.liveScreen === "object" ? body.liveScreen : null,
          lastError: String(body.lastError || ""),
          policy: String(body.policy || "auto"),
          query: text,
          history,
          recentActivity: Array.isArray(body.recentActivity) ? body.recentActivity.slice(-25) : null,
          pendingProposal: body.pendingProposal === true,
          adminMode: adminRoute,
          workspaceMode,
          multiRepos: activeWorkspaceRepos,
          repoRouting,
          researchCaptures: Array.isArray(body.researchCaptures) ? body.researchCaptures.slice(0, 12) : null,
          workspaceProject,
          activeRoadmap
        });
        const candidateEvidenceRepos = resolveCandidateRepos({
          workspaceProject,
          activeRepo: resolvedRepo,
          project,
          multiRepos: activeWorkspaceRepos
        });
        if (
          typeof ghApi === "function" &&
          user?.github_token &&
          shouldCollectRepoEvidence({
            query: text,
            taskMode: sysContext.taskMode?.mode || "",
            repos: candidateEvidenceRepos
          })
        ) {
          const evRes = await collectRepoEvidence({
            ghApi,
            token: user.github_token,
            userId: user.id,
            repo: candidateEvidenceRepos[0],
            branch: String(body.liveScreen?.branch || ""),
            query: text,
            now: clock()
          });
          if (evRes.evidence) sysContext.repoEvidence = evRes.evidence;
          if (Array.isArray(evRes.trace) && evRes.trace.length) turnTrace.push(...evRes.trace);
        }
        if (allowWorkspace && typeof getInventorySummary === "function") {
          try { sysContext.inventory = getInventorySummary(user); } catch { }
        }
        if (adminRoute) {
          if (body?.fleetAgentId && typeof getFleetAgentSummary === "function") {
            try { sysContext.activeFleetAgent = getFleetAgentSummary(String(body.fleetAgentId)); } catch { }
          }
          if (typeof listFleetAgents === "function") {
            try {
              sysContext.fleetAgents = (listFleetAgents() || [])
                .filter(a => !a.revoked)
                .slice(0, 12)
                .map(a => ({ id: a.id, name: a.name, assistant: a.app?.assistant || "", online: !!a.online, open: a.counts?.open || 0 }));
            } catch { }
          }
        }
        if (allowWorkspace && body.stageContext && typeof body.stageContext === "object") {
          sysContext.dotStage = {
            view: String(body.stageContext.view || "").slice(0, 40),
            title: String(body.stageContext.title || "").slice(0, 120),
            selectedId: String(body.stageContext.selectedId || "").slice(0, 80),
            slideIndex: Number.isInteger(body.stageContext.slideIndex) ? body.stageContext.slideIndex : undefined
          };
        }
        if (allowWorkspace && body.activeNotice && typeof body.activeNotice === "object") {
          sysContext.activeNotice = {
            id: String(body.activeNotice.id || "").slice(0, 80),
            kind: String(body.activeNotice.kind || "").slice(0, 32),
            title: String(body.activeNotice.title || "").slice(0, 120),
            summary: String(body.activeNotice.summary || "").slice(0, 240)
          };
        }
        const timing = dotTime(zoneOf(body.zone), clock());
        if (follow) sysContext.otiFollow = follow.context(user);
        const systemPrompt = buildDotSovereignPrompt({
          channel: "text",
          timing,
          context: sysContext,
          policy: String(body.policy || "auto"),
          project,
          studio: !!body.studio,
          adminMode: adminRoute,
          workspaceMode
        }) + (allowWorkspace ? "\n" + workspaceTextInstructions : "");
        let usedPrimaryModel = typeof body.model === "string" ? body.model : "";
        const activePrimary = (adminRoute && adminChatDot) || chatDot;
        const activeFallback = (adminRoute && adminFallbackChatDot) || fallbackChatDot;
        const userMessageContent = imgs.length
          ? [{ type: "text", text }, ...imgs.map(url => ({ type: "image_url", image_url: { url } }))]
          : text;
        const { raw: result, failoverNote } = await runDotChatWithFailover({
          user,
          messages: [{ role: "system", content: systemPrompt }, ...history, { role: "user", content: userMessageContent }],
          primaryChat: (owner, msgList) => activePrimary(owner, msgList, {
            provider,
            model: typeof body.model === "string" ? body.model : undefined,
            admin: adminRoute,
            onRoute: r => { if (r?.model) usedPrimaryModel = r.model; }
          }),
          fallbackChat: typeof activeFallback === "function"
            ? (owner, msgList, meta) => activeFallback(owner, msgList, {
                ...(meta || {}),
                provider,
                model: typeof body.model === "string" ? body.model : undefined,
                failedModel: usedPrimaryModel || undefined,
                admin: adminRoute
              })
            : null
        });
        const answer = parseSovereignReply(result, {
          canWork: !!(project || body.studio),
          now: clock(),
          reminderTime,
          allowWorkspace: allowWorkspace || requireUserAuth,
          adminMode: adminRoute,
          userQuery: text,
          briefMode: sysContext.communicationMode?.mode === "brief"
        });
        let persistedRoadmap = activeRoadmap;
        if (answer.roadmap && Array.isArray(answer.roadmap.phases) && answer.roadmap.phases.length >= 2) {
          persistedRoadmap = saveRoadmap(db, user.id, pid, {
            ...answer.roadmap,
            id: `rm_${replyId}`,
            sourceMsgId: replyId
          }, clock());
          turnTrace.push({
            kind: "roadmap",
            label: `${persistedRoadmap.phases.length} aşamalı yol haritası kaydedildi`,
            target: persistedRoadmap.title,
            status: "done",
            ms: 0
          });
        } else if (!persistedRoadmap && ["architect", "diagnose"].includes(sysContext.taskMode?.mode) && Array.isArray(answer.steps) && answer.steps.length >= 3) {
          persistedRoadmap = saveRoadmap(db, user.id, pid, {
            id: `rm_${replyId}`,
            sourceMsgId: replyId,
            title: answer.focus || "Uygulama yol haritası",
            phases: answer.steps.map(s => ({ title: s.title, status: s.status === "in_progress" ? "in_progress" : (s.status === "done" ? "done" : "pending") }))
          }, clock());
        }
        const safeTrace = sanitizeTrace(turnTrace);
        const stage = allowWorkspace ? answer.stage : null;
        const proposal = !allowWorkspace && answer.proposal?.kind === "mail_draft" ? null : answer.proposal;
        const cleanRouting = repoRouting?.detectedRepo ? {
          detectedRepo: repoRouting.detectedRepo,
          branch: repoRouting.branch || "",
          confidence: Number(repoRouting.confidence) || 0,
          method: repoRouting.method || "",
          engine: repoRouting.engine || "Gemini · Neon Orkestra",
          reason: repoRouting.reason || "",
          visualSummary: repoRouting.visualSummary || "",
          switched: !!repoRouting.switched
        } : null;
        const extra = {
          tone: answer.tone,
          ...(answer.focus ? { focus: answer.focus } : {}),
          ...(answer.steps?.length ? { steps: answer.steps } : {}),
          ...(answer.verification ? { verification: answer.verification } : {}),
          ...(safeTrace.length ? { trace: safeTrace } : {}),
          ...(persistedRoadmap ? { roadmap: persistedRoadmap } : {}),
          ...(answer.uiActions?.length ? { uiActions: answer.uiActions } : {}),
          ...(failoverNote ? { failoverNote } : {}),
          ...(answer.blueprint ? { blueprint: answer.blueprint } : {}),
          ...(answer.suggestions?.length ? { suggestions: answer.suggestions } : {}),
          ...(stage ? { stage } : {}),
          ...(answer.webSearch ? { webSearch: answer.webSearch } : {}),
          ...(answer.branchAction ? { branchAction: answer.branchAction } : {}),
          ...(cleanRouting ? { repoRouting: cleanRouting } : {})
        };
        return tx(() => {
          const message = putMessage(user.id, pid, replyId, "assistant", "text", answer.text.slice(0, 4000));
          q("UPDATE dot_messages SET proposal=?, meta=? WHERE user_id=? AND project_id=? AND id=?")
            .run(proposal ? JSON.stringify(proposal) : null, JSON.stringify(extra), user.id, pid, replyId);
          return {
            ...message,
            ...extra,
            persona,
            ...(proposal ? { proposal } : {})
          };
        });
      })();
      chatReplies.set(requestId, pendingReply);
      try { return await pendingReply; } finally { chatReplies.delete(requestId); }
    }));

    route("GET", basePrefix + "/context", wrap(({ user, url }) => {
      const project = projectFor(url.searchParams.get("project"), false, user);
      const work = project ? workView(user.id, project) : null;
      const wpId = String(url.searchParams.get("workspaceProjectId") || url.searchParams.get("projectId") || "").trim();
      const workspaceProject = projects && user?.id && wpId ? projects.getProjectForUser(user.id, wpId) : null;
      return {
        persona,
        engine: resolveEngine(user),
        context: buildDotSystemContext({
          db,
          user,
          project,
          studio: url.searchParams.get("studio") ? { title: url.searchParams.get("studioTitle") || "Stüdyo" } : null,
          work,
          screen: url.searchParams.get("screen") || "",
          policy: url.searchParams.get("policy") || "auto",
          query: url.searchParams.get("q") || "",
          recentActivity: null,
          adminMode: adminRoute,
          workspaceMode: String(url.searchParams.get("workspaceMode") || ""),
          workspaceProject
        }),
        tools: DOT_TOOL_CATALOG
      };
    }));

    route("POST", basePrefix + "/verify-live", wrap(async ({ body }) => {
      const targetUrl = String(body.url || "").trim();
      need(targetUrl.length >= 4 && targetUrl.length <= 400, 400, "Doğrulanacak canlı adres gerekli (ör. https://uygulamam.com)");
      return verifyLiveUrl(targetUrl, { fetchImpl, allowLocal });
    }));

    function prepareVoiceSession({ user, body }) {
      const provider = voiceAccount(body.provider);
      const project = projectFor(body.project, false, user);
      const now = clock();
      const allowWorkspace = adminRoute && !requireUserAuth && !!(capabilities?.workspace || capabilities?.mail);
      const workspaceMode = adminRoute ? String(body.workspaceMode || "") : "musteri";
      const context = {
        project,
        studio: !!threadKey(project, body.studio, body.conversation),
        orchestrate: body.orchestrate !== false,
        policy: String(body.policy || "auto"),
        screen: String(body.screen || "ana"),
        zone: zoneOf(body.zone),
        now,
        workspace: adminRoute && !requireUserAuth && !!capabilities?.workspace,
        mail: adminRoute && !requireUserAuth && !!capabilities?.mail,
        adminMode: adminRoute,
        workspaceMode
      };
      const work = project ? workView(user.id, project) : null;
      const pid = threadKey(project, body.studio, body.conversation);
      const voiceHistory = messages(user.id, pid).slice(-10).map(m => ({ role: m.role, content: m.text }));
      const clientVoiceRepos = Array.isArray(body.workspaceRepos) ? body.workspaceRepos : null;
      const storedVoiceRepos = multiRepo ? multiRepo.listUserRepos(user.id) : [];
      const voiceRepos = clientVoiceRepos && clientVoiceRepos.length ? clientVoiceRepos : storedVoiceRepos;
      const wpId = String(body?.workspaceProjectId || body?.projectId || "").trim();
      const workspaceProject = projects && user?.id && wpId ? projects.getProjectForUser(user.id, wpId) : null;
      const sysContext = buildDotSystemContext({
        db,
        user,
        project,
        studio: body.studio ? { title: String(body.studioTitle || "Stüdyo").slice(0, 80), live: body.studioState } : null,
        work,
        screen: context.screen,
        liveScreen: body.liveScreen && typeof body.liveScreen === "object" ? body.liveScreen : null,
        lastError: String(body.lastError || ""),
        policy: context.policy,
        query: String(body.query || ""),
        history: voiceHistory,
        recentActivity: Array.isArray(body.recentActivity) ? body.recentActivity.slice(-25) : null,
        pendingProposal: body.pendingProposal === true,
        adminMode: adminRoute,
        workspaceMode,
        multiRepos: voiceRepos,
        workspaceProject
      });
      if (allowWorkspace && typeof getInventorySummary === "function") {
        try { sysContext.inventory = getInventorySummary(user); } catch { }
      }
      if (adminRoute) {
        if (body?.fleetAgentId && typeof getFleetAgentSummary === "function") {
          try { sysContext.activeFleetAgent = getFleetAgentSummary(String(body.fleetAgentId)); } catch { }
        }
        if (typeof listFleetAgents === "function") {
          try {
            sysContext.fleetAgents = (listFleetAgents() || [])
              .filter(a => !a.revoked)
              .slice(0, 12)
              .map(a => ({ id: a.id, name: a.name, assistant: a.app?.assistant || "", online: !!a.online, open: a.counts?.open || 0 }));
          } catch { }
        }
      }
      if (follow) sysContext.otiFollow = follow.context(user);
      const session = realtimeDot({ ...context, sysContext });
      return { provider, pid, session };
    }

    route("POST", basePrefix + "/voice", wrap(async ({ user, body, res }) => {
      const { provider, pid, session } = prepareVoiceSession({ user, body });
      const credentials = keys(user, provider);
      session.audio.output.voice = openAIRealtimeVoice(body.voice || session.audio.output.voice);
      try {
        const unlimited = !!isAdmin?.(user);
        const result = await voiceQuota.run({ userId: user.id, body, provider: "openai-realtime", route: basePrefix + "/voice", res, unlimited }, signal =>
          createOpenAIRealtimeCall({ apiKeys: credentials, sdp: body.sdp, model: model(), session, userId: user.id, fetchImpl, signal }));
        res?.setHeader("Cache-Control", "no-store");
        return { ...result, voiceAccount: provider, threadId: pid, conversation: body.conversation || "", history: messages(user.id, pid).slice(-20) };
      } catch (error) {
        throw providerError(error, "openai-realtime", user.id, res, !!isAdmin?.(user));
      }
    }));
    route("POST", basePrefix + "/live-token", wrap(async ({ user, body, res }) => {
      const { provider, pid, session } = prepareVoiceSession({ user, body });
      const credentials = typeof geminiKeys === "function" ? geminiKeys(user, provider) : [];
      try {
        const unlimited = !!isAdmin?.(user);
        const result = await voiceQuota.run({ userId: user.id, body, provider: "gemini-live", route: basePrefix + "/live-token", res, unlimited }, signal =>
          createGeminiLiveToken({
            apiKeys: credentials,
            model: typeof geminiModel === "function" ? geminiModel() : geminiLiveModel(),
            instructions: session.instructions,
            tools: session.tools,
            voice: body.voice,
            userId: user.id,
            resumptionHandle: typeof body.resumptionHandle === "string" ? body.resumptionHandle : "",
            fetchImpl,
            signal
          }));
        res?.setHeader("Cache-Control", "no-store");
        return { ...result, voiceAccount: provider, threadId: pid, conversation: body.conversation || "", history: messages(user.id, pid).slice(-20) };
      } catch (error) {
        throw providerError(error, "gemini-live", user.id, res, !!isAdmin?.(user));
      }
    }));

    route("POST", basePrefix + "/reminders", wrap(({ user, body }) => {
      const pid = threadKey(projectFor(body.project, false, user), body.studio, body.conversation);
      const id = idOf(body.id);
      const title = content(body.title, 2, 240, "Hatırlatma 2–240 karakter olmalı");
      const due = reminderTime(body.at);
      return tx(() => {
        ensure(user.id, pid);
        const read = () => q("SELECT id,title,due,state FROM dot_reminders WHERE user_id=? AND project_id=? AND id=?").get(user.id, pid, id);
        const existing = read();
        if (existing) return existing;
        need(due > clock() && due < clock() + 366 * 86400000, 400, "Hatırlatma zamanı gelecek bir yıl içinde olmalı");
        const count = q("SELECT count(*) AS n FROM dot_reminders WHERE user_id=? AND state='scheduled'").get(user.id).n;
        need(count < 100, 409, "En fazla 100 bekleyen hatırlatma ekleyebilirsin");
        q("INSERT INTO dot_reminders(user_id,project_id,id,title,due) VALUES(?,?,?,?,?)").run(user.id, pid, id, title, due);
        return read();
      });
    }));

    route("DELETE", basePrefix + "/reminders/:id", wrap(({ user, params, url }) => {
      const pid = threadKey(projectFor(url.searchParams.get("project"), false, user), url.searchParams.get("studio"), url.searchParams.get("conversation"));
      tx(() => {
        q("UPDATE dot_reminders SET state='cancelled' WHERE user_id=? AND project_id=? AND id=?").run(user.id, pid, params.id);
        q("DELETE FROM dot_push_queue WHERE user_id=? AND project_id=? AND id=?").run(user.id, pid, params.id);
      });
      return { ok: true };
    }));

    function pushKey() {
      const row = q("SELECT v FROM server_settings WHERE k='dot_push_key'").get();
      if (row) return JSON.parse(decKey(row.v));
      const proposed = newPushKey();
      q("INSERT OR IGNORE INTO server_settings(k,v) VALUES('dot_push_key',?)").run(encKey(JSON.stringify(proposed)));
      return JSON.parse(decKey(q("SELECT v FROM server_settings WHERE k='dot_push_key'").get().v));
    }

    route("GET", basePrefix + "/push", wrap(({ user, url }) => ({
      publicKey: pushKey().publicKey,
      subscribed: !!q("SELECT 1 FROM dot_push_devices WHERE user_id=? AND endpoint=?").get(user.id, url.searchParams.get("endpoint"))
    })));

    route("POST", basePrefix + "/push", wrap(({ user, body }) => {
      const subscription = pushSubscription(body);
      need(subscription, 400, "Bu tarayıcının bildirim aboneliği doğrulanamadı");
      tx(() => {
        const existing = q("SELECT user_id FROM dot_push_devices WHERE endpoint=?").get(subscription.endpoint);
        const count = q("SELECT count(*) AS n FROM dot_push_devices WHERE user_id=?").get(user.id).n;
        need(existing?.user_id === user.id || count < 8, 409, "Bu hesapta en fazla 8 bildirim cihazı olabilir");
        if (existing?.user_id && existing.user_id !== user.id) q("DELETE FROM dot_push_devices WHERE endpoint=?").run(subscription.endpoint);
        q(`INSERT INTO dot_push_devices(endpoint,user_id,keys) VALUES(?,?,?)
          ON CONFLICT(endpoint) DO UPDATE SET keys=excluded.keys`).run(subscription.endpoint, user.id, encKey(JSON.stringify(subscription.keys)));
      });
      return { ok: true };
    }));

    route("DELETE", basePrefix + "/push", wrap(({ user, url }) => {
      q("DELETE FROM dot_push_devices WHERE user_id=? AND endpoint=?").run(user.id, url.searchParams.get("endpoint"));
      return { ok: true };
    }));

    route("GET", basePrefix + "/apps/:appId/branches", wrap(async ({ user, params, url }) => {
      const appId = String(params.appId || "").trim();
      need(appId.length >= 1 && appId.length <= 128 && /^[A-Za-z0-9_-]+$/.test(appId), 400, "Geçerli bir proje kimliği gerekli");
      const app = typeof ownApp === "function" ? ownApp(user, appId) : safeGet("SELECT * FROM apps WHERE id=?", appId);
      need(app, 404, "Proje bulunamadı");
      need(app.owner_id === user.id || isAdmin(user), 403, "Bu projenin dallarını görme yetkin yok");

      const customRemote = safeGet("SELECT url FROM project_git_remotes WHERE app_id=?", app.id)?.url;
      const repoUrl = customRemote || app.github_repo || "";
      const repoMatch = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(repoUrl);
      const repoFullName = repoMatch ? `${repoMatch[1]}/${repoMatch[2]}` : "";
      const reqSource = url.searchParams.get("source") || "";
      const local = localBranchOverview(app.id);

      let source = "gitmapp";
      let defaultBranch = local.defaultBranch;
      let branches = local.branches;
      let pulls = local.pulls;

      if (reqSource !== "gitmapp" && repoFullName && typeof ghApi === "function" && user.github_token && (reqSource === "github" || !branches.length)) {
        const base = "/repos/" + repoFullName;
        const soft = async p => { try { const r = await ghApi(user.github_token, "GET", p); return r?.ok ? r.data : null; } catch { return null; } };
        const [repoInfo, ghBranches, ghPulls] = await Promise.all([
          soft(base),
          soft(base + "/branches?per_page=25"),
          soft(base + "/pulls?state=open&per_page=20")
        ]);
        if (Array.isArray(ghBranches) && ghBranches.length) {
          source = "github";
          defaultBranch = repoInfo?.default_branch || "main";
          pulls = Array.isArray(ghPulls) ? ghPulls.map(p => ({
            number: p.number,
            title: p.title,
            state: p.merged_at ? "merged" : p.state,
            head: p.head?.ref || "",
            base: p.base?.ref || defaultBranch,
            url: p.html_url || null
          })) : [];
          const pullMap = new Map(pulls.map(p => [p.head, p]));
          const others = ghBranches.filter(b => b.name !== defaultBranch).slice(0, 8);
          const compared = await Promise.all(others.map(b => soft(`${base}/compare/${encodeURIComponent(defaultBranch)}...${encodeURIComponent(b.name)}`)));
          branches = [
            {
              name: defaultBranch,
              head: ghBranches.find(b => b.name === defaultBranch)?.commit?.sha || null,
              isDefault: true,
              ahead: 0,
              behind: 0,
              lastCommit: null,
              pr: null
            },
            ...others.map((b, i) => {
              const cmp = compared[i];
              const last = cmp?.commits?.[cmp.commits.length - 1];
              return {
                name: b.name,
                head: b.commit?.sha || null,
                isDefault: false,
                ahead: cmp ? cmp.ahead_by : 0,
                behind: cmp ? cmp.behind_by : 0,
                lastCommit: last ? { sha: last.sha, message: String(last.commit?.message || "").split("\n")[0].slice(0, 160), date: last.commit?.author?.date || null } : null,
                pr: pullMap.get(b.name) || null
              };
            })
          ];
        }
      }

      if (!branches.length) {
        branches = [{
          name: defaultBranch,
          head: null,
          isDefault: true,
          ahead: 0,
          behind: 0,
          lastCommit: { sha: null, message: "Henüz ayrı çalışma dalı açılmadı", date: app.updated || null },
          pr: null
        }];
      }

      let relAnalysis = { stacked: [], relations: [], conflicts: [], mergeOrder: [], summaryLines: [] };
      if (source === "gitmapp") {
        try { relAnalysis = analyzeLocalBranchRelations(db, app.id, { into: defaultBranch }); } catch { }
      } else {
        const branchNames = new Set(branches.filter(b => !b.isDefault).map(b => b.name));
        const pullByHead = new Map((pulls || []).map(p => [p.head, p]));
        const stacked = [];
        for (const p of pulls || []) {
          if (p.base && p.base !== defaultBranch && branchNames.has(p.base)) {
            const basePr = pullByHead.get(p.base);
            stacked.push({
              key: `${p.base}>${p.head}`,
              baseBranch: p.base,
              basePr: basePr?.number || null,
              childBranch: p.head,
              childPr: p.number,
              reason: `PR #${p.number} (${p.head}), ${basePr ? `PR #${basePr.number} (${p.base})` : p.base} üzerine kurulu; önce taban dal birleşmeli.`
            });
          }
        }
        const blockedByMap = new Map(branches.filter(b => !b.isDefault && (b.ahead || 0) > 0).map(b => [b.name, new Set()]));
        for (const s of stacked) blockedByMap.get(s.childBranch)?.add(s.baseBranch);
        const mergeOrder = branches
          .filter(b => !b.isDefault && (b.ahead || 0) > 0)
          .sort((a, b) => (blockedByMap.get(a.name)?.size || 0) - (blockedByMap.get(b.name)?.size || 0) || (a.pr?.number || 99999) - (b.pr?.number || 99999))
          .map(b => {
            const blockedBy = [...(blockedByMap.get(b.name) || [])];
            return { branch: b.name, prNumber: b.pr?.number || null, prState: b.pr?.state || null, ahead: b.ahead || 0, behind: b.behind || 0, blockedBy, conflictsWith: [], ready: blockedBy.length === 0 };
          });
        const summaryLines = stacked.map(s => s.reason);
        if (mergeOrder.length >= 2) {
          summaryLines.push("Önerilen birleştirme sırası: " + mergeOrder.map(m => m.prNumber ? `PR #${m.prNumber} (${m.branch})` : m.branch).join(" → ") + ".");
        }
        relAnalysis = { stacked, relations: [], conflicts: [], mergeOrder, summaryLines: summaryLines.slice(0, 8) };
      }

      return {
        app: { id: app.id, title: app.title || "Proje", status: app.status || "draft", githubRepo: repoFullName || null },
        source,
        defaultBranch,
        branches,
        pulls,
        relations: relAnalysis.relations,
        stacked: relAnalysis.stacked,
        conflicts: relAnalysis.conflicts,
        mergeOrder: relAnalysis.mergeOrder,
        relationSummary: relAnalysis.summaryLines,
        recommendations: buildBranchRecommendations(branches, pulls, defaultBranch, source, relAnalysis)
      };
    }));

    if (requireUserAuth) {
      route("GET", basePrefix + "/notes", wrap(({ user, url }) => {
        const query = String(url?.searchParams?.get("q") || "").trim().toLowerCase().slice(0, 120);
        const tag = String(url?.searchParams?.get("tag") || "").trim().toLowerCase().slice(0, 32);
        let items = safeAll(
          "SELECT id,title,body,tags,ref_kind,ref_id,pinned,created,updated FROM dot_notes WHERE user_id=? ORDER BY pinned DESC, updated DESC LIMIT 60",
          user.id
        ).map(n => ({ ...n, tags: safeJsonArray(n.tags), pinned: !!n.pinned }));
        if (query) {
          items = items.filter(n =>
            n.title.toLowerCase().includes(query) ||
            n.body.toLowerCase().includes(query) ||
            n.tags.some(t => t.toLowerCase().includes(query))
          );
        }
        if (tag) items = items.filter(n => n.tags.some(t => t.toLowerCase() === tag));
        return { items, notes: items };
      }));

      route("POST", basePrefix + "/notes", wrap(({ user, body }) => {
        const title = String(body.title || "").trim().slice(0, 180);
        const contentBody = String(body.body || "").trim().slice(0, 8000);
        need(title.length >= 1 || contentBody.length >= 1, 400, "Not başlığı veya içeriği gerekli.");
        const now = clock();
        const id = "dn_" + randomUUID().replace(/-/g, "").slice(0, 14);
        const rawTags = Array.isArray(body.tags)
          ? body.tags
          : typeof body.tags === "string"
            ? body.tags.split(",")
            : [];
        const tags = rawTags.map(t => String(t || "").trim().slice(0, 32)).filter(Boolean).slice(0, 8);
        const finalTitle = title || contentBody.slice(0, 60);
        const finalBody = contentBody || finalTitle;
        const refKind = String(body.refKind || body.ref_kind || "").trim().slice(0, 32);
        const refId = String(body.refId || body.ref_id || "").trim().slice(0, 128);
        q("INSERT INTO dot_notes(id,user_id,title,body,tags,ref_kind,ref_id,pinned,created,updated) VALUES(?,?,?,?,?,?,?,0,?,?)")
          .run(id, user.id, finalTitle, finalBody, JSON.stringify(tags), refKind, refId, now, now);
        return { ok: true, note: { id, title: finalTitle, body: finalBody, tags, ref_kind: refKind, ref_id: refId, pinned: false, created: now, updated: now } };
      }));

      route("DELETE", basePrefix + "/notes/:id", wrap(({ user, params }) => {
        const noteId = String(params.id || "").trim();
        need(noteId.length >= 3 && noteId.length <= 128, 400, "Geçersiz not kimliği.");
        q("DELETE FROM dot_notes WHERE id=? AND user_id=?").run(noteId, user.id);
        return { ok: true };
      }));
    }
  }

  mountCoreRoutes(prefix, false);
  if (userPrefix) mountCoreRoutes(userPrefix, true);

  route("GET", prefix + "/work", ({ user, url }) => workView(user.id, projectFor(url.searchParams.get("project"), true, user)));

  route("POST", prefix + "/work", ({ user, body }) => {
    const project = projectFor(body.project, true, user);
    const { id: pid } = project;
    const id = idOf(body.id);
    const text = content(body.text, 8, 4000, "Kod isteğini biraz daha ayrıntılı yaz");
    tx(() => {
      ensure(user.id, pid);
      if (q("SELECT 1 FROM dot_work_requests WHERE user_id=? AND project_id=? AND id=?").get(user.id, pid, id)) return;
      need(!queued(user.id, pid), 409, "Sıradaki isteği kaldır ya da tamamlanmasını bekle");
      const previous = currentWork(user.id, project);
      need(previous?.status !== "yayinlaniyor", 409, "Yayın işlemi sürüyor. Sonucu bekle.");
      const waiting = liveStates.includes(previous?.status);
      const sessionId = waiting ? previous.id : launch(user.id, project, text, previous);
      q("INSERT INTO dot_work_requests(user_id,project_id,id,text,session_id,status,at) VALUES(?,?,?,?,?,?,?)")
        .run(user.id, pid, id, text, sessionId, waiting ? "queued" : "started", clock());
    });
    return workView(user.id, project);
  });

  route("DELETE", prefix + "/work/queue/:id", ({ user, params, url }) => {
    const { id: pid } = projectFor(url.searchParams.get("project"), true, user);
    q("UPDATE dot_work_requests SET status='cancelled' WHERE user_id=? AND project_id=? AND id=? AND status IN ('queued','blocked')")
      .run(user.id, pid, params.id);
    return { ok: true };
  });
  route("POST", prefix + "/work/answer", ({ user, body }) => {
    const project = projectFor(body.project, true, user);
    const session = currentWork(user.id, project);
    need(session?.status === "soru" && session.current.id === body.run, 409, "Ajanın sorusu değişti. Ekranı yenile.");
    const questions = session.current.questions || [];
    const answers = Object.fromEntries(questions.map(({ question }) =>
      [question, content(body.answers?.[question], 1, 400, "Her soruya bir yanıt yaz")]));
    codeAgent.sessions.answer(project, session.id, answers);
    return workView(user.id, project);
  });
  route("POST", prefix + "/work/stop", ({ user, body }) => {
    const project = projectFor(body.project, true, user);
    const session = currentWork(user.id, project);
    need(liveStates.includes(session?.status) && session.current?.id === body.run, 409, "Kod işi artık çalışmıyor. Ekranı yenile.");
    tx(() => {
      q("UPDATE dot_work_requests SET status='cancelled' WHERE user_id=? AND project_id=? AND status='queued'").run(user.id, project.id);
      codeAgent.sessions.stop(project, session.id);
    });
    return workView(user.id, project);
  });
  route("POST", prefix + "/work/dismiss", ({ user, body }) => {
    need(user, 401, "Giriş yap");
    const project = projectFor(body.project, true, user);
    const session = currentWork(user.id, project);
    if (session) {
      need(!liveStates.includes(session.status) && session.status !== "yayinlaniyor", 409, "Çalışan veya yayınlanan kod işi kapatılamaz; önce durdur.");
    }
    q("UPDATE dot_threads SET session_id=NULL WHERE user_id=? AND project_id=?").run(user.id, project.id);
    return workView(user.id, project);
  });

  function pushKeySync() {
    const row = q("SELECT v FROM server_settings WHERE k='dot_push_key'").get();
    if (row) return JSON.parse(decKey(row.v));
    const proposed = newPushKey();
    q("INSERT OR IGNORE INTO server_settings(k,v) VALUES('dot_push_key',?)").run(encKey(JSON.stringify(proposed)));
    return JSON.parse(decKey(q("SELECT v FROM server_settings WHERE k='dot_push_key'").get().v));
  }

  function continueWork() {
    const pending = q("SELECT * FROM dot_work_requests WHERE status='queued' ORDER BY at LIMIT 30").all();
    for (const row of pending) tx(() => {
      const { user_id: uid, project_id: pid, id } = row;
      const stillQueued = q("SELECT 1 FROM dot_work_requests WHERE user_id=? AND project_id=? AND id=? AND status='queued'").get(uid, pid, id);
      if (!stillQueued) return;
      const project = codeAgent.project(pid);
      const user = q("SELECT * FROM users WHERE id=?").get(uid);
      let current;
      try {
        current = project && currentWork(uid, project);
        if (current?.id === row.session_id && liveStates.includes(current.status) && isAdmin(user)) return;
        need(isAdmin(user) && current?.id === row.session_id && ["hazir", "test", "acik"].includes(current.status),
          409, "Önceki çalışma tamamlanamadı veya değişti. İsteği yeniden gözden geçir.");
        launch(uid, project, row.text, current);
        q("UPDATE dot_work_requests SET status='started' WHERE user_id=? AND project_id=? AND id=?").run(uid, pid, id);
      } catch (error) {
        if (error.code === 409 && current?.status === "test" && /kontrol sürüyor/i.test(error.message)) return;
        q("UPDATE dot_work_requests SET status='blocked',error=? WHERE user_id=? AND project_id=? AND id=?")
          .run("Sıradaki istek başlatılamadı. İsteği kaldırıp yeniden gönder.", uid, pid, id);
      }
    });
  }

  let polling = false;
  let lastSlaSweep = 0;
  async function tick() {
    if (polling) return;
    polling = true;
    try {
      continueWork();
      const now = clock();
      if (typeof onSlaSweep === "function" && slaInterval > 0 && (!lastSlaSweep || now - lastSlaSweep >= slaInterval)) {
        lastSlaSweep = now;
        try { await onSlaSweep(now); } catch { }
      }
      let newlyDue = [];
      tx(() => {
        newlyDue = q(`SELECT user_id,project_id,id,title,due FROM dot_reminders
          WHERE state='scheduled' AND due<=? AND due>?`).all(now, now - 86400000);
        q(`INSERT OR IGNORE INTO dot_push_queue(user_id,project_id,id,endpoint,next)
          SELECT r.user_id,r.project_id,r.id,d.endpoint,? FROM dot_reminders r JOIN dot_push_devices d ON d.user_id=r.user_id
          WHERE r.state='scheduled' AND r.due<=? AND r.due>?`).run(now, now, now - 86400000);
        q("UPDATE dot_reminders SET state='due' WHERE state='scheduled' AND due<=?").run(now);
      });
      if (typeof onReminderDue === "function") {
        for (const rem of newlyDue) {
          try { onReminderDue(rem); } catch { }
        }
      }
      if (follow) await follow.tick(now);
      const jobs = q(`SELECT j.*,d.keys,u.email,u.email_verified,r.due FROM dot_push_queue j
        JOIN dot_push_devices d ON d.endpoint=j.endpoint AND d.user_id=j.user_id JOIN users u ON u.id=j.user_id
        JOIN dot_reminders r ON r.user_id=j.user_id AND r.project_id=j.project_id AND r.id=j.id
        WHERE j.next<=? ORDER BY j.next LIMIT 30`).all(now);
      await Promise.all(jobs.map(async job => {
        const args = [job.user_id, job.project_id, job.id, job.endpoint];
        const where = " WHERE user_id=? AND project_id=? AND id=? AND endpoint=?";
        const claim = q("UPDATE dot_push_queue SET next=?,attempts=attempts+1" + where + " AND next<=?")
          .run(now + 60000, ...args, now);
        if (!claim.changes) return;
        const retire = () => q("DELETE FROM dot_push_queue" + where).run(...args);
        const needsAdminPush = !userPrefix || (Boolean(job.project_id) && !/^(?:studio|conversation):[a-f0-9]{64}$/.test(job.project_id));
        if ((needsAdminPush && !isAdmin(job)) || job.due <= now - 86400000) return retire();
        let status;
        try {
          const keys = JSON.parse(decKey(job.keys));
          status = await sendDotPush({ endpoint: job.endpoint, keys }, { type: "dot-reminder", id: job.id },
            "mailto:" + job.email, pushKeySync(), fetchImpl);
        } catch { status = 0; }
        if (status === 404 || status === 410) q("DELETE FROM dot_push_devices WHERE endpoint=? AND user_id=?").run(job.endpoint, job.user_id);
        else if (status >= 200 && status < 300 || job.attempts >= 5) retire();
        else q("UPDATE dot_push_queue SET next=?" + where).run(now + 60000 * 2 ** job.attempts, ...args);
      }));
    } finally { polling = false; }
  }
  const timer = interval > 0 ? setInterval(() => tick().catch(() => console.warn("Dot: arka plan işlemi yeniden denenecek")), interval) : null;
  if (timer) timer.unref();
  return { tick, followContext: follow ? follow.context : null, close: () => { if (timer) clearInterval(timer); } };
}
