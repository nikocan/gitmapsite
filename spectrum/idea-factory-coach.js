/* Gitmapp v9.19.0 — Fikir Fabrikası & Proaktif Bekleme Koçu Bileşeni */
(function () {
  "use strict";

  var SPHERES = [
    { id: "is", label: "İş & Meslek", hint: "Müşteri, randevu, sipariş veya günlük iş" },
    { id: "hayat", label: "Günlük Hayat", hint: "Sağlık, alışkanlık, ders veya ev düzeni" },
    { id: "fikir", label: "Gelir & Yan Proje", hint: "İçerik, küçük girişim veya ek gelir" },
    { id: "surpriz", label: "Sürpriz Öner", hint: "Hemen deneyebileceğin popüler modüller" }
  ];

  function resolveIdleMs(propMs) {
    try {
      if (typeof window.__gmIdleCoachMs === "number" && window.__gmIdleCoachMs > 0) {
        return window.__gmIdleCoachMs;
      }
      var qs = new URLSearchParams(window.location.search || "");
      var raw = Number(qs.get("idleMs"));
      if (Number.isFinite(raw) && raw > 0) return raw;
    } catch (_e) {}
    return typeof propMs === "number" && propMs > 0 ? propMs : 13000;
  }

  function safeSessionGet(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (_e) {
      return null;
    }
  }

  function safeSessionSet(key, val) {
    try {
      window.sessionStorage.setItem(key, val);
    } catch (_e) {}
  }

  function buildMicSvg(h) {
    return h(
      "svg",
      {
        width: 18,
        height: 18,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true"
      },
      h("path", { d: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" }),
      h("path", { d: "M19 10v2a7 7 0 0 1-14 0v-2" }),
      h("line", { x1: 12, x2: 12, y1: 19, y2: 22 })
    );
  }

  function IdeaFactoryCoach(props) {
    var R = window.React;
    if (!R) return null;
    var h = R.createElement;

    var variant = props.variant || "studio";
    var autoWatchIdle = Boolean(props.autoWatchIdle);
    var forceOpen = Boolean(props.forceOpen);
    var storageKey = props.storageKey || ("gm_ifc_dismissed_" + variant);
    var existingTitles = Array.isArray(props.existingTitles) ? props.existingTitles : [];
    var onDeliverIdea = typeof props.onDeliverIdea === "function" ? props.onDeliverIdea : null;
    var onCustomizeIdea = typeof props.onCustomizeIdea === "function" ? props.onCustomizeIdea : null;
    var onDeliverSuite = typeof props.onDeliverSuite === "function" ? props.onDeliverSuite : null;
    var onClose = typeof props.onClose === "function" ? props.onClose : null;
    var apiBase = typeof props.apiBase === "string" ? props.apiBase : "";
    var isFloating = variant === "floating-idle";
    var isLightSurface = Boolean(props.lightSurface) || isFloating;

    var openState = R.useState(function () {
      if (forceOpen) return true;
      if (!autoWatchIdle) return true;
      return false;
    });
    var isOpen = openState[0];
    var setIsOpen = openState[1];

    var sentenceState = R.useState(props.initialSentence || "");
    var sentence = sentenceState[0];
    var setSentence = sentenceState[1];

    var moodState = R.useState(props.initialMood || "");
    var mood = moodState[0];
    var setMood = moodState[1];

    var loadingState = R.useState(false);
    var loading = loadingState[0];
    var setLoading = loadingState[1];

    var buildingIdState = R.useState("");
    var buildingId = buildingIdState[0];
    var setBuildingId = buildingIdState[1];

    var listeningState = R.useState(false);
    var listening = listeningState[0];
    var setListening = listeningState[1];

    var voiceNoteState = R.useState("");
    var voiceNote = voiceNoteState[0];
    var setVoiceNote = voiceNoteState[1];

    var dataState = R.useState(null);
    var result = dataState[0];
    var setResult = dataState[1];

    var recognitionRef = R.useRef(null);
    var didInitialFetchRef = R.useRef(false);

    var fetchIdeas = R.useCallback(function (nextSentence, nextMood) {
      var qSentence = typeof nextSentence === "string" ? nextSentence : sentence;
      var qMood = typeof nextMood === "string" ? nextMood : mood;
      setLoading(true);
      setVoiceNote("");
      return fetch(apiBase + "/api/idea-factory/brainstorm", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sentence: qSentence,
          mood: qMood,
          existingTitles: existingTitles
        })
      })
        .then(function (r) {
          if (!r.ok) throw new Error("Fikirler yüklenemedi");
          return r.json();
        })
        .then(function (json) {
          setResult(json);
          return json;
        })
        .catch(function () {
          setVoiceNote("Bağlantı şu an yanıt vermedi; tekrar deneyebilirsin.");
          return null;
        })
        .finally(function () {
          setLoading(false);
        });
    }, [apiBase, existingTitles, mood, sentence]);

    R.useEffect(function () {
      if (forceOpen) {
        setIsOpen(true);
        try { window.sessionStorage.removeItem(storageKey); } catch (_e) {}
      }
    }, [forceOpen, storageKey]);

    R.useEffect(function () {
      if (!isOpen || didInitialFetchRef.current) return;
      didInitialFetchRef.current = true;
      fetchIdeas(props.initialSentence || "", props.initialMood || "");
    }, [isOpen, fetchIdeas, props.initialSentence, props.initialMood]);

    R.useEffect(function () {
      if (!autoWatchIdle || isOpen) return undefined;
      if (safeSessionGet(storageKey) === "1" && !forceOpen) return undefined;

      var timer = null;
      var delay = resolveIdleMs(props.idleMs);

      function schedule() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          if (safeSessionGet(storageKey) === "1" && !forceOpen) return;
          setIsOpen(true);
        }, delay);
      }

      function handleActivity(ev) {
        if (ev && ev.target && ev.target.closest && ev.target.closest(".gm-ifc-root")) return;
        schedule();
      }

      schedule();
      var events = ["keydown", "input", "pointerdown", "touchstart"];
      events.forEach(function (name) {
        window.addEventListener(name, handleActivity, { passive: true });
      });

      return function () {
        if (timer) clearTimeout(timer);
        events.forEach(function (name) {
          window.removeEventListener(name, handleActivity);
        });
      };
    }, [autoWatchIdle, isOpen, forceOpen, storageKey, props.idleMs]);

    R.useEffect(function () {
      return function () {
        if (recognitionRef.current && typeof recognitionRef.current.stop === "function") {
          try { recognitionRef.current.stop(); } catch (_e) {}
        }
      };
    }, []);

    if (!isOpen) return null;

    function handleDismiss() {
      safeSessionSet(storageKey, "1");
      setIsOpen(false);
      if (onClose) onClose();
    }

    function handleSphereClick(id) {
      var nextMood = mood === id ? "" : id;
      setMood(nextMood);
      fetchIdeas(sentence, nextMood || id);
    }

    function handleSubmit(ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      fetchIdeas(sentence, mood);
    }

    function toggleVoice() {
      if (listening && recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (_e) {}
        setListening(false);
        return;
      }
      var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        setVoiceNote("Sesli dinleme bu tarayıcıda desteklenmiyor; yaptığın işi tek cümleyle yazabilirsin.");
        return;
      }
      try {
        var rec = new SpeechRec();
        rec.lang = "tr-TR";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        recognitionRef.current = rec;
        setListening(true);
        setVoiceNote("Dinliyorum... İşini veya aklındaki fikri tek cümleyle söyle.");
        rec.onresult = function (event) {
          var transcript = event && event.results && event.results[0] && event.results[0][0]
            ? String(event.results[0][0].transcript || "").trim()
            : "";
          setListening(false);
          if (transcript) {
            setSentence(transcript);
            fetchIdeas(transcript, mood);
          } else {
            setVoiceNote("Ses net alınamadı, istersen yazarak anlatabilirsin.");
          }
        };
        rec.onerror = function () {
          setListening(false);
          setVoiceNote("Mikrofon başlatılamadı; tek cümle yazarak ilerleyebilirsin.");
        };
        rec.onend = function () {
          setListening(false);
        };
        rec.start();
      } catch (_e) {
        setListening(false);
        setVoiceNote("Sesli giriş açılamadı; yaptığın işi yazarak anlatabilirsin.");
      }
    }

    function handleIdeaDeliver(idea) {
      if (!idea || buildingId) return;
      if (!onDeliverIdea) return;
      setBuildingId(idea.id || idea.title);
      Promise.resolve(onDeliverIdea(idea, result)).finally(function () {
        setBuildingId("");
      });
    }

    function handleSuiteDeliver() {
      if (!onDeliverSuite || !result || !Array.isArray(result.ideas) || result.ideas.length < 2) return;
      setBuildingId("__suite__");
      Promise.resolve(onDeliverSuite(result.ideas.slice(0, 3), result)).finally(function () {
        setBuildingId("");
      });
    }

    var ideas = result && Array.isArray(result.ideas) ? result.ideas : [];
    var headingTitle = props.title || (autoWatchIdle && !sentence
      ? "Ne geliştireceğine birlikte karar verelim mi?"
      : "Fikir Fabrikası — İşini 1 cümleyle anlat");
    var headingSub = props.subtitle || "Teknik terim bilmen gerekmez. Yaptığın işi ya da günlük bir ihtiyacını yaz; arka planıyla hemen çalışan modüller hazırlayayım.";

    var rootCls = [
      "gm-ifc-root",
      "is-variant-" + variant,
      isFloating ? "is-floating-idle" : "",
      isLightSurface ? "is-light-surface" : ""
    ].filter(Boolean).join(" ");

    return h(
      "section",
      {
        className: rootCls,
        "aria-label": "Fikir Fabrikası ve Akıllı Başlangıç Koçu",
        "data-variant": variant
      },
      h(
        "div",
        { className: "gm-ifc-card" },
        h(
          "div",
          { className: "gm-ifc-head" },
          h(
            "div",
            { className: "gm-ifc-head-text" },
            h("span", { className: "gm-ifc-kicker" }, "✦ Fikir Fabrikası"),
            h("h3", { className: "gm-ifc-title" }, headingTitle),
            h("p", { className: "gm-ifc-sub" }, headingSub)
          ),
          (autoWatchIdle || onClose) ? h(
            "button",
            {
              type: "button",
              className: "gm-ifc-close",
              onClick: handleDismiss,
              "aria-label": "Fikir koçunu kapat",
              title: "Kapat"
            },
            "✕"
          ) : null
        ),

        h(
          "div",
          { className: "gm-ifc-spheres", role: "group", "aria-label": "Konu alanları" },
          SPHERES.map(function (sp) {
            var active = mood === sp.id;
            return h(
              "button",
              {
                key: sp.id,
                type: "button",
                className: "gm-ifc-sphere-btn" + (active ? " is-active" : ""),
                onClick: function () { handleSphereClick(sp.id); },
                title: sp.hint
              },
              sp.label
            );
          })
        ),

        h(
          "form",
          { className: "gm-ifc-input-form", onSubmit: handleSubmit },
          h("input", {
            type: "text",
            className: "gm-ifc-input",
            value: sentence,
            onChange: function (e) { setSentence(e.target.value); },
            placeholder: "Örn. Küçük bir pastane işletiyorum / Özel ders veriyorum / Giderlerimi takip etmek istiyorum",
            "aria-label": "Yaptığın işi veya ilgilendiğin konuyu tek cümleyle yaz"
          }),
          h(
            "button",
            {
              type: "button",
              className: "gm-ifc-mic-btn" + (listening ? " is-listening" : ""),
              onClick: toggleVoice,
              "aria-label": listening ? "Sesli dinlemeyi durdur" : "Sesli anlat",
              title: listening ? "Dinlemeyi durdur" : "Sesle anlat"
            },
            buildMicSvg(h)
          ),
          h(
            "button",
            {
              type: "submit",
              className: "gm-ifc-submit-btn",
              disabled: loading
            },
            loading ? "Hazırlanıyor..." : "Fikir Üret"
          )
        ),

        voiceNote ? h("div", { className: "gm-ifc-status-note", role: "status" }, voiceNote) : null,

        result && result.understood ? h(
          "div",
          { className: "gm-ifc-understood" },
          h("p", { className: "gm-ifc-understood-main" }, result.understood),
          result.followUpQuestion ? h("p", { className: "gm-ifc-followup" }, "İstersen ekle: " + result.followUpQuestion) : null
        ) : null,

        ideas.length ? h(
          "div",
          { className: "gm-ifc-grid" },
          ideas.map(function (idea) {
            var busy = buildingId === (idea.id || idea.title);
            var bs = idea.backendSummary || {};
            var caps = Array.isArray(bs.capabilities) && bs.capabilities.length
              ? bs.capabilities.slice(0, 3)
              : ["Arka plan hazır", "Örnek verili", "5/5 testli"];
            return h(
              "article",
              { key: idea.id || idea.title, className: "gm-ifc-idea" },
              h(
                "div",
                null,
                h(
                  "div",
                  { className: "gm-ifc-idea-top" },
                  h("h4", { className: "gm-ifc-idea-title" }, idea.title),
                  h("span", { className: "gm-ifc-idea-badge" }, "Hazır Paket")
                ),
                h("p", { className: "gm-ifc-idea-desc" }, idea.tagline),
                h(
                  "div",
                  { className: "gm-ifc-caps" },
                  caps.map(function (c, idx) {
                    return h("span", { key: idx, className: "gm-ifc-cap-pill" }, c);
                  })
                )
              ),
              h(
                "div",
                { className: "gm-ifc-idea-actions" },
                onDeliverIdea ? h(
                  "button",
                  {
                    type: "button",
                    className: "gm-ifc-btn-primary",
                    disabled: Boolean(buildingId),
                    onClick: function () { handleIdeaDeliver(idea); }
                  },
                  busy ? "Kuruluyor..." : "Hemen Kur & Başlat"
                ) : null,
                onCustomizeIdea ? h(
                  "button",
                  {
                    type: "button",
                    className: "gm-ifc-btn-secondary",
                    disabled: Boolean(buildingId),
                    onClick: function () { onCustomizeIdea(idea, result); }
                  },
                  "Birlikte Özelleştir"
                ) : null
              )
            );
          })
        ) : null,

        (onDeliverSuite && ideas.length >= 2) ? h(
          "div",
          { className: "gm-ifc-suite-bar" },
          h(
            "span",
            { className: "gm-ifc-suite-info" },
            (result.suiteTitle || "Başlangıç Paketi") + " · " + Math.min(3, ideas.length) + " modülü birlikte kur"
          ),
          h(
            "button",
            {
              type: "button",
              className: "gm-ifc-suite-btn",
              disabled: Boolean(buildingId),
              onClick: handleSuiteDeliver
            },
            buildingId === "__suite__" ? "Paket Kuruluyor..." : "Tek Dokunuşta Tam Paket Kur"
          )
        ) : null
      )
    );
  }

  window.GitmappIdeaFactorySpheres = SPHERES;
  window.GitmappIdeaFactoryCoach = IdeaFactoryCoach;
})();
