(function () {
  "use strict";

  var PALETTE = [
    { color: "#1f6f78", bg: "#eaf5f6" }, // Teal
    { color: "#005eb8", bg: "#eaf3fc" }, // Royal Blue
    { color: "#b45309", bg: "#fef5e7" }, // Warm Amber
    { color: "#2d6a4f", bg: "#ebf6f0" }, // Forest Green
    { color: "#9b2c2c", bg: "#fdf0f0" }, // Deep Crimson
    { color: "#6d28d9", bg: "#f3eefc" }, // Royal Violet
    { color: "#c2410c", bg: "#fff1eb" }, // Terracotta
    { color: "#0f766e", bg: "#e6f7f5" }  // Deep Jade
  ];

  var ROOT_STYLE = { color: "#1b3a4b", bg: "#ffffff" };
  var VOICE_PREF_KEY = "ew_bubble_voice_v1";

  var navEl = document.getElementById("b-nav");
  var modeBarEl = document.getElementById("b-mode-bar");
  var stageEl = document.getElementById("b-stage");
  var linksEl = document.getElementById("b-links");
  var canvasEl = document.getElementById("b-canvas");
  var hintEl = document.getElementById("b-stage-hint");

  var scrimEl = document.getElementById("b-speech-scrim");
  var speechEl = document.getElementById("b-speech");
  var speechTailEl = document.getElementById("b-speech-tail");
  var speechHeadEl = document.getElementById("b-speech-head");
  var speechXEl = document.getElementById("b-speech-x");
  var speakBtnEl = document.getElementById("b-speak-btn");
  var voiceSelEl = document.getElementById("b-voice-sel");
  var fanRefsBtnEl = document.getElementById("b-fanrefs-btn");
  var otBtnEl = document.getElementById("b-ot-btn");
  var exploreBtnEl = document.getElementById("b-explore-btn");
  var fullChapBtnEl = document.getElementById("b-fullchap-btn");
  var speechBodyEl = document.getElementById("b-speech-body");

  var versePopEl = document.getElementById("b-verse-pop");
  var vpopRefEl = document.getElementById("b-vpop-ref");
  var vpopTrEl = document.getElementById("b-vpop-tr");
  var vpopBodyEl = document.getElementById("b-vpop-body");
  var vpopXEl = document.getElementById("b-vpop-x");
  var vpopCloseEl = document.getElementById("b-vpop-close");
  var vpopChapEl = document.getElementById("b-vpop-chap");

  var rootNode = null;
  var nodeById = {};
  var focusedNode = null;
  var orbitMode = "topics"; // "topics" | "refs" | "ot"
  var focusedRefIdx = -1;
  var verseMap = {};
  var scriptureTr = "NKJV";
  var activePopupRef = "";

  var openSpeechKey = null; // "topic:<id>" | "ref:<idx>" | "ot:<idx>"
  var currentSpeakText = "";

  var voices = [];
  var selectedVoiceURI = "";
  var isSpeaking = false;

  function qparam(name) {
    var q = location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < q.length; i++) {
      var p = q[i].split("=");
      if (p[0] === name) return decodeURIComponent(p[1] || "");
    }
    return "";
  }

  function normRef(s) {
    return String(s || "")
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stripHtml(html) {
    var d = document.createElement("div");
    d.innerHTML = String(html || "")
      .replace(/<br\s*\/?>/gi, ". ")
      .replace(/<\/(div|p|li|h[1-6])>/gi, ". ");
    return (d.textContent || d.innerText || "")
      .replace(/\s+/g, " ")
      .replace(/\.\s*\./g, ".")
      .trim();
  }

  function withEwNotes(html) {
    var s = String(html || "");
    s = s.replace(/<span class="ew-note">([\s\S]*?)<\/span>/gi, "$1");
    return s.replace(/(<[^>]*>)|(\[[^\[\]]+\])/g, function (m, tag, br) {
      if (tag) return tag;
      return '<span class="ew-note">' + br + "</span>";
    });
  }

  function getOtQuotes(refObj) {
    if (!refObj || !Array.isArray(refObj.ot_quotes)) return [];
    return refObj.ot_quotes.filter(function (q) { return q && String(q.ref || "").trim(); });
  }

  function formatVerseHtml(refLabel) {
    var entry = verseMap[normRef(refLabel)];
    if (!entry || !entry.text) return null;
    var html = String(entry.text || "");
    if (html.indexOf("<br") === -1 && html.indexOf("<div") === -1 && html.indexOf("<p") === -1) {
      html = html.replace(/\n/g, "<br>");
    }
    var firstBr = html.indexOf("<br>");
    if (firstBr > 0 && firstBr < 40) {
      var head = html.slice(0, firstBr).replace(/<[^>]+>/g, "").trim();
      if (normRef(head) === normRef(refLabel)) {
        html = html.slice(firstBr + 4);
      }
    }
    return {
      reference: entry.reference || refLabel,
      html: withEwNotes(html),
      plain: stripHtml(html)
    };
  }

  function syncFontFromParent() {
    try {
      if (window.parent && window.parent.document) {
        var v = getComputedStyle(window.parent.document.documentElement).getPropertyValue("--ew-font");
        if (v && v.trim()) document.documentElement.style.setProperty("--ew-font", v.trim());
      }
    } catch (e) {}
  }

  function notifyParentL2(node) {
    try {
      var l2 = node ? node.l2Section : null;
      window.parent.postMessage({ type: "sn-l2", title: l2 ? l2.title : "" }, "*");
    } catch (e) {}
  }

  /* ---------- Speech Synthesis (prefer Apple Siri / en-GB) ---------- */
  function voiceScore(v) {
    var name = (v.name || "").toLowerCase();
    var lang = (v.lang || "").toLowerCase().replace("_", "-");
    var score = 0;
    var isEnGb = lang === "en-gb" || lang.indexOf("en-gb-") === 0;
    var isEn = lang.indexOf("en") === 0;
    var isSiri = name.indexOf("siri") !== -1;
    var isPremium = name.indexOf("premium") !== -1 || name.indexOf("enhanced") !== -1 || name.indexOf("neural") !== -1;
    var isAppleGb = /\b(daniel|serena|martha|arthur|kate|oliver|stephanie|malcolm)\b/.test(name);

    if (isSiri && isEnGb) score += 1000;
    else if (isSiri && isEn) score += 750;
    else if (isEnGb && isAppleGb) score += 620;
    else if (isEnGb) score += 500;
    else if (isEn) score += 200;

    if (isPremium) score += 80;
    if (v.localService) score += 20;
    if (v.default) score += 10;
    return score;
  }

  function populateVoices() {
    if (!("speechSynthesis" in window) || !voiceSelEl) {
      if (speakBtnEl) speakBtnEl.hidden = true;
      if (voiceSelEl) voiceSelEl.hidden = true;
      return;
    }
    var raw = [];
    try { raw = window.speechSynthesis.getVoices() || []; } catch (e) {}
    if (!raw.length) {
      voiceSelEl.innerHTML = '<option value="">System voice</option>';
      return;
    }

    var sorted = raw.slice().sort(function (a, b) {
      var diff = voiceScore(b) - voiceScore(a);
      if (diff !== 0) return diff;
      return (a.name || "").localeCompare(b.name || "");
    });

    var enVoices = sorted.filter(function (v) { return /^en\b/i.test(v.lang || ""); });
    var list = enVoices.length ? enVoices : sorted;
    voices = list;

    var saved = "";
    try { saved = localStorage.getItem(VOICE_PREF_KEY) || ""; } catch (e) {}
    var hasSaved = saved && list.some(function (v) { return v.voiceURI === saved; });
    selectedVoiceURI = hasSaved ? saved : (list[0] ? list[0].voiceURI : "");

    voiceSelEl.innerHTML = "";
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      var opt = document.createElement("option");
      opt.value = v.voiceURI;
      opt.textContent = (v.name || "Voice") + (v.lang ? " (" + v.lang + ")" : "");
      if (v.voiceURI === selectedVoiceURI) opt.selected = true;
      voiceSelEl.appendChild(opt);
    }
  }

  function setSpeakingUI(on) {
    isSpeaking = !!on;
    if (!speakBtnEl) return;
    if (isSpeaking) {
      speakBtnEl.classList.add("speaking");
      speakBtnEl.textContent = "⏹ Stop";
    } else {
      speakBtnEl.classList.remove("speaking");
      speakBtnEl.textContent = "🔊 Speak";
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    setSpeakingUI(false);
  }

  function speakText(text) {
    if (!("speechSynthesis" in window) || !text) return;
    stopSpeaking();

    var utter = new SpeechSynthesisUtterance(text);
    var chosen = null;
    if (selectedVoiceURI && voices.length) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].voiceURI === selectedVoiceURI) { chosen = voices[i]; break; }
      }
    }
    if (!chosen && voices.length) chosen = voices[0];
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang || "en-GB";
    } else {
      utter.lang = "en-GB";
    }
    utter.rate = 0.98;
    utter.onstart = function () { setSpeakingUI(true); };
    utter.onend = function () { setSpeakingUI(false); };
    utter.onerror = function () { setSpeakingUI(false); };

    setSpeakingUI(true);
    try {
      window.speechSynthesis.speak(utter);
    } catch (e) {
      setSpeakingUI(false);
    }
  }

  /* ---------- Tree & Scripture Loading ---------- */
  function buildTree(allTopics, allRefs, wantId) {
    var rows = (allTopics || []).slice().sort(function (a, b) {
      return (Number(a.seq) || 0) - (Number(b.seq) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
    });

    var narrativeRows = [];
    var capturing = false;
    var i, r;
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      var lv = Number(r.level) || 1;
      if (lv === 1) {
        if (capturing) break;
        if (!wantId || String(r.id) === String(wantId)) {
          capturing = true;
          narrativeRows.push(r);
        }
      } else if (capturing) {
        narrativeRows.push(r);
      }
    }
    if (!narrativeRows.length && rows.length) {
      for (i = 0; i < rows.length; i++) {
        r = rows[i];
        var lv2 = Number(r.level) || 1;
        if (lv2 === 1 && narrativeRows.length) break;
        if (lv2 === 1 || narrativeRows.length) narrativeRows.push(r);
      }
    }

    var refsByTopic = {};
    for (i = 0; i < (allRefs || []).length; i++) {
      var rf = allRefs[i];
      if (!rf || rf.topic_id == null) continue;
      var k = String(rf.topic_id);
      if (!refsByTopic[k]) refsByTopic[k] = [];
      refsByTopic[k].push(rf);
    }

    nodeById = {};
    var stack = [];
    var l2Index = 0;
    var root = null;

    for (i = 0; i < narrativeRows.length; i++) {
      r = narrativeRows[i];
      var level = Number(r.level) || 1;
      var node = {
        id: String(r.id),
        rawId: r.id,
        level: level,
        seq: Number(r.seq) || 0,
        title: String(r.title || "Untitled"),
        description: String(r.description || ""),
        notes: String(r.notes || ""),
        folder: String(r.folder || ""),
        live: r.live !== false,
        parent: null,
        children: [],
        refs: refsByTopic[String(r.id)] || [],
        totalRefs: 0,
        totalDescendants: 0,
        l2Section: null,
        style: ROOT_STYLE
      };
      nodeById[node.id] = node;

      while (stack.length && stack[stack.length - 1].level >= level) {
        stack.pop();
      }
      if (stack.length) {
        node.parent = stack[stack.length - 1];
        node.parent.children.push(node);
      } else {
        root = node;
      }
      stack.push(node);

      if (level === 1) {
        node.style = ROOT_STYLE;
        node.l2Section = null;
      } else if (level === 2) {
        node.style = PALETTE[l2Index % PALETTE.length];
        node.l2Section = node;
        l2Index++;
      } else {
        var anc = node.parent;
        while (anc && anc.level > 2) anc = anc.parent;
        node.l2Section = anc && anc.level === 2 ? anc : null;
        node.style = node.l2Section ? node.l2Section.style : PALETTE[0];
      }
    }

    function computeTotals(n) {
      var refs = n.refs.length;
      var desc = 0;
      for (var c = 0; c < n.children.length; c++) {
        computeTotals(n.children[c]);
        refs += n.children[c].totalRefs;
        desc += 1 + n.children[c].totalDescendants;
      }
      n.totalRefs = refs;
      n.totalDescendants = desc;
    }
    if (root) computeTotals(root);
    return root;
  }

  function loadScriptures(folder) {
    verseMap = {};
    scriptureTr = "NKJV";
    if (!folder) return Promise.resolve();
    var url = "data/Topics/" + encodeURIComponent(folder) + "/scriptures.json?t=" + Date.now();
    return fetch(url, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (data.translation) scriptureTr = String(data.translation);
        var list = data.verses || [];
        for (var i = 0; i < list.length; i++) {
          var v = list[i];
          if (v && v.reference) verseMap[normRef(v.reference)] = v;
        }
      })
      .catch(function () {});
  }

  /* ---------- Secondary NKJV Modal ---------- */
  function openScripturePopup(refLabel, refDescHtml) {
    activePopupRef = String(refLabel || "").trim();
    if (!activePopupRef) return;

    var v = formatVerseHtml(activePopupRef);
    if (v) {
      vpopRefEl.textContent = v.reference;
      vpopTrEl.textContent = scriptureTr || "NKJV";
      var bodyHtml = "<div>" + v.html + "</div>";
      if (refDescHtml && refDescHtml.replace(/<[^>]+>/g, "").trim()) {
        bodyHtml += '<div class="b-vpop-note">' + refDescHtml + "</div>";
      }
      vpopBodyEl.innerHTML = bodyHtml;
      vpopChapEl.hidden = typeof window.ewOpenPopup !== "function";
      versePopEl.hidden = false;
      return;
    }
    if (typeof window.ewOpenPopup === "function") {
      window.ewOpenPopup(activePopupRef);
    }
  }

  function closeScripturePopup() {
    versePopEl.hidden = true;
    activePopupRef = "";
  }

  /* ---------- Higher Levels Side Menu & Mode Switcher ---------- */
  function ancestorsOf(node) {
    var chain = [];
    var cur = node;
    while (cur) {
      chain.unshift(cur);
      cur = cur.parent;
    }
    return chain;
  }

  function renderNav() {
    if (!focusedNode || !rootNode || (focusedNode.level <= 1 && orbitMode === "topics")) {
      navEl.hidden = true;
      navEl.innerHTML = "";
      return;
    }
    var chain = ancestorsOf(focusedNode);
    var l2Chain = chain.filter(function (n) { return n.level >= 2; });

    var html = '<div class="b-nav-head">Higher Levels</div>';
    html +=
      '<button type="button" class="b-root-btn" data-jump="' + escHtml(rootNode.id) + '">' +
      "<span>↑</span><span>" + escHtml(rootNode.title) + "</span></button>";

    if (orbitMode === "ot") {
      html +=
        '<button type="button" class="b-up-btn" data-back-refs="1">' +
        "<span>←</span><span>Back to " + escHtml(focusedNode.title) + " refs</span></button>";
    } else if (focusedNode.parent && focusedNode.level >= 3) {
      html +=
        '<button type="button" class="b-up-btn" data-jump="' + escHtml(focusedNode.parent.id) + '">' +
        "<span>←</span><span>Up: " + escHtml(focusedNode.parent.title) + "</span></button>";
    }

    html += '<div class="b-steps">';
    for (var i = 0; i < l2Chain.length; i++) {
      var n = l2Chain[i];
      var isCur = (n.id === focusedNode.id && orbitMode !== "ot");
      var indent = Math.min((n.level - 2) * 10, 30);
      html +=
        '<button type="button" class="b-step' + (isCur ? " current" : "") + '"' +
        ' data-jump="' + escHtml(n.id) + '"' +
        ' style="--step-color:' + n.style.color + ";--step-bg:" + n.style.bg + ";margin-left:" + indent + "px;width:calc(100% - " + indent + 'px);">' +
        '<span class="b-step-lv">L' + n.level + "</span>" +
        '<span class="b-step-title">' + escHtml(n.title) + "</span>" +
        "</button>";
    }
    if (orbitMode === "ot" && focusedNode.refs[focusedRefIdx]) {
      var curRef = focusedNode.refs[focusedRefIdx];
      var rIndent = Math.min(l2Chain.length * 10, 30);
      html +=
        '<button type="button" class="b-step current"' +
        ' style="--step-color:#005eb8;--step-bg:#eaf3fc;margin-left:' + rIndent + "px;width:calc(100% - " + rIndent + 'px);">' +
        '<span class="b-step-lv">OT</span>' +
        '<span class="b-step-title">📖 ' + escHtml(curRef.ref) + "</span>" +
        "</button>";
    }
    html += "</div>";
    navEl.innerHTML = html;
    navEl.hidden = false;
  }

  function renderModeBar() {
    if (!focusedNode || orbitMode === "ot" || !(focusedNode.children.length > 0 && focusedNode.refs.length > 0)) {
      modeBarEl.hidden = true;
      modeBarEl.innerHTML = "";
      return;
    }
    modeBarEl.style.setProperty("--sec-accent", focusedNode.style.color);
    modeBarEl.innerHTML =
      '<button type="button" class="b-mode-btn' + (orbitMode === "topics" ? " active" : "") + '" data-mode="topics">Sub-topics (' + focusedNode.children.length + ")</button>" +
      '<button type="button" class="b-mode-btn refs-mode' + (orbitMode === "refs" ? " active" : "") + '" data-mode="refs">📖 Bible refs (' + focusedNode.refs.length + ")</button>";
    modeBarEl.hidden = false;
  }

  /* ---------- Pop-up Speech Bubble Callout (Topics, Bible Refs, AND OT Quotes) ---------- */
  function positionSpeechBubble(anchorEl) {
    var stageRect = stageEl.getBoundingClientRect();
    var w = stageRect.width || window.innerWidth;
    var h = stageRect.height || window.innerHeight;
    if (w < 780 || !anchorEl) {
      speechTailEl.hidden = true;
      return;
    }

    var aRect = anchorEl.getBoundingClientRect();
    var ax = aRect.left - stageRect.left;
    var ay = aRect.top - stageRect.top;
    var aw = aRect.width;
    var ah = aRect.height;
    var acx = ax + aw / 2;
    var acy = ay + ah / 2;

    var popW = speechEl.offsetWidth || 440;
    var popH = speechEl.offsetHeight || 360;
    var pad = 14;
    var gap = 16;

    var spaceRight = w - (ax + aw) - pad;
    var spaceLeft = ax - pad;
    var spaceBottom = h - (ay + ah) - pad;
    var spaceTop = ay - pad;

    var left = pad, top = pad, side = "side-left";

    if (spaceRight >= popW + gap) {
      left = ax + aw + gap;
      top = acy - popH / 2;
      side = "side-left";
    } else if (spaceLeft >= popW + gap) {
      left = ax - popW - gap;
      top = acy - popH / 2;
      side = "side-right";
    } else if (spaceBottom >= popH + gap) {
      left = acx - popW / 2;
      top = ay + ah + gap;
      side = "side-top";
    } else if (spaceTop >= popH + gap) {
      left = acx - popW / 2;
      top = ay - popH - gap;
      side = "side-bottom";
    } else {
      if (spaceRight >= spaceLeft) {
        left = Math.min(w - popW - pad, ax + aw + 10);
        side = "side-left";
      } else {
        left = Math.max(pad, ax - popW - 10);
        side = "side-right";
      }
      top = acy - popH / 2;
    }

    left = Math.max(pad, Math.min(w - popW - pad, left));
    top = Math.max(pad, Math.min(h - popH - pad, top));

    speechEl.style.left = Math.round(left) + "px";
    speechEl.style.top = Math.round(top) + "px";

    speechTailEl.className = "b-speech-tail " + side;
    speechTailEl.hidden = false;
    speechTailEl.style.left = "";
    speechTailEl.style.right = "";
    speechTailEl.style.top = "";
    speechTailEl.style.bottom = "";

    if (side === "side-left" || side === "side-right") {
      var tailY = Math.max(22, Math.min(popH - 36, acy - top - 8));
      speechTailEl.style.top = Math.round(tailY) + "px";
    } else {
      var tailX = Math.max(22, Math.min(popW - 36, acx - left - 8));
      speechTailEl.style.left = Math.round(tailX) + "px";
    }
  }

  function highlightActiveBubble(anchorEl) {
    canvasEl.querySelectorAll(".b-node.b-active").forEach(function (el) {
      el.classList.remove("b-active");
    });
    if (anchorEl) anchorEl.classList.add("b-active");
  }

  function resetActionButtons() {
    fanRefsBtnEl.hidden = true; fanRefsBtnEl.onclick = null;
    otBtnEl.hidden = true; otBtnEl.onclick = null;
    exploreBtnEl.hidden = true; exploreBtnEl.onclick = null;
    fullChapBtnEl.hidden = true; fullChapBtnEl.onclick = null;
  }

  function openTopicSpeechBubble(node, anchorEl) {
    if (!node) return;
    stopSpeaking();
    openSpeechKey = "topic:" + node.id;
    highlightActiveBubble(anchorEl);
    resetActionButtons();

    var titleText = String(node.title || "").trim();
    var descPlain = stripHtml(node.description || "");
    currentSpeakText = descPlain ? (titleText + ". " + descPlain) : titleText;

    speechEl.style.setProperty("--pop-color", node.style.color);

    var secLabel = (node.level > 1 && node.l2Section && node.l2Section.id !== node.id)
      ? '<span class="b-sec-label">' + escHtml(node.l2Section.title) + "</span>"
      : "";

    speechHeadEl.innerHTML =
      '<div class="b-speech-meta">' +
        '<span class="b-pill">Level ' + node.level + "</span>" +
        secLabel +
      "</div>" +
      '<h2 class="b-speech-title">' + escHtml(node.title) + "</h2>";

    if (node.refs.length > 0 && !(focusedNode && focusedNode.id === node.id && orbitMode === "refs")) {
      fanRefsBtnEl.hidden = false;
      fanRefsBtnEl.textContent = "📖 Bible ref bubbles (" + node.refs.length + ") →";
      fanRefsBtnEl.onclick = function () {
        focusTopic(node.id, "refs");
      };
    }

    if (node.children.length > 0 && !(focusedNode && focusedNode.id === node.id && orbitMode === "topics")) {
      exploreBtnEl.hidden = false;
      exploreBtnEl.textContent = "Explore " + node.children.length + " sub-topic" + (node.children.length === 1 ? "" : "s") + " →";
      exploreBtnEl.onclick = function () {
        focusTopic(node.id, "topics");
      };
    }

    var bodyHtml = "";
    var descClean = String(node.description || "").trim();
    if (descClean) {
      bodyHtml += '<div class="b-desc">' + withEwNotes(descClean) + "</div>";
    } else {
      bodyHtml += '<div class="b-desc-empty">No description yet for this topic.</div>';
    }

    bodyHtml += '<div class="b-refs-head">Bible References (' + node.refs.length + ")</div>";
    if (node.refs.length) {
      bodyHtml += '<div class="b-ref-list">';
      for (var i = 0; i < node.refs.length; i++) {
        var r = node.refs[i];
        var refText = String(r.ref || "").trim();
        var refDesc = String(r.description || "").trim();
        var otList = getOtQuotes(r);
        bodyHtml +=
          '<div class="b-ref-card">' +
            '<div class="b-ref-card-head">' +
              '<button type="button" class="b-ref-btn" data-ref-idx="' + i + '">📖 ' + escHtml(refText) + "</button>" +
              (otList.length ? '<button type="button" class="b-badge ot-badge" data-ot-jump="' + i + '">📜 ' + otList.length + " OT quote" + (otList.length === 1 ? "" : "s") + "</button>" : "") +
            "</div>" +
            (refDesc ? '<div class="b-ref-desc">' + withEwNotes(refDesc) + "</div>" : "") +
          "</div>";
      }
      bodyHtml += "</div>";
    } else {
      bodyHtml += '<div class="b-refs-empty">No Bible references attached directly to this topic.</div>';
    }

    speechBodyEl.innerHTML = bodyHtml;
    speechBodyEl.scrollTop = 0;

    speechBodyEl.querySelectorAll("[data-ref-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-ref-idx"));
        var r = node.refs[idx];
        if (r) openScripturePopup(r.ref, r.description ? withEwNotes(r.description) : "");
      });
    });
    speechBodyEl.querySelectorAll("[data-ot-jump]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-ot-jump"));
        focusOtQuotes(node.id, idx);
      });
    });

    scrimEl.hidden = false;
    speechEl.hidden = false;
    positionSpeechBubble(anchorEl);
  }

  function openRefSpeechBubble(refObj, refIdx, anchorEl) {
    if (!refObj) return;
    stopSpeaking();
    openSpeechKey = "ref:" + refIdx;
    highlightActiveBubble(anchorEl);
    resetActionButtons();

    var refText = String(refObj.ref || "").trim();
    var refDesc = String(refObj.description || "").trim();
    var otList = getOtQuotes(refObj);
    var v = formatVerseHtml(refText);

    speechEl.style.setProperty("--pop-color", "#005eb8");

    speechHeadEl.innerHTML =
      '<div class="b-speech-meta">' +
        '<span class="b-pill">' + escHtml(scriptureTr || "NKJV") + "</span>" +
        (focusedNode ? '<span class="b-sec-label">' + escHtml(focusedNode.title) + "</span>" : "") +
      "</div>" +
      '<h2 class="b-speech-title">📖 ' + escHtml(v ? v.reference : refText) + "</h2>";

    if (otList.length > 0 && orbitMode !== "ot") {
      otBtnEl.hidden = false;
      otBtnEl.textContent = "📜 OT Context bubbles (" + otList.length + ") →";
      otBtnEl.onclick = function () {
        focusOtQuotes(focusedNode.id, refIdx);
      };
    }

    if (typeof window.ewOpenPopup === "function") {
      fullChapBtnEl.hidden = false;
      fullChapBtnEl.onclick = function () {
        window.ewOpenPopup(refText);
      };
    }

    var bodyHtml = "";
    if (v) {
      bodyHtml += '<div class="b-verse-box">' + v.html + "</div>";
    } else {
      bodyHtml += '<div class="b-verse-box" id="b-live-verse">Loading NKJV verse…</div>';
    }
    if (refDesc) {
      bodyHtml += '<div class="b-desc">' + withEwNotes(refDesc) + "</div>";
    }
    speechBodyEl.innerHTML = bodyHtml;
    speechBodyEl.scrollTop = 0;

    var speakParts = [v ? v.reference : refText];
    if (v && v.plain) speakParts.push(v.plain);
    if (refDesc) speakParts.push(stripHtml(refDesc));
    currentSpeakText = speakParts.join(". ");

    if (!v) {
      fetch("/bible?tr=NKJV&ref=" + encodeURIComponent(refText))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var box = document.getElementById("b-live-verse");
          var txt = (d && (d.html || d.text)) || "Verse text not available.";
          if (box) box.innerHTML = withEwNotes(txt);
          var parts = [refText, stripHtml(txt)];
          if (refDesc) parts.push(stripHtml(refDesc));
          currentSpeakText = parts.join(". ");
        })
        .catch(function () {
          var box = document.getElementById("b-live-verse");
          if (box) box.textContent = "Unable to load NKJV text.";
        });
    }

    scrimEl.hidden = false;
    speechEl.hidden = false;
    positionSpeechBubble(anchorEl);
  }

  function openOtSpeechBubble(otObj, otIdx, parentRefObj, anchorEl) {
    if (!otObj) return;
    stopSpeaking();
    openSpeechKey = "ot:" + otIdx;
    highlightActiveBubble(anchorEl);
    resetActionButtons();

    var otRefText = String(otObj.ref || "").trim();
    var otDesc = String(otObj.description || "").trim();
    var v = formatVerseHtml(otRefText);

    speechEl.style.setProperty("--pop-color", "#b45309");

    speechHeadEl.innerHTML =
      '<div class="b-speech-meta">' +
        '<span class="b-pill">OT Context · ' + escHtml(scriptureTr || "NKJV") + "</span>" +
        (parentRefObj ? '<span class="b-sec-label">Quoted in ' + escHtml(parentRefObj.ref) + "</span>" : "") +
      "</div>" +
      '<h2 class="b-speech-title">📜 ' + escHtml(v ? v.reference : otRefText) + "</h2>";

    if (typeof window.ewOpenPopup === "function") {
      fullChapBtnEl.hidden = false;
      fullChapBtnEl.onclick = function () {
        window.ewOpenPopup(otRefText);
      };
    }

    var bodyHtml = "";
    if (v) {
      bodyHtml += '<div class="b-verse-box ot-box">' + v.html + "</div>";
    } else {
      bodyHtml += '<div class="b-verse-box ot-box" id="b-live-verse">Loading NKJV OT passage…</div>';
    }
    if (otDesc) {
      bodyHtml += '<div class="b-desc">' + withEwNotes(otDesc) + "</div>";
    }
    speechBodyEl.innerHTML = bodyHtml;
    speechBodyEl.scrollTop = 0;

    var speakParts = [v ? v.reference : otRefText];
    if (v && v.plain) speakParts.push(v.plain);
    if (otDesc) speakParts.push(stripHtml(otDesc));
    currentSpeakText = speakParts.join(". ");

    if (!v) {
      fetch("/bible?tr=NKJV&ref=" + encodeURIComponent(otRefText))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var box = document.getElementById("b-live-verse");
          var txt = (d && (d.html || d.text)) || "Passage text not available.";
          if (box) box.innerHTML = withEwNotes(txt);
          var parts = [otRefText, stripHtml(txt)];
          if (otDesc) parts.push(stripHtml(otDesc));
          currentSpeakText = parts.join(". ");
        })
        .catch(function () {
          var box = document.getElementById("b-live-verse");
          if (box) box.textContent = "Unable to load NKJV passage.";
        });
    }

    scrimEl.hidden = false;
    speechEl.hidden = false;
    positionSpeechBubble(anchorEl);
  }

  function closeSpeechBubble() {
    stopSpeaking();
    openSpeechKey = null;
    currentSpeakText = "";
    speechEl.hidden = true;
    scrimEl.hidden = true;
    highlightActiveBubble(null);
  }

  /* ---------- Full-Screen Radial Oval Bubble Stage ---------- */
  function makeTopicBubbleEl(node, isCenter, x, y, widthPx, minHeightPx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node " + (isCenter ? "b-center" : "b-child") + (openSpeechKey === ("topic:" + node.id) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "topic:" + node.id);
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    btn.style.width = Math.round(widthPx) + "px";
    btn.style.minHeight = Math.round(minHeightPx) + "px";
    btn.style.setProperty("--node-color", node.style.color);
    btn.style.setProperty("--node-bg", isCenter ? "#ffffff" : node.style.bg);

    var titleSpan = document.createElement("span");
    titleSpan.className = "b-node-title";
    titleSpan.textContent = node.title;
    btn.appendChild(titleSpan);

    var badgesWrap = document.createElement("span");
    badgesWrap.className = "b-badges";
    var hasBadge = false;

    if (isCenter) {
      var lvB = document.createElement("span");
      lvB.className = "b-badge";
      lvB.textContent = "Level " + node.level;
      badgesWrap.appendChild(lvB);
      hasBadge = true;
    }
    if (node.children.length > 0) {
      var subB = document.createElement("span");
      subB.className = "b-badge";
      subB.textContent = node.children.length + " sub" + (isCenter ? "-topic" + (node.children.length === 1 ? "" : "s") : "");
      badgesWrap.appendChild(subB);
      hasBadge = true;
    }
    if (node.refs.length > 0) {
      var refB = document.createElement("span");
      refB.className = "b-badge refs";
      refB.title = "Fan out Bible ref bubbles";
      refB.textContent = "📖 " + node.refs.length + " ref" + (node.refs.length === 1 ? "" : "s");
      refB.addEventListener("click", function (ev) {
        ev.stopPropagation();
        focusTopic(node.id, "refs");
      });
      badgesWrap.appendChild(refB);
      hasBadge = true;
    }
    if (hasBadge) btn.appendChild(badgesWrap);

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openTopicSpeechBubble(node, btn);
    });
    return btn;
  }

  function makeRefBubbleEl(refObj, idx, isCenter, x, y, widthPx, minHeightPx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node " + (isCenter ? "b-center " : "b-child ") + "b-ref-node" + (openSpeechKey === ("ref:" + idx) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "ref:" + idx);
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    btn.style.width = Math.round(widthPx) + "px";
    btn.style.minHeight = Math.round(minHeightPx) + "px";

    var refText = String(refObj.ref || "").trim();
    var otList = getOtQuotes(refObj);

    var titleSpan = document.createElement("span");
    titleSpan.className = "b-node-title";
    titleSpan.textContent = "📖 " + refText;
    btn.appendChild(titleSpan);

    var badgesWrap = document.createElement("span");
    badgesWrap.className = "b-badges";
    var trB = document.createElement("span");
    trB.className = "b-badge nkjv";
    trB.textContent = scriptureTr || "NKJV";
    badgesWrap.appendChild(trB);

    if (otList.length > 0) {
      var otB = document.createElement("span");
      otB.className = "b-badge ot-badge";
      otB.title = "Fan out OT Context bubbles";
      otB.textContent = "📜 " + otList.length + " OT quote" + (otList.length === 1 ? "" : "s");
      if (!isCenter) {
        otB.addEventListener("click", function (ev) {
          ev.stopPropagation();
          focusOtQuotes(focusedNode.id, idx);
        });
      }
      badgesWrap.appendChild(otB);
    }
    btn.appendChild(badgesWrap);

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openRefSpeechBubble(refObj, idx, btn);
    });
    return btn;
  }

  function makeOtBubbleEl(otObj, otIdx, parentRefObj, x, y, widthPx, minHeightPx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node b-child b-ot-node" + (openSpeechKey === ("ot:" + otIdx) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "ot:" + otIdx);
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    btn.style.width = Math.round(widthPx) + "px";
    btn.style.minHeight = Math.round(minHeightPx) + "px";

    var otRef = String(otObj.ref || "").trim();
    btn.innerHTML =
      '<span class="b-node-title">📜 ' + escHtml(otRef) + "</span>" +
      '<span class="b-badges"><span class="b-badge ot-nkjv">OT · ' + escHtml(scriptureTr || "NKJV") + "</span></span>";

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openOtSpeechBubble(otObj, otIdx, parentRefObj, btn);
    });
    return btn;
  }

  function renderStage() {
    if (!focusedNode) return;
    var rect = stageEl.getBoundingClientRect();
    var w = Math.max(rect.width || window.innerWidth, 320);
    var h = Math.max(rect.height || window.innerHeight, 320);
    var isPhone = w < 780;
    var navVisible = !navEl.hidden;

    var leftSafe = (!isPhone && navVisible) ? 248 : 16;
    var rightSafe = 16;
    var topSafe = (isPhone && navVisible) ? 54 : 16;
    var bottomSafe = isPhone ? 44 : 38;

    var availW = Math.max(240, w - leftSafe - rightSafe);
    var availH = Math.max(240, h - topSafe - bottomSafe);
    var cx = leftSafe + availW / 2;
    var cy = topSafe + availH / 2;

    var showingOt = (orbitMode === "ot" && focusedNode.refs[focusedRefIdx]);
    var showingRefs = (!showingOt && orbitMode === "refs" && focusedNode.refs.length > 0);

    var parentRefObj = showingOt ? focusedNode.refs[focusedRefIdx] : null;
    var orbitItems = showingOt
      ? getOtQuotes(parentRefObj)
      : (showingRefs ? focusedNode.refs : (focusedNode.children || []));
    var count = orbitItems.length;

    var centerW = isPhone
      ? Math.max(175, Math.min(225, availW * 0.56))
      : Math.max(255, Math.min(330, availW * 0.28));
    var centerH = isPhone ? 96 : 126;

    var childW, childH;
    if (showingOt || showingRefs) {
      if (isPhone) {
        childW = count <= 5 ? 156 : 138;
        childH = 78;
      } else {
        childW = count <= 6 ? 220 : 192;
        childH = 96;
      }
    } else if (isPhone) {
      childW = count <= 5 ? Math.min(165, availW * 0.43) : Math.min(144, availW * 0.38);
      childH = 78;
    } else if (count <= 5) {
      childW = Math.max(230, Math.min(285, availW * 0.24));
      childH = 108;
    } else if (count <= 8) {
      childW = Math.max(210, Math.min(260, availW * 0.22));
      childH = 100;
    } else {
      childW = Math.max(185, Math.min(225, availW * 0.18));
      childH = 88;
    }

    var maxRx = Math.max(centerW * 0.52 + childW * 0.48, availW / 2 - childW / 2 - 6);
    var maxRy = Math.max(childH * 0.95, availH / 2 - childH / 2 - 6);
    var rx = Math.min(maxRx, availW * (count <= 4 ? 0.34 : 0.39));
    var ry = Math.min(maxRy, availH * (count <= 4 ? 0.34 : 0.38));

    canvasEl.innerHTML = "";
    linksEl.innerHTML = "";
    linksEl.setAttribute("viewBox", "0 0 " + w + " " + h);

    var positions = [];
    var i;
    if (count > 0 && count <= 9) {
      var startAng = -Math.PI / 2;
      if (count === 2) startAng = 0;
      for (i = 0; i < count; i++) {
        var ang = startAng + (2 * Math.PI * i) / count;
        positions.push({
          x: cx + Math.cos(ang) * rx,
          y: cy + Math.sin(ang) * ry
        });
      }
    } else if (count > 9) {
      var innerN = Math.ceil(count * 0.44);
      var outerN = count - innerN;
      for (i = 0; i < innerN; i++) {
        var a1 = -Math.PI / 2 + (2 * Math.PI * i) / innerN;
        positions.push({ x: cx + Math.cos(a1) * rx * 0.64, y: cy + Math.sin(a1) * ry * 0.64 });
      }
      for (i = 0; i < outerN; i++) {
        var a2 = -Math.PI / 2 + Math.PI / outerN + (2 * Math.PI * i) / outerN;
        positions.push({ x: cx + Math.cos(a2) * rx, y: cy + Math.sin(a2) * ry });
      }
    }

    var svgNS = "http://www.w3.org/2000/svg";
    for (i = 0; i < positions.length; i++) {
      var line = document.createElementNS(svgNS, "line");
      line.setAttribute("class", showingOt ? "b-link-line ot-link" : (showingRefs ? "b-link-line ref-link" : "b-link-line"));
      line.setAttribute("x1", cx.toFixed(1));
      line.setAttribute("y1", cy.toFixed(1));
      line.setAttribute("x2", positions[i].x.toFixed(1));
      line.setAttribute("y2", positions[i].y.toFixed(1));
      if (!showingOt && !showingRefs) line.style.stroke = orbitItems[i].style.color;
      linksEl.appendChild(line);
    }

    if (showingOt) {
      canvasEl.appendChild(makeRefBubbleEl(parentRefObj, focusedRefIdx, true, cx, cy, centerW, centerH));
      for (i = 0; i < count; i++) {
        var otEl = makeOtBubbleEl(orbitItems[i], i, parentRefObj, positions[i].x, positions[i].y, childW, childH);
        otEl.style.animationDelay = Math.min(i * 22, 160) + "ms";
        canvasEl.appendChild(otEl);
      }
      if (hintEl) hintEl.textContent = "Tap any OT quote bubble to read NKJV OT context, listen, or open full chapter";
    } else {
      canvasEl.appendChild(makeTopicBubbleEl(focusedNode, true, cx, cy, centerW, centerH));
      for (i = 0; i < count; i++) {
        var oEl = showingRefs
          ? makeRefBubbleEl(orbitItems[i], i, false, positions[i].x, positions[i].y, childW, childH)
          : makeTopicBubbleEl(orbitItems[i], false, positions[i].x, positions[i].y, childW, childH);
        oEl.style.animationDelay = Math.min(i * 22, 160) + "ms";
        canvasEl.appendChild(oEl);
      }
      if (hintEl) {
        if (showingRefs) {
          hintEl.textContent = "Tap any Bible ref bubble to read & listen • Tap 📜 OT quote to fan out OT context";
        } else if (count > 0) {
          hintEl.textContent = "Tap any oval to read & listen • Tap 📖 refs on a bubble to fan out Bible ref bubbles";
        } else {
          hintEl.textContent = "Tap the oval to read & listen, or use Higher Levels to step back";
        }
      }
    }
  }

  function focusTopic(id, requestedMode) {
    var next = nodeById[String(id)];
    if (!next) return;
    closeSpeechBubble();
    focusedNode = next;
    focusedRefIdx = -1;
    if (requestedMode === "refs" && next.refs.length > 0) {
      orbitMode = "refs";
    } else if (requestedMode === "topics" && next.children.length > 0) {
      orbitMode = "topics";
    } else if (next.children.length === 0 && next.refs.length > 0) {
      orbitMode = "refs";
    } else {
      orbitMode = "topics";
    }
    renderNav();
    renderModeBar();
    renderStage();
    notifyParentL2(focusedNode);
  }

  function focusOtQuotes(topicId, refIdx) {
    var next = nodeById[String(topicId)];
    if (!next || !next.refs[refIdx]) return;
    if (!getOtQuotes(next.refs[refIdx]).length) return;
    closeSpeechBubble();
    focusedNode = next;
    focusedRefIdx = refIdx;
    orbitMode = "ot";
    renderNav();
    renderModeBar();
    renderStage();
    notifyParentL2(focusedNode);
  }

  function loadAll() {
    syncFontFromParent();
    var wantId = qparam("id");
    var isAdminEnv = /^\/admin(\/|$)/.test(location.pathname);
    var envQ = isAdminEnv ? "&env=admin" : "";
    var t = Date.now();

    Promise.all([
      fetch("/dotl/topics?t=" + t + envQ, { cache: "no-store" }).then(function (r) { return r.json(); }),
      fetch("/dotl/topic-refs?t=" + t + envQ, { cache: "no-store" }).then(function (r) { return r.json(); })
    ])
      .then(function (res) {
        rootNode = buildTree(res[0], res[1], wantId);
        if (!rootNode) {
          canvasEl.innerHTML = '<div style="padding:24px;color:#5a6a72;">No topics found for this narrative.</div>';
          return;
        }
        return loadScriptures(rootNode.folder).then(function () {
          var startId = (focusedNode && nodeById[focusedNode.id]) ? focusedNode.id : rootNode.id;
          focusTopic(startId, "topics");
        });
      })
      .catch(function (err) {
        canvasEl.innerHTML = '<div style="padding:24px;color:#9b2c2c;">Could not load topics: ' + escHtml(err && err.message ? err.message : String(err)) + "</div>";
      });
  }

  /* ---------- Event Wiring ---------- */
  navEl.addEventListener("click", function (ev) {
    var backBtn = ev.target && ev.target.closest && ev.target.closest("[data-back-refs]");
    if (backBtn && focusedNode) {
      focusTopic(focusedNode.id, "refs");
      return;
    }
    var btn = ev.target && ev.target.closest && ev.target.closest("[data-jump]");
    if (!btn) return;
    var targetId = btn.getAttribute("data-jump");
    if (targetId && (!focusedNode || targetId !== focusedNode.id || orbitMode !== "topics")) {
      focusTopic(targetId, "topics");
    }
  });

  modeBarEl.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest && ev.target.closest("[data-mode]");
    if (!btn || !focusedNode) return;
    var m = btn.getAttribute("data-mode");
    if (m && m !== orbitMode) {
      focusTopic(focusedNode.id, m);
    }
  });

  speechXEl.addEventListener("click", closeSpeechBubble);
  scrimEl.addEventListener("click", closeSpeechBubble);

  speakBtnEl.addEventListener("click", function () {
    if (isSpeaking) {
      stopSpeaking();
    } else if (currentSpeakText) {
      speakText(currentSpeakText);
    }
  });

  voiceSelEl.addEventListener("change", function () {
    selectedVoiceURI = voiceSelEl.value || "";
    try { localStorage.setItem(VOICE_PREF_KEY, selectedVoiceURI); } catch (e) {}
    if (isSpeaking && currentSpeakText) {
      speakText(currentSpeakText);
    }
  });

  vpopXEl.addEventListener("click", closeScripturePopup);
  vpopCloseEl.addEventListener("click", closeScripturePopup);
  versePopEl.addEventListener("click", function (ev) {
    if (ev.target === versePopEl) closeScripturePopup();
  });
  vpopChapEl.addEventListener("click", function () {
    var ref = activePopupRef;
    closeScripturePopup();
    if (ref && typeof window.ewOpenPopup === "function") {
      window.ewOpenPopup(ref);
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      if (!versePopEl.hidden) closeScripturePopup();
      else if (!speechEl.hidden) closeSpeechBubble();
    }
  });

  window.addEventListener("beforeunload", stopSpeaking);
  window.addEventListener("pagehide", stopSpeaking);

  window.addEventListener("message", function (ev) {
    if (ev && ev.data && ev.data.type === "ew-font" && ev.data.value) {
      document.documentElement.style.setProperty("--ew-font", String(ev.data.value));
    }
  });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      renderStage();
      if (openSpeechKey) {
        var anchor = canvasEl.querySelector('[data-speech-key="' + openSpeechKey + '"]');
        if (anchor) positionSpeechBubble(anchor);
      }
    }, 90);
  });

  if ("speechSynthesis" in window) {
    populateVoices();
    try { window.speechSynthesis.onvoiceschanged = populateVoices; } catch (e) {}
  } else {
    speakBtnEl.hidden = true;
    voiceSelEl.hidden = true;
  }

  loadAll();
})();
