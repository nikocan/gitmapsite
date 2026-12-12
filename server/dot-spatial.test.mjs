import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { ALL_SKILLS } from "./skills-catalog.mjs";
import { analyzePromptIntent, extractPromptMentions } from "./antigravity-agent.mjs";

function loadSpatial() {
  const code = readFileSync(new URL("../spectrum/dot-spatial.js", import.meta.url), "utf8");
  const sandbox = { window: {}, globalThis: {} };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: "spectrum/dot-spatial.js" });
  return sandbox.GitmappDotSpatial;
}

test("Dot 3B uzamsal telemetri sınıflandırması işleri 8 birleşik pencereye ayırır", () => {
  const { classifyTelemetry, SPATIAL_WINDOWS } = loadSpatial();
  assert.equal(SPATIAL_WINDOWS.length, 8);
  assert.ok(SPATIAL_WINDOWS.some((w) => w.id === "mail"));
  assert.ok(SPATIAL_WINDOWS.some((w) => w.id === "stage"));
  assert.ok(SPATIAL_WINDOWS.some((w) => w.id === "factory"));

  const events = [
    { id: "1", tool: "design", text: "Renk paleti ve tipografi ayarlanıyor", status: "running" },
    { id: "2", tool: "github", text: "GitHub deposu kontrol edildi", status: "done" },
    { id: "3", tool: "generation", text: "Bileşenler kodlanıyor", status: "running" },
    { id: "4", tool: "mail", text: "Acil e-posta yanıt taslağı hazırlanıyor", status: "running" },
    { id: "5", tool: "stage", text: "Canlı envanter sunumu derleniyor", status: "done" },
    { id: "6", tool: "factory", text: "Dot Fabrikası ERP modülü güncelleniyor", status: "running" }
  ];

  const tel = classifyTelemetry(events, {
    phase: "working",
    activeSkills: ["tasarim-uzamsal-beyin-sahnesi", "tasarim-3b-sahne"],
    capTools: ["supabase_query"],
    project: { busy: true, hasDocument: true, title: "Dot Kafe" },
    workspace: { mailUrgent: 2, mailUnread: 5, pendingApprovals: 1, dotAgents: 3, criticalFindings: 1, projects: 4, documents: 9 }
  });

  assert.equal(tel.design.status, "active");
  assert.equal(tel.skills.status, "active");
  assert.equal(tel.skills.items.length, 2);
  assert.equal(tel.mcp.status, "active");
  assert.ok(tel.mcp.items.some((x) => x.text === "supabase_query"));
  assert.equal(tel.code.status, "active");
  assert.equal(tel.preview.status, "active");
  assert.equal(tel.mail.status, "active");
  assert.equal(tel.stage.status, "done");
  assert.equal(tel.factory.status, "active");

  const workspaceSignals = classifyTelemetry([], {
    phase: "idle",
    workspace: { mailUrgent: 1, mailUnread: 3, pendingApprovals: 2, dotAgents: 2, criticalFindings: 1, projects: 4, documents: 8 }
  });
  assert.equal(workspaceSignals.mail.status, "active");
  assert.match(workspaceSignals.mail.summary, /1 acil/);
  assert.equal(workspaceSignals.stage.status, "error");
  assert.match(workspaceSignals.stage.summary, /1 kritik SLA/);
  assert.equal(workspaceSignals.factory.status, "active");
  assert.match(workspaceSignals.factory.summary, /2 İnsan Onayı/);

  const finished = classifyTelemetry(
    [{ id: "1", tool: "design", text: "Tasarım hazır", status: "done" }],
    { phase: "idle", project: { busy: false, hasDocument: true, title: "Dot Kafe" } }
  );
  assert.equal(finished.design.status, "done");
  assert.equal(finished.design.progress, 100);
  assert.equal(finished.preview.status, "done");
  assert.match(finished.preview.summary, /Dot Kafe/);
});

