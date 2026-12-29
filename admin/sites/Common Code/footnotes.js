(function (global) {
  var api = global.ewFootnotes || {};
  api.titlePainter = api.titlePainter || null;

  function bumpHost(el) {
    var host = el && el.closest && el.closest("[contenteditable='true']");
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function ensureFnStyle() {
    if (document.getElementById("ew-fn-style")) return;
    var s = document.createElement("style");
    s.id = "ew-fn-style";
    s.textContent =
      "a.ref,.col a.ref,.col-text a.ref,.para a.ref{color:var(--title,#005eb8)!important;font-family:inherit!important;font-size:inherit!important;font-weight:inherit!important;font-style:inherit!important;text-decoration:underline;text-underline-offset:0.15em;cursor:pointer;white-space:normal;overflow-wrap:anywhere}" +
      ".fn-keep{white-space:nowrap}" +
      ".col-footnotes .fn.fn-off{display:none!important}" +
      ".fn-keep.fn-join::before{content:'\\2060'}" +
      ".col-footnotes .fn-keep{display:block;white-space:nowrap}" +
      ".col-footnotes .bit .fn-keep+.fn-keep{margin-top:var(--para-gap,0px)}" +
      ".fn{font-size:1em;font-weight:700;line-height:inherit;vertical-align:baseline;cursor:pointer;color:var(--title,#005eb8);text-decoration:none!important;display:inline-block;position:relative;padding:0;white-space:pre}" +
      ".fn-mark{font-size:.7em;font-weight:700;line-height:1;vertical-align:super}" +
      ".fn-tip{display:none;position:absolute;left:0;bottom:calc(100% + .28rem);z-index:80;padding:.15rem .45rem;border:1px solid var(--line,#c5d0d4);background:#fff;color:var(--title,#005eb8);font:400 .85em Arial,Helvetica,sans-serif;white-space:nowrap;pointer-events:none}" +
      ".fn:hover .fn-tip,.fn:focus .fn-tip{display:block}" +
      "a.ref .fn,.col-footnotes .fn{text-decoration:none!important;display:inline-block;position:relative;white-space:pre}" +
      ".col.col-footnotes{flex:0 0 auto!important;width:max-content!important;max-width:none!important;min-width:0!important;box-sizing:border-box;padding:.15rem .4rem!important;text-align:left!important;white-space:normal!important}" +
      ".col.col-footnotes .col-text,.col.col-footnotes .bit{white-space:normal!important}" +
      ".col.col-footnotes a.ref{white-space:nowrap}" +
      ".col.col-footnotes .bit>a.ref:not(.fn+a.ref),.col.col-footnotes .col-text>a.ref:not(.fn+a.ref){display:block;width:max-content}";
    document.head.appendChild(s);
  }

  function isFootnotesFormat(name) {
    var n = String(name || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    return n === "footnotes" || n.indexOf("bibleref") === 0;
  }

  function footnoteNumsFromText(html) {
    var n = (String(html || "").match(/<a\b[^>]*\bref\b/gi) || []).length;
    var out = {};
    for (var i = 1; i <= n; i++) out[i] = true;
    return out;
  }

  function liftTypedFnsInPlain(text, allowed) {
    // Never inside a footnote marker (25 Nov 2026): a marker's own number, padded with no-break spaces on
    // screen, was wrapped again and saved as a marker inside a marker.
    var spans = [];
    return String(text || "")
      .split(/(<[^>]+>)/)
      .map(function (part) {
        if (!part) return part;
        if (part.charAt(0) === "<") {
          if (/^<span\b/i.test(part)) spans.push(/\bclass\s*=\s*["'](?:[^"']*\s)?fn(?:\s[^"']*)?["']/i.test(part));
          else if (/^<\/span\b/i.test(part)) spans.pop();
          return part;
        }
        if (spans.indexOf(true) >= 0) return part;
        return part.replace(/(^|[\s.,;:!?])(\d{1,2})(?=\s)/g, function (m, pre, num) {
          var n = parseInt(num, 10);
          if (!allowed[n]) return m;
          return pre + '<span class="fn">' + num + "</span>";
        });
      })
      .join("");
  }

  function spaceAfterEachRef(html) {
    return String(html || "").replace(/(<a\b[^>]*\bref\b[^>]*>[\s\S]*?<\/a>)(?!\s)/gi, "$1 ");
  }

  function formatNotesCol(html) {
    var s = String(html || "");
    if (!s) return s;
    s = s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    s = spaceAfterEachRef(s);
    s = s.replace(/(<\/a>)(?:\s|<br\s*\/?>)+/gi, "$1 ");
    s = s.replace(/[ \t]*\n+[ \t]*/g, " ");
    s = s.replace(/ {2,}/g, " ");
    return s.replace(/^\s+|\s+$/g, "");
  }

  function cleanRefLabel(raw) {
    var s = String(raw || "");
    if (/<|&lt;/i.test(s)) {
      var hits = s.match(/\d?[A-Za-z]{2,5}\s+\d+\s*:\s*\d+(?:\s*[-–]\s*\d+)?/g) || [];
      if (hits.length) s = hits[hits.length - 1];
      else s = s.replace(/<[^>]+>/g, " ");
    }
    return s.replace(/\s+/g, " ").replace(/\s*:\s*/, ":").replace(/\s*[-–]\s*/, "-").trim();
  }

  function looksMangledRefs(html) {
    var s = String(html || "");
    return (
      /data-ref\s*=\s*["'][^"']*</i.test(s) ||
      /data-ref\s*=\s*["']\s*</i.test(s) ||
      /<\/a>\s*-\s*\d/.test(s) ||
      /-\d+">[A-Za-z]/.test(s)
    );
  }

  function hasCoveringDataRef(html, vis) {
    var want = String(vis || "").toLowerCase();
    if (!want) return false;
    var re = /data-ref\s*=\s*["']([^"']+)["']/gi;
    var m;
    var src = String(html || "");
    while ((m = re.exec(src))) {
      var got = String(m[1] || "").toLowerCase();
      if (got === want || got.indexOf(want) === 0) return true;
    }
    return false;
  }

  function wrapBareRefText(html, vis, anchor) {
    var re = new RegExp(vis.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    var longer = new RegExp(vis.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-–]\\s*\\d+", "i");
    var parts = String(html || "").split(/(<[^>]+>)/);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i] || parts[i].charAt(0) === "<") continue;
      if (longer.test(parts[i])) continue;
      if (re.test(parts[i])) {
        parts[i] = parts[i].replace(re, anchor);
        break;
      }
    }
    return parts.join("");
  }

  function sanitizeRefHtml(html) {
    var s = String(html || "").replace(/<span\b[^>]*\bfn\b[^>]*>\s*<\/span>/gi, "");
    if (!looksMangledRefs(s)) return s;
    var labels = [];
    var text = s.replace(/">/g, " ").replace(/<[^>]+>/g, " ");
    var hits = text.match(/\d?[A-Za-z]{2,5}\s+\d+\s*:\s*\d+(?:\s*[-–]\s*\d+)?/g) || [];
    hits.forEach(function (h) {
      var lab = h.replace(/\s+/g, " ").replace(/\s*:\s*/, ":").replace(/\s*[-–]\s*/, "-");
      var k = lab.toLowerCase();
      var shorter = labels.findIndex(function (x) {
        return k.indexOf(x.toLowerCase()) === 0 && k.length > x.length;
      });
      if (shorter >= 0) labels[shorter] = lab;
      else if (
        !labels.some(function (x) {
          return x.toLowerCase() === k || x.toLowerCase().indexOf(k) === 0;
        })
      )
        labels.push(lab);
    });
    var nums = (s.match(/<span\b[^>]*\bfn\b[^>]*>\s*\d+\s*<\/span>/gi) || [])
      .map(function (t) {
        return (t.match(/\d+/) || [""])[0];
      })
      .filter(Boolean);
    var bits = labels.map(function (lab, i) {
      var n = nums[i] || String(i + 1);
      return '<span class="fn">' + n + '</span> <a class="ref" href="#ref" data-ref="' + lab + '">' + lab + "</a>";
    });
    return bits.join("\n\n");
  }

  function keepPopupRefs(next, prev) {
    if (!/<a\b[^>]*\bref\b/i.test(prev)) return next;
    var out = sanitizeRefHtml(next);
    var re = /<a\b[^>]*\bref\b[^>]*>[\s\S]*?<\/a>/gi;
    var m;
    var src = String(prev || "");
    var visList = [];
    while ((m = re.exec(src))) {
      var vis = cleanRefLabel(m[0]);
      if (!vis || vis.indexOf("<") >= 0) continue;
      visList.push(vis);
    }
    visList.sort(function (a, b) {
      return b.length - a.length;
    });
    visList.forEach(function (vis) {
      if (hasCoveringDataRef(out, vis)) return;
      var anchor = '<a class="ref" href="#ref" data-ref="' + vis.replace(/"/g, "") + '">' + vis + "</a>";
      out = wrapBareRefText(out, vis, anchor);
    });
    return out;
  }

  function inFootnotesCol(el) {
    var col = el && el.closest && el.closest(".col");
    return !!(col && col.classList.contains("col-footnotes"));
  }

  function selectedText() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || sel.isCollapsed) return "";
    return String(sel.toString() || "").replace(/\s+/g, " ").trim();
  }

  function selectedNumber() {
    var s = selectedText();
    return /^\d{1,4}$/.test(s) ? s : "";
  }

  function footnotePage(el) {
    return (el && el.closest && (el.closest(".page-frame") || el.closest("main"))) || document;
  }

  function footnoteRow(el) {
    return (el && el.closest && el.closest(".para")) || footnotePage(el);
  }

  var renumbering = false;

  function fnValue(el) {
    var mark = el && el.querySelector && el.querySelector(".fn-mark");
    var raw = String(((mark || el) && (mark || el).textContent) || "").trim();
    return /^\d+$/.test(raw) ? parseInt(raw, 10) : 0;
  }

  function fnLabel(n) {
    return String(n || "").replace(/\s+/g, "");
  }

  function fnDigits(fn) {
    if (!fn) return "";
    var mark = fn.querySelector && fn.querySelector(".fn-mark");
    var raw = mark ? mark.textContent : fn.textContent;
    var n = String(raw || "").replace(/\D/g, "");
    return /^\d+$/.test(n) ? n : "";
  }

  function nextUsefulNode(n) {
    while (n && n.nodeType === 3) {
      var nx = n.nextSibling;
      if (!String(n.nodeValue || "").trim()) {
        if (n.parentNode) n.parentNode.removeChild(n);
      }
      n = nx;
    }
    return n;
  }

  function glueNoteRef(fn) {
    if (!fn || !fn.parentNode) return;
    if (!(fn.closest && fn.closest(".col-footnotes"))) return;
    var keep = fn.parentNode.classList && fn.parentNode.classList.contains("fn-keep") ? fn.parentNode : null;
    if (keep && keep.querySelector(".fn") !== fn) {
      var own = document.createElement("span");
      own.className = "fn-keep";
      keep.parentNode.insertBefore(own, keep.nextSibling);
      while (fn.nextSibling) own.appendChild(fn.nextSibling);
      own.insertBefore(fn, own.firstChild);
      keep = own;
    }
    if (!keep) {
      keep = document.createElement("span");
      keep.className = "fn-keep";
      fn.parentNode.insertBefore(keep, fn);
      keep.appendChild(fn);
    }
    var n = nextUsefulNode(fn.nextSibling);
    if (n && n.nodeType === 1 && n.classList && n.classList.contains("ref")) {
      if (n.parentNode !== keep) keep.appendChild(n);
      return;
    }
    n = nextUsefulNode(keep.nextSibling);
    if (n && n.nodeType === 1 && n.classList && n.classList.contains("ref")) keep.appendChild(n);
  }

  function hasWordChar(s) {
    return /[0-9A-Za-z]/.test(String(s || ""));
  }

  function keepHoldsWord(keep, fn) {
    if (!keep) return false;
    var t = "";
    var n = keep.firstChild;
    while (n) {
      if (fn && (n === fn || (n.nodeType === 1 && n.contains && n.contains(fn)))) {
        n = n.nextSibling;
        continue;
      }
      if (n.nodeType === 1 && n.classList && (n.classList.contains("fn") || n.classList.contains("fn-tip"))) {
        n = n.nextSibling;
        continue;
      }
      t += n.textContent || "";
      n = n.nextSibling;
    }
    return hasWordChar(t);
  }

  function isInlineGlueParent(el) {
    if (!el || el.nodeType !== 1) return false;
    if (!/^(SPAN|B|I|EM|STRONG|U|FONT|SMALL|SUB|SUP)$/.test(el.tagName)) return false;
    if (el.classList && (el.classList.contains("fn") || el.classList.contains("fn-keep") || el.classList.contains("fn-tip") || el.classList.contains("bit") || el.classList.contains("col-text") || el.classList.contains("ref"))) return false;
    // A Text Popup link is one link: keep-together never splits it (25 Nov 2026).
    if (el.classList && el.classList.contains("ew-term")) return false;
    return true;
  }

  function isHardStop(el) {
    if (!el || el.nodeType !== 1) return true;
    if (/^(DIV|P|BR|IMG|TABLE|TD|TH|LI|UL|OL|SECTION|ARTICLE|MAIN|BODY|HTML)$/.test(el.tagName)) return true;
    if (el.classList && (el.classList.contains("bit") || el.classList.contains("col") || el.classList.contains("col-text") || el.classList.contains("para") || el.classList.contains("subsec") || el.classList.contains("subsec-frame") || el.classList.contains("row-block") || el.classList.contains("tab-panel"))) return true;
    return false;
  }

  function peelWordFromTextNode(textNode) {
    var t = String(textNode.nodeValue || "").replace(/\s+$/, "");
    var m = t.match(/^([\s\S]*?)(\S+)$/);
    if (!m || !m[2]) {
      if (!String(textNode.nodeValue || "").replace(/\s+/g, "") && textNode.parentNode) textNode.parentNode.removeChild(textNode);
      return null;
    }
    textNode.nodeValue = m[1];
    if (!textNode.nodeValue && textNode.parentNode) textNode.parentNode.removeChild(textNode);
    return { text: m[2], hasWord: hasWordChar(m[2]) };
  }

  function lastTextNode(el, skipFn) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var last = null;
    var n;
    while ((n = walker.nextNode())) {
      if (skipFn && skipFn.contains && skipFn.contains(n)) continue;
      if (n.parentElement && n.parentElement.closest && n.parentElement.closest(".fn, .fn-tip")) continue;
      if (String(n.nodeValue || "").replace(/\s/g, "").length) last = n;
    }
    return last;
  }

  function peelLastWordFromElement(el, fn) {
    var tn = lastTextNode(el, fn);
    if (!tn) return null;
    var term = tn.parentNode && tn.parentNode.closest ? tn.parentNode.closest(".ew-term") : null;
    if (term && (term === el || el.contains(term))) return null;
    var peeled = peelWordFromTextNode(tn);
    if (!peeled) return null;
    var clone = el.cloneNode(false);
    clone.appendChild(document.createTextNode(peeled.text));
    if (!String(el.textContent || "").replace(/\s/g, "").length && !(el.querySelector && el.querySelector("img, br, .fn, .fn-keep"))) {
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    return { node: clone, hasWord: peeled.hasWord };
  }

  function splitContentAfterKeep(keep) {
    var p = keep.parentNode;
    if (!p) return;
    var after = keep.nextSibling;
    var meaningful = false;
    var n = after;
    while (n) {
      if (n.nodeType === 1 || (n.nodeType === 3 && String(n.nodeValue || "").replace(/\s/g, "").length)) {
        meaningful = true;
        break;
      }
      n = n.nextSibling;
    }
    if (!meaningful) return;
    var tail = p.cloneNode(false);
    while (keep.nextSibling) tail.appendChild(keep.nextSibling);
    if (p.parentNode) p.parentNode.insertBefore(tail, p.nextSibling);
  }

  function wrapKeepContentsInStyleClone(keep, styleEl) {
    if (!keep || !styleEl || !isInlineGlueParent(styleEl)) return;
    var clone = styleEl.cloneNode(false);
    while (keep.firstChild) clone.appendChild(keep.firstChild);
    keep.appendChild(clone);
  }

  function liftKeepToPeelSource(keep, sourceNode) {
    var p = keep.parentNode;
    if (!p || !sourceNode) return;
    if (p.contains(sourceNode)) return;
    if (!isInlineGlueParent(p)) return;
    splitContentAfterKeep(keep);
    wrapKeepContentsInStyleClone(keep, p);
    var host = p.parentNode;
    if (!host) return;
    host.insertBefore(keep, p.nextSibling);
    if (!p.hasChildNodes() || (!String(p.textContent || "").replace(/\s/g, "").length && !(p.querySelector && p.querySelector("img, br, .fn, .fn-keep")))) {
      host.removeChild(p);
    }
  }

  // Keep the marker on the line of the word before it, even when a font-size
  // (or other inline) span sits between them, and even when only punctuation
  // is in the same span as the marker (24 Nov, job 81).
  function glueFnToPrevWord(fn) {
    if (!fn || !fn.parentNode) return;
    if (fn.closest && fn.closest(".col-footnotes")) return;
    if (!fnDigits(fn)) return;

    var keep = fn.parentNode.classList && fn.parentNode.classList.contains("fn-keep") ? fn.parentNode : null;
    if (keep && keepHoldsWord(keep, fn)) return;

    var lead = fn.previousSibling;
    if (!keep && lead && lead.nodeType === 1 && lead.classList && lead.classList.contains("fn-keep")) {
      lead.appendChild(fn);
      return;
    }

    if (!keep) {
      keep = document.createElement("span");
      keep.className = "fn-keep";
      fn.parentNode.insertBefore(keep, fn);
      keep.appendChild(fn);
    }

    var steps = 0;
    var from = keep;
    while (steps++ < 16) {
      var prev = from.previousSibling;
      while (prev && prev.nodeType === 3 && !String(prev.nodeValue || "").replace(/\s+/g, "").length) {
        var blank = prev;
        prev = prev.previousSibling;
        if (blank.parentNode) blank.parentNode.removeChild(blank);
      }
      if (!prev) {
        if (from.parentNode && isInlineGlueParent(from.parentNode) && !isHardStop(from.parentNode)) {
          from = from.parentNode;
          continue;
        }
        break;
      }
      if (prev.nodeType === 3) {
        var host = prev.parentNode;
        var peeled = peelWordFromTextNode(prev);
        if (!peeled) break;
        liftKeepToPeelSource(keep, host);
        keep.insertBefore(document.createTextNode(peeled.text), keep.firstChild);
        if (peeled.hasWord) return;
        from = keep;
        continue;
      }
      if (prev.nodeType === 1 && prev.classList && prev.classList.contains("ew-term") && !fnGlueWhole(prev)) {
        // A Text Popup link of several words is never split; a word joiner keeps the marker with it.
        if (fnEndsInWord(prev)) keep.classList.add("fn-join");
        break;
      }
      if (prev.nodeType === 1 && fnGlueWhole(prev)) {
        var wholeWord = hasWordChar(prev.textContent || "");
        liftKeepToPeelSource(keep, prev);
        keep.insertBefore(prev, keep.firstChild);
        if (wholeWord) return;
        from = keep;
        continue;
      }
      if (prev.nodeType === 1 && isInlineGlueParent(prev)) {
        var part = peelLastWordFromElement(prev, fn);
        if (!part) {
          if (fnEndsInWord(prev)) keep.classList.add("fn-join");
          break;
        }
        liftKeepToPeelSource(keep, prev);
        keep.insertBefore(part.node, keep.firstChild);
        if (part.hasWord) return;
        from = keep;
        continue;
      }
      if (prev.nodeType === 1 && fnEndsInWord(prev)) keep.classList.add("fn-join");
      break;
    }
  }

  function fnGlueWhole(el) {
    if (!/^(SPAN|B|I|EM|STRONG|U|FONT|SMALL|SUB|SUP)$/.test(el.tagName)) return false;
    if (el.classList && (el.classList.contains("fn") || el.classList.contains("fn-keep") || el.classList.contains("fn-tip"))) return false;
    if (el.querySelector && el.querySelector(".fn, .fn-keep, a, br, img")) return false;
    var t = String(el.textContent || "");
    return !!t && !/\s/.test(t);
  }
  function fnEndsInWord(el) {
    if (/^(BR|IMG|DIV|P)$/.test(el.tagName)) return false;
    if (el.classList && (el.classList.contains("fn") || el.classList.contains("fn-keep"))) return false;
    return /\S$/.test(String(el.textContent || ""));
  }

  function textAfterFnSkipRef(fn) {
    var n = fn && fn.nextSibling;
    var text = "";
    while (n) {
      if (n.nodeType === 3) text += n.nodeValue || "";
      else if (n.nodeType === 1) {
        if (n.classList && (n.classList.contains("ref") || n.classList.contains("fn"))) {
          n = n.nextSibling;
          continue;
        }
        text += n.textContent || "";
      }
      if (String(text).replace(/\s+/g, "").length) break;
      n = n.nextSibling;
    }
    return String(text || "").replace(/^\s+/, "");
  }

  function startsNewSentenceAfter(fn) {
    return /^["'“‘]?[A-Z]/.test(textAfterFnSkipRef(fn));
  }

  function paintFnHit(fn) {
    if (!fn) return;
    var n = fnDigits(fn);
    if (!n) return;
    if (!fn.parentNode) {
      fn.textContent = n;
      return;
    }
    var inNotes = !!(fn.closest && fn.closest(".col-footnotes"));
    var extra = !inNotes && startsNewSentenceAfter(fn);
    var prev = fn.previousSibling;
    if (prev && prev.nodeType === 3) {
      var pv = String(prev.nodeValue || "").replace(/\s+$/, "");
      if (pv !== prev.nodeValue) prev.nodeValue = pv;
      if (!prev.nodeValue) prev.parentNode.removeChild(prev);
    }
    // Job 718 (Sir, 17 Dec 2026): the space typed after a marker (e.g. after a Bible ref link) is the writer's own text and
    // stays outside the marker, so it still shows when the marker is hidden and it is never lost when the text is saved.
    var next = fn.nextSibling, keepAfter = !!(next && next.nodeType === 3 && /^\s/.test(String(next.nodeValue || "")));
    var sp = "\u00a0";
    var before = inNotes ? "" : sp;
    var after = keepAfter ? (extra ? sp : "") : (extra ? sp + sp : sp);
    if (!inNotes && document.getElementById("ew-bible-refs")) after = sp;  // GEN-035
    var paint = before + '<span class="fn-mark">' + n + "</span>" + after;
    var tipEl = fn.querySelector && fn.querySelector(".fn-tip");
    var bare = fn.innerHTML.replace(tipEl ? tipEl.outerHTML : "\u0000", "");
    var probe = document.createElement("span");
    probe.innerHTML = paint;
    if (bare !== probe.innerHTML) fn.innerHTML = paint;
    if (inNotes) glueNoteRef(fn);
    else glueFnToPrevWord(fn);
  }

  function spaceAfterFn(fn) {
    paintFnHit(fn);
    if (typeof api.titlePainter === "function") api.titlePainter(fn);
  }

  function fnNodeForRef(a) {
    if (!a) return null;
    var inner = a.querySelector && a.querySelector(".fn");
    if (inner) return inner;
    var prev = a.previousElementSibling;
    if (prev && prev.classList && prev.classList.contains("fn")) return prev;
    if (prev && prev.classList && prev.classList.contains("fn-keep")) {
      inner = prev.querySelector && prev.querySelector(".fn");
      if (inner) return inner;
    }
    return null;
  }

  function liftFnOutOfRef(a) {
    if (!a || !a.parentNode) return null;
    var inner = a.querySelector && a.querySelector(".fn");
    if (!inner) return fnNodeForRef(a);
    a.parentNode.insertBefore(inner, a);
    spaceAfterFn(inner);
    return inner;
  }

  function nextFootnoteNumber(scope) {
    var max = 0;
    var root = scope || document;
    var list = root.querySelectorAll(".fn, sup");
    for (var i = 0; i < list.length; i++) {
      var n = fnValue(list[i]);
      if (!n) continue;
      if (n > max) max = n;
    }
    return max + 1;
  }

  function wrapSelectionInSup() {
    var sel = global.getSelection && global.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    var range = sel.getRangeAt(0);
    var sup = document.createElement("span");
    sup.className = "fn";
    try {
      range.surroundContents(sup);
    } catch (e) {
      sup.appendChild(range.extractContents());
      range.insertNode(sup);
    }
    bumpHost(sup);
    spaceAfterFn(sup);
    return sup;
  }

  function prependFootnote(a, num) {
    if (!a) return;
    var n = String(num || nextFootnoteNumber(footnoteRow(a)));
    var existing = liftFnOutOfRef(a) || fnNodeForRef(a);
    if (existing) {
      existing.className = "fn";
      existing.textContent = fnLabel(n);
      if (existing.parentNode === a && a.parentNode) a.parentNode.insertBefore(existing, a);
      spaceAfterFn(existing);
      bumpHost(a);
      return;
    }
    var sup = document.createElement("span");
    sup.className = "fn";
    sup.textContent = fnLabel(n);
    if (a.parentNode) a.parentNode.insertBefore(sup, a);
    else a.insertBefore(sup, a.firstChild);
    spaceAfterFn(sup);
    bumpHost(a);
  }

  function applyFootnote(hit) {
    var num = selectedNumber();
    if (num) {
      wrapSelectionInSup();
      return;
    }
    if (hit && hit.a && inFootnotesCol(hit.a)) prependFootnote(hit.a);
  }

  function caretTextAt(host, node, offset) {
    var r = document.createRange();
    r.selectNodeContents(host);
    try {
      r.setEnd(node, offset);
    } catch (e) {
      return -1;
    }
    var box = document.createElement("div");
    box.appendChild(r.cloneContents());
    box.querySelectorAll(".fn").forEach(function (f) {
      f.parentNode.removeChild(f);
    });
    return box.textContent.length;
  }

  function saveCaret(row) {
    var sel = global.getSelection && global.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
    var r = sel.getRangeAt(0);
    var start = r.startContainer;
    if (!row.contains(start)) return null;
    var el = start.nodeType === 1 ? start : start.parentNode;
    var host = (el.closest && el.closest(".col-text")) || row;
    return { host: host, node: start, offset: r.startOffset, at: caretTextAt(host, start, r.startOffset) };
  }

  function restoreCaret(c) {
    if (!c || c.at < 0) return;
    var sel = global.getSelection();
    if (sel.rangeCount) {
      var r = sel.getRangeAt(0);
      if (r.startContainer === c.node && r.startOffset === c.offset && c.host.contains(c.node)) return;
    }
    if (c.host.contains(c.node) && caretTextAt(c.host, c.node, c.offset) === c.at && !(c.node.parentNode && c.node.parentNode.closest && c.node.parentNode.closest(".fn"))) {
      place(c.node, c.offset);
      return;
    }
    var walk = document.createTreeWalker(c.host, NodeFilter.SHOW_TEXT);
    var count = 0;
    var t;
    var last = null;
    while ((t = walk.nextNode())) {
      if (t.parentNode.closest && t.parentNode.closest(".fn")) continue;
      var len = t.nodeValue.length;
      if (c.at === 0 || count + len >= c.at) {
        place(t, c.at - count);
        return;
      }
      count += len;
      last = t;
    }
    if (last) place(last, last.nodeValue.length);
    function place(node, offset) {
      var nr = document.createRange();
      nr.setStart(node, Math.max(0, Math.min(offset, node.nodeType === 3 ? node.nodeValue.length : node.childNodes.length)));
      nr.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nr);
    }
  }

  // The footnote numbers used in the row's text: its markers, and a number typed by hand as a marker
  // (a whole number standing on its own, e.g. a coloured "1" after a sentence), which keeps its footnote numbered.
  function storyNumbers(row, fnCol) {
    var seen = {};
    var cols = row.querySelectorAll(".col");
    for (var c = 0; c < cols.length; c++) {
      if (cols[c] === fnCol) continue;
      var list = cols[c].querySelectorAll(".fn");
      for (var j = 0; j < list.length; j++) {
        var n = fnValue(list[j]);
        if (n) seen[n] = true;
      }
      var walk = document.createTreeWalker(cols[c], NodeFilter.SHOW_TEXT, null);
      var t;
      var text = "";
      while ((t = walk.nextNode())) {
        if (t.parentNode && t.parentNode.closest && t.parentNode.closest(".fn, .fn-tip")) {
          text += " ";
          continue;
        }
        text += t.nodeValue || "";
      }
      var re = /(^|[\s\u00a0])(\d{1,2})(?=[\s\u00a0]|$)/g;
      var m;
      while ((m = re.exec(text))) seen[parseInt(m[2], 10)] = true;
    }
    return seen;
  }

  // Sir, 25 Nov 2026 (t288u): a footnote whose number has no marker in the row's text is shown without a
  // number, in its place in the list. Only hides the number on screen; the text is not changed.
  function hideUnmatchedNotes(row) {
    var fnCol = row && row.querySelector && row.querySelector(".col-footnotes");
    if (!fnCol) return;
    var inStory = storyNumbers(row, fnCol);
    var notes = fnCol.querySelectorAll(".fn");
    for (var k = 0; k < notes.length; k++) {
      var f = notes[k];
      if (f.parentElement && f.parentElement.closest && f.parentElement.closest(".fn")) continue;
      var v = fnValue(f);
      f.classList.toggle("fn-off", !(v && inStory[v]));
    }
  }

  // The numbering used before 28 Nov 2026 (pairs by number, counts in the footnotes column's order). Kept for an
  // old row that uses a number typed by hand in the text as a footnote's marker.
  function renumberRowByNumber(row, full) {
    if (!row || renumbering) return;
    var fnCol = row.querySelector(".col-footnotes");
    if (!fnCol) return;
    var refs = fnCol.querySelectorAll("a.ref");
    if (!refs.length) return;
    renumbering = true;
    var caret = saveCaret(row);
    try {
      // Hide the numbers that have no marker while every number is still the old one (t288u).
      hideUnmatchedNotes(row);
      var items = [];
      for (var i = 0; i < refs.length; i++) {
        var a = refs[i];
        var fn = fnNodeForRef(a);
        items.push({ a: a, fn: fn, old: fnValue(fn) });
      }
      var story = [];
      var inStory = storyNumbers(row, fnCol);
      var cols = row.querySelectorAll(".col");
      for (var c = 0; c < cols.length; c++) {
        if (cols[c] === fnCol) continue;
        var list = cols[c].querySelectorAll(".fn");
        for (var j = 0; j < list.length; j++) {
          var n = fnValue(list[j]);
          if (n) story.push({ el: list[j], old: n });
        }
      }
      // Sir, 25 Nov 2026 (t288u): a ref with no footnote number, or whose number has no marker in the text,
      // stays where it is without a number; it is not given one and does not shift the later numbers.
      var oldToNew = {};
      var count = 0;
      items.forEach(function (item) {
        item.numbered = !!(item.fn && item.old && inStory[item.old]);
        if (!item.numbered) return;
        item.next = ++count;
        oldToNew[item.old] = item.next;
      });
      var tok = "\uE000";
      items.forEach(function (item) {
        if (!item.numbered) return;
        if (item.old !== item.next || !item.fn.querySelector(".fn-mark")) item.fn.textContent = tok + fnLabel(item.next);
      });
      story.forEach(function (s) {
        var nxt = oldToNew[s.old];
        if (nxt && (nxt !== s.old || !s.el.querySelector(".fn-mark"))) s.el.textContent = tok + fnLabel(nxt);
      });
      var rowFns = row.querySelectorAll(".fn");
      var redo = [];
      rowFns.forEach(function (fnEl) {
        var t = String(fnEl.textContent || "");
        if (t.charAt(0) === tok) fnEl.textContent = t.slice(1);
        if (full || t.charAt(0) === tok || !fnEl.querySelector(".fn-mark")) redo.push(fnEl);
      });
      redo.forEach(paintFnHit);
      if (redo.length && typeof api.titlePainter === "function") rowFns.forEach(api.titlePainter);
      restoreCaret(caret);
    } finally {
      setTimeout(function () {
        renumbering = false;
      }, 0);
    }
  }

  // ---- Footnote menu (Sir, 28 Nov 2026, job 21) ----
  // A marker in the text and its footnote share a data-fn pairing id. Older text without one pairs by number
  // (and is given an id on screen). Numbers always follow the order of the markers in the row's text, so adding,
  // deleting or moving a footnote renumbers the others. bible.js's right-click menu calls fnContext() when it
  // opens and fnAct() for its Refs and Footnotes items.
  var fnSeq = 0;
  function fnId(el) {
    var v = String((el && el.getAttribute && el.getAttribute("data-fn")) || "");
    return /^[A-Za-z0-9_]{1,24}$/.test(v) ? v : "";
  }
  function newFnId() {
    var id;
    do {
      fnSeq += 1;
      id = "f" + Date.now().toString(36).slice(-4) + fnSeq.toString(36);
    } while (document.querySelector('.fn[data-fn="' + id + '"]'));
    return id;
  }
  function ownRow(el, row) {
    return !!(el && el.closest && el.closest(".para") === row);
  }
  function isTopFn(f) {
    return !(f.parentElement && f.parentElement.closest && f.parentElement.closest(".fn"));
  }
  function notesColOf(row) {
    var cols = row && row.querySelectorAll ? row.querySelectorAll(".col-footnotes") : [];
    for (var i = 0; i < cols.length; i++) if (ownRow(cols[i], row)) return cols[i];
    return null;
  }
  function colTextOf(col) {
    return (col && (col.querySelector(".col-text[data-field='text']") || col.querySelector(".col-text"))) || col;
  }
  function rowParts(row) {
    var notes = notesColOf(row);
    if (!notes) return null;
    var markers = [];
    var cols = row.querySelectorAll(".col");
    for (var c = 0; c < cols.length; c++) {
      if (cols[c] === notes || !ownRow(cols[c], row) || cols[c].classList.contains("col-footnotes")) continue;
      var list = cols[c].querySelectorAll(".fn");
      for (var j = 0; j < list.length; j++) {
        var f = list[j];
        if (!isTopFn(f) || !ownRow(f, row)) continue;
        var old = fnValue(f);
        if (!old && !fnId(f)) continue;
        markers.push({ el: f, old: old, u: null });
      }
    }
    var units = [];
    var loose = [];
    var refs = notes.querySelectorAll("a.ref");
    for (var i = 0; i < refs.length; i++) {
      var a = refs[i];
      if (!ownRow(a, row)) continue;
      var fn = fnNodeForRef(a);
      if (fn && isTopFn(fn)) units.push({ a: a, fn: fn, old: fnValue(fn), mk: null });
      else loose.push({ a: a, fn: null, old: 0, mk: null });
    }
    return { row: row, notes: notes, text: colTextOf(notes), markers: markers, units: units, loose: loose };
  }
  function pairRow(p) {
    var byId = {};
    var markerIds = {};
    p.markers.forEach(function (m) {
      var id = fnId(m.el);
      if (id) markerIds[id] = true;
    });
    p.units.forEach(function (u) {
      var id = fnId(u.fn);
      if (id && !byId[id]) byId[id] = u;
    });
    p.markers.forEach(function (m) {
      var id = fnId(m.el);
      var u = id ? byId[id] : null;
      if (u && !u.mk) {
        u.mk = m;
        m.u = u;
      }
    });
    p.markers.forEach(function (m) {
      if (m.u || !m.old) return;
      for (var i = 0; i < p.units.length; i++) {
        var u = p.units[i];
        if (u.mk || u.old !== m.old) continue;
        var uid = fnId(u.fn);
        if (uid && markerIds[uid] && uid !== fnId(m.el)) continue;
        u.mk = m;
        m.u = u;
        return;
      }
    });
    // One id per pair, set on screen (saved with the next edit of each column).
    var seen = {};
    p.markers.forEach(function (m) {
      if (!m.u) return;
      var a = fnId(m.el);
      var b = fnId(m.u.fn);
      var id = a && a === b && !seen[a] ? a : newFnId();
      seen[id] = true;
      if (a !== id) m.el.setAttribute("data-fn", id);
      if (b !== id) m.u.fn.setAttribute("data-fn", id);
    });
    return p;
  }
  // Numbers typed by hand in the text (not markers): an old row may use one as a footnote's marker.
  function typedNumbers(row, fnCol) {
    var seen = {};
    var cols = row.querySelectorAll(".col");
    for (var c = 0; c < cols.length; c++) {
      if (cols[c] === fnCol || !ownRow(cols[c], row)) continue;
      var walk = document.createTreeWalker(cols[c], NodeFilter.SHOW_TEXT, null);
      var t;
      var text = "";
      while ((t = walk.nextNode())) {
        if (t.parentNode && t.parentNode.closest && t.parentNode.closest(".fn, .fn-tip")) {
          text += " ";
          continue;
        }
        text += t.nodeValue || "";
      }
      var re = /(^|[\s\u00a0])(\d{1,2})(?=[\s\u00a0]|$)/g;
      var m;
      while ((m = re.exec(text))) seen[parseInt(m[2], 10)] = true;
    }
    return seen;
  }
  function rowStart(row, p) {
    if (row._ewFnStart) return row._ewFnStart;
    // Where the row's numbering starts now (some rows carry on from the row before), as the save's tidy does.
    var olds = [];
    p.markers.forEach(function (m) {
      if (m.old && m.old < 100) olds.push(m.old);
    });
    p.units.forEach(function (u) {
      if (u.old && u.old < 100) olds.push(u.old);
    });
    row._ewFnStart = olds.length ? Math.min.apply(null, olds) : 1;
    return row._ewFnStart;
  }
  function renumberRow(row, full) {
    if (!row || renumbering) return;
    var p = rowParts(row);
    if (!p || !(p.units.length || p.loose.length)) return;
    pairRow(p);
    var typed = typedNumbers(row, p.notes);
    var byNumber = p.units.some(function (u) {
      return !u.mk && u.old && typed[u.old];
    });
    if (byNumber) return renumberRowByNumber(row, full);
    var start = rowStart(row, p);
    renumbering = true;
    var caret = saveCaret(row);
    try {
      var tok = "\uE000";
      p.markers.forEach(function (m, i) {
        var n = start + i;
        if (m.old !== n || !m.el.querySelector(".fn-mark")) m.el.textContent = tok + fnLabel(n);
        if (!m.u) return;
        m.u.fn.classList.remove("fn-off");
        if (m.u.old !== n || !m.u.fn.querySelector(".fn-mark")) m.u.fn.textContent = tok + fnLabel(n);
      });
      // A footnote with no marker in the text is shown without a number, in its place (t288u).
      p.units.forEach(function (u) {
        if (!u.mk) u.fn.classList.add("fn-off");
      });
      var rowFns = row.querySelectorAll(".fn");
      var redo = [];
      rowFns.forEach(function (fnEl) {
        var t = String(fnEl.textContent || "");
        if (t.charAt(0) === tok) fnEl.textContent = t.slice(1);
        if (full || t.charAt(0) === tok || !fnEl.querySelector(".fn-mark")) redo.push(fnEl);
      });
      redo.forEach(paintFnHit);
      if (redo.length && typeof api.titlePainter === "function") rowFns.forEach(api.titlePainter);
      restoreCaret(caret);
    } finally {
      setTimeout(function () {
        renumbering = false;
      }, 0);
    }
  }

  function refOf(a) {
    return String((a && (a.getAttribute("data-ref") || a.textContent)) || "").replace(/\s+/g, " ").trim();
  }
  function caretAtPoint(ev) {
    var r = null;
    if (!ev || ev.clientX == null) return null;
    try {
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(ev.clientX, ev.clientY);
      else if (document.caretPositionFromPoint) {
        var cp = document.caretPositionFromPoint(ev.clientX, ev.clientY);
        if (cp) {
          r = document.createRange();
          r.setStart(cp.offsetNode, cp.offset);
          r.collapse(true);
        }
      }
    } catch (e) {
      r = null;
    }
    return r;
  }
  // What a right-click is on: kind is "marker" (a number in the text), "note" (a numbered footnote),
  // "noteplain" (a ref in the footnotes column with no number), "link" (a plain ref in the text),
  // "text" (other text in an editable column) or "".
  function fnContext(ev) {
    var t = ev && ev.target;
    if (t && t.nodeType === 3) t = t.parentNode;
    var none = { kind: "" };
    if (!t || !t.closest) return none;
    var row = t.closest(".para");
    var col = t.closest(".col");
    if (!row || !col || !ownRow(col, row)) return none;
    var editable = t.closest("[contenteditable='true']");
    if (!editable) return none;
    var p = rowParts(row);
    var fn = t.closest(".fn");
    var a = t.closest("a.ref");
    if (col.classList.contains("col-footnotes")) {
      if (!p) return none;
      if (!a && fn) {
        for (var i = 0; i < p.units.length; i++) if (p.units[i].fn === fn) a = p.units[i].a;
      }
      if (!a) {
        var keep = t.closest(".fn-keep");
        a = keep && keep.querySelector("a.ref");
      }
      if (!a) return none;
      pairRow(p);
      for (var k = 0; k < p.units.length; k++) {
        var u = p.units[k];
        if (u.a === a) return { kind: u.mk ? "note" : "noteplain", row: row, a: a, fn: u.fn, ref: refOf(a), hasNotes: true };
      }
      return { kind: "noteplain", row: row, a: a, fn: null, ref: refOf(a), hasNotes: true };
    }
    if (fn) {
      var unit = null;
      if (p) {
        pairRow(p);
        for (var j = 0; j < p.markers.length; j++) if (p.markers[j].el === fn) unit = p.markers[j].u;
      }
      return { kind: "marker", row: row, fn: fn, a: unit ? unit.a : null, ref: unit ? refOf(unit.a) : "", hasNotes: !!p };
    }
    if (a) return { kind: "link", row: row, a: a, ref: refOf(a), hasNotes: !!p };
    var range = null;
    var sel = global.getSelection && global.getSelection();
    if (sel && sel.rangeCount && !sel.isCollapsed && col.contains(sel.getRangeAt(0).endContainer)) range = sel.getRangeAt(0).cloneRange();
    if (!range) range = caretAtPoint(ev);
    if (range && !col.contains(range.startContainer)) range = null;
    return { kind: "text", row: row, range: range, hasNotes: !!p };
  }
  // Which Refs and Footnotes items fit a context.
  function fnMenuState(ctx) {
    var k = (ctx && ctx.kind) || "";
    var paired = k === "note" || (k === "marker" && !!ctx.a);
    return {
      add: k === "text" && !!ctx.range,
      change: k === "note" || k === "noteplain" || k === "link" || (k === "marker" && !!ctx.a),
      plain: paired,
      footnote: k === "link",
      up: paired,
      down: paired,
      del: k === "marker" || k === "note" || k === "noteplain" || k === "link"
    };
  }
  function fnBump(el) {
    bumpHost(el);
  }
  function trimSpaceAfter(node) {
    var n = node && node.nextSibling;
    if (n && n.nodeType === 3) {
      var v = String(n.nodeValue || "").replace(/^[ \u00a0]+/, "");
      if (v) n.nodeValue = v;
      else n.parentNode.removeChild(n);
    }
  }
  function newRefLink(ref) {
    var a = document.createElement("a");
    a.className = "ref";
    a.setAttribute("href", "#ref");
    a.setAttribute("data-ref", ref);
    return a;
  }
  function newFnSpan(id) {
    var f = document.createElement("span");
    f.className = "fn";
    f.setAttribute("data-fn", id);
    f.textContent = "1";
    return f;
  }
  function insertMarkerAt(range, id, notWord) {
    var r = range.cloneRange();
    r.collapse(false);
    var node = r.startContainer;
    var off = r.startOffset;
    if (node.nodeType === 3) {
      var s = String(node.nodeValue || "");
      // At the end of the word, after any full stop, comma or closing quote.
      while (!notWord && off < s.length && /[0-9A-Za-z\u00C0-\u024F'\u2019-]/.test(s.charAt(off))) off++;
      while (off < s.length && /[.,;:!?)\]"\u201d\u2019]/.test(s.charAt(off))) off++;
      r.setStart(node, off);
      r.collapse(true);
    }
    var f = newFnSpan(id);
    r.insertNode(f);
    return f;
  }
  function lineOf(el, host) {
    var bit = el && el.closest && el.closest(".bit");
    if (!bit || !host.contains(bit) || bit === host) return null;
    return bit.querySelectorAll("a.ref").length === 1 ? bit : null;
  }
  function placeUnit(p, marker, ref) {
    var host = p.text;
    var f = newFnSpan(fnId(marker));
    var a = newRefLink(ref);
    a.textContent = ref;
    var idx = -1;
    for (var i = 0; i < p.markers.length; i++) if (p.markers[i].el === marker) idx = i;
    var after = null;
    var before = null;
    for (var x = idx + 1; x < p.markers.length && !after; x++) if (p.markers[x].u) after = p.markers[x].u;
    for (var y = idx - 1; y >= 0 && !before; y--) if (p.markers[y].u) before = p.markers[y].u;
    var line = document.createElement("span");
    line.className = "bit";
    line.appendChild(f);
    line.appendChild(a);
    if (after) {
      var ab = lineOf(after.a, host);
      if (ab) ab.parentNode.insertBefore(line, ab);
      else {
        var head = after.fn.closest(".fn-keep") || after.fn;
        head.parentNode.insertBefore(f, head);
        head.parentNode.insertBefore(a, head);
        head.parentNode.insertBefore(document.createTextNode(" "), head);
      }
    } else if (before) {
      var bb = lineOf(before.a, host);
      if (bb) bb.parentNode.insertBefore(line, bb.nextSibling);
      else {
        var tail = before.a.closest(".fn-keep") || before.a;
        var nx = tail.nextSibling;
        tail.parentNode.insertBefore(document.createTextNode(" "), nx);
        tail.parentNode.insertBefore(f, nx);
        tail.parentNode.insertBefore(a, nx);
      }
    } else {
      var bits = host.querySelectorAll(".bit");
      var last = bits.length ? bits[bits.length - 1] : null;
      if (last && !String(last.textContent || "").replace(/[\s\u00a0\u200b]/g, "")) last.parentNode.replaceChild(line, last);
      else if (last) last.parentNode.insertBefore(line, last.nextSibling);
      else host.appendChild(line);
    }
    return f;
  }
  function removeNote(u, host) {
    var bit = lineOf(u.a, host);
    if (bit) {
      bit.parentNode.removeChild(bit);
      return;
    }
    var keep = u.fn && u.fn.closest(".fn-keep");
    if (keep && keep.querySelectorAll("a.ref").length === 1) {
      trimSpaceAfter(keep);
      keep.parentNode.removeChild(keep);
      return;
    }
    if (u.fn && u.fn.parentNode) u.fn.parentNode.removeChild(u.fn);
    trimSpaceAfter(u.a);
    if (u.a.parentNode) u.a.parentNode.removeChild(u.a);
  }
  function unwrapKeep(el) {
    var keep = el && el.parentNode && el.parentNode.classList && el.parentNode.classList.contains("fn-keep") ? el.parentNode : null;
    if (!keep) return;
    var par = keep.parentNode;
    while (keep.firstChild) par.insertBefore(keep.firstChild, keep);
    par.removeChild(keep);
    par.normalize();
  }
  // A marker takes the space after its word on screen; when it goes, the two words keep a space between them.
  function dropMarker(f) {
    unwrapKeep(f);
    var par = f.parentNode;
    if (!par) return;
    var box = (f.closest && f.closest(".col-text")) || par;
    var before = "";
    var after = "";
    try {
      var r1 = document.createRange();
      r1.selectNodeContents(box);
      r1.setEndBefore(f);
      before = r1.toString();
      var r2 = document.createRange();
      r2.selectNodeContents(box);
      r2.setStartAfter(f);
      after = r2.toString();
    } catch (e) {}
    if (/[^\s\u00a0]$/.test(before) && /^[^\s\u00a0.,;:!?)\]"\u201d\u2019]/.test(after)) par.insertBefore(document.createTextNode(" "), f);
    par.removeChild(f);
  }
  // Make plain ref: the word before the marker becomes the ref link, and the marker goes.
  function linkWordBefore(marker, ref) {
    unwrapKeep(marker);
    var a = newRefLink(ref);
    var prev = marker.previousSibling;
    while (prev && prev.nodeType === 3 && !/\S/.test(String(prev.nodeValue || "").replace(/\u00a0/g, " "))) prev = prev.previousSibling;
    if (prev && prev.nodeType === 3) {
      var s = String(prev.nodeValue || "");
      var m = s.match(/([^\s\u00a0]+)([\s\u00a0]*)$/);
      if (m) {
        var word = prev.splitText(s.length - m[0].length);
        var w = m[1];
        var punct = (w.match(/[.,;:!?)\]"\u201d\u2019]+$/) || [""])[0];
        if (punct.length < w.length && (punct || m[2])) word.splitText(w.length - punct.length);
        word.parentNode.insertBefore(a, word);
        a.appendChild(word);
      }
    } else if (prev && prev.nodeType === 1 && !(prev.classList && (prev.classList.contains("fn") || prev.classList.contains("ref")))) {
      prev.parentNode.insertBefore(a, prev);
      a.appendChild(prev);
    }
    if (!a.parentNode) return null;
    dropMarker(marker);
    return a;
  }
  function fnDone(p, hosts) {
    renumbering = false;
    renumberRow(p.row, true);
    var seen = [];
    hosts.forEach(function (el) {
      var h = el && el.closest && el.closest("[contenteditable='true']");
      if (h && seen.indexOf(h) < 0) {
        seen.push(h);
        h.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    return { ok: true };
  }
  function fnPair(p, ctx) {
    pairRow(p);
    for (var i = 0; i < p.markers.length; i++) {
      var m = p.markers[i];
      if (ctx.kind === "marker" && m.el === ctx.fn) return m;
      if (ctx.kind === "note" && m.u && m.u.a === ctx.a) return m;
    }
    return null;
  }
  function parseRefInput(raw) {
    var s = String(raw || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    if (typeof global.ewParseRef === "function") {
      var r = global.ewParseRef(s);
      if (!r) return "";
      return String(r.label || cleanRefLabel(s));
    }
    return /\d/.test(s) && /[A-Za-z]/.test(s) ? cleanRefLabel(s) : "";
  }
  // The menu's Refs and Footnotes items. act: add, change, plain, footnote, up, down, delete.
  function fnAct(act, ctx, raw) {
    if (!ctx || !ctx.row || !ctx.row.isConnected) return { ok: false, msg: "Right-click the text again." };
    var st = fnMenuState(ctx);
    var p = rowParts(ctx.row);
    var needRef = act === "add" || act === "change";
    var ref = needRef ? parseRefInput(raw) : "";
    if (needRef && !ref) return { ok: false, msg: "Type the ref first, e.g. Eph 1:4" };
    if (act === "add") {
      if (!st.add) return { ok: false, msg: "Right-click in the text where the footnote goes." };
      if (!p) return { ok: false, msg: "This row has no Footnotes column." };
      rowStart(ctx.row, p);
      var mk = insertMarkerAt(ctx.range, newFnId());
      p = rowParts(ctx.row);
      pairRow(p);
      placeUnit(p, mk, ref);
      return fnDone(p, [mk, p.text]);
    }
    if (act === "change") {
      if (!st.change || !ctx.a) return { ok: false, msg: "This marker has no footnote to change." };
      ctx.a.setAttribute("data-ref", ref);
      if (ctx.kind !== "link") {
        var inner = ctx.a.querySelector(".fn");
        if (inner) liftFnOutOfRef(ctx.a);
        ctx.a.textContent = ref;
      }
      if (!p) {
        fnBump(ctx.a);
        return { ok: true };
      }
      return fnDone(p, [ctx.a]);
    }
    if (act === "delete") {
      if (!st.del) return { ok: false, msg: "Right-click a footnote, its number or a ref." };
      if (ctx.kind === "link") {
        var lp = ctx.a.parentNode;
        while (ctx.a.firstChild) lp.insertBefore(ctx.a.firstChild, ctx.a);
        lp.removeChild(ctx.a);
        bumpHost(lp);
        return { ok: true };
      }
      if (!p) return { ok: false, msg: "This row has no Footnotes column." };
      rowStart(ctx.row, p);
      if (ctx.kind === "noteplain") {
        removeNote({ a: ctx.a, fn: ctx.fn }, p.text);
        return fnDone(p, [p.text]);
      }
      var dm = fnPair(p, ctx);
      var hosts = [p.text];
      if (ctx.kind === "marker") {
        hosts.push(ctx.fn);
        hosts.push(ctx.fn.closest("[contenteditable='true']"));
        dropMarker(ctx.fn);
      } else if (dm) {
        hosts.push(dm.el.closest("[contenteditable='true']"));
        dropMarker(dm.el);
      }
      var du = dm && dm.u ? dm.u : ctx.kind === "note" ? { a: ctx.a, fn: ctx.fn } : null;
      if (du) removeNote(du, p.text);
      return fnDone(p, hosts.filter(Boolean));
    }
    if (act === "up" || act === "down") {
      if (!st.up || !p) return { ok: false, msg: "Right-click a footnote or its number." };
      var me = fnPair(p, ctx);
      var pairs = p.markers.filter(function (m) {
        return !!m.u;
      });
      var at = pairs.indexOf(me);
      var to = act === "up" ? at - 1 : at + 1;
      if (at < 0 || to < 0 || to >= pairs.length) return { ok: false, msg: act === "up" ? "This is the first footnote." : "This is the last footnote." };
      // The refs change places; the markers stay where they are, so the numbers stay in order.
      var a1 = pairs[at].u.a;
      var a2 = pairs[to].u.a;
      var r1 = a1.getAttribute("data-ref");
      var h1 = a1.innerHTML;
      var o1 = a1.getAttribute("data-open");
      a1.setAttribute("data-ref", a2.getAttribute("data-ref") || "");
      a1.innerHTML = a2.innerHTML;
      if (a2.getAttribute("data-open")) a1.setAttribute("data-open", a2.getAttribute("data-open"));
      else a1.removeAttribute("data-open");
      a2.setAttribute("data-ref", r1 || "");
      a2.innerHTML = h1;
      if (o1) a2.setAttribute("data-open", o1);
      else a2.removeAttribute("data-open");
      return fnDone(p, [p.text]);
    }
    if (act === "plain") {
      if (!st.plain || !p) return { ok: false, msg: "Right-click a footnote or its number." };
      var pm = fnPair(p, ctx);
      if (!pm || !pm.u) return { ok: false, msg: "This marker has no footnote." };
      rowStart(ctx.row, p);
      var pref = refOf(pm.u.a);
      var storyHost = pm.el.closest("[contenteditable='true']");
      var made = linkWordBefore(pm.el, pref);
      if (!made) return { ok: false, msg: "There is no word before the marker to link." };
      removeNote(pm.u, p.text);
      return fnDone(p, [storyHost, p.text]);
    }
    if (act === "footnote") {
      if (!st.footnote) return { ok: false, msg: "Right-click a plain ref in the text." };
      if (!p) return { ok: false, msg: "This row has no Footnotes column." };
      rowStart(ctx.row, p);
      var fref = refOf(ctx.a);
      var link = ctx.a;
      var par = link.parentNode;
      var lastKid = link.lastChild;
      while (link.firstChild) par.insertBefore(link.firstChild, link);
      var r = document.createRange();
      if (lastKid && lastKid.parentNode === par) r.setStartAfter(lastKid);
      else r.setStartBefore(link);
      r.collapse(true);
      par.removeChild(link);
      var nx = r.startContainer.childNodes[r.startOffset];
      if (nx && nx.nodeType === 3) {
        r.setStart(nx, 0);
        r.collapse(true);
      }
      var fm = insertMarkerAt(r, newFnId(), true);
      p = rowParts(ctx.row);
      pairRow(p);
      placeUnit(p, fm, fref);
      return fnDone(p, [fm, p.text]);
    }
    return { ok: false, msg: "" };
  }
  // Typing over a ref in the footnotes column changes the ref it opens, not only the words shown.
  document.addEventListener(
    "input",
    function () {
      var sel = global.getSelection && global.getSelection();
      var node = sel && sel.anchorNode;
      var el = node && (node.nodeType === 1 ? node : node.parentNode);
      var a = el && el.closest && el.closest(".col-footnotes a.ref");
      if (!a) return;
      var shown = String(a.textContent || "").replace(/\s+/g, " ").trim();
      var tip = a.querySelector(".fn");
      if (tip) return;
      var ref = parseRefInput(shown);
      if (ref && ref.toLowerCase() !== String(a.getAttribute("data-ref") || "").replace(/\s+/g, " ").trim().toLowerCase()) a.setAttribute("data-ref", ref);
    },
    true
  );

  function touchesFootnote(list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type !== "childList") continue;
      var nodes = [].slice.call(m.addedNodes).concat([].slice.call(m.removedNodes));
      for (var j = 0; j < nodes.length; j++) {
        var nd = nodes[j];
        if (nd.nodeType !== 1) continue;
        if (nd.matches && nd.matches(".fn, a.ref")) return true;
        if (nd.querySelector && nd.querySelector(".fn, a.ref")) return true;
      }
    }
    return false;
  }

  function watchFootnoteOrder() {
    document.querySelectorAll(".col-footnotes").forEach(function (col) {
      if (col._ewMo) return;
      col._ewMo = new MutationObserver(function (list) {
        if (renumbering) return;
        if (!touchesFootnote(list)) return;
        var row = col.closest(".para");
        clearTimeout(col._ewRn);
        col._ewRn = setTimeout(function () {
          renumberRow(row);
        }, 160);
      });
      col._ewMo.observe(col.closest(".para") || col, { childList: true, subtree: true });
    });
  }

  function dedupeFootnoteRefs(root) {
    var cols = (root || document).querySelectorAll(".col-footnotes");
    for (var c = 0; c < cols.length; c++) {
      var seen = {};
      var links = cols[c].querySelectorAll("a.ref");
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        var k = String(a.getAttribute("data-ref") || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (!k) continue;
        if (seen[k]) {
          while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
          a.remove();
        } else seen[k] = true;
      }
    }
  }

  // ---- GEN-035: the new Bible refs. Pairing and numbering are done by page.js; these change the stored footnotes. ----
  function brRebuild() { document.dispatchEvent(new Event("ew-br-rebuild")); }
  function brSave(el) {
    var host = el && el.closest && el.closest(".col-text[data-field='text']");
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function brAddEntry(notes, f, ref) {
    var host = colTextOf(notes), line = document.createElement("span"), a = newRefLink(ref);
    line.className = "bit";
    a.textContent = ref;
    line.appendChild(newFnSpan(fnId(f)));
    line.appendChild(a);
    var row = f.closest(".para"), next = null;
    row.querySelectorAll(".fn[data-fn]").forEach(function (o) {
      if (next || inFootnotesCol(o) || !(f.compareDocumentPosition(o) & 4)) return;
      next = host.querySelector('.fn[data-fn="' + fnId(o) + '"]');
    });
    var bit = next && next.closest(".bit");
    if (bit && bit.querySelectorAll(".fn").length === 1) bit.parentNode.insertBefore(line, bit);
    else if (next) {
      var at = next.closest(".fn-keep") || next;
      at.parentNode.insertBefore(line.firstChild, at);
      at.parentNode.insertBefore(a, at);
      at.parentNode.insertBefore(document.createElement("br"), at);
    } else host.appendChild(line);
  }
  // Replace the written reference in range with a footnote, and put the reference in the row's column.
  function brAdd(range, ref, colId) {
    var start = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentNode;
    var row = start.closest(".para"), host = start.closest(".col-text");
    var notes = notesColOf(row);
    if (!notes) {
      notes = document.createElement("div");
      notes.className = "col col-footnotes col-bibleref";
      notes.setAttribute("data-col", colId);
      notes.innerHTML = '<div class="col-text" data-field="text"></div>';
      notes.firstChild.addEventListener("input", function () {
        window.parent.postMessage({ type: "edit-col", id: row.getAttribute("data-para"), col: colId, field: "text", text: readBreaks(this), editedAt: Date.now() }, "*");
      });
      row.appendChild(notes);
    }
    // Old references written in this row's text become ordinary footnotes, so they keep their numbers.
    row.querySelectorAll(".fn[data-fn]").forEach(function (o) {
      var link = o._ewOld;
      if (!/^j[A-Za-z0-9]*n\d+$/.test(fnId(o)) || !link || inFootnotesCol(link)) return;
      o.setAttribute("data-fn", newFnId());
      brAddEntry(notes, o, refOf(link));
      var h = link.closest(".col-text");
      link.remove();
      brSave(h);
    });
    var f = newFnSpan(newFnId());
    range.deleteContents();
    range.insertNode(f);
    brAddEntry(notes, f, ref);
    brPaint();
    brSave(host);
    brSave(colTextOf(notes));
  }
  function brPaint() {
    document.querySelectorAll(".ew-refnum,.ew-refsp,.ew-refinl").forEach(function (e) { if (!e.closest("#ew-info-modal")) e.remove(); });
    document.querySelectorAll(".fn").forEach(paintFnHit);
    brRebuild();
  }
  function brDelete(f) {
    var host = f.closest(".col-text"), id = fnId(f);
    var note = id && f.closest(".para").querySelector('.col-footnotes .fn[data-fn="' + id + '"]');
    if (note) {
      var notes = note.closest(".col-text"), keep = note.closest(".fn-keep") || note;
      if (keep.nextSibling && keep.nextSibling.nodeName === "BR") keep.nextSibling.remove();
      removeNote({ fn: note, a: keep.querySelector("a.ref") }, notes);
      brSave(notes);
    }
    document.querySelectorAll(".ew-refnum,.ew-refsp,.ew-refinl").forEach(function (e) { if (e._ewFn === f) e.remove(); });
    dropMarker(f);
    brRebuild();
    brSave(host);
  }
  // The footnote shown just before (dir -1) or after (dir 1) the caret.
  function brBeside(sel, dir) {
    var n = sel.anchorNode, o = sel.anchorOffset, side = dir < 0 ? "previousSibling" : "nextSibling", x;
    if (n.nodeType === 3 && (dir < 0 ? o > 0 : o < n.nodeValue.length)) return null;
    x = n.nodeType === 1 ? n.childNodes[dir < 0 ? o - 1 : o] : null;
    while (!x && n && !(n.matches && n.matches(".bit,.col-text"))) { x = n[side]; n = n.parentNode; }
    while (x && ((x.nodeType === 3 && !x.nodeValue) || (x.matches && x.matches(".fn")))) x = x[side];
    if (x && x.matches && x.matches(".fn-keep")) x = dir < 0 ? x.lastChild : x.firstChild;
    return (x && x._ewFn) || null;
  }
  function brWatch() {
    if (api.brWatching) return;
    api.brWatching = true;
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Backspace" && ev.key !== "Delete") return;
      var sel = window.getSelection();
      if (!sel || !sel.isCollapsed || !sel.anchorNode || !ev.target.isContentEditable || !ev.target.closest(".para")) return;
      var f = brBeside(sel, ev.key === "Backspace" ? -1 : 1);
      if (!f || /^j[A-Za-z0-9]*n\d+$/.test(fnId(f))) return;
      ev.preventDefault();
      ev.stopPropagation();
      brDelete(f);
    }, true);
    // A selection that took footnotes with it: renumber.
    document.addEventListener("input", function (ev) {
      if (!ev.isTrusted || !ev.target.closest || !ev.target.closest(".para")) return;
      var broken = false;
      ev.target.querySelectorAll(".fn").forEach(function (f) { if (fnDigits(f) && !(f._ewShown && f._ewShown.isConnected)) broken = true; });
      ev.target.querySelectorAll(".ew-refsp").forEach(function (s) { if (!(s._ewFn && s._ewFn.isConnected)) broken = true; });
      var row = ev.target.closest(".para"), col = row && row.querySelector(".ew-refcol");
      if (col && Array.prototype.some.call(col.querySelectorAll(".ew-refcol-n"), function (s) { return !s._ewFn.isConnected; })) broken = true;
      if (broken) setTimeout(brPaint, 0);
    });
  }
  // GEN-039: give a stored link its new reference and save the column it is in.
  function brChange(a, ref, isRef) {
    liftFnOutOfRef(a);
    a.setAttribute("data-ref", ref);
    if (inFootnotesCol(a) || isRef) a.textContent = ref;  // a quoted phrase linked in the text keeps its words
    brPaint();
    brSave(a);
  }
  api.brAdd = brAdd;
  api.brChange = brChange;
  api.brCaret = caretAtPoint;

  function paintAll(root) {
    ensureFnStyle();
    root = root || document;
    if (document.getElementById("ew-bible-refs")) {
      brWatch();
      brPaint();
      return;
    }
    root.querySelectorAll("a.ref").forEach(liftFnOutOfRef);
    root.querySelectorAll(".fn").forEach(spaceAfterFn);
    dedupeFootnoteRefs(root);
    watchFootnoteOrder();
    root.querySelectorAll(".para").forEach(function (row) {
      hideUnmatchedNotes(row);
      renumberRow(row, true);
    });
    if (typeof api.titlePainter === "function") {
      root.querySelectorAll(".fn").forEach(api.titlePainter);
    }
  }

  api.isFootnotesFormat = isFootnotesFormat;
  api.footnoteNumsFromText = footnoteNumsFromText;
  api.liftTypedFnsInPlain = liftTypedFnsInPlain;
  api.formatNotesCol = formatNotesCol;
  api.spaceAfterEachRef = spaceAfterEachRef;
  api.cleanRefLabel = cleanRefLabel;
  api.sanitizeRefHtml = sanitizeRefHtml;
  api.keepPopupRefs = keepPopupRefs;
  api.inFootnotesCol = inFootnotesCol;
  api.liftFnOutOfRef = liftFnOutOfRef;
  api.applyFootnote = applyFootnote;
  api.prependFootnote = prependFootnote;
  api.renumberRow = renumberRow;
  api.fnContext = fnContext;
  api.fnMenuState = fnMenuState;
  api.fnAct = fnAct;
  api.paintAll = paintAll;
  api.ensureFnStyle = ensureFnStyle;
  api.setTitlePainter = function (fn) {
    api.titlePainter = fn;
  };

  ensureFnStyle();
  global.ewFootnotes = api;
})(window);

// 10 Minute Stories only (TMS order from John, 22 Nov 2026): the story's word count and reading time at the
// foot of each story page. It is counted in the browser from the story text, so it stays right when the text
// changes. Only the Story columns count: no footnotes, footnote markers or refs, pop-up notes (the hidden text
// after an info mark), headings, row titles, Contents, Settings, pictures or captions.
// Reading time = words / 150, rounded to the nearest minute, at least 1 min. Other sites and pages are untouched.
(function () {
  if (window.ewStoryLengthBound) return;
  window.ewStoryLengthBound = true;
  function storyPage() {
    if (window.ewFolder !== "10-Minute-Stories") return false;
    var last = String(location.pathname || "").split("/").pop() || "";
    try {
      last = decodeURIComponent(last);
    } catch (e) {}
    return /^\d+-/.test(last);
  }
  function storyWords() {
    var n = 0;
    var cols = document.querySelectorAll(".tab-panel .col:not(.col-footnotes):not(.col-photo) > .col-text");
    Array.prototype.forEach.call(cols, function (src) {
      if (src.closest(".describe-contents")) return;
      var c = src.cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll(".bit.ew-info"), function (b) {
        var s = b.nextElementSibling;
        while (s) {
          var next = s.nextElementSibling;
          if (s.classList.contains("bit")) s.remove();
          s = next;
        }
      });
      var drop = ".ew-info, .fn, a.ref, h1, h2, h3, h4, h5, h6, .row-title, img, picture, video, audio, iframe, figure, figcaption, .col-pic-alt, button, script, style, br";
      Array.prototype.forEach.call(c.querySelectorAll(drop), function (e) {
        if (c.contains(e)) e.replaceWith(" ");
      });
      Array.prototype.forEach.call(c.querySelectorAll(".bit, p, div, li"), function (e) {
        e.appendChild(document.createTextNode(" "));
      });
      String(c.textContent || "").split(/\s+/).forEach(function (w) {
        if (/[0-9A-Za-z\u00C0-\u024F]/.test(w)) n++;
      });
    });
    return n;
  }
  function paint() {
    if (!storyPage() || document.querySelector(".ew-story-length")) return;
    var n = storyWords();
    if (!n) return;
    var el = document.createElement("footer");
    el.className = "date-updated ew-story-length";
    el.textContent = n.toLocaleString("en-GB") + " words \u00b7 " + Math.max(1, Math.round(n / 150)) + " min read";
    var upd = document.querySelector("footer.date-updated");
    if (upd && upd.parentNode) upd.parentNode.insertBefore(el, upd);
    else document.body.appendChild(el);
  }
  if (document.querySelector("footer.date-updated")) paint();
  else document.addEventListener("DOMContentLoaded", paint);
})();

// ---- Job 513 (Bill Little, 7 Dec 2026, Sir 11:14 via Bill): one Bible ref column width per page ----
// Every rendered Bible ref column (.col.col-bibleref, set by publish.py from the column FORMAT) is measured at its
// natural width, "Bible ref" heading included (an off-screen copy, so hidden slides and tabs count too). The widest
// one wins and html gets --ew-fn-w plus class ew-fn-uniform; publish.py's Job 513 CSS then gives every Bible ref
// column on the page that width. The text columns in the row give up the space; picture columns keep their %.
// Re-measured on resize, font change, notes toggle and edits. Never writes data.
(function () {
  if (window.__ewJob513) return;
  window.__ewJob513 = true;
  var root = document.documentElement, timer = 0;
  function natural(c, box) {
    var row = c.closest ? c.closest(".para") : null;
    var wrap = document.createElement("div");
    wrap.className = "para";
    if (row && row.getAttribute("data-para")) wrap.setAttribute("data-para", row.getAttribute("data-para"));
    wrap.style.cssText = "display:block!important;width:auto!important;zoom:1";
    var k = c.cloneNode(true);
    k.classList.remove("col-bibleref");
    k.removeAttribute("style");
    k.removeAttribute("contenteditable");
    Array.prototype.forEach.call(k.querySelectorAll("[contenteditable],[id]"), function (e) { e.removeAttribute("contenteditable"); e.removeAttribute("id"); });
    k.style.cssText = "display:block!important;position:static!important;width:max-content!important;min-width:0!important;max-width:none!important;flex:none!important;zoom:1;float:none!important";
    wrap.appendChild(k);
    box.appendChild(wrap);
    return Math.ceil(k.getBoundingClientRect().width);
  }
  function run() {
    timer = 0;
    var cols = document.querySelectorAll(".col.col-bibleref");
    if (!cols.length) return;
    var box = document.createElement("div");
    box.setAttribute("aria-hidden", "true");
    box.className = "ew-job513-measure";
    box.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;pointer-events:none;width:auto;height:auto;overflow:visible";
    (document.querySelector("main") || document.body).appendChild(box);
    var max = 0;
    Array.prototype.forEach.call(cols, function (c) { try { max = Math.max(max, natural(c, box)); } catch (e) {} });
    box.remove();
    if (!(max > 0)) return;
    var want = max + "px";
    if (root.style.getPropertyValue("--ew-fn-w") !== want) root.style.setProperty("--ew-fn-w", want);
    if (!root.classList.contains("ew-fn-uniform")) root.classList.add("ew-fn-uniform");
    // Safety net: a column on screen that still overflows widens the page width once.
    var over = 0;
    Array.prototype.forEach.call(cols, function (c) {
      if (!c.getClientRects().length) return;
      var z = parseFloat(getComputedStyle(c).zoom) || 1;
      if (c.scrollWidth > c.clientWidth + 1) over = Math.max(over, Math.ceil((c.scrollWidth - c.clientWidth) / (z > 0 ? 1 : 1)));
    });
    if (over > 0) root.style.setProperty("--ew-fn-w", (max + over) + "px");
  }
  function soon(ms) { if (timer) clearTimeout(timer); timer = setTimeout(run, ms == null ? 60 : ms); }
  window.ewBibleRefWidth = run;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { soon(0); });
  else soon(0);
  window.addEventListener("load", function () { soon(0); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { soon(0); });
  window.addEventListener("resize", function () { soon(120); });
  document.addEventListener("input", function (ev) { var t = ev.target; if (t && t.closest && t.closest(".col-bibleref")) soon(300); }, true);
  document.addEventListener("click", function () { soon(150); }, true);
  try {
    var lastCls = root.className, lastFont = root.style.getPropertyValue("--ew-font");
    new MutationObserver(function () {
      var c = root.className.replace(/\bew-fn-uniform\b/, "").trim(), f = root.style.getPropertyValue("--ew-font");
      var lc = lastCls.replace(/\bew-fn-uniform\b/, "").trim();
      if (c !== lc || f !== lastFont) { lastCls = root.className; lastFont = f; soon(80); }
    }).observe(root, { attributes: true, attributeFilter: ["class", "style"] });
  } catch (e) {}
})();
// ---- end Job 513 ----
