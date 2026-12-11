"""Verify Dot from the real Gitmapp entry points with a simulated voice provider."""
import json

from browser_support import BASE_URL, ROOT, setup, sync_playwright
from playwright.sync_api import expect

fixture = (ROOT / "tools/acceptance/v6280-fixture.js").read_text().replace(
    'const version="6.28.0"', 'const version="6.93.3"'
)
fixture += r"""
(() => {
  const next = window.fetch.bind(window);
  const json = (value, status = 200) => new Response(JSON.stringify(value), {status, headers: {"Content-Type": "application/json"}});
  const state = window.dotQA = {messages: [], reminders: [], actions: [], wire: [], status: null, studio: "", pushRegistered: false};
  const pushManager = {
    async getSubscription(){return state.subscription || null;},
    async subscribe(options){
      state.subscription = {
        endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
        options: {applicationServerKey: options.applicationServerKey.buffer},
        toJSON(){return {endpoint: this.endpoint, keys: {p256dh: "sample-key", auth: "sample-auth"}};},
        async unsubscribe(){state.subscription = null; return true;}
      };
      return state.subscription;
    }
  };
  Object.defineProperty(navigator.serviceWorker, "ready", {value: Promise.resolve({pushManager})});
  const work = () => ({id: state.status ? "session-01" : null, runId: state.status ? "run-01" : null,
    title: "Giriş ekranını düzenle", step: "Dosyalar inceleniyor", status: state.status,
    pr: state.status === "hazir" ? {number: 12, url: "https://github.com/ornek/forma/pull/12"} : null,
    queued: state.queued || null, files: []});
  window.fetch = async (input, options={}) => {
    const url = new URL(input, location.href), method = options.method || "GET";
    const body = JSON.parse(options.body || "{}");
    if (url.pathname === "/api/agent/projects") return json({projects: [
      {id: "preview-project", title: "Forma · Örnek proje", repo: "ornek/forma", branch: "main", workflows: []},
      {id: "preview-project-alt", title: "Forma · Örnek proje", repo: "ornek/forma", branch: "develop", workflows: []}
    ]});
    if (url.pathname === "/api/automations") return json({rules: [], messages: []});
    if (url.pathname.endsWith("/agent/runs/run-01")) return json({id: "run-01", status: state.status === "hazir" ? "done" : "running", events: [], total: 0});
    if (url.pathname === "/api/ai/generate") {
      state.actions.push({kind: "studio", prompt: body.prompt});
      const frames = [
        {t: "phase", phase: "connected"},
        {t: "done", html: '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Vitrin</title><style>body{font-family:system-ui;margin:32px}</style></head><body><main><h1>Mobil vitrin hazır</h1><p>Mobil kullanıma uygun örnek ürün kartları ve mağaza başlığı.</p></main></body></html>',
          summary: "Mobil vitrin hazır", title: "Vitrin", model: "Önizleme", credits: 99, spent: 1}
      ];
      return new Response(frames.map(event => "data: " + JSON.stringify(event) + "\n\n").join(""),
        {headers: {"Content-Type": "text/event-stream"}});
    }
    if (!url.pathname.startsWith("/api/admin/dot/")) return next(input, options);
    const path = url.pathname.slice("/api/admin/dot".length);
    if (path === "/state") return json({voice: true, work: url.searchParams.get("project") ? work() : null, reminders: state.reminders,
      messages: state.messages.filter(item => (item.studio || "") === (url.searchParams.get("studio") || ""))});
    if (path === "/voice") {
      state.studio = body.studio || "";
      if (state.rejectVoice) return json({error: "OpenAI projesinin API kotası doldu."}, 429);
      return json({sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111"});
    }
    if (path === "/messages") {
      state.messages.push(body);
      return json(body);
    }
    if (path === "/chat") {
      const reply = {id: "reply-" + body.id, role: "assistant", channel: "text", text: "Birlikte yapabiliriz.", at: body.at + 1, studio: body.studio};
      if (body.text === "Yarın vitrini incelemeyi hatırlat") {
        reply.proposal = {kind: "reminder", title: "Vitrini incele", at: "2027-01-02T10:00:00+03:00"};
      }
      if (body.text === "Vitrine başlık ekle") reply.proposal = {kind: "work", text: "Vitrine bir mağaza başlığı ekle"};
      state.messages.push({...body, role: "user", channel: "text"}, reply);
      return json(reply);
    }
    if (path === "/work" && method === "POST") {
      state.actions.push({kind: "code", ...body});
      if (state.status === "calisiyor") state.queued = {id: body.id, text: body.text, status: "queued"};
      state.status = "calisiyor";
      return json(work());
    }
    if (path === "/work") return json(work());
    if (path === "/push") {
      if (method === "POST") state.pushRegistered = body.endpoint === state.subscription.endpoint;
      if (method === "DELETE") state.pushRegistered = false;
      return json({publicKey: btoa("x".repeat(65)).replace(/=+$/, ""), subscribed: state.pushRegistered});
    }
    if (path === "/reminders" && method === "POST") {
      const reminder = {id: body.id, project: body.project || "", title: body.title,
        due: Date.parse(body.at), state: "scheduled"};
      state.reminders.push(reminder);
      return json(reminder);
    }
    return json({ok: true});
  };
  const track = state.track = {enabled: true, stopped: false, stop(){this.stopped = true;}};
  navigator.mediaDevices.getUserMedia = async () => ({getTracks: () => [track], getAudioTracks: () => [track]});
  window.RTCPeerConnection = class {
    addTrack(){}
    createDataChannel() {
      const channel = this.channel = {readyState: "connecting", send: text => state.wire.push(JSON.parse(text)),
        close(){this.readyState = "closed"; this.onclose?.();}};
      state.event = event => channel.onmessage({data: JSON.stringify(event)});
      return channel;
    }
    async createOffer(){return {sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111"};}
    async setLocalDescription(){}
    async setRemoteDescription(){this.channel.readyState = "open"; this.channel.onopen();}
    close(){}
  };
})();
"""


