import test from "node:test";
import assert from "node:assert/strict";
import "../../spectrum/conversation-tools.js";

const { localTurn, pending, turns } = globalThis.GM_CONVERSATION_TOOLS;

test("Türkçe bağlantı istekleri doğru hizmeti ve çalışma kipini seçer", () => {
  for (const [text, id, mode] of [
    ["Gerçek bir OpenAI anahtarı ekle", "openai", "setup"],
    ["Canva’yı bağla", "canva", "setup"],
    ["GitHub hesabımı bağlamak istiyorum.", "github", "setup"],
    ["OpenAI aktif mi?", "openai", "status"],
    ["Hostinger bağlantı durumunu kontrol et", "hostinger", "status"],
    ["Google hesabımı bağla", "google", "setup"],
    ["Google Drive’dan dosya seç", "drive", "use"]
  ]) {
    assert.deepEqual(localTurn(text)?.reply.tool, { kind: "service", id, mode }, text);
  }
});

test("proje istekleri, açıklama soruları ve desteklenmeyen erişimler normal sohbete kalır", () => {
  for (const text of [
    "Canva entegrasyonu ekleyen bir uygulama yap", "GitHub hesabımı nasıl bağlarım?",
    "Google Takvim hesabımı bağla", "Higgsfield ile 10 saniyelik video üret", "Higgsfield aktif mi?", "Hostinger hesabımı bağlama",
    "> OpenAI API anahtarı ekle", "Örnek istem:\nCanva’yı bağla", "GitHub ve Canva hesabımı bağla",
    "https://example.test sayfasını referans al ve bir site yap"
  ]) assert.equal(localTurn(text), null, text);
});

test("web bağlantısı açık istekle, güvenli tıklama hedefi olarak hazırlanır", () => {
  assert.deepEqual(localTurn("Bu bağlantıyı aç https://example.test/menuler?lang=tr")?.reply.tool, {
    kind: "web", url: "https://example.test/menuler?lang=tr"
  });
  for (const text of ["javascript:alert(1)", "https://user:pass@example.test/", "https://example.test\\@other.test/", "data:text/html,hallo"]) {
    assert.equal(localTurn(text), null);
  }
});

test("tanınan anahtar metni bağlantı kartı ve sohbete taşınmaz", () => {
  const sample = "sk-proj-" + "example".repeat(5);
  const result = localTurn("OpenAI anahtarı ekle " + sample);
  assert.equal(result.userText, "OpenAI anahtarı ekle");
  assert.ok(!JSON.stringify(result).includes(sample));
});

test("gezinti gerçek bekleme, tamamlanma ve hata durumlarını gösterir", () => {
  const tool = localTurn("Canva’yı bağla").reply.tool;
  const services = status => ({items:[{id:"canva",status,actions:[{id:"connect",enabled:true,kind:"oauth"}]}]});
  assert.ok(pending(tool, services("disconnected"), null, true));
  assert.ok(!pending(tool, services("connected"), null, true));
  assert.ok(!pending({...tool, mode:"status"}, services("disconnected"), null, true));
  const messages = [
    {role:"user",content:"Canva’yı bağla"}, {role:"assistant",content:"Canva bağlantı kartı hazır.",tool},
    {role:"user",content:"Projeyi kontrol et"}, {role:"assistant",content:"Kontrol tamamlanamadı.",err:true}
  ];
  assert.deepEqual(turns(messages, value => pending(value, services("disconnected"), null, true)).map(item => item.state), ["waiting","error"]);
  assert.equal(turns(messages, () => false, true).at(-1).state, "running");
  assert.equal(turns(messages)[0].preview, "Canva bağlantı kartı hazır.");
});
