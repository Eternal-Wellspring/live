(function () {
  window.createTopicsCommon = function (view) {
    const { descText, paint, parseRefParts, scripturesTopic, sortRefLabs } = view;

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

    function bySeq() {
      return view.topics.slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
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

    function descBlank(t) {
      var s = String(descText(t) || "");
      s = s.replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/gi, " ").replace(/\u00a0/g, " ");
      return !s.trim();
    }

    function descMarked(text) {
      return /<\/?(b|i|u|strong|em|br|p|div)\b/i.test(String(text || ""));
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

    var CANON = "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev 1Es Tob Jdt Wis Sir Lje Bar 1Ma 2Ma Man 2Es Sus Bel Aza Jub 1En".split(" ");

    var CANON_N = 66;

    function refSortKey(lab) {
      var m = String(lab || "").trim().match(/^(\S+)\s+(\d+)\s*:\s*(\d+)/);
      if (!m) return [1000, 0, 0, String(lab || "")];
      var i = CANON.indexOf(m[1]);
      if (i < 0) i = 900;
      return [i, Number(m[2]), Number(m[3]), lab];
    }

    function refsFor(t) {
      var out = [], seen = {}, i, r, lab, ids = {}, br;
      if (!t) return out;
      br = branchOf(t);
      for (i = 0; i < br.length; i++) ids[sid(br[i].id)] = 1;
      for (i = 0; i < view.topicRefs.length; i++) {
        r = view.topicRefs[i];
        if (!ids[sid(r.topic_id)]) continue;
        lab = String(r.ref || "").trim();
        if (!lab || seen[lab]) continue;
        seen[lab] = 1;
        out.push(lab);
      }
      return sortRefLabs(out);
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

    function glossMark(desc) {
      var m = String(desc || "").match(/<!--ewg:([\s\S]*?)-->/);
      return m ? m[1] : "";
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
      owner = view.lastRefTopic || view.sel || "";
      for (i = 0; i < view.topicRefs.length; i++) {
        r = view.topicRefs[i];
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
      if (s.indexOf("[") !== -1) {
        s = s.replace(/(<[^>]*>)|(\[[^\[\]]+\])/g, function (m, tag, br) {
          if (tag) return tag;
          return '<span class="ew-note">' + br + "</span>";
        });
      }
      return s;
    }

    function bookNum(abbr) {
      var i = CANON.indexOf(abbr);
      if (i < 0) return 0;
      if (i < 66) return i + 1;
      var extra = { "1Es": 67, "Tob": 68, "Jdt": 69, "Wis": 70, "Sir": 71, "Lje": 72, "Bar": 73, "1Ma": 74, "2Ma": 75, "Man": 76, "2Es": 77, "Sus": 78, "Bel": 79, "Aza": 88, "Jub": 90, "1En": 91 };
      return extra[abbr] || 0;
    }

    function trSlug(id) {
      var i;
      for (i = 0; i < TRANSLATIONS.length; i++) {
        if (TRANSLATIONS[i].id === id) return TRANSLATIONS[i].slug || id;
      }
      return id;
    }

    function chCount(num) {
      if (num <= 66) return CHAPS[num] || 1;
      return EXTRA_CH[num] || 1;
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

    function applyEwFont(z) {
      var cur;
      z = parseFloat(z);
      if (!(z > 0)) return;
      cur = document.documentElement.style.getPropertyValue("--ew-font");
      if (cur && Math.abs(parseFloat(cur) - z) < 0.001) return;
      document.documentElement.style.setProperty("--ew-font", String(z));
      if (view.topics && view.topics.length && document.getElementById("board")) paint();
    }

    function clearEditedRows() {
      localEditedTopic = "";
      localEditedRows = null;
    }

    return {
      TRANSLATIONS, CANON, CANON_N, rootId, sid, siteFolder, bySeq, visible,
      branchOf, kids, find, descBlank, descMarked, descKeys, refLabelW, textSize,
      refSortKey, refsFor, isLeaf, sameRef, glossMark, yahwehText, refCite, glossesForVerse,
      glossVerse, verseHtml, bookNum, trSlug, chCount, normRef, refSpanOf, loadEditedRows,
      storedToLines, applyLocalFormat, rowsOf, fetchEnoch, faceFor, parentTopic, hideCountBtns, paintTopicPop,
      topicBoxEl, applyEwFont, clearEditedRows,
    };
};
})();