test("3B pencereler masaüstünde köşelere/yörüngeye yayılır, mobilde yatay taşma yapmaz", () => {
  const { SPATIAL_WINDOWS, computeSlotLayout, clampWindowPos, createInitialWindowState } = loadSpatial();

  const desktop = { width: 1440, height: 900 };
  const topLeft = computeSlotLayout("design", desktop, false);
  const topRight = computeSlotLayout("skills", desktop, false);
  const bottomLeft = computeSlotLayout("mcp", desktop, false);
  const bottomRight = computeSlotLayout("code", desktop, false);
  const mailBox = computeSlotLayout("mail", desktop, false);
  const stageBox = computeSlotLayout("stage", desktop, false);
  const factoryBox = computeSlotLayout("factory", desktop, false);

  assert.ok(topLeft.x < desktop.width / 2, "Tasarım sol tarafta olmalı");
  assert.ok(topRight.x > desktop.width / 2, "Beceriler sağ tarafta olmalı");
  assert.ok(bottomLeft.y > topLeft.y, "MCP alt köşede olmalı");
  assert.ok(bottomRight.y > topRight.y, "İnşa Akışı alt köşede olmalı");
  assert.ok(mailBox.x < desktop.width / 2, "Mail Kutusu sol yörüngede olmalı");
  assert.ok(stageBox.y < factoryBox.y, "Envanter üst merkezde, Dot Fabrikası alt merkezde olmalı");

  const initMail = createInitialWindowState("mail", desktop, false);
  assert.equal(initMail.mail.open, true);
  assert.equal(initMail.factory.open, false);

  const mobile = { width: 390, height: 844 };
  for (const def of SPATIAL_WINDOWS) {
    const box = computeSlotLayout(def.id, mobile, true);
    assert.ok(box.x >= 0 && box.x + box.w <= mobile.width, `${def.id} mobilde yatay taşmamalı`);
    assert.ok(box.y >= 90 && box.y + box.h <= mobile.height, `${def.id} mobilde dikey güvenli alanda olmalı`);
  }

  const clamped = clampWindowPos(-200, 9999, 280, 220, desktop, false);
  assert.ok(clamped.x >= 10);
  assert.ok(clamped.y + 220 <= desktop.height);
});

test("Durum makinesi çalışan pencereyi merkezden açar, işi biteni sabitli değilse geri çeker", () => {
  const { createInitialWindowState, syncWindowsWithTelemetry } = loadSpatial();
  const vp = { width: 1440, height: 900 };

  let map = createInitialWindowState("call", vp, false);
  assert.equal(map.design.open, false);
  assert.equal(map.preview.pinned, true);

  // Tasarım ve Önizleme çalışmaya başlar → merkezden otomatik açılır
  const activeStep = syncWindowsWithTelemetry(map, {
    design: { status: "active" },
    skills: { status: "idle" },
    mcp: { status: "idle" },
    code: { status: "active" },
    preview: { status: "active" }
  }, { autoRetract: true, viewport: vp, mobile: false });

  assert.equal(activeStep.changed, true);
  assert.equal(activeStep.state.design.open, true);
  assert.equal(activeStep.state.code.open, true);
  assert.equal(activeStep.state.preview.open, true);
  assert.deepEqual([...activeStep.toRetract], []);

  // Tasarım ve Önizleme biter: sabitli olmayan Tasarım geri çekme listesine girer, sabitli Önizleme kalır
  const doneStep = syncWindowsWithTelemetry(activeStep.state, {
    design: { status: "done" },
    skills: { status: "idle" },
    mcp: { status: "idle" },
    code: { status: "active" },
    preview: { status: "done" }
  }, { autoRetract: true, viewport: vp, mobile: false });

  assert.deepEqual([...doneStep.toRetract], ["design"]);
  assert.equal(doneStep.state.preview.open, true);
  assert.equal(doneStep.state.code.open, true);

  // Kullanıcı Tasarım penceresini sabitlediyse geri çekilmez
  const pinnedMap = { ...activeStep.state, design: { ...activeStep.state.design, pinned: true } };
  const pinnedDone = syncWindowsWithTelemetry(pinnedMap, {
    design: { status: "done" },
    skills: { status: "idle" },
    mcp: { status: "idle" },
    code: { status: "active" },
    preview: { status: "done" }
  }, { autoRetract: true, viewport: vp, mobile: false });
  assert.deepEqual([...pinnedDone.toRetract], []);
});

