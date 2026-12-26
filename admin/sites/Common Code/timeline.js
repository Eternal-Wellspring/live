/* Eternal Wellspring Timelines — Common Code Engine (iMac Landscape Core, TL-001)
   Standalone & embeddable via window.EWTimeline.mount(container, opts).
   Rules enforced:
   - Constant 16px normal-weight event labels across all 4 semantic zoom levels
   - Zero label overlap (greedy collision-free sub-row packing per lane)
   - Zero mid-word breaks
   - Blue (#005eb8) strictly reserved for Bible references
   - Zero internal record IDs rendered anywhere in visible DOM
   - NKJV Scripture with LORD/GOD -> LORD [Yahweh] / GOD [Yahweh] (.ew-note grey upright), no NKJV tag, Reference/Chapter toggle
   - Desktop sticky-hover selection matching Scripture Bubbles
   - Eight conveying-understanding principles built in
*/
(function () {
  "use strict";

  var ZOOM_CONFIG = {
    1: { pxPerUnit: 1.45, name: "Level 1 — Eras & milestones", cardMinW: 165, cardMaxW: 230, rowH: 38 },
    2: { pxPerUnit: 4.8,  name: "Level 2 — All event titles",  cardMinW: 190, cardMaxW: 260, rowH: 42 },
    3: { pxPerUnit: 10.5, name: "Level 3 — Titles & summaries", cardMinW: 245, cardMaxW: 315, rowH: 88 },
    4: { pxPerUnit: 18.0, name: "Level 4 — Full descriptions & Scripture", cardMinW: 310, cardMaxW: 390, rowH: 156 }
  };

  var LANE_LABEL_W = 224;
  var LANE_PAD_TOP = 14;
  var LANE_PAD_BOT = 12;
  var ROW_GAP = 8;
  var CARD_GAP_X = 12;

  /* Visual shorthand repeating SVG icons (Principle #4) */
  var ICONS = {
    covenant:    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4.5h10v7H3z"/><path d="M5.5 7.5h5M5.5 9.8h3.5"/></svg>',
    kingdom:     '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 12h11l-1-6.5-2.7 2.5L8 3.5 6.2 8 3.5 5.5z"/></svg>',
    crown:       '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 12h11l-1-6.5-2.7 2.5L8 3.5 6.2 8 3.5 5.5z"/></svg>',
    light:       '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="3"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4"/></svg>',
    presence:    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2.2l5 4.3V13H3V6.5z"/><path d="M6.3 13V9.2h3.4V13"/></svg>',
    dominion:    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c1.8 1.6 1.8 9.4 0 11M8 2.5c-1.8 1.6-1.8 9.4 0 11"/></svg>',
    israel:      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 2.2l4.8 8.3H3.2z"/><path d="M8 13.8L3.2 5.5h9.6z"/></svg>',
    prophecy:    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 3h7a2 2 0 012 2v8H5a2 2 0 01-2-2V5a2 2 0 011-2z"/><path d="M6 6.5h4.5M6 9.5h3.5"/></svg>',
    harvest:     '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 13.8V3M8 5.2c1.8-1 3.2-.5 3.5.8-1.5.8-2.8.6-3.5-.8zM8 8.2c-1.8-1-3.2-.5-3.5.8 1.5.8 2.8.6 3.5-.8zM8 10.6c1.7-.9 3-.4 3.3.8-1.4.7-2.6.5-3.3-.8z"/></svg>',
    statue:      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 3h6v2.5H5zM4.2 6.8h7.6v2.5H4.2zM3.2 10.6h9.6v2.5H3.2z"/></svg>',
    adversary:   '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2.5l5.5 10.5h-11z"/><path d="M8 6.5v3M8 11v.6"/></svg>',
    tribulation: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 2L4.2 8.5H8l-1 5.5 4.8-6.5H8z"/></svg>',
    wrath:       '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 5.5h10l-1.3 6.2a2.5 2.5 0 01-2.4 2H6.7a2.5 2.5 0 01-2.4-2z"/><path d="M6 3.2v1.3M10 3.2v1.3"/></svg>'
  };

  var ICON_LEGEND = [
    ["presence", "Yahweh's Presence"],
    ["light", "Light & Truth"],
    ["covenant", "Covenant & Work"],
    ["kingdom", "Kingdom of God"],
    ["dominion", "Dominion on Earth"],
    ["israel", "Israel & Remnant"],
    ["prophecy", "Prophecy & Fulfilment"],
    ["harvest", "Harvest of Believers"],
    ["statue", "Gentile Kingdoms"],
    ["tribulation", "Tribulation & Wrath"]
  ];

  var BIBLE_BOOKS = [
    [1, ["genesis","gen","ge","gn"]], [2, ["exodus","exod","exo","ex"]], [3, ["leviticus","lev","le","lv"]],
    [4, ["numbers","num","nu","nm","nb"]], [5, ["deuteronomy","deut","deu","dt"]], [6, ["joshua","josh","jos","jsh"]],
    [7, ["judges","judg","jdg","jg","jdgs"]], [8, ["ruth","rth","ru"]], [9, ["1 samuel","1sam","1sa","1 sm","1s"]],
    [10, ["2 samuel","2sam","2sa","2 sm","2s"]], [11, ["1 kings","1kings","1ki","1kgs","1k"]],
    [12, ["2 kings","2kings","2ki","2kgs","2k"]], [13, ["1 chronicles","1chron","1chr","1ch"]],
    [14, ["2 chronicles","2chron","2chr","2ch"]], [15, ["ezra","ezr","ez"]], [16, ["nehemiah","neh","ne"]],
    [17, ["esther","esth","est","es"]], [18, ["job","jb"]], [19, ["psalms","psalm","psa","ps","psm","pss"]],
    [20, ["proverbs","prov","pro","pr","prv"]], [21, ["ecclesiastes","eccl","ecc","ec","qoh"]],
    [22, ["song of solomon","song of songs","song","sos","so","cant"]], [23, ["isaiah","isa","is"]],
    [24, ["jeremiah","jer","je","jr"]], [25, ["lamentations","lam","la"]], [26, ["ezekiel","ezek","eze","ezk"]],
    [27, ["daniel","dan","da","dn"]], [28, ["hosea","hos","ho"]], [29, ["joel","jol","joe","jl"]],
    [30, ["amos","amo","am"]], [31, ["obadiah","obad","oba","ob"]], [32, ["jonah","jon","jnh"]],
    [33, ["micah","mic","mc"]], [34, ["nahum","nah","na"]], [35, ["habakkuk","hab","hb"]],
    [36, ["zephaniah","zeph","zep","zp"]], [37, ["haggai","hag","hg"]], [38, ["zechariah","zech","zec","zc"]],
    [39, ["malachi","mal","ml"]], [40, ["matthew","matt","mat","mt"]], [41, ["mark","mar","mrk","mk","mr"]],
    [42, ["luke","luk","lk"]], [43, ["john","joh","jhn","jn"]], [44, ["acts","act","ac"]],
    [45, ["romans","rom","ro","rm"]], [46, ["1 corinthians","1cor","1co"]], [47, ["2 corinthians","2cor","2co"]],
    [48, ["galatians","gal","ga"]], [49, ["ephesians","eph","ep"]], [50, ["philippians","phil","phi","php","pp"]],
    [51, ["colossians","col","co"]], [52, ["1 thessalonians","1thess","1thes","1th"]],
    [53, ["2 thessalonians","2thess","2thes","2th"]], [54, ["1 timothy","1tim","1ti"]],
    [55, ["2 timothy","2tim","2ti"]], [56, ["titus","tit","ti"]], [57, ["philemon","phlm","phm","pm"]],
    [58, ["hebrews","heb","he"]], [59, ["james","jas","jam","jm"]], [60, ["1 peter","1pet","1pe","1pt"]],
    [61, ["2 peter","2pet","2pe","2pt"]], [62, ["1 john","1john","1jn","1jo","1j"]],
    [63, ["2 john","2john","2jn","2jo","2j"]], [64, ["3 john","3john","3jn","3jo","3j"]],
    [65, ["jude","jud"]], [66, ["revelation","revelations","rev","re"]]
  ];

  var BIBLE_BOOK_CHAPTERS = [
    0,
    50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,
    28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22
  ];

  var BOOK_BY_ALIAS = {};
  for (var bi = 0; bi < BIBLE_BOOKS.length; bi++) {
    var bn = BIBLE_BOOKS[bi][0];
    var al = BIBLE_BOOKS[bi][1];
    for (var ai = 0; ai < al.length; ai++) BOOK_BY_ALIAS[al[ai]] = bn;
  }

  var chapterCache = {};

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function iconSvg(name, color, cls) {
    var raw = ICONS[name] || ICONS.covenant;
    return '<span class="' + (cls || "tl-ev-icon") + '" style="color:' + esc(color || "currentColor") + ';display:inline-flex;align-items:center;justify-content:center;" aria-hidden="true">' + raw + "</span>";
  }

  /* Measure text width at constant 16px normal weight to guarantee zero overlap and zero mid-word breaks */
  var _measureCtx = null;
  function measureText16(text) {
    if (!_measureCtx) {
      var c = document.createElement("canvas");
      _measureCtx = c.getContext("2d");
      if (_measureCtx) _measureCtx.font = '400 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
    }
    if (!_measureCtx) return String(text || "").length * 9.2;
    return _measureCtx.measureText(String(text || "")).width;
  }

  function longestWordWidth16(text) {
    var words = String(text || "").split(/\s+/);
    var maxW = 0;
    for (var i = 0; i < words.length; i++) {
      var w = measureText16(words[i]);
      if (w > maxW) maxW = w;
    }
    return maxW;
  }

  function parseBibleRef(raw) {
    var s = String(raw || "").trim().replace(/[–—]/g, "-");
    var m = s.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z.\s]*?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*-\s*(?:(\d{1,3})\s*:\s*)?(\d{1,3}))?)?$/);
    if (!m) return null;
    var bookKey = m[1].replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
    var bookNum = BOOK_BY_ALIAS[bookKey];
    if (!bookNum) return null;
    var ch1 = parseInt(m[2], 10);
    var vs1 = m[3] ? parseInt(m[3], 10) : 1;
    var ch2 = m[4] ? parseInt(m[4], 10) : ch1;
    var vs2 = m[5] ? parseInt(m[5], 10) : (m[3] ? vs1 : 999);
    return { book: bookNum, ch1: ch1, vs1: vs1, ch2: ch2, vs2: vs2 };
  }

  function formatEwNotes(html) {
    return String(html || "").replace(/\[([^\]]+)\]/g, '<span class="ew-note">[$1]</span>');
  }

  function addYahwehNotes(text) {
    return String(text || "").replace(/\b(LORD|GOD)\b(?!\s*\[Yahweh\])/g, "$1 [Yahweh]");
  }

  function fetchChapterRows(book, ch) {
    var key = book + ":" + ch;
    if (chapterCache[key]) return Promise.resolve(chapterCache[key]);
    var localUrl = "/bible?tr=NKJV&book=" + book + "&chapter=" + ch;
    var remoteUrl = "https://bolls.life/get-text/NKJV/" + book + "/" + ch + "/";
    return fetch(localUrl)
      .then(function (r) { if (!r.ok) throw new Error("local"); return r.json(); })
      .catch(function () {
        return fetch(remoteUrl).then(function (r) {
          if (!r.ok) throw new Error("remote");
          return r.json();
        });
      })
      .then(function (rows) {
        var arr = Array.isArray(rows) ? rows : [];
        chapterCache[key] = arr;
        return arr;
      });
  }

  function fetchVerseHtml(refText) {
    var parsed = parseBibleRef(refText);
    if (!parsed) return Promise.resolve(null);
    var jobs = [];
    for (var ch = parsed.ch1; ch <= parsed.ch2; ch++) jobs.push(fetchChapterRows(parsed.book, ch));
    return Promise.all(jobs).then(function (chapters) {
      var out = [];
      for (var i = 0; i < chapters.length; i++) {
        var ch = parsed.ch1 + i;
        var rows = chapters[i] || [];
        for (var j = 0; j < rows.length; j++) {
          var vnum = Number(rows[j].verse);
          var fromV = (ch === parsed.ch1) ? parsed.vs1 : 1;
          var toV = (ch === parsed.ch2) ? parsed.vs2 : 999;
          if (vnum >= fromV && vnum <= toV) {
            var clean = addYahwehNotes(String(rows[j].text || "").trim());
            out.push('<span class="tl-vnum">' + vnum + "</span>" + formatEwNotes(clean));
          }
        }
      }
      return out.length ? out.join("<br>") : null;
    });
  }

  function fetchChapterHtml(refText, overrideCh) {
    var parsed = parseBibleRef(refText);
    if (!parsed) return Promise.resolve(null);
    var targetCh = (overrideCh != null && overrideCh >= 1) ? overrideCh : parsed.ch1;
    var isOrig = targetCh === parsed.ch1;
    var hlFrom = parsed.vs1 || 1;
    var hlTo = (parsed.ch2 === parsed.ch1) ? (parsed.vs2 || hlFrom) : 999;
    return fetchChapterRows(parsed.book, targetCh).then(function (rows) {
      var out = [];
      for (var j = 0; j < rows.length; j++) {
        var vnum = Number(rows[j].verse);
        var clean = addYahwehNotes(String(rows[j].text || "").trim());
        var isHl = isOrig && vnum >= hlFrom && vnum <= hlTo;
        out.push(
          '<span class="tl-verse-line' + (isHl ? " tl-verse-hl" : "") + '" data-verse="' + vnum + '">' +
          '<span class="tl-vnum">' + vnum + "</span>" + formatEwNotes(clean) +
          "</span>"
        );
      }
      return out.length ? out.join("") : null;
    });
  }

  function mount(container, opts) {
    if (!container) return;
    opts = opts || {};
    var src = opts.src || "his-finished-work";
    var dataUrl = opts.dataUrl || ("data/timelines/" + encodeURIComponent(src) + ".json");

    var state = {
      data: null,
      perspectiveId: opts.perspective || "master",
      presenceData: null,
      presenceSelectedSlug: null,
      presenceModes: opts.modes ? opts.modes.split(",").map(function(s){return s.trim().toUpperCase();}).filter(Boolean) : ["A","B","C","D","E","F"],
      presencePrimary: (opts.primary || "").trim().toUpperCase(),
      presenceFrom: (opts.from || "").trim(),
      presenceTo: (opts.to || "").trim(),
      trackGroup: "all",
      hiddenTracks: {},
      collapsedTracks: {},
      focusedTrack: null,
      focusedEra: opts.era || null,
      zoomLevel: 2,
      selectedKey: null,
      selectedRef: null,
      chapterMode: false,
      chapterNum: null,
      deeperOpen: false,
      voiceOn: true,
      activeTerm: null,
      hoveredTimePos: null,
      layout: null
    };

    var dom = {};

    function speakTerm(term, def) {
      if (!state.voiceOn) return;
      try {
        if (!window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(term + ". " + def);
        u.rate = 0.98;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }

    function stopSpeech() {
      try {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
      } catch (e) {}
    }

    function hideGlossaryTip() {
      var box = document.getElementById("tl-term-box");
      if (box) {
        box.style.display = "none";
        box.innerHTML = "";
      }
      stopSpeech();
    }

    function highlightTerms(text) {
      var raw = String(text || "");
      var glossary = (state.data && state.data.glossary) || [];
      if (!glossary.length) return esc(raw);
      // Single-pass combined regex on raw plain text (longest term first) — never matches inside HTML attributes
      var sorted = glossary.slice().sort(function (a, b) { return b.term.length - a.term.length; });
      var map = {};
      var parts = [];
      for (var i = 0; i < sorted.length; i++) {
        var g = sorted[i];
        var low = g.term.toLowerCase();
        if (!map[low]) {
          map[low] = g;
          parts.push(g.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        }
      }
      if (!parts.length) return esc(raw);
      var re = new RegExp("\\b(" + parts.join("|") + ")\\b", "gi");
      var out = "";
      var lastIdx = 0;
      var seen = {};
      var m;
      while ((m = re.exec(raw)) !== null) {
        out += esc(raw.slice(lastIdx, m.index));
        var low = m[1].toLowerCase();
        var g = map[low];
        if (g && !seen[low]) {
          seen[low] = true;
          out += '<span class="tl-term" data-term="' + esc(g.term) + '" data-def="' + esc(g.definition) + '">' + esc(m[0]) + "</span>";
        } else {
          out += esc(m[0]);
        }
        lastIdx = m.index + m[0].length;
      }
      out += esc(raw.slice(lastIdx));
      return out;
    }
    function getPerspective() {
      var list = (state.data && state.data.perspectives) || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === state.perspectiveId) return list[i];
      }
      return list[0] || { id: "master", name: "Master: Eden to Eternity", eras: null, tracks: null };
    }

    function getVisibleEras() {
      var persp = getPerspective();
      var all = (state.data && state.data.eras) || [];
      if (state.focusedEra) {
        return all.filter(function (e) { return e.id === state.focusedEra; });
      }
      if (persp.eras && persp.eras.length) {
        return all.filter(function (e) { return persp.eras.indexOf(e.id) >= 0; });
      }
      return all;
    }

    function getVisibleTracks() {
      var persp = getPerspective();
      var all = (state.data && state.data.tracks) || [];
      return all.filter(function (t) {
        if (persp.tracks && persp.tracks.length && persp.tracks.indexOf(t.id) < 0) return false;
        if (state.trackGroup !== "all" && t.group !== state.trackGroup) return false;
        if (state.hiddenTracks[t.id]) return false;
        return true;
      });
    }

    function getActivePerspective() {
      var list = (state.data && state.data.perspectives) || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === state.perspectiveId) return list[i];
      }
      return list[0] || null;
    }

    function getVisibleEvents() {
      var eras = getVisibleEras();
      var eraSet = {};
      for (var i = 0; i < eras.length; i++) eraSet[eras[i].id] = true;
      var tracks = getVisibleTracks();
      var trackSet = {};
      for (var j = 0; j < tracks.length; j++) trackSet[tracks[j].id] = true;
      var activePersp = getActivePerspective();
      var keySet = null;
      if (activePersp && Array.isArray(activePersp.eventKeys) && activePersp.eventKeys.length) {
        keySet = {};
        for (var pk = 0; pk < activePersp.eventKeys.length; pk++) keySet[activePersp.eventKeys[pk]] = true;
      }
      return ((state.data && state.data.events) || []).filter(function (ev) {
        if (keySet && !keySet[ev.key]) return false;
        if (!eraSet[ev.era]) return false;
        for (var k = 0; k < ev.tracks.length; k++) {
          if (trackSet[ev.tracks[k]]) return true;
        }
        return false;
      });
    }

    function findEventByKey(key) {
      var all = (state.data && state.data.events) || [];
      for (var i = 0; i < all.length; i++) {
        if (all[i].key === key) return all[i];
      }
      return null;
    }

    function findTrackById(id) {
      var all = (state.data && state.data.tracks) || [];
      for (var i = 0; i < all.length; i++) {
        if (all[i].id === id) return all[i];
      }
      return null;
    }

    /* Build static chrome once */
    function buildShell() {
      container.innerHTML =
        '<div class="tl-topbar">' +
          '<div class="tl-brand">' +
            '<button type="button" class="tl-btn" id="tl-contents-btn">Contents</button>' +
            '<h1 class="tl-brand-title">Timelines</h1>' +
          '</div>' +
          '<select class="tl-select" id="tl-perspective-sel" aria-label="Timeline perspective"></select>' +
          '<span class="tl-sep"></span>' +
          '<div class="tl-pill-group" id="tl-group-pills" role="group" aria-label="Track groups">' +
            '<button type="button" class="tl-pill is-active" data-group="all">All paths</button>' +
            '<button type="button" class="tl-pill" data-group="spiritual">Spiritual</button>' +
            '<button type="button" class="tl-pill" data-group="political">Political</button>' +
            '<button type="button" class="tl-pill" data-group="israel">Israel</button>' +
            '<button type="button" class="tl-pill" data-group="nations">Nations</button>' +
          '</div>' +
          '<span class="tl-sep"></span>' +
          '<div class="tl-zoom-group" role="group" aria-label="Semantic zoom">' +
            '<button type="button" class="tl-btn" id="tl-zoom-out" title="Zoom out (Ctrl + scroll)">−</button>' +
            '<button type="button" class="tl-btn tl-zoom-lvl" data-zoom="1" title="Level 1: Eras & milestones">1</button>' +
            '<button type="button" class="tl-btn tl-zoom-lvl" data-zoom="2" title="Level 2: All event titles">2</button>' +
            '<button type="button" class="tl-btn tl-zoom-lvl" data-zoom="3" title="Level 3: Titles & short descriptions">3</button>' +
            '<button type="button" class="tl-btn tl-zoom-lvl" data-zoom="4" title="Level 4: Full descriptions & Scripture">4</button>' +
            '<button type="button" class="tl-btn" id="tl-zoom-in" title="Zoom in (Ctrl + scroll)">+</button>' +
            '<button type="button" class="tl-btn" id="tl-fit-all">Fit all</button>' +
          '</div>' +
          '<span class="tl-sep"></span>' +
          '<div class="tl-zoom-group" role="group" aria-label="Step through events">' +
            '<button type="button" class="tl-btn" id="tl-prev-ev">‹ Prev</button>' +
            '<button type="button" class="tl-btn" id="tl-next-ev">Next ›</button>' +
          '</div>' +
          '<button type="button" class="tl-btn is-active" id="tl-voice-btn" title="Spoken definition when hovering highlighted terms">Voice: On</button>' +
        '</div>' +
        '<div class="tl-status-bar">' +
          '<div class="tl-status-left" id="tl-status-left"></div>' +
          '<div class="tl-status-edges">' +
            '<button type="button" class="tl-edge-marker tl-edge-left" id="tl-edge-left"></button>' +
            '<button type="button" class="tl-edge-marker tl-edge-right" id="tl-edge-right"></button>' +
          '</div>' +
          '<div id="tl-status-right"></div>' +
        '</div>' +
        '<div class="tl-workspace">' +
          '<div class="tl-main-pane">' +
            '<div class="tl-viewport" id="tl-viewport">' +
              '<div class="tl-canvas" id="tl-canvas">' +
                '<div class="tl-axis-row" id="tl-axis-row">' +
                  '<div class="tl-axis-corner"><span>Parallel paths</span><span id="tl-lane-count"></span></div>' +
                  '<div class="tl-axis-track" id="tl-axis-track"></div>' +
                '</div>' +
                '<div class="tl-lanes" id="tl-lanes">' +
                  '<div class="tl-grid-layer" id="tl-grid-layer"></div>' +
                  '<div class="tl-align-line" id="tl-align-line"></div>' +
                  '<svg class="tl-connectors-svg" id="tl-connectors-svg"></svg>' +
                  '<div id="tl-lanes-list"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tl-minimap">' +
              '<span class="tl-minimap-label">Overview</span>' +
              '<div class="tl-minimap-track" id="tl-minimap-track">' +
                '<div id="tl-minimap-content"></div>' +
                '<div class="tl-minimap-window" id="tl-minimap-window"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<aside class="tl-detail" aria-label="Event details and Scripture">' +
            '<div class="tl-detail-scroll" id="tl-detail-scroll"></div>' +
            '<div class="tl-detail-refs-region" id="tl-detail-refs-region" style="display:none;"></div>' +
          '</aside>' +
        '</div>' +
        '<div class="tl-modal-backdrop" id="tl-contents-modal" role="dialog" aria-modal="true" aria-label="Contents">' +
          '<div class="tl-modal">' +
            '<div class="tl-modal-head">' +
              '<h2 class="tl-modal-title">Contents</h2>' +
              '<button type="button" class="tl-btn" id="tl-contents-close">Close</button>' +
            '</div>' +
            '<div class="tl-modal-body" id="tl-contents-body"></div>' +
          '</div>' +
        '</div>';

      dom.perspSel = container.querySelector("#tl-perspective-sel");
      dom.groupPills = container.querySelector("#tl-group-pills");
      dom.statusLeft = container.querySelector("#tl-status-left");
      if (new URLSearchParams(location.search).get("embed") === "1") { var appEl = container.classList.contains("tl-app") ? container : (container.querySelector(".tl-app") || document.querySelector(".tl-app")); if (appEl) appEl.classList.add("is-embed"); }
      dom.statusRight = container.querySelector("#tl-status-right");
      dom.viewport = container.querySelector("#tl-viewport");
      dom.canvas = container.querySelector("#tl-canvas");
      dom.axisTrack = container.querySelector("#tl-axis-track");
      dom.laneCount = container.querySelector("#tl-lane-count");
      dom.gridLayer = container.querySelector("#tl-grid-layer");
      dom.alignLine = container.querySelector("#tl-align-line");
      dom.connectorsSvg = container.querySelector("#tl-connectors-svg");
      dom.lanesList = container.querySelector("#tl-lanes-list");
      dom.edgeLeft = container.querySelector("#tl-edge-left");
      dom.edgeRight = container.querySelector("#tl-edge-right");
      dom.minimapTrack = container.querySelector("#tl-minimap-track");
      dom.minimapContent = container.querySelector("#tl-minimap-content");
      dom.minimapWin = container.querySelector("#tl-minimap-window");
      dom.detailScroll = container.querySelector("#tl-detail-scroll");
      dom.detailRefs = container.querySelector("#tl-detail-refs-region");
      dom.contentsModal = container.querySelector("#tl-contents-modal");
      dom.contentsBody = container.querySelector("#tl-contents-body");
      dom.voiceBtn = container.querySelector("#tl-voice-btn");

      bindShellEvents();
    }

    function getCurrentCentrePos() {
      if (!state.layout || !dom.viewport) return 500;
      var L = state.layout;
      var viewMidX = dom.viewport.scrollLeft + Math.max(0, dom.viewport.clientWidth - LANE_LABEL_W) / 2;
      return L.minPos + (viewMidX / Math.max(1, L.trackPx)) * (L.maxPos - L.minPos);
    }

    function scrollToPos(targetPos, smooth) {
      if (!state.layout || !dom.viewport) return;
      var L = state.layout;
      var ratio = (targetPos - L.minPos) / Math.max(0.001, L.maxPos - L.minPos);
      var x = ratio * L.trackPx;
      var viewW = Math.max(100, dom.viewport.clientWidth - LANE_LABEL_W);
      var dest = Math.max(0, x - viewW / 2);
      if (smooth && dom.viewport.scrollTo) {
        dom.viewport.scrollTo({ left: dest, behavior: "smooth" });
      } else {
        dom.viewport.scrollLeft = dest;
      }
      updateMinimapAndEdges();
    }

    function setZoom(newLevel, anchorPos) {
      var clamped = Math.max(1, Math.min(4, newLevel));
      if (clamped === state.zoomLevel) return;
      var centre = (anchorPos != null) ? anchorPos : getCurrentCentrePos();
      state.zoomLevel = clamped;
      renderAll();
      scrollToPos(centre, false);
    }

    function bindShellEvents() {
      // Perspective selector (preserves current place in time!)
      dom.perspSel.addEventListener("change", function () {
        var centre = getCurrentCentrePos();
        state.perspectiveId = dom.perspSel.value;
        state.focusedEra = null;
        state.focusedTrack = null;
        renderAll();
        scrollToPos(centre, false);
      });

      // Track group pills
      dom.groupPills.addEventListener("click", function (ev) {
        var btn = ev.target.closest("[data-group]");
        if (!btn) return;
        state.trackGroup = btn.getAttribute("data-group");
        state.focusedTrack = null;
        renderAll();
      });

      // Zoom controls
      container.querySelector("#tl-zoom-out").addEventListener("click", function () { setZoom(state.zoomLevel - 1); });
      container.querySelector("#tl-zoom-in").addEventListener("click", function () { setZoom(state.zoomLevel + 1); });
      container.querySelectorAll("[data-zoom]").forEach(function (b) {
        b.addEventListener("click", function () { setZoom(parseInt(b.getAttribute("data-zoom"), 10)); });
      });

      // Fit all
      container.querySelector("#tl-fit-all").addEventListener("click", function () {
        state.focusedEra = null;
        state.focusedTrack = null;
        state.zoomLevel = 1;
        renderAll();
        dom.viewport.scrollLeft = 0;
        dom.viewport.scrollTop = 0;
        updateMinimapAndEdges();
      });

      // Prev / Next event
      container.querySelector("#tl-prev-ev").addEventListener("click", function () { stepEvent(-1); });
      container.querySelector("#tl-next-ev").addEventListener("click", function () { stepEvent(1); });

      // Voice toggle
      dom.voiceBtn.addEventListener("click", function () {
        state.voiceOn = !state.voiceOn;
        if (!state.voiceOn) stopSpeech();
        dom.voiceBtn.textContent = state.voiceOn ? "Voice: On" : "Voice: Off";
        dom.voiceBtn.classList.toggle("is-active", state.voiceOn);
      });

      // Contents pop-up (no Contents tabs!)
      container.querySelector("#tl-contents-btn").addEventListener("click", function () {
        renderContentsModal();
        dom.contentsModal.classList.add("is-open");
      });
      container.querySelector("#tl-contents-close").addEventListener("click", function () {
        dom.contentsModal.classList.remove("is-open");
      });
      dom.contentsModal.addEventListener("click", function (ev) {
        if (ev.target === dom.contentsModal) dom.contentsModal.classList.remove("is-open");
      });

      // Drag to pan along time
      var dragging = false;
      var dragStartX = 0;
      var dragStartY = 0;
      var dragScrollL = 0;
      var dragScrollT = 0;
      dom.viewport.addEventListener("mousedown", function (ev) {
        if (ev.button !== 0) return;
        if (ev.target.closest("button, select, a, .tl-card-ref, .tl-lane-mini-btn")) return;
        dragging = true;
        dragStartX = ev.clientX;
        dragStartY = ev.clientY;
        dragScrollL = dom.viewport.scrollLeft;
        dragScrollT = dom.viewport.scrollTop;
        dom.viewport.classList.add("is-dragging");
      });
      window.addEventListener("mousemove", function (ev) {
        if (!dragging) return;
        dom.viewport.scrollLeft = dragScrollL - (ev.clientX - dragStartX);
        dom.viewport.scrollTop = dragScrollT - (ev.clientY - dragStartY);
      });
      window.addEventListener("mouseup", function () {
        if (!dragging) return;
        dragging = false;
        dom.viewport.classList.remove("is-dragging");
      });

      // Ctrl + wheel / pinch zooms toward pointer; plain wheel pans (never traps parent scroll!)
      var wheelAccum = 0;
      dom.viewport.addEventListener("wheel", function (ev) {
        if (state.perspectiveId === "presence") return;
        if (ev.ctrlKey || ev.metaKey) {
          ev.preventDefault();
          wheelAccum += ev.deltaY;
          if (Math.abs(wheelAccum) >= 35) {
            var rect = dom.viewport.getBoundingClientRect();
            var relX = (ev.clientX - rect.left - LANE_LABEL_W) + dom.viewport.scrollLeft;
            var L = state.layout;
            var anchor = L ? (L.minPos + (Math.max(0, relX) / Math.max(1, L.trackPx)) * (L.maxPos - L.minPos)) : 500;
            setZoom(state.zoomLevel + (wheelAccum < 0 ? 1 : -1), anchor);
            wheelAccum = 0;
          }
        }
      }, { passive: false });

      dom.viewport.addEventListener("scroll", updateMinimapAndEdges);
      window.addEventListener("resize", updateMinimapAndEdges);

      // Edge markers jump to nearest off-screen event
      dom.edgeLeft.addEventListener("click", function () {
        var viewW = Math.max(120, dom.viewport.clientWidth - LANE_LABEL_W);
        dom.viewport.scrollTo({ left: Math.max(0, dom.viewport.scrollLeft - viewW * 0.75), behavior: "smooth" });
      });
      dom.edgeRight.addEventListener("click", function () {
        var viewW = Math.max(120, dom.viewport.clientWidth - LANE_LABEL_W);
        dom.viewport.scrollTo({ left: dom.viewport.scrollLeft + viewW * 0.75, behavior: "smooth" });
      });

      // Minimap click & drag
      var mmDrag = false;
      function jumpMinimap(clientX) {
        if (!state.layout) return;
        var rect = dom.minimapTrack.getBoundingClientRect();
        var ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        var pos = state.layout.minPos + ratio * (state.layout.maxPos - state.layout.minPos);
        scrollToPos(pos, false);
      }
      dom.minimapTrack.addEventListener("mousedown", function (ev) {
        mmDrag = true;
        jumpMinimap(ev.clientX);
      });
      window.addEventListener("mousemove", function (ev) { if (mmDrag) jumpMinimap(ev.clientX); });
      window.addEventListener("mouseup", function () { mmDrag = false; });

      // Keyboard navigation: Left/Right arrows step Prev/Next; Escape closes Contents pop-up
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          if (dom.contentsModal && dom.contentsModal.classList.contains("is-open")) {
            dom.contentsModal.classList.remove("is-open");
            e.preventDefault();
          }
          if (typeof hideGlossaryTip === "function") hideGlossaryTip();
          return;
        }
        var tag = (e.target && e.target.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
        if (dom.contentsModal && dom.contentsModal.classList.contains("is-open")) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepEvent(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepEvent(1);
        }
      });
    }

    function scrollToEventCard(evKey, smooth) {
      if (!dom.viewport || !dom.lanesList) return false;
      state.suppressHoverUntil = Date.now() + 500;
      var el = dom.lanesList.querySelector('.tl-ev[data-ev-key="' + evKey + '"], .tl-ev-dot[data-ev-key="' + evKey + '"]');
      if (!el) return false;
      var laneEl = el.closest(".tl-lane");
      var axisH = dom.axisTrack ? (dom.axisTrack.offsetHeight || 54) : 54;
      var cardLeft = parseFloat(el.style.left) || 0;
      var cardTop = (laneEl ? laneEl.offsetTop : 0) + (parseFloat(el.style.top) || 0);
      var visibleW = Math.max(200, dom.viewport.clientWidth - LANE_LABEL_W);
      var targetLeft = Math.max(0, cardLeft - visibleW * 0.25);
      var targetTop = Math.max(0, cardTop - axisH - 18);
      if (smooth && dom.viewport.scrollTo) {
        dom.viewport.scrollTo({ left: targetLeft, top: targetTop, behavior: "smooth" });
      } else {
        dom.viewport.scrollLeft = targetLeft;
        dom.viewport.scrollTop = targetTop;
      }
      updateMinimapAndEdges();
      return true;
    }

    function stepEvent(delta) {
      var vis = getVisibleEvents();
      if (!vis.length) return;
      var idx = -1;
      for (var i = 0; i < vis.length; i++) {
        if (vis[i].key === state.selectedKey) { idx = i; break; }
      }
      var nextIdx = idx < 0 ? 0 : (idx + delta + vis.length) % vis.length;
      var ev = vis[nextIdx];
      selectEvent(ev.key, true);
      if (!scrollToEventCard(ev.key, true)) {
        scrollToPos(ev.pos, true);
      }
    }

    function selectEvent(key, resetDeeper) {
      if (state.selectedKey === key) return;
      var ev = findEventByKey(key);
      if (!ev) return;
      state.selectedKey = key;
      state.selectedRef = (ev.scriptureRefs && ev.scriptureRefs[0]) || null;
      state.chapterMode = false;
      state.chapterNum = null;
      state.activeTerm = null;
      if (resetDeeper) state.deeperOpen = false;
      updateSelectionHighlights();
      renderDetail();
      renderConnectors();
    }

    function updateSelectionHighlights() {
      var ev = findEventByKey(state.selectedKey);
      var peerSet = {};
      if (ev && ev.concurrentGroups && ev.concurrentGroups.length && state.data) {
        for (var i = 0; i < ev.concurrentGroups.length; i++) {
          var g = state.data.concurrentGroups[ev.concurrentGroups[i]];
          if (g && g.eventKeys) {
            for (var j = 0; j < g.eventKeys.length; j++) peerSet[g.eventKeys[j]] = true;
          }
        }
      }
      container.querySelectorAll("[data-ev-key]").forEach(function (el) {
        var k = el.getAttribute("data-ev-key");
        el.classList.toggle("is-selected", k === state.selectedKey);
        el.classList.toggle("is-concurrent-peer", k !== state.selectedKey && !!peerSet[k]);
      });
      // Update cross-lane vertical alignment hairline
      if (ev && state.layout) {
        var x = LANE_LABEL_W + ((ev.pos - state.layout.minPos) / Math.max(0.001, state.layout.maxPos - state.layout.minPos)) * state.layout.trackPx;
        dom.alignLine.style.left = Math.round(x) + "px";
        dom.alignLine.style.display = "block";
      } else {
        dom.alignLine.style.display = "none";
      }
    }

    /* Greedy collision-free sub-row packing inside a single swimlane */
    function packLane(events, track, L, zoomLevel) {
      var cfg = ZOOM_CONFIG[zoomLevel];
      var placed = [];
      var rowsRight = []; // tracks the furthest right x pixel in each sub-row
      var sorted = events.slice().sort(function (a, b) { return a.pos - b.pos || a.sequence - b.sequence; });

      for (var i = 0; i < sorted.length; i++) {
        var ev = sorted[i];
        var xCenter = ((ev.pos - L.minPos) / Math.max(0.001, L.maxPos - L.minPos)) * L.trackPx;
        var durPx = ev.isDuration ? Math.max(24, (ev.duration / Math.max(0.001, L.maxPos - L.minPos)) * L.trackPx) : 0;

        // Level 1: show major milestones as full 16px cards, minor events as clean dots on the path line
        if (zoomLevel === 1 && !ev.isMajor) {
          placed.push({ ev: ev, mode: "dot", x: xCenter, y: 20, w: 14, h: 14, durPx: durPx });
          continue;
        }

        // Compute width so NO word breaks mid-word (at least longestWordWidth16 + padding)
        var minWordW = longestWordWidth16(ev.title) + 46;
        var titleW = measureText16(ev.title) + 46;
        var w;
        if (zoomLevel === 1 || zoomLevel === 2) {
          w = Math.max(minWordW, Math.min(cfg.cardMaxW, Math.max(cfg.cardMinW, titleW)));
        } else if (zoomLevel === 3) {
          w = Math.max(minWordW, Math.min(cfg.cardMaxW, Math.max(cfg.cardMinW, Math.min(titleW, 290))));
        } else {
          w = Math.max(minWordW, Math.min(cfg.cardMaxW, Math.max(cfg.cardMinW, 340)));
        }

        // Estimate wrapped height cleanly at 16px normal weight so stacked cards never collide vertically
        var innerW = Math.max(90, w - 38);
        var titleLines = Math.max(1, Math.ceil(measureText16(ev.title) / innerW));
        var h = titleLines * 22 + 12;
        if (zoomLevel === 3) {
          var shortLines = Math.max(1, Math.min(3, Math.ceil((ev.curiosity.length * 7.6) / innerW)));
          h += shortLines * 20 + 6;
        } else if (zoomLevel === 4) {
          var descLines = Math.max(2, Math.min(6, Math.ceil((ev.description.length * 7.4) / innerW)));
          var refRowH = (ev.scriptureRefs && ev.scriptureRefs.length) ? 32 : 0;
          h += descLines * 20 + refRowH + 8;
        }

        var xLeft = Math.max(6, Math.min(L.trackPx - w - 8, xCenter - 10));
        // Find first sub-row where xLeft does not overlap previous card + CARD_GAP_X
        var rowIdx = -1;
        for (var r = 0; r < rowsRight.length; r++) {
          if (xLeft >= rowsRight[r] + CARD_GAP_X) {
            rowIdx = r;
            break;
          }
        }
        if (rowIdx < 0) {
          rowIdx = rowsRight.length;
          rowsRight.push(0);
        }
        rowsRight[rowIdx] = xLeft + w;
        placed.push({ ev: ev, mode: "card", rowIdx: rowIdx, x: xLeft, xCenter: xCenter, w: w, h: h, durPx: durPx });
      }

      // Compute exact y offset per sub-row based on tallest card in that sub-row
      var rowHeights = [];
      for (var p = 0; p < placed.length; p++) {
        var item = placed[p];
        if (item.mode !== "card") continue;
        rowHeights[item.rowIdx] = Math.max(rowHeights[item.rowIdx] || 0, item.h);
      }
      var rowTops = [];
      var curY = (zoomLevel === 1) ? 32 : LANE_PAD_TOP;
      for (var r2 = 0; r2 < rowHeights.length; r2++) {
        rowTops[r2] = curY;
        curY += rowHeights[r2] + ROW_GAP;
      }
      for (var p2 = 0; p2 < placed.length; p2++) {
        if (placed[p2].mode === "card") placed[p2].y = rowTops[placed[p2].rowIdx];
      }
      var laneHeight = Math.max(zoomLevel === 1 ? 58 : 66, curY + LANE_PAD_BOT);
      return { placed: placed, height: laneHeight };
    }


    /* === TL-005 Presence of God Controller === */
    function renderPresencePerspective() {
      if (dom.viewport) { dom.viewport.scrollLeft = 0; dom.viewport.style.overflowX = "hidden"; }
      if (dom.statusRight) dom.statusRight.textContent = "";
      if (dom.edgeLeft) dom.edgeLeft.style.display = "none";
      if (dom.edgeRight) dom.edgeRight.style.display = "none";
      if (!state.presenceData) {
        var po = dom.viewport.querySelector("#tl-presence-overlay"); if (!po) { po = document.createElement("div"); po.id = "tl-presence-overlay"; po.style.cssText = "position:absolute;inset:0;z-index:20;background:var(--tl-bg,#faf8f4);"; dom.viewport.appendChild(po); } po.style.display = "block"; po.innerHTML = '<div class="tl-detail-framing" style="padding:18px;">Loading Presence of God timeline…</div>';
        fetch("data/timelines/presence-of-god.json")
          .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
          .then(function (pdata) {
            state.presenceData = pdata;
            renderPresencePerspective();
          })
          .catch(function (err) {
            var poErr = dom.viewport.querySelector("#tl-presence-overlay"); if (poErr) poErr.innerHTML = '<div class="tl-detail-framing" style="padding:18px;">Unable to load Presence of God timeline (' + esc(err.message) + ').</div>';
          });
        return;
      }
      var pdata = state.presenceData;
      var allM = pdata.milestones || [];
      var modesMeta = pdata.modes || {};

      // Slice by from..to slugs if provided
      var startIdx = 0, endIdx = allM.length - 1;
      if (state.presenceFrom) {
        for (var fi = 0; fi < allM.length; fi++) {
          if (allM[fi].slug === state.presenceFrom) { startIdx = fi; break; }
        }
      }
      if (state.presenceTo) {
        for (var ti = allM.length - 1; ti >= 0; ti--) {
          if (allM[ti].slug === state.presenceTo) { endIdx = ti; break; }
        }
      }
      if (endIdx < startIdx) endIdx = startIdx;
      var sliced = allM.slice(startIdx, endIdx + 1);

      // Filter by active modes
      var activeSet = {};
      state.presenceModes.forEach(function (m) { activeSet[m] = true; });
      var visible = sliced.filter(function (m) {
        return (m.modes || []).some(function (md) { return !!activeSet[md]; });
      });
      if (!visible.length) visible = sliced;

      // Sync perspective select dropdown
      if (dom.perspSel && dom.perspSel.value !== "presence") {
        dom.perspSel.value = "presence";
      }

      // Build Presence mode filter pills (non-blue palette)
      var modeOrder = ["A", "B", "C", "D", "E", "F"];
      var pillsHtml = modeOrder.map(function (mk) {
        var mm = modesMeta[mk] || { short: mk, color: "#8c8273", bg: "rgba(140,130,115,0.12)" };
        var isOn = !!activeSet[mk];
        var isPrim = state.presencePrimary === mk;
        return '<button type="button" class="tl-mode-pill ' + (isOn ? "is-on" : "is-off") + '" data-pmode="' + mk + '" style="--mode-color:' + mm.color + ';--mode-bg:' + mm.bg + ';">' +
          '<span class="tl-mode-dot"></span><span>' + esc(mk + " · " + mm.short) + (isPrim ? " (Primary)" : "") + '</span></button>';
      }).join("");

      // Determine visible cross-era curved arcs
      var visSlugs = {};
      visible.forEach(function (m, i) { visSlugs[m.slug] = i; });
      var arcsHtml = "";
      var activeArcs = (pdata.arcs || []).filter(function (a) {
        return (a.fromSlug in visSlugs && a.toSlug in visSlugs) ||
          (a.id === "prophetic-telescoping-arc" && visible.some(function(m){return m.eraNum === 12;}) && visible.some(function(m){return m.eraNum === 14;}));
      });
      if (activeArcs.length) {
        var arcH = Math.max(40, activeArcs.length * 28 + 10);
        var svgPaths = activeArcs.map(function (a, ai) {
          var laneY = 22 + ai * 28;
          var ctrlY = laneY - 11;
          var x1 = 24 + ai * 18;
          var x2 = 876 - ai * 18;
          var rawLabelX = activeArcs.length === 1 ? 450 : (ai === 0 ? 190 : (ai === 1 ? 450 : 700));
          var pw = Math.min(868, Math.max(84, Math.round(String(a.label || "").length * 6.4 + 26)));
          var labelX = Math.max(12 + pw / 2, Math.min(888 - pw / 2, rawLabelX));
          var dash = a.style === "dotted" ? ' stroke-dasharray="5,5"' : "";
          return '<path d="M ' + x1 + ' ' + (laneY + 4) + ' Q ' + ((x1 + x2) / 2) + ' ' + ctrlY + ' ' + x2 + ' ' + (laneY + 4) + '" fill="none" stroke="' + a.color + '" stroke-width="1.8"' + dash + ' marker-end="url(#tl-arc-arrow-' + ai + ')" />' +
            '<rect class="tl-p-arc-pill" data-ai="' + ai + '" x="' + Math.round(labelX - pw / 2) + '" y="' + (laneY - 13) + '" width="' + pw + '" height="18" rx="9" fill="#fbfaf6" fill-opacity="0.98" stroke="' + a.color + '" stroke-opacity="0.32" stroke-width="1"/>' +
            '<text class="tl-p-arc-lbl" data-ai="' + ai + '" x="' + Math.round(labelX) + '" y="' + laneY + '" text-anchor="middle" fill="' + a.color + '" font-size="10.5" font-weight="600">' + esc(a.label) + '</text>';
        }).join("");
        var defs = activeArcs.map(function (a, ai) {
          return '<marker id="tl-arc-arrow-' + ai + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="' + a.color + '"/></marker>';
        }).join("");
        arcsHtml = '<svg class="tl-presence-arcs" viewBox="0 0 900 ' + arcH + '" style="height:' + arcH + 'px" aria-label="Cross-era Presence arcs"><defs>' + defs + '</defs>' + svgPaths + '</svg>';
      }

      // Group visible milestones by eraNum
      var eraGroups = [];
      var byEra = {};
      visible.forEach(function (m) {
        if (!byEra[m.eraNum]) {
          byEra[m.eraNum] = { eraNum: m.eraNum, eraLabel: m.eraLabel, items: [] };
          eraGroups.push(byEra[m.eraNum]);
        }
        byEra[m.eraNum].items.push(m);
      });

      var hasEra12 = !!byEra[12];
      var hasEra14 = !!byEra[14];
      var stripHtml = "";

      eraGroups.forEach(function (eg) {
        // Insert Era 13 Hinge Gate immediately before Era 14 when Era 12 and Era 14 are both in view (Module 10 / full spine)
        if (eg.eraNum === 14 && hasEra12 && pdata.hingeGate) {
          var hg = pdata.hingeGate;
          stripHtml += '<div class="tl-p-hinge" role="region" aria-label="Era 13 Hinge Gate">' +
            '<div class="tl-p-hinge-title">' + esc(hg.title) + '</div>' +
            '<div>' + esc(hg.text) + '</div>' +
            '<div class="tl-p-hinge-arc-note">Prophetic telescoping across Rev 20:14: Isa 65:20-25 (Mode B renewed) ⋯→ Isa 65:17-19 / Rev 21:4 (Mode F)</div>' +
            '</div>';
        }
        stripHtml += '<div class="tl-p-era-col" data-era-num="' + eg.eraNum + '">';
        stripHtml += '<div class="tl-p-era-head">' + esc(eg.eraLabel) + '</div>';
        eg.items.forEach(function (m) {
          var mm = modesMeta[m.modeKey] || modesMeta[m.modes[0]] || { short: m.modes[0], color: "#8c8273", bg: "rgba(140,130,115,0.12)" };
          var isMuted = state.presencePrimary && m.modes.indexOf(state.presencePrimary) === -1;
          var isSel = state.presenceSelectedSlug === m.slug;
          var glyph = m.isAngel ? "◈ " : "";
          var badgeLabel = m.isAngel ? "B·Angel" : (m.isBRenewed ? "B renewed" : m.modes.join(" · "));
          stripHtml += '<button type="button" class="tl-p-card' + (isSel ? " is-selected" : "") + (isMuted ? " is-muted-under" : "") + '" data-pslug="' + esc(m.slug) + '" style="--mode-color:' + mm.color + ';--mode-bg:' + mm.bg + ';">' +
            '<div class="tl-p-card-meta"><span class="tl-p-badge">' + glyph + esc(badgeLabel) + '</span></div>' +
            '<div>' + esc(m.title) + '</div>' +
            '</button>';
        });
        // Era 12 concurrent Mode E sub-lanes (glorified saints + mortal believers)
        if (eg.eraNum === 12 && pdata.hingeGate && pdata.hingeGate.millenniumSubLanes) {
          stripHtml += '<div class="tl-p-sublanes">' +
            pdata.hingeGate.millenniumSubLanes.map(function (ln) { return '<div>' + esc(ln) + '</div>'; }).join("") +
            '</div>';
        }
        stripHtml += '</div>';
      });

      var poHost = dom.viewport.querySelector("#tl-presence-overlay");
      if (!poHost) { poHost = document.createElement("div"); poHost.id = "tl-presence-overlay"; poHost.style.cssText = "position:absolute;inset:0;z-index:20;background:var(--tl-bg,#faf8f4);"; dom.viewport.appendChild(poHost); }
      poHost.style.display = "block";
      poHost.innerHTML =
        '<div class="tl-presence-wrap">' +
          '<div class="tl-presence-bar">' + pillsHtml + '</div>' +
          arcsHtml +
          '<div class="tl-presence-strip" id="tl-presence-strip">' + stripHtml + '</div>' +
        '</div>';
      try {
        var arcSvg = poHost.querySelector('.tl-presence-arcs');
        if (arcSvg) {
          arcSvg.querySelectorAll('text.tl-p-arc-lbl').forEach(function (tEl) {
            var bb = tEl.getBBox();
            if (!bb || !bb.width) return;
            var ai = tEl.getAttribute('data-ai');
            var rEl = arcSvg.querySelector('rect.tl-p-arc-pill[data-ai="' + ai + '"]');
            if (!rEl) return;
            var dynW = Math.min(868, Math.ceil(bb.width) + 24);
            var cx = parseFloat(tEl.getAttribute('x')) || 450;
            cx = Math.max(12 + dynW / 2, Math.min(888 - dynW / 2, cx));
            rEl.setAttribute('width', String(dynW));
            rEl.setAttribute('x', String(Math.round(cx - dynW / 2)));
            tEl.setAttribute('x', String(Math.round(cx)));
          });
        }
      } catch (_e) {}

      // Wire mode filter pills
      dom.viewport.querySelectorAll("[data-pmode]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mk = btn.getAttribute("data-pmode");
          var idx = state.presenceModes.indexOf(mk);
          if (idx >= 0) {
            if (state.presenceModes.length > 1) state.presenceModes.splice(idx, 1);
          } else {
            state.presenceModes.push(mk);
          }
          renderPresencePerspective();
        });
      });

      function selectPresenceMilestone(m) {
        state.presenceSelectedSlug = m.slug;
        dom.viewport.querySelectorAll(".tl-p-card").forEach(function (c) {
          c.classList.toggle("is-selected", c.getAttribute("data-pslug") === m.slug);
        });
        var mm = modesMeta[m.modeKey] || modesMeta[m.modes[0]] || { label: m.modes[0], color: "#8c8273", bg: "rgba(140,130,115,0.12)" };
        var contrastHtml = "";
        if (m.contrast) {
          contrastHtml = '<div class="tl-p-contrast">' +
            '<div class="tl-p-contrast-head">' + esc(m.contrast.title) + '</div>' +
            '<div class="tl-p-contrast-col"><h4>' + esc(m.contrast.leftTitle) + '</h4><p>' + esc(m.contrast.leftBody) + '</p></div>' +
            '<div class="tl-p-contrast-col"><h4>' + esc(m.contrast.rightTitle) + '</h4><p>' + esc(m.contrast.rightBody) + '</p></div>' +
            '</div>';
        }
        dom.detailScroll.innerHTML =
          '<div class="tl-detail-framing">' + esc(m.eraLabel) + ' · ' + esc(mm.label) + '</div>' +
          '<h2 class="tl-detail-title">' + esc(m.title) + '</h2>' +
          '<div class="tl-p-takeaway" style="--mode-color:' + mm.color + ';">' + esc(m.takeaway) + '</div>' +
                  '<div class="tl-detail-summary">' + esc(m.summary) + '</div>' +
          contrastHtml;
        dom.detailScroll.scrollTop = 0;

        // Render pinned clickable blue NKJV Bible references in #tl-detail-refs-region (TL-004 split-scroll)
        var refs = m.refs || [];
        dom.detailRefs.style.display = "flex";
        if (refs.length) {
          var refBtns = refs.map(function (r, ri) {
            return '<button type="button" class="tl-ref-chip' + (ri === 0 ? " is-active" : "") + '" data-ref="' + esc(r) + '">' + esc(r) + '</button>';
          }).join("");
          dom.detailRefs.innerHTML =
            '<div class="tl-refs-pinned"><div class="tl-refs-label">Scripture</div><div class="tl-refs-list">' + refBtns + '</div></div>' +
            '<div class="tl-scripture-pane" id="tl-scripture-pane"></div>';
          dom.detailRefs.querySelectorAll(".tl-ref-chip").forEach(function (rb) {
            rb.addEventListener("click", function () {
              dom.detailRefs.querySelectorAll(".tl-ref-chip").forEach(function (x) { x.classList.remove("is-active"); });
              rb.classList.add("is-active");
              if (typeof selectScriptureRef === "function") {
                selectScriptureRef(rb.getAttribute("data-ref"));
              }
            });
          });
          if (typeof selectScriptureRef === "function") {
            selectScriptureRef(refs[0]);
          }
        } else {
          dom.detailRefs.innerHTML = '<div class="tl-detail-framing">No Scripture references attached.</div>';
        }
      }

      // Wire sticky-hover + click selection on Presence milestone cards
      dom.viewport.querySelectorAll(".tl-p-card").forEach(function (card) {
        var slug = card.getAttribute("data-pslug");
        var mObj = visible.find(function (x) { return x.slug === slug; });
        if (!mObj) return;
        card.addEventListener("mouseenter", function () { selectPresenceMilestone(mObj); });
        card.addEventListener("click", function () { selectPresenceMilestone(mObj); });
      });

      if (dom.statusLeft) {
        dom.statusLeft.textContent = "Presence of God · " + visible.length + " milestones · " + eraGroups.length + " eras · Modes " + state.presenceModes.join(", ");
      }
      var initial = visible.find(function (x) { return x.slug === state.presenceSelectedSlug; }) || visible[0];
      if (initial) selectPresenceMilestone(initial);
    }

    function renderAll() {
      if (!state.data) return;
      if (!dom.perspSel.options.length) {
        var tmsGroup = null;
        state.data.perspectives.forEach(function (p) {
          var o = document.createElement("option");
          o.value = p.id;
          o.textContent = p.name;
          if (p.group === "Ten Minute Stories") {
            if (!tmsGroup) {
              tmsGroup = document.createElement("optgroup");
              tmsGroup.label = "Ten Minute Stories";
              dom.perspSel.appendChild(tmsGroup);
            }
            tmsGroup.appendChild(o);
          } else {
            dom.perspSel.appendChild(o);
          }
        });
      }
      dom.perspSel.value = state.perspectiveId;
      if (state.perspectiveId === "presence") { renderPresencePerspective(); return; }
      if (dom.viewport) dom.viewport.style.overflowX = "";
      var poHide = dom.viewport && dom.viewport.querySelector("#tl-presence-overlay"); if (poHide) poHide.style.display = "none";
      var eras = getVisibleEras();
      var tracks = getVisibleTracks();
      var events = getVisibleEvents();

      // Update perspective dropdown options
      if (!dom.perspSel.options.length) {
        state.data.perspectives.forEach(function (p) {
          var o = document.createElement("option");
          o.value = p.id;
          o.textContent = p.name;
          dom.perspSel.appendChild(o);
        });
      }
      dom.perspSel.value = state.perspectiveId;

      // Update active pills & zoom buttons
      dom.groupPills.querySelectorAll("[data-group]").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-group") === state.trackGroup);
      });
      container.querySelectorAll("[data-zoom]").forEach(function (b) {
        b.classList.toggle("is-active", parseInt(b.getAttribute("data-zoom"), 10) === state.zoomLevel);
      });
      container.querySelector("#tl-zoom-out").disabled = state.zoomLevel <= 1;
      container.querySelector("#tl-zoom-in").disabled = state.zoomLevel >= 4;

      // Status bar (keeps active perspective and filters always visible)
      var persp = getPerspective();
      var tags = '<span class="tl-status-tag">' + esc(persp.name) + "</span>";
      tags += '<span class="tl-status-tag">' + esc(ZOOM_CONFIG[state.zoomLevel].name) + "</span>";
      if (state.trackGroup !== "all") {
        tags += '<span class="tl-status-tag">Group: ' + esc(state.trackGroup) + "</span>";
      }
      if (state.focusedEra) {
        var fe = eras[0];
        tags += '<span class="tl-status-tag">Era: ' + esc(fe ? fe.name : state.focusedEra) + "</span>";
      }
      if (state.focusedTrack) {
        var ft = findTrackById(state.focusedTrack);
        tags += '<span class="tl-status-tag">Focused path: ' + esc(ft ? ft.name : state.focusedTrack) + "</span>";
      }
      if (state.focusedEra || state.focusedTrack || state.trackGroup !== "all" || state.perspectiveId !== "master") {
        tags += '<button type="button" class="tl-status-clear" id="tl-reset-filters">Reset view</button>';
      }
      dom.statusLeft.innerHTML = tags;
      dom.statusRight.textContent = events.length + " events · " + tracks.length + " parallel paths · " + eras.length + " eras";
      var resetBtn = dom.statusLeft.querySelector("#tl-reset-filters");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          state.perspectiveId = "master";
          state.trackGroup = "all";
          state.focusedEra = null;
          state.focusedTrack = null;
          state.hiddenTracks = {};
          renderAll();
        });
      }

      // Compute horizontal pixel span
      var minPos = eras.length ? eras[0].start : 0;
      var maxPos = eras.length ? eras[eras.length - 1].end : 1000;
      var posSpan = Math.max(10, maxPos - minPos);
      var cfg = ZOOM_CONFIG[state.zoomLevel];
      var availW = Math.max(700, (dom.viewport.clientWidth || 900) - LANE_LABEL_W);
      var trackPx = Math.max(availW, Math.round(posSpan * cfg.pxPerUnit));
      state.layout = { minPos: minPos, maxPos: maxPos, trackPx: trackPx, eras: eras, tracks: tracks, events: events, laneAnchors: {} };

      dom.canvas.style.width = (LANE_LABEL_W + trackPx) + "px";
      dom.laneCount.textContent = String(tracks.length);

      // Render top pinned time axis + vertical era gridlines
      var axisHtml = "";
      var gridHtml = "";
      for (var ei = 0; ei < eras.length; ei++) {
        var era = eras[ei];
        var left = ((era.start - minPos) / posSpan) * trackPx;
        var width = ((era.end - era.start) / posSpan) * trackPx;
        axisHtml +=
          '<div class="tl-era-band' + (state.focusedEra === era.id ? " is-focused" : "") + '" ' +
            'data-era-id="' + esc(era.id) + '" style="left:' + left.toFixed(1) + "px;width:" + width.toFixed(1) + 'px;" ' +
            'title="Click to zoom to ' + esc(era.name) + '">' +
            '<div class="tl-era-name">' + esc(era.name) + "</div>" +
            '<div class="tl-era-meta">' + era.count + (era.count === 1 ? " event" : " events") + "</div>" +
          "</div>";
        gridHtml += '<div class="tl-grid-line" style="left:' + left.toFixed(1) + 'px;"></div>';
      }
      dom.axisTrack.innerHTML = axisHtml;
      dom.gridLayer.innerHTML = gridHtml;

      dom.axisTrack.querySelectorAll("[data-era-id]").forEach(function (band) {
        band.addEventListener("click", function () {
          var eid = band.getAttribute("data-era-id");
          if (state.focusedEra === eid) {
            state.focusedEra = null;
          } else {
            state.focusedEra = eid;
            if (state.zoomLevel < 2) state.zoomLevel = 2;
          }
          renderAll();
          dom.viewport.scrollLeft = 0;
          updateMinimapAndEdges();
        });
      });

      // Render horizontal swimlanes
      var lanesHtml = "";
      var cumulativeY = 0;
      for (var ti = 0; ti < tracks.length; ti++) {
        var tr = tracks[ti];
        var trEvents = events.filter(function (ev) { return ev.tracks.indexOf(tr.id) >= 0; });
        var isCollapsed = !!state.collapsedTracks[tr.id];
        var isDimmed = !!(state.focusedTrack && state.focusedTrack !== tr.id);
        var packed = isCollapsed ? { placed: [], height: 40 } : packLane(trEvents, tr, state.layout, state.zoomLevel);

        var bodyHtml = '<div class="tl-lane-pathline" style="background:' + esc(tr.color) + ';"></div>';
        for (var pi = 0; pi < packed.placed.length; pi++) {
          var item = packed.placed[pi];
          var ev = item.ev;
          // Record anchor for SVG cross-lane connectors
          if (!state.layout.laneAnchors[ev.key]) state.layout.laneAnchors[ev.key] = [];
          state.layout.laneAnchors[ev.key].push({
            x: item.mode === "dot" ? item.x : (item.x + 12),
            y: cumulativeY + (item.mode === "dot" ? item.y : (item.y + 16)),
            color: tr.color
          });

          if (item.mode === "dot") {
            bodyHtml +=
              '<div class="tl-ev-dot" data-ev-key="' + esc(ev.key) + '" ' +
                'style="left:' + item.x.toFixed(1) + "px;top:" + item.y + "px;background:" + esc(tr.color) + ';" ' +
                'title="' + esc(ev.title) + '"></div>';
            continue;
          }

          if (ev.isDuration && item.durPx > 0) {
            bodyHtml +=
              '<div class="tl-ev-bar" data-row-idx="' + item.rowIdx + '" style="left:' + item.x.toFixed(1) + "px;top:" + (item.y - 4) +
              "px;width:" + Math.min(item.w, item.durPx).toFixed(1) + "px;background:" + esc(tr.color) + ';"></div>';
          }

          var cardInner =
            iconSvg(ev.icon || tr.icon, tr.color, "tl-ev-icon") +
            '<div class="tl-ev-content">' +
              '<div class="tl-ev-title">' + esc(ev.title) + "</div>";
          if (state.zoomLevel === 3) {
            cardInner += '<div class="tl-ev-short">' + esc(ev.curiosity) + "</div>";
          } else if (state.zoomLevel === 4) {
            cardInner += '<div class="tl-ev-full">' + esc(ev.description) + "</div>";
            if (ev.scriptureRefs && ev.scriptureRefs.length) {
              cardInner += '<div class="tl-ev-refs">';
              for (var ri = 0; ri < Math.min(4, ev.scriptureRefs.length); ri++) {
                cardInner += '<button type="button" class="tl-card-ref" data-card-ref="' + esc(ev.scriptureRefs[ri]) + '">' + esc(ev.scriptureRefs[ri]) + "</button>";
              }
              cardInner += "</div>";
            }
          }
          cardInner += "</div>";

          bodyHtml +=
            '<div class="tl-ev" data-ev-key="' + esc(ev.key) + '" data-row-idx="' + item.rowIdx + '" ' +
              'style="left:' + item.x.toFixed(1) + "px;top:" + item.y + "px;width:" + Math.round(item.w) + "px;border-left-color:" + esc(tr.color) + ';">' +
              cardInner +
            "</div>";
        }

        lanesHtml +=
          '<div class="tl-lane' + (isCollapsed ? " is-collapsed" : "") + (isDimmed ? " is-dimmed" : "") + '" ' +
            'data-track-id="' + esc(tr.id) + '" style="height:' + packed.height + 'px;">' +
            '<div class="tl-lane-label">' +
              '<div class="tl-lane-head">' +
                '<span class="tl-lane-swatch" style="background:' + esc(tr.color) + ';"></span>' +
                iconSvg(tr.icon, tr.color, "tl-lane-icon") +
                '<span class="tl-lane-title">' + esc(tr.name) + "</span>" +
              "</div>" +
              '<div class="tl-lane-sub">' +
                '<span>' + trEvents.length + " · " + esc(tr.groupLabel) + "</span>" +
                '<span class="tl-lane-actions">' +
                  '<button type="button" class="tl-lane-mini-btn' + (state.focusedTrack === tr.id ? " is-active" : "") + '" data-focus-track="' + esc(tr.id) + '" title="Focus this path">Focus</button>' +
                  '<button type="button" class="tl-lane-mini-btn" data-collapse-track="' + esc(tr.id) + '" title="Collapse or expand">' + (isCollapsed ? "+" : "−") + "</button>" +
                "</span>" +
              "</div>" +
            "</div>" +
            '<div class="tl-lane-body">' + bodyHtml + "</div>" +
          "</div>";

        cumulativeY += packed.height;
      }

      dom.lanesList.innerHTML = lanesHtml;

      // Pass-2 exact DOM reflow: measure real rendered offsetHeight of every card per sub-row -> mathematically ZERO overlap!
      var reflowCumY = 0;
      state.layout.laneAnchors = {};
      dom.lanesList.querySelectorAll(".tl-lane").forEach(function (laneEl) {
        var tid = laneEl.getAttribute("data-track-id");
        var trObj = findTrackById(tid);
        var trColor = trObj ? trObj.color : "#7a4c1d";
        if (laneEl.classList.contains("is-collapsed")) {
          reflowCumY += 40;
          return;
        }
        var cards = laneEl.querySelectorAll(".tl-ev");
        var rowMaxH = [];
        cards.forEach(function (c) {
          var r = parseInt(c.getAttribute("data-row-idx"), 10) || 0;
          var ch = c.offsetHeight || 36;
          if (!rowMaxH[r] || ch > rowMaxH[r]) rowMaxH[r] = ch;
        });
        var rowTops = [];
        var curY = (state.zoomLevel === 1) ? 34 : LANE_PAD_TOP;
        for (var r = 0; r < rowMaxH.length; r++) {
          rowTops[r] = curY;
          curY += (rowMaxH[r] || 36) + ROW_GAP;
        }
        cards.forEach(function (c) {
          var r = parseInt(c.getAttribute("data-row-idx"), 10) || 0;
          var top = rowTops[r] || LANE_PAD_TOP;
          c.style.top = top + "px";
          var k = c.getAttribute("data-ev-key");
          if (k) {
            if (!state.layout.laneAnchors[k]) state.layout.laneAnchors[k] = [];
            state.layout.laneAnchors[k].push({ x: (parseFloat(c.style.left) || 0) + 12, y: reflowCumY + top + 16, color: trColor });
          }
        });
        laneEl.querySelectorAll(".tl-ev-bar").forEach(function (bar) {
          var r = parseInt(bar.getAttribute("data-row-idx"), 10) || 0;
          bar.style.top = ((rowTops[r] || LANE_PAD_TOP) - 5) + "px";
        });
        laneEl.querySelectorAll(".tl-ev-dot").forEach(function (dot) {
          var k = dot.getAttribute("data-ev-key");
          if (k) {
            if (!state.layout.laneAnchors[k]) state.layout.laneAnchors[k] = [];
            state.layout.laneAnchors[k].push({ x: parseFloat(dot.style.left) || 0, y: reflowCumY + 20, color: trColor });
          }
        });
        var finalH = Math.max(state.zoomLevel === 1 ? 58 : 66, curY + LANE_PAD_BOT);
        laneEl.style.height = finalH + "px";
        reflowCumY += finalH;
      });
      cumulativeY = reflowCumY;

      dom.connectorsSvg.setAttribute("width", String(trackPx));
      dom.connectorsSvg.setAttribute("height", String(cumulativeY));
      dom.connectorsSvg.style.width = trackPx + "px";
      dom.connectorsSvg.style.height = cumulativeY + "px";

      // Bind sticky-hover selection (matching Scripture Bubbles!) + click on timeline items
      dom.lanesList.querySelectorAll("[data-ev-key]").forEach(function (el) {
        var key = el.getAttribute("data-ev-key");
        el.addEventListener("mouseenter", function () { if (Date.now() < (state.suppressHoverUntil || 0)) return; selectEvent(key, false); });
        el.addEventListener("click", function (ev) {
          var refBtn = ev.target.closest("[data-card-ref]");
          if (refBtn) {
            ev.stopPropagation();
            selectEvent(key, false);
            selectScriptureRef(refBtn.getAttribute("data-card-ref"));
            return;
          }
          selectEvent(key, false);
        });
      });

      // Lane Focus & Collapse buttons
      dom.lanesList.querySelectorAll("[data-focus-track]").forEach(function (b) {
        b.addEventListener("click", function () {
          var tid = b.getAttribute("data-focus-track");
          state.focusedTrack = (state.focusedTrack === tid) ? null : tid;
          renderAll();
        });
      });
      dom.lanesList.querySelectorAll("[data-collapse-track]").forEach(function (b) {
        b.addEventListener("click", function () {
          var tid = b.getAttribute("data-collapse-track");
          state.collapsedTracks[tid] = !state.collapsedTracks[tid];
          renderAll();
        });
      });

      // Ensure a valid event is selected
      if (!state.selectedKey || !events.some(function (e) { return e.key === state.selectedKey; })) {
        if (events.length) {
          state.selectedKey = events[0].key;
          state.selectedRef = (events[0].scriptureRefs && events[0].scriptureRefs[0]) || null;
          state.chapterMode = false;
          state.chapterNum = null;
        }
      }

      renderMinimap();
      updateSelectionHighlights();
      renderConnectors();
      renderDetail();
      updateMinimapAndEdges();
    }

    /* Smooth SVG curves linking shared-event anchors across lanes */
    function renderConnectors() {
      if (!state.layout || !dom.connectorsSvg) return;
      var anchors = state.layout.laneAnchors[state.selectedKey] || [];
      if (anchors.length < 2) {
        dom.connectorsSvg.innerHTML = "";
        return;
      }
      var paths = "";
      for (var i = 0; i < anchors.length - 1; i++) {
        var a = anchors[i];
        var b = anchors[i + 1];
        var midY = (a.y + b.y) / 2;
        paths += '<path d="M ' + a.x.toFixed(1) + " " + a.y.toFixed(1) +
          " C " + a.x.toFixed(1) + " " + midY.toFixed(1) + ", " +
          b.x.toFixed(1) + " " + midY.toFixed(1) + ", " +
          b.x.toFixed(1) + " " + b.y.toFixed(1) +
          '" fill="none" stroke="' + esc(a.color) + '" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.65"/>';
      }
      dom.connectorsSvg.innerHTML = paths;
    }

    function renderMinimap() {
      if (!state.layout) return;
      var L = state.layout;
      var span = Math.max(0.001, L.maxPos - L.minPos);
      var html = "";
      for (var i = 0; i < L.eras.length; i++) {
        var e = L.eras[i];
        var l = ((e.start - L.minPos) / span) * 100;
        var w = ((e.end - e.start) / span) * 100;
        html += '<div class="tl-minimap-era" style="left:' + l.toFixed(2) + "%;width:" + w.toFixed(2) + '%;"></div>';
      }
      for (var j = 0; j < L.events.length; j++) {
        var ev = L.events[j];
        var tr = findTrackById(ev.tracks[0]);
        var lp = ((ev.pos - L.minPos) / span) * 100;
        html += '<div class="tl-minimap-tick" style="left:' + lp.toFixed(2) + "%;background:" + esc(tr ? tr.color : "#7a4c1d") + ';"></div>';
      }
      dom.minimapContent.innerHTML = html;
    }

    function updateMinimapAndEdges() {
      if (state.perspectiveId === "presence") {
        if (dom.edgeLeft) dom.edgeLeft.style.display = "none";
        if (dom.edgeRight) dom.edgeRight.style.display = "none";
        return;
      }
      if (!state.layout || !dom.viewport) return;
      var L = state.layout;
      var viewW = Math.max(100, dom.viewport.clientWidth - LANE_LABEL_W);
      var sl = dom.viewport.scrollLeft;
      var leftPct = Math.max(0, Math.min(100, (sl / Math.max(1, L.trackPx)) * 100));
      var widthPct = Math.max(4, Math.min(100 - leftPct, (viewW / Math.max(1, L.trackPx)) * 100));
      dom.minimapWin.style.left = leftPct.toFixed(2) + "%";
      dom.minimapWin.style.width = widthPct.toFixed(2) + "%";

      // Off-screen edge markers with grouped event counts
      var span = Math.max(0.001, L.maxPos - L.minPos);
      var visMinPos = L.minPos + (sl / Math.max(1, L.trackPx)) * span;
      var visMaxPos = L.minPos + ((sl + viewW) / Math.max(1, L.trackPx)) * span;
      var beforeCount = 0;
      var afterCount = 0;
      for (var i = 0; i < L.events.length; i++) {
        var p = L.events[i].pos;
        if (p < visMinPos - 1) beforeCount++;
        else if (p > visMaxPos + 1) afterCount++;
      }
      dom.edgeLeft.textContent = "← " + beforeCount + " earlier";
      dom.edgeLeft.classList.toggle("is-visible", beforeCount > 0);
      dom.edgeRight.textContent = afterCount + " later →";
      dom.edgeRight.classList.toggle("is-visible", afterCount > 0);
    }

    function selectScriptureRef(refText) {
      if (!refText) return;
      state.selectedRef = refText;
      state.chapterMode = false;
      state.chapterNum = null;
      renderScripturePane();
    }

    function renderDetail() {
      var ev = findEventByKey(state.selectedKey);
      if (!ev) {
        dom.detailScroll.innerHTML = '<div class="tl-detail-framing">Hover or click any event on the timeline to read its story and NKJV Scripture.</div>';
        if (dom.detailRefs) { dom.detailRefs.innerHTML = ""; dom.detailRefs.style.display = "none"; }
        return;
      }

      var primaryTr = findTrackById(ev.tracks[0]);
      var trackBadges = "";
      for (var i = 0; i < ev.tracks.length; i++) {
        var tr = findTrackById(ev.tracks[i]);
        if (!tr) continue;
        trackBadges +=
          '<span class="tl-track-badge">' +
            '<span class="tl-lane-swatch" style="background:' + esc(tr.color) + ';margin-top:0;"></span>' +
            esc(tr.name) +
          "</span>";
      }

      // Concurrent cross-lane peers
      var peerEvents = [];
      if (ev.concurrentGroups && ev.concurrentGroups.length && state.data) {
        var seenPeer = {};
        seenPeer[ev.key] = true;
        for (var gi = 0; gi < ev.concurrentGroups.length; gi++) {
          var g = state.data.concurrentGroups[ev.concurrentGroups[gi]];
          if (!g || !g.eventKeys) continue;
          for (var ki = 0; ki < g.eventKeys.length; ki++) {
            var pk = g.eventKeys[ki];
            if (seenPeer[pk]) continue;
            seenPeer[pk] = true;
            var pev = findEventByKey(pk);
            if (pev) peerEvents.push(pev);
          }
        }
      }

      var html =
        '<div class="tl-detail-framing">' + esc(ev.framing) + "</div>" +
        '<div class="tl-detail-title-row">' +
          iconSvg(ev.icon || (primaryTr && primaryTr.icon), primaryTr ? primaryTr.color : "#7a4c1d", "tl-ev-icon") +
          '<h2 class="tl-detail-title">' + esc(ev.title) + "</h2>" +
        "</div>" +
        '<div class="tl-detail-tracks">' + trackBadges + "</div>" +
        '<div class="tl-detail-curiosity">' + highlightTerms(ev.curiosity) + "</div>" +
        '<button type="button" class="tl-pace-btn" id="tl-pace-toggle">' + (state.deeperOpen ? "Show summary only" : "Read deeper") + "</button>";

      if (state.deeperOpen || ev.description !== ev.curiosity) {
        html += '<div class="tl-detail-deeper" id="tl-deeper-box"' + (state.deeperOpen ? "" : ' style="display:none;"') + '>' +
          highlightTerms(ev.description) +
        "</div>";
      }

      html += '<div class="tl-term-box" id="tl-term-box" style="display:none;"></div>';

      if (ev.analogy) {
        html +=
          '<div class="tl-analogy">' +
            '<div class="tl-analogy-head">Scripture analogy · ' + esc(ev.analogy.name) + "</div>" +
            '<div class="tl-analogy-body">' + esc(ev.analogy.meaning) + "</div>" +
          "</div>";
      }

      if (peerEvents.length) {
        html += '<div><div class="tl-section-label">Happening at the same time</div><div class="tl-concurrent-list">';
        for (var pi = 0; pi < Math.min(8, peerEvents.length); pi++) {
          html += '<button type="button" class="tl-concurrent-btn" data-jump-key="' + esc(peerEvents[pi].key) + '">' + esc(peerEvents[pi].title) + "</button>";
        }
        html += "</div></div>";
      }

      var actP = getActivePerspective();
      var angleHtml = "";
      if (actP && actP.angleNotes && actP.angleNotes[ev.key]) {
        angleHtml = '<div class="tl-story-angle"><div class="tl-story-angle-label">' + esc(actP.name) + ' — Story Angle</div><div>' + esc(actP.angleNotes[ev.key]) + '</div></div>';
        if (html.indexOf('<p class="tl-detail-summary">') !== -1) {
          html = html.replace('<p class="tl-detail-summary">',  '<p class="tl-detail-summary">');
        } else if (html.indexOf('<div class="tl-detail-summary">') !== -1) {
          html = html.replace('<div class="tl-detail-summary">', angleHtml + '<div class="tl-detail-summary">');
        } else {
          html = html + angleHtml;
        }
      }
      dom.detailScroll.innerHTML = html;
      dom.detailScroll.scrollTop = 0;

      if (dom.detailRefs) {
        if (ev.scriptureRefs && ev.scriptureRefs.length) {
          var refsHtml = '<div class="tl-refs-pinned"><div class="tl-section-label">Bible references</div><div class="tl-refs-wrap" id="tl-refs-wrap">';
          for (var ri = 0; ri < ev.scriptureRefs.length; ri++) {
            var r = ev.scriptureRefs[ri];
            refsHtml += '<button type="button" class="tl-ref-chip' + (r === state.selectedRef ? " is-active" : "") + '" data-ref="' + esc(r) + '">' + esc(r) + "</button>";
          }
          refsHtml += '</div></div><div class="tl-scripture-pane" id="tl-scripture-pane"></div>';
          dom.detailRefs.innerHTML = refsHtml;
          dom.detailRefs.style.display = "flex";
        } else {
          dom.detailRefs.innerHTML = "";
          dom.detailRefs.style.display = "none";
        }
      }

      // Progressive pace toggle (Principle #7)
      var paceBtn = dom.detailScroll.querySelector("#tl-pace-toggle");
      var deeperBox = dom.detailScroll.querySelector("#tl-deeper-box");
      if (paceBtn && deeperBox) {
        paceBtn.addEventListener("click", function () {
          state.deeperOpen = !state.deeperOpen;
          deeperBox.style.display = state.deeperOpen ? "block" : "none";
          paceBtn.textContent = state.deeperOpen ? "Show summary only" : "Read deeper";
        });
      }

      // Highlighted terms: hover shows plain "what it is" definition + speaks if Voice is on (Principles #1 & #6)
      var termBox = dom.detailScroll.querySelector("#tl-term-box");
      dom.detailScroll.querySelectorAll(".tl-term").forEach(function (el) {
        el.addEventListener("mouseenter", function () {
          var term = el.getAttribute("data-term");
          var def = el.getAttribute("data-def");
          if (termBox) {
            termBox.innerHTML = '<span class="tl-term-box-label">' + esc(term) + ':</span>' + esc(def);
            termBox.style.display = "block";
          }
          el.classList.add("is-speaking");
          speakTerm(term, def);
        });
        el.addEventListener("mouseleave", function () {
          el.classList.remove("is-speaking");
          stopSpeech();
        });
      });

      // Concurrent peer jumps
      dom.detailScroll.querySelectorAll("[data-jump-key]").forEach(function (b) {
        b.addEventListener("click", function () {
          var k = b.getAttribute("data-jump-key");
          var target = findEventByKey(k);
          if (target) {
            selectEvent(k, false);
            scrollToPos(target.pos, true);
          }
        });
      });

      // Bible reference sticky-hover (matching Scripture Bubbles!)
      var refRoot = dom.detailRefs || dom.detailScroll;
      refRoot.querySelectorAll("[data-ref]").forEach(function (b) {
        var r = b.getAttribute("data-ref");
        b.addEventListener("mouseenter", function () { selectScriptureRef(r); });
        b.addEventListener("click", function () { selectScriptureRef(r); });
      });

      renderScripturePane();
    }

    function renderScripturePane() {
      var refRoot = dom.detailRefs || dom.detailScroll;
      var pane = refRoot.querySelector("#tl-scripture-pane");
      if (!pane || !state.selectedRef) return;

      refRoot.querySelectorAll("[data-ref]").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-ref") === state.selectedRef);
      });

      var parsed = parseBibleRef(state.selectedRef);
      var maxCh = (parsed && BIBLE_BOOK_CHAPTERS[parsed.book]) || 1;
      var viewCh = state.chapterMode ? Math.max(1, Math.min(maxCh, state.chapterNum || (parsed ? parsed.ch1 : 1))) : null;
      if (state.chapterMode) state.chapterNum = viewCh;

      // Reference on its own line with NO NKJV tag (Sir's rule)
      var citeText = state.selectedRef;
      if (state.chapterMode && parsed) {
        var bookLabel = state.selectedRef.replace(/\s+\d.*$/, "");
        citeText = bookLabel + " " + viewCh;
      }

      pane.innerHTML =
        '<div class="tl-scripture-head">' +
          '<div class="tl-scripture-cite">' + esc(citeText) + "</div>" +
          '<div class="tl-scripture-controls">' +
            (state.chapterMode ? '<button type="button" class="tl-btn" id="tl-ch-prev"' + (viewCh <= 1 ? " disabled" : "") + '>‹</button>' : "") +
            (state.chapterMode ? '<button type="button" class="tl-btn" id="tl-ch-next"' + (viewCh >= maxCh ? " disabled" : "") + '>›</button>' : "") +
            '<button type="button" class="tl-btn" id="tl-ch-toggle">' + (state.chapterMode ? "Bible reference" : "Chapter") + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="tl-scripture-body" id="tl-scripture-body">Loading Scripture…</div>';

      var bodyEl = pane.querySelector("#tl-scripture-body");
      var toggleBtn = pane.querySelector("#tl-ch-toggle");
      if (toggleBtn) {
        toggleBtn.addEventListener("click", function () {
          state.chapterMode = !state.chapterMode;
          state.chapterNum = null;
          renderScripturePane();
        });
      }
      var prevCh = pane.querySelector("#tl-ch-prev");
      if (prevCh) prevCh.addEventListener("click", function () { if (state.chapterNum > 1) { state.chapterNum--; renderScripturePane(); } });
      var nextCh = pane.querySelector("#tl-ch-next");
      if (nextCh) nextCh.addEventListener("click", function () { if (state.chapterNum < maxCh) { state.chapterNum++; renderScripturePane(); } });

      var reqRef = state.selectedRef;
      var reqMode = state.chapterMode;
      var reqCh = viewCh;
      var loader = reqMode ? fetchChapterHtml(reqRef, reqCh) : fetchVerseHtml(reqRef);
      loader.then(function (html) {
        if (!bodyEl.isConnected || state.selectedRef !== reqRef || state.chapterMode !== reqMode) return;
        bodyEl.innerHTML = html || "Scripture text not available offline.";
        if (reqMode) {
          requestAnimationFrame(function () {
            var hl = bodyEl.querySelector(".tl-verse-hl");
            if (hl) bodyEl.scrollTop = Math.max(0, hl.offsetTop - bodyEl.clientHeight / 3);
          });
        }
      }).catch(function () {
        if (!bodyEl.isConnected) return;
        bodyEl.textContent = "Unable to load Scripture text.";
      });
    }

    function renderContentsModal() {
      if (!state.data) return;
      var perspHtml = '<ul class="tl-contents-list">';
      state.data.perspectives.forEach(function (p) {
        perspHtml += '<li><button type="button" class="tl-contents-item' + (p.id === state.perspectiveId ? " is-active" : "") + '" data-c-persp="' + esc(p.id) + '"><span>' + esc(p.name) + "</span></button></li>";
      });
      perspHtml += "</ul>";

      var legendHtml = '<div class="tl-legend-grid">';
      ICON_LEGEND.forEach(function (row) {
        legendHtml += '<div class="tl-legend-row">' + iconSvg(row[0], "#7a4c1d", "tl-lane-icon") + "<span>" + esc(row[1]) + "</span></div>";
      });
      legendHtml += "</div>";

      var erasHtml = '<ul class="tl-contents-list">';
      state.data.eras.forEach(function (e) {
        erasHtml += '<li><button type="button" class="tl-contents-item' + (e.id === state.focusedEra ? " is-active" : "") + '" data-c-era="' + esc(e.id) + '"><span>' + esc(e.name) + '</span><span class="tl-contents-count">' + e.count + "</span></button></li>";
      });
      erasHtml += "</ul>";

      dom.contentsBody.innerHTML =
        '<div class="tl-modal-col"><h3>Perspectives</h3>' + perspHtml + '<h3 style="margin-top:16px;">Visual Shorthand</h3>' + legendHtml + "</div>" +
        '<div class="tl-modal-col"><h3>Jump to Era</h3>' + erasHtml + "</div>";

      dom.contentsBody.querySelectorAll("[data-c-persp]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.perspectiveId = b.getAttribute("data-c-persp");
          state.focusedEra = null;
          dom.contentsModal.classList.remove("is-open");
          renderAll();
        });
      });
      dom.contentsBody.querySelectorAll("[data-c-era]").forEach(function (b) {
        b.addEventListener("click", function () {
          var eid = b.getAttribute("data-c-era");
          state.focusedEra = null;
          if (state.zoomLevel < 2) state.zoomLevel = 2;
          dom.contentsModal.classList.remove("is-open");
          renderAll();
          var targetEra = state.data.eras.find(function (e) { return e.id === eid; });
          var vis = getVisibleEvents();
          var firstInEra = vis.find(function (ev) { return ev.eraId === eid; }) ||
            (targetEra ? vis.find(function (ev) { return ev.pos >= targetEra.start && ev.pos <= targetEra.end; }) : null);
          if (firstInEra) {
            selectEvent(firstInEra.key, true);
            if (!scrollToEventCard(firstInEra.key, false) && targetEra) {
              scrollToPos((targetEra.start + targetEra.end) / 2, false);
            }
          } else if (targetEra) {
            scrollToPos((targetEra.start + targetEra.end) / 2, false);
          }
        });
      });
    }

    buildShell();
    dom.detailScroll.innerHTML = '<div class="tl-detail-framing">Loading timeline…</div>';

    fetch(dataUrl)
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        renderAll();
      })
      .catch(function (err) {
        dom.detailScroll.innerHTML = '<div class="tl-detail-framing">Unable to load timeline dataset (' + esc(err.message) + ").</div>";
      });
  }

  window.EWTimeline = { mount: mount };

  var autoRoot = document.getElementById("ew-timeline-root");
  if (autoRoot) {
    var params = new URLSearchParams(location.search);
    mount(autoRoot, {
      src: params.get("src") || "his-finished-work",
      perspective: params.get("perspective") || "master",
      era: params.get("era") || null,
      embed: params.get("embed") === "1",
      modes: params.get("modes") || "",
      primary: params.get("primary") || "",
      from: params.get("from") || "",
      to: params.get("to") || ""
    });
  }
})();
