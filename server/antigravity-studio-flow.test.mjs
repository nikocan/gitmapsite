import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const streamCode = readFileSync(resolve(root, "spectrum/studio-antigravity-stream.js"), "utf8");
const streamCss = readFileSync(resolve(root, "spectrum/studio-antigravity-stream.css"), "utf8");
const indexHtml = readFileSync(resolve(root, "index.html"), "utf8");

function loadStream() {
  const sandbox = {
    window: {},
    globalThis: {},
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    JSON,
    RegExp
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(streamCode, sandbox, { filename: "spectrum/studio-antigravity-stream.js" });
  return sandbox.GitmappStudioStream;
}

const API = loadStream();

test("buildStudioStageStack stacks completed stages chronologically and keeps active stage last without leaking model IDs or early Yayına Al", () => {
  const runningLog = {
    kind: "update",
    running: true,
    secs: 14,
    phase: "styles",
    events: ["receiving", "structure", "styles"],
    task: "Stüdyo arayüzüne gpt-5.4 ile akış çizelgesi ekle",
    scope: { page: "Ana ekran", section: "Üst akış" },
    workspace: { repo: "nikocan/gitmapsite", branch: "oti/stream-v95" },
    req: {
      plan: "1. Aşamaları sırala\n2. Kapanış raporu ekle",
      skills: [{ id: "studio-ui", name: "Studio UI" }]
    },
    activities: [
      { id: "act-plan", tool: "design", status: "completed", text: "claude-opus-4-6 planı hazırlandı" },
      { id: "act-gen", tool: "generation", status: "running", text: "CSS ve animasyonlar yazılıyor" }
    ]
  };

  const stack = API.buildStudioStageStack(runningLog, {
    progressText: "Görsel stiller ve parıltılı ışık efekti uygulanıyor…",
    hasGitContext: true
  });

  assert.equal(stack.stages.length, 3);
  assert.deepEqual(
    Array.from(stack.stages, (s) => s.id),
    ["anlama", "plan", "gelistirme"]
  );
  assert.equal(stack.stages[0].status, "done");
  assert.equal(stack.stages[1].status, "done");
  assert.equal(stack.stages[2].status, "active");
  assert.equal(stack.stages[2].active, true);
  assert.equal(stack.stages.at(-1).id, "gelistirme");

  // Yayına Al çalışma aşamalarında olmamalı; ham model adları kullanıcı akışında görünmemeli
  const serialized = JSON.stringify(stack);
  assert.doesNotMatch(serialized, /Yayına\s*Al/i);
  assert.doesNotMatch(serialized, /gpt-5\.4|claude-opus-4-6/i);
});

test("buildClosingReportModel organizes summary, checks, git PR card, recommendations, and final Yayına Al gate", () => {
  const doneMsg = {
    id: "m-2",
    role: "assistant",
    content: "İstediğin akışı ve teknik raporu ekledim.\n- Aşamalar sıralı hâle getirildi\n- `oti/flow` dalına commit atıldı\nKontrol: Sözdizimi ve görünüm doğrulandı\nSıradaki: 390px mobil taşma testini ekleyelim mi?",
    log: {
      kind: "update",
      running: false,
      secs: 38,
      out: { add: 42, del: 11, kb: "18.4", first: false },
      verification: {
        status: "passed",
        checks: [
          { id: "document", label: "HTML bütünlüğü", status: "passed" },
          { id: "script-syntax", label: "JavaScript sözdizimi", status: "passed" }
        ]
      },
      commit: {
        branch: "oti/flow",
        source: "github",
        sha: "cc72528f1234",
        msg: "feat: antigravity studio stream"
      },
      res: { patched: 3 }
    }
  };

  const st = {
    title: "Gitmapp Stüdyo",
    html: "<!doctype html><html><body><h1>Merhaba</h1></body></html>",
    appId: "app-1",
    gitContext: { source: "github", repo: "nikocan/gitmapsite", name: "oti/flow", base: "main", head: "cc72528f1234" }
  };

  const brInfo = {
    ahead: 2,
    behind: 0,
    pr: {
      number: 269,
      state: "open",
      title: "Antigravity stüdyo akışı",
      url: "https://github.com/nikocan/gitmapsite/pull/269"
    }
  };

  const report = API.buildClosingReportModel({
    msg: doneMsg,
    st,
    brInfo,
    currentQa: { settled: true, w: 1440, h: 900, errors: [], issues: [] },
    versions: ["old"],
    nextList: [{ ic: "phone", l: "Mobil uyum", p: "Telefonda boşlukları iyileştir" }],
    busy: false,
    isLatestOutput: true
  });

  assert.ok(report);
  assert.equal(report.changeStats.add, 42);
  assert.equal(report.changeStats.del, 11);
  assert.equal(report.changeStats.kb, "18.4");
  assert.equal(report.changeStats.patched, 3);
  assert.equal(report.changeStats.hasDiff, true);
  assert.equal(report.git.branch, "oti/flow");
  assert.equal(report.git.commitSha, "cc72528");
  assert.equal(report.git.prNumber, 269);
  assert.equal(report.git.prState, "open");
  assert.equal(report.canUndo, true);
  assert.ok(report.recommendations.some((r) => /390px mobil taşma testini/.test(r.label)));
  assert.equal(report.publishGate.order, "final");
  assert.equal(report.publishGate.visible, true);
  assert.equal(report.publishGate.needsMerge, true);
  assert.equal(report.publishGate.ready, false);

  // Önceki mesajda Yayına Al son bölümü tekrar görünmemeli
  const olderReport = API.buildClosingReportModel({
    msg: doneMsg,
    st,
    brInfo,
    versions: ["old"],
    busy: false,
    isLatestOutput: false
  });
  assert.equal(olderReport.publishGate.visible, false);
});

test("computeContextualGhostPrompt suggests grounded next prompts when empty and respects cycling", () => {
  assert.equal(API.computeContextualGhostPrompt({ input: "zaten yazdım", html: "<html/>" }), null);

  const fromReply = API.computeContextualGhostPrompt({
    input: "",
    html: "<!doctype html><html><body></body></html>",
    msgs: [{ role: "assistant", content: "Tamamlandı.\nSıradaki: Müşteri kartlarına arama filtresi ekleyelim mi?" }],
    nextList: [{ l: "Koyu tema", p: "Koyu tema desteği ekle." }],
    cycleIndex: 0
  });
  assert.equal(fromReply.text, "Müşteri kartlarına arama filtresi ekleyelim");
  assert.equal(fromReply.total >= 2, true);

  const cycled = API.computeContextualGhostPrompt({
    input: "",
    html: "<!doctype html><html><body></body></html>",
    msgs: [{ role: "assistant", content: "Tamamlandı.\nSıradaki: Müşteri kartlarına arama filtresi ekleyelim mi?" }],
    nextList: [{ l: "Koyu tema", p: "Koyu tema desteği ekle." }],
    cycleIndex: 1
  });
  assert.notEqual(cycled.text, fromReply.text);

  const chatSuggestion = API.computeContextualGhostPrompt({
    input: "",
    html: "<html/>",
    chatMode: true,
    title: "Saha CRM"
  });
  assert.match(chatSuggestion.text, /Saha CRM/);
});

test("parseStreamSegments, note prompts, and alternatives parsing work cleanly with fallback", () => {
  const segments = API.parseStreamSegments([
    "## Pull Request ve Doğrulama",
    "- `server/prompts.mjs` güncellendi ve PR #269 açıldı",
    "Kontrol: Tüm testler geçti",
    "Sıradaki: Yayına alma onayını ver",
    "```js\nconst ok = true;\n```"
  ].join("\n"));

  assert.equal(segments.length, 5);
  assert.equal(segments[0].kind, "heading");
  assert.equal(segments[1].kind, "bullet");
  assert.equal(segments[2].kind, "check");
  assert.equal(segments[3].kind, "next");
  assert.equal(segments[4].kind, "codeblock");

  const tokens = API.tokenizeInlineCopy("Değişiklik `cc72528` ile PR #269 ve **main** dalında.");
  assert.ok(tokens.some((t) => t.type === "code" && t.value === "cc72528"));
  assert.ok(tokens.some((t) => t.type === "pr" && t.value === "PR #269"));
  assert.ok(tokens.some((t) => t.type === "bold" && t.value === "main"));

  const batched = API.buildBatchedNotesPrompt({
    projectTitle: "Stüdyo v9.5",
    notes: [
      { quote: "Başlık alanı", note: "Daha kısa olsun" },
      { quote: "PR kartı", note: "Commit kodunu vurgula" }
    ]
  });
  assert.match(batched, /2 farklı satıra bırakılan notlara göre/);
  assert.match(batched, /Başlık alanı/);
  assert.match(batched, /Commit kodunu vurgula/);

  const parsedAlts = API.parseAlternativesResponse('<think>analiz</think>\n```json\n[{"title":"Minimal kart","rationale":"Daha net","prompt":"Kartı sadeleştir"},{"title":"Canlı filtre","rationale":"Hızlı arama","prompt":"Filtre ekle"}]\n```', "Kart");
  assert.equal(parsedAlts.length, 2);
  assert.equal(parsedAlts[0].title, "Minimal kart");

  const fallbackAlts = API.parseAlternativesResponse("bozuk yanıt {", "Sipariş tablosu", "app");
  assert.equal(fallbackAlts.length, 3);
  assert.ok(fallbackAlts[0].prompt.includes("Sipariş tablosu"));
});

test("v9.5.0 files respect K2b (no side border accent), K7 accessibility, and index.html script constraints", () => {
  assert.doesNotMatch(streamCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/);
  assert.doesNotMatch(streamCode, /border(?:Left|InlineStart)(?:Width)?\s*:\s*["']?[2-9]px/);
  assert.match(indexHtml, /studio-antigravity-stream\.css\?v=9\.5\.0/);
  assert.match(indexHtml, /studio-antigravity-stream\.js\?v=9\.5\.0/);
  assert.match(indexHtml, /const VERSION="9\.5\.0";/);
  const sevenScripts = [...indexHtml.matchAll(/<script src="(spectrum\/seven-[a-z]+\.js)\?/g)];
  assert.equal(sevenScripts.length, 5, "spectrum/seven-*.js sayısı tam 5 kalmalı");
});