test("tasarim-uzamsal-beyin-sahnesi becerisi katalogda ve @uzamsal ipucuyla eşleşiyor", () => {
  const skill = ALL_SKILLS.find((s) => s.id === "tasarim-uzamsal-beyin-sahnesi");
  assert.ok(skill, "tasarim-uzamsal-beyin-sahnesi becerisi tanımlı olmalı");
  assert.equal(skill.kind, "tasarim");
  assert.ok(skill.body.length > 200 && skill.body.length <= 1800);
  assert.ok(skill.checks.length >= 3);

  const extracted = extractPromptMentions("@uzamsal canlı ajan komuta merkezi ekranı tasarla");
  assert.ok(extracted.skillHints.includes("tasarim-uzamsal-beyin-sahnesi"));

  const analyzed = analyzePromptIntent({
    prompt: "@uzamsal canlı ajan komuta merkezi ekranı tasarla",
    kind: "app"
  });
  assert.ok(
    analyzed.effectiveSkillIds.includes("tasarim-uzamsal-beyin-sahnesi"),
    "@uzamsal bahsetmesi uzamsal beyin sahnesi becerisini öne çıkarmalı"
  );
});

test("WebAudio AnalyserNode ses frekans hesaplayıcısı ve yaşam döngüsü doğru çalışır", async () => {
  const { computeAudioEnergy, createVoiceAnalyser } = loadSpatial();

  const silent = computeAudioEnergy(new Uint8Array(64));
  assert.equal(silent.level, 0);
  assert.equal(silent.bass, 0);
  assert.equal(silent.bands.length, 5);

  const vocalBins = new Uint8Array(64);
  for (let i = 10; i < 30; i++) vocalBins[i] = 204; // orta frekans (insan sesi)
  const vocal = computeAudioEnergy(vocalBins);
  assert.ok(vocal.mid > 0.6, "orta frekans bandı yüksek olmalı");
  assert.ok(vocal.level > 0.25);

  // Sahte AudioContext + MediaStream ile AnalyserNode bağlantısı ve temiz kapatma
  let trackStopped = false;
  let disconnected = false;
  let closed = false;
  const fakeStream = {
    getTracks: () => [{ stop: () => { trackStopped = true; } }]
  };
  class FakeAudioContext {
    constructor() { this.state = "running"; }
    createAnalyser() {
      return {
        fftSize: 0,
        smoothingTimeConstant: 0,
        frequencyBinCount: 64,
        getByteFrequencyData(arr) { arr.fill(128); },
        disconnect() { disconnected = true; }
      };
    }
    createMediaStreamSource() {
      return { connect() {}, disconnect() {} };
    }
    close() { closed = true; }
  }

  const handle = await createVoiceAnalyser({
    AudioContextCtor: FakeAudioContext,
    mediaDevices: { getUserMedia: async () => fakeStream }
  });
  assert.ok(handle, "AnalyserNode bağlantısı kurulmalı");
  const sample = handle.sample();
  assert.ok(sample.level > 0.45 && sample.level < 0.55);
  handle.stop();
  assert.equal(trackStopped, true, "mikrofon izi durdurulmalı");
  assert.equal(disconnected, true, "analyser bağlantısı koparılmalı");
  assert.equal(closed, true, "AudioContext kapatılmalı");
  assert.equal(handle.sample().level, 0, "durdurulduktan sonra sıfır enerji dönmeli");

  // Mikrofon izni reddedilirse sessizce null döner
  const denied = await createVoiceAnalyser({
    AudioContextCtor: FakeAudioContext,
    mediaDevices: { getUserMedia: async () => { throw new Error("Permission denied"); } }
  });
  assert.equal(denied, null);
});

