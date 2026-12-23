/* By Topic: one program for every Level 1. Root is ?id=. On open: first topic selected; if it has a ref, that ref is opened and the verses shown. */
(function () {
  var PAD = 8;
  var GAP_X = 16;
  var GAP_Y = 8;
  var GAP_BTN = 4;
  var JOIN = 1;
  var DESC_H = 26;
  var VERSE_W = 420;
  var topics = [];
  var topicRefs = [];
  var openStack = [];
  var sel = null;
  var descOpen = false;
  var descMini = false;
  var descId = "";
  var descLock = 0;
  var notesOpen = false;
  var notesId = "";
  var notesLock = 0;
  var notesSnap = {};
  var openRef = null;
  var lastRefTopic = null;
  var boxH = 8;
  var verseCache = {};
  var verseTr = "NKJV";
  var verseTrForKey = "";
  var viewChap = null;
  var lastOpenRef = null;
  var hitPick = false;
  var chapContext = false;
  var hitStart = 0;
  var hitEnd = 0;
  var descSnap = {};
  var noteSnap = "";
  var noteUndo = "";
  var noteSnapRef = "";
  var noteEditing = false;
  var noteRepaint = false;
  var noteCancel = false;
  var verseDirty = false;
  var verseCancel = false;
  var verseDraft = "";
  var verseEditRef = "";
  var verseBoxEl = null;
  var colScroll = {};
  var colDelta = {};
  var colNativeScroll = {};
  var colCenterSel = "";
  function clampChildTop(top, innerH, natural, view, roomTop) {
    var bottom = (view || 0) - PAD;
    var hi = natural;
    var lo = natural;
    if (natural + innerH > bottom) lo = Math.min(natural, bottom - innerH);
    if (top > hi) top = hi;
    if (top < lo) top = lo;
    return Math.round(top);
  }
  var drag = null;
  var topicDrag = null;
  var skipTopicClick = false;
  var skipRefClick = false;
  var pendingRefEdit = null;
  var pendingActs = null;
  var pendingMove = null;
  var pendingMoveRefs = null;
  var extraSibs = 0;
  var rhmLock = 0;
  var saveWait = Promise.resolve();
  // One menu for every topic. It lives in this program. data/rhm.json must not replace it.
  var rhm = {
    topic: { title: "Topic", items: ["Edit", "Add a ref", "Add Topic", "Add notes", "Out a level", "In a level", "Move all references", "Delete"] },
    addTopic: { title: "Add Topic", items: ["Same level", "One below"] },
    ref: { title: "Ref", items: ["Edit", "Add a ref", "Add a sub-ref", "Delete", "Move"] },
    description: { title: "Description", items: ["Edit"] },
    twoMore: { title: "Two more?", items: ["Yes", "No"] },
    join: { title: "Join?", items: ["Yes", "No"] },
    deleteAsk: { title: "Do you want to go ahead and delete all the subtopics and references?", items: ["Yes", "No"] },
    refsBox: { title: "Refs", items: ["Add a ref"] }
  };
  var RHM_ITEM = {
    "Edit": "[data-edit]",
    "Add Topic": "[data-add]",
    "Same level": "[data-add-same]",
    "One below": "[data-add-below]",
    "Delete": "[data-delete]",
    "Move": "[data-move]",
    "Move To": "[data-move-to]",
    "Move all references": "[data-move-refs]",
    "Yes": "[data-yes]",
    "No": "[data-no]",
    "Add a ref": "[data-add-ref]",
    "Add notes": "[data-add-notes]",
    "Add a sub-ref": "[data-add-sub]",
    "Out a level": "[data-out]",
    "In a level": "[data-in]"
  };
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
  function dataFile(name) {
    return "/sites/" + encodeURIComponent(siteFolder()) + "/data/" + name + "?t=" + Date.now();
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
  var SIB_CAP = 50;
  var editAfterPaint = "";
  var editAfterPaintRef = "";
  function addRefToTopic(t) {
    var lab = "New", n = 2, depth;
    if (!t) return;
    while (ownRefs(t).indexOf(lab) >= 0) {
      lab = "New " + n;
      n += 1;
    }
    topicRefs.push({
      topic_id: t.id,
      ref: lab,
      from: 0,
      to: 0,
      description: ""
    });
    if (hideCountBtns()) {
      sel = sid(t.id);
      lastRefTopic = sid(t.id);
      openRef = lab;
      editAfterPaintRef = lab;
      saveTopicRefs();
      paint();
      return;
    }
    depth = (t.level || 1) - 2;
    if (depth < 0) return;
    openStack.length = depth;
    openStack[depth] = { id: sid(t.id), mode: "refs" };
    lastRefTopic = sid(t.id);
    openRef = lab;
    sel = sid(t.id);
    editAfterPaintRef = lab;
    saveTopicRefs();
    paint();
  }
  function labelTaken(t, lab) {
    var i, r, have;
    if (!t) return false;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      have = String(r.ref || "").trim();
      if (have === lab || sameRef(have, lab)) return true;
    }
    return false;
  }
  function addSubRef(t, parentLab) {
    var lab = "New", n = 2, depth;
    parentLab = String(parentLab || "").trim();
    if (!t || !parentLab) return;
    while (labelTaken(t, lab)) {
      lab = "New " + n;
      n += 1;
    }
    topicRefs.push({
      topic_id: t.id,
      ref: lab,
      from: 0,
      to: 0,
      description: "",
      parent: parentLab
    });
    if (hideCountBtns()) {
      sel = sid(t.id);
      lastRefTopic = sid(t.id);
      openRef = lab;
      editAfterPaintRef = lab;
      saveTopicRefs();
      paint();
      return;
    }
    depth = (t.level || 1) - 2;
    if (depth < 0) return;
    openStack.length = depth;
    openStack[depth] = { id: sid(t.id), mode: "refs" };
    lastRefTopic = sid(t.id);
    openRef = lab;
    sel = sid(t.id);
    editAfterPaintRef = lab;
    saveTopicRefs();
    paint();
  }
  function parentOf(t) {
    var list = bySeq();
    var i, lv, j;
    if (!t) return null;
    lv = t.level || 1;
    for (i = 0; i < list.length; i++) {
      if (sid(list[i].id) === sid(t.id)) {
        for (j = i - 1; j >= 0; j--) {
          if ((list[j].level || 1) < lv) return list[j];
        }
        return null;
      }
    }
    return null;
  }
  function scripturesTopic() {
    var root = rootId ? find(topics, rootId) : null;
    var list, i, guard = 0;
    if (!root) {
      list = bySeq();
      for (i = 0; i < list.length; i++) {
        if ((list[i].level || 1) === 1) { root = list[i]; break; }
      }
    }
    while (root && (root.level || 1) > 1 && guard < 12) {
      root = parentOf(root);
      guard += 1;
    }
    return root && root.folder ? String(root.folder) : "";
  }
  function isQaLayout() {
    if (siteFolder() === "Q-A") return true;
    try {
      var q = new URLSearchParams(location.search).get("id");
      if (q === "848") return true;
      if (window.parent && window.parent !== window && window.parent.document.documentElement.classList.contains("sn-qa-layout")) return true;
    } catch (err) {}
    return false;
  }
  function sameTopic(a, b) {
    return !!(a && b && sid(a.id) === sid(b.id));
  }
  function siblingCount(parent, lv, exceptId) {
    var n = 0;
    bySeq().forEach(function (x) {
      if ((x.level || 1) !== lv) return;
      if (exceptId && sid(x.id) === sid(exceptId)) return;
      if (sameTopic(parentOf(x), parent)) n += 1;
    });
    return n;
  }
  function allocTopicId() {
    return fetch("/dotl/next-topic-id", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    }).then(function (r) {
      if (!r.ok) throw new Error("Could not give an id.");
      return r.json();
    }).then(function (d) {
      var n = Number(d && d.id);
      if (!n) throw new Error("Could not give an id.");
      return n;
    });
  }
  function askTwoMore(then) {
    showRefMenu(null, "twoMore", {
      yes: function () {
        extraSibs = 2;
        if (typeof then === "function") then();
      },
      no: function () {}
    });
  }
  function insertRelative(from, below) {
    var lv, parent, gate, full, i, at, row, st;
    if (!from) return;
    lv = (from.level || 1) + (below ? 1 : 0);
    if (lv < 2) lv = 2;
    parent = below ? from : parentOf(from);
    if (siblingCount(parent, lv) >= SIB_CAP) {
      st = document.getElementById("status");
      if (st) st.textContent = "That's the limit.";
      return;
    }
    full = bySeq();
    at = -1;
    for (i = 0; i < full.length; i++) {
      if (sid(full[i].id) === sid(from.id)) { at = i; break; }
    }
    if (at < 0) return;
    allocTopicId().then(function (id) {
      full = bySeq();
      at = -1;
      for (i = 0; i < full.length; i++) {
        if (sid(full[i].id) === sid(from.id)) { at = i; break; }
      }
      if (at < 0) return;
      at += 1;
      if (!below) {
        while (at < full.length && (full[at].level || 1) > (from.level || 1)) at += 1;
      }
      row = {
        id: id,
        lecture_id: from.lecture_id,
        level: lv,
        seq: 0,
        kind: "period",
        title: "New",
        notes: "",
        description: "",
        duration: ""
      };
      full.splice(at, 0, row);
      full.forEach(function (x, n) { x.seq = n + 1; });
      topics = full;
      sel = sid(row.id);
      if (below) {
        openStack.length = Math.max(0, (from.level || 1) - 2);
        openStack[(from.level || 1) - 2] = { id: sid(from.id), mode: "topics" };
      }
      var reopenDesc = !!descOpen;
      if (reopenDesc) {
        var curD = descNode();
        var curTa = descField(curD);
        if (curTa && canEditDesc()) {
          var prevT = find(topics, curTa.dataset.topic);
          if (prevT) prevT.description = descRead(curTa);
        }
        descId = sid(row.id);
        descMini = false;
        descLock = Date.now() + 400;
        markInfo();
      }
      editAfterPaint = sid(row.id);
      saveTopics();
      paint();
      if (reopenDesc) placePop();
    }).catch(function (err) {
      st = document.getElementById("status");
      if (st) st.textContent = (err && err.message) || "Could not give an id.";
    });
  }
  function takeBranch(list, i) {
    var t = list[i];
    var lv = t.level || 1;
    var n = 1;
    while (i + n < list.length && (list[i + n].level || 1) > lv) n += 1;
    return list.splice(i, n);
  }
  function bumpLevel(from, d) {
    var n, list, i, parent, dest, branch, st, j, after, oldParent;
    if (!from) return;
    n = (from.level || 1) + d;
    if (n < 2) return;
    if (n === (from.level || 1)) return;
    list = bySeq();
    i = -1;
    for (j = 0; j < list.length; j++) {
      if (sid(list[j].id) === sid(from.id)) { i = j; break; }
    }
    if (i < 0) return;
    oldParent = parentOf(from);
    if (d < 0) parent = parentOf(oldParent);
    else {
      dest = null;
      for (j = i - 1; j >= 0; j--) {
        if ((list[j].level || 1) === (from.level || 1)) { dest = list[j]; break; }
        if ((list[j].level || 1) < (from.level || 1)) break;
      }
      if (!dest) {
        st = document.getElementById("status");
        if (st) st.textContent = "Nothing to go under.";
        return;
      }
      parent = dest;
    }
    if (siblingCount(parent, n, from.id) >= SIB_CAP) {
      st = document.getElementById("status");
      if (st) st.textContent = "That's the limit.";
      return;
    }
    branch = takeBranch(list, i);
    branch[0].level = n;
    after = list.length;
    if (d < 0) {
      for (j = 0; j < list.length; j++) {
        if (oldParent && sid(list[j].id) === sid(oldParent.id)) {
          after = j + 1;
          while (after < list.length && (list[after].level || 1) > (oldParent.level || 1)) after += 1;
          break;
        }
      }
    } else {
      for (j = 0; j < list.length; j++) {
        if (sid(list[j].id) === sid(parent.id)) {
          after = j + 1;
          break;
        }
      }
    }
    list.splice.apply(list, [after, 0].concat(branch));
    list.forEach(function (x, k) { x.seq = k + 1; });
    topics = list;
    sel = sid(from.id);
    saveTopics();
    paint();
  }
  function alphaTopics(list) {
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
    for (i = 0; i < (els || []).length; i++) {
      if (els[i].dataset.ref) continue;
      if (sid(els[i].dataset.id) === sid(id)) return els[i];
    }
    return null;
  }
  function descText(topic) {
    return topic ? String(topic.description || "") : "";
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
    var src = el, html, fns, i, n;
    if (!el) return "";
    if (el.tagName === "TEXTAREA") return el.value || "";
    if (el.querySelector && el.querySelector(".fn-ref")) {
      src = el.cloneNode(true);
      fns = src.querySelectorAll(".fn-ref");
      for (i = 0; i < fns.length; i++) {
        n = fns[i].dataset && fns[i].dataset.fn ? fns[i].dataset.fn : (fns[i].textContent || "").trim();
        fns[i].parentNode.replaceChild((src.ownerDocument || document).createTextNode("[" + n + "]"), fns[i]);
      }
    }
    html = src.innerHTML || "";
    if (!descMarked(html)) return src.innerText || src.textContent || "";
    return html;
  }
  function descLinkFootnotes(el, topic) {
    var shown, doc, walker, nodes = [], i, node, txt, re, m, last, frag, idx, row, sup;
    if (!el || !topic) return;
    shown = refDisplay(topic);
    if (!shown || !shown.length) return;
    doc = el.ownerDocument || document;
    walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
    while ((node = walker.nextNode())) {
      if (node.parentNode && node.parentNode.classList && node.parentNode.classList.contains("fn-ref")) continue;
      if (/\[\d+\]/.test(node.nodeValue || "")) nodes.push(node);
    }
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      txt = node.nodeValue || "";
      re = /\[(\d+)\]/g;
      last = 0;
      frag = doc.createDocumentFragment();
      var changed = false;
      while ((m = re.exec(txt))) {
        idx = parseInt(m[1], 10);
        row = (idx >= 1 && idx <= shown.length) ? shown[idx - 1] : null;
        if (!row) continue;
        changed = true;
        if (m.index > last) frag.appendChild(doc.createTextNode(txt.slice(last, m.index)));
        sup = doc.createElement("sup");
        sup.className = "fn-ref";
        sup.dataset.fn = String(idx);
        sup.dataset.ref = row.lab;
        sup.setAttribute("contenteditable", "false");
        sup.title = refCite(row.lab);
        sup.textContent = String(idx);
        frag.appendChild(sup);
        last = m.index + m[0].length;
      }
      if (changed) {
        if (last < txt.length) frag.appendChild(doc.createTextNode(txt.slice(last)));
        node.parentNode.replaceChild(frag, node);
      }
    }
  }
  function descWrite(el, text, topic) {
    var s = String(text || "");
    var doc, lines, i, row, line;
    if (!el) return;
    if (el.tagName === "TEXTAREA") { el.value = s; return; }
    doc = el.ownerDocument || document;
    if (/<(div|p)\b/i.test(s)) {
      el.innerHTML = s;
      if (topic) descLinkFootnotes(el, topic);
      return;
    }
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
    if (topic) descLinkFootnotes(el, topic);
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
  function focusNoteEnd(el) {
    var doc, sel, range;
    if (!el || !el.focus) return;
    el.focus();
    doc = el.ownerDocument || document;
    sel = doc.getSelection && doc.getSelection();
    if (!sel) return;
    range = doc.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  function editingNote() {
    var el = document.activeElement;
    return !!(el && el.classList && el.classList.contains("tverse-note-body"));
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
  function wrapSize(text, width) {
    var p = document.createElement("div");
    p.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;word-wrap:break-word;font:400 calc(13px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;padding:0.2rem 0.45rem;border:1px solid #c5d0d4;box-sizing:border-box;width:" + Math.max(8, width) + "px";
    p.textContent = text || "";
    document.body.appendChild(p);
    var s = { w: Math.ceil(p.offsetWidth), h: Math.ceil(p.offsetHeight) };
    document.body.removeChild(p);
    return s;
  }
  function descH(text, colW) {
    var box, h;
    if (!colW) return boxH;
    box = document.createElement("div");
    box.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;box-sizing:border-box;width:" + Math.max(8, colW) + "px;padding:0.2rem 1.75rem 0.2rem 0.45rem;font:400 calc(13px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;white-space:pre-wrap;tab-size:4;overflow-wrap:break-word";
    if (descMarked(text)) box.innerHTML = text || "";
    else box.textContent = text || "";
    document.body.appendChild(box);
    h = Math.max(DESC_H, box.offsetHeight + 2);
    document.body.removeChild(box);
    return h;
  }
  var CANON = "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev 1Es Tob Jdt Wis Sir Lje Bar 1Ma 2Ma Man 2Es Sus Bel Aza Jub 1En".split(" ");
  var CANON_N = 66;
  function refSortKey(lab) {
    var m = String(lab || "").trim().match(/^(\S+)\s+(\d+)\s*:\s*(\d+)/);
    if (!m) return [1000, 0, 0, String(lab || "")];
    var i = CANON.indexOf(m[1]);
    if (i < 0) i = 900;
    return [i, Number(m[2]), Number(m[3]), lab];
  }
  function parseRefParts(lab) {
    var m = String(lab || "").trim().match(/^(\S+)\s+(\d+)\s*:\s*(\d+)(?:\s*[-–—]\s*(\d+))?(?:\s+\([^)]*\))*$/);
    if (!m) return null;
    return { book: m[1], ch: Number(m[2]), a: Number(m[3]), b: Number(m[4] || m[3]) };
  }
  function joinRef(p) {
    return p.a === p.b ? (p.book + " " + p.ch + ":" + p.a) : (p.book + " " + p.ch + ":" + p.a + "-" + p.b);
  }
  function sortRefLabs(out) {
    // Canonical order: book, then chapter, then verse. Standing SN. Do not drop. Do not use file order.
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
  function topicRefRows(t) {
    var rows = [], seen = {}, i, r, lab;
    if (!t) return rows;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      lab = String(r.ref || "").trim();
      if (!lab || seen[lab]) continue;
      seen[lab] = 1;
      rows.push({ lab: lab, parent: String(r.parent || "").trim() });
    }
    return rows;
  }
  function parentLabOn(rows, parent, selfLab) {
    var i;
    parent = String(parent || "").trim();
    if (!parent) return "";
    for (i = 0; i < rows.length; i++) {
      if (selfLab && rows[i].lab === selfLab) continue;
      if (rows[i].lab === parent || sameRef(rows[i].lab, parent)) return rows[i].lab;
    }
    return "";
  }
  function displayHost(tops, parentLab) {
    var i, p, host;
    parentLab = String(parentLab || "").trim();
    if (!parentLab) return "";
    p = parseRefParts(parentLab);
    for (i = 0; i < tops.length; i++) {
      if (tops[i] === parentLab || sameRef(tops[i], parentLab)) return tops[i];
      host = parseRefParts(tops[i]);
      if (p && host && p.book === host.book && p.ch === host.ch && p.a >= host.a && p.b <= host.b) return tops[i];
    }
    return "";
  }
  function ownRefs(t) {
    var rows = topicRefRows(t);
    var skip = {}, out = [], seen = {}, i, host;
    for (i = 0; i < rows.length; i++) {
      host = parentLabOn(rows, rows[i].parent, rows[i].lab);
      if (host) skip[rows[i].lab] = 1;
    }
    for (i = 0; i < rows.length; i++) {
      if (skip[rows[i].lab] || seen[rows[i].lab]) continue;
      seen[rows[i].lab] = 1;
      out.push(rows[i].lab);
    }
    return out;
  }
  function refDisplay(t) {
    var rows = topicRefRows(t);
    var kids = [], byParent = {}, i, host, tops, out = [], seen = {}, loose;
    if (!t) return [];
    for (i = 0; i < rows.length; i++) {
      host = parentLabOn(rows, rows[i].parent, rows[i].lab);
      if (host) kids.push(rows[i]);
    }
    if (!kids.length) {
      return ownRefs(t).map(function (lab) { return { lab: lab, depth: 0 }; });
    }
    tops = ownRefs(t);
    function putKid(key, lab) {
      if (!byParent[key]) byParent[key] = [];
      byParent[key].push(lab);
    }
    for (i = 0; i < kids.length; i++) {
      host = displayHost(tops, kids[i].parent) || parentLabOn(rows, kids[i].parent, kids[i].lab);
      if (!host || host === kids[i].lab) putKid("\0loose", kids[i].lab);
      else putKid(host, kids[i].lab);
    }
    function walk(lab, depth) {
      var list, n;
      if (!lab || seen[lab] || depth > 40) return;
      seen[lab] = 1;
      out.push({ lab: lab, depth: depth });
      list = (byParent[lab] || []).slice();
      sortRefLabs(list);
      for (n = 0; n < list.length; n++) walk(list[n], depth + 1);
    }
    for (i = 0; i < tops.length; i++) walk(tops[i], 0);
    loose = (byParent["\0loose"] || []).slice();
    sortRefLabs(loose);
    for (i = 0; i < loose.length; i++) walk(loose[i], 0);
    return out;
  }
  function familyLabs(topicId, label) {
    var t = find(topics, topicId);
    var rows = topicRefRows(t);
    var byParent = {}, gone = {}, stack = [], i, host, lab, ch;
    label = String(label || "").trim();
    for (i = 0; i < rows.length; i++) {
      host = parentLabOn(rows, rows[i].parent, rows[i].lab);
      if (!host) continue;
      if (!byParent[host]) byParent[host] = [];
      byParent[host].push(rows[i].lab);
    }
    for (i = 0; i < rows.length; i++) {
      if (rows[i].lab === label || sameRef(rows[i].lab, label)) stack.push(rows[i].lab);
    }
    if (!stack.length && label) stack.push(label);
    while (stack.length) {
      lab = stack.pop();
      if (gone[lab]) continue;
      gone[lab] = 1;
      ch = byParent[lab] || [];
      for (i = 0; i < ch.length; i++) {
        if (!gone[ch[i]]) stack.push(ch[i]);
      }
    }
    return gone;
  }
  function expandRefFamily(topicId, idxs) {
    var extra = [], seen = {}, i, j, fam, lab;
    idxs = idxs || [];
    for (i = 0; i < idxs.length; i++) seen[idxs[i]] = 1;
    for (i = 0; i < idxs.length; i++) {
      lab = String(topicRefs[idxs[i]].ref || "").trim();
      fam = familyLabs(topicId, lab);
      for (j = 0; j < topicRefs.length; j++) {
        if (seen[j]) continue;
        if (sid(topicRefs[j].topic_id) !== sid(topicId)) continue;
        if (!fam[String(topicRefs[j].ref || "").trim()]) continue;
        seen[j] = 1;
        extra.push(j);
      }
    }
    return idxs.concat(extra);
  }
  function detachOrphanParents(idxs) {
    var set = {}, i, j, r, p, kept;
    for (i = 0; i < idxs.length; i++) set[idxs[i]] = 1;
    for (i = 0; i < idxs.length; i++) {
      r = topicRefs[idxs[i]];
      if (!r) continue;
      p = String(r.parent || "").trim();
      if (!p) continue;
      kept = false;
      for (j = 0; j < idxs.length; j++) {
        if (String(topicRefs[idxs[j]].ref || "").trim() === p || sameRef(topicRefs[idxs[j]].ref, p)) {
          kept = true;
          break;
        }
      }
      if (!kept) delete r.parent;
    }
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
  function lowerRefs(t) {
    var out = [], seen = {}, i, r, lab, ids = {}, br;
    if (!t) return out;
    br = branchOf(t);
    for (i = 0; i < br.length; i++) {
      if (sid(br[i].id) === sid(t.id)) continue;
      ids[sid(br[i].id)] = 1;
    }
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
  function ownN(t) {
    return refDisplay(t).length;
  }
  function lowerN(t) {
    return lowerRefs(t).length;
  }
  function homeRef(t) {
    var list = ownRefs(t);
    return list.length ? list[0] : "";
  }
  function refOnTopic(t, label) {
    var labs, i, r;
    if (!t || !label) return false;
    labs = ownRefs(t);
    for (i = 0; i < labs.length; i++) {
      if (labs[i] === label || sameRef(labs[i], label)) return true;
    }
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(t.id)) continue;
      if (String(r.ref || "").trim() === label || sameRef(r.ref, label)) return true;
    }
    return false;
  }
  function ownerOfRef(label) {
    var p = sel ? find(topics, sel) : null;
    if (!p && lastRefTopic) p = find(topics, lastRefTopic);
    while (p) {
      if (refOnTopic(p, label)) return p;
      p = parentTopic(p);
    }
    return null;
  }
  function topicForOpenRef(refTopic) {
    var owner = lastRefTopic ? find(topics, lastRefTopic) : null;
    if (owner && openRef && refOnTopic(owner, openRef)) return owner;
    if (refTopic && openRef && refOnTopic(refTopic, openRef)) return refTopic;
    if (refTopic) return refTopic;
    return owner;
  }
  function collectRange(ids, ref) {
    var i, r, p, want, lab, a = 0, b = 0, fa, fb;
    want = parseRefParts(ref);
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      lab = String(r.ref || "").trim();
      if (!lab) continue;
      if (lab === ref) {
        fa = Number(r.from) || 0;
        fb = Number(r.to) || fa;
        a = a ? Math.min(a, fa || a) : fa;
        b = Math.max(b, fb);
        continue;
      }
      if (!want) continue;
      p = parseRefParts(lab);
      if (!p || p.book !== want.book || p.ch !== want.ch) continue;
      if (p.b < want.a || p.a > want.b) continue;
      fa = Number(r.from) || p.a;
      fb = Number(r.to) || p.b;
      a = a ? Math.min(a, fa) : fa;
      b = Math.max(b, fb);
    }
    if (!a && want) { a = want.a; b = want.b; }
    return { from: a, to: b };
  }
  function rangeFor(t, ref) {
    var own = {}, br, i, ids = {}, r;
    if (!t) return { from: 0, to: 0 };
    own[sid(t.id)] = 1;
    r = collectRange(own, ref);
    if (r.from) return r;
    br = branchOf(t);
    for (i = 0; i < br.length; i++) ids[sid(br[i].id)] = 1;
    return collectRange(ids, ref);
  }
  function refOwner() {
    var i, o;
    for (i = openStack.length - 1; i >= 0; i--) {
      o = openStack[i];
      if (o && o.mode === "refs") return find(topics, o.id);
    }
    return null;
  }
  function isLeaf(t) {
    return !!(t && kids(bySeq(), t).length === 0);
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
  function refDescIndex(topic) {
    var i, r, p, want, best = -1, bestSpan = -1, span;
    if (!topic || !openRef) return -1;
    want = parseRefParts(openRef);
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topic.id)) continue;
      if (sameRef(r.ref, openRef) || String(r.ref || "").trim() === String(openRef).trim()) return i;
      p = parseRefParts(r.ref);
      if (!want || !p || p.book !== want.book || p.ch !== want.ch) continue;
      if (p.b < want.a || p.a > want.b) continue;
      span = Math.min(p.b, want.b) - Math.max(p.a, want.a) + 1;
      if (span > bestSpan) {
        bestSpan = span;
        best = i;
      }
    }
    return best;
  }
  function glossMark(desc) {
    var m = String(desc || "").match(/<!--ewg:([\s\S]*?)-->/);
    return m ? m[1] : "";
  }
  function stripGlossMark(desc) {
    return String(desc || "").replace(/\s*<!--ewg:[\s\S]*?-->/g, "").replace(/\n+$/, "");
  }
  function keepGlossMark(note, full) {
    var g = glossMark(full);
    var n = stripGlossMark(note);
    if (!g) return n;
    return n ? (n + "<!--ewg:" + g + "-->") : ("<!--ewg:" + g + "-->");
  }
  function descriptionForOpen(topic) {
    var i = refDescIndex(topic);
    if (i < 0) return "";
    return stripGlossMark(topicRefs[i].description || "");
  }
  function saveOpenDescription(topic, text) {
    var i, p, row;
    if (!topic || !openRef) return;
    text = String(text || "").replace(/\n+$/, "");
    i = refDescIndex(topic);
    if (i >= 0) {
      topicRefs[i].description = keepGlossMark(text, topicRefs[i].description);
    } else if (text.trim()) {
      p = parseRefParts(openRef);
      row = {
        topic_id: topic.id,
        ref: openRef,
        from: p ? p.a : 0,
        to: p ? p.b : 0,
        description: text
      };
      topicRefs.push(row);
    }
    saveTopicRefs();
  }
  function rowsMatchingRef(ids, label) {
    var want = parseRefParts(label);
    var out = [], i, r, lab, p;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      lab = String(r.ref || "").trim();
      if (!lab) continue;
      if (lab === label || sameRef(lab, label)) {
        out.push(i);
        continue;
      }
      if (!want) continue;
      p = parseRefParts(lab);
      if (p && p.book === want.book && p.ch === want.ch && p.b >= want.a && p.a <= want.b) out.push(i);
    }
    return out;
  }
  function shownRef(owner, typed) {
    var list = ownRefs(owner);
    var i, p, want = parseRefParts(typed);
    for (i = 0; i < list.length; i++) {
      if (list[i] === typed || sameRef(list[i], typed)) return list[i];
    }
    if (!want) return typed;
    for (i = 0; i < list.length; i++) {
      p = parseRefParts(list[i]);
      if (p && p.book === want.book && p.ch === want.ch && p.a <= want.a && p.b >= want.b) return list[i];
    }
    return typed;
  }
  function retargetRefParent(topicId, oldLabel, newLabel) {
    var i, r, p;
    oldLabel = String(oldLabel || "").trim();
    newLabel = String(newLabel || "").trim();
    if (!oldLabel || !newLabel || oldLabel === newLabel) return;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topicId)) continue;
      p = String(r.parent || "").trim();
      if (p === oldLabel || sameRef(p, oldLabel)) r.parent = newLabel;
    }
  }
  function editRefLabel(oldLabel, newLabel, topicId) {
    var owner = (topicId != null && topicId !== "") ? find(topics, topicId) : null;
    var ids = {}, idxs, p, del, i;
    if (!owner) owner = refOwner();
    newLabel = String(newLabel || "").trim();
    if (!owner) return;
    if (!newLabel || newLabel === oldLabel) {
      paint();
      return;
    }
    ids[sid(owner.id)] = 1;
    idxs = rowsMatchingRef(ids, oldLabel);
    p = parseRefParts(newLabel);
    if (idxs.length === 1) {
      topicRefs[idxs[0]].ref = newLabel;
      if (p) {
        topicRefs[idxs[0]].from = p.a;
        topicRefs[idxs[0]].to = p.b;
      }
    } else {
      del = {};
      var keepDesc = idxs.length ? String(topicRefs[idxs[0]].description || "") : "";
      var keepParent = idxs.length ? String(topicRefs[idxs[0]].parent || "") : "";
      var keepVersion = idxs.length ? String(topicRefs[idxs[0]].version || "") : "";
      for (i = 0; i < idxs.length; i++) del[idxs[i]] = 1;
      if (idxs.length) topicRefs = topicRefs.filter(function (r, n) { return !del[n]; });
      topicRefs.push({
        topic_id: owner.id,
        ref: newLabel,
        from: p ? p.a : 0,
        to: p ? p.b : 0,
        description: keepDesc,
        parent: keepParent,
        version: keepVersion
      });
    }
    retargetRefParent(owner.id, oldLabel, newLabel);
    sel = sid(owner.id);
    lastRefTopic = sel;
    openRef = shownRef(owner, newLabel);
    viewChap = chapterOf(openRef);
    lastOpenRef = openRef;
    hitPick = false;
    hitStart = 0;
    hitEnd = 0;
    if (verseEditRef === oldLabel) {
      verseDirty = false;
      verseDraft = "";
      verseEditRef = "";
    }
    saveTopicRefs();
    paint();
    offerJoin(owner, newLabel);
  }
  function rangesTouch(a, b) {
    if (!a || !b) return false;
    if (a.book !== b.book || a.ch !== b.ch) return false;
    return a.b + 1 >= b.a && b.b + 1 >= a.a;
  }
  function refParentKey(topic, lab) {
    var rows = topicRefRows(topic), i, host;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].lab !== lab && !sameRef(rows[i].lab, lab)) continue;
      host = parentLabOn(rows, rows[i].parent, rows[i].lab);
      return host || "";
    }
    return "";
  }
  function touchingNeighbors(topic, label) {
    var rows = topicRefRows(topic);
    var mine = parseRefParts(label);
    var mineParent = refParentKey(topic, label);
    var out = [], i, p, host;
    if (!topic || !mine) return out;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].lab === label || sameRef(rows[i].lab, label)) continue;
      p = parseRefParts(rows[i].lab);
      if (!rangesTouch(mine, p)) continue;
      host = parentLabOn(rows, rows[i].parent, rows[i].lab) || "";
      if (host !== mineParent) continue;
      out.push(rows[i].lab);
    }
    return sortRefLabs(out);
  }
  function boxEvent(label) {
    var nodes = document.querySelectorAll(".tbox[data-ref]"), i, r;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-ref") !== label) continue;
      r = nodes[i].getBoundingClientRect();
      return { clientX: r.left, clientY: r.bottom + 4, preventDefault: function () {}, stopPropagation: function () {} };
    }
    return { clientX: 24, clientY: 80, preventDefault: function () {}, stopPropagation: function () {} };
  }
  function joinTouched(topic, labels) {
    var parts = [], i, k, r, lab, acc, joined, idxs = [], keep, desc = [], parent = "", drop = {};
    if (!topic || !labels || labels.length < 2) return;
    for (i = 0; i < labels.length; i++) {
      k = parseRefParts(labels[i]);
      if (k) parts.push(k);
    }
    if (parts.length < 2) return;
    acc = { book: parts[0].book, ch: parts[0].ch, a: parts[0].a, b: parts[0].b };
    for (i = 1; i < parts.length; i++) {
      if (parts[i].a < acc.a) acc.a = parts[i].a;
      if (parts[i].b > acc.b) acc.b = parts[i].b;
    }
    joined = joinRef(acc);
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topic.id)) continue;
      lab = String(r.ref || "").trim();
      for (k = 0; k < labels.length; k++) {
        if (lab === labels[k] || sameRef(lab, labels[k])) { idxs.push(i); break; }
      }
    }
    if (idxs.length < 2) return;
    keep = idxs[0];
    for (i = 0; i < idxs.length; i++) {
      r = topicRefs[idxs[i]];
      lab = String(r.description || "").trim();
      if (lab && desc.indexOf(lab) < 0) desc.push(lab);
      if (!parent && r.parent) parent = String(r.parent);
    }
    topicRefs[keep].ref = joined;
    topicRefs[keep].from = acc.a;
    topicRefs[keep].to = acc.b;
    if (desc.length) topicRefs[keep].description = desc.join("\n");
    if (parent) topicRefs[keep].parent = parent;
    for (i = 1; i < idxs.length; i++) drop[idxs[i]] = 1;
    for (i = 0; i < topicRefs.length; i++) {
      if (drop[i]) continue;
      lab = String(topicRefs[i].parent || "").trim();
      if (!lab) continue;
      for (k = 0; k < labels.length; k++) {
        if (lab === labels[k] || sameRef(lab, labels[k])) topicRefs[i].parent = joined;
      }
    }
    topicRefs = topicRefs.filter(function (row, n) { return !drop[n]; });
    openRef = joined;
    lastRefTopic = sid(topic.id);
    saveTopicRefs();
    paint();
  }
  function offerJoin(topic, label) {
    var neighbors = touchingNeighbors(topic, label);
    var title, tit;
    if (!neighbors.length) return;
    title = neighbors.length === 1
      ? ("Join with " + neighbors[0] + "?")
      : ("Join with " + neighbors.join(" and ") + "?");
    showRefMenu(boxEvent(label), "join", {
      yes: function () { joinTouched(topic, [label].concat(neighbors)); },
      no: function () {}
    });
    tit = document.querySelector("#sn-ref-menu .sn-rhm-title");
    if (tit) tit.textContent = title;
  }
  function moveRefRecord(label, fromId, dest) {
    var want, idxs, i, r, lab, p;
    if (!dest || fromId == null || fromId === "") return false;
    if (sid(fromId) === sid(dest.id)) return false;
    label = String(label || "").trim();
    if (!label) return false;
    want = parseRefParts(label);
    idxs = [];
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(fromId)) continue;
      lab = String(r.ref || "").trim();
      if (!lab) continue;
      if (lab === label || sameRef(lab, label)) { idxs.push(i); continue; }
      if (!want) continue;
      p = parseRefParts(lab);
      if (!p || p.book !== want.book || p.ch !== want.ch) continue;
      if (p.a >= want.a && p.b <= want.b) idxs.push(i);
    }
    if (!idxs.length) return false;
    idxs = expandRefFamily(fromId, idxs);
    detachOrphanParents(idxs);
    var oldIds = [];
    for (i = 0; i < idxs.length; i++) oldIds.push(topicRefs[idxs[i]].topic_id);
    for (i = 0; i < idxs.length; i++) topicRefs[idxs[i]].topic_id = dest.id;
    saveTopicRefs(function (d) {
      if (!d || d.error || d.ok === false) {
        for (i = 0; i < idxs.length; i++) topicRefs[idxs[i]].topic_id = oldIds[i];
        paint();
        return;
      }
      pendingMove = null;
      sel = sid(dest.id);
      lastRefTopic = sel;
      openRef = label;
      loadTopics(paint);
    });
    return true;
  }
  function moveRefToTopic(label, fromId, dest) {
    var src = find(topics, fromId);
    var ids = {}, br, i, idxs, j, idx, r, destIdx, fa, fb, del, rng;
    if (!src || !dest || sid(src.id) === sid(dest.id)) return;
    br = branchOf(src);
    for (i = 0; i < br.length; i++) ids[sid(br[i].id)] = 1;
    idxs = rowsMatchingRef(ids, label);
    idxs = expandRefFamily(src.id, idxs);
    detachOrphanParents(idxs);
    if (!idxs.length) {
      rng = rangeFor(src, label);
      setTopicRange(dest.id, label, rng.from || 0, rng.to || rng.from || 0);
      saveTopicRefs();
      paint();
      return;
    }
    destIdx = refRowIndex(dest.id, label);
    del = {};
    for (j = 0; j < idxs.length; j++) {
      idx = idxs[j];
      r = topicRefs[idx];
      if (sid(r.topic_id) === sid(dest.id)) continue;
      if (destIdx >= 0 && destIdx !== idx) {
        fa = Number(topicRefs[destIdx].from) || 0;
        fb = Number(topicRefs[destIdx].to) || fa;
        if (Number(r.from)) fa = fa ? Math.min(fa, Number(r.from)) : Number(r.from);
        if (Number(r.to)) fb = Math.max(fb, Number(r.to));
        topicRefs[destIdx].from = fa;
        topicRefs[destIdx].to = fb;
        if (!String(topicRefs[destIdx].description || "").trim() && String(r.description || "").trim()) {
          topicRefs[destIdx].description = r.description;
        }
        del[idx] = 1;
      } else {
        r.topic_id = dest.id;
        destIdx = idx;
      }
    }
    if (Object.keys(del).length) topicRefs = topicRefs.filter(function (row, n) { return !del[n]; });
    sel = sid(dest.id);
    lastRefTopic = sid(dest.id);
    openRef = label;
    if (!hideCountBtns()) {
      var dDepth = (dest.level || 1) - 2;
      if (dDepth >= 0) {
        openStack.length = dDepth;
        openStack[dDepth] = { id: sid(dest.id), mode: "refs" };
      }
    }
    saveTopicRefs();
    paint();
  }
  function removeTopicKeepChildren(t) {
    var list, i, start, lv, parent, id;
    if (!t || (t.level || 1) < 2) return false;
    list = bySeq();
    start = -1;
    for (i = 0; i < list.length; i++) {
      if (sid(list[i].id) === sid(t.id)) { start = i; lv = list[i].level || 1; break; }
    }
    if (start < 0) return false;
    parent = parentOf(t);
    id = sid(t.id);
    list.splice(start, 1);
    for (i = start; i < list.length; i++) {
      if ((list[i].level || 1) <= lv) break;
      list[i].level = Math.max(2, (list[i].level || 1) - 1);
    }
    list.forEach(function (x, n) { x.seq = n + 1; });
    topics = list;
    if (descOpen && sid(descId) === id) hideDesc();
    if (sel && sid(sel) === id) sel = parent ? sid(parent.id) : null;
    openStack = openStack.filter(function (s) { return s && sid(s.id) !== id; });
    return true;
  }
  function showDestTopic(dest) {
    var anc = [], p;
    if (!dest) return;
    p = parentOf(dest);
    while (p && (p.level || 1) >= 2) {
      anc.unshift(p);
      p = parentOf(p);
    }
    openStack = anc.map(function (x) { return { id: sid(x.id), mode: "topics" }; });
    sel = sid(dest.id);
    lastRefTopic = sel;
  }
  function moveAllRefs(from, dest) {
    var parent, lv, nKids, after, snapRefs, snapTopics, i, j, r, lab, destIdx, del, fa, fb, st;
    if (!from || !dest || sid(from.id) === sid(dest.id)) return;
    if ((from.level || 1) < 2 || !canEditDesc()) return;
    parent = parentOf(from);
    lv = from.level || 1;
    nKids = kids(bySeq(), from).length;
    after = siblingCount(parent, lv, from.id) + nKids;
    if (after > SIB_CAP) {
      st = document.getElementById("status");
      if (st) st.textContent = "That's the limit.";
      pendingMoveRefs = null;
      return;
    }
    snapRefs = JSON.parse(JSON.stringify(topicRefs));
    snapTopics = JSON.parse(JSON.stringify(topics));
    del = {};
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!r || sid(r.topic_id) !== sid(from.id)) continue;
      lab = String(r.ref || "").trim();
      if (!lab) { del[i] = 1; continue; }
      destIdx = -1;
      for (j = 0; j < topicRefs.length; j++) {
        if (j === i || del[j]) continue;
        if (sid(topicRefs[j].topic_id) !== sid(dest.id)) continue;
        if (String(topicRefs[j].ref || "").trim() === lab || sameRef(topicRefs[j].ref, lab)) { destIdx = j; break; }
      }
      if (destIdx >= 0) {
        fa = Number(topicRefs[destIdx].from) || 0;
        fb = Number(topicRefs[destIdx].to) || fa;
        if (Number(r.from)) fa = fa ? Math.min(fa, Number(r.from)) : Number(r.from);
        if (Number(r.to)) fb = Math.max(fb, Number(r.to));
        topicRefs[destIdx].from = fa;
        topicRefs[destIdx].to = fb;
        if (!String(topicRefs[destIdx].description || "").trim() && String(r.description || "").trim()) {
          topicRefs[destIdx].description = r.description;
        }
        del[i] = 1;
      } else {
        r.topic_id = dest.id;
      }
    }
    if (Object.keys(del).length) topicRefs = topicRefs.filter(function (row, n) { return !del[n]; });
    if (!removeTopicKeepChildren(from)) {
      topicRefs = snapRefs;
      topics = snapTopics;
      return;
    }
    pendingMove = null;
    pendingMoveRefs = null;
    showDestTopic(dest);
    saveTopicRefs(function (d) {
      if (!d || d.error || d.ok === false) {
        topicRefs = snapRefs;
        topics = snapTopics;
        paint();
        st = document.getElementById("status");
        if (st) st.textContent = (d && d.error) || "Could not move.";
        return;
      }
      saveTopics("Moved.");
    });
    paint();
  }
  function deleteTopic(t) {
    var branch, gone, parent, i;
    if (!t || !canEditDesc()) return;
    if ((t.level || 1) < 2) return;
    branch = branchOf(t);
    if (!branch.length) return;
    gone = {};
    for (i = 0; i < branch.length; i++) gone[sid(branch[i].id)] = 1;
    parent = parentOf(t);
    topics = bySeq().filter(function (x) { return !gone[sid(x.id)]; });
    topics.forEach(function (x, n) { x.seq = n + 1; });
    topicRefs = topicRefs.filter(function (r) { return !gone[sid(r.topic_id)]; });
    if (openRef && lastRefTopic && gone[sid(lastRefTopic)]) openRef = null;
    if (lastRefTopic && gone[sid(lastRefTopic)]) lastRefTopic = null;
    if (descOpen && gone[sid(descId)]) hideDesc();
    if (sel && gone[sid(sel)]) sel = parent ? sid(parent.id) : null;
    openStack = openStack.filter(function (s) { return s && !gone[sid(s.id)]; });
    saveTopicRefs(function () { saveTopics("Deleted."); });
    paint();
  }
  function deleteRefFromTopic(label, topicId) {
    var gone, lab;
    if (!label || topicId == null || topicId === "") return;
    gone = familyLabs(topicId, label);
    topicRefs = topicRefs.filter(function (r) {
      if (sid(r.topic_id) !== sid(topicId)) return true;
      lab = String(r.ref || "").trim();
      if (gone[lab] || sameRef(r.ref, label) || lab === label) return false;
      return true;
    });
    if (openRef && (gone[openRef] || sameRef(openRef, label) || openRef === label)) openRef = null;
    saveTopicRefs();
    paint();
  }
  function topicUnderPoint(x, y) {
    var el = document.elementFromPoint(x, y);
    var node = el && el.closest && el.closest("[data-id]");
    if (!node || node.getAttribute("data-ref")) return null;
    return find(topics, node.getAttribute("data-id"));
  }
  function openForDrag(id) {
    var t, n, depth;
    if (!drag || !drag.moved) return;
    t = find(topics, id);
    if (!t) return;
    n = kids(bySeq(), t).length;
    if (!n) return;
    depth = (t.level || 1) - 2;
    if (depth < 0) return;
    if (openStack[depth] && openStack[depth].id === sid(t.id) && openStack[depth].mode === "topics") return;
    sel = sid(t.id);
    openStack.length = depth;
    openStack[depth] = { id: sid(t.id), mode: "topics" };
    paint();
  }
  function sameParent(a, b) {
    var pa = parentOf(a), pb = parentOf(b);
    if (!pa && !pb) return true;
    return !!(pa && pb && sid(pa.id) === sid(pb.id));
  }
  function dropLine() {
    var el = document.getElementById("topic-drop-line");
    if (!el) {
      el = document.createElement("div");
      el.id = "topic-drop-line";
      el.className = "topic-drop-line";
      document.body.appendChild(el);
    }
    return el;
  }
  function clearDropTarget() {
    var prev = document.querySelectorAll(".tbox.drop-target");
    for (var i = 0; i < prev.length; i++) prev[i].classList.remove("drop-target");
  }
  function showDropLine(x, y, w) {
    clearDropTarget();
    var line = dropLine();
    line.style.left = Math.round(x) + "px";
    line.style.width = Math.max(24, Math.round(w)) + "px";
    line.style.top = (Math.round(y) - 1) + "px";
  }
  function setRefDropHighlight(topicId) {
    var prev = document.querySelectorAll(".tbox.ref-drop-target");
    for (var i = 0; i < prev.length; i++) prev[i].classList.remove("ref-drop-target");
    if (!topicId) return;
    var el = document.querySelector('.tbox[data-id="' + sid(topicId) + '"]:not([data-ref])');
    if (el) el.classList.add("ref-drop-target");
  }
  function hideDropLine() {
    var el = document.getElementById("topic-drop-line");
    if (el && el.parentNode) el.parentNode.removeChild(el);
    clearDropTarget();
  }
  function isInBranch(from, target) {
    if (!from || !target) return false;
    var br = branchOf(from);
    for (var i = 0; i < br.length; i++) {
      if (sid(br[i].id) === sid(target.id)) return true;
    }
    return false;
  }
  function topicDropAt(ev) {
    var t, box, after, r, curParent;
    if (!ev || !topicDrag || !topicDrag.from) return null;
    t = topicUnderPoint(ev.clientX, ev.clientY);
    if (!t) return null;
    if (isInBranch(topicDrag.from, t)) return null;
    box = document.querySelector('.tbox[data-id="' + sid(t.id) + '"]:not([data-ref])');
    if ((t.level || 1) === (topicDrag.from.level || 1) && sameParent(t, topicDrag.from)) {
      clearDropTarget();
      after = false;
      if (box) {
        r = box.getBoundingClientRect();
        after = ev.clientY > (r.top + r.height / 2);
        var line = dropLine();
        line.style.left = r.left + "px";
        line.style.width = r.width + "px";
        line.style.top = (after ? r.bottom : r.top) - 1 + "px";
      }
      return { mode: "reorder", dest: t, after: after };
    }
    curParent = parentOf(topicDrag.from);
    if (curParent && sid(curParent.id) === sid(t.id)) return null;
    var lineEl = document.getElementById("topic-drop-line");
    if (lineEl && lineEl.parentNode) lineEl.parentNode.removeChild(lineEl);
    clearDropTarget();
    if (box) box.classList.add("drop-target");
    return { mode: "reparent", dest: t };
  }
  function moveTopicInLevel(from, dest, after) {
    var list, i, k, destI, at, branch;
    if (!from || !dest) return;
    if (sid(from.id) === sid(dest.id)) return;
    if ((from.level || 1) !== (dest.level || 1)) return;
    if (!sameParent(from, dest)) return;
    list = bySeq();
    i = -1;
    for (k = 0; k < list.length; k++) {
      if (sid(list[k].id) === sid(from.id)) { i = k; break; }
    }
    if (i < 0) return;
    branch = takeBranch(list, i);
    destI = -1;
    for (k = 0; k < list.length; k++) {
      if (sid(list[k].id) === sid(dest.id)) { destI = k; break; }
    }
    if (destI < 0) return;
    at = destI;
    if (after) {
      at = destI + 1;
      while (at < list.length && (list[at].level || 1) > (dest.level || 1)) at += 1;
    }
    list.splice.apply(list, [at, 0].concat(branch));
    list.forEach(function (x, n) { x.seq = n + 1; });
    topics = list;
    sel = sid(from.id);
    (function showMoved() {
      var depth = (from.level || 1) - 2;
      var anc = [];
      var p = parentOf(from);
      while (p && (p.level || 1) >= 2) {
        anc.unshift(p);
        p = parentOf(p);
      }
      openStack = anc.map(function (x) { return { id: sid(x.id), mode: "topics" }; });
      if (depth >= 0) {
        openStack[depth] = { id: sid(from.id), mode: "topics" };
        openStack.length = depth + 1;
      }
    })();
    saveTopics();
    paint();
  }
  function moveTopicUnderParent(from, dest) {
    var list, i, k, destI, at, branch, delta;
    if (!from || !dest) return;
    if (isInBranch(from, dest)) return;
    var curParent = parentOf(from);
    if (curParent && sid(curParent.id) === sid(dest.id)) return;
    list = bySeq();
    i = -1;
    for (k = 0; k < list.length; k++) {
      if (sid(list[k].id) === sid(from.id)) { i = k; break; }
    }
    if (i < 0) return;
    branch = takeBranch(list, i);
    delta = ((dest.level || 1) + 1) - (from.level || 1);
    if (delta !== 0) {
      for (k = 0; k < branch.length; k++) {
        branch[k].level = Math.max(2, (branch[k].level || 1) + delta);
      }
    }
    destI = -1;
    for (k = 0; k < list.length; k++) {
      if (sid(list[k].id) === sid(dest.id)) { destI = k; break; }
    }
    if (destI < 0) return;
    at = destI + 1;
    while (at < list.length && (list[at].level || 1) > (dest.level || 1)) at += 1;
    list.splice.apply(list, [at, 0].concat(branch));
    list.forEach(function (x, n) { x.seq = n + 1; });
    topics = list;
    sel = sid(from.id);
    (function showMoved() {
      var depth = (from.level || 1) - 2;
      var anc = [];
      var p = parentOf(from);
      while (p && (p.level || 1) >= 2) {
        anc.unshift(p);
        p = parentOf(p);
      }
      openStack = anc.map(function (x) { return { id: sid(x.id), mode: "topics" }; });
      if (depth >= 0) {
        openStack[depth] = { id: sid(from.id), mode: "topics" };
        openStack.length = depth + 1;
      }
    })();
    saveTopics("Moved.");
    paint();
  }
  function beginTopicDrag(from, ev) {
    if (!canEditChapter() || !from) return;
    topicDrag = {
      from: from,
      sx: ev.clientX,
      sy: ev.clientY,
      moved: false,
      ghost: null
    };
  }
  function endTopicDrag(ev) {
    var moved = topicDrag && topicDrag.moved;
    var from = topicDrag && topicDrag.from;
    var hit = (moved && ev && from) ? topicDropAt(ev) : null;
    hideDropLine();
    if (topicDrag && topicDrag.ghost && topicDrag.ghost.parentNode) topicDrag.ghost.parentNode.removeChild(topicDrag.ghost);
    topicDrag = null;
    document.body.style.cursor = "";
    if (moved) skipTopicClick = true;
    if (hit) {
      if (hit.mode === "reparent") moveTopicUnderParent(from, hit.dest);
      else moveTopicInLevel(from, hit.dest, hit.after);
    }
  }
  function beginRefDrag(label, ev, topicId) {
    if (onWww()) return;
    var owner = topicId ? find(topics, topicId) : refOwner();
    if (!owner && lastRefTopic) owner = find(topics, lastRefTopic);
    drag = {
      label: label,
      fromId: owner ? owner.id : (topicId || null),
      sx: ev.clientX,
      sy: ev.clientY,
      moved: false,
      ghost: null,
      hoverTimer: null,
      hoverId: null
    };
  }
  function refDropAt(ev, fromId, dragLabel) {
    if (!ev || !fromId) return null;
    var boxes = document.querySelectorAll('.tbox[data-ref][data-id="' + sid(fromId) + '"]');
    if (!boxes || boxes.length < 2) return null;
    var best = null, i, b, r, lab, mid, dist, minTop = Infinity, maxBot = -Infinity;
    for (i = 0; i < boxes.length; i++) {
      r = boxes[i].getBoundingClientRect();
      if (r.top < minTop) minTop = r.top;
      if (r.bottom > maxBot) maxBot = r.bottom;
    }
    if (ev.clientY < minTop - 80 || ev.clientY > maxBot + 120) return null;
    for (i = 0; i < boxes.length; i++) {
      b = boxes[i];
      lab = b.getAttribute("data-ref");
      if (lab === dragLabel) continue;
      r = b.getBoundingClientRect();
      if (ev.clientX < r.left - 36 || ev.clientX > r.right + 36) continue;
      mid = r.top + r.height / 2;
      dist = Math.abs(ev.clientY - mid);
      if (!best || dist < best.dist) {
        best = {
          dist: dist,
          label: lab,
          before: ev.clientY < mid,
          lineX: r.left,
          lineY: ev.clientY < mid ? r.top : r.bottom,
          lineW: r.width
        };
      }
    }
    return best;
  }
  function reorderRefInTopic(label, fromId, targetLabel, before) {
    var topic = find(topics, fromId);
    if (!topic || !label || !targetLabel || label === targetLabel) return;
    var oldOrder = refDisplay(topic).map(function (row) { return row.lab; });
    var indices = [], rows = [], i;
    for (i = 0; i < topicRefs.length; i++) {
      if (sid(topicRefs[i].topic_id) === sid(fromId)) {
        indices.push(i);
        rows.push(topicRefs[i]);
      }
    }
    var srcIdx = -1, dstIdx = -1;
    for (i = 0; i < rows.length; i++) {
      if (String(rows[i].ref || "").trim() === label) srcIdx = i;
      if (String(rows[i].ref || "").trim() === targetLabel) dstIdx = i;
    }
    if (srcIdx < 0 || dstIdx < 0 || srcIdx === dstIdx) return;
    var movedRow = rows.splice(srcIdx, 1)[0];
    if (srcIdx < dstIdx) dstIdx -= 1;
    var insertAt = before ? dstIdx : dstIdx + 1;
    rows.splice(insertAt, 0, movedRow);
    for (i = 0; i < indices.length; i++) {
      topicRefs[indices[i]] = rows[i];
    }
    // Automatically renumber [1], [2], ... footnote badges in the topic description to stay in sync
    var newOrder = refDisplay(topic).map(function (row) { return row.lab; });
    var mapNum = {};
    for (i = 0; i < oldOrder.length; i++) {
      var ni = newOrder.indexOf(oldOrder[i]);
      if (ni >= 0) mapNum[i + 1] = ni + 1;
    }
    var descChanged = false;
    var curDesc = String(topic.description || "");
    if (curDesc && /\[\d+\]/.test(curDesc)) {
      var nextDesc = curDesc.replace(/\[(\d+)\]/g, function (m, d) {
        var oldN = parseInt(d, 10);
        return mapNum[oldN] ? ("[" + mapNum[oldN] + "]") : m;
      });
      if (nextDesc !== curDesc) {
        topic.description = nextDesc;
        descChanged = true;
      }
    }
    saveTopicRefs();
    if (descChanged) saveTopics();
    paint();
  }
  function endRefDrag(ev) {
    var moved = drag && drag.moved;
    var label = drag && drag.label;
    var fromId = drag && drag.fromId;
    var drop = null;
    var refDrop = null;
    if (drag && drag.hoverTimer) clearTimeout(drag.hoverTimer);
    if (drag && drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (typeof hideDropLine === "function") hideDropLine();
    setRefDropHighlight(null);
    if (moved && ev) {
      drop = topicUnderPoint(ev.clientX, ev.clientY);
      if (!(drop && fromId && sid(drop.id) !== sid(fromId))) {
        if (!onWww() && fromId) refDrop = refDropAt(ev, fromId, label);
      }
    }
    drag = null;
    document.body.style.cursor = "";
    if (moved) skipRefClick = true;
    if (moved && drop && fromId && sid(drop.id) !== sid(fromId)) {
      moveRefToTopic(label, fromId, drop);
    } else if (moved && refDrop && fromId) {
      reorderRefInTopic(label, fromId, refDrop.label, refDrop.before);
    }
  }
  function hideRefMenu() {
    var m = document.getElementById("sn-ref-menu");
    if (m) m.hidden = true;
    pendingRefEdit = null;
    pendingActs = null;
  }
  function showRefMenu(ev, part, acts) {
    var m = document.getElementById("sn-ref-menu");
    var r, x, y, tit, spec, items, i, sel, b, btns;
    if (!m) return;
    m.classList.toggle("ask", part === "deleteAsk");
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    acts = acts || {};
    pendingActs = acts;
    pendingRefEdit = acts.edit || null;
    spec = rhm[part] || { title: part || "Menu", items: [] };
    items = spec.items ? spec.items.slice() : [];
    if (part === "topic" && !onDevelopOnly()) items = items.filter(function (it) { return it !== "Add notes"; });
    if (part === "topic" && !canEditDesc()) items = items.filter(function (it) { return it !== "Delete" && it !== "Move all references" && it !== "Add notes"; });
    if (part === "topic" && acts.moveTo && items.indexOf("Move To") < 0) items.push("Move To");
    tit = m.querySelector(".sn-rhm-title");
    if (tit) tit.textContent = spec.title || part || "Menu";
    btns = m.querySelectorAll("button");
    for (i = 0; i < btns.length; i++) btns[i].hidden = true;
    for (i = 0; i < items.length; i++) {
      sel = RHM_ITEM[items[i]];
      b = sel ? m.querySelector(sel) : null;
      if (b) b.hidden = false;
    }
    rhmLock = Date.now() + 80;
    m.hidden = false;
    if (ev && ev.clientX != null) {
      x = ev.clientX;
      y = ev.clientY;
      m.style.left = x + "px";
      m.style.top = y + "px";
      r = m.getBoundingClientRect();
      if (r.right > window.innerWidth - 8) m.style.left = Math.max(8, window.innerWidth - r.width - 8) + "px";
      if (r.bottom > window.innerHeight - 8) m.style.top = Math.max(8, window.innerHeight - r.height - 8) + "px";
    }
  }
  function refRowIndex(topicId, ref) {
    var i, r;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topicId)) continue;
      if (sameRef(r.ref, ref)) return i;
    }
    return -1;
  }
  function refRowIndexByChap(topicId, book, ch) {
    var i, r, p;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (sid(r.topic_id) !== sid(topicId)) continue;
      p = parseRefParts(r.ref);
      if (p && p.book === book && p.ch === ch) return i;
    }
    return -1;
  }
  function unionKidsChapter(t, book, ch) {
    var br = branchOf(t);
    var ids = {}, i, r, p, a = 0, b = 0, fa, fb, found = false;
    for (i = 1; i < br.length; i++) ids[sid(br[i].id)] = 1;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      p = parseRefParts(r.ref);
      if (!p || p.book !== book || p.ch !== ch) continue;
      found = true;
      fa = Number(r.from) || p.a;
      fb = Number(r.to) || p.b;
      a = a ? Math.min(a, fa) : fa;
      b = Math.max(b, fb);
    }
    if (!found) return null;
    return { from: a, to: b };
  }
  function setTopicRange(topicId, ref, from, to) {
    var i = refRowIndex(topicId, ref);
    if (i >= 0) {
      topicRefs[i].from = from;
      topicRefs[i].to = to;
      if (!topicRefs[i].ref) topicRefs[i].ref = ref;
    } else {
      topicRefs.push({ topic_id: topicId, ref: ref, from: from, to: to, description: "" });
    }
  }
  function clipTopicRange(topicId, ref, from, to) {
    var i = refRowIndex(topicId, ref);
    var fa, fb, a, b;
    if (i < 0) return;
    fa = Number(topicRefs[i].from) || from;
    fb = Number(topicRefs[i].to) || to;
    a = Math.max(from, Math.min(fa, to));
    b = Math.min(to, Math.max(fb, from));
    if (a > b) { a = from; b = to; }
    topicRefs[i].from = a;
    topicRefs[i].to = b;
  }
  function unionKidsRange(t, ref) {
    var br = branchOf(t);
    var ids = {}, i, found = false, r;
    for (i = 1; i < br.length; i++) ids[sid(br[i].id)] = 1;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!ids[sid(r.topic_id)]) continue;
      if (sameRef(r.ref, ref)) { found = true; break; }
    }
    if (!found) return null;
    return collectRange(ids, ref);
  }
  var refSave = Promise.resolve();
  function saveTopicRefs(done) {
    var payload = topicRefs.map(function (r) {
      var item = {
        topic_id: r.topic_id,
        ref: r.ref,
        from: r.from,
        to: r.to,
        description: String(r.description || "")
      };
      var p = String(r.parent || "").trim();
      if (p) item.parent = p;
      var v = String(r.version || "").trim().toUpperCase();
      if (v && v !== "NKJV") item.version = v;
      return item;
    });
    var job = refSave.then(function () {
      return fetch("/dotl/topic-refs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refs: payload })
      }).then(function (r) { return r.json(); });
    }).then(function (d) {
      if (done) done(d);
      return d;
    }).catch(function () {
      if (done) done({ error: "Could not save." });
    });
    refSave = job.catch(function () {});
    return job;
  }
  function applyHighlight(from, to) {
    var t = refOwner();
    var a, b, oldRef, oldParts, parts, newLab, idx, gm;
    if (!t && lastRefTopic) t = find(topics, lastRefTopic);
    if (!t || !openRef) return;
    a = Math.min(from, to);
    b = Math.max(from, to);
    oldRef = openRef;
    oldParts = parseRefParts(oldRef);
    parts = viewChap
      ? { book: viewChap.abbr, ch: viewChap.ch, a: a, b: b }
      : (oldParts ? { book: oldParts.book, ch: oldParts.ch, a: a, b: b } : null);
    if (!parts) return;
    var keepGloss = !!(oldParts && oldParts.book === parts.book && oldParts.ch === parts.ch && oldParts.a === a && oldParts.b === b);
    newLab = joinRef(parts);
    if (keepGloss) {
      gm = String(oldRef).match(/(\s+\([^)]*\)(?:\s+\([^)]*\))*)$/);
      if (gm) newLab += gm[1];
    }
    idx = refRowIndex(t.id, oldRef);
    if (idx < 0 && oldParts) idx = refRowIndexByChap(t.id, oldParts.book, oldParts.ch);
    if (idx < 0) idx = refRowIndexByChap(t.id, parts.book, parts.ch);
    var keepDesc = idx >= 0 ? String(topicRefs[idx].description || "") : "";
    if (idx >= 0) {
      topicRefs[idx].ref = newLab;
      topicRefs[idx].from = a;
      topicRefs[idx].to = b;
    } else {
      topicRefs.push({ topic_id: t.id, ref: newLab, from: a, to: b, description: keepDesc });
    }
    retargetRefParent(t.id, oldRef, newLab);
    openRef = newLab;
    lastOpenRef = newLab;
    viewChap = chapterOf(newLab);
    chapContext = false;
    hitStart = 0;
    hitEnd = 0;
    saveTopicRefs();
    paint();
  }
  function pickVerse(n) {
    if (!hitPick) return;
    if (!hitStart || hitEnd) {
      hitStart = n;
      hitEnd = 0;
      paint();
      return;
    }
    hitEnd = n;
    hitPick = false;
    applyHighlight(hitStart, hitEnd);
  }
  function onRemoteBuilder() {
    return String(location.hostname || "") === "builder.eternalwellspring.com";
  }
  function canEditChapter() {
    var p = String(location.port || "");
    return p === "8775" || p === "8776" || p === "8777" || p === "8778" || p === "8779" || onRemoteBuilder();
  }
  function onLive() {
    return !canEditChapter();
  }
  function onWww() {
    var p = String(location.port || "");
    if (p === "8780") return true;
    if (p === "8775" || p === "8776" || p === "8777" || p === "8778" || p === "8779") return false;
    if (onRemoteBuilder()) return false;
    var host = String(location.hostname || "");
    return host !== "127.0.0.1" && host !== "localhost";
  }
  function validTr(id) {
    var i;
    id = String(id || "").trim().toUpperCase();
    for (i = 0; i < TRANSLATIONS.length; i++) if (TRANSLATIONS[i].id === id) return id;
    return "NKJV";
  }
  function openRefRow() {
    if (!openRef) return null;
    var wantTid = lastRefTopic ? sid(lastRefTopic) : "";
    var i, r, fallback = null;
    for (i = 0; i < topicRefs.length; i++) {
      r = topicRefs[i];
      if (!r || (!sameRef(r.ref, openRef) && r.ref !== openRef)) continue;
      if (!wantTid || sid(r.topic_id) === wantTid) return r;
      if (!fallback) fallback = r;
    }
    return fallback;
  }
  function syncVerseTrForOpen() {
    var key = (lastRefTopic ? sid(lastRefTopic) : "") + "|" + String(openRef || "");
    if (key === verseTrForKey) return;
    verseTrForKey = key;
    if (!openRef) {
      verseTr = "NKJV";
      return;
    }
    var row = openRefRow();
    verseTr = validTr(row && row.version);
  }
  function keepVerseTr(id) {
    verseTr = validTr(id);
    verseTrForKey = (lastRefTopic ? sid(lastRefTopic) : "") + "|" + String(openRef || "");
    if (!onLive()) {
      var row = openRefRow();
      if (row) {
        if (verseTr === "NKJV") delete row.version;
        else row.version = verseTr;
        saveTopicRefs();
      }
    }
  }
  function yahwehText(s) {
    s = String(s || "");
    // Keep NKJV LORD/GOD in block capitals intact, then append [Yahweh] in plain upright text (Common Code standard).
    s = s.replace(/<S\b[^>]*>[\s\S]*?<\/S>/gi, "");
    s = s.replace(/<\/?S\b[^>]*>/gi, "");
    var hold = "\u0000LORDOFLORDS\u0000";
    s = s.replace(/LORD OF LORDS/g, hold);
    s = s.replace(/\b(LORD|GOD)(?:'S|'s|\u2019s)?\b(?!\s*\[Yahweh\])/g, function (m) {
      return m + " [Yahweh]";
    });
    return s.replace(new RegExp(hold, "g"), "LORD OF LORDS");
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
  function canEditDesc() {
    var p = String(location.port || "");
    return p === "8775" || p === "8776" || p === "8777" || onRemoteBuilder();
  }
  function onDevelopOnly() {
    if (!canEditDesc()) return false;
    var path = String(location.pathname || "").toLowerCase();
    if (path.indexOf("/test/") >= 0 || path.indexOf("/live/") >= 0 || path.indexOf("/admin/") >= 0) return false;
    return path.indexOf("/develop/") >= 0 || String(location.port || "") === "8775";
  }
  function chapterStoreRef(lines) {
    if (!viewChap) return openRef || "";
    var first = lines && lines[0] && lines[0].n;
    var last = lines && lines.length && lines[lines.length - 1].n;
    if (!first) return viewChap.abbr + " " + viewChap.ch;
    if (first === last) return viewChap.abbr + " " + viewChap.ch + ":" + first;
    return viewChap.abbr + " " + viewChap.ch + ":" + first + "-" + last;
  }
  function htmlFromVerseBox() {
    if (!verseBoxEl) return "";
    var bits = [];
    verseBoxEl.querySelectorAll("p[data-vs]").forEach(function (p) {
      var n = p.getAttribute("data-vs");
      var body = p.querySelector(".vt");
      bits.push("<p><sup>" + n + "</sup> " + stripGloss(body ? body.innerHTML : "") + "</p>");
    });
    return bits.join("");
  }
  function linesFromVerseBox() {
    var lines = [];
    if (!verseBoxEl) return lines;
    verseBoxEl.querySelectorAll("p[data-vs]").forEach(function (p) {
      var n = Number(p.getAttribute("data-vs"));
      var body = p.querySelector(".vt");
      lines.push({ n: n, t: stripGloss(body ? body.innerHTML : "") });
    });
    return lines;
  }
  function saveChapterText(html, lines, refNow, storeRef, cacheAt) {
    var draftAt = verseDraft;
    refNow = refNow || openRef;
    if (onLive() || !refNow || !scripturesTopic()) return Promise.resolve(false);
    if (!html) html = htmlFromVerseBox();
    if (!lines) lines = linesFromVerseBox();
    if (!html) return Promise.resolve(false);
    var ref = withTrRef(storeRef || chapterStoreRef(lines) || refNow, verseTr);
    return fetch("/scriptures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: ref, text: html, folder: siteFolder(), topic: scripturesTopic() })
    })
      .then(function (r) { return r.ok; })
      .then(function (ok) {
        if (!ok) return false;
        localEditedTopic = "";
        localEditedRows = null;
        verseCache[cacheAt || cacheKey(refNow)] = lines;
        if (verseDraft === draftAt) {
          verseDirty = false;
          verseDraft = "";
          verseEditRef = "";
          return true;
        }
        return false;
      })
      .catch(function () { return false; });
  }
  function refCite(ref) {
    var s = String(ref || "");
    if (s.indexOf(" | ") < 0) return s;
    return s.replace(/\s+\([^)]*\)(?:\s+\([^)]*\))*$/, "");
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
  function stripGloss(html) {
    return String(html || "").replace(/\s*<i class="ew-gloss">[\s\S]*?<\/i>/g, "");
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
    if (s.indexOf("[") !== -1) {
      s = s.replace(/(<[^>]*>)|(\[[^\[\]]+\])/g, function (m, tag, br) {
        if (tag) return tag;
        return '<span class="ew-note">' + br + "</span>";
      });
    }
    return s;
  }
  function refSpan(ref) {
    var m = String(ref || "").trim().match(/^(\S+)\s+(\d+)\s*:\s*(\d+)(?:\s*[-–—]\s*(?:(\d+)\s*:)?(\d+))?$/);
    if (!m) return null;
    var ch1 = Number(m[2]);
    var vs1 = Number(m[3]);
    if (m[4] && Number(m[4]) !== ch1) return null;
    return { vs1: vs1, vs2: Number(m[5] || vs1) };
  }
  function bookNum(abbr) {
    var i = CANON.indexOf(abbr);
    if (i < 0) return 0;
    if (i < 66) return i + 1;
    var extra = { "1Es": 67, "Tob": 68, "Jdt": 69, "Wis": 70, "Sir": 71, "Lje": 72, "Bar": 73, "1Ma": 74, "2Ma": 75, "Man": 76, "2Es": 77, "Sus": 78, "Bel": 79, "Aza": 88, "Jub": 90, "1En": 91 };
    return extra[abbr] || 0;
  }
  function chapterOf(ref) {
    var m = String(ref || "").trim().match(/^(\S+)\s+(\d+)/);
    if (!m) return null;
    return { abbr: m[1], ch: Number(m[2]), num: bookNum(m[1]) };
  }
  function cacheKey(ref) {
    var ch = viewChap || chapterOf(ref);
    return (ch ? ch.abbr + " " + ch.ch : ref) + "|" + (verseTr || "NKJV");
  }
  function trSlug(id) {
    var i;
    for (i = 0; i < TRANSLATIONS.length; i++) {
      if (TRANSLATIONS[i].id === id) return TRANSLATIONS[i].slug || id;
    }
    return id;
  }
  function trYear(id) {
    var i;
    for (i = 0; i < TRANSLATIONS.length; i++) {
      if (TRANSLATIONS[i].id === id) return TRANSLATIONS[i].year || "";
    }
    return "";
  }
  function chCount(num) {
    if (num <= 66) return CHAPS[num] || 1;
    return EXTRA_CH[num] || 1;
  }
  function shiftChap(dir) {
    if (!viewChap) return;
    chapContext = true;
    hitStart = 0;
    hitEnd = 0;
    var i = CANON.indexOf(viewChap.abbr);
    var ch = viewChap.ch + dir;
    var max = chCount(viewChap.num);
    var abbr;
    if (i < 0 || i >= CANON_N) {
      if (ch >= 1 && ch <= max) {
        viewChap = { abbr: viewChap.abbr, ch: ch, num: viewChap.num || bookNum(viewChap.abbr) };
        paint();
      }
      return;
    }
    if (ch < 1) {
      if (i <= 0) return;
      abbr = CANON[i - 1];
      viewChap = { abbr: abbr, ch: chCount(bookNum(abbr)), num: bookNum(abbr) };
    } else if (ch > max) {
      if (i >= CANON_N - 1) return;
      abbr = CANON[i + 1];
      viewChap = { abbr: abbr, ch: 1, num: bookNum(abbr) };
    } else {
      viewChap = { abbr: viewChap.abbr, ch: ch, num: viewChap.num };
    }
    paint();
  }
  function sameOrigChap() {
    var orig = chapterOf(openRef);
    return !!(orig && viewChap && orig.abbr === viewChap.abbr && orig.ch === viewChap.ch);
  }
  function completeSpan(lines, ref) {
    var sp = refSpan(ref);
    if (!sp) return lines;
    var by = {}, i, n, out = [];
    for (i = 0; i < lines.length; i++) {
      n = lines[i].n;
      if (n) by[n] = lines[i];
    }
    for (n = sp.vs1; n <= sp.vs2; n++) {
      out.push(by[n] || { n: n, t: "..." });
    }
    return out;
  }
  var localEditedTopic = "";
  var localEditedRows = null;
  function normRef(s) {
    return String(s || "").replace(/\u2013|\u2014/g, "-").replace(/\s+/g, " ").replace(/\s*:\s*/g, ":").replace(/\s*-\s*/g, "-").trim();
  }
  function refTrOf(ref) {
    var s = normRef(ref);
    var m = s.match(/\s+([A-Z][A-Z0-9]{1,7})$/);
    if (!m) return "";
    var code = m[1];
    if (code === "NKJV") return "";
    for (var i = 0; i < TRANSLATIONS.length; i++) {
      if (TRANSLATIONS[i].id === code) return code;
    }
    return "";
  }
  function withTrRef(ref, tr) {
    var base = normRef(ref);
    if (!base) return "";
    var cur = String(tr || verseTr || "NKJV").trim() || "NKJV";
    if (cur === "NKJV") return base;
    if (refTrOf(base) === cur) return base;
    return base + " " + cur;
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
    var wantTr = refTrOf(want);
    for (i = 0; i < ordered.length; i++) {
      row = ordered[i];
      if (refTrOf(row.reference) !== wantTr) continue;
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
      .then(rowsOf)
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
  function loadChapter(ch) {
    var slug = trSlug(verseTr || "NKJV");
    if (!ch || !ch.num) return Promise.resolve([]);
    if (ch.abbr === "1En" || ch.num === 91) return fetchEnoch(ch.ch);
    if (ch.num > 66 && slug !== "KJV") {
      return fetchTrChapter(slug, ch.num, ch.ch).then(function (rows) {
        if (rows.length) return rows;
        return fetchTrChapter("KJV", ch.num, ch.ch);
      });
    }
    return fetchTrChapter(slug, ch.num, ch.ch);
  }
  function loadVerses(ref, done) {
    var key = cacheKey(ref);
    if (verseCache[key] && verseCache[key].length) {
      done(verseCache[key]);
      return;
    }
    function finish(lines) {
      verseCache[key] = lines;
      done(lines);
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
      if (!fresh.length || !scripturesTopic()) {
        finish(fresh);
        return;
      }
      if (viewChap) chRef = withTrRef(viewChap.abbr + " " + viewChap.ch + ":" + fresh[0].n + "-" + fresh[fresh.length - 1].n, verseTr);
      if (sameOrigChap() && ref) refHit = withTrRef(ref, verseTr);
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
    var ch = viewChap || chapterOf(ref);
    if (!ch || !ch.num) {
      fromStore(null);
      return;
    }
    loadChapter(ch).then(function (chapter) { fromStore(chapter); }).catch(function () { fromStore(null); });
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
  function related(a, b) {
    if (!a || !b) return false;
    if (sid(a.id) === sid(b.id)) return true;
    var p = b;
    while (p) {
      if (sid(p.id) === sid(a.id)) return true;
      p = parentTopic(p);
    }
    p = a;
    while (p) {
      if (sid(p.id) === sid(b.id)) return true;
      p = parentTopic(p);
    }
    return false;
  }
  function isSelOrAbove(t) {
    if (!t || !sel) return false;
    var p = find(topics, sel);
    while (p) {
      if (sid(p.id) === sid(t.id)) return true;
      p = parentTopic(p);
    }
    return false;
  }
  function inOpenBranch(t) {
    if (!t || !openStack.length) return false;
    var root = find(topics, openStack[0].id);
    return !!(root && related(root, t));
  }
  function closeOpens() {
    openStack = [];
    openRef = null;
  }
  function pruneToSel() {
    var i, t;
    for (i = 0; i < openStack.length; i++) {
      t = find(topics, openStack[i].id);
      if (!isSelOrAbove(t)) {
        openStack.length = i;
        openRef = null;
        return;
      }
    }
  }
  function leaveOther(t) {
    return false;
  }
  function closeBranch(t) {
    if (!t) return;
    var depth = (t.level || 1) - 2;
    var id = sid(t.id);
    if (depth < 0) return;
    if (openStack[depth] && openStack[depth].id === id) {
      openStack.length = depth;
      openRef = null;
    }
  }
  function parentSel(t) {
    var p = parentTopic(t);
    if (p && (p.level || 1) > 1) return sid(p.id);
    return null;
  }
  var pickGuard = 0;
  function guardPick() {
    var now = Date.now();
    if (now < pickGuard) return false;
    pickGuard = now + 400;
    return true;
  }
  function openLowestRef(t) {
    var list, lv, depth;
    if (!t || !isLeaf(t)) return;
    list = ownRefs(t);
    lv = t.level || 1;
    depth = lv - 2;
    if (depth < 0) return;
    openStack.length = depth;
    openStack[depth] = { id: sid(t.id), mode: "refs" };
    lastRefTopic = sid(t.id);
    openRef = list.length ? list[0] : null;
  }
  function firstRefDown(t) {
    var cur, list, labs, guard;
    cur = t;
    guard = 0;
    while (cur && guard++ < 12) {
      labs = ownRefs(cur);
      if (labs.length) return { topic: cur, ref: labs[0] };
      list = alphaTopics(kids(bySeq(), cur));
      if (!list.length) break;
      cur = list[0];
    }
    return null;
  }
  function fillSelectPath(t) {
    var anc, p, cur, list, guard, i, depth, packed, hit;
    if (!t) return;
    anc = [];
    p = t;
    while (p && (p.level || 1) > 1) {
      anc.unshift(p);
      p = parentTopic(p);
    }
    cur = t;
    guard = 0;
    while (guard++ < 12) {
      list = alphaTopics(kids(bySeq(), cur));
      if (!list.length) break;
      cur = list[0];
      anc.push(cur);
    }
    openStack = [];
    for (i = 0; i < anc.length - 1; i++) {
      depth = (anc[i].level || 1) - 2;
      if (depth >= 0) openStack[depth] = { id: sid(anc[i].id), mode: "topics" };
    }
    packed = [];
    for (i = 0; i < openStack.length; i++) {
      if (openStack[i]) packed.push(openStack[i]);
    }
    openStack = packed;
    sel = sid(cur.id);
    hit = firstRefDown(t);
    if (hit) {
      lastRefTopic = sid(hit.topic.id);
      openRef = hit.ref;
    } else {
      lastRefTopic = sel;
      openRef = null;
    }
  }
  function openFirstTopic() {
    var vis, first, list;
    vis = visible();
    if (!vis.length) return;
    first = kids(vis, vis[0])[0];
    if (!first) return;
    if (hideCountBtns()) {
      fillSelectPath(first);
      return;
    }
    sel = sid(first.id);
    lastRefTopic = sel;
    openStack = [];
    list = ownRefs(first);
    openRef = list.length ? list[0] : null;
  }
  function openToBottom(t) {
    if (!t || !guardPick()) return;
    armDesc(t);
    fillSelectPath(t);
    paint();
    loadTopics(function () {
      paint();
    });
  }
  function rootTitle() {
    var i, root;
    if (rootId) {
      root = find(topics, rootId);
      if (root) return String(root.title || "");
    }
    for (i = 0; i < topics.length; i++) {
      if ((topics[i].level || 1) === 1) return String(topics[i].title || "");
    }
    return "";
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
  function saveDescField() {
    var d = descNode();
    var ta = descField(d);
    var topic;
    if (!(descOpen && ta && canEditDesc())) return;
    topic = find(topics, ta.dataset.topic);
    if (!topic) return;
    topic.description = descRead(ta);
    saveTopics();
  }
  function armDesc(t) {
    var d, ta;
    if (!t) return;
    if (descBlank(t) && onLive()) {
      if (descOpen) hideDesc();
      return;
    }
    if (descOpen && sid(descId) === sid(t.id)) {
      if (descMini) { descMini = false; placePop(); }
      return;
    }
    if (descOpen) {
      d = descNode();
      ta = descField(d);
      if (ta && ta.ownerDocument && ta.ownerDocument.activeElement === ta) {
        try { ta.blur(); } catch (e) {}
      }
      if (ta && canEditDesc()) {
        var prevT = find(topics, ta.dataset.topic);
        if (prevT) {
          var prevNext = descRead(ta);
          if (prevNext !== String(prevT.description || "")) {
            prevT.description = prevNext;
            saveTopics();
          }
        }
      }
    }
    descOpen = true;
    descMini = false;
    descId = sid(t.id);
    descLock = Date.now() + 400;
    markInfo();
  }
  function showTopicPop(t) {
    if (!t) return;
    armDesc(t);
    placePop();
    if (notesOpen) placeNotes();
  }
  function pickTopic(t, x) {
    var id = sid(t.id);
    var list;
    if (sid(sel) !== id) {
      sel = id;
      pickGuard = Date.now() + 400;
    }
    armDesc(t);
    list = ownRefs(find(topics, sel) || t);
    lastRefTopic = sel;
    openRef = list.length ? list[0] : null;
    paint();
    loadTopics(function () {
      paint();
    });
  }
  function toggleTopics(t, x) {
    var list, kidsList, first;
    if (!guardPick()) return;
    var lv = t.level || 1;
    var id = sid(t.id);
    var depth = lv - 2;
    if (depth < 0) { loadTopics(paint); return; }
    if (openStack[depth] && openStack[depth].id === id && openStack[depth].mode === "topics") {
      openStack.length = depth;
      sel = id;
      lastRefTopic = id;
      list = ownRefs(t);
      openRef = list.length ? list[0] : null;
    } else {
      openStack.length = depth;
      openStack[depth] = { id: id, mode: "topics" };
      kidsList = kids(bySeq(), t);
      first = kidsList[0];
      if (first) {
        sel = sid(first.id);
        lastRefTopic = sel;
        list = ownRefs(first);
        openRef = list.length ? list[0] : null;
      } else {
        sel = id;
        lastRefTopic = id;
        list = ownRefs(t);
        openRef = list.length ? list[0] : null;
      }
    }
    armDesc(find(topics, sel) || t);
    paint();
    loadTopics(paint);
  }
  function toggleLowerRefs(t, x) {
    var lv, id, depth, kidsList, i, first, list, same;
    if (!guardPick()) return;
    lv = t.level || 1;
    id = sid(t.id);
    depth = lv - 2;
    sel = id;
    if (depth < 0) { loadTopics(paint); return; }
    same = openStack[depth] && openStack[depth].id === id && openStack[depth].mode === "topics"
      && openStack[depth + 1] && openStack[depth + 1].mode === "refs";
    if (same) {
      openStack.length = depth;
      openRef = null;
      loadTopics(paint);
      return;
    }
    openStack.length = depth;
    openStack[depth] = { id: id, mode: "topics" };
    kidsList = kids(bySeq(), t);
    first = null;
    for (i = 0; i < kidsList.length; i++) {
      if (ownRefs(kidsList[i]).length) {
        first = kidsList[i];
        break;
      }
    }
    if (first) {
      openStack[depth + 1] = { id: sid(first.id), mode: "refs" };
      lastRefTopic = sid(first.id);
      list = ownRefs(first);
      openRef = list.length ? list[0] : null;
      sel = sid(first.id);
    }
    loadTopics(paint);
  }
  function toggleRefs(t, x) {
    var list;
    if (!guardPick()) return;
    sel = sid(t.id);
    lastRefTopic = sel;
    list = ownRefs(t);
    openRef = list.length ? list[0] : null;
    loadTopics(paint);
  }
  function shiftY(els, dy) {
    var i;
    for (i = 0; i < els.length; i++) {
      if (!els[i]) continue;
      els[i]._y = (els[i]._y || 0) + dy;
      els[i].style.top = Math.round(els[i]._y) + "px";
    }
  }

  function reportL2Title(items) {
    try {
      if (!window.parent || window.parent === window) return;
      var l1 = items && items.length ? items[0] : null;
      var l2Level = l1 ? (l1.level || 1) + 1 : 2;
      var curIdx = -1;
      var i;
      if (sel) {
        for (i = 0; i < items.length; i++) {
          if (sid(items[i].id) === sid(sel)) { curIdx = i; break; }
        }
      }
      var l2 = null;
      if (curIdx >= 0) {
        for (i = curIdx; i >= 0; i--) {
          var lv = items[i].level || 1;
          if (lv === l2Level) { l2 = items[i]; break; }
          if (lv < l2Level) break;
        }
      }
      if (!l2 && l1) {
        var topKids = alphaTopics(kids(items, l1));
        if (topKids.length) l2 = topKids[0];
      }
      window.parent.postMessage({ type: "sn-l2", title: l2 ? String(l2.title || "") : "" }, "*");
    } catch (e) {}
  }

  function paint() {
    var board = document.getElementById("board");
    var st = document.getElementById("status");
    var oldNote = document.querySelector(".tverse-note-body");
    var oldCols, oi, oc, ok;
    if (oldNote) {
      noteSnap = String(descRead(oldNote) || "").replace(/\n+$/, "");
      noteSnapRef = openRef || "";
      if (document.activeElement === oldNote) noteEditing = true;
    }
    oldCols = document.querySelectorAll("body > .ew-tr-list");
    for (oi = 0; oi < oldCols.length; oi++) {
      if (oldCols[oi].parentNode) oldCols[oi].parentNode.removeChild(oldCols[oi]);
    }
    oldCols = document.querySelectorAll(".tcol");
    for (oi = 0; oi < oldCols.length; oi++) {
      oc = oldCols[oi];
      ok = oc.getAttribute("data-col");
      if (ok) {
        colScroll[ok] = oc._y;
        if (oc._parented) colDelta[ok] = (oc._y || 0) - (oc._natural != null ? oc._natural : (oc._y || 0));
      }
    }
    if (!board) return;
    var centerNow = sid(sel) !== colCenterSel;
    var items = visible();
    noteRepaint = true;
    board.innerHTML = "";
    noteRepaint = false;
    board.style.position = "relative";
    board.style.display = "block";
    if (!items.length) {
      if (st) st.textContent = "0 topics.";
      placePop();
      return;
    }
    var l1 = items[0];
    if (!sel) openFirstTopic();
    pruneToSel();
    reportL2Title(items);
    var colLists = [{ list: alphaTopics(kids(items, l1)), parent: null }];
    var iOpen, o, par, nxt;
    for (iOpen = 0; iOpen < openStack.length; iOpen++) {
      o = openStack[iOpen];
      par = find(items, o.id);
      if (!par) {
        openStack.length = iOpen;
        break;
      }
      if (o.mode !== "topics") break;
      nxt = alphaTopics(kids(items, par));
      colLists.push({ list: nxt, parent: par });
    }
    var refTopic = sel ? find(items, sel) : null;
    var refShown = refDisplay(refTopic);
    var refList = refShown.map(function (row) { return row.lab; });
    var REF_IND = Math.max(22, Math.round(textSize("xx").w));
    function refNameW(shown) {
      var w = 0, i, s;
      for (i = 0; i < (shown || []).length; i++) {
        if (shown[i].depth) continue;
        s = textSize(refCite(shown[i].lab)).w;
        if (s > w) w = s;
      }
      if (!w) {
        for (i = 0; i < (shown || []).length; i++) {
          s = textSize(refCite(shown[i].lab)).w;
          if (s > w) w = s;
        }
      }
      return w || 8;
    }
    var held = openRef ? ownerOfRef(openRef) : null;
    var walk, walkLabs;
    if (openRef && !held) openRef = null;
    if (held) lastRefTopic = sid(held.id);
    if (!openRef && !hideCountBtns()) {
      walk = refTopic;
      while (walk) {
        walkLabs = ownRefs(walk);
        if (walkLabs.length) {
          openRef = walkLabs[0];
          lastRefTopic = sid(walk.id);
          break;
        }
        walk = parentTopic(walk);
      }
    }

    function colNameW(list) {
      var w = 0;
      list.forEach(function (t) {
        var s = textSize(typeof t === "string" ? t : (t.title || ""));
        if (s.w > w) w = s.w;
      });
      return w < 8 ? 8 : w;
    }
    var BOX_H = textSize("Ay").h;
    if (BOX_H < 8) BOX_H = 8;
    boxH = BOX_H;
    function numWFor(list, nfn) {
      var w = BOX_H, i, s, lab;
      for (i = 0; i < (list || []).length; i++) {
        lab = String(nfn(list[i]));
        s = textSize(lab);
        if (s.w + 10 > w) w = s.w + 10;
      }
      return w;
    }
    var OWN_W = BOX_H;
    var GREEN_W = BOX_H;
    var HAS_KIDS = true;
    var showRefs = true;
    var showNums = true;
    function colSpan(nameW) {
      var w = nameW + OWN_W;
      if (HAS_KIDS) w += BOX_H;
      return w;
    }
    var wRef = refList.length ? colNameW(refList) : 0;

    function isOn(t) {
      return isSelOrAbove(t);
    }
    function mkBtn(kind, label, open, onClick) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "tbtn tbtn-" + kind + (open ? " open" : "");
      c.textContent = String(label);
      c.addEventListener("dblclick", function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      c.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (onClick) onClick(ev);
      });
      return c;
    }
    function box(t, kind) {
      if ((t.level || 1) <= 1) return null;
      var b = document.createElement("button");
      var n = kids(items, t).length;
      var on = isOn(t);
      var name = document.createElement("span");
      var tealOpen = false, greenOpen = false, lowerOpen = false, oi, oo;
      for (oi = 0; oi < openStack.length; oi++) {
        oo = openStack[oi];
        if (oo && oo.id === sid(t.id)) {
          tealOpen = oo.mode === "topics";
          greenOpen = oo.mode === "refs";
          if (tealOpen && openStack[oi + 1] && openStack[oi + 1].mode === "refs") lowerOpen = true;
        }
      }
      b.type = "button";
      b.className = "tbox" + (kind === "h" ? " thead" : "") + (on ? " on" : "");
      b.dataset.id = sid(t.id);
      b._boxH = Math.max(BOX_H, textSize(t.title || "").h);
      name.className = "tname";
      name.textContent = t.title || "";
      b.appendChild(name);
      var own = null;
      var teal;
      if (showRefs) {
        own = mkBtn("green", ownN(t), greenOpen, function (ev) { toggleRefs(t, ev.clientX); });
        own.dataset.id = sid(t.id);
        if (ownN(t) === 0) own.classList.add("zero");
        own.addEventListener("contextmenu", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          showRefMenu(ev, "refsBox", {
            addRef: function () { addRefToTopic(t); }
          });
        });
        b._own = own;
      }
      if (n > 0 && showNums) {
        teal = mkBtn("teal", n, tealOpen, function (ev) { toggleTopics(t, ev.clientX); });
        teal.dataset.id = sid(t.id);
        b._teal = teal;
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
          if (b._own) b._own.style.height = h + "px";
          if (b._teal) b._teal.style.height = h + "px";
          if (!delta || !b.parentNode) return;
          var i, n, y;
          for (i = 0; i < b.parentNode.children.length; i++) {
            n = b.parentNode.children[i];
            if (n === b || n === b._own || n === b._teal || n === b._info) continue;
            y = n._y;
            if (y == null || y <= b._y + 0.5) continue;
            n._y = y + delta;
            n.style.top = Math.round(n._y) + "px";
          }
          b.parentNode._innerH = (b.parentNode._innerH || b.parentNode._h || 0) + delta;
          if (b.parentNode._native) {
            var sp = b.parentNode.querySelector(".tcol-spacer");
            if (sp) sp.style.height = b.parentNode._innerH + "px";
          } else {
            b.parentNode._h = b.parentNode._innerH;
            b.parentNode.style.height = b.parentNode._h + "px";
          }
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
      if (sid(t.id) === sid(editAfterPaint)) {
        editAfterPaint = "";
        requestAnimationFrame(function () { startEdit(); });
      }
      b.addEventListener("dblclick", startEdit);
      b.addEventListener("contextmenu", function (ev) {
        var acts = {
          edit: function () { startEdit(); },
          addRef: function () { addRefToTopic(t); },
          addNotes: function () { openNotes(t); },
          add: function () {
            showRefMenu(null, "addTopic", {
              addSame: function () { insertRelative(t, false); },
              addBelow: function () { insertRelative(t, true); }
            });
          },
          out: function () { bumpLevel(t, -1); },
          inn: function () { bumpLevel(t, 1); },
          del: function () {
            showRefMenu(null, "deleteAsk", {
              yes: function () { deleteTopic(t); },
              no: function () {}
            });
          },
          moveRefs: function () {
            pendingMove = null;
            pendingMoveRefs = sid(t.id);
            var note = document.getElementById("status");
            if (note) note.textContent = "Right-click the topic to move them to.";
          }
        };
        if (pendingMoveRefs && sid(pendingMoveRefs) !== sid(t.id)) {
          acts.moveTo = function () {
            moveAllRefs(find(topics, pendingMoveRefs), t);
          };
        } else if (pendingMove && sid(pendingMove.fromId) !== sid(t.id)) {
          acts.moveTo = function () {
            moveRefRecord(pendingMove.label, pendingMove.fromId, t);
          };
        }
        showRefMenu(ev, "topic", acts);
      });
      b.addEventListener("mouseenter", function () {
        if (drag && drag.moved) return;
        if (leaveOther(t)) paint();
      });
      if (kind !== "h") {
        b.addEventListener("mousedown", function (ev) {
          if (ev.button !== 0) return;
          if (name.querySelector("textarea")) return;
          if (document.activeElement && document.activeElement.tagName === "TEXTAREA") return;
          if (editingNote()) return;
          ev.preventDefault();
          beginTopicDrag(t, ev);
        });
        b.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (skipTopicClick) { skipTopicClick = false; return; }
          if (ev.detail > 1) return;
          if (name.querySelector("textarea")) return;
          if (isSelOrAbove(t)) {
            showTopicPop(t);
            return;
          }
          if (!showNums) { openToBottom(t); return; }
          pickTopic(t, ev.clientX);
        });
      }
      board.appendChild(b);
      if (own) board.appendChild(own);
      if (teal) board.appendChild(teal);
      return b;
    }
    function paintRefName(name, label) {
      var m = String(label || "").match(/^([\s\S]*?)(\s+\([^)]*\)(?:\s+\([^)]*\))*)$/);
      var re, mm, iel;
      name.textContent = "";
      if (refCite(label) !== String(label || "")) {
        name.appendChild(document.createTextNode(refCite(label)));
        return;
      }
      if (!m) {
        name.appendChild(document.createTextNode(label));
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
    function refBox(label, topicId, depth) {
      var b = document.createElement("button");
      var name = document.createElement("span");
      b.type = "button";
      b.className = "tbox" + (openRef === label ? " on" : "");
      b.dataset.ref = label;
      if (topicId) b.dataset.id = sid(topicId);
      name.className = "tname";
      paintRefName(name, label);
      b.appendChild(name);
      b._boxW = textSize(refCite(label)).w;
      if (depth) {
        b.dataset.depth = String(depth);
        b._indent = depth * REF_IND;
      }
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
        var done = false;
        function commit() {
          if (done || !inp.parentNode) return;
          done = true;
          editRefLabel(label, inp.value, topicId);
        }
        inp.addEventListener("keydown", function (kev) {
          if (kev.key === "Enter") { kev.preventDefault(); kev.stopPropagation(); commit(); }
          if (kev.key === "Escape") { kev.preventDefault(); done = true; paint(); }
        });
        inp.addEventListener("blur", commit);
        inp.addEventListener("click", function (cev) { cev.stopPropagation(); });
        inp.addEventListener("mousedown", function (mev) { mev.stopPropagation(); });
      }
      if (label === editAfterPaintRef) {
        editAfterPaintRef = "";
        requestAnimationFrame(function () { startRefEdit(); });
      }
      b.addEventListener("contextmenu", function (ev) {
        if (onWww()) return;
        if (drag) endRefDrag(null);
        showRefMenu(ev, "ref", {
          edit: function () { startRefEdit(); },
          addRef: function () {
            var topic = topicId ? find(topics, topicId) : null;
            if (topic) addRefToTopic(topic);
          },
          addSub: function () {
            var topic = topicId ? find(topics, topicId) : null;
            if (topic) addSubRef(topic, label);
          },
          del: function () { deleteRefFromTopic(label, topicId); },
          move: function () {
            pendingMoveRefs = null;
            pendingMove = { label: label, fromId: topicId };
          }
        });
      });
      b.addEventListener("mousedown", function (ev) {
        if (ev.button !== 0) return;
        if (name.querySelector("input")) return;
        if (document.activeElement && document.activeElement.tagName === "INPUT") return;
        if (editingNote()) return;
        ev.preventDefault();
        beginRefDrag(label, ev, topicId);
      });
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (skipRefClick) { skipRefClick = false; return; }
        if (name.querySelector("input")) return;
        if (topicId) lastRefTopic = sid(topicId);
        openRef = openRef === label ? null : label;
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
      var infoW = el._info ? BOX_H : 0;
      var ownW = el._own ? OWN_W : 0;
      if (el._info) put(el._info, x + colW, y, BOX_H, h || BOX_H);
      if (el._own) put(el._own, x + colW + infoW, y, OWN_W, h || BOX_H);
      if (el._teal) put(el._teal, x + colW + infoW + ownW, y, BOX_H, h || BOX_H);
    }
    function stack(els, x, y0, colW) {
      var y = y0, i;
      for (i = 0; i < els.length; i++) {
        put(els[i], x, y, colW, BOX_H);
        y += BOX_H + GAP_Y;
      }
    }
    function around(parent, els, x, colW) {
      if (!parent || !els.length) return;
      var tot = els.length * BOX_H + Math.max(0, els.length - 1) * GAP_Y;
      stack(els, x, parent._y + BOX_H / 2 - tot / 2, colW);
    }
    function revealBox(el) {
      var wrapEl = document.getElementById("wrap");
      if (!wrapEl || !el) return;
      var wr = wrapEl.getBoundingClientRect();
      var er = el.getBoundingClientRect();
      var dx = 0, dy = 0;
      if (er.right > wr.right - PAD) dx += er.right - (wr.right - PAD);
      if (er.left - dx < wr.left + PAD) dx -= (wr.left + PAD) - (er.left - dx);
      if (er.bottom > wr.bottom - PAD) dy += er.bottom - (wr.bottom - PAD);
      if (er.top - dy < wr.top + PAD) dy -= (wr.top + PAD) - (er.top - dy);
      if (dx) wrapEl.scrollLeft += dx;
      if (dy) wrapEl.scrollTop += dy;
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
    function clampColTop(top, innerH) {
      var mid = (viewH || window.innerHeight) / 2;
      var maxTop = mid - BOX_H / 2;
      var minTop = maxTop - Math.max(0, innerH - BOX_H);
      if (top > maxTop) top = maxTop;
      if (top < minTop) top = minTop;
      return Math.round(top);
    }
    var placingCols = false;
    function placeAnchored(pane) {
      var anchor, roomTop, viewBottom, span, innerH, mid, ideal, top, paneH, scroll, max;
      anchor = pane && pane._anchor;
      if (!anchor) return;
      roomTop = pane._roomTop != null ? pane._roomTop : band;
      viewBottom = (pane._viewH || viewH) - PAD;
      span = Math.max(80, viewBottom - roomTop);
      innerH = pane._innerH || 0;
      mid = boardY(anchor) + ((anchor._h || BOX_H) / 2);
      ideal = Math.round(mid - innerH / 2);
      if (!pane._native) {
        top = ideal;
        if (top < roomTop) top = roomTop;
        if (top + innerH > viewBottom) top = Math.round(viewBottom - innerH);
        if (top < roomTop) top = roomTop;
        pane.style.top = top + "px";
        pane._top = top;
        pane._y = top;
        return;
      }
      paneH = span;
      pane.style.top = roomTop + "px";
      pane.style.height = paneH + "px";
      pane._top = roomTop;
      pane._y = roomTop;
      pane._h = paneH;
      var nodes = pane.children;
      var boxes = [];
      var bi, edgeEl, edge;
      for (bi = 0; bi < nodes.length; bi++) {
        if (nodes[bi].classList && nodes[bi].classList.contains("tbox")) boxes.push(nodes[bi]);
      }
      edgeEl = boxes.length && mid > roomTop + paneH / 2 ? boxes[boxes.length - 1] : boxes[0];
      if (!edgeEl) return;
      edge = (edgeEl._y || 0) + (edgeEl._h || BOX_H) / 2;
      scroll = roomTop + edge - mid;
      max = Math.max(0, innerH - paneH);
      if (scroll < 0) scroll = 0;
      if (scroll > max) scroll = max;
      scroll = Math.round(scroll);
      if (pane.scrollTop !== scroll) pane.scrollTop = scroll;
    }
    function placeDependents(origin) {
      var all, moved, guard, i, pane, host, progressed;
      if (placingCols || !origin) return;
      placingCols = true;
      all = board.querySelectorAll(".tcol");
      moved = [origin];
      function already(p) {
        var n;
        for (n = 0; n < moved.length; n++) if (moved[n] === p) return true;
        return false;
      }
      guard = 0;
      while (guard++ < 12) {
        progressed = false;
        for (i = 0; i < all.length; i++) {
          pane = all[i];
          if (!pane._anchor || already(pane)) continue;
          host = pane._anchor.parentNode;
          if (!already(host)) continue;
          placeAnchored(pane);
          moved.push(pane);
          progressed = true;
        }
        if (!progressed) break;
      }
      placingCols = false;
    }
    function layoutCol(els, x, nameW, parent, minTop, plain, colKey) {
      if (!els || !els.length) return null;
      var span = nameW, iS, indS, bwS;
      for (iS = 0; iS < els.length; iS++) {
        indS = els[iS]._indent || 0;
        bwS = els[iS]._boxW || nameW;
        if (indS + bwS > span) span = indS + bwS;
      }
      var paneW = plain ? span : colSpan(nameW);
      if (minTop == null) minTop = band;
      var maxBot = viewH - PAD;
      var availH = Math.max(80, maxBot - minTop);
      var innerH = 0;
      var rh, iH;
      for (iH = 0; iH < els.length; iH++) innerH += (els[iH]._boxH || BOX_H);
      if (els.length) innerH += Math.max(0, els.length - 1) * GAP_Y;
      var native = innerH > availH + 2;
      var paneH = innerH;
      var y0, natural = null;
      var contentW = paneW;
      if (parent && !native) {
        natural = boardY(parent) + ((parent._h || BOX_H) / 2) - innerH / 2;
        if (natural < minTop) natural = minTop;
        natural = Math.round(natural);
        y0 = natural;
        if (colKey && colDelta[colKey]) y0 = clampChildTop(natural + colDelta[colKey], innerH, natural, viewH, minTop);
      } else if (native) {
        y0 = minTop;
        paneH = availH;
      } else {
        y0 = minTop + (availH - innerH) / 2;
        if (y0 < minTop) y0 = minTop;
        y0 = Math.round(y0);
        if (colKey && colScroll[colKey] != null) {
          y0 = clampColTop(colScroll[colKey], innerH);
        } else {
          y0 = clampColTop(y0, innerH);
          if (y0 < band) y0 = band;
        }
      }
      var pane = document.createElement("div");
      pane.className = native ? "tcol can-scroll" : "tcol";
      if (colKey) pane.setAttribute("data-col", colKey);
      board.appendChild(pane);
      pane.style.left = Math.round(x) + "px";
      pane.style.top = y0 + "px";
      pane.style.width = paneW + "px";
      pane.style.height = paneH + "px";
      if (native) {
        pane.style.overflowX = "hidden";
        pane.style.overflowY = "auto";
      } else {
        pane.style.overflow = "visible";
      }
      pane._top = y0;
      pane._h = paneH;
      pane._x = x;
      pane._w = paneW;
      pane._contentW = contentW;
      pane._y = y0;
      pane._innerH = innerH;
      pane._natural = natural != null ? natural : y0;
      pane._parented = !!parent;
      pane._viewH = viewH;
      pane._roomTop = minTop;
      pane._native = native;
      pane._anchor = parent || null;
      if (native) {
        var spacer = document.createElement("div");
        spacer.className = "tcol-spacer";
        spacer.style.height = innerH + "px";
        pane.appendChild(spacer);
      }
      var y = 0, i, ind, bw;
      for (i = 0; i < els.length; i++) {
        pane.appendChild(els[i]);
        if (els[i]._info) pane.appendChild(els[i]._info);
        if (els[i]._own) pane.appendChild(els[i]._own);
        if (els[i]._teal) pane.appendChild(els[i]._teal);
        if (els[i]._green) pane.appendChild(els[i]._green);
        rh = els[i]._boxH || BOX_H;
        ind = els[i]._indent || 0;
        bw = els[i]._boxW || nameW;
        put(els[i], ind, y, bw, rh);
        y += rh + GAP_Y;
      }
      var picked = null;
      var piSel;
      if (sel) {
        for (piSel = 0; piSel < els.length; piSel++) {
          if (els[piSel].dataset.ref) continue;
          if (sid(els[piSel].dataset.id) === sid(sel)) { picked = els[piSel]; break; }
        }
      }
      function centerPicked() {
        var mid, scroll, max;
        mid = (picked._y || 0) + ((picked._h || BOX_H) / 2);
        scroll = mid - paneH / 2;
        max = Math.max(0, innerH - paneH);
        if (scroll < 0) scroll = 0;
        if (scroll > max) scroll = max;
        return Math.round(scroll);
      }
      if (native && picked && centerNow) {
        pane.scrollTop = centerPicked();
        if (colKey) colNativeScroll[colKey] = pane.scrollTop;
      } else if (native && picked && colKey && colNativeScroll[colKey] != null) {
        pane.scrollTop = colNativeScroll[colKey];
      } else if (pane._anchor) {
        placeAnchored(pane);
      } else if (native && colKey && colNativeScroll[colKey] != null) {
        pane.scrollTop = colNativeScroll[colKey];
      }
      if (native) {
        pane.addEventListener("scroll", function () {
          if (colKey) colNativeScroll[colKey] = pane.scrollTop;
          if (placingCols) return;
          placeDependents(pane);
          if (redrawJoins) redrawJoins();
        });
      }
      return pane;
    }
    function joinSeg(x, y, w, h) {
      var el = document.createElement("div");
      el.className = "tjoin";
      el.style.left = Math.round(x) + "px";
      el.style.top = Math.round(y) + "px";
      el.style.width = Math.max(JOIN, Math.round(w)) + "px";
      el.style.height = Math.max(JOIN, Math.round(h)) + "px";
      board.appendChild(el);
    }
    function midY(el) {
      return boardY(el) + (el._h || BOX_H) / 2;
    }
    function joinFan(leftEls, rightEls) {
      var left = [], right = [], i, el, paneL, paneR, tx, rx, gap, stub, spineX, ysL, ysR, yTop, yBot;
      for (i = 0; i < (leftEls || []).length; i++) {
        el = leftEls[i];
        if (el) left.push(el);
      }
      for (i = 0; i < (rightEls || []).length; i++) {
        el = rightEls[i];
        if (el) right.push(el);
      }
      if (!left.length || !right.length) return;
      paneL = left[0].parentNode;
      paneR = right[0].parentNode;
      if (!paneL || !paneR) return;
      tx = (paneL._x || 0) + (paneL._contentW != null ? paneL._contentW : (paneL._w || 0));
      var outer = (paneL._x || 0) + (paneL._w || 0);
      rx = (paneR._x || 0) + (right[0]._x || 0);
      gap = rx - tx;
      if (gap < JOIN + 4) return;
      var clear = rx - outer;
      if (clear >= JOIN + 4) {
        stub = Math.max(3, Math.min(8, Math.floor((clear - JOIN) / 2)));
        spineX = outer + stub;
      } else {
        stub = Math.max(3, Math.min(8, Math.floor((gap - JOIN) / 2)));
        spineX = tx + stub;
      }
      ysL = [];
      ysR = [];
      for (i = 0; i < left.length; i++) ysL.push(midY(left[i]));
      for (i = 0; i < right.length; i++) ysR.push(midY(right[i]));
      yTop = Math.min.apply(null, ysL.concat(ysR));
      yBot = Math.max.apply(null, ysL.concat(ysR));
      for (i = 0; i < ysL.length; i++) joinSeg(tx, ysL[i] - JOIN / 2, spineX - tx, JOIN);
      joinSeg(spineX, yTop - JOIN / 2, JOIN, (yBot - yTop) + JOIN);
      for (i = 0; i < ysR.length; i++) joinSeg(spineX, ysR[i] - JOIN / 2, rx - spineX, JOIN);
    }
    function joinSubRefs() {
      var panes, p, nodes, list, i, j, b, depth, master;
      var subLeft, subMid, mLeft, mRight, mBot, dropX;
      if (!board) return;
      panes = board.querySelectorAll(".tcol");
      for (p = 0; p < panes.length; p++) {
        nodes = panes[p].children;
        list = [];
        for (i = 0; i < nodes.length; i++) {
          if (nodes[i].dataset && nodes[i].dataset.ref) list.push(nodes[i]);
        }
        for (i = 0; i < list.length; i++) {
          b = list[i];
          depth = Number(b.dataset.depth) || 0;
          if (!depth) continue;
          master = null;
          for (j = i - 1; j >= 0; j--) {
            if ((Number(list[j].dataset.depth) || 0) < depth) { master = list[j]; break; }
          }
          if (!master) continue;
          subLeft = boardX(b);
          subMid = boardY(b) + ((b._h || BOX_H) / 2);
          mLeft = boardX(master);
          mRight = mLeft + (master._w || 0);
          mBot = boardY(master) + (master._h || BOX_H);
          dropX = subLeft - 8;
          if (dropX > mRight - JOIN) dropX = mRight - JOIN;
          if (dropX < mLeft + 4) dropX = mLeft + 4;
          if (subMid > mBot) joinSeg(dropX, mBot, JOIN, subMid - mBot);
          if (subLeft > dropX) joinSeg(dropX, subMid - JOIN / 2, subLeft - dropX, JOIN);
        }
      }
    }
    function rootRefBoxes(list) {
      var out = [], i;
      for (i = 0; i < (list || []).length; i++) {
        if (list[i] && !(Number(list[i].dataset.depth) > 0)) out.push(list[i]);
      }
      return out;
    }
    function yInBox(el, box) {
      var er = el.getBoundingClientRect();
      var br = box.getBoundingClientRect();
      return er.top - br.top + box.scrollTop;
    }
    function showFirstHit(box) {
      var hits, first, last, top, bot, mid, h, padTop, padBot, topEl, botEl, scroll, max;
      if (!box) return;
      hits = box.querySelectorAll(".hit");
      if (!hits.length) return;
      h = box.clientHeight;
      if (!h) return;
      var oldPads = box.querySelectorAll(".tverse-pad");
      var pi;
      for (pi = oldPads.length - 1; pi >= 0; pi--) {
        if (oldPads[pi].parentNode) oldPads[pi].parentNode.removeChild(oldPads[pi]);
      }
      first = hits[0];
      last = hits[hits.length - 1];
      top = first.offsetTop;
      bot = last.offsetTop + last.offsetHeight;
      mid = (top + bot) / 2;
      padTop = Math.max(0, Math.round(h / 2 - mid));
      padBot = Math.max(0, Math.round(h / 2));
      topEl = document.createElement("div");
      topEl.className = "tverse-pad tverse-pad-top";
      topEl.style.height = padTop + "px";
      box.insertBefore(topEl, box.firstChild);
      botEl = document.createElement("div");
      botEl.className = "tverse-pad";
      botEl.style.height = padBot + "px";
      box.appendChild(botEl);
      top = first.offsetTop;
      bot = last.offsetTop + last.offsetHeight;
      mid = (top + bot) / 2;
      scroll = Math.round(mid - h / 2);
      if (scroll > top) scroll = top;
      max = Math.max(0, box.scrollHeight - h);
      if (scroll < 0) scroll = 0;
      if (scroll > max) scroll = max;
      box.scrollTop = scroll;
    }

    var wrap = document.getElementById("wrap");
    var viewH = wrap ? wrap.clientHeight : 0;
    var band = PAD;
    var x = PAD;
    var colBuilt = [];
    var ci, cl, cw, boxes, parentBox, pane, si;
    var selectOpen = hideCountBtns(l1 && l1.title);
    var lastJoin = [];
    var joinPairs = [];
    var redrawJoins = function () {};
    function queueJoin(left, right) {
      var L = [], R = [], i;
      for (i = 0; i < (left || []).length; i++) if (left[i]) L.push(left[i]);
      for (i = 0; i < (right || []).length; i++) if (right[i]) R.push(right[i]);
      if (L.length && R.length) joinPairs.push({ left: L, right: R });
    }
    showNums = !selectOpen;
    function findBuiltBox(id) {
      var bi, found;
      for (bi = 0; bi < colBuilt.length; bi++) {
        found = findBox(colBuilt[bi].boxes, id);
        if (found) return found;
      }
      return null;
    }
    function pathTopicInList(list) {
      var pi, pt;
      for (pi = 0; pi < (list || []).length; pi++) {
        pt = list[pi];
        if (isSelOrAbove(pt)) return pt;
      }
      return null;
    }
    for (ci = 0; ci < colLists.length; ci++) {
      cl = colLists[ci];
      cw = colNameW(cl.list);
      showRefs = showNums;
      boxes = cl.list.map(function (t) { return box(t, String(t.level || 1)); }).filter(Boolean);
      parentBox = cl.parent ? findBuiltBox(cl.parent.id) : null;
      HAS_KIDS = showNums && cl.list.some(function (t) { return kids(items, t).length > 0; });
      OWN_W = showRefs ? BOX_H : 0;
      GREEN_W = HAS_KIDS ? BOX_H : 0;
      pane = layoutCol(boxes, x, cw, parentBox, null, false, cl.parent ? "t:" + sid(cl.parent.id) : "t:root");
      colBuilt.push({ boxes: boxes, pane: pane, w: cw, x: x });
      if (pane) x = (pane._x || 0) + (pane._w || 0) + GAP_X;
      else x += colSpan(cw) + GAP_X;
      if (selectOpen) {
        var pathT = pathTopicInList(cl.list);
        var pathBox = pathT ? findBox(boxes, pathT.id) : null;
        if (lastJoin.length && boxes.length) queueJoin(lastJoin, boxes);
        lastJoin = pathBox ? [pathBox] : [];
        var pathShown = refDisplay(pathT);
        var pathLabs = pathShown.map(function (row) { return row.lab; });
        if (pathT && pathLabs.length) {
          var wPath = refNameW(pathShown);
          var pathRefs = pathShown.map(function (row) { return refBox(row.lab, pathT.id, row.depth || 0); });
          pane = layoutCol(pathRefs, x, wPath, pathBox, band, true, "r:" + sid(pathT.id));
          colBuilt.push({ boxes: pathRefs, pane: pane, w: wPath, x: x });
          queueJoin(pathBox ? [pathBox] : [], rootRefBoxes(pathRefs));
          lastJoin = rootRefBoxes(pathRefs);
          if (pane) x = (pane._x || 0) + (pane._w || 0) + GAP_X;
          else x += wPath + GAP_X;
        }
      }
    }
    var topBox = Infinity, ti;
    for (ti = 0; ti < colBuilt.length; ti++) {
      if (colBuilt[ti].pane && colBuilt[ti].pane._y < topBox) topBox = colBuilt[ti].pane._y;
    }
    function placeHomeRefs(col) {
      var pane = col.pane;
      var boxes = col.boxes;
      var homes = [];
      var i, t, hr, maxW = 0, homeX, b;
      if (!pane || !boxes || !boxes.length) return;
      for (i = 0; i < boxes.length; i++) {
        if (boxes[i].dataset.ref) continue;
        t = find(topics, boxes[i].dataset.id);
        if (refTopic && t && sid(t.id) === sid(refTopic.id)) continue;
        hr = homeRef(t);
        if (!hr) continue;
        maxW = Math.max(maxW, textSize(hr).w);
        homes.push({ el: boxes[i], t: t, hr: hr });
      }
      if (!homes.length) return;
      homeX = (pane._w || 0) + GAP_X;
      pane.style.width = (homeX + maxW) + "px";
      pane._w = homeX + maxW;
      for (i = 0; i < homes.length; i++) {
        b = refBox(homes[i].hr, homes[i].t.id);
        pane.appendChild(b);
        put(b, homeX, homes[i].el._y + Math.max(0, ((homes[i].el._h || BOX_H) - BOX_H) / 2), maxW, BOX_H);
      }
      col.homeW = maxW;
    }
    if (!sel && colLists.length && colBuilt[colLists.length - 1]) {
      placeHomeRefs(colBuilt[colLists.length - 1]);
    }

    var cRef = [];
    var xRef = 0;
    var xVs = 0;
    if (!selectOpen && refTopic && refList.length) {
      xRef = x;
      wRef = refNameW(refShown);
      cRef = refShown.map(function (row) { return refBox(row.lab, refTopic.id, row.depth || 0); });
      parentBox = null;
      for (ci = 0; ci < colBuilt.length; ci++) {
        parentBox = findBox(colBuilt[ci].boxes, refTopic.id);
        if (parentBox) break;
      }
      xVs = x + wRef + PAD;
      pane = layoutCol(cRef, x, wRef, parentBox, band, true, "r:" + sid(refTopic.id));
      colBuilt.push({ boxes: cRef, pane: pane, w: wRef, x: x });
      queueJoin(parentBox ? [parentBox] : [], rootRefBoxes(cRef));
    }
    redrawJoins = function () {
      var old = board.querySelectorAll(".tjoin");
      var i;
      for (i = 0; i < old.length; i++) if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
      for (i = 0; i < joinPairs.length; i++) joinFan(joinPairs[i].left, joinPairs[i].right);
      joinSubRefs();
    };
    redrawJoins();

    var versesEl = null;
    var versesWrap = null;
    var verseTopic = topicForOpenRef(refTopic);
    var showChap = false;
    var yVs = PAD;
    var homeTop = Infinity;
    var hi, hEl, ht;
    if (!openRef) {
      lastOpenRef = null;
      hitPick = false;
      chapContext = false;
      hitStart = 0;
      hitEnd = 0;
    }
    for (ci = 0; ci < colBuilt.length; ci++) {
      if (!colBuilt[ci].homeW || !colBuilt[ci].boxes) continue;
      for (hi = 0; hi < colBuilt[ci].boxes.length; hi++) {
        hEl = colBuilt[ci].boxes[hi];
        ht = find(topics, hEl.dataset.id);
        if (ht && homeRef(ht) && boardY(hEl) < homeTop) homeTop = boardY(hEl);
      }
    }
    if (homeTop < Infinity) {
      showChap = true;
    }
    if (refTopic && refList.length && pane) {
      showChap = true;
    }
    if (openRef) showChap = true;
    if (showChap) {
      if (openRef && openRef !== lastOpenRef) {
        lastOpenRef = openRef;
        viewChap = chapterOf(openRef);
        hitPick = false;
        chapContext = false;
        hitStart = 0;
        hitEnd = 0;
      }
      if (openRef && !viewChap) viewChap = chapterOf(openRef);
      colRight = PAD;
      for (pi = 0; pi < colBuilt.length; pi++) {
        if (!colBuilt[pi].pane) continue;
        colRight = Math.max(colRight, colBuilt[pi].pane._x + colBuilt[pi].pane._w);
      }
      xVs = colRight + GAP_X;
      yVs = PAD;
      var fullChap = !!(chapContext || hitPick || !sameOrigChap());
      versesWrap = document.createElement("div");
      versesWrap.className = "tverse-wrap" + (openRef ? (fullChap ? "" : " verse-only") : " empty");
      board.appendChild(versesWrap);
      var viewW = wrap ? wrap.clientWidth : (window.innerWidth || 800);
      try {
        if (window.frameElement) {
          var fw = window.frameElement.getBoundingClientRect().width;
          if (fw > 40) viewW = Math.min(viewW, fw);
        }
      } catch (err) {}
      var qaMode = isQaLayout();
      var vsW = qaMode
        ? Math.max(180, Math.floor(viewW * 0.382) - PAD)
        : Math.max(120, Math.min(Math.floor(viewW * 0.5), viewW - xVs - PAD));
      var vsH = Math.max(160, viewH - PAD * 2);
      var xBox = qaMode
        ? Math.max(PAD, viewW - PAD - vsW)
        : Math.max(xVs, viewW - PAD - vsW);
      if (qaMode) {
        versesWrap.classList.add("qa-verse-stack");
      }
      put(versesWrap, xBox, yVs, vsW, vsH);
      if (openRef && !fullChap) {
        versesWrap.style.height = "auto";
        versesWrap.style.maxHeight = vsH + "px";
      } else {
        versesWrap.style.height = vsH + "px";
        versesWrap.style.maxHeight = "";
      }

      syncVerseTrForOpen();
      if (!openRef) {
        /* empty chapter box */
      } else {
      var bar = document.createElement("div");
      bar.className = "tverse-bar";
      bar.addEventListener("click", function (ev) { ev.stopPropagation(); });
      var left = document.createElement("div");
      left.className = "tverse-bar-left";
      var nav = document.createElement("div");
      nav.className = "tverse-nav";
      var prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "ew-ch-prev";
      prevBtn.setAttribute("aria-label", "Previous chapter");
      prevBtn.innerHTML = '<span class="ew-ch-arrow">&lt;</span><span class="page-nav-tip">Previous chapter</span>';
      var iCan = viewChap ? CANON.indexOf(viewChap.abbr) : 0;
      prevBtn.disabled = !viewChap || (viewChap.ch <= 1 && (iCan <= 0 || iCan >= CANON_N));
      prevBtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        shiftChap(-1);
      });
      var refLab = document.createElement("strong");
      refLab.className = "tverse-ref";
      refLab.textContent = sameOrigChap() ? refCite(openRef) : (viewChap ? viewChap.abbr + " " + viewChap.ch : refCite(openRef));
      var nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "ew-ch-next";
      nextBtn.setAttribute("aria-label", "Next chapter");
      nextBtn.innerHTML = '<span class="ew-ch-arrow">&gt;</span><span class="page-nav-tip">Next chapter</span>';
      nextBtn.disabled = !viewChap || ((iCan < 0 || iCan >= CANON_N - 1) && viewChap.ch >= chCount(viewChap.num));
      nextBtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        shiftChap(1);
      });
      var curCite = refCite(openRef);
      var padCite = curCite.replace(/(:\d)(?!\d)/g, ":00").replace(/(-\d)(?!\d)/g, "-00");
      var slot = Math.max(
        refLabelW(curCite),
        refLabelW(padCite),
        refLabelW(viewChap ? viewChap.abbr + " " + viewChap.ch : "")
      ) + 4;
      refLab.style.width = slot + "px";
      refLab.style.minWidth = slot + "px";
      prevBtn.hidden = !fullChap;
      nextBtn.hidden = !fullChap;
      nav.appendChild(prevBtn);
      nav.appendChild(refLab);
      nav.appendChild(nextBtn);
      left.appendChild(nav);
      var face = faceFor(viewChap);
      var nkjvBtn = document.createElement("button");
      nkjvBtn.type = "button";
      nkjvBtn.className = "ew-ch-nkjv" + (!face.alt && (verseTr || "NKJV") === "NKJV" ? " on" : "");
      nkjvBtn.textContent = "NKJV";
      nkjvBtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if ((verseTr || "NKJV") === "NKJV") return;
        keepVerseTr("NKJV");
        paint();
      });
      var verTitle = document.createElement("span");
      verTitle.className = "ew-ver-title";
      verTitle.textContent = "Version";
      var pick = document.createElement("div");
      pick.className = "ew-tr-pick ew-ch-tr" + (face.alt || (verseTr || "NKJV") !== "NKJV" ? " on" : "");
      var trNow = document.createElement("button");
      trNow.type = "button";
      trNow.className = "ew-tr-now";
      trNow.setAttribute("aria-haspopup", "listbox");
      trNow.setAttribute("aria-expanded", "false");
      trNow.setAttribute("aria-label", "Version");
      var trList = document.createElement("div");
      trList.className = "ew-tr-list";
      trList.setAttribute("role", "listbox");
      trList.hidden = true;
      var ti, trow, tcode, tyear, tr, trs, shownLabel;
      shownLabel = verseTr || "NKJV";
      trs = TRANSLATIONS.slice().sort(function (a, b) {
        return String(a.label || a.id).localeCompare(String(b.label || b.id));
      });
      for (ti = 0; ti < trs.length; ti++) {
        tr = trs[ti];
        if (tr.id === (verseTr || "NKJV")) shownLabel = tr.label || tr.id;
        trow = document.createElement("div");
        trow.setAttribute("role", "option");
        trow.setAttribute("data-tr", tr.id);
        trow.className = verseTr === tr.id ? "on" : "";
        tcode = document.createElement("span");
        tcode.className = "ew-tr-code";
        tcode.textContent = tr.label;
        tyear = document.createElement("span");
        tyear.className = "ew-tr-year";
        tyear.textContent = tr.year || "";
        trow.appendChild(tcode);
        trow.appendChild(tyear);
        trow.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          keepVerseTr(this.getAttribute("data-tr"));
          paint();
        });
        trList.appendChild(trow);
      }
      trNow.textContent = face.alt ? face.label : shownLabel;
      trNow.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var open = trList.hidden;
        var br, need, room, top, w, left;
        trList.hidden = !open;
        trNow.setAttribute("aria-expanded", open ? "true" : "false");
        if (!open) {
          if (trList.parentNode === document.body && pick) pick.appendChild(trList);
          trList.style.position = "";
          trList.style.zIndex = "";
          trList.style.left = "";
          trList.style.top = "";
          trList.style.right = "";
          trList.style.maxHeight = "";
          trList.style.overflowY = "";
          return;
        }
        document.body.appendChild(trList);
        trList.style.position = "fixed";
        trList.style.zIndex = "80";
        trList.style.right = "auto";
        trList.style.maxHeight = "none";
        trList.style.overflowY = "visible";
        br = trNow.getBoundingClientRect();
        need = trList.scrollHeight;
        room = Math.floor(window.innerHeight - br.bottom - 8);
        top = Math.round(br.bottom + 2);
        if (need > room && room > 40) {
          trList.style.maxHeight = room + "px";
          trList.style.overflowY = "auto";
        } else if (top + need > window.innerHeight - 8) {
          top = Math.max(8, Math.round(br.top - need - 2));
        }
        w = trList.offsetWidth;
        left = Math.round(br.right - w);
        if (left + w > window.innerWidth - 8) left = window.innerWidth - 8 - w;
        if (left < 8) left = 8;
        trList.style.top = top + "px";
        trList.style.left = left + "px";
      });
      pick.appendChild(trNow);
      pick.appendChild(trList);
      left.appendChild(nkjvBtn);
      left.appendChild(verTitle);
      left.appendChild(pick);
      var right = document.createElement("div");
      right.className = "tverse-bar-right";
      if (!hitPick) {
        var ctxBtn = document.createElement("button");
        ctxBtn.type = "button";
        ctxBtn.className = "tverse-pick" + (fullChap ? " on" : "");
        ctxBtn.textContent = fullChap ? "Verse only" : "Context";
        ctxBtn.title = fullChap ? "Show only the referenced verse" : "Show full chapter in context";
        ctxBtn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          if (fullChap) {
            chapContext = false;
            viewChap = chapterOf(openRef);
          } else {
            chapContext = true;
          }
          paint();
        });
        right.appendChild(ctxBtn);
      }
      if (!onLive()) {
        var pickBtn = document.createElement("button");
        pickBtn.type = "button";
        pickBtn.className = "tverse-pick" + (hitPick ? " on" : "");
        if (!hitPick) pickBtn.textContent = "Modify";
        else if (hitStart && !hitEnd) pickBtn.textContent = "select 2nd verse";
        else pickBtn.textContent = "select 1st verse";
        pickBtn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          hitPick = !hitPick;
          if (hitPick) { hitStart = 0; hitEnd = 0; }
          paint();
        });
        right.appendChild(pickBtn);
      }
      if (!onLive() && !hitPick) {
        var cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "tverse-pick";
        cancelBtn.textContent = "Cancel";
        cancelBtn.hidden = !verseDirty;
        cancelBtn.addEventListener("mousedown", function () { verseCancel = true; });
        cancelBtn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          verseCancel = true;
          verseDirty = false;
          verseDraft = "";
          verseEditRef = "";
          if (openRef) delete verseCache[cacheKey(openRef)];
          paint();
        });
        right.appendChild(cancelBtn);
      }
      bar.appendChild(left);
      bar.appendChild(right);
      versesWrap.appendChild(bar);

      var noteBox = document.createElement("div");
      var noteBody = document.createElement("div");
      function noteText() {
        return String(descRead(noteBody) || "").replace(/\n+$/, "");
      }
      noteBox.className = "tverse-note";
      noteBody.className = "tverse-note-body";
      noteBody.setAttribute("title", "Description");
      noteBody.setAttribute("role", "textbox");
      noteBody.setAttribute("aria-multiline", "true");
      noteBody.contentEditable = canEditDesc() ? "true" : "false";
      if (canEditDesc() && noteEditing && noteSnapRef === openRef) {
        descWrite(noteBody, noteSnap);
        requestAnimationFrame(function () { focusNoteEnd(noteBody); });
      } else {
        descWrite(noteBody, String(descriptionForOpen(verseTopic) || "").replace(/\n+$/, ""));
      }
      noteBody.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
      noteBody.addEventListener("click", function (ev) { ev.stopPropagation(); });
      noteBody.addEventListener("focus", function () {
        if (!canEditDesc()) return;
        if (noteEditing && noteSnapRef === openRef) return;
        noteUndo = noteText();
        noteSnap = noteUndo;
        noteSnapRef = openRef || "";
      });
      noteBody.addEventListener("keydown", function (ev) {
        var ix;
        if (ev.key === "Escape") {
          ev.preventDefault();
          noteCancel = true;
          noteEditing = false;
          descWrite(noteBody, noteUndo);
          ix = refDescIndex(verseTopic);
          if (ix >= 0) topicRefs[ix].description = keepGlossMark(noteUndo, topicRefs[ix].description);
          noteBody.blur();
          return;
        }
        descKeys(ev);
      });
      noteBody.addEventListener("input", function () {
        var ix;
        if (!canEditDesc() || !verseTopic) return;
        ix = refDescIndex(verseTopic);
        if (ix >= 0) topicRefs[ix].description = keepGlossMark(noteText(), topicRefs[ix].description);
      });
      noteBody.addEventListener("blur", function () {
        var now;
        if (noteRepaint) return;
        now = noteText();
        if (!noteCancel && canEditDesc() && now !== noteUndo) saveOpenDescription(verseTopic, now);
        noteCancel = false;
        noteEditing = false;
      });
      noteBox.appendChild(noteBody);
      if (qaMode) {
        noteBox.classList.add("qa-ref-desc");
      }
      versesWrap.appendChild(noteBox);

      versesEl = document.createElement("div");
      versesEl.className = "tverses" + (hitPick ? " picking" : "");
      verseBoxEl = versesEl;
      versesWrap.appendChild(versesEl);
      var rng = sameOrigChap() ? rangeFor(verseTopic, openRef) : { from: 0, to: 0 };
      var cached = verseCache[cacheKey(openRef)];
      function spaceRefVerses(box) {
        if (window.ewSpaceRefVerses) window.ewSpaceRefVerses(box);
      }
      function drawLines(lines) {
        versesEl.innerHTML = "";
        var li, p, vn, n, hit, a = rng.from, b = rng.to || rng.from, sp;
        var listed = (!hitPick && sameOrigChap() && viewChap && window.ewVerseHits) ? window.ewVerseHits(openRef, viewChap.ch) : null;
        if (hitPick) {
          if (hitStart && hitEnd) {
            a = Math.min(hitStart, hitEnd);
            b = Math.max(hitStart, hitEnd);
          } else if (hitStart) {
            a = b = hitStart;
          } else {
            a = 0;
            b = 0;
          }
        } else if (!listed && !a) {
          sp = refSpan(openRef);
          if (sp && sameOrigChap()) { a = sp.vs1; b = sp.vs2; }
        }
        var anyHit = false;
        if (!fullChap) {
          for (li = 0; li < lines.length; li++) {
            n = lines[li].n;
            if (listed ? !!listed[n] : (a ? (n >= a && n <= b) : false)) { anyHit = true; break; }
          }
        }
        for (li = 0; li < lines.length; li++) {
          n = lines[li].n;
          hit = listed ? !!listed[n] : (a ? (n >= a && n <= b) : false);
          if (!fullChap && anyHit && !hit) continue;
          p = document.createElement("p");
          if (hit && fullChap) p.className = "hit";
          p.setAttribute("data-vs", String(n));
          vn = document.createElement("span");
          vn.className = "vn";
          vn.textContent = String(n);
          p.appendChild(vn);
          p.appendChild(document.createTextNode(" "));
          var body = document.createElement("span");
          body.className = "vt";
          body.innerHTML = glossVerse(verseHtml(lines[li].t), glossesForVerse(openRef, n));
          p.appendChild(body);
          if (hitPick) {
            p.addEventListener("click", function (ev) {
              ev.preventDefault();
              ev.stopPropagation();
              pickVerse(Number(this.getAttribute("data-vs")));
            });
          }
          versesEl.appendChild(p);
        }
        if (verseDirty && verseEditRef === withTrRef(openRef, verseTr) && verseDraft) {
          versesEl.innerHTML = verseDraft;
        }
        if (!onLive() && !hitPick) {
          versesEl.querySelectorAll(".vt").forEach(function (el) {
            el.contentEditable = "true";
            el.addEventListener("input", function () {
              verseDirty = true;
              verseEditRef = withTrRef(openRef, verseTr);
              verseDraft = versesEl.innerHTML;
              versesWrap.querySelectorAll(".tverse-pick").forEach(function (btn) {
                if (btn.textContent === "Cancel") btn.hidden = false;
              });
            });
            el.addEventListener("blur", function () {
              var html, lines, refNow, box, storeRef, cacheAt;
              if (verseCancel) {
                verseCancel = false;
                return;
              }
              if (!verseDirty || onLive()) return;
              html = htmlFromVerseBox();
              lines = linesFromVerseBox();
              refNow = openRef;
              storeRef = chapterStoreRef(lines) || refNow;
              cacheAt = cacheKey(refNow);
              box = versesEl;
              setTimeout(function () {
                var active = document.activeElement;
                if (verseCancel) return;
                if (active && box && box.contains(active)) return;
                if (!verseDirty || !html) return;
                saveChapterText(html, lines, refNow, storeRef, cacheAt).then(function (ok) {
                  if (ok) paint();
                });
              }, 0);
            });
            el.addEventListener("keydown", function (ev) {
              if (ev.key === "Escape") {
                ev.preventDefault();
                verseCancel = true;
                verseDirty = false;
                verseDraft = "";
                verseEditRef = "";
                if (openRef) delete verseCache[cacheKey(openRef)];
                paint();
                return;
              }
              if (ev.key === "Enter") {
                ev.preventDefault();
                document.execCommand(ev.shiftKey ? "insertLineBreak" : "insertParagraph");
              }
              if ((ev.metaKey || ev.ctrlKey) && !ev.altKey) {
                var k = (ev.key || "").toLowerCase();
                if (k === "b" || k === "i" || k === "u") {
                  ev.preventDefault();
                  document.execCommand(k === "b" ? "bold" : k === "i" ? "italic" : "underline");
                }
              }
            });
            el.addEventListener("click", function (ev) { ev.stopPropagation(); });
          });
        }
        spaceRefVerses(versesEl);
        versesEl._h = versesEl.clientHeight;
        requestAnimationFrame(function () {
          showFirstHit(versesEl);
          requestAnimationFrame(function () { showFirstHit(versesEl); });
        });
      }
      if (cached) drawLines(cached);
      else {
        var wantRef = openRef;
        var wantChap = viewChap ? viewChap.abbr + " " + viewChap.ch : "";
        var wantTr = verseTr;
        loadVerses(openRef, function () {
          if (openRef !== wantRef) return;
          if (verseTr !== wantTr) return;
          if (!viewChap || viewChap.abbr + " " + viewChap.ch !== wantChap) return;
          paint();
        });
      }
      }
    }

    var colRight = PAD, pi, nTopic = colLists.length;
    for (pi = 0; pi < colBuilt.length; pi++) {
      if (!colBuilt[pi].pane) continue;
      colRight = Math.max(colRight, colBuilt[pi].pane._x + colBuilt[pi].pane._w);
    }
    placePop();

    var all = colBuilt.map(function (cb) { return cb.pane; }).filter(Boolean);
    if (versesWrap) all = all.concat([versesWrap]);
    var minY = Infinity, maxX = PAD, maxBottom = -Infinity, k;
    for (k = 0; k < all.length; k++) {
      if (all[k]._y < minY) minY = all[k]._y;
      if (all[k]._x + all[k]._w + PAD > maxX) maxX = all[k]._x + all[k]._w + PAD;
      if (all[k]._y + (all[k]._h || BOX_H) > maxBottom) maxBottom = all[k]._y + (all[k]._h || BOX_H);
    }
    if (!all.length) minY = PAD;
    board.style.width = maxX + "px";
    board.style.height = Math.max(viewH, maxBottom + PAD) + "px";
    if (versesWrap) {
      requestAnimationFrame(function () { revealBox(versesWrap); });
    }
    if (st) st.textContent = items.length + " topics.";
    colCenterSel = sid(sel || "");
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
  function descNode() {
    var d = document.getElementById("tdesc");
    if (d) return d;
    try {
      if (window.parent && window.parent.document) return window.parent.document.getElementById("tdesc");
    } catch (err) {}
    return null;
  }
  function descField(d) {
    var ta;
    if (d) {
      ta = d.querySelector(".tdesc-body");
      if (ta) return ta;
    }
    return document.getElementById("tdesc-ta");
  }
  function liftDesc(d) {
    var doc, st;
    try {
      if (window.parent && window.parent !== window && window.parent.document && window.parent.document.body) {
        doc = window.parent.document;
      }
    } catch (err) {}
    bindDescClose(document);
    if (doc) bindDescClose(doc);
    if (!doc || d.ownerDocument === doc) return;
    if (!doc.getElementById("sn-desc-style")) {
      st = doc.createElement("style");
      st.id = "sn-desc-style";
      st.textContent = ".tdesc{position:fixed;z-index:60;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;margin:5px;padding:0;border:1px solid #444;border-radius:4px;background:color-mix(in srgb, var(--topic-on,#f6efc8) 45%, #fff);box-shadow:22px 24px 36px rgba(0,0,0,0.42);min-height:26px;overflow:hidden;color:#1b3a4b}.tdesc[hidden]{display:none !important}.tdesc-x{position:absolute;top:3px;right:3px;z-index:3;width:20px;height:20px;margin:0;padding:0;border:1px solid #9aa8ae;border-radius:3px;background:#fff;color:#1b3a4b;font:700 13px/18px Arial,Helvetica,sans-serif;display:flex;align-items:center;justify-content:center;box-sizing:border-box;cursor:pointer}.tdesc-x:hover{background:#eef3f5;border-color:#1b3a4b}.tdesc.tdesc-scroll{padding-top:26px !important}.tdesc.tdesc-scroll .tdesc-body{padding-right:0.45rem !important;overflow-y:scroll !important}.tdesc.tdesc-scroll .tdesc-body::-webkit-scrollbar{width:10px;-webkit-appearance:none}.tdesc.tdesc-scroll .tdesc-body::-webkit-scrollbar-track{background:rgba(0,0,0,0.06);border-radius:4px}.tdesc.tdesc-scroll .tdesc-body::-webkit-scrollbar-thumb{background:rgba(27,58,75,0.48);border-radius:4px;border:2px solid transparent;background-clip:content-box}.tdesc.tdesc-scroll .tdesc-body::-webkit-scrollbar-thumb:hover{background:rgba(27,58,75,0.72);background-clip:content-box}.tdesc .tdesc-body{display:block;flex:0 0 auto;min-height:auto;width:100%;height:auto;margin:0;padding:0.2rem 1.35rem 0.2rem 0.45rem;border:0;background:transparent;font:400 calc(13px * var(--ew-font, 1))/1.2 Arial,Helvetica,sans-serif;color:#1b3a4b;white-space:pre-wrap;tab-size:4;overflow-wrap:break-word;word-wrap:break-word;overflow-x:hidden;overflow-y:visible;overscroll-behavior:contain;resize:none;box-sizing:border-box}.tdesc .tdesc-body:focus{outline:0;background:transparent}.tdesc .tdesc-body p,.tdesc .tdesc-body div{margin:0;padding:0 0 0.35em}.tdesc .tdesc-body table{border-collapse:collapse;width:max-content;margin-top:0.2rem}.tdesc .tdesc-body th,.tdesc .tdesc-body td{border:1px solid #9aa8ae;padding:0.08rem 0.4rem;white-space:nowrap;vertical-align:middle}.tdesc .tdesc-body th{font-weight:700;text-align:right}.tdesc .tdesc-body thead tr:first-child th:first-child{text-align:left}.tdesc .tdesc-body thead tr:first-child th:nth-child(3){text-align:center}.tdesc .tdesc-body td{text-align:right}.tdesc .tdesc-body td:first-child{text-align:left}.tdesc .tdesc-body tbody tr:last-child td{font-weight:700;border-top:2px solid #9aa8ae}.tdesc:has(table){width:max-content !important;max-width:calc(100vw - 16px)}.tdesc .tdesc-body:has(table){white-space:normal;overflow-x:auto}.tdesc .tdesc-body[contenteditable=false]{cursor:default;background:transparent}.tdesc .fn-ref{display:inline-block;margin:0 1px;padding:0 3px;border-radius:3px;font-size:0.75em;font-weight:700;line-height:1.1;vertical-align:super;color:#0e6f78;background:rgba(14,111,120,0.13);cursor:pointer;user-select:none}.tdesc .fn-ref:hover{background:#0e6f78;color:#fff}";
      doc.head.appendChild(st);
    }
    doc.body.appendChild(d);
  }
  function descPast(x) {
    var d = descNode();
    var right, frame;
    if (!d || d.hidden || x == null) return false;
    right = d.getBoundingClientRect().right;
    if (d.ownerDocument !== document) {
      try {
        frame = window.frameElement;
        if (frame) right -= frame.getBoundingClientRect().left;
      } catch (err) {}
    }
    return x > right;
  }
  function descRect(inFrame) {
    var d = descNode();
    var r, frame, fr;
    if (!d || d.hidden) return null;
    r = d.getBoundingClientRect();
    if (!inFrame || d.ownerDocument === document) return r;
    try { frame = window.frameElement; } catch (err) { frame = null; }
    if (!frame) return r;
    fr = frame.getBoundingClientRect();
    return {
      top: r.top - fr.top,
      right: r.right - fr.left,
      bottom: r.bottom - fr.top,
      left: r.left - fr.left
    };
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
    if (!doc) return;
    if (doc.__snDescClose) doc.removeEventListener("pointerdown", doc.__snDescClose, true);
    function onDown(ev) {
      var t, d, ta, selBox, dr, sr, ox, oy, fr, covers;
      if (!descOpen || descMini) return;
      t = ev.target;
      if (!t || t.id === "tdesc" || (t.closest && t.closest("#tdesc"))) return;
      if (t.tagName === "IFRAME" || (t.closest && t.closest("iframe"))) return;
      if (t.closest && t.closest(".tbox:not([data-ref])")) return;
      d = descNode();
      ta = descField(d);
      if (ta && ta.ownerDocument && ta.ownerDocument.activeElement === ta) {
        try { ta.blur(); } catch (e) {}
      }
      covers = false;
      selBox = descId ? topicBoxEl(descId) : null;
      if (d && !d.hidden && selBox && d.getBoundingClientRect && selBox.getBoundingClientRect) {
        dr = d.getBoundingClientRect();
        sr = selBox.getBoundingClientRect();
        ox = 0; oy = 0;
        if (d.ownerDocument !== document) {
          try {
            if (window.frameElement) {
              fr = window.frameElement.getBoundingClientRect();
              ox = fr.left; oy = fr.top;
            }
          } catch (e) {}
        }
        covers = !(dr.right <= ox + sr.left || dr.left >= ox + sr.right || dr.bottom <= oy + sr.top || dr.top >= oy + sr.bottom);
      }
      if (!covers) return;
      descMini = true;
      placePop();
    }
    doc.__snDescClose = onDown;
    doc.addEventListener("pointerdown", onDown, true);
  }
  function fitDesc(d, ta, top, vh) {
    var room, need, last, a, b, limit, selBox, fTop, selTop;
    if (!d) return;
    room = Math.max(DESC_H, Math.floor((vh || window.innerHeight) - (top || 0) - 12));
    d.classList.toggle("tdesc-mini", !!descMini);
    d.classList.remove("tdesc-scroll");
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
    limit = room;
    if (descMini) {
      limit = Math.min(room, 92);
      selBox = descId ? topicBoxEl(descId) : null;
      if (selBox && selBox.getBoundingClientRect) {
        fTop = 0;
        if (d.ownerDocument !== document) {
          try { if (window.frameElement) fTop = window.frameElement.getBoundingClientRect().top; } catch (e) {}
        }
        selTop = fTop + selBox.getBoundingClientRect().top;
        if (selTop > (top || 0) + 36) {
          limit = Math.min(limit, Math.max(38, Math.floor(selTop - (top || 0) - 10)));
        }
      }
    }
    if (need + 2 > limit) {
      d.classList.add("tdesc-scroll");
      d.style.height = Math.max(limit, 54) + "px";
      d.style.overflow = "hidden";
      ta.style.flex = "1 1 auto";
      ta.style.height = "100%";
      ta.style.minHeight = "0";
      ta.style.overflowX = "hidden";
      ta.style.overflowY = "scroll";
    } else {
      d.classList.remove("tdesc-scroll");
      d.style.overflow = "hidden";
      ta.style.overflowY = "hidden";
    }
  }
  function hideDesc() {
    var d = descNode();
    var ta = descField(d);
    var topic;
    if (descOpen && ta && canEditDesc()) {
      topic = find(topics, ta.dataset.topic);
      if (topic) {
        var nextDesc = descRead(ta);
        if (nextDesc !== String(topic.description || "")) {
          topic.description = nextDesc;
          saveTopics();
        }
      }
    }
    descOpen = false;
    descMini = false;
    descId = "";
    markInfo();
    if (d) d.hidden = true;
  }
  function hideNotes() {
    var d = document.getElementById("tnotes");
    var ta = document.getElementById("tnotes-ta");
    var topic;
    if (notesOpen && ta && onDevelopOnly()) {
      topic = find(topics, ta.dataset.topic);
      if (topic) {
        topic.notes = descRead(ta);
        saveTopics();
      }
    }
    notesOpen = false;
    notesId = "";
    if (d) d.hidden = true;
  }
  function openNotes(t) {
    if (!onDevelopOnly() || !t) {
      hideNotes();
      return;
    }
    notesOpen = true;
    notesId = sid(t.id);
    notesLock = Date.now() + 300;
    placeNotes();
    var ta = document.getElementById("tnotes-ta");
    if (ta) {
      notesSnap[notesId] = descRead(ta);
      requestAnimationFrame(function () { try { ta.focus(); } catch (e) {} });
    }
  }
  function placeNotes() {
    var d = document.getElementById("tnotes");
    var ta = document.getElementById("tnotes-ta");
    var topic, box, r, vw, vh, w, h, left, top;
    if (!d) return;
    if (!onDevelopOnly() || !notesOpen) {
      d.hidden = true;
      return;
    }
    topic = find(topics, notesId);
    if (!topic) {
      d.hidden = true;
      return;
    }
    box = topicBoxEl(topic.id);
    if (!box) {
      d.hidden = true;
      return;
    }
    d.hidden = false;
    if (ta && ta.ownerDocument.activeElement !== ta) {
      descWrite(ta, String(topic.notes || ""));
      ta.dataset.topic = sid(topic.id);
    }
    vw = window.innerWidth || 800;
    vh = window.innerHeight || 600;
    r = box.getBoundingClientRect();
    w = Math.min(340, Math.max(220, vw - 16));
    d.style.width = w + "px";
    left = Math.round(r.left);
    if (left + w > vw - 8) left = Math.max(8, vw - w - 8);
    if (left < 8) left = 8;
    top = Math.round(r.bottom + 6);
    h = d.offsetHeight || 120;
    if (top + h > vh - 8) {
      var above = Math.round(r.top - h - 6);
      top = above >= 8 ? above : Math.max(8, vh - h - 8);
    }
    if (top < 8) top = 8;
    d.style.left = left + "px";
    d.style.top = top + "px";
  }
  function markInfo() {
    var nodes = document.querySelectorAll(".tbtn-info");
    var i;
    for (i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle("open", !!(descOpen && sid(nodes[i].dataset.id) === sid(descId)));
    }
  }
  function openDesc(t) {
    if (!t || (descBlank(t) && onLive())) {
      hideDesc();
      return;
    }
    descOpen = true;
    descMini = false;
    descId = sid(t.id);
    descLock = Date.now() + 400;
    markInfo();
    placePop();
  }
  function placePop() {
    var d = descNode();
    var ta, topic, box, w, left, need, maxH, h, vh, vr, frame;
    if (!d) return;
    ta = descField(d);
    topic = descOpen ? find(topics, descId) : null;
    if (!topic) {
      d.hidden = true;
      return;
    }
    box = topicBoxEl(topic.id);
    if (!box) {
      d.hidden = true;
      return;
    }
    d.hidden = false;
    liftDesc(d);
    paintTopicPop(d, box);
    if (ta) {
      ta.contentEditable = canEditDesc() ? "true" : "false";
      if (ta.dataset.topic !== sid(topic.id) || ta.ownerDocument.activeElement !== ta) {
        descWrite(ta, descText(topic), topic);
        ta.dataset.topic = sid(topic.id);
      }
    }
    vh = window.innerHeight;
    var view = window;
    var doc = document;
    try {
      if (d.ownerDocument !== document && d.ownerDocument.defaultView) {
        view = d.ownerDocument.defaultView;
        doc = d.ownerDocument;
        vh = view.innerHeight;
      }
    } catch (err) {}
    var page = null;
    try { page = doc.querySelector(".page-frame"); } catch (errPage) {}
    var vw = view.innerWidth || window.innerWidth || 800;
    var pageLeft = 0;
    var pageW = vw;
    if (page && page.getBoundingClientRect) {
      var pr = page.getBoundingClientRect();
      pageLeft = pr.left;
      if (pr.width) pageW = pr.width;
    }
    var qaMode = isQaLayout();
    var topPx = 8;
    var fLeft = pageLeft, fTop = 0, fW = pageW;
    try {
      var banner = doc.querySelector(".head-banners") || doc.querySelector("header.top") || doc.querySelector(".bar");
      if (banner && banner.getBoundingClientRect) {
        var br = banner.getBoundingClientRect();
        if (br.bottom > 0) topPx = Math.max(8, Math.ceil(br.bottom) + 8);
      }
      if (d.ownerDocument !== document && window.frameElement && window.frameElement.getBoundingClientRect) {
        var fr = window.frameElement.getBoundingClientRect();
        if (fr.top > topPx) topPx = Math.ceil(fr.top) + 6;
        if (fr.width > 40) { fLeft = fr.left; fTop = fr.top; fW = fr.width; }
      }
    } catch (errTop) {}
    if (qaMode) {
      d.classList.add("qa-tdesc-pop");
      var scriptureW = Math.max(180, Math.floor(fW * 0.382) - 8);
      var scriptureLeft = fLeft + fW - scriptureW - 8;
      var availLeftW = Math.max(220, scriptureLeft - fLeft - 16);
      w = Math.min(400, Math.max(240, Math.floor(availLeftW * 0.72)));
      left = fLeft + 12;
      var tid = sid(descId || (ta && ta.dataset ? ta.dataset.topic : ""));
      var topicEl = null;
      if (tid) {
        var tboxes = document.querySelectorAll(".tbox:not(.ref)");
        for (var ti = 0; ti < tboxes.length; ti++) {
          if (sid(tboxes[ti].dataset.id) === tid) { topicEl = tboxes[ti]; break; }
        }
      }
      if (topicEl && topicEl.getBoundingClientRect) {
        var tr = topicEl.getBoundingClientRect();
        var tLeft = fTop ? (fLeft + tr.left) : tr.left;
        var tRight = fTop ? (fLeft + tr.right) : tr.right;
        var tTop = fTop ? (fTop + tr.top) : tr.top;
        var tBottom = fTop ? (fTop + tr.bottom) : tr.bottom;
        if (tRight + 10 + w <= scriptureLeft - 8) {
          left = tRight + 10;
          topPx = Math.max(topPx, Math.round(tTop - 4));
        } else {
          left = Math.max(fLeft + 10, Math.min(tLeft + 12, scriptureLeft - w - 10));
          topPx = Math.max(topPx, Math.round(tBottom + 6));
        }
      }
      if (topPx > vh - 160) topPx = Math.max(12, vh - 160);
    } else {
      d.classList.remove("qa-tdesc-pop");
      var right = pageLeft + pageW * 0.40;
      left = pageLeft;
      if (left < 0 || right > vw) left = 0;
      if (right < left + 20) right = left + 20;
      w = Math.round(right - left - 10);
      if (w < 8) w = 8;
    }
    d.style.left = Math.round(left) + "px";
    d.style.top = topPx + "px";
    d.style.width = w + "px";
    fitDesc(d, ta, topPx, vh);
    if (notesOpen) placeNotes();
  }
  function saveTopics(msg) {
    if (!canEditDesc()) return saveWait;
    var rows = bySeq();
    if (!rows.length) return saveWait;
    saveWait = saveWait.then(function () {
      return fetch("/dotl/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics: rows })
      }).then(function (r) {
        if (!r.ok) throw new Error("Could not save.");
        return r.json();
      }).then(function (d) {
        var el = document.getElementById("status");
        if (el) el.textContent = (d && d.error) || msg || (visible().length + " topics.");
      });
    }).catch(function (err) {
      var el = document.getElementById("status");
      if (el) el.textContent = (err && err.message) ? err.message : "Could not save.";
    });
    return saveWait;
  }
  function loadTopics(done) {
    saveWait.then(function () {
      return Promise.all([
      fetch("/dotl/topics?t=" + Date.now() + (/^\/admin(\/|$)/.test(location.pathname) ? "&env=admin" : ""), { cache: "no-store" }).then(function (r) { return r.json(); }),
      fetch("/dotl/topic-refs?t=" + Date.now() + (/^\/admin(\/|$)/.test(location.pathname) ? "&env=admin" : ""), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]);
    }).then(function (pair) {
      topics = pair[0] || [];
      var incoming;
      var keep = {};
      var ki, kr, key, row;
      if (Array.isArray(pair[1])) incoming = pair[1];
      else if (pair[1] && Array.isArray(pair[1].rows)) incoming = pair[1].rows;
      else incoming = [];
      for (ki = 0; ki < topicRefs.length; ki++) {
        kr = topicRefs[ki];
        if (String(kr.description || "").trim()) keep[sid(kr.topic_id) + "|" + String(kr.ref || "")] = kr.description;
      }
      for (ki = 0; ki < incoming.length; ki++) {
        row = incoming[ki];
        key = sid(row.topic_id) + "|" + String(row.ref || "");
        if (!String(row.description || "").trim() && keep[key]) row.description = keep[key];
      }
      topicRefs = incoming;
      if (typeof done === "function") done();
      else paint();
    }).catch(function (err) {
      var st = document.getElementById("status");
      if (st) st.textContent = String(err);
    });
  }
  window.snPaintTree = paint;
  window.snOpenFirst = function () {
    openFirstTopic();
    paint();
  };
  window.snReloadTree = function () {
    loadTopics(function () {
      openFirstTopic();
      paint();
    });
  };
  window.snSaveTopics = saveTopics;
  window.snHideDesc = hideDesc;
  window.snHideNotes = hideNotes;
  (function () {
    var d = document.getElementById("tnotes");
    var ta = document.getElementById("tnotes-ta");
    if (!d || !ta) return;
    d.addEventListener("click", function (ev) { ev.stopPropagation(); });
    d.addEventListener("mousedown", function (ev) { ev.stopPropagation(); });
    var xbtn = d.querySelector(".tnotes-x");
    if (xbtn) xbtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      hideNotes();
    });
    ta.addEventListener("focus", function () {
      var id = ta.dataset.topic;
      if (id) notesSnap[id] = descRead(ta);
    });
    ta.addEventListener("keydown", function (ev) {
      var id, topic;
      descKeys(ev);
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      id = ta.dataset.topic;
      topic = id ? find(topics, id) : null;
      if (topic && notesSnap[id] != null) topic.notes = notesSnap[id];
      hideNotes();
    });
    ta.addEventListener("input", function () {
      var id = ta.dataset.topic;
      var topic = id ? find(topics, id) : null;
      if (!onDevelopOnly() || !topic) return;
      topic.notes = descRead(ta);
    });
    (function bindQaOutsideClose() {
      function handleOutside(ev) {
        if (!isQaLayout() || !descOpen) return;
        var t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest("#tdesc")) return;
        if (t.closest(".tbox:not(.ref)") || t.closest(".tbtn-info")) return;
        hideDesc();
      }
      document.addEventListener("mousedown", handleOutside, true);
      try {
        if (window.parent && window.parent !== window && window.parent.document) {
          window.parent.document.addEventListener("mousedown", handleOutside, true);
        }
      } catch (errP) {}
    })();
        ta.addEventListener("blur", function () {
      var id = ta.dataset.topic;
      var topic = id ? find(topics, id) : null;
      if (!onDevelopOnly() || !topic) return;
      topic.notes = descRead(ta);
      saveTopics();
    });
  })();
  (function () {
    var ta = document.getElementById("tdesc-ta");
    var d = document.getElementById("tdesc");
    if (!ta) return;
    if (d) {
      d.addEventListener("click", function (ev) { ev.stopPropagation(); });
      d.addEventListener("wheel", function (ev) {
        var x = ev.clientX, y = ev.clientY, dy = ev.deltaY || 0, frame, fr;
        if (ta && ta.scrollHeight > ta.clientHeight + 1) {
          ev.stopPropagation();
          return;
        }
        if (ev.deltaMode === 1) dy *= 32;
        else if (ev.deltaMode === 2) dy *= 400;
        if (d.ownerDocument !== document) {
          try { frame = window.frameElement; } catch (err) { frame = null; }
          if (frame && frame.getBoundingClientRect) {
            fr = frame.getBoundingClientRect();
            x -= fr.left;
            y -= fr.top;
          }
          if (window.snWheel && window.snWheel(dy, x, y)) ev.preventDefault();
        }
        ev.stopPropagation();
      }, { passive: false });
      var xbtn = d.querySelector(".tdesc-x");
      if (xbtn) xbtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        hideDesc();
      });
    }
    ta.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (descMini && (ev.offsetX == null || ev.offsetX <= ta.clientWidth)) {
        descMini = false;
        placePop();
      }
      var fn = ev.target && ev.target.closest ? ev.target.closest(".fn-ref") : null;
      if (fn && fn.dataset && fn.dataset.ref) {
        ev.preventDefault();
        var tid = ta.dataset.topic;
        if (tid) lastRefTopic = sid(tid);
        openRef = fn.dataset.ref;
        paint();
      }
    });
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
      if (!canEditDesc() || !topic) return;
      topic.description = descRead(ta);
      var nodes = document.querySelectorAll(".tbtn-info");
      var bi, empty = !String(descRead(ta) || "").trim();
      for (bi = 0; bi < nodes.length; bi++) {
        if (sid(nodes[bi].dataset.id) === sid(id)) nodes[bi].classList.toggle("zero", empty);
      }
      placePop();
    });
    ta.addEventListener("blur", function () {
      var id = ta.dataset.topic;
      var topic = id ? find(topics, id) : null;
      if (!canEditDesc() || !topic) return;
      topic.description = descRead(ta);
      descWrite(ta, descText(topic), topic);
      saveTopics();
    });
  })();
  window.addEventListener("resize", function () { paint(); });
  (function () {
    var wrap = document.getElementById("wrap");
    if (!wrap) return;
    function visH() {
      var h = wrap.clientHeight || window.innerHeight || 0;
      try {
        if (window.frameElement) {
          var fh = window.frameElement.getBoundingClientRect().height;
          if (fh > 40) h = Math.min(h, fh);
        }
      } catch (err) {}
      return h;
    }
    function overChapter(el) {
      while (el && el !== document.body) {
        if (el.classList && (
          el.classList.contains("tverse-wrap") ||
          el.classList.contains("tverses") ||
          el.classList.contains("tverse-note") ||
          el.classList.contains("tverse-bar") ||
          el.classList.contains("ew-tr-list")
        )) return true;
        el = el.parentNode;
      }
      return false;
    }
    function onDesc(el) {
      return !!(el && (el.id === "tdesc" || (el.closest && el.closest("#tdesc"))));
    }
    function hitAt(x, y) {
      var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      var i, n, el;
      for (i = 0; i < list.length; i++) {
        el = list[i];
        if (!el || onDesc(el)) continue;
        if (overChapter(el)) return { block: true };
        n = el;
        while (n && n !== document.documentElement) {
          if (n.classList && n.classList.contains("tcol")) return { col: n };
          n = n.parentNode;
        }
      }
      return {};
    }
    function rootOffScreen() {
      var col = document.querySelector('.tcol[data-col="t:root"]');
      var view, top, h;
      if (!col) return null;
      view = visH();
      top = col._y || 0;
      h = col._innerH || col.offsetHeight || 0;
      if (top < -8 || top + h > view + 8) return col;
      return null;
    }
    function scrollNative(col, deltaY) {
      var max, next, key;
      if (!col || !col._native) return false;
      max = Math.max(0, col.scrollHeight - col.clientHeight);
      if (max <= 0) return false;
      next = col.scrollTop + deltaY;
      if (next < 0) next = 0;
      if (next > max) next = max;
      next = Math.round(next);
      if (next === col.scrollTop) return false;
      col.scrollTop = next;
      key = col.getAttribute("data-col");
      if (key) colNativeScroll[key] = col.scrollTop;
      return true;
    }
    function shiftCol(col, deltaY) {
      var innerH, box, mid, maxTop, minTop, next, key;
      if (!col) return false;
      innerH = col._innerH || col.offsetHeight;
      box = boxH || 22;
      if (col._parented) {
        next = clampChildTop((col._y || 0) - deltaY, innerH, col._natural != null ? col._natural : (col._y || 0), col._viewH || visH(), col._roomTop != null ? col._roomTop : PAD);
      } else {
        mid = visH() / 2;
        maxTop = mid - box / 2;
        minTop = maxTop - Math.max(0, innerH - box);
        next = (col._y || 0) - deltaY;
        if (next > maxTop) next = maxTop;
        if (next < minTop) next = minTop;
        next = Math.round(next);
      }
      if (next === col._y) return false;
      col._y = next;
      col._top = next;
      col.style.top = next + "px";
      key = col.getAttribute("data-col");
      if (key) {
        colScroll[key] = next;
        if (col._parented) colDelta[key] = next - (col._natural != null ? col._natural : next);
      }
      return true;
    }
    function snWheel(deltaY, x, y) {
      var hit = hitAt(x, y);
      var root;
      if (hit.block) return false;
      if (hit.col) {
        if (hit.col._native) return scrollNative(hit.col, deltaY);
        return false;
      }
      root = document.querySelector('.tcol[data-col="t:root"]');
      if (root && root._native) return scrollNative(root, deltaY);
      return false;
    }
    window.snWheel = snWheel;
    function onWheel(ev) {
      var dy = ev.deltaY || 0;
      if (ev.deltaMode === 1) dy *= 32;
      else if (ev.deltaMode === 2) dy *= (visH() || 400);
      if (snWheel(dy, ev.clientX, ev.clientY)) ev.preventDefault();
    }
    wrap.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
  })();
  document.addEventListener("mousemove", function (ev) {
    var g, t, hit;
    if (topicDrag) {
      if (!topicDrag.moved) {
        if (Math.abs(ev.clientX - topicDrag.sx) + Math.abs(ev.clientY - topicDrag.sy) < 6) return;
        topicDrag.moved = true;
        g = document.createElement("div");
        g.className = "ref-ghost";
        g.textContent = topicDrag.from.title || "";
        document.body.appendChild(g);
        topicDrag.ghost = g;
        document.body.style.cursor = "grabbing";
      }
      if (topicDrag.ghost) {
        topicDrag.ghost.style.left = (ev.clientX + 8) + "px";
        topicDrag.ghost.style.top = (ev.clientY + 8) + "px";
      }
      hit = topicDropAt(ev);
      if (!hit) hideDropLine();
      return;
    }
    if (!drag) return;
    if (!drag.moved) {
      if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) < 6) return;
      drag.moved = true;
      g = document.createElement("div");
      g.className = "ref-ghost";
      g.textContent = drag.label;
      document.body.appendChild(g);
      drag.ghost = g;
      document.body.style.cursor = "grabbing";
    }
    if (drag.ghost) {
      drag.ghost.style.left = (ev.clientX + 8) + "px";
      drag.ghost.style.top = (ev.clientY + 8) + "px";
    }
    t = topicUnderPoint(ev.clientX, ev.clientY);
    var overOtherTopic = !!(t && drag.fromId && sid(t.id) !== sid(drag.fromId));
    var rd = (!overOtherTopic && !onWww() && drag.fromId) ? refDropAt(ev, drag.fromId, drag.label) : null;
    if (rd && typeof showDropLine === "function") {
      showDropLine(rd.lineX, rd.lineY, rd.lineW);
      setRefDropHighlight(null);
    } else {
      if (typeof hideDropLine === "function") hideDropLine();
      setRefDropHighlight(overOtherTopic ? t.id : null);
    }
    if (overOtherTopic && sid(t.id) !== drag.hoverId) {
      drag.hoverId = sid(t.id);
      if (drag.hoverTimer) clearTimeout(drag.hoverTimer);
      drag.hoverTimer = setTimeout(function () { openForDrag(sid(t.id)); }, 280);
    } else if (!t) {
      drag.hoverId = null;
      if (drag.hoverTimer) clearTimeout(drag.hoverTimer);
    }
  });
  document.addEventListener("mouseup", function (ev) {
    if (topicDrag) endTopicDrag(ev);
    if (drag) endRefDrag(ev);
  });
  document.addEventListener("pointerdown", function (ev) {
    var list = document.querySelector(".ew-tr-list");
    var now = document.querySelector(".tverse-bar .ew-tr-now");
    var menu = document.getElementById("sn-ref-menu");
    var inTr = ev.target.closest && (ev.target.closest(".tverse-bar") || ev.target.closest(".ew-tr-list"));
    var onTopic = ev.target && ev.target.closest && ev.target.closest(".tbox");
    if (list && !inTr) {
      list.hidden = true;
      list.style.position = "";
      list.style.zIndex = "";
      list.style.left = "";
      list.style.top = "";
      list.style.right = "";
      list.style.maxHeight = "";
      list.style.overflowY = "";
      if (list.parentNode === document.body) {
        var back = document.querySelector(".ew-tr-pick");
        if (back) back.appendChild(list);
      }
    }
    if (now && !inTr) now.setAttribute("aria-expanded", "false");
    if (Date.now() < rhmLock) return;
    if (menu && !menu.hidden && !(ev.target && ev.target.closest && ev.target.closest("#sn-ref-menu"))) hideRefMenu();
    if (notesOpen && Date.now() >= notesLock && !(ev.target && ev.target.closest && (ev.target.closest("#tnotes") || ev.target.closest("#sn-ref-menu")))) hideNotes();
  });
  (function () {
    function bindRefMenuClose(doc) {
      if (!doc) return;
      if (doc.__snRefMenuClose) {
        doc.removeEventListener("pointerdown", doc.__snRefMenuClose, true);
        doc.removeEventListener("mousedown", doc.__snRefMenuClose, true);
      }
      if (doc.__snRefMenuKey) doc.removeEventListener("keydown", doc.__snRefMenuKey, true);
      function onDown(ev) {
        if (ev.button === 2) return;
        var t = ev.target;
        var m = document.getElementById("sn-ref-menu");
        if (m && !m.hidden && Date.now() >= rhmLock && !(t && t.closest && t.closest("#sn-ref-menu"))) {
          hideRefMenu();
        }
        if (notesOpen && Date.now() >= notesLock && !(t && t.closest && (t.closest("#tnotes") || t.closest("#sn-ref-menu")))) {
          hideNotes();
        }
        try {
          var l1 = window.parent && window.parent.document && window.parent.document.getElementById("sn-l1-menu");
          if (l1 && !l1.hidden && !(t && t.closest && t.closest("#sn-l1-menu"))) l1.hidden = true;
        } catch (eL1) {}
      }
      function onKey(ev) {
        if (ev.key !== "Escape") return;
        var m = document.getElementById("sn-ref-menu");
        if (m && !m.hidden) hideRefMenu();
        if (notesOpen) hideNotes();
      }
      doc.__snRefMenuClose = onDown;
      doc.__snRefMenuKey = onKey;
      doc.addEventListener("pointerdown", onDown, true);
      doc.addEventListener("mousedown", onDown, true);
      doc.addEventListener("keydown", onKey, true);
    }
    bindRefMenuClose(document);
    try { if (window.parent && window.parent !== window && window.parent.document) bindRefMenuClose(window.parent.document); } catch (e) {}
    try { if (window.top && window.top !== window && window.top.document) bindRefMenuClose(window.top.document); } catch (e) {}
  })();
  (function () {
    var menu = document.getElementById("sn-ref-menu");
    if (!menu) return;
    menu.addEventListener("click", function (ev) {
      var btn = ev.target.closest && ev.target.closest("button");
      var acts = pendingActs || {};
      ev.preventDefault();
      ev.stopPropagation();
      hideRefMenu();
      if (!btn) return;
      if (btn.getAttribute("data-edit") === "1" && acts.edit) acts.edit();
      if (btn.getAttribute("data-add") === "1" && acts.add) acts.add();
      if (btn.getAttribute("data-add-ref") === "1" && acts.addRef) acts.addRef();
      if (btn.getAttribute("data-add-notes") === "1" && acts.addNotes) acts.addNotes();
      if (btn.getAttribute("data-add-sub") === "1" && acts.addSub) acts.addSub();
      if (btn.getAttribute("data-out") === "1" && acts.out) acts.out();
      if (btn.getAttribute("data-in") === "1" && acts.inn) acts.inn();
      if (btn.getAttribute("data-add-same") === "1" && acts.addSame) acts.addSame();
      if (btn.getAttribute("data-add-below") === "1" && acts.addBelow) acts.addBelow();
      if (btn.getAttribute("data-delete") === "1" && acts.del) acts.del();
      if (btn.getAttribute("data-move") === "1" && acts.move) acts.move();
      if (btn.getAttribute("data-move-to") === "1" && acts.moveTo) acts.moveTo();
      if (btn.getAttribute("data-move-refs") === "1" && acts.moveRefs) acts.moveRefs();
      if (btn.getAttribute("data-yes") === "1" && acts.yes) acts.yes();
      if (btn.getAttribute("data-no") === "1" && acts.no) acts.no();
    });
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
  loadTopics(function () {
    openFirstTopic();
    paint();
  });
  if (window.ewBindLongPress) {
    window.ewBindLongPress(document, { enabled: function () { return !onWww(); } });
  }
})();
