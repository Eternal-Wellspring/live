(function () {
  var PAD = 8;
  var GAP_X = 16;
  var GAP_COL = 16;
  var GAP_Y = 8;
  var GAP_BTN = 4;
  var DESC_H = 26;
  var VERSE_W = 520;
  var userSize = 0;
  var MIN_FS = 9;
  var topics = [];
  var topicRefs = [];
  var sel = null;
  var descOpen = false;
  var descId = "";
  var descLock = 0;
  var selChapRef = "";
  var selVs = 0;
  var boxH = 8;
  var verseCache = {};
  var verseTr = "NKJV";
  var viewChap = null;
  var descSnap = {};
  var bookOpen = false;
  var chapOpen = false;
  var wantChapOpen = false;
  var chapFilter = true;
  var verseOpen = [];
  var verseChapKey = "";
  var colPruned = {};
  var colClosed = {};
  var refTopicId = "";
  var liveOpen = {};
  var openRef = "";
  var tealFlip = {};
  var leftPaintKey = "";
  var colScroll = {};
  var verseAuto = true;
  var expandByRef = false;
  var pendingEdit = null;
  var pendingDelete = null;
  var pendingYes = null;
  function onLivePort() {
    if (String(location.hostname || "") === "builder.eternalwellspring.com") return false;
    var p = String(location.port || "");
    return p !== "8775" && p !== "8776" && p !== "8777" && p !== "8778" && p !== "8779";
  }
  function hideCountBtns() {
    return true;
  }
  function rgbParts(c) {
    var m, n;
    c = String(c || "");
    m = c.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) {
      n = m[1];
      if (n.length === 3) n = n[0] + n[0] + n[1] + n[1] + n[2] + n[2];
      return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
    }
    return [246, 239, 200];
  }
  function faintTopicFill(color) {
    var rgb = rgbParts(color);
    var t = 0.55;
    return "rgb(" + Math.round(rgb[0] + (255 - rgb[0]) * t) + ", " + Math.round(rgb[1] + (255 - rgb[1]) * t) + ", " + Math.round(rgb[2] + (255 - rgb[2]) * t) + ")";
  }
  function topicOnColor(el) {
    var c;
    if (el && el.nodeType === 1) {
      c = window.getComputedStyle(el).backgroundColor;
      if (c && c !== "transparent" && c !== "rgba(0, 0, 0, 0)") return c;
    }
    return "#f6efc8";
  }
  function paintTopicPop(d, el) {
    if (!d) return;
    d.style.background = faintTopicFill(topicOnColor(el));
  }
  var rhmLock = 0;
  var PATH_COLORS = ["#15803d", "#b91c1c", "#005eb8", "#c45c26", "#6d28d9"];
  var JOIN_FILL = "#f6efc8";
  var JOIN_LINE = "#000";
  var TRANSLATIONS = [
    { id: "NKJV", label: "NKJV", year: "1982" },
    { id: "ESV", label: "ESV", year: "2016" },
    { id: "AV", label: "AV", slug: "KJV", year: "1769" },
    { id: "KJV", label: "KJV", year: "1769" },
    { id: "NIV", label: "NIV", year: "1984" },
    { id: "NASB", label: "NASB", year: "1995" },
    { id: "NLT", label: "NLT", year: "2015" },
    { id: "WEB", label: "WEB", year: "" },
    { id: "ASV", label: "ASV", year: "1901" },
    { id: "NET", label: "NET", year: "2007" },
    { id: "RSV", label: "RSV", year: "1952" },
    { id: "YLT", label: "YLT", year: "1898" },
    { id: "LSB", label: "LSB", year: "2021" },
    { id: "GNT", label: "GNT", year: "1976" }
  ];
  (function () {
    var v = "", i, ok = false;
    try { v = localStorage.getItem("sn.verseTr") || ""; } catch (e) {}
    for (i = 0; i < TRANSLATIONS.length; i++) if (TRANSLATIONS[i].id === v) ok = true;
    if (ok) verseTr = v;
  })();
  var CHAPS = [0, 50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
  var EXTRA_CH = { 67: 9, 68: 14, 69: 16, 70: 19, 71: 51, 72: 1, 73: 5, 74: 16, 75: 15, 76: 1, 77: 16, 78: 1, 79: 1, 88: 1, 90: 50, 91: 108 };
  var CANON = "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev 1Es Tob Jdt Wis Sir Lje Bar 1Ma 2Ma Man 2Es Sus Bel Aza Jub 1En".split(" ");
  var BOOK_FULL = [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth",
    "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther",
    "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah", "Lamentations",
    "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk",
    "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans",
    "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians",
    "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James",
    "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"
  ];
  var CANON_N = 66;
  var NT_AT = CANON.indexOf("Mat");
  var rootId = (function () {
    var q = location.search.replace(/^\?/, "").split("&");
    var i, p;
    for (i = 0; i < q.length; i++) {
      p = q[i].split("=");
      if (p[0] === "id") return decodeURIComponent(p[1] || "");
    }
    return "";
  })();
  function sid(v) { return String(v); }
  function siteFolder() {
    var m = location.pathname.match(/\/sites\/([^/]+)\//);
    if (m) return decodeURIComponent(m[1]);
    return "Scripture-Narratives";
  }
  function scripturesTopic() {
    var list = bySeq();
    var i, root = null;
    for (i = 0; i < list.length; i++) {
      if (rootId && sid(list[i].id) === sid(rootId)) { root = list[i]; break; }
      if (!root && (list[i].level || 1) === 1) root = list[i];
    }
    return root && root.folder ? String(root.folder) : "";
  }
  function bySeq() {
    return topics.slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
  }
  function onWebsite() {
    var p = String(location.port || "");
    if (p === "8775" || p === "8776" || p === "8777" || p === "8778") return false;
    if (String(location.hostname || "") === "builder.eternalwellspring.com") return false;
    return true;
  }
  function liveBranch(list) {
    var out, stack, i, t, lv, parentOn, selfOn;
    if (!onWebsite() || /^\/admin(\/|$)/.test(location.pathname)) return list;
    out = [];
    stack = [];
    for (i = 0; i < list.length; i++) {
      t = list[i];
      lv = t.level || 1;
      while (stack.length && stack[stack.length - 1].lv >= lv) stack.pop();
      parentOn = stack.length ? stack[stack.length - 1].on : true;
      selfOn = !!(parentOn && t.live !== false);
      stack.push({ lv: lv, on: selfOn });
      if (selfOn) out.push(t);
    }
    return out;
  }
  function visible() {
    var list = bySeq();
    if (!rootId) return liveBranch(list);
    var start = -1, rootLv = 1, i;
    for (i = 0; i < list.length; i++) {
      if (sid(list[i].id) === sid(rootId)) {
        start = i;
        rootLv = list[i].level || 1;
        break;
      }
    }
    if (start < 0) return liveBranch(list);
    var out = [list[start]];
    for (i = start + 1; i < list.length; i++) {
      if ((list[i].level || 1) <= rootLv) break;
      out.push(list[i]);
    }
    return liveBranch(out);
  }
  function branchOf(t) {
    var list = bySeq();
    var i, start = -1, lv, out = [];
    if (!t) return out;
    for (i = 0; i < list.length; i++) {
      if (sid(list[i].id) === sid(t.id)) {
        start = i;
        lv = list[i].level || 1;
        break;
      }
    }
    if (start < 0) return out;
    out.push(list[start]);
    for (i = start + 1; i < list.length; i++) {
      if ((list[i].level || 1) <= lv) break;
      out.push(list[i]);
    }
    return out;
  }
  function sortTopics(list) {
    // Column order is the stored hierarchy sequence. Sub-topics stay under their topic.
    return (list || []).slice();
  }
  function kids(items, parent) {
    var i, start = -1, lv = parent.level || 1, out = [];
    for (i = 0; i < items.length; i++) {
      if (sid(items[i].id) === sid(parent.id)) { start = i; break; }
    }
    if (start < 0) return out;
    for (i = start + 1; i < items.length; i++) {
      var k = items[i].level || 1;
      if (k <= lv) break;
      if (k === lv + 1) out.push(items[i]);
    }
    return out;
  }
  function find(items, id) {
    var i;
    for (i = 0; i < items.length; i++) {
      if (sid(items[i].id) === sid(id)) return items[i];
    }
    return null;
  }
  function findBox(els, id) {
    var i;
    for (i = 0; i < els.length; i++) {
      if (sid(els[i].dataset.id) === sid(id)) return els[i];
    }
    return null;
  }
  function descText(topic) {
    return topic ? String(topic.description || topic.notes || "") : "";
  }
  function descBlank(t) {
    var s = String(descText(t) || "");
    s = s.replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/\u00a0/g, " ");
    return !s.trim();
  }
  function descMarked(text) {
    return /<\/?(b|i|u|strong|em|br|p|div)\b/i.test(String(text || ""));
  }
  function descRead(el) {
    var html;
    if (!el) return "";
    if (el.tagName === "TEXTAREA") return el.value || "";
    html = el.innerHTML || "";
    if (!descMarked(html)) return el.innerText || "";
    return html;
  }
  function descWrite(el, text) {
    var s = String(text || "");
    var doc, lines, i, row, line;
    if (!el) return;
    if (el.tagName === "TEXTAREA") { el.value = s; return; }
    doc = el.ownerDocument || document;
    if (/<(div|p)\b/i.test(s)) { el.innerHTML = s; return; }
    el.innerHTML = "";
    lines = s.split(/\n/);
    for (i = 0; i < lines.length; i++) {
      row = doc.createElement("div");
      line = lines[i];
      if (!line) row.appendChild(doc.createElement("br"));
      else if (descMarked(line)) row.innerHTML = line;
      else row.textContent = line;
      el.appendChild(row);
    }
  }
  function descKeys(ev) {
    var el = ev.currentTarget || ev.target;
    var doc = (el && el.ownerDocument) || document;
    var k;
    if (!el || el.getAttribute("contenteditable") === "false") return;
    if (ev.key === "Enter") {
      ev.preventDefault();
      ev.stopPropagation();
      doc.execCommand(ev.shiftKey ? "insertLineBreak" : "insertParagraph");
      return;
    }
    if (ev.key === "Tab") {
      ev.preventDefault();
      ev.stopPropagation();
      doc.execCommand("insertText", false, "\t");
      return;
    }
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey) {
      k = (ev.key || "").toLowerCase();
      if (k === "b" || k === "i" || k === "u") {
        ev.preventDefault();
        ev.stopPropagation();
        doc.execCommand(k === "b" ? "bold" : k === "i" ? "italic" : "underline");
      }
    }
  }
  function refLabelW(text) {
    var p = document.createElement("span");
    p.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font:700 calc(16px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;padding:0 0.15rem";
    p.textContent = text || "";
    document.body.appendChild(p);
    var w = Math.ceil(p.offsetWidth);
    document.body.removeChild(p);
    return w;
  }
  function textSize(title) {
    var p = document.createElement("span");
    p.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:pre;font:400 calc(13px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;padding:0.2rem 0.45rem;border:1px solid #c5d0d4;display:inline-block;box-sizing:border-box";
    var shown = String(title || "");
    if (shown.slice(-1) === "\n") shown += "\u200b";
    p.textContent = shown;
    document.body.appendChild(p);
    var s = { w: Math.ceil(p.offsetWidth), h: Math.ceil(p.offsetHeight) };
    document.body.removeChild(p);
    return s;
  }
  function descH(text, colW) {
    var box, h;
    if (!colW) return boxH;
    box = document.createElement("div");
    box.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;box-sizing:border-box;width:" + Math.max(8, colW) + "px;padding:0.2rem 1.35rem 0.2rem 0.45rem;font:400 calc(13px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;white-space:pre-wrap;tab-size:4;overflow-wrap:break-word";
    if (descMarked(text)) box.innerHTML = text || "";
    else box.textContent = text || "";
    document.body.appendChild(box);
    h = Math.max(DESC_H, box.offsetHeight + 2);
    document.body.removeChild(box);
    return h;
  }
  function parseRefParts(lab) {
    var m = String(lab || "").trim().replace(/\s+/g, " ")
      .match(/^(\S+)\s+(\d+)\s*:\s*(\d+)(?:\s*[-–—]\s*(?:(\d+)\s*:\s*)?(\d+))?(?:\s+\([^)]*\))*$/);
    if (!m) return null;
    return { book: m[1], ch: Number(m[2]), a: Number(m[3]), b: Number(m[5] || m[4] || m[3]) };
  }
  function refSortKey(lab) {
    var m = String(lab || "").trim().match(/^(\S+)\s+(\d+)\s*:\s*(\d+)/);
    if (!m) return [1000, 0, 0, String(lab || "")];
    var i = CANON.indexOf(m[1]);
    if (i < 0) i = 900;
    return [i, Number(m[2]), Number(m[3]), lab];
  }
  function sortRefLabs(out) {
    out.sort(function (a, b) {
      var ka = refSortKey(a), kb = refSortKey(b), n;
      for (n = 0; n < 3; n++) {
        if (ka[n] !== kb[n]) return ka[n] - kb[n];
      }
      if (ka[3] < kb[3]) return -1;
      if (ka[3] > kb[3]) return 1;
      return 0;
    });
    return out;
  }
  function refsFor(t) {
    var out = [], seen = {}, i, r, lab, ids = {}, br;
    if (!t) return out;
    br = branchOf(t);
    for (i = 0; i < br.length; i++) ids[sid(br[i].id)] = 1;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      lab = String(r.ref || "").trim();
      if (!lab || seen[lab]) continue;
      seen[lab] = 1;
      out.push(lab);
    }
    return sortRefLabs(out);
  }
  function ownRefs(t) {
    var out = [], seen = {}, i, r, lab;
    if (!t) return out;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      lab = String(r.ref || "").trim();
      if (!lab || seen[lab]) continue;
      seen[lab] = 1;
      out.push(lab);
    }
    return sortRefLabs(out);
  }
  function homeRef(t) {
    var labs = ownChapRefs(t);
    return labs.length ? labs[0] : "";
  }
  function ownChapRefs(t) {
    var out = [], seen = {}, i, r, lab, p;
    if (!t || !viewChap) return out;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      lab = String(r.ref || "").trim();
      if (!lab || seen[lab]) continue;
      p = parseRefParts(lab);
      if (p) {
        if (p.book !== viewChap.abbr || Number(p.ch) !== Number(viewChap.ch)) continue;
      } else {
        var head = lab.match(/^(\S+)/);
        if (!head || head[1] !== viewChap.abbr || !window.ewVerseHits || !window.ewVerseHits(lab, viewChap.ch)) continue;
      }
      seen[lab] = 1;
      out.push(lab);
    }
    return sortRefLabs(out);
  }
  function descHasChapRef(t, lab) {
    var k = kids(bySeq(), t), i, j, labs;
    for (i = 0; i < k.length; i++) {
      labs = ownChapRefs(k[i]);
      for (j = 0; j < labs.length; j++) {
        if (labs[j] === lab || sameRef(labs[j], lab)) return true;
      }
      if (descHasChapRef(k[i], lab)) return true;
    }
    return false;
  }
  function bottomChapRefs(t) {
    if (!isLeaf(t)) return [];
    return ownChapRefs(t);
  }
  function refIsChap(lab) {
    var p = parseRefParts(lab);
    return !!(p && viewChap && p.book === viewChap.abbr && p.ch === viewChap.ch);
  }
  function refN(t) {
    return refsFor(t).length;
  }
  function isLeaf(t) {
    return !!(t && kids(bySeq(), t).length === 0);
  }
  function parentTopic(t) {
    var list = bySeq();
    var i, lv = t.level || 1, idx = -1;
    for (i = 0; i < list.length; i++) {
      if (sid(list[i].id) === sid(t.id)) { idx = i; break; }
    }
    if (idx < 0) return null;
    for (i = idx - 1; i >= 0; i--) {
      if ((list[i].level || 1) < lv) return list[i];
    }
    return null;
  }
  function visIds() {
    var items = visible();
    var ids = {}, i;
    for (i = 0; i < items.length; i++) ids[sid(items[i].id)] = 1;
    return ids;
  }
  function ownHits(t, book, ch, vs) {
    var i, r, p, fa, fb;
    if (!t) return false;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      p = parseRefParts(r.ref);
      if (!p || p.book !== book || p.ch !== ch) continue;
      fa = Number(r.from) || p.a;
      fb = Number(r.to) || p.b;
      if (vs >= fa && vs <= fb) return true;
    }
    return false;
  }
  function firstChapRef(t) {
    var labs = refsFor(t), i, p, inChap = "";
    for (i = 0; i < labs.length; i++) {
      p = parseRefParts(labs[i]);
      if (p && viewChap && p.book === viewChap.abbr && p.ch === viewChap.ch) {
        inChap = labs[i];
        break;
      }
    }
    return inChap || labs[0] || "";
  }
  function showRefInChap(lab) {
    var p = parseRefParts(lab);
    var head = String(lab || "").trim().match(/^(\S+)\s+(\d+)/);
    if (!p && !head) return;
    var book = p ? p.book : head[1];
    var ch = p ? p.ch : Number(head[2]);
    var hits = window.ewVerseHits ? window.ewVerseHits(lab, ch) : null;
    var first = p ? p.a : 0;
    var k;
    if (!p && hits) {
      for (k in hits) if (hits[k] && (!first || Number(k) < first)) first = Number(k);
    }
    viewChap = { abbr: book, ch: ch, num: bookNum(book) };
    selChapRef = lab;
    selVs = first;
    bookOpen = false;
    chapOpen = false;
    saveSection();
    paint();
  }
  function hitsInChapter() {
    var set = {}, ids, i, r, p, n, lab, seen;
    if (!viewChap) return set;
    function addRange(raw) {
      var hits, k, head;
      head = String(raw || "").trim().match(/^(\S+)/);
      if (!head || head[1] !== viewChap.abbr) return;
      if (window.ewVerseHits) {
        hits = window.ewVerseHits(raw, viewChap.ch);
        if (hits) {
          for (k in hits) if (hits[k]) set[k] = 1;
          return;
        }
      }
      p = parseRefParts(raw);
      if (!p || p.ch !== viewChap.ch) return;
      for (n = p.a; n <= p.b; n++) set[n] = 1;
    }
    if (selChapRef) {
      addRange(selChapRef);
      return set;
    }
    ids = visIds();
    seen = {};
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      lab = String(r.ref || "").trim();
      if (!lab || seen[lab]) continue;
      seen[lab] = 1;
      addRange(lab);
    }
    return set;
  }
  function ownHitsChap(t) {
    var i, r, p;
    if (!t || !viewChap) return false;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      p = parseRefParts(r.ref);
      if (p && p.book === viewChap.abbr && p.ch === viewChap.ch) return true;
    }
    return false;
  }
  function topicInChap(t) {
    var i, k;
    if (!t || !viewChap) return false;
    if (ownHitsChap(t)) return true;
    k = kids(visible(), t);
    for (i = 0; i < k.length; i++) {
      if (topicInChap(k[i])) return true;
    }
    return false;
  }
  function topicRelated(t) {
    var i, k;
    if (!t) return false;
    if (selChapRef) {
      if (topicHasRef(t, selChapRef)) return true;
      k = kids(visible(), t);
      for (i = 0; i < k.length; i++) {
        if (topicRelated(k[i])) return true;
      }
      return false;
    }
    return topicInChap(t);
  }
  function fitKids(t) {
    var k = kids(visible(), t), out = [], i;
    for (i = 0; i < k.length; i++) {
      if (topicInChap(k[i])) out.push(k[i]);
    }
    return out;
  }
  function firstInChap(list) {
    var i;
    for (i = 0; i < (list || []).length; i++) {
      if (topicInChap(list[i])) return list[i];
    }
    return null;
  }
  function firstRelated(list) {
    var i;
    for (i = 0; i < (list || []).length; i++) {
      if (topicRelated(list[i])) return list[i];
    }
    return null;
  }
  function firstForExpand(list) {
    return expandByRef ? firstRelated(list) : firstInChap(list);
  }
  function idOpen(id) {
    var i;
    for (i = 0; i < verseOpen.length; i++) {
      if (sid(verseOpen[i]) === sid(id)) return true;
    }
    return false;
  }
  function liveIn(list) {
    var i, t;
    for (i = 0; i < (list || []).length; i++) {
      t = list[i];
      if (idOpen(t.id)) return t;
    }
    if (sel) {
      for (i = 0; i < (list || []).length; i++) {
        if (sid(list[i].id) === sid(sel)) return list[i];
      }
    }
    return firstForExpand(list);
  }
  function autoExpandIds(list, items) {
    var ids = [], cur = list, first, ch;
    while (cur && cur.length) {
      first = firstForExpand(cur);
      if (!first) break;
      ch = kids(items, first);
      if (!ch.length) break;
      ids.push(sid(first.id));
      cur = ch;
    }
    return ids;
  }
  function chapKey() {
    return viewChap ? viewChap.abbr + " " + viewChap.ch : "";
  }
  function colClosedSet(lab) {
    if (!colClosed[lab]) colClosed[lab] = {};
    return colClosed[lab];
  }
  function colIsClosed(lab, id) {
    return !!(colClosed[lab] && colClosed[lab][sid(id)]);
  }
  function hasYellowBelow(t, lab) {
    var k = kids(visible(), t), i;
    for (i = 0; i < k.length; i++) {
      if (relatedToRef(k[i], lab)) return true;
    }
    return false;
  }
  function subN(t) {
    return kids(visible(), t).length;
  }
  function topicExpanded(t) {
    if (!t) return false;
    if ((t.level || 1) <= 1) return true;
    if (liveOpen[sid(t.id)]) return true;
    var open = topicInChap(t);
    if (tealFlip[sid(t.id)]) open = !open;
    return open;
  }
  function firstRefDown(t) {
    var cur, list, labs, guard, items;
    items = visible();
    cur = t;
    guard = 0;
    while (cur && guard++ < 12) {
      labs = ownRefs(cur);
      if (labs.length) return { topic: cur, ref: labs[0] };
      list = sortTopics(kids(items, cur), true);
      if (!list.length) break;
      cur = list[0];
    }
    return null;
  }
  function openLiveBranch(t) {
    var items, p, cur, list, guard, hit;
    if (!t) return;
    items = visible();
    liveOpen = {};
    p = t;
    while (p) {
      liveOpen[sid(p.id)] = 1;
      p = parentTopic(p);
    }
    function mark(node) {
      var kidsNow, i;
      liveOpen[sid(node.id)] = 1;
      kidsNow = sortTopics(kids(items, node), true);
      for (i = 0; i < kidsNow.length; i++) mark(kidsNow[i]);
    }
    mark(t);
    cur = t;
    guard = 0;
    while (guard++ < 12) {
      list = sortTopics(kids(items, cur), true);
      if (!list.length) break;
      cur = list[0];
    }
    sel = sid(cur.id);
    hit = firstRefDown(t);
    if (hit) {
      refTopicId = sid(hit.topic.id);
      openRef = hit.ref;
    } else {
      refTopicId = "";
      openRef = "";
    }
    paint();
  }
  function toggleTealPrune(t) {
    var id = sid(t.id);
    if (tealFlip[id]) delete tealFlip[id];
    else tealFlip[id] = 1;
    paint();
  }
  function toggleGreenRefs(t) {
    var id = sid(t.id);
    if (sid(refTopicId) === id) refTopicId = "";
    else refTopicId = id;
    paint();
  }
  function shownTopics() {
    var items = visible(), out = [];
    function walk(t) {
      var k, i;
      if (!t) return;
      out.push(t);
      if (!topicExpanded(t)) return;
      k = sortTopics(kids(items, t));
      for (i = 0; i < k.length; i++) walk(k[i]);
    }
    if (items[0]) walk(items[0]);
    return out;
  }
  function toggleColTeal(t, lab) {
    var id = sid(t.id);
    var closed;
    if (!colPruned[lab] && hasYellowBelow(t, lab)) {
      colPruned[lab] = true;
      paint();
      return;
    }
    closed = colClosedSet(lab);
    if (closed[id]) delete closed[id];
    else closed[id] = 1;
    paint();
  }
  function rowShown(t, lab) {
    var p;
    if (colPruned[lab] && !relatedToRef(t, lab)) return false;
    p = parentTopic(t);
    while (p) {
      if (colIsClosed(lab, p.id)) return false;
      p = parentTopic(p);
    }
    return true;
  }
  function underOf(id, anc) {
    var t = find(visible(), id) || find(topics, id);
    id = sid(id);
    anc = sid(anc);
    while (t) {
      if (sid(t.id) === anc) return true;
      t = parentTopic(t);
    }
    return false;
  }
  function relatedLevel1() {
    var items = visible(), out = [], i, t;
    for (i = 0; i < items.length; i++) {
      t = items[i];
      if ((t.level || 1) === 1 && topicInChap(t)) out.push(t);
    }
    return out;
  }
  function openAllRelated() {
    var items = visible(), i, t;
    verseOpen = [];
    for (i = 0; i < items.length; i++) {
      t = items[i];
      if (!topicInChap(t)) continue;
      if (fitKids(t).length) verseOpen.push(sid(t.id));
    }
  }
  function rowOpen(t) {
    if ((t.level || 1) <= 1) return true;
    var p = parentTopic(t);
    return !!(p && idOpen(p.id));
  }
  function toggleVerseTopics(t) {
    var id = sid(t.id);
    var next = [];
    var i, x;
    verseAuto = false;
    if (idOpen(id)) {
      for (i = 0; i < verseOpen.length; i++) {
        x = verseOpen[i];
        if (sid(x) === id) continue;
        if (underOf(x, id)) continue;
        next.push(x);
      }
      verseOpen = next;
    } else {
      verseOpen.push(id);
    }
    paint();
  }
  function bottomsForChapter() {
    var items = visible();
    var hit = [], i, t, desc, d, keep;
    if (!viewChap) return hit;
    for (i = 0; i < items.length; i++) {
      t = items[i];
      if (ownHitsChap(t)) hit.push(t);
    }
    keep = [];
    for (i = 0; i < hit.length; i++) {
      t = hit[i];
      desc = branchOf(t);
      var hasDeeper = false;
      for (d = 1; d < desc.length; d++) {
        if (ownHitsChap(desc[d])) { hasDeeper = true; break; }
      }
      if (!hasDeeper && (t.level || 1) > 1) keep.push(t);
    }
    keep.sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
    return keep;
  }
  function chapterRefs() {
    var seen = {}, labs = [], i, r, p, lab;
    if (!viewChap) return [];
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      lab = String(r.ref || "").trim();
      p = parseRefParts(lab);
      if (!p || p.book !== viewChap.abbr || p.ch !== viewChap.ch) continue;
      if (seen[lab]) continue;
      seen[lab] = 1;
      labs.push(lab);
    }
    return sortRefLabs(labs);
  }
  function topicHasRef(t, lab) {
    var i, r;
    if (!t || !lab) return false;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      if (sameRef(r.ref, lab)) return true;
    }
    return false;
  }
  function relatedToRef(t, lab) {
    var i, k;
    if (!t || !lab) return false;
    if (topicHasRef(t, lab)) return true;
    k = kids(visible(), t);
    for (i = 0; i < k.length; i++) {
      if (relatedToRef(k[i], lab)) return true;
    }
    return false;
  }
  function topicsForRef(lab) {
    var items = visible(), out = [], i;
    for (i = 0; i < items.length; i++) {
      if (relatedToRef(items[i], lab)) out.push(items[i]);
    }
    return out;
  }
  function kidNForRef(t, lab) {
    var k = kids(visible(), t), n = 0, i;
    for (i = 0; i < k.length; i++) {
      if (relatedToRef(k[i], lab)) n++;
    }
    return n;
  }
  function firstLeafForRef(lab) {
    var rows = topicsForRef(lab), i, t;
    for (i = 0; i < rows.length; i++) {
      t = rows[i];
      if (!kidNForRef(t, lab)) return t;
    }
    return rows[0] || null;
  }
  function bottomsForSelRef() {
    var items = visible();
    var hit = [], i, t, desc, d, keep;
    if (!viewChap || !selChapRef) return [];
    for (i = 0; i < items.length; i++) {
      t = items[i];
      if (topicHasRef(t, selChapRef)) hit.push(t);
    }
    keep = [];
    for (i = 0; i < hit.length; i++) {
      t = hit[i];
      desc = branchOf(t);
      var hasDeeper = false;
      for (d = 1; d < desc.length; d++) {
        if (topicHasRef(desc[d], selChapRef)) { hasDeeper = true; break; }
      }
      if (!hasDeeper && (t.level || 1) > 1) keep.push(t);
    }
    keep.sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
    return keep;
  }
  function ensureSelRef() {
    var refs = chapterRefs(), i;
    if (!refs.length) {
      selChapRef = "";
      return refs;
    }
    for (i = 0; i < refs.length; i++) {
      if (sameRef(refs[i], selChapRef)) return refs;
    }
    selChapRef = refs[0];
    return refs;
  }
  function refIsSelected(lab) {
    var rel, i;
    if (!lab) return false;
    if (sameRef(lab, selChapRef)) return true;
    rel = bottomsForSelRef();
    for (i = 0; i < rel.length; i++) {
      if (topicHasRef(rel[i], lab)) return true;
    }
    return false;
  }
  function refForVerse(vs) {
    var refs = chapterRefs(), i, p;
    for (i = 0; i < refs.length; i++) {
      p = parseRefParts(refs[i]);
      if (p && vs >= p.a && vs <= p.b) return refs[i];
    }
    return "";
  }
  function uniqSeq(list) {
    var seen = {}, out = [], i, t;
    for (i = 0; i < list.length; i++) {
      t = list[i];
      if (!t || seen[sid(t.id)]) continue;
      seen[sid(t.id)] = 1;
      out.push(t);
    }
    out.sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
    return out;
  }
  function reverseCols() {
    var bottoms = bottomsForSelRef();
    var vis = visible();
    var byLv = {}, t, lv, i, p, maxLv = 0, cols = [], nodes, sisters;
    if (!bottoms.length) return cols;
    for (i = 0; i < bottoms.length; i++) {
      t = bottoms[i];
      while (t && (t.level || 1) > 1) {
        lv = t.level || 1;
        if (lv > maxLv) maxLv = lv;
        if (!byLv[lv]) byLv[lv] = [];
        byLv[lv].push(t);
        t = parentTopic(t);
      }
    }
    for (lv = maxLv; lv >= 2; lv--) {
      nodes = uniqSeq(byLv[lv] || []);
      if (!nodes.length) continue;
      sisters = [];
      for (i = 0; i < nodes.length; i++) {
        p = parentTopic(nodes[i]);
        if (p) sisters = sisters.concat(kids(vis, p));
        else sisters.push(nodes[i]);
      }
      cols.push(uniqSeq(sisters));
    }
    return cols;
  }
  function pathIds() {
    var ids = {}, seeds = bottomsForSelRef(), i, p;
    for (i = 0; i < seeds.length; i++) {
      p = seeds[i];
      while (p) {
        ids[sid(p.id)] = 1;
        p = parentTopic(p);
      }
    }
    return ids;
  }
  function colorsThrough(t) {
    var bottoms = bottomsForSelRef();
    var out = [], i, p;
    if (!t) return out;
    for (i = 0; i < bottoms.length; i++) {
      p = bottoms[i];
      while (p) {
        if (sid(p.id) === sid(t.id)) {
          out.push(i);
          break;
        }
        p = parentTopic(p);
      }
    }
    return out;
  }
  function pathBorder(t) {
    var c = colorsThrough(t);
    if (c.length === 1) return PATH_COLORS[c[0] % PATH_COLORS.length];
    if (c.length >= 2) return JOIN_LINE;
    return "";
  }
  function tint(el, col) {
    if (!el) return;
    el.style.borderWidth = "1px";
    el.style.borderStyle = "solid";
    el.style.borderColor = col || "#c5d0d4";
    el.style.outline = "";
  }
  function ancestorChain(t) {
    var out = [], p = t;
    while (p && (p.level || 1) > 1) {
      out.push(p);
      p = parentTopic(p);
    }
    return out;
  }
  function mappedChapters() {
    var ids = visIds();
    var by = {}, i, r, p;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      p = parseRefParts(r.ref);
      if (!p) continue;
      if (!by[p.book]) by[p.book] = {};
      by[p.book][p.ch] = 1;
    }
    return by;
  }
  function mappedBooks() {
    return bookCols(false);
  }
  function shownBook(abbr) {
    var i = CANON.indexOf(abbr);
    return i >= 0 && i < CANON_N;
  }
  function bookCols(all) {
    var by = mappedChapters();
    var ot = [], nt = [], i, b;
    for (i = 0; i < CANON_N; i++) {
      b = CANON[i];
      if (!all && !by[b]) continue;
      if (i >= NT_AT) nt.push(b);
      else ot.push(b);
    }
    return { ot: ot, nt: nt, by: by };
  }
  function mappedChapList() {
    var by = mappedChapters();
    var out = [], i, b, chs, c, n;
    for (i = 0; i < CANON_N; i++) {
      b = CANON[i];
      if (!by[b]) continue;
      chs = Object.keys(by[b]).map(Number).sort(function (a, d) { return a - d; });
      n = bookNum(b);
      for (c = 0; c < chs.length; c++) out.push({ abbr: b, ch: chs[c], num: n });
    }
    return out;
  }
  function chapIndex(list) {
    var i;
    if (!viewChap) return -1;
    for (i = 0; i < list.length; i++) {
      if (list[i].abbr === viewChap.abbr && list[i].ch === viewChap.ch) return i;
    }
    return -1;
  }
  function firstMappedChap() {
    var maps = mappedBooks();
    var list = maps.ot.concat(maps.nt);
    var b, chs, n;
    if (!list.length) return { abbr: "Gen", ch: 1, num: 1 };
    b = list[0];
    chs = Object.keys(maps.by[b]).map(Number).sort(function (a, c) { return a - c; });
    n = bookNum(b);
    return { abbr: b, ch: chs[0] || 1, num: n };
  }
  function validChap(abbr, ch) {
    var num = bookNum(abbr);
    ch = Number(ch);
    if (!shownBook(abbr) || !num || !ch || ch < 1) return null;
    if (ch > chCount(num)) return null;
    return { abbr: abbr, ch: ch, num: num };
  }
  function applySection(row) {
    var chap;
    if (!row || typeof row !== "object") return false;
    chap = validChap(row.book, row.chapter);
    if (!chap) return false;
    viewChap = chap;
    if (typeof row.filter === "boolean") chapFilter = row.filter;
    if (row.tr) verseTr = String(row.tr);
    if (row.ref) selChapRef = String(row.ref);
    return true;
  }
  function saveSection() {
    if (!rootId || !viewChap) return;
    fetch("/dotl/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: rootId,
        book: viewChap.abbr,
        chapter: viewChap.ch,
        ref: selChapRef || "",
        filter: chapFilter,
        tr: verseTr || "NKJV"
      })
    }).catch(function () {});
  }
  function bookNum(abbr) {
    var i = CANON.indexOf(abbr);
    if (i < 0) return 0;
    if (i < 66) return i + 1;
    var extra = { "1Es": 67, "Tob": 68, "Jdt": 69, "Wis": 70, "Sir": 71, "Lje": 72, "Bar": 73, "1Ma": 74, "2Ma": 75, "Man": 76, "2Es": 77, "Sus": 78, "Bel": 79, "Aza": 88, "Jub": 90, "1En": 91 };
    return extra[abbr] || 0;
  }
  function chCount(num) {
    if (num <= 66) return CHAPS[num] || 1;
    return EXTRA_CH[num] || 1;
  }
  function cacheKey(chap) {
    chap = chap || viewChap;
    return (chap && chap.abbr ? chap.abbr + " " + chap.ch : "") + "|" + (verseTr || "NKJV");
  }
  function trSlug(id) {
    var i;
    for (i = 0; i < TRANSLATIONS.length; i++) {
      if (TRANSLATIONS[i].id === id) return TRANSLATIONS[i].slug || id;
    }
    return id;
  }
  function setChap(abbr, ch) {
    viewChap = { abbr: abbr, ch: ch, num: bookNum(abbr) };
    selVs = 0;
    sel = null;
    selChapRef = "";
    bookOpen = false;
    if (!wantChapOpen) chapOpen = false;
    saveSection();
    paint();
  }
  function shiftChap(dir) {
    if (!viewChap) return;
    var list, at, next, i, ch, max, abbr;
    if (chapFilter) {
      list = mappedChapList();
      if (list.length) {
        at = chapIndex(list);
        if (at < 0) {
          at = dir > 0 ? -1 : list.length;
        }
        next = list[at + dir];
        if (!next) return;
        setChap(next.abbr, next.ch);
        return;
      }
    }
    i = CANON.indexOf(viewChap.abbr);
    if (i < 0 || i >= CANON_N) {
      ch = viewChap.ch + dir;
      max = chCount(viewChap.num);
      if (ch >= 1 && ch <= max) setChap(viewChap.abbr, ch);
      return;
    }
    ch = viewChap.ch + dir;
    max = chCount(viewChap.num);
    if (ch < 1) {
      if (i <= 0) return;
      abbr = CANON[i - 1];
      setChap(abbr, chCount(bookNum(abbr)));
    } else if (ch > max) {
      if (i >= CANON_N - 1) return;
      abbr = CANON[i + 1];
      setChap(abbr, 1);
    } else {
      setChap(viewChap.abbr, ch);
    }
  }
  function setFilter(on) {
    chapFilter = !!on;
    if (chapFilter) {
      var list = mappedChapList();
      var at = chapIndex(list);
      if (at < 0 && list.length) {
        setChap(list[0].abbr, list[0].ch);
        return;
      }
    }
    saveSection();
    paint();
  }
  function refCite(ref) {
    var s = String(ref || "");
    if (s.indexOf(" | ") < 0) return s;
    return s.replace(/\s+\([^)]*\)(?:\s+\([^)]*\))*$/, "");
  }
  function glossMark(desc) {
    var m = String(desc || "").match(/<!--ewg:([\s\S]*?)-->/);
    return m ? m[1] : "";
  }
  function glossListFrom(tail) {
    var out = [], re = /\(([^)]*)\)/g, m, body, bar;
    while ((m = re.exec(String(tail || "")))) {
      body = m[1];
      bar = body.indexOf(" | ");
      if (bar >= 0) out.push({ anchor: body.slice(0, bar), text: body.slice(bar + 3) });
    }
    return out;
  }
  function glossTailForVerse(raw, n) {
    var lines, i, line, c, num;
    raw = String(raw || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "(") return raw;
    lines = raw.split(/\n/);
    for (i = 0; i < lines.length; i++) {
      line = lines[i].trim();
      c = line.indexOf(":");
      if (c <= 0) continue;
      num = line.slice(0, c);
      if (!/^\d+$/.test(num)) continue;
      if (Number(num) === Number(n)) return line.slice(c + 1).trim();
    }
    return "";
  }
  function refGlossList(ref) {
    var cite = refCite(ref);
    return glossListFrom(String(ref || "").slice(cite.length));
  }
  function glossRawFor(ref) {
    var cite = refCite(ref);
    var i, r, g, fallback = "", owner;
    owner = (typeof lastRefTopic !== "undefined" && lastRefTopic) ? lastRefTopic : ((typeof sel !== "undefined" && sel) ? sel : "");
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (refCite(r.ref) !== cite && String(r.ref || "").trim() !== cite) continue;
      g = glossMark(r.description);
      if (!g) continue;
      if (!fallback) fallback = g;
      if (owner && sid(r.topic_id) === sid(owner)) return g;
    }
    return fallback;
  }
  function glossesForVerse(ref, n) {
    var cite = refCite(ref);
    var m = cite.match(/:(\d+)\s*$/);
    var onRef = refGlossList(ref);
    if (onRef.length && m && Number(m[1]) === Number(n)) return onRef;
    return glossListFrom(glossTailForVerse(glossRawFor(ref), n));
  }
  function escapeGloss(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function glossAnchorAt(text, anchor, from) {
    var esc, re, m, i;
    anchor = String(anchor || "");
    if (!anchor) return -1;
    if (/[\s-]/.test(anchor)) {
      i = text.indexOf(anchor, from || 0);
      return i;
    }
    esc = anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp("\\b" + esc + "\\b", "g");
    re.lastIndex = from || 0;
    m = re.exec(text);
    return m ? m.index : -1;
  }
  function glossVerse(html, glosses) {
    var left, out, re, m, s, chunk, pos, at, anchor, g;
    if (!glosses || !glosses.length) return html;
    left = glosses.slice();
    out = "";
    re = /(<[^>]+>)|([^<]+)/g;
    s = String(html || "");
    while ((m = re.exec(s))) {
      if (m[1]) { out += m[1]; continue; }
      chunk = m[2];
      pos = 0;
      while (left.length) {
        anchor = left[0].anchor;
        at = glossAnchorAt(chunk, anchor, pos);
        if (at < 0) break;
        out += chunk.slice(pos, at + anchor.length);
        g = left.shift();
        out += " <i class=\"ew-gloss\">(" + escapeGloss(g.text) + ")</i>";
        pos = at + anchor.length;
      }
      out += chunk.slice(pos);
    }
    while (left.length) out += " <i class=\"ew-gloss\">(" + escapeGloss(left.shift().text) + ")</i>";
    return out;
  }
  function verseHtml(raw) {
    var s = String(raw || "");
    s = s.replace(/\n/g, "<br>");
    s = s.replace(/<span\b[^>]*text-decoration\s*:\s*underline[^>]*>([\s\S]*?)<\/span>/gi, "<u>$1</u>");
    s = s.replace(/<\/?(strong|b|i|em|u|br)\b[^>]*>/gi, function (m) {
      var close = m.charAt(1) === "/";
      var tag = (m.match(/\/?([a-z]+)/i) || [null, ""])[1].toLowerCase();
      if (tag === "br") return "<br>";
      if (!tag) return "";
      return close ? "</" + tag + ">" : "<" + tag + ">";
    });
    s = s.replace(/<[^>]+>/g, function (m) {
      return /^<\/?(?:strong|b|i|em|u|br)>$/i.test(m) ? m : "";
    });
    return s;
  }
  function spaceRefVerses(box) {
    if (window.ewSpaceRefVerses) window.ewSpaceRefVerses(box);
  }
  var localEditedTopic = "";
  var localEditedRows = null;
  function normRef(s) {
    return String(s || "").replace(/\u2013|\u2014/g, "-").replace(/\s+/g, " ").replace(/\s*:\s*/g, ":").replace(/\s*-\s*/g, "-").trim();
  }
  function refSpanOf(ref) {
    var m = String(ref || "").trim().match(/^(\S+)\s+(\d+)(?::(\d+)(?:\s*[-–—]\s*(?:(\d+)\s*:)?(\d+))?)?/);
    if (!m) return null;
    var ch = Number(m[2]);
    var vs1 = m[3] ? Number(m[3]) : 0;
    var ch2 = m[4] ? Number(m[4]) : ch;
    var vs2 = m[5] ? Number(m[5]) : (vs1 || 0);
    if (ch2 !== ch) return null;
    return { abbr: m[1], ch: ch, vs1: vs1, vs2: vs2, w: vs1 ? (vs2 - vs1) : 9999 };
  }
  function loadEditedRows() {
    var topic = scripturesTopic();
    if (!topic) return Promise.resolve([]);
    if (localEditedTopic === topic && localEditedRows) return Promise.resolve(localEditedRows);
    var adminPrefix = /^\/admin(\/|$)/.test(location.pathname) ? "/admin" : "";
    var url = adminPrefix + "/sites/" + encodeURIComponent(siteFolder()) + "/data/Topics/" + encodeURIComponent(topic) + "/scriptures.json?t=" + Date.now();
    var fallback = adminPrefix + "/sites/" + encodeURIComponent(siteFolder()) + "/data/" + encodeURIComponent(topic) + "/scriptures.json?t=" + Date.now();
    return fetch(url, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : fetch(fallback, { cache: "no-store" }).then(function (r2) { return r2.ok ? r2.json() : {}; }); })
      .then(function (data) {
        var rows = [], i, list = (data && data.verses) || [];
        for (i = 0; i < list.length; i++) {
          if (list[i] && String(list[i].source || "") === "edited") rows.push(list[i]);
        }
        localEditedTopic = topic;
        localEditedRows = rows;
        return rows;
      })
      .catch(function () { return []; });
  }
  function linesForLocal(rows, qref) {
    var want = normRef(qref);
    var hit = refSpanOf(qref);
    var i, row, sp, lines, by = {}, n, ordered;
    if (!want || !hit) return [];
    for (i = 0; i < rows.length; i++) {
      if (normRef(rows[i].reference) === want) {
        lines = storedToLines(rows[i].text || "");
        lines.exact = true;
        return lines;
      }
    }
    ordered = rows.slice().sort(function (a, b) {
      var sa = refSpanOf(a.reference), sb = refSpanOf(b.reference);
      return ((sb && sb.w) || 0) - ((sa && sa.w) || 0);
    });
    for (i = 0; i < ordered.length; i++) {
      row = ordered[i];
      sp = refSpanOf(row.reference);
      if (!sp || sp.abbr !== hit.abbr || sp.ch !== hit.ch) continue;
      lines = storedToLines(row.text || "");
      for (n = 0; n < lines.length; n++) {
        if (!lines[n].n || by[lines[n].n]) continue;
        if (hit.vs1 && (lines[n].n < hit.vs1 || lines[n].n > hit.vs2)) continue;
        by[lines[n].n] = lines[n].t;
      }
    }
    return Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (vn) {
      return { n: vn, t: by[vn] };
    });
  }
  function verseLines(text) {
    var raw = String(text || "").split(/\n/);
    var out = [], i, m, cur = null, line;
    for (i = 0; i < raw.length; i++) {
      line = raw[i];
      m = String(line || "").match(/^(\d+)\s+(.*)$/);
      if (m) {
        if (cur) out.push(cur);
        cur = { n: Number(m[1]), t: m[2] };
      } else if (cur && String(line || "").trim()) {
        cur.t += "\n" + line;
      }
    }
    if (cur) out.push(cur);
    return out;
  }
  function storedToLines(html) {
    var map = {};
    String(html || "").replace(/<p[^>]*>\s*<sup>\s*(\d+)\s*<\/sup>\s*([\s\S]*?)<\/p>/gi, function (_, n, inner) {
      map[Number(n)] = String(inner || "").replace(/^\s+|\s+$/g, "");
      return "";
    });
    var keys = Object.keys(map).map(Number).sort(function (a, b) { return a - b; });
    if (keys.length) {
      return keys.map(function (n) { return { n: n, t: map[n] }; });
    }
    return verseLines(html);
  }
  function keepVerseTr(id) {
    var i, ok = false;
    id = String(id || "");
    for (i = 0; i < TRANSLATIONS.length; i++) if (TRANSLATIONS[i].id === id) ok = true;
    verseTr = ok ? id : "NKJV";
    try { localStorage.setItem("sn.verseTr", verseTr); } catch (e) {}
  }
  function yahwehText(s) {
    s = String(s || "");
    // 3050 is Yah. 3068 is Yahweh. The pair is Yah, Yahweh.
    s = s.replace(/(?:[Tt]he\s+)?(?:LORD|GOD|JEHOVAH|Jehovah|YAH)\s*<S>\s*3050\s*<\/S>/g, "Yah");
    s = s.replace(/(?:[Tt]he\s+)?(?:LORD|GOD|JEHOVAH|Jehovah)\s*<S>\s*3068\s*<\/S>/g, "Yahweh");
    s = s.replace(/<S\b[^>]*>[\s\S]*?<\/S>/gi, "");
    s = s.replace(/<\/?S\b[^>]*>/gi, "");
    s = s.replace(/\bYAH,\s+[Tt]he\s+LORD\b/g, "Yah, Yahweh");
    s = s.replace(/\bYAH\b/g, "Yah");
    s = s.replace(/\bthe LORD JEHOVAH\b/g, "Yah, Yahweh");
    s = s.replace(/\bYahweh JEHOVAH\b/g, "Yah, Yahweh");
    s = s.replace(/\b[Tt]he LORD GOD\b/g, "Yah, Yahweh");
    s = s.replace(/\bin GOD the LORD\b/g, "in Yah, Yahweh");
    s = s.replace(/\bJEHOVAH\b/g, "Yahweh");
    s = s.replace(/[Tt]he\s+LORD(?:'S|'s|\u2019s)\b/g, "Yahweh's");
    s = s.replace(/[Tt]he\s+GOD(?:'S|'s|\u2019s)\b/g, "Yahweh's");
    s = s.replace(/[Tt]he\s+LORD\b/g, "Yahweh");
    s = s.replace(/[Tt]he\s+GOD\b/g, "Yahweh");
    s = s.replace(/LORD(?:'S|'s|\u2019s)\b/g, "Yahweh's");
    s = s.replace(/GOD(?:'S|'s|\u2019s)\b/g, "Yahweh's");
    s = s.replace(/\bLORD\b/g, "Yahweh");
    s = s.replace(/\bGOD\b/g, "Yahweh");
    s = s.replace(/\b[Tt]he Yahweh's\b/g, "Yahweh's");
    s = s.replace(/\b[Tt]he Yahweh\b/g, "Yahweh");
    s = s.replace(/(?<!THE )Yahweh Yahweh\b/g, "Yah, Yahweh");
    s = s.replace(/\bYah Yahweh\b/g, "Yah, Yahweh");
    return s;
  }
  function versePlain(s) {
    return yahwehText(
      String(s || "")
        .replace(/<br\b[^>]*>|<\/(?:p|div|li|tr|h[1-6])>/gi, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;|\u00a0/g, " ")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
    ).replace(/\s+/g, " ").trim();
  }
  function applyLocalFormat(fresh, stored, trustWords) {
    var by = {}, i, n, t, out = [], html, plainFresh, plainStored;
    if (!stored || !stored.length) return fresh;
    for (i = 0; i < stored.length; i++) {
      n = stored[i].n;
      t = String(stored[i].t || "").trim();
      if (n && t && t !== "...") by[n] = t;
    }
    for (i = 0; i < fresh.length; i++) {
      n = fresh[i].n;
      html = by[n] || "";
      plainFresh = versePlain(fresh[i].t);
      plainStored = html ? versePlain(html) : "";
      if (html && plainStored && (trustWords || plainStored === plainFresh)) out.push({ n: n, t: yahwehText(html) });
      else out.push(fresh[i]);
    }
    return out;
  }
  function rowsOf(rows) {
    var chapter = [], i, row, n, t;
    if (!Array.isArray(rows)) rows = [];
    for (i = 0; i < rows.length; i++) {
      row = rows[i] || {};
      n = Number(row.verse);
      t = yahwehText(String(row.text || "").replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim());
      if (n && t) chapter.push({ n: n, t: t });
    }
    return chapter;
  }
  function fetchTrChapter(slug, num, chapter) {
    return fetch("/bible?tr=" + encodeURIComponent(slug) + "&book=" + num + "&chapter=" + chapter, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) && rows && Array.isArray(rows.verses)) rows = rows.verses;
        return rowsOf(rows);
      })
      .catch(function () { return []; });
  }
  function fetchEnoch(chapter) {
    return fetch("/extra-books/1enoch.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("no"); return r.json(); })
      .then(function (data) {
        var verses = (data && data.chapters && data.chapters[String(chapter)]) || [];
        var rows = [], i;
        for (i = 0; i < verses.length; i++) {
          if (String(verses[i] || "").trim()) rows.push({ verse: i + 1, text: verses[i] });
        }
        return rowsOf(rows);
      })
      .catch(function () { return []; });
  }
  function faceFor(chap) {
    if (chap && (chap.abbr === "1En" || chap.num === 91)) return { label: "1Enoch", alt: true };
    if (chap && chap.num > 66 && chap.num !== 90) return { label: "KJV " + chap.abbr, alt: true };
    return { label: "", alt: false };
  }
  function loadChapter(chap) {
    var slug = trSlug(verseTr || "NKJV");
    var num = chap && (chap.num || bookNum(chap.abbr));
    if (!chap || !num) return Promise.resolve([]);
    if (chap.abbr === "1En" || num === 91) return fetchEnoch(chap.ch);
    if (num > 66 && slug !== "KJV") {
      return fetchTrChapter(slug, num, chap.ch).then(function (rows) {
        if (rows.length) return rows;
        return fetchTrChapter("KJV", num, chap.ch);
      });
    }
    return fetchTrChapter(slug, num, chap.ch);
  }
  function loadVerses(done, chap) {
    chap = chap || viewChap;
    var num = chap && (chap.num || bookNum(chap.abbr));
    var key = cacheKey(chap);
    if (verseCache[key] && verseCache[key].length) {
      done(verseCache[key]);
      return;
    }
    function finish(lines) {
      if (lines && lines.length) verseCache[key] = lines;
      done(lines || []);
    }
    function freshLines(chapter) {
      var out = [], i, row;
      chapter = chapter || [];
      for (i = 0; i < chapter.length; i++) {
        row = chapter[i];
        out.push({ n: row.n, t: yahwehText(row.t) });
      }
      return out;
    }
    function pullLocal(qref) {
      if (!qref || !scripturesTopic()) return Promise.resolve([]);
      return loadEditedRows().then(function (rows) { return linesForLocal(rows, qref); });
    }
    function fromStore(chapter) {
      var fresh = freshLines(chapter);
      var chRef = "";
      var refHit = "";
      var orig;
      if (!fresh.length || !scripturesTopic()) {
        finish(fresh);
        return;
      }
      if (chap) chRef = chap.abbr + " " + chap.ch + ":" + fresh[0].n + "-" + fresh[fresh.length - 1].n;
      if (openRef && chap) {
        orig = String(openRef).trim().match(/^(\S+)\s+(\d+)/);
        if (orig && orig[1] === chap.abbr && Number(orig[2]) === chap.ch) refHit = openRef;
      }
      pullLocal(chRef).then(function (chapStored) {
        var merged = applyLocalFormat(fresh, chapStored, !!(chapStored && chapStored.exact));
        if (!refHit || refHit === chRef) {
          finish(merged);
          return;
        }
        pullLocal(refHit).then(function (refStored) {
          finish(applyLocalFormat(merged, refStored, !!(refStored && refStored.exact)));
        });
      });
    }
    if (!chap || !num) {
      fromStore(null);
      return;
    }
    loadChapter(chap).then(function (chapter) { fromStore(chapter); }).catch(function () { fromStore(null); });
  }
  function isSelOrAbove(t) {
    var p;
    if (!sel || !t) return false;
    if (sid(t.id) === sid(sel)) return true;
    p = find(visible(), sel) || find(topics, sel);
    while (p) {
      if (sid(p.id) === sid(t.id)) return true;
      p = parentTopic(p);
    }
    return false;
  }
  function pickTopic(t) {
    var id = sid(t.id);
    sel = sid(sel) === id ? null : id;
    paint();
  }
  function saveTopics() {
    fetch("/dotl/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topics: bySeq() })
    }).catch(function () {});
  }
  function loadTopics(done) {
    Promise.all([
      fetch("/dotl/topics?t=" + Date.now() + (/^\/admin(\/|$)/.test(location.pathname) ? "&env=admin" : ""), { cache: "no-store" }).then(function (r) { return r.json(); }),
      fetch("/dotl/topic-refs?t=" + Date.now() + (/^\/admin(\/|$)/.test(location.pathname) ? "&env=admin" : ""), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch("data/sections.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (pair) {
      var sections = pair[2];
      topics = pair[0] || [];
      if (Array.isArray(pair[1])) topicRefs = pair[1];
      else if (pair[1] && Array.isArray(pair[1].rows)) topicRefs = pair[1].rows;
      else topicRefs = [];
      if (!viewChap) {
        if (!sections || typeof sections !== "object" || Array.isArray(sections) || !applySection(sections[sid(rootId)])) {
          viewChap = firstMappedChap();
        }
      }
      if (typeof done === "function") done();
      else paint();
    }).catch(function (err) {
      var st = document.getElementById("status");
      if (st) st.textContent = String(err);
    });
  }
  function sameRef(a, b) {
    var pa, pb;
    a = String(a || "").trim();
    b = String(b || "").trim();
    if (!a || !b) return false;
    if (a === b) return true;
    pa = parseRefParts(a);
    pb = parseRefParts(b);
    return !!(pa && pb && pa.book === pb.book && pa.ch === pb.ch && pa.a === pb.a && pa.b === pb.b);
  }
  function saveTopicRefs(done) {
    fetch("/dotl/topic-refs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refs: topicRefs })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (done) done(d);
    }).catch(function () { if (done) done({ error: "Could not save." }); });
  }
  function deleteTopic(t) {
    var branch, gone, parent, i;
    if (!t || onLivePort()) return;
    if ((t.level || 1) < 2) return;
    branch = branchOf(t);
    if (!branch.length) return;
    gone = {};
    for (i = 0; i < branch.length; i++) gone[sid(branch[i].id)] = 1;
    parent = parentTopic(t);
    topics = bySeq().filter(function (x) { return !gone[sid(x.id)]; });
    topics.forEach(function (x, n) { x.seq = n + 1; });
    topicRefs = topicRefs.filter(function (r) { return !gone[sid(r.topic_id)]; });
    verseOpen = verseOpen.filter(function (id) { return !gone[sid(id)]; });
    if (sel && gone[sid(sel)]) sel = parent && (parent.level || 1) >= 2 ? sid(parent.id) : null;
    if (descOpen && gone[sid(descId)]) {
      descOpen = false;
      descId = "";
      var d = document.getElementById("tdesc");
      if (d) d.hidden = true;
    }
    if (refTopicId && gone[sid(refTopicId)]) refTopicId = "";
    if (openRef) openRef = "";
    saveTopicRefs(function () { saveTopics(); });
    paint();
  }
  function editOwnRef(topicId, oldLabel, newLabel) {
    var i, r, p;
    newLabel = String(newLabel || "").trim();
    if (!newLabel || newLabel === oldLabel) {
      paint();
      return;
    }
    p = parseRefParts(newLabel);
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topicId)) continue;
      if (!sameRef(r.ref, oldLabel) && String(r.ref || "").trim() !== oldLabel) continue;
      r.ref = newLabel;
      if (p) {
        r.from = p.a;
        r.to = p.b;
      }
      saveTopicRefs();
      paint();
      return;
    }
    topicRefs.push({
      topic_id: topicId,
      ref: newLabel,
      from: p ? p.a : 0,
      to: p ? p.b : 0
    });
    saveTopicRefs();
    paint();
  }
  function hideRhm() {
    var m = document.getElementById("sn-ref-menu");
    if (m) {
      m.hidden = true;
      m.classList.remove("ask");
    }
    pendingEdit = null;
    pendingDelete = null;
    pendingYes = null;
  }
  function showRhm(ev, title, onEdit, onDelete) {
    var m = document.getElementById("sn-ref-menu");
    var r, x, y, tit, del;
    if (!m) return;
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    pendingEdit = onEdit;
    pendingDelete = onDelete || null;
    pendingYes = null;
    m.classList.remove("ask");
    del = m.querySelector("[data-delete]");
    if (del) del.hidden = !onDelete;
    var yes = m.querySelector("[data-yes]");
    var no = m.querySelector("[data-no]");
    if (yes) yes.hidden = true;
    if (no) no.hidden = true;
    var edit = m.querySelector("[data-edit]");
    if (edit) edit.hidden = false;
    tit = m.querySelector(".sn-rhm-title");
    if (tit) tit.textContent = title || "Topic";
    rhmLock = Date.now() + 500;
    m.hidden = false;
    x = ev.clientX;
    y = ev.clientY;
    m.style.left = x + "px";
    m.style.top = y + "px";
    r = m.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) m.style.left = Math.max(8, window.innerWidth - r.width - 8) + "px";
    if (r.bottom > window.innerHeight - 8) m.style.top = Math.max(8, window.innerHeight - r.height - 8) + "px";
  }

  function ewFontZ() {
    var z = 1;
    try { z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ew-font")); } catch (e) {}
    if (!(z > 0)) z = 1;
    return z;
  }
  function fitHeadings(wrap, bar) {
    var fs, fs0, floor;
    if (!wrap || !bar) return;
    fs0 = Math.max(1, Math.round(13 * ewFontZ()));
    floor = Math.min(MIN_FS, fs0);
    for (fs = fs0; fs >= floor; fs--) {
      wrap.style.setProperty("--fs", fs + "px");
      if (bar.scrollWidth <= bar.clientWidth + 1) return fs;
    }
    wrap.style.setProperty("--fs", floor + "px");
    return floor;
  }

  function bookFull(abbr) {
    var i = CANON.indexOf(abbr);
    if (i >= 0 && i < BOOK_FULL.length) return BOOK_FULL[i];
    return abbr || "";
  }
  function verseHeading() {
    if (!viewChap) return "";
    return bookFull(viewChap.abbr) + " " + viewChap.ch;
  }
  function tellHeading() {
    var el = document.getElementById("verse-heading");
    if (el) el.textContent = verseHeading();
  }
  function placeHeading() {
    var el = document.getElementById("verse-heading");
    var wrap, viewW, mid, textW, left, site, frame, range, sr, fr;
    if (!el) return 20;
    el.textContent = verseHeading();
    el.style.width = "auto";
    el.style.left = "0px";
    wrap = document.getElementById("wrap");
    viewW = wrap ? wrap.clientWidth : window.innerWidth;
    mid = viewW / 2;
    try {
      site = window.parent && window.parent.document && window.parent.document.querySelector(".who .site");
      frame = window.frameElement;
      if (site && frame && site.ownerDocument) {
        range = site.ownerDocument.createRange();
        range.selectNodeContents(site);
        sr = range.getBoundingClientRect();
        fr = frame.getBoundingClientRect();
        mid = (sr.left + sr.right) / 2 - fr.left;
      }
    } catch (err) {}
    textW = el.offsetWidth;
    left = Math.round(mid - textW / 2);
    if (left < 8) left = 8;
    if (left + textW > viewW - 8) left = Math.max(8, Math.round(viewW - 8 - textW));
    el.style.left = left + "px";
    return Math.max(18, el.offsetHeight);
  }
  function clampVerseCol(top, innerH, natural, view, parented) {
    var bottom = Math.max(PAD, (view || 0) - PAD);
    var hi = natural;
    var lo = natural;
    if (innerH <= bottom) {
      if (natural < 0) hi = 0;
    } else {
      lo = bottom - innerH;
      if (parented && natural < 0) hi = 0;
      if (!parented) hi = Math.min(natural, 0);
      if (lo > hi) lo = hi;
    }
    if (top > hi) top = hi;
    if (top < lo) top = lo;
    return Math.round(top);
  }
  function fitCol(pane) {
    var i, el, y, bottom = 0;
    if (!pane) return;
    for (i = 0; i < pane.children.length; i++) {
      el = pane.children[i];
      y = (el._y || 0) + (el.offsetHeight || el._h || 0);
      if (y > bottom) bottom = y;
    }
    if (bottom > (pane._innerH || 0)) {
      pane._innerH = bottom;
      pane._h = bottom;
      pane.style.height = bottom + "px";
    }
  }
  function paint() {
    var board = document.getElementById("board");
    var st = document.getElementById("status");
    if (!board) return;
    if (!viewChap) viewChap = firstMappedChap();
    var chapNow = chapKey();
    if (chapNow !== verseChapKey) {
      verseChapKey = chapNow;
      tealFlip = {};
      verseOpen = [];
      liveOpen = {};
      refTopicId = "";
    }
    tellHeading();
    (function () {
      var oldCols = board.querySelectorAll(".tcol");
      var oi, oc, ok;
      for (oi = 0; oi < oldCols.length; oi++) {
        oc = oldCols[oi];
        ok = oc.getAttribute("data-col");
        if (ok && oc._y != null) colScroll[ok] = oc._y;
      }
    })();
    board.innerHTML = "";
    board.style.position = "relative";
    board.style.display = "block";
    bookOpen = false;
    var items = visible();
    var BOX_H = textSize("Ay").h;
    if (BOX_H < 8) BOX_H = 8;
    boxH = BOX_H;
    var showRefs = true;
    var showNums = true;
    function colNameW(list) {
      var w = 0;
      list.forEach(function (t) {
        var s = textSize(typeof t === "string" ? t : (t.title || ""));
        if (s.w > w) w = s.w;
      });
      return w < 8 ? 8 : w;
    }
    function colSpan(nameW) {
      var w = nameW;
      if (showNums) w += GAP_BTN + BOX_H;
      if (showRefs) w += GAP_BTN + BOX_H;
      return w;
    }
    function onLive() {
      if (String(location.hostname || "") === "builder.eternalwellspring.com") return false;
      var p = String(location.port || "");
      return p !== "8775" && p !== "8776" && p !== "8777" && p !== "8778" && p !== "8779";
    }
    function mkBtn(kind, label, open, onClick) {
      var c = document.createElement("button");
      var n = Number(label);
      var zero = n === 0;
      c.type = "button";
      c.className = "tbtn tbtn-" + kind + (open && !zero ? " open" : "") + (zero ? " off" : "");
      c.textContent = zero ? "" : String(label);
      if (zero) {
        c.disabled = true;
        return c;
      }
      c.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (onClick) onClick();
      });
      return c;
    }
    function box(t, live) {
      var b = document.createElement("button");
      var nFit = subN(t);
      var onPath = topicInChap(t) || isSelOrAbove(t);
      var name = document.createElement("span");
      var tealOpen = topicExpanded(t) && nFit > 0;
      b.type = "button";
      b.className = "tbox" + (onPath ? " stream" : "");
      b.dataset.id = sid(t.id);
      b.dataset.level = String(t.level || 1);
      b._boxH = Math.max(BOX_H, textSize(t.title || "").h);
      name.className = "tname";
      name.textContent = t.title || "";
      b.appendChild(name);
      var teal = null;
      if (showNums) {
        teal = mkBtn("teal", nFit, tealOpen && nFit > 0, function () { toggleTealPrune(t); });
        teal.dataset.id = sid(t.id);
        b._teal = teal;
      }
      var green = null;
      if (showRefs) {
        var nGreen = refsFor(t).length;
        green = mkBtn("green", nGreen, sid(refTopicId) === sid(t.id), function () { toggleGreenRefs(t); });
        green.dataset.id = sid(t.id);
        b._green = green;
      }
      function startEdit(ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        if (name.querySelector("textarea")) return;
        var inp = document.createElement("textarea");
        var done = false;
        var cancel = false;
        inp.rows = 1;
        inp.value = t.title || "";
        inp.style.cssText = "font:inherit;color:inherit;border:0;outline:1px solid #c5d0d4;padding:0;margin:0;width:100%;height:100%;background:#fff;box-sizing:border-box;resize:none;overflow:hidden;white-space:pre;line-height:inherit;display:block";
        name.textContent = "";
        name.appendChild(inp);
        function grow() {
          var h = Math.max(BOX_H, textSize(inp.value || " ").h);
          var prev = b._h || b._boxH || BOX_H;
          var delta = h - prev;
          b.style.height = h + "px";
          b._h = h;
          b._boxH = h;
          if (b._teal) b._teal.style.height = h + "px";
          if (b._green) b._green.style.height = h + "px";
          if (!delta || !b.parentNode) return;
          var i, n, y;
          for (i = 0; i < b.parentNode.children.length; i++) {
            n = b.parentNode.children[i];
            if (n === b || n === b._teal || n === b._green) continue;
            y = n._y;
            if (y == null || y <= b._y + 0.5) continue;
            n._y = y + delta;
            n.style.top = Math.round(n._y) + "px";
          }
          b.parentNode._innerH = (b.parentNode._innerH || b.parentNode._h || 0) + delta;
          b.parentNode._h = b.parentNode._innerH;
          b.parentNode.style.height = b.parentNode._h + "px";
        }
        inp.addEventListener("input", grow);
        inp.focus();
        inp.select();
        grow();
        function commit() {
          if (done || cancel) return;
          done = true;
          t.title = inp.value;
          paint();
          saveTopics();
        }
        inp.addEventListener("keydown", function (kev) {
          if (kev.key === "Enter") {
            var start, end;
            kev.preventDefault();
            kev.stopPropagation();
            if (kev.shiftKey) {
              start = inp.selectionStart;
              end = inp.selectionEnd;
              inp.value = inp.value.slice(0, start) + "\n" + inp.value.slice(end);
              inp.selectionStart = inp.selectionEnd = start + 1;
              grow();
              return;
            }
            inp.blur();
            return;
          }
          if (kev.key === "Escape") {
            kev.preventDefault();
            kev.stopPropagation();
            cancel = true;
            paint();
          }
        });
        inp.addEventListener("blur", commit);
        inp.addEventListener("click", function (cev) { cev.stopPropagation(); });
        inp.addEventListener("mousedown", function (mev) { mev.stopPropagation(); });
      }
      b.addEventListener("contextmenu", function (ev) {
        showRhm(ev, "Topic", function () { startEdit(); }, onLive() ? null : function () { deleteTopic(t); });
      });
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (name.querySelector("textarea")) return;
        armDesc(t);
        if (isSelOrAbove(t)) {
          placePop();
          return;
        }
        if (!showNums) openLiveBranch(t);
        else pickTopic(t);
      });
      board.appendChild(b);
      if (teal) board.appendChild(teal);
      if (green) board.appendChild(green);
      return b;
    }
    function paintRefName(name, label) {
      var m = String(label || "").match(/^([\s\S]*?)(\s+\([^)]*\)(?:\s+\([^)]*\))*)$/);
      var re, mm, iel;
      name.textContent = "";
      if (refCite(label) !== String(label || "")) {
        name.textContent = refCite(label);
        return;
      }
      if (!m) {
        name.textContent = label;
        return;
      }
      name.appendChild(document.createTextNode(m[1]));
      re = /\s+(\([^)]*\))/g;
      while ((mm = re.exec(m[2]))) {
        iel = document.createElement("i");
        iel.style.fontStyle = "italic";
        iel.textContent = " " + mm[1];
        name.appendChild(iel);
      }
    }
    function refBox(label, col, topic) {
      var b = document.createElement("button");
      var name = document.createElement("span");
      var ownerId = topic ? sid(topic.id) : "";
      b.type = "button";
      b.className = "tbox" + (refIsChap(label) ? " hit" : "") + ((sameRef(openRef, label) || sameRef(label, selChapRef)) ? " on" : "");
      b.dataset.ref = label;
      name.className = "tname";
      paintRefName(name, label);
      b.appendChild(name);
      function startRefEdit(ev) {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        if (name.querySelector("input")) return;
        var inp = document.createElement("input");
        inp.type = "text";
        inp.value = label;
        inp.style.cssText = "font:inherit;color:inherit;border:0;outline:1px solid #c5d0d4;padding:0;margin:0;width:100%;background:#fff;box-sizing:border-box";
        name.textContent = "";
        name.appendChild(inp);
        inp.focus();
        inp.select();
        function commit() {
          if (!inp.parentNode) return;
          editOwnRef(ownerId, label, inp.value);
        }
        inp.addEventListener("keydown", function (kev) {
          if (kev.key === "Enter") { kev.preventDefault(); commit(); }
          if (kev.key === "Escape") { kev.preventDefault(); paint(); }
        });
        inp.addEventListener("blur", commit);
        inp.addEventListener("click", function (cev) { cev.stopPropagation(); });
        inp.addEventListener("mousedown", function (mev) { mev.stopPropagation(); });
      }
      b.addEventListener("contextmenu", function (ev) {
        showRhm(ev, "Ref", function () { startRefEdit(); });
      });
      b.addEventListener("click", function (ev) {
        var p;
        ev.preventDefault();
        ev.stopPropagation();
        if (name.querySelector("input")) return;
        p = parseRefParts(label);
        if (!p) return;
        openRef = label;
        paint();
      });
      board.appendChild(b);
      return b;
    }
    function put(el, x, y, colW, h) {
      el.style.position = "absolute";
      el.style.left = Math.round(x) + "px";
      el.style.top = Math.round(y) + "px";
      el.style.width = colW + "px";
      if (h) el.style.height = h + "px";
      el.style.margin = "0";
      el._x = x;
      el._y = y;
      el._w = colW;
      el._h = h || BOX_H;
      if (el._teal) {
        put(el._teal, x + colW + GAP_BTN, y, BOX_H, h || BOX_H);
      }
      if (el._green) {
        put(el._green, x + colW + GAP_BTN + BOX_H + GAP_BTN, y, BOX_H, h || BOX_H);
      }
    }
    function boardY(el) {
      if (!el) return 0;
      var pane = el.parentNode;
      if (!pane || String(pane.className || "").indexOf("tcol") < 0) return el._y || 0;
      return (pane._top || 0) + (el._y || 0) - (pane.scrollTop || 0);
    }
    function boardX(el) {
      if (!el) return 0;
      var pane = el.parentNode;
      if (!pane || String(pane.className || "").indexOf("tcol") < 0) return el._x || 0;
      return (pane._x || 0) + (el._x || 0);
    }
    function layoutCol(els, x, nameW, parent, minTop, noBtns, colKey) {
      if (!els || !els.length) return null;
      var IND = Math.round(textSize("xx").w);
      var maxInd = 0, i, lv, ind, hitAt = 0, y0, paneW, innerH, paneH, pane, y;
      if (!noBtns) {
        for (i = 0; i < els.length; i++) {
          lv = Math.max(1, Number(els[i].dataset.level) || 1);
          ind = (lv - 1) * IND;
          if (ind > maxInd) maxInd = ind;
        }
      } else {
        for (i = 0; i < els.length; i++) {
          if (refIsChap(els[i].dataset.ref)) { hitAt = i; break; }
        }
      }
      paneW = (noBtns ? nameW : colSpan(nameW)) + maxInd;
      innerH = 0;
      for (i = 0; i < els.length; i++) innerH += (els[i]._boxH || BOX_H);
      if (els.length) innerH += Math.max(0, els.length - 1) * GAP_Y;
      if (parent && noBtns) {
        y0 = boardY(parent) - hitAt * (BOX_H + GAP_Y);
      } else if (parent) {
        y0 = boardY(parent) + ((parent._h || BOX_H) / 2) - innerH / 2;
      } else {
        y0 = 0;
      }
      if (!(parent && noBtns) && y0 < 0) y0 = 0;
      y0 = Math.round(y0);
      var natural = y0;
      var view = (chart && chart.clientHeight) ? chart.clientHeight : viewH;
      if (colKey && colScroll[colKey] != null) y0 = clampVerseCol(colScroll[colKey], innerH, natural, view, !!(parent && noBtns));
      paneH = Math.max(innerH, 8);
      pane = document.createElement("div");
      pane.className = "tcol";
      if (colKey) pane.setAttribute("data-col", colKey);
      board.appendChild(pane);
      pane.style.left = Math.round(x) + "px";
      pane.style.top = y0 + "px";
      pane.style.width = paneW + "px";
      pane.style.height = paneH + "px";
      pane._top = y0;
      pane._h = paneH;
      pane._x = x;
      pane._w = paneW;
      pane._y = y0;
      pane._innerH = innerH;
      pane._natural = natural;
      pane._parented = !!(parent && noBtns);
      pane._viewH = view;
      y = 0;
      for (i = 0; i < els.length; i++) {
        pane.appendChild(els[i]);
        if (els[i]._teal) pane.appendChild(els[i]._teal);
        if (els[i]._green) pane.appendChild(els[i]._green);
        lv = Math.max(1, Number(els[i].dataset.level) || 1);
        ind = noBtns ? 0 : (lv - 1) * IND;
        var rowH = els[i]._boxH || BOX_H;
        put(els[i], ind, y, nameW, rowH);
        y += rowH + GAP_Y;
      }
      pane._boxes = els;
      return pane;
    }
    function pathChildEl(item, prevBoxes) {
      var i, t, p;
      if (!item || !prevBoxes) return null;
      for (i = 0; i < prevBoxes.length; i++) {
        t = find(topics, prevBoxes[i].dataset.id);
        p = t ? parentTopic(t) : null;
        if (p && sid(p.id) === sid(item.id)) return prevBoxes[i];
      }
      return null;
    }
    function layoutLevelColumn(list, x, paneW, prevBoxes, minTop, clamp, asBlock) {
      if (!list || !list.length) return null;
      var botIds = {}, i, j, t, p, pid, map = {}, byParent = [], g, h, y0, parentEl, maxBot, availH, pane, paneTop, paneH, minY, maxY, topicEl, refs, refsH, ry, k, re, wRef, wTop, gapG, isBotCol;
      bottomsForSelRef().forEach(function (b) { botIds[sid(b.id)] = 1; });
      wTop = colNameW(list);
      wRef = 0;
      isBotCol = false;
      for (i = 0; i < list.length; i++) {
        if (!botIds[sid(list[i].id)]) continue;
        isBotCol = true;
      }
      if (!paneW) paneW = wTop;
      for (i = 0; i < list.length; i++) {
        t = list[i];
        p = parentTopic(t);
        pid = p ? sid(p.id) : "_";
        if (!map[pid]) {
          map[pid] = { p: p, items: [] };
          byParent.push(map[pid]);
        }
        map[pid].items.push(t);
      }
      byParent.sort(function (a, b) {
        return (a.items[0].seq || 0) - (b.items[0].seq || 0);
      });
      maxBot = viewH - PAD;
      if (minTop == null) minTop = band;
      availH = Math.max(80, maxBot - minTop);
      gapG = GAP_Y * 2;
      function itemRefs(row) {
        return [];
      }
      function itemRefsH(row) {
        var rf = itemRefs(row);
        if (!rf.length) return 0;
        return rf.length * BOX_H + Math.max(0, rf.length - 1) * GAP_Y;
      }
      function anchorRefIndex(refs) {
        var k, p;
        if (!refs || !refs.length) return 0;
        if (selVs && viewChap) {
          for (k = 0; k < refs.length; k++) {
            p = parseRefParts(refs[k]);
            if (p && p.book === viewChap.abbr && p.ch === viewChap.ch && selVs >= p.a && selVs <= p.b) return k;
          }
        }
        for (k = 0; k < refs.length; k++) {
          if (refIsChap(refs[k])) return k;
        }
        return 0;
      }
      function itemY(grp, jj) {
        if (grp.ys && grp.ys[jj] != null) return grp.ys[jj];
        return grp.y + jj * (BOX_H + GAP_Y);
      }
      function refSpan(grp) {
        var top = Infinity, bot = -Infinity, ty, rh, jj, row, rf, anc, stepY;
        stepY = BOX_H + GAP_Y;
        for (jj = 0; jj < grp.items.length; jj++) {
          row = grp.items[jj];
          rf = itemRefs(row);
          if (!rf.length) continue;
          ty = itemY(grp, jj);
          anc = anchorRefIndex(rf);
          rh = itemRefsH(row);
          if (ty - anc * stepY < top) top = ty - anc * stepY;
          if (ty - anc * stepY + rh > bot) bot = ty - anc * stepY + rh;
        }
        return { top: top, bot: bot };
      }
      g = [{ items: list, h: 0, y: minTop, p: null }];
      (function () {
        var stepY = BOX_H + GAP_Y;
        var onP = pathIds();
        var ys = [], onIdx = [], j2, shift, midI;
        for (j2 = 0; j2 < list.length; j2++) {
          ys.push(j2 * stepY);
          if (onP[sid(list[j2].id)]) onIdx.push(j2);
        }
        if (onIdx.length) {
          midI = onIdx[Math.floor((onIdx.length - 1) / 2)];
          shift = minTop - ys[midI];
          for (j2 = 0; j2 < ys.length; j2++) ys[j2] = Math.round(ys[j2] + shift);
        } else {
          for (j2 = 0; j2 < ys.length; j2++) ys[j2] = Math.round(minTop + j2 * stepY);
        }
        g[0].ys = ys;
        g[0].y = ys[0];
        g[0].h = ys[ys.length - 1] + BOX_H - ys[0];
      })();
      minY = g.length ? g[0].y : minTop;
      maxY = minY;
      for (i = 0; i < g.length; i++) {
        maxY = Math.max(maxY, g[i].y + g[i].h);
        if (g[i].ys) {
          for (j = 0; j < g[i].ys.length; j++) {
            if (g[i].ys[j] < minY) minY = g[i].ys[j];
            if (g[i].ys[j] + BOX_H > maxY) maxY = g[i].ys[j] + BOX_H;
          }
        }
        var spanR = refSpan(g[i]);
        if (spanR.top < Infinity && spanR.top < minY) minY = spanR.top;
        if (spanR.bot > -Infinity) maxY = Math.max(maxY, spanR.bot);
      }
      paneTop = Math.min(minTop, minY);
      paneH = Math.max(maxBot, maxY) - paneTop;
      pane = document.createElement("div");
      pane.className = "tcol";
      board.appendChild(pane);
      pane.style.left = Math.round(x) + "px";
      pane.style.top = paneTop + "px";
      pane.style.width = paneW + "px";
      pane.style.height = paneH + "px";
      pane._top = paneTop;
      pane._h = paneH;
      pane._x = x;
      pane._w = paneW;
      pane._y = paneTop;
      pane._boxes = [];
      for (i = 0; i < g.length; i++) {
        y0 = g[i].y;
        for (j = 0; j < g[i].items.length; j++) {
          t = g[i].items[j];
          refs = itemRefs(t);
          y0 = itemY(g[i], j);
          topicEl = box(t);
          pane.appendChild(topicEl);
          put(topicEl, wRef ? wRef + GAP_X : 0, y0 - paneTop, wTop, BOX_H);
          pane._boxes.push(topicEl);
          topicEl._refs = [];
          var anc = anchorRefIndex(refs);
          for (k = 0; k < refs.length; k++) {
            re = refBox(refs[k], pathBorder(t), t);
            pane.appendChild(re);
            put(re, 0, y0 - paneTop + (k - anc) * (BOX_H + GAP_Y), wRef, BOX_H);
            topicEl._refs.push(re);
          }
        }
      }
      return pane;
    }
    function drawPathLines() {
      var old = board.querySelector("svg.tpath");
      var svg, ns, i, a, b, t, p, c, col, lane, x1, y1, x2, y2, xBus, d, path, seen, key, nBot;
      if (old && old.parentNode) old.parentNode.removeChild(old);
      ns = "http://www.w3.org/2000/svg";
      svg = document.createElementNS(ns, "svg");
      svg.setAttribute("class", "tpath");
      svg.style.width = board.style.width || "100%";
      svg.style.height = board.style.height || "100%";
      svg.setAttribute("width", board.offsetWidth || 0);
      svg.setAttribute("height", board.offsetHeight || 0);
      seen = {};
      var byDest = {}, pid, dest, grey, colr, ei, e, nDest, dkeys;
      function addPath(x1, y1, xBus, x2, y2, col, thick) {
        var d = "M " + Math.round(x1) + " " + Math.round(y1) +
          " L " + xBus + " " + Math.round(y1) +
          " L " + xBus + " " + Math.round(y2) +
          " L " + Math.round(x2) + " " + Math.round(y2);
        var path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        path.style.stroke = col;
        path.style.strokeWidth = thick;
        svg.appendChild(path);
      }
      if (selRefEl) {
        var rel = bottomsForSelRef();
        for (i = 0; i < rel.length; i++) {
          b = findBox(topicEls, rel[i].id);
          if (!b) continue;
          c = colorsThrough(rel[i]);
          col = (c.length === 1) ? PATH_COLORS[c[0] % PATH_COLORS.length] : PATH_COLORS[i % PATH_COLORS.length];
          addPath(
            boardX(selRefEl) + (selRefEl._w || 0),
            boardY(selRefEl) + BOX_H / 2,
            Math.round((boardX(selRefEl) + (selRefEl._w || 0) + boardX(b)) / 2),
            boardX(b),
            boardY(b) + BOX_H / 2,
            col,
            "2px"
          );
        }
      }
      for (i = 0; i < topicEls.length; i++) {
        a = topicEls[i];
        t = find(topics, a.dataset.id);
        if (!t) continue;
        c = colorsThrough(t);
        p = parentTopic(t);
        if (!p || (p.level || 1) <= 1) continue;
        b = findBox(topicEls, p.id);
        if (!b) continue;
        key = sid(t.id) + ">" + sid(p.id);
        if (seen[key]) continue;
        seen[key] = 1;
        pid = sid(p.id);
        if (!byDest[pid]) byDest[pid] = { b: b, edges: [] };
        byDest[pid].edges.push({
          a: a,
          x1: boardX(a) + (a._w || 0),
          y1: boardY(a) + BOX_H / 2,
          col: (c.length === 1) ? PATH_COLORS[c[0] % PATH_COLORS.length] : (c.length >= 2 ? JOIN_LINE : ""),
          colored: c.length === 1,
          joined: c.length >= 2
        });
      }
      dkeys = Object.keys(byDest);
      dkeys.sort(function (id1, id2) {
        return boardY(byDest[id1].b) - boardY(byDest[id2].b);
      });
      var pairs = {}, pk, plist, pi, coloredIds, greyIds, nC;
      for (i = 0; i < dkeys.length; i++) {
        dest = byDest[dkeys[i]];
        pk = Math.round(dest.edges[0].x1) + ">" + Math.round(boardX(dest.b));
        if (!pairs[pk]) pairs[pk] = [];
        pairs[pk].push(dkeys[i]);
      }
      for (pk in pairs) {
        if (!pairs.hasOwnProperty(pk)) continue;
        plist = pairs[pk];
        coloredIds = [];
        greyIds = [];
        for (pi = 0; pi < plist.length; pi++) {
          dest = byDest[plist[pi]];
          var hasC = false;
          for (ei = 0; ei < dest.edges.length; ei++) {
            if (dest.edges[ei].colored || dest.edges[ei].joined) hasC = true;
          }
          if (hasC) coloredIds.push(plist[pi]);
          else greyIds.push(plist[pi]);
        }
        nC = coloredIds.length;
        function busX(dest, slot, slots) {
          var x1 = dest.edges[0].x1;
          var x2 = boardX(dest.b);
          var span = Math.max(8, x2 - x1);
          var xBus = Math.round(x1 + span * slot / (slots + 1));
          if (xBus < x1 + 3) xBus = x1 + 3;
          if (xBus > x2 - 3) xBus = x2 - 3;
          return xBus;
        }
        function paintDest(dest, xBus) {
          var y2 = boardY(dest.b) + BOX_H / 2;
          var x2 = boardX(dest.b);
          grey = [];
          colr = [];
          var joinE = [];
          for (ei = 0; ei < dest.edges.length; ei++) {
            e = dest.edges[ei];
            if (e.colored) colr.push(e);
            else if (e.joined) joinE.push(e);
            else grey.push(e);
          }
          function stroke(d, col, thick) {
            var path = document.createElementNS(ns, "path");
            path.setAttribute("d", d);
            path.style.stroke = col;
            path.style.strokeWidth = thick;
            svg.appendChild(path);
          }
          function hSeg(x1, y, x2, col, thick) {
            stroke("M " + Math.round(x1) + " " + Math.round(y) + " L " + Math.round(x2) + " " + Math.round(y), col, thick);
          }
          function vSeg(x, y1, y2b, col, thick) {
            if (Math.round(y1) === Math.round(y2b)) return;
            stroke("M " + Math.round(x) + " " + Math.round(y1) + " L " + Math.round(x) + " " + Math.round(y2b), col, thick);
          }
          function between(a, b, m) {
            return (m - a) * (m - b) <= 0;
          }
          function firstMeet(y1, yDest, ys) {
            var i, y, d, best = null, bestD;
            for (i = 0; i < ys.length; i++) {
              y = ys[i];
              if (Math.round(y) === Math.round(y1)) continue;
              if (!between(y1, yDest, y)) continue;
              d = Math.abs(y - y1);
              if (best == null || d < bestD) {
                best = y;
                bestD = d;
              }
            }
            return best;
          }
          for (ei = 0; ei < grey.length; ei++) {
            e = grey[ei];
            addPath(e.x1, e.y1, xBus, x2, y2, "#c5d0d4", "1px");
          }
          for (ei = 0; ei < joinE.length; ei++) {
            e = joinE[ei];
            addPath(e.x1, e.y1, xBus, x2, y2, JOIN_LINE, "2px");
          }
          var meetYs = [];
          for (ei = 0; ei < colr.length; ei++) meetYs.push(colr[ei].y1);
          for (ei = 0; ei < joinE.length; ei++) meetYs.push(joinE[ei].y1);
          for (ei = 0; ei < colr.length; ei++) {
            e = colr[ei];
            var meet = firstMeet(e.y1, y2, meetYs);
            hSeg(e.x1, e.y1, xBus, e.col, "2px");
            if (meet == null) {
              vSeg(xBus, e.y1, y2, e.col, "2px");
              hSeg(xBus, y2, x2, e.col, "2px");
            } else {
              vSeg(xBus, e.y1, meet, e.col, "2px");
              vSeg(xBus, meet, y2, JOIN_LINE, "2px");
              hSeg(xBus, y2, x2, JOIN_LINE, "2px");
            }
          }
        }
        for (pi = 0; pi < coloredIds.length; pi++) {
          dest = byDest[coloredIds[pi]];
          paintDest(dest, busX(dest, pi + 1, nC));
        }
        for (pi = 0; pi < greyIds.length; pi++) {
          dest = byDest[greyIds[pi]];
          paintDest(dest, busX(dest, nC ? 0.5 : 1, nC ? nC : 1));
        }
      }
      board.appendChild(svg);
    }
    function centerHits(boxEl, prefer) {
      var hits = boxEl.querySelectorAll(prefer ? "p.on" : "p.hit");
      var first, last, top, bot, mid, h, scroll, padEl, old;
      if (!hits.length) hits = boxEl.querySelectorAll("p.hit");
      if (!hits.length) return;
      old = boxEl.querySelector(".tverse-pad");
      padEl = old || document.createElement("div");
      if (!old) {
        padEl.className = "tverse-pad";
        boxEl.appendChild(padEl);
      }
      padEl.style.height = Math.max(0, Math.round(boxEl.clientHeight * 0.45)) + "px";
      first = hits[0];
      last = hits[hits.length - 1];
      top = first.offsetTop;
      bot = last.offsetTop + last.offsetHeight;
      mid = (top + bot) / 2;
      h = boxEl.clientHeight;
      scroll = Math.round(mid - h / 2);
      if (scroll > top) scroll = top;
      if (scroll < 0) scroll = 0;
      boxEl.scrollTop = scroll;
    }
    function closePickers() {
      var root = wrap || board || document;
      var bl = root.querySelector(".ew-book-list");
      var cg = root.querySelector(".ew-ch-grid");
      var lists = root.querySelectorAll(".ew-tr-list");
      var nows = root.querySelectorAll(".ew-tr-pick .ew-tr-now");
      var i;
      if (bl) bl.hidden = true;
      if (cg) cg.hidden = true;
      for (i = 0; i < lists.length; i++) lists[i].hidden = true;
      for (i = 0; i < nows.length; i++) nows[i].setAttribute("aria-expanded", "false");
      bookOpen = false;
      chapOpen = false;
    }

    var wrap = document.getElementById("wrap");
    var chart = document.getElementById("chart");
    var viewH = wrap ? wrap.clientHeight : 0;
    var viewW = wrap ? wrap.clientWidth : 800;
    var vsW0 = userSize > 0 ? userSize : 280;
    var maxW = Math.max(200, viewW - PAD * 2 - 80);
    if (vsW0 > maxW) vsW0 = maxW;
    if (vsW0 < 200) vsW0 = 200;
    var headH = placeHeading();
    var boxTop = headH + 2;
    var chartTop = boxTop;
    var band = PAD;
    var vsH = Math.max(160, viewH - boxTop - PAD);
    var leftKey = chapKey() + "|" + (verseTr || "") + "|" + (chapFilter ? "1" : "0") + "|" + String(selVs || 0) + "|" + String(vsH);
    var oldVs = wrap ? wrap.querySelector(".tverse-wrap.chap-vs") : null;
    var keepLeft = !!(oldVs && leftPaintKey === leftKey && oldVs.querySelector(".tverses p"));
    var versesWrap;
    var vsW;
    if (keepLeft) {
      versesWrap = oldVs;
      vsW = oldVs.offsetWidth || vsW0;
      headH = placeHeading();
      boxTop = headH + 2;
      chartTop = boxTop;
      vsH = Math.max(160, viewH - boxTop - PAD);
      put(versesWrap, PAD, boxTop, vsW, vsH);
      versesWrap.style.height = vsH + "px";
      versesWrap.style.zIndex = "50";
      if (chart) {
        chart.style.left = (PAD + vsW + GAP_X) + "px";
        chart.style.top = chartTop + "px";
        chart.style.right = "0";
        chart.style.bottom = "0";
      }
    } else {
    versesWrap = document.createElement("div");
    versesWrap.className = "tverse-wrap chap-vs";
    if (oldVs && oldVs.parentNode) oldVs.parentNode.removeChild(oldVs);
    if (wrap) wrap.appendChild(versesWrap);
    else board.appendChild(versesWrap);
    put(versesWrap, PAD, boxTop, vsW0, vsH);
    versesWrap.style.height = vsH + "px";
    versesWrap.style.zIndex = "50";
    if (chart) {
      chart.style.left = (PAD + vsW0 + GAP_X) + "px";
      chart.style.top = chartTop + "px";
      chart.style.right = "0";
      chart.style.bottom = "0";
    }

    var bar = document.createElement("div");
    bar.className = "tverse-bar";
    bar.addEventListener("click", function (ev) { ev.stopPropagation(); });
    var left = document.createElement("div");
    left.className = "tverse-bar-left";
    var maps = bookCols(!chapFilter);
    var bookPick = document.createElement("div");
    bookPick.className = "ew-book-pick";
    var bookBtn = document.createElement("button");
    bookBtn.type = "button";
    bookBtn.className = "ew-tr-now ew-chap-btn";
    bookBtn.textContent = viewChap.abbr;
    var bookList = document.createElement("div");
    bookList.className = "ew-book-list";
    bookList.hidden = true;
    function fillBookCol(title, list) {
      var col = document.createElement("div");
      col.className = "ew-book-col";
      var head = document.createElement("div");
      head.className = "ew-book-head";
      head.textContent = title;
      col.appendChild(head);
      list.forEach(function (b) {
        var row = document.createElement("div");
        var cls = [];
        row.setAttribute("data-book", b);
        if (viewChap.abbr === b) cls.push("on");
        if (!chapFilter && maps.by[b]) cls.push("has-topic");
        row.className = cls.join(" ");
        row.textContent = b;
        row.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var chs = Object.keys(maps.by[b] || {}).map(Number).sort(function (a, c) { return a - c; });
          wantChapOpen = true;
          chapOpen = true;
          setChap(b, chapFilter ? (chs[0] || 1) : 1);
        });
        col.appendChild(row);
      });
      return col;
    }
    bookList.appendChild(fillBookCol("OT", maps.ot));
    bookList.appendChild(fillBookCol("NT", maps.nt));
    function placePicker(list, btn) {
      var r;
      if (!list || !btn || list.hidden) return;
      r = btn.getBoundingClientRect();
      list.style.position = "fixed";
      list.style.left = Math.round(r.left) + "px";
      list.style.top = Math.round(r.bottom + 2) + "px";
      list.style.zIndex = "400";
    }
    bookBtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var open = bookList.hidden;
      closePickers();
      bookList.hidden = !open;
      bookOpen = !open;
      placePicker(bookList, bookBtn);
    });
    bookPick.appendChild(bookBtn);
    bookPick.appendChild(bookList);

    var chPick = document.createElement("div");
    chPick.className = "ew-ch-pick";
    var chBtn = document.createElement("button");
    chBtn.type = "button";
    chBtn.className = "ew-tr-now ew-chap-btn";
    chBtn.textContent = String(viewChap.ch);
    var chGrid = document.createElement("div");
    chGrid.className = "ew-ch-grid";
    chGrid.hidden = true;
    var chs, n, maxCh;
    if (chapFilter) {
      chs = Object.keys(maps.by[viewChap.abbr] || {}).map(Number).sort(function (a, c) { return a - c; });
    } else {
      maxCh = chCount(viewChap.num);
      chs = [];
      for (n = 1; n <= maxCh; n++) chs.push(n);
    }
    chs.forEach(function (n) {
      var cell = document.createElement("div");
      var cls = [];
      cell.setAttribute("data-ch", String(n));
      if (n === viewChap.ch) cls.push("on");
      if (!chapFilter && maps.by[viewChap.abbr] && maps.by[viewChap.abbr][n]) cls.push("has-topic");
      cell.className = cls.join(" ");
      cell.textContent = String(n);
      cell.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        wantChapOpen = false;
        chapOpen = false;
        setChap(viewChap.abbr, n);
      });
      chGrid.appendChild(cell);
    });
    chBtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var open = chGrid.hidden;
      closePickers();
      chGrid.hidden = !open;
      chapOpen = !open;
      placePicker(chGrid, chBtn);
    });
    chPick.appendChild(chBtn);
    chPick.appendChild(chGrid);
    if (wantChapOpen) {
      wantChapOpen = false;
      chapOpen = true;
    }
    chGrid.hidden = !chapOpen;
    if (chapOpen) {
      bookList.hidden = true;
      bookOpen = false;
      placePicker(chGrid, chBtn);
    }

    var mode = document.createElement("button");
    mode.type = "button";
    mode.className = "ew-chap-mode" + (chapFilter ? " filter-on" : " all-on");
    var allLab = document.createElement("span");
    allLab.className = "ew-mode-all";
    allLab.textContent = "All";
    var slash = document.createElement("span");
    slash.className = "ew-mode-slash";
    slash.textContent = "/";
    var filterLab = document.createElement("span");
    filterLab.className = "ew-mode-filter";
    filterLab.textContent = "Filter";
    mode.appendChild(allLab);
    mode.appendChild(slash);
    mode.appendChild(filterLab);
    mode.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      setFilter(!chapFilter);
    });

    var nav = document.createElement("div");
    nav.className = "tverse-nav";
    var prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "ew-ch-prev";
    prevBtn.setAttribute("aria-label", "Previous chapter");
    prevBtn.innerHTML = '<span class="ew-ch-arrow">&lt;</span><span class="page-nav-tip">Previous chapter</span>';
    var mapped = mappedChapList();
    var atMap = chapIndex(mapped);
    var iCan = CANON.indexOf(viewChap.abbr);
    if (chapFilter) prevBtn.disabled = !mapped.length || atMap <= 0;
    else prevBtn.disabled = viewChap.ch <= 1 && (iCan <= 0 || iCan >= CANON_N);
    prevBtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      shiftChap(-1);
    });
    var nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "ew-ch-next";
    nextBtn.setAttribute("aria-label", "Next chapter");
    nextBtn.innerHTML = '<span class="ew-ch-arrow">&gt;</span><span class="page-nav-tip">Next chapter</span>';
    if (chapFilter) nextBtn.disabled = !mapped.length || atMap < 0 || atMap >= mapped.length - 1;
    else nextBtn.disabled = (iCan < 0 || iCan >= CANON_N - 1) && viewChap.ch >= chCount(viewChap.num);
    nextBtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      shiftChap(1);
    });
    nav.appendChild(mode);
    nav.appendChild(prevBtn);
    nav.appendChild(bookPick);
    nav.appendChild(chPick);
    left.appendChild(nav);

    var right = document.createElement("div");
    right.className = "tverse-bar-right";
    var pick = document.createElement("div");
    var face = faceFor(viewChap);
    pick.className = "ew-tr-pick ew-ch-tr" + (face.alt || (verseTr || "NKJV") !== "NKJV" ? " on" : "");
    var trNow = document.createElement("button");
    trNow.type = "button";
    trNow.className = "ew-tr-now";
    trNow.setAttribute("aria-haspopup", "listbox");
    trNow.setAttribute("aria-expanded", "false");
    trNow.textContent = face.alt ? face.label : (verseTr || "NKJV");
    var trList = document.createElement("div");
    trList.className = "ew-tr-list";
    trList.setAttribute("role", "listbox");
    trList.hidden = true;
    var trs = TRANSLATIONS.slice().sort(function (a, b) {
      return String(a.label || a.id).localeCompare(String(b.label || b.id));
    });
    trs.forEach(function (tr) {
      var trow = document.createElement("div");
      trow.setAttribute("role", "option");
      trow.setAttribute("data-tr", tr.id);
      trow.className = verseTr === tr.id ? "on" : "";
      var tcode = document.createElement("span");
      tcode.className = "ew-tr-code";
      tcode.textContent = tr.label;
      var tyear = document.createElement("span");
      tyear.className = "ew-tr-year";
      tyear.textContent = tr.year || "";
      trow.appendChild(tcode);
      trow.appendChild(tyear);
      trow.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        keepVerseTr(this.getAttribute("data-tr"));
        saveSection();
        paint();
      });
      trList.appendChild(trow);
    });
    trNow.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var open = trList.hidden;
      closePickers();
      trList.hidden = !open;
      trNow.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        trList.style.maxHeight = "none";
        trList.style.overflowY = "visible";
        var need = trList.scrollHeight;
        var boxR = versesWrap.getBoundingClientRect();
        var room = Math.floor(boxR.bottom - trList.getBoundingClientRect().top - 4);
        if (need > room && room > 40) {
          trList.style.maxHeight = room + "px";
          trList.style.overflowY = "auto";
        }
      }
    });
    pick.appendChild(trNow);
    pick.appendChild(trList);
    right.appendChild(pick);
    right.appendChild(nextBtn);
    bar.appendChild(left);
    bar.appendChild(right);
    versesWrap.appendChild(bar);
    var fs = Math.max(1, Math.round(13 * ewFontZ()));
    var need;
    versesWrap.style.setProperty("--fs", fs + "px");
    need = Math.ceil(bar.scrollWidth + 8);
    while (need > maxW && fs > MIN_FS) {
      fs -= 1;
      versesWrap.style.setProperty("--fs", fs + "px");
      need = Math.ceil(bar.scrollWidth + 8);
    }
    if (need < 200) need = 200;
    vsW = userSize > 0 ? Math.max(userSize, need) : need;
    if (vsW > maxW) vsW = maxW;
    headH = placeHeading();
    boxTop = headH + 2;
    chartTop = boxTop;
    vsH = Math.max(160, viewH - boxTop - PAD);
    put(versesWrap, PAD, boxTop, vsW, vsH);
    versesWrap.style.height = vsH + "px";
    if (chart) {
      chart.style.left = (PAD + vsW + GAP_X) + "px";
      chart.style.top = chartTop + "px";
      chart.style.right = "0";
      chart.style.bottom = "0";
    }
    var sizeGrip = document.createElement("div");
    sizeGrip.className = "tverse-size";
    sizeGrip.addEventListener("mousedown", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var startX = ev.clientX;
      var startW = versesWrap.offsetWidth;
      var viewMax = wrap ? Math.max(need, wrap.clientWidth - PAD * 2 - 80) : startW;
      function move(e) {
        var w = startW + (e.clientX - startX);
        if (w > viewMax) w = viewMax;
        if (w < need) w = need;
        versesWrap.style.width = w + "px";
        userSize = w;
        if (chart) chart.style.left = (PAD + w + GAP_X) + "px";
      }
      function up() {
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
      }
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    });
    versesWrap.appendChild(sizeGrip);

    var versesEl = document.createElement("div");
    versesEl.className = "tverses";
    versesWrap.appendChild(versesEl);
    var hitSet = hitsInChapter();
    function drawLines(lines) {
      versesEl.innerHTML = "";
      var li, p, vn, n;
      for (li = 0; li < lines.length; li++) {
        p = document.createElement("p");
        n = lines[li].n;
        if (hitSet[n]) p.className = "hit" + (selVs === n ? " on" : "");
        p.setAttribute("data-vs", String(n));
        vn = document.createElement("span");
        vn.className = "vn";
        vn.textContent = String(n);
        p.appendChild(vn);
        p.appendChild(document.createTextNode(" "));
        var body = document.createElement("span");
        body.innerHTML = glossVerse(verseHtml(lines[li].t), glossesForVerse(selChapRef, n));
        p.appendChild(body);
        if (hitSet[n]) {
          p.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var v = Number(this.getAttribute("data-vs"));
            if (selVs === v) selVs = 0;
            else selVs = v;
            sel = null;
            if (selVs) {
              var hitRef = refForVerse(selVs);
              if (hitRef) selChapRef = hitRef;
            }
            saveSection();
            paint();
          });
        }
        versesEl.appendChild(p);
      }
      spaceRefVerses(versesEl);
      requestAnimationFrame(function () { centerHits(versesEl, !!selVs); });
    }
    var cached = verseCache[cacheKey()];
    if (cached) drawLines(cached);
    else {
      var wantChap = viewChap.abbr + " " + viewChap.ch;
      var wantTr = verseTr;
      loadVerses(function () {
        if (!viewChap || viewChap.abbr + " " + viewChap.ch !== wantChap) return;
        if (verseTr !== wantTr) return;
        paint();
      });
    }
      leftPaintKey = leftKey;
    }

    var chapRefs = ensureSelRef();
    var x = 0;
    var colBuilt = [];
    var topicEls = [];
    var refEls = [];
    var pane, panes = [];
    var selRefEl = null;
    var IND = Math.round(textSize("xx").w);
    var nameW, shown, refTopic, refList, wRef, cRef, parentBox, xVs, rightChap, rightWrap, rightHit, refW;
    function maxRefNameW() {
      var w = 8, i, lab, s;
      for (i = 0; i < topicRefs.length; i++) {
        lab = String(topicRefs[i].ref || "").trim();
        if (!lab) continue;
        s = textSize(lab);
        if (s.w > w) w = s.w;
      }
      return w;
    }
    nameW = colNameW(items);
    refW = maxRefNameW();
    showNums = !hideCountBtns(items[0] && items[0].title);
    if (showNums) liveOpen = {};
    showRefs = showNums;
    shown = shownTopics();
    topicEls = shown.map(function (t) { return box(t); });
    pane = layoutCol(topicEls, x, nameW, null, null, false, "t:root");
    refTopic = refTopicId ? find(items, refTopicId) : null;
    function placeChapRefs(col) {
      var pne = col.pane;
      var boxes = col.boxes;
      var homes = [];
      var i, j, t, labs, refX, b, y0, tot, paneW = 0;
      if (!pne || !boxes || !boxes.length) return;
      if (refTopic) return;
      for (i = 0; i < boxes.length; i++) {
        if (boxes[i].dataset.ref) continue;
        t = find(topics, boxes[i].dataset.id);
        labs = bottomChapRefs(t);
        if (!labs.length) continue;
        homes.push({ el: boxes[i], t: t, labs: labs });
      }
      if (!homes.length) return;
      for (i = 0; i < homes.length; i++) {
        refX = (homes[i].el._x || 0) + colSpan(nameW) + GAP_BTN;
        tot = homes[i].labs.length * BOX_H + Math.max(0, homes[i].labs.length - 1) * GAP_Y;
        y0 = homes[i].el._y;
        for (j = 0; j < homes[i].labs.length; j++) {
          b = refBox(homes[i].labs[j], "", homes[i].t);
          pne.appendChild(b);
          put(b, refX, y0 + j * (BOX_H + GAP_Y), refW, BOX_H);
        }
        paneW = Math.max(paneW, refX + refW);
      }
      pne.style.width = paneW + "px";
      pne._w = paneW;
      col.homeW = refW;
    }
    if (pane) {
      colBuilt.push({ pane: pane, boxes: topicEls, w: nameW, x: x });
      panes.push(pane);
      placeChapRefs(colBuilt[colBuilt.length - 1]);
      fitCol(pane);
      x += (pane._w || colSpan(nameW)) + GAP_X;
    }
    refList = refTopic ? (showNums ? refsFor(refTopic) : ownRefs(refTopic)) : [];
    xVs = x;
    if (refTopic && refList.length) {
      wRef = refW;
      parentBox = findBox(topicEls, refTopic.id);
      cRef = refList.map(function (lab) { return refBox(lab, "", refTopic); });
      pane = layoutCol(cRef, x, wRef, parentBox, null, true, refTopic ? ("r:" + sid(refTopic.id)) : "r");
      if (pane) {
        colBuilt.push({ pane: pane, boxes: cRef, w: wRef, x: x });
        panes.push(pane);
        refEls = cRef;
        xVs = x + wRef + GAP_X;
        x += wRef + GAP_X;
      }
    }
    var showRight = false;
    var hi, hEl, ht;
    for (hi = 0; hi < topicEls.length; hi++) {
      hEl = topicEls[hi];
      ht = find(topics, hEl.dataset.id);
      if (ht && bottomChapRefs(ht).length) showRight = true;
    }
    if (refTopic && refList.length) showRight = true;
    var oldRight = wrap ? wrap.querySelector(".tverse-wrap.ref-vs") : null;
    if (oldRight && oldRight.parentNode) oldRight.parentNode.removeChild(oldRight);
    if (showRight) {
      rightHit = openRef ? parseRefParts(openRef) : null;
      var rightHead = openRef ? String(openRef).trim().match(/^(\S+)\s+(\d+)/) : null;
      var rightBook = rightHit ? rightHit.book : (rightHead ? rightHead[1] : "");
      var rightCh = rightHit ? rightHit.ch : (rightHead ? Number(rightHead[2]) : 0);
      rightChap = rightBook
        ? { abbr: rightBook, ch: rightCh, num: bookNum(rightBook) || (CANON.indexOf(rightBook) >= 0 && CANON.indexOf(rightBook) < 66 ? CANON.indexOf(rightBook) + 1 : 0) }
        : null;
      if (rightChap && !rightChap.num && viewChap && rightChap.abbr === viewChap.abbr) rightChap.num = viewChap.num;
      rightWrap = document.createElement("div");
      rightWrap.className = "tverse-wrap ref-vs" + (openRef ? "" : " empty");
      if (wrap) wrap.appendChild(rightWrap);
      else board.appendChild(rightWrap);
      var leftW = (versesWrap && (versesWrap._w || versesWrap.offsetWidth)) || vsW0 || 280;
      var rx = PAD + leftW + GAP_X + xVs;
      var rW = Math.max(280, viewW - rx - PAD);
      var rH = vsH;
      put(rightWrap, rx, boxTop, rW, rH);
      rightWrap.style.height = rH + "px";
      rightWrap.style.zIndex = "50";
      if (openRef && rightChap && rightChap.num) {
        var rBar = document.createElement("div");
        rBar.className = "tverse-bar";
        rBar.addEventListener("click", function (ev) { ev.stopPropagation(); });
        var rLeft = document.createElement("div");
        rLeft.className = "tverse-bar-left";
        var rNav = document.createElement("div");
        rNav.className = "tverse-nav";
        var rPrev = document.createElement("button");
        rPrev.type = "button";
        rPrev.className = "ew-ch-prev";
        rPrev.setAttribute("aria-label", "Previous chapter");
        rPrev.innerHTML = '<span class="ew-ch-arrow">&lt;</span><span class="page-nav-tip">Previous chapter</span>';
        var iCanR = CANON.indexOf(rightChap.abbr);
        rPrev.disabled = rightChap.ch <= 1 && (iCanR <= 0 || iCanR >= CANON_N);
        rPrev.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var abbr = rightChap.abbr, num = rightChap.num, ch = rightChap.ch - 1, i;
          if (ch < 1) {
            i = CANON.indexOf(abbr);
            if (i <= 0 || i >= CANON_N) return;
            abbr = CANON[i - 1];
            num = bookNum(abbr);
            ch = chCount(num);
          }
          openRef = abbr + " " + ch + ":1";
          paint();
        });
        var rLab = document.createElement("strong");
        rLab.className = "tverse-ref";
        rLab.textContent = refCite(openRef);
        var slot = Math.max(
          refLabelW(refCite(openRef)),
          refLabelW(rightChap.abbr + " " + rightChap.ch),
          refLabelW("1Th 00:00-00")
        );
        rLab.style.width = slot + "px";
        rLab.style.minWidth = slot + "px";
        var rNext = document.createElement("button");
        rNext.type = "button";
        rNext.className = "ew-ch-next";
        rNext.setAttribute("aria-label", "Next chapter");
        rNext.innerHTML = '<span class="ew-ch-arrow">&gt;</span><span class="page-nav-tip">Next chapter</span>';
        rNext.disabled = (iCanR < 0 || iCanR >= CANON_N - 1) && rightChap.ch >= chCount(rightChap.num);
        rNext.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var abbr = rightChap.abbr, num = rightChap.num, ch = rightChap.ch + 1, i, max = chCount(num);
          if (ch > max) {
            i = CANON.indexOf(abbr);
            if (i < 0 || i >= CANON_N - 1) return;
            abbr = CANON[i + 1];
            num = bookNum(abbr);
            ch = 1;
          }
          openRef = abbr + " " + ch + ":1";
          paint();
        });
        rNav.appendChild(rPrev);
        rNav.appendChild(rLab);
        rNav.appendChild(rNext);
        rLeft.appendChild(rNav);
        var rRight = document.createElement("div");
        rRight.className = "tverse-bar-right";
        var rPick = document.createElement("div");
        var rFace = faceFor(rightChap);
        rPick.className = "ew-tr-pick ew-ch-tr" + (rFace.alt || (verseTr || "NKJV") !== "NKJV" ? " on" : "");
        var rTrNow = document.createElement("button");
        rTrNow.type = "button";
        rTrNow.className = "ew-tr-now";
        rTrNow.setAttribute("aria-haspopup", "listbox");
        rTrNow.setAttribute("aria-expanded", "false");
        rTrNow.textContent = rFace.alt ? rFace.label : (verseTr || "NKJV");
        var rTrList = document.createElement("div");
        rTrList.className = "ew-tr-list";
        rTrList.setAttribute("role", "listbox");
        rTrList.hidden = true;
        var rTrs = TRANSLATIONS.slice().sort(function (a, b) {
          return String(a.label || a.id).localeCompare(String(b.label || b.id));
        });
        rTrs.forEach(function (tr) {
          var trow = document.createElement("div");
          trow.setAttribute("role", "option");
          trow.setAttribute("data-tr", tr.id);
          trow.className = verseTr === tr.id ? "on" : "";
          var tcode = document.createElement("span");
          tcode.className = "ew-tr-code";
          tcode.textContent = tr.label;
          var tyear = document.createElement("span");
          tyear.className = "ew-tr-year";
          tyear.textContent = tr.year || "";
          trow.appendChild(tcode);
          trow.appendChild(tyear);
          trow.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            keepVerseTr(this.getAttribute("data-tr"));
            saveSection();
            paint();
          });
          rTrList.appendChild(trow);
        });
        rTrNow.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var open = rTrList.hidden;
          closePickers();
          rTrList.hidden = !open;
          rTrNow.setAttribute("aria-expanded", open ? "true" : "false");
          if (open) {
            rTrList.style.maxHeight = "none";
            rTrList.style.overflowY = "visible";
            var need = rTrList.scrollHeight;
            var boxR = rightWrap.getBoundingClientRect();
            var room = Math.floor(boxR.bottom - rTrList.getBoundingClientRect().top - 4);
            if (need > room && room > 40) {
              rTrList.style.maxHeight = room + "px";
              rTrList.style.overflowY = "auto";
            }
          }
        });
        rPick.appendChild(rTrNow);
        rPick.appendChild(rTrList);
        rRight.appendChild(rPick);
        rBar.appendChild(rLeft);
        rBar.appendChild(rRight);
        rightWrap.appendChild(rBar);
        var rVerses = document.createElement("div");
        rVerses.className = "tverses";
        rightWrap.appendChild(rVerses);
        function drawRight(lines) {
          var i, p, n, vn, body, a, b, listed;
          rVerses.innerHTML = "";
          a = rightHit ? rightHit.a : 0;
          b = rightHit ? rightHit.b : 0;
          listed = (openRef && rightChap && window.ewVerseHits) ? window.ewVerseHits(openRef, rightChap.ch) : null;
          for (i = 0; i < lines.length; i++) {
            n = lines[i].n;
            p = document.createElement("p");
            if (listed ? listed[n] : (a && n >= a && n <= b)) p.className = "hit";
            vn = document.createElement("span");
            vn.className = "vn";
            vn.textContent = String(n);
            p.appendChild(vn);
            p.appendChild(document.createTextNode(" "));
            body = document.createElement("span");
            body.innerHTML = glossVerse(verseHtml(lines[i].t), glossesForVerse(openRef, n));
            p.appendChild(body);
            rVerses.appendChild(p);
          }
          spaceRefVerses(rVerses);
          requestAnimationFrame(function () {
            requestAnimationFrame(function () { centerHits(rVerses); });
          });
        }
        loadVerses(drawRight, rightChap);
      }
    }
    expandByRef = false;


    var pi, colRight = x;
    for (pi = 0; pi < colBuilt.length; pi++) {
      if (!colBuilt[pi].pane) continue;
      colRight = Math.max(colRight, colBuilt[pi].pane._x + colBuilt[pi].pane._w);
    }
    for (pi = 0; pi < panes.length; pi++) {
      if (!panes[pi]) continue;
      colRight = Math.max(colRight, (panes[pi]._x || 0) + (panes[pi]._w || 0));
    }
    placePop();

    var maxX = Math.max(PAD + vsW + PAD, colRight + PAD);
    var contentBot = PAD;
    for (pi = 0; pi < colBuilt.length; pi++) {
      if (!colBuilt[pi].pane) continue;
      contentBot = Math.max(contentBot, (colBuilt[pi].pane._top || 0) + (colBuilt[pi].pane._h || 0));
    }
    for (pi = 0; pi < panes.length; pi++) {
      if (!panes[pi]) continue;
      contentBot = Math.max(contentBot, (panes[pi]._top || 0) + (panes[pi]._h || 0));
    }
    for (pi = 0; pi < topicEls.length; pi++) {
      contentBot = Math.max(contentBot, boardY(topicEls[pi]) + (topicEls[pi]._h || BOX_H));
      var rfs = topicEls[pi]._refs || [];
      for (var ri = 0; ri < rfs.length; ri++) {
        contentBot = Math.max(contentBot, boardY(rfs[ri]) + BOX_H);
      }
    }
    board.style.width = maxX + "px";
    board.style.height = Math.max(contentBot + PAD, BOX_H) + "px";
    if (st) st.textContent = chapRefs.length ? (chapRefs.length + " refs.") : (items.length + " topics.");
  }

  function topicBoxEl(id) {
    var nodes = document.querySelectorAll(".tbox[data-id]");
    var i;
    id = sid(id);
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].dataset.ref) continue;
      if (sid(nodes[i].dataset.id) === id) return nodes[i];
    }
    return null;
  }
  function inChapterBox(el) {
    var node = el;
    var picker = false;
    while (node && node !== document.documentElement) {
      if (node.classList) {
        if (node.classList.contains("ref-vs")) return false;
        if (node.classList.contains("tverse-wrap")) return true;
        if (node.classList.contains("ew-tr-list") || node.classList.contains("ew-book-list") || node.classList.contains("ew-ch-grid")) picker = true;
      }
      node = node.parentNode;
    }
    return picker;
  }
  function descKeep(el) {
    var node = el;
    while (node && node !== document.documentElement) {
      if (node.id === "tdesc") return true;
      if (node.classList && node.classList.contains("tbox") && !node.dataset.ref) return true;
      node = node.parentNode;
    }
    return inChapterBox(el);
  }
  function bindDescClose(doc) {
    if (!doc || doc.__snVerseDescClose) return;
    function onDown(ev) {
      var t;
      if (!descOpen) return;
      t = ev.target;
      if (!t || t.id === "tdesc" || (t.closest && t.closest("#tdesc"))) return;
      if (t.tagName === "IFRAME" || (t.closest && t.closest("iframe"))) return;
    }
    doc.__snVerseDescClose = onDown;
    doc.addEventListener("pointerdown", onDown, true);
  }
  function fitDesc(d, ta, top, vh) {
    var room, need, last, a, b;
    if (!d) return;
    room = Math.max(DESC_H, Math.floor((vh || window.innerHeight) - (top || 0) - 12));
    d.style.maxHeight = "none";
    d.style.height = "auto";
    d.style.overflow = "visible";
    if (!ta) return;
    ta.style.flex = "0 0 auto";
    ta.style.minHeight = "auto";
    ta.style.height = "auto";
    ta.style.maxHeight = "none";
    ta.style.overflow = "visible";
    need = ta.scrollHeight;
    last = ta.lastElementChild;
    if (last) {
      a = ta.getBoundingClientRect();
      b = last.getBoundingClientRect();
      if (b.bottom > a.top) need = Math.max(need, Math.ceil(b.bottom - a.top + 4));
    }
    if (need + 2 > room) {
      d.style.height = room + "px";
      d.style.overflow = "hidden";
      ta.style.flex = "1 1 auto";
      ta.style.height = "100%";
      ta.style.minHeight = "0";
      ta.style.overflowX = "hidden";
      ta.style.overflowY = "auto";
    } else {
      d.style.overflow = "hidden";
      ta.style.overflowY = "hidden";
    }
  }
  function hideDesc() {
    var d = document.getElementById("tdesc");
    var ta = document.getElementById("tdesc-ta");
    var topic;
    if (descOpen && ta) {
      topic = find(topics, ta.dataset.topic);
      if (topic) {
        topic.description = descRead(ta);
        saveTopics();
      }
    }
    descOpen = false;
    descId = "";
    if (d) d.hidden = true;
  }
  function armDesc(t) {
    var d, ta, topic;
    if (!t) return;
    if (onLivePort() && descBlank(t)) {
      if (descOpen) hideDesc();
      return;
    }
    if (descOpen && sid(descId) === sid(t.id)) return;
    d = document.getElementById("tdesc");
    ta = document.getElementById("tdesc-ta");
    if (descOpen && ta) {
      topic = find(topics, ta.dataset.topic);
      if (topic) {
        topic.description = descRead(ta);
        saveTopics();
      }
    }
    descOpen = true;
    descId = sid(t.id);
    descLock = Date.now() + 400;
  }
  function openDesc(t) {
    if (!t || (onLivePort() && descBlank(t))) {
      hideDesc();
      return;
    }
    descOpen = true;
    descId = sid(t.id);
    descLock = Date.now() + 400;
    placePop();
  }
  function placePop() {
    var d = document.getElementById("tdesc");
    var ta = document.getElementById("tdesc-ta");
    var topic = descOpen ? find(topics, descId) : null;
    var w, left, top, need, maxH, h, vh;
    if (!d) return;
    if (!topic) {
      d.hidden = true;
      return;
    }
    var page = null;
    var frame = null;
    var pageLeft = 0;
    var pageW = window.innerWidth || 800;
    var origin = 0;
    try {
      if (window.parent && window.parent.document) page = window.parent.document.querySelector(".page-frame");
    } catch (errPage) {}
    try { frame = window.frameElement; } catch (errFrame) {}
    if (frame) origin = frame.getBoundingClientRect().left;
    if (page && page.getBoundingClientRect) {
      var pr = page.getBoundingClientRect();
      pageLeft = pr.left - origin;
      if (pr.width) pageW = pr.width;
    }
    var right = pageLeft + pageW * 0.40;
    var visibleLeft = origin < 0 ? -origin : 0;
    var screenW = window.innerWidth || 800;
    try {
      if (window.parent && window.parent.innerWidth) screenW = window.parent.innerWidth;
    } catch (errW) {}
    left = pageLeft;
    if (left < visibleLeft || right + origin > screenW) left = visibleLeft;
    if (right < left + 20) right = left + 20;
    w = Math.round(right - left - 10);
    if (w < 8) w = 8;
    d.hidden = false;
    paintTopicPop(d, topicBoxEl(topic.id));
    if (ta && document.activeElement !== ta) {
      ta.contentEditable = "true";
      descWrite(ta, descText(topic));
      ta.dataset.topic = sid(topic.id);
    }
    vh = window.innerHeight;
    top = PAD;
    d.style.left = Math.round(left) + "px";
    d.style.top = Math.round(top) + "px";
    d.style.width = w + "px";
    fitDesc(d, ta, top, vh);
  }

  window.snPaintVerse = paint;
  window.snReloadVerse = function () { loadTopics(paint); };
  (function () {
    var ta = document.getElementById("tdesc-ta");
    var d = document.getElementById("tdesc");
    if (!ta) return;
    if (d) {
      d.addEventListener("click", function (ev) { ev.stopPropagation(); });
      var xbtn = d.querySelector(".tdesc-x");
      if (xbtn) xbtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        hideDesc();
      });
    }
    ta.addEventListener("click", function (ev) { ev.stopPropagation(); });
    ta.addEventListener("focus", function () {
      var id = ta.dataset.topic;
      if (id) descSnap[id] = descRead(ta);
    });
    ta.addEventListener("keydown", function (ev) {
      var id, topic;
      descKeys(ev);
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      id = ta.dataset.topic;
      topic = id ? find(topics, id) : null;
      if (topic && descSnap[id] != null) topic.description = descSnap[id];
      paint();
    });
    ta.addEventListener("input", function () {
      var id = ta.dataset.topic;
      var topic = id ? find(topics, id) : null;
      if (topic) topic.description = descRead(ta);
      placePop();
    });
    ta.addEventListener("blur", function () {
      var id = ta.dataset.topic;
      var topic = id ? find(topics, id) : null;
      if (!topic) return;
      topic.description = descRead(ta);
      saveTopics();
    });
  })();
  window.addEventListener("resize", function () { paint(); });
  try {
    if (window.parent && window.parent !== window && window.parent.document) bindDescClose(window.parent.document);
  } catch (errDesc) {}
  document.addEventListener("pointerdown", function (ev) {
    var bar = ev.target && ev.target.closest && ev.target.closest(".tverse-bar");
    var lists = document.querySelectorAll(".tverse-bar .ew-tr-list");
    var nows = document.querySelectorAll(".ew-tr-pick .ew-tr-now");
    var bl = document.querySelector(".ew-book-list");
    var menu = document.getElementById("sn-ref-menu");
    var i, host;
    for (i = 0; i < lists.length; i++) {
      host = lists[i].closest(".tverse-bar");
      if (!bar || host !== bar) lists[i].hidden = true;
    }
    for (i = 0; i < nows.length; i++) {
      host = nows[i].closest(".tverse-bar");
      if (!bar || host !== bar) nows[i].setAttribute("aria-expanded", "false");
    }
    if (!bar) {
      if (bl) bl.hidden = true;
      bookOpen = false;
    }
    if (Date.now() < rhmLock) return;
    if (menu && !menu.hidden && !(ev.target && ev.target.closest && ev.target.closest("#sn-ref-menu"))) hideRhm();
  });
  (function () {
    var menu = document.getElementById("sn-ref-menu");
    if (!menu) return;
    function askDelete(run) {
      var m = document.getElementById("sn-ref-menu");
      var tit, edit, del, yes, no;
      if (!m || !run) return;
      pendingYes = run;
      m.classList.add("ask");
      tit = m.querySelector(".sn-rhm-title");
      if (tit) tit.textContent = "Do you want to go ahead and delete all the subtopics and references?";
      edit = m.querySelector("[data-edit]");
      del = m.querySelector("[data-delete]");
      yes = m.querySelector("[data-yes]");
      no = m.querySelector("[data-no]");
      if (edit) edit.hidden = true;
      if (del) del.hidden = true;
      if (yes) yes.hidden = false;
      if (no) no.hidden = false;
    }
    menu.addEventListener("click", function (ev) {
      var btn = ev.target.closest && ev.target.closest("button");
      var fn = pendingEdit;
      var del = pendingDelete;
      var yes = pendingYes;
      ev.preventDefault();
      ev.stopPropagation();
      if (!btn) return;
      if (btn.getAttribute("data-delete") === "1" && del) {
        askDelete(del);
        return;
      }
      hideRhm();
      if (btn.getAttribute("data-edit") === "1" && fn) fn();
      if (btn.getAttribute("data-yes") === "1" && yes) yes();
    });
  })();
  (function () {
    var wrap = document.getElementById("wrap");
    if (!wrap) return;
    function overChapter(el) {
      while (el && el !== document.body) {
        if (el.id === "tdesc") return true;
        if (el.classList && (
          el.classList.contains("tverse-wrap") ||
          el.classList.contains("tverses") ||
          el.classList.contains("tverse-note") ||
          el.classList.contains("tverse-bar") ||
          el.classList.contains("ew-tr-list") ||
          el.classList.contains("ew-book-list") ||
          el.classList.contains("ew-ch-grid")
        )) return true;
        el = el.parentNode;
      }
      return false;
    }
    function colFromPoint(x, y) {
      var n = document.elementFromPoint(x, y);
      if (overChapter(n)) return null;
      while (n && n !== document.documentElement) {
        if (n.classList && n.classList.contains("tcol")) return n;
        n = n.parentNode;
      }
      return null;
    }
    function snWheel(deltaY, x, y) {
      var col = colFromPoint(x, y);
      var innerH, next, key;
      if (!col) return false;
      innerH = col._innerH || col.offsetHeight;
      next = clampVerseCol((col._y || 0) - deltaY, innerH, col._natural != null ? col._natural : (col._y || 0), col._viewH || 0, !!col._parented);
      if (next === col._y) return false;
      col._y = next;
      col._top = next;
      col.style.top = next + "px";
      key = col.getAttribute("data-col");
      if (key) colScroll[key] = next;
      return true;
    }
    window.snWheel = snWheel;
    function onWheel(ev) {
      if (overChapter(ev.target)) return;
      if (snWheel(ev.deltaY, ev.clientX, ev.clientY)) ev.preventDefault();
    }
    wrap.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
  })();
  function applyEwFont(z) {
    var cur;
    z = parseFloat(z);
    if (!(z > 0)) return;
    cur = document.documentElement.style.getPropertyValue("--ew-font");
    if (cur && Math.abs(parseFloat(cur) - z) < 0.001) return;
    document.documentElement.style.setProperty("--ew-font", String(z));
    if (topics && topics.length && document.getElementById("board")) paint();
  }
  try {
    if (window.parent && window.parent !== window) {
      applyEwFont(window.parent.getComputedStyle(window.parent.document.documentElement).getPropertyValue("--ew-font"));
    }
  } catch (eFont) {}
  window.addEventListener("message", function (ev) {
    var d = ev.data;
    if (!d || d.type !== "ew-font") return;
    applyEwFont(d.font);
  });
  loadTopics(paint);
  if (window.ewBindLongPress) {
    window.ewBindLongPress(document, { enabled: function () { return !onLivePort(); } });
  }
})();