test("v7.2.0: kontrast tokenları, 3B uzamsal çift mikrofon koruması, köprü aksiyonları ve Saha iPad duyarlılık düzeltmeleri", () => {
  const harmony = readFileSync(new URL("../spectrum/gemini-harmony.css", import.meta.url), "utf8");
  assert.match(harmony, /\.ui-dialog:not\(\.gm-dot-dialog\)/);

  const tokens = readFileSync(new URL("../spectrum/tokens.css", import.meta.url), "utf8");
  assert.equal(tokens.match(/--surf:var\(--spectrum-panel\);/g)?.length, 2);
  assert.equal(tokens.match(/--muted:var\(--spectrum-muted\);/g)?.length, 2);

  const spatial = readFileSync(new URL("../spectrum/dot-spatial.js", import.meta.url), "utf8");
  assert.match(spatial, /msg\.from/);
  assert.match(spatial, /if \(!audioStream\)/);
  assert.doesNotMatch(spatial, /createVoiceAnalyser\(\{\s*stream:\s*audioStream\s*\|\|\s*null/);

  const bridge = readFileSync(new URL("../spectrum/dot-bridge.js", import.meta.url), "utf8");
  assert.doesNotMatch(bridge, /location\.hash\s*=\s*"#dot"/);
  assert.match(bridge, /gm:dot-call/);
  assert.match(bridge, /gm:open-publish-drawer/);
  assert.match(bridge, /open_canvas/);
  assert.match(bridge, /web_search/);
  assert.match(bridge, /branch_inspect/);

  const fieldCss = readFileSync(new URL("../spectrum/field-sales.css", import.meta.url), "utf8");
  assert.match(fieldCss, /@media \(max-width:820px\)/);
  assert.match(fieldCss, /\[data-appearance="dark"\]/);
});

test("v7.3.0: çerçevesiz geniş/yan-yana düzen yardımcıları, animasyon ve Nano Banana 3 köprü akışları", () => {
  const { SPATIAL_LAYOUTS, computeWideLayout, computeSplitLayout } = loadSpatial();
  assert.deepEqual([...SPATIAL_LAYOUTS], ["orbit", "wide", "split"]);

  const desktop = { width: 1440, height: 900 };
  const wideDesk = computeWideLayout("design", desktop, false);
  assert.ok(wideDesk.w >= 760 && wideDesk.w <= 1180, "Geniş sahne widescreen aralığında olmalı");
  assert.ok(wideDesk.x >= 0 && wideDesk.x + wideDesk.w <= desktop.width);

  const mobile = { width: 390, height: 844 };
  const wideMob = computeWideLayout("design", mobile, true);
  assert.ok(wideMob.x >= 0 && wideMob.x + wideMob.w <= mobile.width, "Mobilde geniş sahne taşmamalı");

  const splitDesk = computeSplitLayout(["design", "preview"], desktop, false);
  assert.ok(splitDesk.design.x + splitDesk.design.w < splitDesk.preview.x, "Masaüstünde yan yana bölmeler çakışmamalı");
  assert.ok(splitDesk.preview.x + splitDesk.preview.w <= desktop.width);

  const splitMob = computeSplitLayout(["design", "preview"], mobile, true);
  assert.ok(splitMob.design.y + splitMob.design.h < splitMob.preview.y, "Mobilde bölünmüş pencereler alt alta sıralanmalı");
  assert.ok(splitMob.preview.x + splitMob.preview.w <= mobile.width);

  const spatialCss = readFileSync(new URL("../spectrum/dot-spatial.css", import.meta.url), "utf8");
  assert.match(spatialCss, /\.gm-sp-win\.is-frameless/);
  assert.match(spatialCss, /@keyframes gm-sp-card-enter/);
  assert.match(spatialCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(spatialCss, /border-(?:left|inline-start)\s*:\s*[2-9]\d*px/i);

  const bridge = readFileSync(new URL("../spectrum/dot-bridge.js", import.meta.url), "utf8");
  assert.match(bridge, /generate_visual/);
  assert.match(bridge, /set_spatial_layout/);
  assert.match(bridge, /gm:dot-nb3-generate/);

  const spatialJs = readFileSync(new URL("../spectrum/dot-spatial.js", import.meta.url), "utf8");
  assert.match(spatialJs, /url:\s*img\.data/);
  assert.match(spatialJs, /dataUrl:\s*img\.data/);
  assert.match(spatialJs, /gm:canvas-add-asset/);
});