def emit(page, event):
    page.evaluate("(event) => dotQA.event(event)", event)


def voice_tool(page, name, arguments, call):
    emit(page, {"type": "response.done", "response": {"status": "completed", "output": [
        {"type": "function_call", "name": name, "call_id": call, "arguments": json.dumps(arguments)}
    ]}})


with sync_playwright() as engine:
    for width in (1440, 390, 320):
        browser, page = setup(engine, width)
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/config.js", lambda route: route.fulfill(content_type="application/javascript", body=fixture))
        page.goto(BASE_URL + "/#kod-ajani", wait_until="domcontentloaded")
        page.add_style_tag(content="#qa-controls{display:none!important}")

        launch = page.get_by_role("button", name="Dot ile konuş", exact=True)
        launch.click()
        panel = page.get_by_role("dialog", name="Dot çalışma asistanı")
        expect(panel.get_by_role("combobox", name="Kod projesi")).to_have_value("preview-project")
        expect(panel.get_by_role("option", name="Forma · Örnek proje · ornek/forma · main")).to_have_count(1)
        expect(panel.get_by_role("option", name="Forma · Örnek proje · ornek/forma · develop")).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert panel.bounding_box()["width"] <= width
        text = panel.get_by_role("textbox", name="Dot’a mesaj")
        text.fill("Türkçe konuşabilir miyiz?")
        panel.get_by_role("button", name="Gönder", exact=True).click()
        expect(panel.get_by_role("log")).to_contain_text("Birlikte yapabiliriz.")
        text.fill("Vitrine başlık ekle")
        panel.get_by_role("button", name="Gönder", exact=True).click()
        expect(panel.get_by_role("textbox", name="Onaylanacak kod isteği")).to_have_value("Vitrine bir mağaza başlığı ekle")
        assert page.evaluate("dotQA.actions.length") == 0
        panel.get_by_role("button", name="Vazgeç").click()
        text.fill("Yarın vitrini incelemeyi hatırlat")
        panel.get_by_role("button", name="Gönder", exact=True).click()
        expect(panel.get_by_role("region", name="Hatırlatma önerisi")).to_contain_text("Vitrini incele")
        assert page.evaluate("dotQA.reminders.length") == 0
        panel.get_by_role("button", name="Hatırlatmayı kaydet").click()
        expect(panel.get_by_role("region", name="Hatırlatmalar")).to_contain_text("Vitrini incele")
        panel.get_by_role("button", name="Hatırlatmaları kapat").click()
        panel.get_by_role("button", name="Sesli görüşmeyi başlat").click()
        expect(panel.get_by_text("Konuşabilirsin")).to_be_visible()
        assert page.evaluate("dotQA.wire.some(e => e.item?.content?.[0]?.text === 'Birlikte yapabiliriz.')")

        emit(page, {"type": "input_audio_buffer.speech_started", "item_id": "voice-user-01"})
        expect(panel.get_by_text("Seni dinliyor…", exact=True)).to_be_visible()
        emit(page, {"type": "input_audio_buffer.speech_stopped"})
        emit(page, {"type": "conversation.item.input_audio_transcription.completed",
                    "item_id": "voice-user-01", "transcript": "Giriş ekranını düzenle"})
        emit(page, {"type": "response.output_audio_transcript.done", "item_id": "voice-reply-01", "transcript": "İsteği hazırladım."})
        expect(panel.get_by_role("log")).to_contain_text("İsteği hazırladım.")
        voice_tool(page, "kod_oner", {"text": "Giriş ekranını düzenle"}, "code-call-01")
        expect(panel.get_by_role("textbox", name="Onaylanacak kod isteği")).to_have_value("Giriş ekranını düzenle")
        assert page.evaluate("dotQA.actions.length") == 0
        panel.get_by_role("button", name="Onayla ve gönder").click()
        expect(panel.get_by_text("Dosyalar inceleniyor")).to_be_visible()

        text.fill("Mobilde de iyi görünsün")
        panel.get_by_role("button", name="Araçlar", exact=True).click()
        panel.get_by_role("menuitem", name="Kod görevi olarak ver").click()
        panel.get_by_role("button", name="Onayla ve sıraya al").click()
        expect(panel.get_by_text("Sıradaki istek", exact=False)).to_be_visible()
        assert page.evaluate("dotQA.actions.length") == 2
        assert page.evaluate("dotQA.track.enabled")

        voice_tool(page, "hatirlatma_ekle", {"title": "PR’ı gözden geçir", "at": "2027-01-01T10:00:00+03:00"}, "reminder-call-01")
        expect(panel.get_by_text("PR’ı gözden geçir")).to_be_visible()
        panel.get_by_role("button", name="Telefon bildirimlerini aç").click()
        expect(panel.get_by_text("Telefon bildirimleri bu cihazda açık.")).to_be_visible()
        assert page.evaluate("dotQA.pushRegistered")
        panel.get_by_role("button", name="Telefon bildirimlerini kapat").click()
        expect(panel.get_by_text("Dot bildirimleri bu cihazda kapalı.")).to_be_visible()
        assert not page.evaluate("dotQA.pushRegistered")
        panel.get_by_role("button", name="Hatırlatmaları kapat").click()
        panel.get_by_role("button", name="Mikrofonu sessize al").click()
        assert not page.evaluate("dotQA.track.enabled")
        panel.get_by_role("button", name="Sesli görüşmeyi kapat").click()
        assert page.evaluate("dotQA.track.stopped")
        panel.get_by_role("button", name="Dot’u kapat").click()
        expect(launch).to_be_focused()

        page.evaluate("location.hash = '#kod-ajani?dot=reminder-call-01'")
        expect(panel.get_by_text("PR’ı gözden geçir")).to_be_visible()
        panel.get_by_role("button", name="Dot’u kapat").click()

        if width == 1440:
            page.evaluate("location.hash = '#studio'")
            page.wait_for_function("window.__gmStudio?.acik")
            page.get_by_role("button", name="Dot'u aç", exact=True).click()
            page.get_by_role("button", name="Canlı ses ve hatırlatmalar", exact=True).click()
            expect(page.get_by_role("dialog", name="Dot", exact=True)).not_to_be_visible()
            expect(panel.get_by_role("combobox", name="Kod projesi")).to_contain_text("Stüdyo")
            panel.get_by_role("button", name="Sesli görüşmeyi başlat").click()
            expect(panel.get_by_text("Konuşabilirsin")).to_be_visible()
            assert page.evaluate("Boolean(dotQA.studio)")
            voice_tool(page, "studyo_oner", {"text": "Mobil vitrin ekranı oluştur"}, "studio-call-01")
            emit(page, {"type": "response.done", "response": {"status": "completed", "output": []}})
            panel.get_by_role("button", name="Onayla ve Stüdyo’ya gönder").click()
            page.wait_for_function("dotQA.actions.some(action => action.kind === 'studio')")
            expect(page.get_by_text("Mobil vitrin hazır", exact=True).first).to_be_visible()
            expect(panel.get_by_text("Stüdyo yanıtı akışta hazır.")).to_be_visible()
            assert page.evaluate("dotQA.wire.some(event => event.response?.instructions?.includes('Stüdyo yanıtı akışta hazır'))")
            panel.get_by_role("button", name="Sesli görüşmeyi kapat").click()
            page.evaluate("dotQA.rejectVoice = true")
            panel.get_by_role("button", name="Sesli görüşmeyi başlat").click()
            expect(panel.get_by_role("alert")).to_have_text("OpenAI projesinin API kotası doldu.")
            panel.get_by_role("button", name="Tarayıcı sesine geç").click()
            expect(panel).not_to_be_visible()
            expect(page.get_by_role("dialog", name="Dot", exact=True).get_by_role("button", name="Konuş", exact=True)).to_be_enabled()

        assert not errors, errors
        browser.close()
        print(f"{width}px · Dot voice, chat, work and reminders passed", flush=True)
