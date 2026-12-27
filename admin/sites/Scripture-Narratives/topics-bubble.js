(function () {
  "use strict";

  /* Strictly ONE shared graduated rainbow style per hierarchy level (zero blue on topic bubbles; blue reserved for Bible refs) */
  var LEVEL_STYLES = [
    { color: "#C64B4B", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #FCDADA 0%, #FCE2C9 100%)", text: "#4A1818" }, // Level 1
    { color: "#CC6938", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #FDE5CC 0%, #FDF0B4 100%)", text: "#4A2506" }, // Level 2
    { color: "#B3832D", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #FEF5B7 0%, #C9F7D6 100%)", text: "#3B2305" }, // Level 3
    { color: "#3E945D", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #D2F8DF 0%, #E7E2FE 100%)", text: "#14532D" }, // Level 4 (skipping blue)
    { color: "#844EB5", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #EFE1FE 0%, #F8D6FB 100%)", text: "#3B0764" }, // Level 5
    { color: "#B24874", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.74) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #F8DFFE 0%, #FCDFEF 100%)", text: "#500724" }  // Level 6+
  ];
  var IS_SCRIPTURE_BUBBLES = /Scripture-Bubbles/i.test(location.pathname) ||
    (function () {
      try {
        if (/Scripture-Bubbles/i.test(window.parent.location.pathname || "")) return true;
        if (/Scripture\s*Bubbles/i.test((window.parent.document && window.parent.document.title) || "")) return true;
      } catch (e) {}
      return /Scripture-Bubbles/i.test(document.referrer || "");
    })();
  function styleForLevel(lv) {
    var idx = Math.max(0, (Number(lv) || 1) - 1);
    return LEVEL_STYLES[Math.min(idx, LEVEL_STYLES.length - 1)];
  }
  var IS_DEVELOP = /^\/develop(\/|$)/.test(location.pathname) ||
    ((location.hostname === "127.0.0.1" || location.hostname === "localhost" || /^192\.168\./.test(location.hostname)) && !/^\/admin(\/|$)/.test(location.pathname));
  var VOICE_PREF_KEY = "ew_bubble_voice_v1";

  var navEl = document.getElementById("b-nav");
  var modeBarEl = document.getElementById("b-mode-bar");
  var toolbarEl = document.getElementById("b-toolbar");
  var devToolsEl = document.getElementById("b-dev-tools");
  var isTopicsHomeMode = false;
  var rawRefsList = [];
  var pendingRenameId = null;
  var lastDragEndedAt = 0;
  var stageEl = document.getElementById("b-stage");
  var linksEl = document.getElementById("b-links");
  var canvasEl = document.getElementById("b-canvas");
  var col2Zoom = 1;
  var col2OriginX = 0;
  var col2OriginY = 0;
  var COL2_ZOOM_MIN = 0.45;
  var COL2_ZOOM_MAX = 2.5;
  function centreCol2ZoomOrigin() {
    var centre = canvasEl && canvasEl.querySelector(".b-node.b-center");
    if (!centre) return;
    var x = parseFloat(centre.style.left);
    var y = parseFloat(centre.style.top);
    if (isFinite(x) && isFinite(y)) {
      col2OriginX = x;
      col2OriginY = y;
    }
  }
  var spacingMode = false;

  var resizeProps = ["width", "minWidth", "maxWidth", "height", "minHeight", "maxHeight", "left", "top"];

  function setBubbleDiameter(el, size) {
    var dia = Math.round(size) + "px";
    el.style.width = dia;
    el.style.minWidth = dia;
    el.style.maxWidth = dia;
    el.style.height = dia;
    el.style.minHeight = dia;
    el.style.maxHeight = dia;
  }

  function restoreCentreTextSize() {
    if (!canvasEl) return;
    canvasEl.querySelectorAll(".b-node.b-center").forEach(function (el) {
      if (el.__centreTextBase) {
        setBubbleDiameter(el, el.__centreTextBase);
        delete el.__centreTextBase;
      }
    });
  }

  function restoreResizeGeometry() {
    if (!canvasEl) return;
    restoreCentreTextSize();
    canvasEl.querySelectorAll(".b-node").forEach(function (el) {
      if (el.__resizeBase) {
        resizeProps.forEach(function (prop) { el.style[prop] = el.__resizeBase[prop]; });
        delete el.__resizeBase;
      }
    });
  }

  function bubbleResizeGeometry(z) {
    var centre = canvasEl && canvasEl.querySelector(".b-node.b-center");
    if (!centre || !stageEl) return null;
    function base(el, prop) {
      return el.__resizeBase ? el.__resizeBase[prop] : el.style[prop];
    }
    var cx = parseFloat(base(centre, "left")) || 0;
    var cy = parseFloat(base(centre, "top")) || 0;
    var sr = stageEl.getBoundingClientRect();
    var w = stageEl.clientWidth || sr.width;
    var h = stageEl.clientHeight || sr.height;
    var phone = w < 780;
    var left = phone ? 8 : (Math.round(Math.max(180, Math.min(210, w * 0.17))) + 8);
    var right = phone ? w - 8 : Math.round(w * 0.80) - 112 - 10;
    var top = 8, bottom = h - 8;
    if (!phone) {
      ["b-desc-panel", "b-col4-panel"].forEach(function (id) {
        var panel = document.getElementById(id);
        if (panel && !panel.hidden) {
          var pr = panel.getBoundingClientRect();
          if (pr.width && pr.height) right = Math.min(right, pr.left - sr.left - 8);
        }
      });
    }
    var nodes = Array.from(canvasEl.querySelectorAll(".b-node")).filter(function (el) {
      return !el.hidden && el.offsetWidth && el.offsetHeight;
    }).map(function (el) {
      var diameter = parseFloat(base(el, "width")) || el.offsetWidth;
      return {
        el: el, centre: el === centre,
        x: parseFloat(base(el, "left")) || 0,
        y: parseFloat(base(el, "top")) || 0,
        diameter: diameter
      };
    });
    var outer = nodes.filter(function (n) { return !n.centre; });
    var smallest = outer.length ? Math.min.apply(null, outer.map(function (n) { return n.diameter * z; })) : Infinity;

    nodes.forEach(function (n) {
      var size = n.diameter * z;
      if (n.centre && z > 1) {
        size = Math.min(size, Math.max(n.diameter, smallest * 0.72));
      }
      n.size = Math.max(1, Math.round(size));
      n.hw = n.size / 2;
      n.hh = n.size / 2;
    });

    var maxSpread = Infinity, minSpread = 0;
    outer.forEach(function (n) {
      var dx = n.x - cx, dy = n.y - cy;
      if (dx < 0) maxSpread = Math.min(maxSpread, (cx - left - n.hw) / -dx);
      if (dx > 0) maxSpread = Math.min(maxSpread, (right - cx - n.hw) / dx);
      if (dy < 0) maxSpread = Math.min(maxSpread, (cy - top - n.hh) / -dy);
      if (dy > 0) maxSpread = Math.min(maxSpread, (bottom - cy - n.hh) / dy);
    });
    var gap = 10;
    nodes.forEach(function (n, i) {
      for (var j = i + 1; j < nodes.length; j++) {
        var m = nodes[j];
        var dist = Math.hypot(n.x - m.x, n.y - m.y);
        if (dist > 0) minSpread = Math.max(minSpread, (n.hw + m.hw + gap) / dist);
      }
    });
    return {
      cx: cx, cy: cy, nodes: nodes, outer: outer,
      maxSpread: maxSpread, minSpread: minSpread,
      feasible: Math.max(1, minSpread) <= maxSpread + 0.0001
    };
  }

  function spacingLayout(z) {
    var g = bubbleResizeGeometry(z);
    if (!g) return null;
    var spread = 1;
    if (z < 1) {
      // Shorten the lines, but shrink the bubbles more so crowded bubbles separate.
      spread = Math.sqrt(z);
      var c = g.nodes.find(function (n) { return n.centre; });
      g.outer.forEach(function (n) {
        var dist = Math.hypot(n.x - g.cx, n.y - g.cy);
        if (c && dist > 0) {
          var required = (n.hw + c.hw + 8) / dist;
          spread = Math.max(spread, Math.min(1, required));
        }
      });
    } else if (z > 1) {
      var maxZ = bubbleResizeMaximum();
      var end = bubbleResizeGeometry(maxZ);
      var endSpread = end && isFinite(end.maxSpread) ? Math.max(1, end.maxSpread) : 1;
      if (end && !isFinite(end.maxSpread)) endSpread = maxZ;
      // Keep both bubble sizes and connecting lines increasing throughout.
      var t = maxZ > 1 ? Math.min(1, (z - 1) / (maxZ - 1)) : 0;
      spread = 1 + (endSpread - 1) * t;
      spread = Math.max(spread, Math.min(g.minSpread, g.maxSpread));
    }

    var placed = g.nodes.map(function (n) {
      return {
        el: n.el, centre: n.centre, size: n.size,
        x: n.centre ? n.x : g.cx + (n.x - g.cx) * spread,
        y: n.centre ? n.y : g.cy + (n.y - g.cy) * spread,
        dx: n.centre ? 0 : (n.x - g.cx) * (spread - 1),
        dy: n.centre ? 0 : (n.y - g.cy) * (spread - 1),
        hw: n.hw, hh: n.hh
      };
    });
    return { cx: g.cx, cy: g.cy, spread: spread, nodes: placed };
  }

  function bubbleResizeMaximum() {
    var centre = canvasEl && canvasEl.querySelector(".b-node.b-center");
    if (!centre || !stageEl) return 1;
    var key = [stageEl.clientWidth, stageEl.clientHeight].join(":");
    canvasEl.querySelectorAll(".b-node").forEach(function (el) {
      var b = el.__resizeBase || el.style;
      key += "|" + b.left + "," + b.top + "," + b.width;
    });
    ["b-desc-panel", "b-col4-panel"].forEach(function (id) {
      var panel = document.getElementById(id);
      if (panel && !panel.hidden) {
        var pr = panel.getBoundingClientRect();
        key += "|" + Math.round(pr.left) + "," + Math.round(pr.width);
      }
    });
    if (centre.__resizeMaxKey === key) return centre.__resizeMax;
    var lo = 1, hi = 6;
    // Reserve some of the available space so the connecting lines can
    // lengthen as the bubbles grow, without reversing near the maximum.
    var initial = bubbleResizeGeometry(1);
    var reserved = 1;
    if (initial && isFinite(initial.maxSpread)) {
      reserved += Math.max(0, initial.maxSpread - 1) * 0.15;
    }
    function fits(z) {
      var g = bubbleResizeGeometry(z);
      return !!g && g.feasible && g.maxSpread >= reserved;
    }
    if (fits(hi)) {
      lo = hi;
    } else {
      for (var k = 0; k < 16; k++) {
        var mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid; else hi = mid;
      }
    }
    centre.__resizeMaxKey = key;
    centre.__resizeMax = lo;
    return lo;
  }

  function bubbleResizeMinimum() {
    var smallest = Infinity;
    if (canvasEl) canvasEl.querySelectorAll(".b-node:not(.b-center)").forEach(function (el) {
      var d = parseFloat(el.__resizeBase ? el.__resizeBase.width : el.style.width) || el.offsetWidth;
      if (d) smallest = Math.min(smallest, d);
    });
    if (!isFinite(smallest)) return 0.5;
    return Math.min(1, Math.max(0.35, Math.min(0.7, 72 / smallest)));
  }

  var bubbleTextContext = document.createElement("canvas").getContext("2d");

  function fitBubbleTitles() {
    if (!canvasEl || !bubbleTextContext) return;
    restoreCentreTextSize();
    var items = [];
    canvasEl.querySelectorAll(".b-node").forEach(function (el) {
      var title = el.querySelector(".b-node-title");
      if (!title || el.hidden || !el.offsetWidth || title.querySelector(".b-rename-input")) return;
      var hex = el.classList.contains("b-child") && el.dataset.childCount === "0";
      if (title.__renderedText === undefined || title.textContent !== title.__renderedText) {
        title.__originalText = title.textContent;
      }
      var text = String(title.__originalText || "");
      var cs = window.getComputedStyle(title);
      var family = cs.fontFamily;
      var weight = cs.fontWeight;
      bubbleTextContext.font = weight + " 100px " + family;

      var paragraphs = text.split(/\n+/).map(function (line) {
        return line.trim().split(/\s+/).filter(Boolean);
      }).filter(function (line) { return line.length; });
      var words = [], breaks = {};
      paragraphs.forEach(function (para, pi) {
        if (pi > 0) breaks[words.length] = true;
        words = words.concat(para);
      });

      var bottom = el.querySelector(".b-slot-bot");
      var topSlot = el.querySelector(".b-slot-top");
      var item = {
        el: el, title: title, hex: hex, centre: el.classList.contains("b-center"),
        text: text, words: words, breaks: breaks, segments: [],
        bottom: bottom, topSlot: topSlot
      };
      for (var i = 0; i < words.length; i++) {
        item.segments[i] = [];
        var line = "";
        for (var j = i; j < words.length; j++) {
          if (j > i && breaks[j]) break;
          line += (j > i ? " " : "") + words[j];
          item.segments[i][j + 1] = bubbleTextContext.measureText(line).width / 100;
          if (item.segments[i][j + 1] > 30 && j > i) break;
        }
      }
      items.push(item);
    });
    if (!items.length) return;

    function geometry(item) {
      var el = item.el;
      var w = parseFloat(el.style.width) || el.offsetWidth;
      item.w = w;
      if (item.bottom) {
        item.bottom.querySelectorAll(".b-badge.refs svg").forEach(function (svg) {
          if (spacingMode && col2Zoom < 1 && w < 110) {
            var iconSize = Math.max(9, Math.round(22 * w / 110)) + "px";
            svg.style.setProperty("width", iconSize, "important");
            svg.style.setProperty("height", iconSize, "important");
          } else {
            svg.style.removeProperty("width");
            svg.style.removeProperty("height");
          }
        });
      }
      item.bottomLimit = Infinity;
      item.topLimit = -Infinity;
      var bottom = item.bottom;
      if (bottom && bottom.children.length) {
        var bcs = window.getComputedStyle(bottom);
        if (bcs.display !== "none" && bcs.visibility !== "hidden") {
          var bh = bottom.offsetHeight;
          var bb = parseFloat(bcs.bottom) || 0;
          var border = parseFloat(window.getComputedStyle(el).borderBottomWidth) || 0;
          if (bh) item.bottomLimit = w / 2 - border - bb - bh - 3;
        }
      }
      var topSlot = item.topSlot;
      if (topSlot && topSlot.children.length && topSlot.offsetHeight) {
        item.topExtra = topSlot.offsetHeight + 2;
      } else item.topExtra = 0;
    }
    items.forEach(geometry);

    function availableWidth(item, y1, y2) {
      var w = item.w;
      var far = Math.max(Math.abs(y1), Math.abs(y2));
      var margin = Math.min(5, w * 0.06);
      if (item.hex) {
        if (far > w * 0.4244 - margin) return 0;
        return Math.max(0, 2 * (w * (0.49 - 0.245 * far / (w * 0.4244)) - margin));
      }
      var r = w / 2 - margin;
      if (far >= r) return 0;
      return 2 * Math.sqrt(r * r - far * far);
    }

    function wrapAt(item, font) {
      var words = item.words, n = words.length;
      if (!n) return { lines: [], offset: 0 };
      var lh = font * 1.12;
      var best = null;
      for (var count = 1; count <= Math.min(5, n); count++) {
        var total = count * lh;
        var offsets = [-item.topExtra / 2];
        if (isFinite(item.bottomLimit)) {
          var shifted = Math.min(offsets[0], item.bottomLimit - total / 2);
          if (shifted < offsets[0] - 0.5) offsets.push(shifted);
        }
        for (var oi = 0; oi < offsets.length; oi++) {
          var offset = offsets[oi];
          if (offset + total / 2 > item.bottomLimit + 0.5) continue;
          var widths = [];
          var possible = true;
          for (var k = 0; k < count; k++) {
            var yc = offset - total / 2 + (k + 0.5) * lh;
            var aw = availableWidth(item, yc - font * 0.48, yc + font * 0.48);
            widths.push(aw);
            if (aw <= 0) possible = false;
          }
          if (!possible) continue;

          var dp = [];
          for (var row = 0; row <= count; row++) {
            dp[row] = new Array(n + 1).fill(null);
          }
          dp[0][0] = { cost: 0, prev: -1 };
          for (var r = 1; r <= count; r++) {
            for (var end = r; end <= n; end++) {
              for (var st = end - 1; st >= r - 1; st--) {
                var sw = item.segments[st] && item.segments[st][end];
                if (sw === undefined) break;
                var width = sw * font;
                if (width > widths[r - 1]) break;
                if (!dp[r - 1][st]) continue;
                var free = (widths[r - 1] - width) / Math.max(1, item.w);
                var cost = dp[r - 1][st].cost + free * free;
                if (n > 1 && end === st + 1 && /^\d+[.)]?$/.test(words[st])) cost += 1;
                if (st > 0 && words[st] === "&") cost += 0.3;
                if (end < n && words[end - 1] === "&") cost += 0.3;
                if (!dp[r][end] || cost < dp[r][end].cost) {
                  dp[r][end] = { cost: cost, prev: st };
                }
              }
            }
          }
          if (dp[count][n]) {
            var lines = [], at = n;
            for (var rr = count; rr > 0; rr--) {
              var prev = dp[rr][at].prev;
              lines.unshift(words.slice(prev, at).join(" "));
              at = prev;
            }
            var score = dp[count][n].cost / count + Math.abs(offset) / Math.max(1, item.w) + (count - 1) * 0.025;
            if (!best || score < best.score) best = { lines: lines, offset: offset, score: score };
          }
        }
      }
      return best;
    }

    function largest(group) {
      if (!group.length) return 14;
      var lo = 6, hi = 72;
      while (lo < hi) {
        var mid = Math.ceil((lo + hi) / 2);
        if (group.every(function (item) { return !!wrapAt(item, mid); })) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }

    var outer = items.filter(function (item) { return !item.centre; });
    var centre = items.filter(function (item) { return item.centre; });
    var common = largest(outer.length ? outer : centre);

    if (centre.length && outer.length) {
      var centreMax = largest(centre);
      // All bubbles share one font size whenever the centre can accommodate it.
      // If the centre cannot, keep the surrounding titles large and readable.
      if (centreMax >= common) {
        centre.forEach(function (item) { item.font = common; });
      } else if (common - centreMax <= 2) {
        common = centreMax;
        outer.forEach(function (item) { item.font = common; });
        centre.forEach(function (item) { item.font = common; });
      } else {
        centre.forEach(function (item) { item.font = centreMax; });
      }
    }
    items.forEach(function (item) {
      var font = item.font || common;
      var result = wrapAt(item, font);
      var el = item.el, title = item.title;
      el.style.setProperty("padding", "0px", "important");
      title.style.setProperty("display", "block", "important");
      title.style.setProperty("width", "100%", "important");
      title.style.setProperty("max-width", "100%", "important");
      title.style.setProperty("overflow-wrap", "normal", "important");
      title.style.setProperty("word-break", "normal", "important");
      title.style.setProperty("line-height", "1.12", "important");
      title.style.setProperty("flex-shrink", "0", "important");
      title.style.setProperty("-webkit-line-clamp", "unset", "important");
      title.style.setProperty("text-align", "center", "important");
      title.style.setProperty("font-size", font + "px", "important");
      var rendered = result ? result.lines.join("\n") : item.text;
      title.style.setProperty("white-space", result ? "pre" : "pre-line", "important");
      if (!result) title.style.setProperty("overflow-wrap", "anywhere", "important");
      if (title.textContent !== rendered) title.textContent = rendered;
      title.__renderedText = rendered;
      title.style.transform = result && result.offset ? "translateY(" + result.offset.toFixed(2) + "px)" : "";
    });
  }

  function clearSpacing() {
    restoreResizeGeometry();
    if (canvasEl) {
      canvasEl.querySelectorAll(".b-node, .b-ref-stack").forEach(function (el) {
        if (el.__spacingApplied) {
          el.style.scale = "";
          el.style.translate = "";
          el.__spacingApplied = false;
        }
      });
    }
    if (linksEl) {
      Array.from(linksEl.children).forEach(function (el) {
        if (el.__spacingBase) {
          Object.keys(el.__spacingBase).forEach(function (attr) {
            if (el.getAttribute(attr) === el.__spacingLast[attr]) {
              el.setAttribute(attr, el.__spacingBase[attr]);
            }
          });
          delete el.__spacingBase;
          delete el.__spacingLast;
        }
      });
    }
  }

  function applySpacing() {
    restoreCentreTextSize();
    if (col2Zoom > 1) col2Zoom = Math.min(col2Zoom, bubbleResizeMaximum());
    var z = col2Zoom;
    var layout = spacingLayout(z);
    if (!layout) return;
    if (Math.abs(z - 1) < 0.001) {
      clearSpacing();
      fitBubbleTitles();
      return;
    }
    layout.nodes.forEach(function (n) {
      var el = n.el;
      if (!el.__resizeBase) {
        el.__resizeBase = {};
        resizeProps.forEach(function (prop) { el.__resizeBase[prop] = el.style[prop]; });
      }
      var dia = n.size + "px";
      el.style.width = dia;
      el.style.minWidth = dia;
      el.style.maxWidth = dia;
      el.style.height = dia;
      el.style.minHeight = dia;
      el.style.maxHeight = dia;
      el.style.left = n.x.toFixed(2) + "px";
      el.style.top = n.y.toFixed(2) + "px";
    });

    canvasEl.querySelectorAll(".b-ref-stack").forEach(function (el) {
      var x = (parseFloat(el.style.left) || 0) + el.offsetWidth / 2;
      var y = (parseFloat(el.style.top) || 0) + el.offsetHeight / 2;
      var nearest = null, best = Infinity;
      layout.nodes.forEach(function (n) {
        var nx = n.x - n.dx, ny = n.y - n.dy;
        var d = Math.hypot(x - nx, y - ny);
        if (d < best) { best = d; nearest = n; }
      });
      if (nearest) {
        el.__spacingApplied = true;
        el.style.translate = nearest.dx.toFixed(2) + "px " + nearest.dy.toFixed(2) + "px";
      }
    });

    if (!linksEl) return;
    var spread = layout.spread;
    function mx(x) { return (layout.cx + (parseFloat(x) - layout.cx) * spread).toFixed(2); }
    function my(y) { return (layout.cy + (parseFloat(y) - layout.cy) * spread).toFixed(2); }
    var num = "-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?";
    Array.from(linksEl.children).forEach(function (el) {
      var tag = el.tagName.toLowerCase();
      var attrs = tag === "line" ? ["x1", "y1", "x2", "y2"] :
        tag === "path" ? ["d"] :
        (tag === "polygon" && el.classList.contains("b-seq-arrow")) ? ["transform"] : [];
      if (!attrs.length) return;
      var changed = el.__spacingBase && attrs.some(function (a) {
        return el.getAttribute(a) !== el.__spacingLast[a];
      });
      if (!el.__spacingBase || changed) {
        el.__spacingBase = {};
        attrs.forEach(function (a) { el.__spacingBase[a] = el.getAttribute(a); });
      }
      var base = el.__spacingBase;
      var next = {};
      if (tag === "line") {
        next.x1 = mx(base.x1); next.y1 = my(base.y1);
        next.x2 = mx(base.x2); next.y2 = my(base.y2);
      } else if (tag === "path") {
        var idx = 0;
        next.d = (base.d || "").replace(new RegExp(num, "g"), function (v) {
          return (idx++ % 2 === 0) ? mx(v) : my(v);
        });
      } else {
        next.transform = (base.transform || "").replace(
          new RegExp("translate\\(\\s*(" + num + ")[,\\s]+(" + num + ")\\s*\\)"),
          function (_, x, y) { return "translate(" + mx(x) + "," + my(y) + ")"; }
        );
      }
      attrs.forEach(function (a) { el.setAttribute(a, next[a]); });
      el.__spacingLast = next;
    });
    fitBubbleTitles();
  }

  function applyCol2Zoom() {
    if (!col2FillScreen) centreCol2ZoomOrigin();
    if (spacingMode && !col2FillScreen) {
      if (canvasEl) canvasEl.style.transform = "";
      if (linksEl) linksEl.style.transform = "";
      applySpacing();
      return;
    }
    clearSpacing();
    fitBubbleTitles();
    var origin = col2OriginX.toFixed(1) + "px " + col2OriginY.toFixed(1) + "px";
    var tf = Math.abs(col2Zoom - 1) < 0.001 ? "" : ("scale(" + col2Zoom.toFixed(4) + ")");
    if (canvasEl) {
      canvasEl.style.transformOrigin = origin;
      canvasEl.style.transform = tf;
    }
    if (linksEl) {
      linksEl.style.transformOrigin = origin;
      linksEl.style.transform = tf;
    }
  }
  var col2FillScreen = false;
  var lastCol2AvailW = 0;
  var lastCol2AvailH = 0;
  function getFillScreenIconSvg(isFilled) {
    return isFilled
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"></path>' +
        '</svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"></path>' +
        '</svg>';
  }
  function updateFillScreenBtn() {
    var hostEl = (typeof getHostHeaderActionsEl === "function") ? getHostHeaderActionsEl() : null;
    var targetEl = hostEl || devToolsEl;
    var btn = targetEl ? targetEl.querySelector("#b-fill-screen-btn") : document.getElementById("b-fill-screen-btn");
    if (!btn) return;
    var label = col2FillScreen ? "Normal size" : "Fill screen";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-pressed", col2FillScreen ? "true" : "false");
    btn.classList.toggle("active", col2FillScreen);
    btn.innerHTML = getFillScreenIconSvg(col2FillScreen);
  }
  function toggleFillScreen() {
    col2FillScreen = !col2FillScreen;
    updateFillScreenBtn();
    if (col2FillScreen) {
      applyFillScreenZoom();
    } else {
      col2Zoom = 1;
      applyCol2Zoom();
    }
  }
  function applyFillScreenZoom() {
    if (!canvasEl || !stageEl) return;
    var nodes = canvasEl.querySelectorAll(".b-node");
    if (!nodes.length) return;
    clearSpacing();
    spacingMode = false;
    var prevTf = canvasEl.style.transform;
    var prevLTf = linksEl ? linksEl.style.transform : "";
    canvasEl.style.transform = "";
    if (linksEl) linksEl.style.transform = "";
    var sr = stageEl.getBoundingClientRect();
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      var x1 = r.left - sr.left;
      var x2 = r.right - sr.left;
      var y1 = r.top - sr.top;
      var y2 = r.bottom - sr.top;
      if (x1 < minX) minX = x1;
      if (x2 > maxX) maxX = x2;
      if (y1 < minY) minY = y1;
      if (y2 > maxY) maxY = y2;
    }
    var bbW = Math.max(1, maxX - minX);
    var bbH = Math.max(1, maxY - minY);
    var targetW = Math.max(180, (lastCol2AvailW || sr.width) - 24);
    var targetH = Math.max(180, (lastCol2AvailH || sr.height) - 24);
    var z = Math.min(targetW / bbW, targetH / bbH);
    col2OriginX = (minX + maxX) * 0.5;
    col2OriginY = (minY + maxY) * 0.5;
    col2Zoom = Math.max(COL2_ZOOM_MIN, Math.min(COL2_ZOOM_MAX, z));
    spacingMode = false;
    applyCol2Zoom();
  }
  function setCol2Zoom(z, keepFillFlag) {
    if (!keepFillFlag && col2FillScreen) {
      col2FillScreen = false;
      updateFillScreenBtn();
    }
    col2Zoom = Math.max(COL2_ZOOM_MIN, Math.min(COL2_ZOOM_MAX, z));
    spacingMode = false;
    applyCol2Zoom();
  }

  function setPinchZoom(z) {
    if (col2FillScreen) {
      col2FillScreen = false;
      updateFillScreenBtn();
    }
    spacingMode = true;
    col2Zoom = Math.max(bubbleResizeMinimum(), z);
    applyCol2Zoom();
  }

  var activeBubbleDrags = [];
  var bubbleTouchPointers = {};
  var bubblePinchActive = false;
  var bubblePinchSuppressUntil = 0;
  var bubbleLastTouchPinch = 0;

  function cancelBubbleDrags() {
    var drags = activeBubbleDrags.slice();
    activeBubbleDrags = [];
    drags.forEach(function (cancel) { cancel(); });
  }
  function bubblePinchSuppressed() {
    return bubblePinchActive || Date.now() < bubblePinchSuppressUntil;
  }
  function beginBubblePinch() {
    bubblePinchActive = true;
    bubbleLastTouchPinch = Date.now();
    cancelBubbleDrags();
  }
  function endBubblePinch() {
    if (!bubblePinchActive) return;
    bubblePinchActive = false;
    bubblePinchSuppressUntil = Date.now() + 500;
    bubbleLastTouchPinch = Date.now();
  }

  var hintEl = document.getElementById("b-stage-hint");

  var scrimEl = document.getElementById("b-speech-scrim");
  var speechEl = document.getElementById("b-speech");
  var speechTailEl = document.getElementById("b-speech-tail");
  var speechHeadEl = document.getElementById("b-speech-head");
  var speechActionsEl = document.getElementById("b-speech-actions");
  var speechXEl = document.getElementById("b-speech-x");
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
  var rawTopicsList = [];
  var undoStack = [];
  var lastCommittedTopicsJson = "";
  var lastCommittedRefsJson = "";
  var newlyAddedTopicId = null;
  var UNDO_MAX = 30;
  var besideRefsNodeId = null;
  var selectedDescNodeId = null;
  var descPanelEl = document.getElementById("b-desc-panel");
  var descTitleEl = document.getElementById("b-desc-title");
  var descBodyEl = document.getElementById("b-desc-body");
  var descFootEl = document.getElementById("b-desc-foot");
  var descCloseEl = document.getElementById("b-desc-close");
  var orbitMode = "topics"; // "topics" | "refs" | "ot"
  var focusedRefIdx = -1;
  var focusedOtIdx = -1;
  var verseMap = {};
  var scriptureTr = "NKJV";
  var activePopupRef = "";

  var openSpeechKey = null; // "topic:<id>" | "ref:<idx>" | "ot:<idx>"

  var voices = [];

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
      var hdr = "";
      if (node && Number(node.level) > 0) {
        var cur = node;
        var l2 = null;
        while (cur && Number(cur.level) > 0) {
          if (Number(cur.level) === 2) { l2 = cur; break; }
          cur = cur.parent;
        }
        var target = l2 || node;
        hdr = String(target.title || "").replace(/\s*\n\s*/g, " ").trim();
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "sn-l2", title: hdr }, "*");
        try {
          var pTitle = window.parent.document && window.parent.document.getElementById("page-title");
          if (pTitle) pTitle.textContent = hdr || "Bubbles";
        } catch (e2) {}
      } else {
        var selfTitle = document.getElementById("page-title");
        if (selfTitle) selfTitle.textContent = hdr || "Bubbles";
      }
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


  /* ---------- Tree & Scripture Loading ---------- */
  function shiftSubtreeLevels(node, delta) {
    if (!node) return;
    node.level = (Number(node.level) || 1) + delta;
    node.style = styleForLevel(node.level);
    for (var i = 0; i < (node.children || []).length; i++) {
      shiftSubtreeLevels(node.children[i], delta);
    }
  }

  function recalcSubtreeTotals(node) {
    var totalRefs = (node.refs || []).length;
    var totalDesc = 0;
    for (var i = 0; i < (node.children || []).length; i++) {
      recalcSubtreeTotals(node.children[i]);
      totalRefs += node.children[i].totalRefs;
      totalDesc += 1 + node.children[i].totalDescendants;
    }
    node.totalRefs = totalRefs;
    node.totalDescendants = totalDesc;
  }

  function buildHomeTree(allTopics, allRefs) {
    var rows = (allTopics || []).slice().sort(function (a, b) {
      return (Number(a.seq) || 0) - (Number(b.seq) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
    });
    var refsByTopic = {};
    for (var i = 0; i < (allRefs || []).length; i++) {
      var rf = allRefs[i];
      if (!rf || rf.topic_id == null) continue;
      var k = String(rf.topic_id);
      if (!refsByTopic[k]) refsByTopic[k] = [];
      refsByTopic[k].push(rf);
    }

    nodeById = {};
    var home = {
      id: "topics-home",
      rawId: "topics-home",
      isTopicsHome: true,
      level: null,
      seq: 0,
      title: "Scripture Bubbles",
      description: "",
      notes: "",
      folder: "",
      live: true,
      sequence: false,
      parent: null,
      children: [],
      refs: [],
      totalRefs: 0,
      totalDescendants: 0,
      l2Section: null,
      style: { color: "#D47A7A", bg: "radial-gradient(ellipse 68% 48% at 32% 24%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 70%), linear-gradient(135deg, #FEF8F4 0%, #FDF0EB 100%)", text: "#4A2020" }
    };
    nodeById[home.id] = home;

    var stack = [];
    var skipping = true;

    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      var lv = Number(r.level) || 1;
      if (lv === 1) {
        stack = [];
        skipping = false;
      } else if (skipping || !stack.length) {
        continue;
      }
      var node = {
        id: String(r.id),
        rawId: r.id,
        level: lv,
        seq: Number(r.seq) || 0,
        title: String(r.title || "Untitled"),
        description: String(r.description || ""),
        notes: String(r.notes || ""),
        folder: String(r.folder || ""),
        live: r.live !== false,
        sequence: !!r.sequence,
        grouped: !!r.grouped,
        parent: null,
        children: [],
        refs: refsByTopic[String(r.id)] || [],
        totalRefs: 0,
        totalDescendants: 0,
        l2Section: null,
        style: styleForLevel(lv)
      };
      nodeById[node.id] = node;
      if (lv === 2) {
        node.l2Section = node;
      } else if (lv > 2) {
        var ancU = stack.length ? stack[stack.length - 1] : null;
        while (ancU && ancU.level > 2) ancU = ancU.parent;
        node.l2Section = (ancU && ancU.level === 2) ? ancU : null;
      }
      if (lv === 1) {
        node.parent = home;
        home.children.push(node);
      } else {
        while (stack.length && stack[stack.length - 1].level >= lv) stack.pop();
        var par = stack.length ? stack[stack.length - 1] : home;
        node.parent = par;
        par.children.push(node);
      }
      stack.push(node);
    }

    recalcSubtreeTotals(home);
    return home;
  }

  function isGroupedContainer(node) {
    if (!node || node.isTopicsHome) return false;
    var isEmpty = (!node.children || node.children.length === 0) && (!node.refs || node.refs.length === 0);
    return !!(node.grouped || (node.title === "New topic" || node.title === "New bubble") || Number(node.level) === 1 || isEmpty);
  }

  var dropPillEl = null;
  function showDropPill(targetNode, targetEl) {
    if (!targetNode || !targetEl) { hideDropPill(); return; }
    if (!dropPillEl) {
      dropPillEl = document.createElement("div");
      dropPillEl.id = "b-drop-pill";
      document.body.appendChild(dropPillEl);
    }
    var cleanTitle = String(targetNode.title || "").replace(/\s+/g, " ").trim();
    dropPillEl.textContent = isGroupedContainer(targetNode)
      ? ('Add into "' + cleanTitle + '"')
      : ('Group with "' + cleanTitle + '"');
    var tr = targetEl.getBoundingClientRect();
    dropPillEl.style.left = (tr.left + tr.width / 2).toFixed(1) + "px";
    dropPillEl.style.top = Math.max(28, tr.top - 8).toFixed(1) + "px";
    dropPillEl.style.display = "block";
  }
  function hideDropPill() {
    if (dropPillEl) dropPillEl.style.display = "none";
  }

  function groupTwoSubtopics(parentNode, draggedNode, targetNode) {
    if (!parentNode || !draggedNode || !targetNode || draggedNode.id === targetNode.id) return;
    var list = rawTopicsList.slice().sort(function (a, b) {
      return (Number(a.seq) || 0) - (Number(b.seq) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
    });
    function findSpan(idStr) {
      var start = -1;
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(idStr)) { start = i; break; }
      }
      if (start < 0) return null;
      var baseLv = Number(list[start].level) || 1;
      var end = start + 1;
      while (end < list.length && (Number(list[end].level) || 1) > baseLv) end++;
      return { start: start, end: end, baseLv: baseLv };
    }
    var dragSpan = findSpan(draggedNode.id);
    var targSpan = findSpan(targetNode.id);
    if (!dragSpan || !targSpan) return;

    // Case A: Dropping onto an existing grouped container (or empty topic) -> insert directly inside it as next child
    if (isGroupedContainer(targetNode)) {
      list[targSpan.start] = Object.assign({}, list[targSpan.start], { grouped: true });
      var delta = (targSpan.baseLv + 1) - dragSpan.baseLv;
      var movedRows = list.slice(dragSpan.start, dragSpan.end).map(function (r) {
        return Object.assign({}, r, { level: (Number(r.level) || 1) + delta });
      });
      var removeDrag = {};
      for (var rdi = dragSpan.start; rdi < dragSpan.end; rdi++) removeDrag[String(list[rdi].id)] = true;
      var nextA = [];
      for (var ki = 0; ki < list.length; ki++) {
        if (ki === targSpan.end) {
          for (var mi2 = 0; mi2 < movedRows.length; mi2++) nextA.push(movedRows[mi2]);
        }
        if (removeDrag[String(list[ki].id)]) continue;
        nextA.push(list[ki]);
      }
      if (targSpan.end >= list.length) {
        for (var mi3 = 0; mi3 < movedRows.length; mi3++) nextA.push(movedRows[mi3]);
      }
      for (var sa = 0; sa < nextA.length; sa++) nextA[sa].seq = sa + 1;
      rawTopicsList = nextA;
      rebuildAfterDataChange(String(parentNode.id), "topics");
      persistTopics();
      return;
    }

    // Case B: Dropping onto a normal sibling -> create ONE new parent container above both
    var maxId = 0;
    for (var mi = 0; mi < list.length; mi++) {
      var nid = Number(list[mi].id) || 0;
      if (nid > maxId) maxId = nid;
    }
    var newId = maxId + 1;
    var targetRow = list[targSpan.start];
    var newParent = {
      id: newId,
      level: targSpan.baseLv,
      title: "New bubble",
      folder: String(targetRow.folder || parentNode.folder || ""),
      live: true,
      sequence: false,
      grouped: true,
      seq: 0,
      description: ""
    };
    var dragRows = list.slice(dragSpan.start, dragSpan.end).map(function (r) {
      return Object.assign({}, r, { level: (Number(r.level) || 1) + 1 });
    });
    var targRows = list.slice(targSpan.start, targSpan.end).map(function (r) {
      return Object.assign({}, r, { level: (Number(r.level) || 1) + 1 });
    });
    var removeIds = {};
    for (var di = dragSpan.start; di < dragSpan.end; di++) removeIds[String(list[di].id)] = true;
    for (var ti = targSpan.start; ti < targSpan.end; ti++) removeIds[String(list[ti].id)] = true;
    var nextList = [];
    var inserted = false;
    for (var k = 0; k < list.length; k++) {
      var idK = String(list[k].id);
      if (idK === String(targetNode.id) && !inserted) {
        inserted = true;
        nextList.push(newParent);
        for (var a = 0; a < targRows.length; a++) nextList.push(targRows[a]);
        for (var b = 0; b < dragRows.length; b++) nextList.push(dragRows[b]);
        continue;
      }
      if (removeIds[idK]) continue;
      nextList.push(list[k]);
    }
    for (var s = 0; s < nextList.length; s++) nextList[s].seq = s + 1;
    rawTopicsList = nextList;
    pendingRenameId = String(newId);
    rebuildAfterDataChange(String(parentNode.id), "topics");
    persistTopics();
  }

  function startInlineRename(node, bubbleEl) {
    if (!IS_DEVELOP || !node || node.isTopicsHome || !bubbleEl) return;
    var titleEl = bubbleEl.querySelector(".b-node-title");
    if (!titleEl || titleEl.querySelector(".b-rename-input")) return;
    var orig = String(node.title || "");
    var inp = document.createElement("textarea");
    inp.className = "b-rename-input";
    inp.rows = Math.max(2, orig.split("\n").length);
    inp.value = orig;
    titleEl.textContent = "";
    titleEl.appendChild(inp);
    function autosize() {
      inp.style.height = "auto";
      inp.style.height = Math.max(36, inp.scrollHeight) + "px";
    }
    autosize();
    inp.focus();
    inp.select();

    var finished = false;
    function finish(save) {
      if (finished) return;
      finished = true;
      var val = String(inp.value || "").replace(/\r\n?/g, "\n").trim();
      if (save && val && val !== orig) {
        node.title = val;
        for (var j = 0; j < rawTopicsList.length; j++) {
          if (String(rawTopicsList[j].id) === String(node.id)) {
            rawTopicsList[j].title = val;
            break;
          }
        }
        var isFreshNew = (newlyAddedTopicId && String(newlyAddedTopicId) === String(node.id));
        newlyAddedTopicId = null;
        persistTopics(isFreshNew);
      } else if (newlyAddedTopicId && String(newlyAddedTopicId) === String(node.id)) {
        newlyAddedTopicId = null;
      }
      renderNav();
      renderStage();
    }
    inp.addEventListener("input", autosize);
    inp.addEventListener("click", function (e) { e.stopPropagation(); });
    inp.addEventListener("dblclick", function (e) { e.stopPropagation(); });
    inp.addEventListener("mousedown", function (e) { e.stopPropagation(); });
    inp.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    inp.addEventListener("touchstart", function (e) { e.stopPropagation(); });
    inp.addEventListener("keypress", function (e) { e.stopPropagation(); });
    inp.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    inp.addEventListener("keyup", function (e) {
      e.stopPropagation();
      if (e.key === " " || e.code === "Space" || e.keyCode === 32) {
        e.preventDefault();
      }
    });
    inp.addEventListener("blur", function () { finish(true); });
  }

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
        grouped: !!r.grouped,
        parent: null,
        children: [],
        refs: refsByTopic[String(r.id)] || [],
        totalRefs: 0,
        totalDescendants: 0,
        l2Section: null,
        style: LEVEL_STYLES[0]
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

      node.sequence = !!r.sequence;
      node.style = styleForLevel(level);
      if (level === 1) {
        node.l2Section = null;
      } else if (level === 2) {
        node.l2Section = node;
        l2Index++;
      } else {
        var anc = node.parent;
        while (anc && anc.level > 2) anc = anc.parent;
        node.l2Section = anc && anc.level === 2 ? anc : null;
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

  var BIBLE_TRANSLATIONS = [
    { id: "NKJV", label: "NKJV", full: "New King James Version" },
    { id: "ESV", label: "ESV", full: "English Standard Version" },
    { id: "AV", label: "AV", slug: "KJV", full: "Authorised Version" },
    { id: "KJV", label: "KJV", full: "King James Version" },
    { id: "NIV", label: "NIV", full: "New International Version" },
    { id: "NASB", label: "NASB", full: "New American Standard Bible" },
    { id: "NLT", label: "NLT", full: "New Living Translation" },
    { id: "WEB", label: "WEB", full: "World English Bible" },
    { id: "ASV", label: "ASV", full: "American Standard Version" },
    { id: "NET", label: "NET", full: "New English Translation" },
    { id: "RSV", label: "RSV", full: "Revised Standard Version" },
    { id: "YLT", label: "YLT", full: "Young's Literal Translation" },
    { id: "LSB", label: "LSB", full: "Legacy Standard Bible" },
    { id: "GNT", label: "GNT", full: "Good News Bible" }
  ];

  var BIBLE_BOOKS = [
    [1, ["genesis","gen","ge","gn"]], [2, ["exodus","exod","exo","ex"]], [3, ["leviticus","lev","le","lv"]],
    [4, ["numbers","num","nu","nm"]], [5, ["deuteronomy","deut","deu","dt"]], [6, ["joshua","josh","jos"]],
    [7, ["judges","judg","jdg"]], [8, ["ruth","rut","ru"]],
    [9, ["1 samuel","1samuel","1sam","1sa","1 sam","1 sa"]], [10, ["2 samuel","2samuel","2sam","2sa","2 sam","2 sa"]],
    [11, ["1 kings","1kings","1kgs","1ki","1 kgs","1 ki"]], [12, ["2 kings","2kings","2kgs","2ki","2 kgs","2 ki"]],
    [13, ["1 chronicles","1chronicles","1chr","1ch","1 chr","1 ch"]], [14, ["2 chronicles","2chronicles","2chr","2ch","2 chr","2 ch"]],
    [15, ["ezra","ezr"]], [16, ["nehemiah","neh","ne"]], [17, ["esther","esth","est"]],
    [18, ["job"]], [19, ["psalms","psalm","psa","ps"]], [20, ["proverbs","prov","pro","pr"]],
    [21, ["ecclesiastes","eccl","ecc","ec"]], [22, ["song of solomon","song of songs","song","sos","sng","sol"]],
    [23, ["isaiah","isa","is"]], [24, ["jeremiah","jer","je"]], [25, ["lamentations","lam","la"]],
    [26, ["ezekiel","ezek","eze","ezk"]], [27, ["daniel","dan","da","dn"]], [28, ["hosea","hos","ho"]],
    [29, ["joel","joe","jl"]], [30, ["amos","amo","am"]], [31, ["obadiah","obad","oba","ob"]],
    [32, ["jonah","jon"]], [33, ["micah","mic","mi"]], [34, ["nahum","nah","na"]],
    [35, ["habakkuk","hab"]], [36, ["zephaniah","zeph","zep"]], [37, ["haggai","hag"]],
    [38, ["zechariah","zech","zec"]], [39, ["malachi","mal"]],
    [40, ["matthew","matt","mat","mt"]], [41, ["mark","mar","mrk","mk"]], [42, ["luke","luk","lk"]],
    [43, ["john","joh","jhn","jn"]], [44, ["acts","act","ac"]], [45, ["romans","rom","ro","rm"]],
    [46, ["1 corinthians","1corinthians","1cor","1co","1 cor","1 co"]], [47, ["2 corinthians","2corinthians","2cor","2co","2 cor","2 co"]],
    [48, ["galatians","gal","ga"]], [49, ["ephesians","eph"]], [50, ["philippians","phil","php","phi"]],
    [51, ["colossians","col"]],
    [52, ["1 thessalonians","1thessalonians","1thess","1th","1 thess","1 th"]], [53, ["2 thessalonians","2thessalonians","2thess","2th","2 thess","2 th"]],
    [54, ["1 timothy","1timothy","1tim","1ti","1 tim","1 ti"]], [55, ["2 timothy","2timothy","2tim","2ti","2 tim","2 ti"]],
    [56, ["titus","tit"]], [57, ["philemon","phlm","phm"]], [58, ["hebrews","heb"]],
    [59, ["james","jas","jam"]], [60, ["1 peter","1peter","1pet","1pe","1pt","1 pet","1 pe"]], [61, ["2 peter","2peter","2pet","2pe","2pt","2 pet","2 pe"]],
    [62, ["1 john","1john","1jn","1jo","1 jn","1 jo"]], [63, ["2 john","2john","2jn","2jo","2 jn","2 jo"]], [64, ["3 john","3john","3jn","3jo","3 jn","3 jo"]],
    [65, ["jude","jud"]], [66, ["revelation","revelations","rev","re"]],
    [90, ["jubilees","jub"]], [91, ["1 enoch","1enoch","enoch"]]
  ];

  var BOOK_NUM_BY_ALIAS = {};
  for (var bi = 0; bi < BIBLE_BOOKS.length; bi++) {
    var bnum = BIBLE_BOOKS[bi][0];
    var aliases = BIBLE_BOOKS[bi][1];
    for (var ai = 0; ai < aliases.length; ai++) {
      BOOK_NUM_BY_ALIAS[aliases[ai]] = bnum;
    }
  }

  function getSelectedTranslation() {
    try {
      var saved = localStorage.getItem("ew.bible");
      if (saved && BIBLE_TRANSLATIONS.some(function (t) { return t.id === saved; })) return saved;
    } catch (e) {}
    return scriptureTr || "NKJV";
  }

  function setSelectedTranslation(trId) {
    try { localStorage.setItem("ew.bible", trId); } catch (e) {}
  }

  function translationSlug(trId) {
    for (var i = 0; i < BIBLE_TRANSLATIONS.length; i++) {
      if (BIBLE_TRANSLATIONS[i].id === trId) return BIBLE_TRANSLATIONS[i].slug || BIBLE_TRANSLATIONS[i].id;
    }
    return "NKJV";
  }

  function parseBibleRef(raw) {
    var s = String(raw || "").trim().replace(/[–—]/g, "-");
    var m = s.match(/^((?:[1-3]\s*)?[A-Za-z][A-Za-z.\s]*?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*-\s*(?:(\d{1,3})\s*:\s*)?(\d{1,3}))?)?$/);
    if (!m) return null;
    var bookKey = m[1].replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
    var bookNum = BOOK_NUM_BY_ALIAS[bookKey];
    if (!bookNum) return null;
    var ch1 = parseInt(m[2], 10);
    var vs1 = m[3] ? parseInt(m[3], 10) : 1;
    var ch2 = m[4] ? parseInt(m[4], 10) : ch1;
    var vs2 = m[5] ? parseInt(m[5], 10) : (m[3] ? vs1 : 999);
    return { book: bookNum, ch1: ch1, vs1: vs1, ch2: ch2, vs2: vs2 };
  }

  function addYahwehNotesIfNkjv(html, trId) {
    if (trId !== "NKJV") return html;
    return String(html || "").replace(/(LORD|GOD)(?!\s*\[Yahweh\])/g, "$1 [Yahweh]");
  }

  function fetchChapterRows(slug, book, ch) {
    var localUrl = "/bible?tr=" + encodeURIComponent(slug) + "&book=" + book + "&chapter=" + ch;
    var remoteUrl = "https://bolls.life/get-text/" + encodeURIComponent(slug) + "/" + book + "/" + ch + "/";
    return fetch(localUrl)
      .then(function (r) {
        if (!r.ok) throw new Error("local");
        return r.json();
      })
      .catch(function () {
        return fetch(remoteUrl).then(function (r) {
          if (!r.ok) throw new Error("remote");
          return r.json();
        });
      });
  }

  function fetchLiveVerseHtml(refText, trId) {
    var parsed = parseBibleRef(refText);
    if (!parsed) return Promise.resolve(null);
    var slug = translationSlug(trId);
    var jobs = [];
    for (var ch = parsed.ch1; ch <= parsed.ch2; ch++) {
      jobs.push(fetchChapterRows(slug, parsed.book, ch));
    }
    return Promise.all(jobs).then(function (chapters) {
      var lines = [];
      for (var i = 0; i < chapters.length; i++) {
        var ch = parsed.ch1 + i;
        var rows = Array.isArray(chapters[i]) ? chapters[i] : [];
        for (var j = 0; j < rows.length; j++) {
          var row = rows[j];
          var vnum = Number(row.verse);
          var fromV = (ch === parsed.ch1) ? parsed.vs1 : 1;
          var toV = (ch === parsed.ch2) ? parsed.vs2 : 999;
          if (vnum >= fromV && vnum <= toV) {
            var txt = addYahwehNotesIfNkjv(String(row.text || "").trim(), trId);
            lines.push('<span class="b-vnum">' + vnum + "</span>" + withEwNotes(txt));
          }
        }
      }
      if (!lines.length) return null;
      return lines.join("<br>");
    });
  }

  var BIBLE_BOOK_CHAPTERS = [
    0,
    50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,
    28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22
  ];

  function fetchLiveChapterHtml(refText, trId, overrideCh) {
    var parsed = parseBibleRef(refText);
    if (!parsed) return Promise.resolve(null);
    var slug = translationSlug(trId);
    var targetCh = (overrideCh != null && overrideCh >= 1) ? overrideCh : parsed.ch1;
    var isOrigCh = (targetCh === parsed.ch1);
    var hlFrom = parsed.vs1 || 1;
    var hlTo = (parsed.ch2 === parsed.ch1) ? (parsed.vs2 || hlFrom) : 999;
    return fetchChapterRows(slug, parsed.book, targetCh).then(function (rows) {
      rows = Array.isArray(rows) ? rows : [];
      var lines = [];
      for (var j = 0; j < rows.length; j++) {
        var row = rows[j];
        var vnum = Number(row.verse);
        var txt = addYahwehNotesIfNkjv(String(row.text || "").trim(), trId);
        var isHl = isOrigCh && (vnum >= hlFrom && vnum <= hlTo);
        lines.push(
          '<span class="b-verse-line' + (isHl ? " b-verse-hl" : "") + '" data-verse="' + vnum + '">' +
          '<span class="b-vnum">' + vnum + "</span>" + withEwNotes(txt) +
          "</span>"
        );
      }
      if (!lines.length) return null;
      return lines.join("");
    });
  }

  function renderChapterIntoBox(refText, trId, boxEl, overrideCh) {
    if (!boxEl) return;
    boxEl.scrollTop = 0;
    boxEl.textContent = "Loading " + trId + " chapter…";
    fetchLiveChapterHtml(refText, trId, overrideCh)
      .then(function (html) {
        if (!boxEl.isConnected) return;
        boxEl.innerHTML = html || "Chapter text not available.";
        requestAnimationFrame(function () {
          var hl = boxEl.querySelectorAll(".b-verse-hl");
          if (hl.length) {
            var first = hl[0];
            var last = hl[hl.length - 1];
            var mid = (first.offsetTop + (last.offsetTop + last.offsetHeight)) / 2;
            boxEl.scrollTop = Math.max(0, mid - boxEl.clientHeight / 2);
          }
        });
      })
      .catch(function () {
        if (!boxEl.isConnected) return;
        boxEl.textContent = "Unable to load " + trId + " chapter.";
      });
  }

  function buildVersionSelectHtml(selectedTr) {
    var opts = "";
    for (var i = 0; i < BIBLE_TRANSLATIONS.length; i++) {
      var t = BIBLE_TRANSLATIONS[i];
      opts += '<option value="' + escHtml(t.id) + '"' + (t.id === selectedTr ? " selected" : "") + ' title="' + escHtml(t.full) + '">' + escHtml(t.label) + "</option>";
    }
    return '<select class="b-tr-sel" id="b-tr-sel" aria-label="Bible version">' + opts + "</select>";
  }

  function renderVerseIntoBox(refText, trId, boxEl) {
    if (!boxEl) return;
    if (trId === (scriptureTr || "NKJV")) {
      var cached = formatVerseHtml(refText);
      if (cached) {
        boxEl.innerHTML = cached.html;
        return;
      }
    }
    boxEl.textContent = "Loading " + trId + " verse…";
    fetchLiveVerseHtml(refText, trId)
      .then(function (html) {
        if (!boxEl.isConnected) return;
        boxEl.innerHTML = html || "Verse text not available.";
      })
      .catch(function () {
        if (!boxEl.isConnected) return;
        if (trId === "ESV" && isDeu328Cite(refText)) {
          var wantsV9 = /32:8\s*[-\u2013\u2014]\s*9\b/.test(String(refText || ""));
          var v8 = '<span class="v-num">8</span> When the Most High gave to the nations their inheritance, when he divided mankind, he fixed the borders of the peoples according to the number of the sons of God.';
          var v9 = ' <span class="v-num">9</span> But the LORD <span class="ew-note">[Yahweh]</span>\'s portion is his people, Jacob his allotted heritage.';
          boxEl.innerHTML = wantsV9 ? (v8 + v9) : v8;
          return;
        }
        boxEl.textContent = "Unable to load " + trId + " text.";
      });
  }

  function mergeScriptureList(data) {
    if (!data) return;
    if (data.translation) scriptureTr = String(data.translation);
    var list = data.verses || [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (v && v.reference) verseMap[normRef(v.reference)] = v;
    }
  }

  function loadScriptures(folder) {
    verseMap = {};
    scriptureTr = "NKJV";
    var t = Date.now();
    var siteUrl = "scriptures.json?t=" + t;
    var topicUrl = folder ? ("data/Topics/" + encodeURIComponent(folder) + "/scriptures.json?t=" + t) : null;
    return Promise.all([
      fetch(siteUrl, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      topicUrl ? fetch(topicUrl, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (res) {
      mergeScriptureList(res[0]);
      mergeScriptureList(res[1]);
    });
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

  function persistTopics(skipUndoPush) {
    if (!IS_DEVELOP || !rawTopicsList.length) return Promise.resolve();
    var curTopicsJson = JSON.stringify(rawTopicsList);
    var curRefsJson = JSON.stringify(rawRefsList || []);
    if (!lastCommittedRefsJson) lastCommittedRefsJson = curRefsJson;
    if (!skipUndoPush && lastCommittedTopicsJson && curTopicsJson !== lastCommittedTopicsJson) {
      undoStack.push({
        json: lastCommittedTopicsJson,
        refsJson: lastCommittedRefsJson,
        focusId: focusedNode ? focusedNode.id : null,
        mode: orbitMode || "topics",
        selId: selectedDescNodeId || null
      });
      if (undoStack.length > UNDO_MAX) undoStack.shift();
      lastCommittedTopicsJson = curTopicsJson;
      renderDevTools();
    } else {
      lastCommittedTopicsJson = curTopicsJson;
    }
    var payload = JSON.stringify({ topics: rawTopicsList });
    function sendOnce() {
      return fetch("/dotl/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r;
      });
    }
    return sendOnce().catch(function () {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(sendOnce().catch(function (err) { console.error("persistTopics failed:", err); })); }, 500);
      });
    });
  }

  function reorderChildrenAndSave(parentNode, fromIdx, toIdx) {
    if (!parentNode || !parentNode.children || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= parentNode.children.length || toIdx >= parentNode.children.length) return;
    var moved = parentNode.children.splice(fromIdx, 1)[0];
    parentNode.children.splice(toIdx, 0, moved);



    var idSet = {};
    function collectIds(n, out) {
      out.push(String(n.id));
      idSet[String(n.id)] = true;
      for (var k = 0; k < n.children.length; k++) collectIds(n.children[k], out);
    }
    var orderedIds = [];
    for (var i = 0; i < parentNode.children.length; i++) {
      collectIds(parentNode.children[i], orderedIds);
    }
    var rowById = {};
    var slots = [];
    for (var r = 0; r < rawTopicsList.length; r++) {
      var rid = String(rawTopicsList[r].id);
      if (idSet[rid]) {
        rowById[rid] = rawTopicsList[r];
        slots.push(r);
      }
    }
    if (slots.length === orderedIds.length) {
      for (var s = 0; s < slots.length; s++) {
        var rowObj = rowById[orderedIds[s]];
        if (rowObj) rawTopicsList[slots[s]] = rowObj;
      }
      for (var q = 0; q < rawTopicsList.length; q++) {
        rawTopicsList[q].seq = q + 1;
      }
      persistTopics();
    }
  }

  function renderNav() {
    if (!focusedNode || !rootNode) {
      navEl.hidden = true;
      navEl.innerHTML = "";
      return;
    }
    var chain = ancestorsOf(focusedNode);

    var LEVEL_RAMP = [
      ["#FFFFFF", "#FDE2E2"],
      ["#FDE2E2", "#FFEDD5"],
      ["#FFEDD5", "#FEF9C3"],
      ["#FEF9C3", "#DCFCE7"],
      ["#DCFCE7", "#F3E8FF"],
      ["#F3E8FF", "#FCE7F3"],
      ["#FCE7F3", "#FDE2E2"]
    ];
    var html = '<div class="b-nav-head">Levels</div><div class="b-steps">';
    for (var i = 0; i < chain.length; i++) {
      var n = chain[i];
      var isCur = (n.id === focusedNode.id);
      var lvIdx = Math.max(0, Math.min(LEVEL_RAMP.length - 1, Number(n.level) || 0));
      var ramp = LEVEL_RAMP[lvIdx];
      html +=
        '<button type="button" class="b-step' + (isCur ? " current" : "") + '"' +
        ' data-jump="' + escHtml(n.id) + '"' +
        ' title="' + escHtml(n.title) + '"' +
        ' style="--step-color:' + n.style.color + ";--step-top:" + ramp[0] + ";--step-bot:" + ramp[1] + ';">' +
        (n.level !== null && n.level !== undefined ? '<span class="b-step-num">' + n.level + "</span>" : "") +
        '<span class="b-step-title">' + escHtml(n.title) + "</span>" +
        "</button>";
    }
    html += "</div>";
    navEl.innerHTML = html;
    navEl.hidden = false;
    function maxAdditionalFocusableDepth(node) {
      if (!node || !node.children || !node.children.length) return 0;
      var best = 0;
      for (var k = 0; k < node.children.length; k++) {
        var child = node.children[k];
        if (child && child.children && child.children.length > 0) {
          var d = 1 + maxAdditionalFocusableDepth(child);
          if (d > best) best = d;
        }
      }
      return best;
    }
    var maxRows = (chain.length <= 1)
      ? 2
      : (chain.length + maxAdditionalFocusableDepth(focusedNode));
    var firstStep = navEl.querySelector(".b-step");
    var headEl = navEl.querySelector(".b-nav-head");
    var rowH = firstStep ? firstStep.getBoundingClientRect().height : 24;
    var headH = headEl ? headEl.getBoundingClientRect().height : 14;
    var targetH = Math.ceil(headH + 2 + 18 + 2 + maxRows * rowH);
    navEl.style.height = targetH + "px";
    navEl.style.minHeight = targetH + "px";
    navEl.style.maxHeight = targetH + "px";
  }

  function renderModeBar() {
    if (modeBarEl) {
      modeBarEl.hidden = true;
      modeBarEl.innerHTML = "";
    }
    renderDevTools();
  }

  function syncToolbarVisibility() {
    if (!toolbarEl) return;
    var showMode = modeBarEl && !modeBarEl.hidden;
    var showDev = devToolsEl && !devToolsEl.hidden;
    toolbarEl.hidden = !(showMode || showDev);
  }

  function getHostHeaderActionsEl() {
    try {
      if (window.parent && window.parent !== window && window.parent.document) {
        return window.parent.document.getElementById("sb-header-actions");
      }
    } catch (e) {}
    return null;
  }

  function performUndo() {
    if (!IS_DEVELOP || !undoStack.length) return;
    var snap = undoStack.pop();
    if (!snap) return;
    var topicsChanged = false, refsChanged = false;
    if (snap.json) {
      try {
        rawTopicsList = JSON.parse(snap.json);
        lastCommittedTopicsJson = snap.json;
        topicsChanged = true;
      } catch (e) {}
    }
    if (snap.refsJson) {
      try {
        var parsedRefs = JSON.parse(snap.refsJson);
        if (Array.isArray(parsedRefs) && !(parsedRefs.length === 0 && (rawRefsList || []).length > 5)) {
          rawRefsList = parsedRefs;
          lastCommittedRefsJson = snap.refsJson;
          refsChanged = true;
        }
      } catch (e) {}
    }
    newlyAddedTopicId = null;
    selectedDescNodeId = snap.selId || null;
    rebuildAfterDataChange(snap.focusId, snap.mode || "topics");
    if (selectedDescNodeId && nodeById[String(selectedDescNodeId)]) {
      openDescPanel(nodeById[String(selectedDescNodeId)]);
    }
    if (topicsChanged) persistTopics(true);
    if (refsChanged) persistTopicRefs(true);
    renderDevTools();
  }

  function renderDevTools() {
    var hostEl = getHostHeaderActionsEl();
    var targetEl = hostEl || devToolsEl;
    if (!targetEl) return;
    if (hostEl && devToolsEl) {
      devToolsEl.hidden = true;
      devToolsEl.innerHTML = "";
    }
    if (!focusedNode) {
      targetEl.innerHTML = "";
      if (!hostEl) targetEl.hidden = true;
      syncToolbarVisibility();
      return;
    }
    var fsLabel = col2FillScreen ? "Normal size" : "Fill screen";
    var html =
      '<button type="button" class="b-tool-btn' + (col2FillScreen ? " active" : "") + '" id="b-fill-screen-btn" title="' + fsLabel + '" aria-label="' + fsLabel + '" aria-pressed="' + (col2FillScreen ? "true" : "false") + '">' +
        getFillScreenIconSvg(col2FillScreen) +
      "</button>";
    if (IS_DEVELOP) {
      var canUndo = undoStack.length > 0;
      var undoTitle = canUndo ? ("Undo last change (" + undoStack.length + ")") : "Nothing to undo";
      html +=
        '<button type="button" class="b-tool-btn" id="b-undo-btn" title="' + undoTitle + '" aria-label="Undo"' + (canUndo ? "" : " disabled") + '>' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<path d="M9 14L4 9l5-5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"></path>' +
            '<path d="M20 20v-7a4 4 0 0 0-4-4H4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"></path>' +
          "</svg>" +
        "</button>";
      var showSeq = (orbitMode === "topics" && focusedNode.children && focusedNode.children.length >= 2);
      if (showSeq) {
        var seqOn = !!focusedNode.sequence;
        html +=
          '<button type="button" class="b-tool-btn' + (seqOn ? " active" : "") + '" id="b-seq-toggle" title="Sequence" aria-label="Sequence" aria-pressed="' + (seqOn ? "true" : "false") + '">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
              '<path d="M 12.40 4.60 A 7.2 7.2 0 1 1 7.97 17.47" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"></path>' +
              '<polygon points="4.48,12.84 4.85,20.32 11.56,15.27" fill="currentColor"></polygon>' +
            "</svg>" +
          "</button>";
      }
    }
    targetEl.innerHTML = html;
    if (!hostEl) targetEl.hidden = false;
    syncToolbarVisibility();
    var fsBtn = targetEl.querySelector("#b-fill-screen-btn");
    if (fsBtn) {
      fsBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        toggleFillScreen();
      });
    }
    var undoBtn = targetEl.querySelector("#b-undo-btn");
    if (undoBtn) {
      undoBtn.addEventListener("click", function () { performUndo(); });
    }
    var seqBtn = targetEl.querySelector("#b-seq-toggle");
    if (seqBtn) {
      seqBtn.addEventListener("click", function () {
        focusedNode.sequence = !focusedNode.sequence;
        if (!focusedNode.isTopicsHome) {
          for (var i = 0; i < rawTopicsList.length; i++) {
            if (String(rawTopicsList[i].id) === String(focusedNode.id)) {
              if (focusedNode.sequence) rawTopicsList[i].sequence = true;
              else delete rawTopicsList[i].sequence;
              break;
            }
          }
          persistTopics();
        }
        renderDevTools();
        renderStage();
      });
    }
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
    openSpeechKey = "topic:" + node.id;
    highlightActiveBubble(anchorEl);
    resetActionButtons();
    if (speechActionsEl) speechActionsEl.hidden = false;

    var titleText = String(node.title || "").trim();
    var descPlain = stripHtml(node.description || "");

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
      bodyHtml += '<div class="b-desc-empty">No description yet for this bubble.</div>';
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
      bodyHtml += '<div class="b-refs-empty">No Bible references attached directly to this bubble.</div>';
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
    var directRef = String(refObj.ref || "").trim();
    if (directRef && typeof window.ewOpenPopup === "function") {
      closeSpeechBubble();
      highlightActiveBubble(anchorEl);
      window.ewOpenPopup(directRef);
      return;
    }
    openSpeechKey = "ref:" + refIdx;
    highlightActiveBubble(anchorEl);
    resetActionButtons();

    var refText = String(refObj.ref || "").trim();
    var refDesc = String(refObj.description || "").trim();
    var otList = getOtQuotes(refObj);
    var activeTr = getSelectedTranslation();
    var v = (activeTr === (scriptureTr || "NKJV")) ? formatVerseHtml(refText) : null;

    speechEl.style.setProperty("--pop-color", "#005eb8");

    speechHeadEl.innerHTML =
      '<div class="b-speech-meta">' +
        (focusedNode ? '<span class="b-sec-label">' + escHtml(focusedNode.title) + "</span>" : "") +
      "</div>" +
      '<div class="b-speech-title-row">' +
        '<h2 class="b-speech-title">📖 ' + escHtml(v ? v.reference : refText) + "</h2>" +
        buildVersionSelectHtml(activeTr) +
      "</div>";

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

    if (speechActionsEl) {
      speechActionsEl.hidden = (otBtnEl.hidden && fullChapBtnEl.hidden && exploreBtnEl.hidden && fanRefsBtnEl.hidden);
    }

    var bodyHtml = '<div class="b-verse-box" id="b-live-verse"></div>';
    if (refDesc) {
      bodyHtml += '<div class="b-desc">' + withEwNotes(refDesc) + "</div>";
    }
    speechBodyEl.innerHTML = bodyHtml;
    speechBodyEl.scrollTop = 0;

    var liveBox = document.getElementById("b-live-verse");
    renderVerseIntoBox(refText, activeTr, liveBox);

    var trSel = document.getElementById("b-tr-sel");
    if (trSel) {
      trSel.addEventListener("change", function () {
        var nextTr = trSel.value;
        setSelectedTranslation(nextTr);
        renderVerseIntoBox(refText, nextTr, liveBox);
      });
    }

    scrimEl.hidden = false;
    speechEl.hidden = false;
    positionSpeechBubble(anchorEl);
  }

  function openOtSpeechBubble(otObj, otIdx, parentRefObj, anchorEl) {
    if (!otObj) return;
    var directOtRef = String(otObj.ref || "").trim();
    if (directOtRef && typeof window.ewOpenPopup === "function") {
      closeSpeechBubble();
      highlightActiveBubble(anchorEl);
      window.ewOpenPopup(directOtRef);
      return;
    }
    openSpeechKey = "ot:" + otIdx;
    highlightActiveBubble(anchorEl);
    resetActionButtons();

    var otRefText = String(otObj.ref || "").trim();
    var otDesc = String(otObj.description || "").trim();
    var activeTr = getSelectedTranslation();
    var v = (activeTr === (scriptureTr || "NKJV")) ? formatVerseHtml(otRefText) : null;

    speechEl.style.setProperty("--pop-color", "#b45309");

    speechHeadEl.innerHTML =
      '<div class="b-speech-meta">' +
        '<span class="b-pill">OT Context</span>' +
        (parentRefObj ? '<span class="b-sec-label">Quoted in ' + escHtml(parentRefObj.ref) + "</span>" : "") +
      "</div>" +
      '<div class="b-speech-title-row">' +
        '<h2 class="b-speech-title">📜 ' + escHtml(v ? v.reference : otRefText) + "</h2>" +
        buildVersionSelectHtml(activeTr) +
      "</div>";

    if (typeof window.ewOpenPopup === "function") {
      fullChapBtnEl.hidden = false;
      fullChapBtnEl.onclick = function () {
        window.ewOpenPopup(otRefText);
      };
    }

    if (speechActionsEl) {
      speechActionsEl.hidden = (otBtnEl.hidden && fullChapBtnEl.hidden && exploreBtnEl.hidden && fanRefsBtnEl.hidden);
    }

    var bodyHtml = '<div class="b-verse-box ot-box" id="b-live-verse"></div>';
    if (otDesc) {
      bodyHtml += '<div class="b-desc">' + withEwNotes(otDesc) + "</div>";
    }
    speechBodyEl.innerHTML = bodyHtml;
    speechBodyEl.scrollTop = 0;

    var liveBox = document.getElementById("b-live-verse");
    renderVerseIntoBox(otRefText, activeTr, liveBox);

    var trSel = document.getElementById("b-tr-sel");
    if (trSel) {
      trSel.addEventListener("change", function () {
        var nextTr = trSel.value;
        setSelectedTranslation(nextTr);
        renderVerseIntoBox(otRefText, nextTr, liveBox);
      });
    }

    scrimEl.hidden = false;
    speechEl.hidden = false;
    positionSpeechBubble(anchorEl);
  }


  function sanitizeInlineDescHtml(html) {
    var tmp = document.createElement("div");
    tmp.innerHTML = String(html || "");
    var allowed = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1 };
    function walk(node) {
      var out = "";
      for (var i = 0; i < node.childNodes.length; i++) {
        var ch = node.childNodes[i];
        if (ch.nodeType === 3) {
          out += escHtml(ch.nodeValue || "");
        } else if (ch.nodeType === 1) {
          var tag = ch.tagName.toUpperCase();
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME" || tag === "OBJECT") continue;
          if (tag === "BR") {
            out += "<br>";
          } else if (allowed[tag]) {
            var t = tag.toLowerCase();
            out += "<" + t + ">" + walk(ch) + "</" + t + ">";
          } else {
            out += walk(ch);
          }
        }
      }
      return out;
    }
    return walk(tmp);
  }

  function formatDescriptionHtml(raw) {
    var txt = String(raw || "").trim();
    if (!txt) return '<p class="b-desc-empty">No description yet.</p>';
    var norm = txt
      .replace(/\r\n?/g, "\n")
      .replace(/<\/div>\s*<div[^>]*>/gi, "\n\n")
      .replace(/<\/?div[^>]*>/gi, "\n")
      .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
      .replace(/<\/?p[^>]*>/gi, "\n\n");
    var paras = norm.split(/\n\s*\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    var out = [];
    for (var i = 0; i < paras.length; i++) {
      var seg = sanitizeInlineDescHtml(paras[i]).replace(/\n/g, "<br>").replace(/^(<br>)+|(<br>)+$/g, "").trim();
      if (seg) out.push("<p>" + seg + "</p>");
    }
    if (!out.length) return '<p class="b-desc-empty">No description yet.</p>';
    return out.join("");
  }

  function syncSelectedHighlight() {
    var allNodes = canvasEl.querySelectorAll(".b-node");
    for (var i = 0; i < allNodes.length; i++) {
      var k = allNodes[i].getAttribute("data-speech-key");
      if (selectedDescNodeId && k === ("topic:" + selectedDescNodeId)) {
        allNodes[i].classList.add("b-selected");
      } else {
        allNodes[i].classList.remove("b-selected");
      }
    }
  }

  var currentCol4Cite = "";
  var currentCol4Desc = "";
  var col4ChapterMode = false;
  var col4ChapterNum = null;
  var col4ManualTr = null;
  function isDeu328Cite(cite) {
    return /^Deu(?:t)?\.?\s*32:8\b/i.test(String(cite || "").trim());
  }

  function renderCurrentCol4() {
    var col4Cite = document.getElementById("b-col4-cite");
    var col4Text = document.getElementById("b-col4-text");
    var chapBtn = document.getElementById("b-col4-chap-btn");
    var verSel = document.getElementById("b-col4-ver-sel");
    if (!currentCol4Cite || !col4Text) return;
    var defaultTr = getSelectedTranslation();
    var isDeu328 = isDeu328Cite(currentCol4Cite);
    var activeTr = col4ManualTr || ((isDeu328 && defaultTr === "NKJV") ? "ESV" : defaultTr);
    if (verSel) verSel.value = activeTr;
    if (chapBtn) chapBtn.textContent = col4ChapterMode ? "Bible reference" : "Chapter";
    if (col4ChapterMode) {
      var parsed = parseBibleRef(currentCol4Cite);
      var origCh = parsed ? parsed.ch1 : 1;
      var maxCh = (parsed && BIBLE_BOOK_CHAPTERS[parsed.book]) ? BIBLE_BOOK_CHAPTERS[parsed.book] : 150;
      var viewCh = (col4ChapterNum != null) ? Math.max(1, Math.min(maxCh, col4ChapterNum)) : origCh;
      col4ChapterNum = viewCh;
      var chapLabel = currentCol4Cite.replace(/:.*$/, "").trim();
      var bookPart = chapLabel.replace(/\s+\d+\s*$/, "").trim();
      if (col4Cite) {
        col4Cite.innerHTML =
          escHtml(bookPart) +
          '<span class="b-chap-nav">' +
            '<button type="button" class="b-chap-arrow" id="b-chap-prev" title="Previous chapter" aria-label="Previous chapter"' + (viewCh <= 1 ? " disabled" : "") + ">&lt;</button>" +
            '<span class="b-chap-num">' + viewCh + "</span>" +
            '<button type="button" class="b-chap-arrow" id="b-chap-next" title="Next chapter" aria-label="Next chapter"' + (viewCh >= maxCh ? " disabled" : "") + ">&gt;</button>" +
          "</span>";
        var prevBtn = document.getElementById("b-chap-prev");
        var nextBtn = document.getElementById("b-chap-next");
        if (prevBtn) prevBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (col4ChapterNum > 1) { col4ChapterNum--; renderCurrentCol4(); }
        });
        if (nextBtn) nextBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (col4ChapterNum < maxCh) { col4ChapterNum++; renderCurrentCol4(); }
        });
      }
      renderChapterIntoBox(currentCol4Cite, activeTr, col4Text, viewCh);
    } else {
      col4ChapterNum = null;
      if (col4Cite) col4Cite.textContent = currentCol4Cite + ((isDeu328 && activeTr === "ESV") ? " (ESV)" : "");
      renderVerseIntoBox(currentCol4Cite, activeTr, col4Text);
    }
  }

  function initCol4Controls() {
    var sel = document.getElementById("b-col4-ver-sel");
    if (sel && !sel._ewWired) {
      sel._ewWired = true;
      sel.innerHTML = BIBLE_TRANSLATIONS.map(function (t) {
        return '<option value="' + escHtml(t.id) + '" title="' + escHtml(t.full) + '">' + escHtml(t.label) + '</option>';
      }).join("");
      sel.value = getSelectedTranslation();
      sel.addEventListener("change", function () {
        var nextTr = sel.value || "NKJV";
        col4ManualTr = nextTr;
        if (!isDeu328Cite(currentCol4Cite)) setSelectedTranslation(nextTr);
        renderCurrentCol4();
      });
    }
    var chapBtn = document.getElementById("b-col4-chap-btn");
    if (chapBtn && !chapBtn._ewWired) {
      chapBtn._ewWired = true;
      chapBtn.addEventListener("click", function () {
        col4ChapterMode = !col4ChapterMode;
        renderCurrentCol4();
      });
    }
  }

  var currentDescNode = null;
  var isEditingCol1Desc = false;
  var isEditingCol3Ref = false;
  var activeCol3RefFinish = null;
  var currentCol4RefObj = null;
  var currentCol4Node = null;
  var isEditingCol4RefDesc = false;
  var activeCol4RefDescFinish = null;

  function renderCol4RefDescDisplay(col4RefDesc) {
    if (!col4RefDesc) return;
    var canEdit = !!(IS_DEVELOP && currentCol4RefObj && !(currentCol4Node && currentCol4Node.isTopicsHome));
    col4RefDesc.classList.remove("is-editing");
    col4RefDesc.classList.toggle("is-editable", canEdit);
    if (canEdit) {
      col4RefDesc.title = "Click to edit description";
      var rawDesc = String(currentCol4Desc || "").trim();
      col4RefDesc.innerHTML = rawDesc
        ? formatDescriptionHtml(currentCol4Desc)
        : '<span class="b-col4-refdesc-empty">Click to add description...</span>';
      if (!col4RefDesc.__bub016Bound) {
        col4RefDesc.__bub016Bound = true;
        col4RefDesc.addEventListener("mousedown", function (ev) {
          if (ev.button !== 0) return;
          if (!IS_DEVELOP || isEditingCol4RefDesc || !currentCol4RefObj) return;
          ev.preventDefault();
          ev.stopPropagation();
          startCol4RefDescEdit(true);
        });
        col4RefDesc.addEventListener("click", function (ev) {
          if (!IS_DEVELOP || isEditingCol4RefDesc || !currentCol4RefObj) return;
          ev.stopPropagation();
          startCol4RefDescEdit(true);
        });
      }
    } else {
      col4RefDesc.removeAttribute("title");
      col4RefDesc.innerHTML = formatDescriptionHtml(currentCol4Desc);
    }
  }

  function startCol4RefDescEdit(fromPointer) {
    if (!IS_DEVELOP || !currentCol4RefObj || isEditingCol4RefDesc) return;
    var col4RefDesc = document.getElementById("b-col4-refdesc");
    if (!col4RefDesc) return;
    var refObj = currentCol4RefObj;
    var node = currentCol4Node;
    var oldPlain = htmlDescToPlain(refObj.description || "");
    var refCite = String(refObj.ref || "").trim();

    isEditingCol4RefDesc = true;
    col4RefDesc.classList.add("is-editing");
    col4RefDesc.innerHTML = "";

    var ta = document.createElement("textarea");
    ta.className = "b-col1-desc-editor";
    ta.setAttribute("aria-label", "Edit Bible reference description");
    ta.placeholder = "Enter description...";
    ta.value = oldPlain;

    var actions = document.createElement("div");
    actions.className = "b-col1-desc-edit-actions";

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "b-col1-desc-edit-btn";
    cancelBtn.textContent = "Cancel";

    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "b-col1-desc-edit-btn primary";
    saveBtn.textContent = "Save";

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    col4RefDesc.appendChild(ta);
    col4RefDesc.appendChild(actions);

    var finished = false;
    function finish(mode) {
      if (finished) return;
      finished = true;
      isEditingCol4RefDesc = false;
      if (activeCol4RefDescFinish === finish) activeCol4RefDescFinish = null;
      col4RefDesc.classList.remove("is-editing");

      var nextText = String(ta.value || "").replace(/\r\n/g, "\n").trim();
      var doSave = (mode === true) || (mode === "blur" && nextText !== oldPlain);
      if (doSave) {
        refObj.description = nextText;
        var matchedRaw = false;
        for (var i = 0; i < rawRefsList.length; i++) {
          if (rawRefsList[i] === refObj) {
            rawRefsList[i].description = nextText;
            matchedRaw = true;
            break;
          }
        }
        if (!matchedRaw && node) {
          for (var j = 0; j < rawRefsList.length; j++) {
            var rr = rawRefsList[j];
            if (rr && String(rr.topic_id) === String(node.id) && String(rr.ref || "").trim() === refCite) {
              rr.description = nextText;
              break;
            }
          }
        }
        if (currentCol4RefObj === refObj) {
          currentCol4Desc = nextText;
        }
        persistTopicRefs();
      }
      if (currentCol4RefObj === refObj) {
        renderCol4RefDescDisplay(col4RefDesc);
      }
    }
    activeCol4RefDescFinish = finish;

    ["mousedown", "pointerdown", "touchstart"].forEach(function (evName) {
      cancelBtn.addEventListener(evName, function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      saveBtn.addEventListener(evName, function (ev) { ev.preventDefault(); ev.stopPropagation(); });
    });
    ["dblclick", "mouseup", "pointerup", "selectstart", "contextmenu"].forEach(function (evName) {
      cancelBtn.addEventListener(evName, function (ev) { ev.stopPropagation(); });
      saveBtn.addEventListener(evName, function (ev) { ev.stopPropagation(); });
      actions.addEventListener(evName, function (ev) { ev.stopPropagation(); });
    });
    ["click", "mousedown", "pointerdown", "touchstart"].forEach(function (evName) {
      actions.addEventListener(evName, function (ev) { ev.stopPropagation(); });
    });

    cancelBtn.addEventListener("touchend", function (ev) { ev.preventDefault(); ev.stopPropagation(); finish(false); });
    saveBtn.addEventListener("touchend", function (ev) { ev.preventDefault(); ev.stopPropagation(); finish(true); });
    cancelBtn.addEventListener("click", function (ev) { ev.stopPropagation(); finish(false); });
    saveBtn.addEventListener("click", function (ev) { ev.stopPropagation(); finish(true); });

    ["click", "dblclick", "mousedown", "pointerdown", "mouseup", "pointerup", "selectstart", "touchstart", "contextmenu"].forEach(function (evName) {
      ta.addEventListener(evName, function (ev) { ev.stopPropagation(); });
    });
    ta.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      }
    });
    ta.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement === ta) return;
        finish("blur");
      }, 0);
    });

    ta.focus();
    if (!fromPointer) {
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  function clearCol4Passage() {
    if (typeof activeCol4RefDescFinish === "function") {
      try { activeCol4RefDescFinish(false); } catch (e) {}
    }
    isEditingCol4RefDesc = false;
    activeCol4RefDescFinish = null;
    currentCol4RefObj = null;
    currentCol4Node = null;
    currentCol4Cite = "";
    currentCol4Desc = "";
    col4ChapterNum = null;
    var col4Panel = document.getElementById("b-col4-panel");
    var col4Cite = document.getElementById("b-col4-cite");
    var col4Text = document.getElementById("b-col4-text");
    var col4RefDesc = document.getElementById("b-col4-refdesc");
    var chapBtn = document.getElementById("b-col4-chap-btn");
    if (col4Cite) col4Cite.textContent = "";
    if (col4Text) col4Text.innerHTML = "";
    if (col4RefDesc) {
      col4RefDesc.innerHTML = "";
      col4RefDesc.classList.remove("is-editable", "is-editing");
      col4RefDesc.removeAttribute("title");
    }
    if (chapBtn) chapBtn.textContent = "Chapter";
    if (col4Panel) col4Panel.hidden = true;
  }

  function showCol4Passage(cite, activeBtn, refDescHtml) {
    var col4Panel = document.getElementById("b-col4-panel");
    var col4Cite = document.getElementById("b-col4-cite");
    var col4Text = document.getElementById("b-col4-text");
    var col4RefDesc = document.getElementById("b-col4-refdesc");
    if (!col4Panel || !col4Cite || !col4Text) return;
    if (typeof activeCol4RefDescFinish === "function") {
      try { activeCol4RefDescFinish("blur"); } catch (e) {}
    }
    initCol4Controls();
    currentCol4RefObj = (activeBtn && activeBtn.__col3Ref) ? activeBtn.__col3Ref : null;
    currentCol4Node = (activeBtn && activeBtn.__col3Node) ? activeBtn.__col3Node : currentDescNode;
    currentCol4Cite = cite;
    currentCol4Desc = currentCol4RefObj ? String(currentCol4RefObj.description || "") : String(refDescHtml || "");
    col4ChapterNum = null;
    col4ManualTr = null;
    var descRefsEl = document.getElementById("b-desc-refs");
    if (descRefsEl) {
      descRefsEl.querySelectorAll(".b-col3-ref-item").forEach(function (el) {
        el.classList.toggle("b-col3-ref-active", el === activeBtn);
      });
    }
    renderCol4RefDescDisplay(col4RefDesc);
    col4Panel.hidden = false;
    renderCurrentCol4();
  }

  function htmlDescToPlain(raw) {
    var s = String(raw || "");
    if (!s) return "";
    s = s.replace(/<\s*br\s*\/?>/gi, "\n")
         .replace(/<\/\s*(div|p|li|h[1-6])\s*>/gi, "\n")
         .replace(/<\s*(div|p|li)[^>]*>/gi, "");
    var tmp = document.createElement("div");
    tmp.innerHTML = s;
    return (tmp.textContent || tmp.innerText || "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function startCol1DescEdit(node, fromPointer) {
    if (!IS_DEVELOP || !node || node.isTopicsHome || isEditingCol1Desc) return;
    var c1B = document.getElementById("b-col1-desc-body");
    if (!c1B) return;
    isEditingCol1Desc = true;
    c1B.classList.add("is-editing");
    c1B.innerHTML = "";
    var ta = document.createElement("div");
    ta.className = "b-col1-desc-editor";
    ta.contentEditable = "true";
    ta.setAttribute("role", "textbox");
    ta.setAttribute("aria-multiline", "true");
    ta.setAttribute("aria-label", "Edit description");
    ta.setAttribute("data-placeholder", "Enter description...");
    ta.innerHTML = String(node.description || "").trim() ? formatDescriptionHtml(node.description) : "";
    var actions = document.createElement("div");
    actions.className = "b-col1-desc-edit-actions";
    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "b-col1-desc-edit-btn";
    cancelBtn.textContent = "Cancel";
    var saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "b-col1-desc-edit-btn primary";
    saveBtn.textContent = "Save";
    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    c1B.appendChild(ta);
    c1B.appendChild(actions);

    var finished = false;
    function finish(doSave) {
      if (finished) return;
      finished = true;
      isEditingCol1Desc = false;
      c1B.classList.remove("is-editing");
      if (doSave) {
        var nextText = (function (el) {
          var clone = el.cloneNode(true);
          clone.querySelectorAll("script,style,iframe,object").forEach(function (x) { x.remove(); });
          var rawHtml = String(clone.innerHTML || "").trim();
          if (!clone.textContent.trim()) return "";
          return rawHtml;
        })(ta);
        node.description = nextText;
        for (var i = 0; i < rawTopicsList.length; i++) {
          if (String(rawTopicsList[i].id) === String(node.id)) {
            rawTopicsList[i].description = nextText;
            break;
          }
        }
        persistTopics();
      }
      c1B.innerHTML = formatDescriptionHtml(node.description || "");
    }

    ["mousedown", "pointerdown", "touchstart"].forEach(function (evName) {
      cancelBtn.addEventListener(evName, function (ev) { ev.preventDefault(); ev.stopPropagation(); });
      saveBtn.addEventListener(evName, function (ev) { ev.preventDefault(); ev.stopPropagation(); });
    });
    cancelBtn.addEventListener("touchend", function (ev) { ev.preventDefault(); ev.stopPropagation(); finish(false); });
    saveBtn.addEventListener("touchend", function (ev) { ev.preventDefault(); ev.stopPropagation(); finish(true); });
    cancelBtn.addEventListener("click", function (ev) { ev.stopPropagation(); finish(false); });
    saveBtn.addEventListener("click", function (ev) { ev.stopPropagation(); finish(true); });
    ["click", "dblclick", "mousedown", "pointerdown", "mouseup", "pointerup", "selectstart", "touchstart", "contextmenu"].forEach(function (evName) {
      ta.addEventListener(evName, function (ev) { ev.stopPropagation(); });
    });
    ta.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      } else if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      }
    });
    ta.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement === ta) return;
        finish(true);
      }, 0);
    });
    ta.focus();
    if (!fromPointer) {
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  function closeDescPanel() {
    isEditingCol1Desc = false;
    if (typeof activeCol3RefFinish === "function") {
      try { activeCol3RefFinish(false); } catch (e) {}
    }
    isEditingCol3Ref = false;
    activeCol3RefFinish = null;
    currentDescNode = null;
    selectedDescNodeId = null;
    if (descPanelEl) descPanelEl.hidden = true;
    var descRefsEl = document.getElementById("b-desc-refs");
    if (descRefsEl) descRefsEl.innerHTML = "";
    clearCol4Passage();
    var c1T = document.getElementById("b-col1-desc-title");
    var c1B = document.getElementById("b-col1-desc-body");
    if (c1T) c1T.textContent = "";
    if (c1B) {
      c1B.innerHTML = "";
      c1B.classList.remove("is-editable", "is-editing");
      c1B.removeAttribute("title");
    }
    syncSelectedHighlight();
  }

  var selectedDescNode = null;
  var hoverPreviewNode = null;

  function renderDescAndRefs(node) {
    if (!node) return;
    closeSpeechBubble();
    var cleanTitle = String(node.title || "").replace(/\s*\n\s*/g, " ").trim();
    var cleanBodyHtml = formatDescriptionHtml(node.description || "");
    var c1T = document.getElementById("b-col1-desc-title");
    var c1B = document.getElementById("b-col1-desc-body");
    var descKind = node.isTopicsHome ? "home" : ((node.children && node.children.length > 0) ? "group" : "topic");
    if (c1T) {
      c1T.textContent = cleanTitle;
      c1T.setAttribute("data-desc-kind", descKind);
    }
    if (c1B) {
      c1B.setAttribute("data-desc-kind", descKind);
      c1B.innerHTML = cleanBodyHtml;
      var canEdit = !!(IS_DEVELOP && !node.isTopicsHome);
      c1B.classList.toggle("is-editable", canEdit);
      if (canEdit) {
        c1B.title = "Click to edit description";
        if (!c1B.__bub001Bound) {
          c1B.__bub001Bound = true;
          // BUB-011: Open on mousedown so even a direct double-click on a word lands its 2nd click on the textarea and selects the word natively in Safari/WebKit
          c1B.addEventListener("mousedown", function (ev) {
            if (ev.button !== 0) return;
            if (!IS_DEVELOP || isEditingCol1Desc || !currentDescNode || currentDescNode.isTopicsHome) return;
            ev.preventDefault();
            ev.stopPropagation();
            startCol1DescEdit(currentDescNode, true);
          });
          c1B.addEventListener("click", function (ev) {
            if (!IS_DEVELOP || isEditingCol1Desc || !currentDescNode || currentDescNode.isTopicsHome) return;
            ev.stopPropagation();
            startCol1DescEdit(currentDescNode, true);
          });
        }
      } else {
        c1B.removeAttribute("title");
      }
    }
    openCol3Refs(node);
  }

  function previewDescPanel(node) {
    if (!node) return;
    if (isEditingCol1Desc || isEditingCol3Ref || isEditingCol4RefDesc) return;
    hoverPreviewNode = node;
    renderDescAndRefs(node);
  }

  function restoreDescPanel() {
    if (isEditingCol1Desc || isEditingCol3Ref || isEditingCol4RefDesc) return;
    hoverPreviewNode = null;
    var target = (selectedDescNodeId && selectedDescNode && selectedDescNode.id === selectedDescNodeId)
      ? selectedDescNode
      : (currentDescNode || focusedNode);
    if (target) renderDescAndRefs(target);
  }

  function openDescPanel(node) {
    if (!node) return;
    if (isEditingCol1Desc || isEditingCol3Ref || isEditingCol4RefDesc) return;
    currentDescNode = node;
    selectedDescNode = node;
    selectedDescNodeId = node.id;
    hoverPreviewNode = null;
    renderDescAndRefs(node);
    syncSelectedHighlight();
  }

  function startCol3RefEdit(item, refObj, node, rDescRaw) {
    if (!IS_DEVELOP || !item || !refObj || !node || node.isTopicsHome) return;
    if (item.classList.contains("is-editing")) return;
    if (typeof activeCol3RefFinish === "function") {
      activeCol3RefFinish("blur");
    }
    var oldCite = String(refObj.ref || "").trim();
    isEditingCol3Ref = true;
    item.classList.add("is-editing", "b-col3-ref-active");
    item.innerHTML = "";

    var input = document.createElement("input");
    input.type = "text";
    input.className = "b-col3-ref-editor";
    input.setAttribute("aria-label", "Edit Bible reference");
    input.placeholder = "e.g. Lev 23:4-5";
    input.value = oldCite;

    item.appendChild(input);

    var finished = false;
    function finish(mode) {
      if (finished) return;
      var doSave = (mode === true || mode === "blur");
      var nextCite = String(input.value || "").trim();
      if (doSave) {
        if (!nextCite) {
          if (mode === true) {
            input.classList.add("is-invalid");
            input.setAttribute("aria-invalid", "true");
            input.focus();
            return;
          }
          doSave = false;
        } else if (nextCite === oldCite) {
          doSave = false;
        }
      }
      finished = true;
      isEditingCol3Ref = false;
      if (activeCol3RefFinish === finish) activeCol3RefFinish = null;
      item.classList.remove("is-editing");

      var finalCite = oldCite;
      if (doSave) {
        finalCite = nextCite;
        refObj.ref = nextCite;
        var matchedRaw = false;
        for (var i = 0; i < rawRefsList.length; i++) {
          if (rawRefsList[i] === refObj) {
            rawRefsList[i].ref = nextCite;
            matchedRaw = true;
            break;
          }
        }
        if (!matchedRaw) {
          for (var j = 0; j < rawRefsList.length; j++) {
            var rr = rawRefsList[j];
            if (rr && String(rr.topic_id) === String(node.id) && String(rr.ref || "").trim() === oldCite) {
              rr.ref = nextCite;
              break;
            }
          }
        }
        item.__col3Cite = nextCite;
        item.innerHTML = '<span class="b-col3-ref-cite">' + escHtml(nextCite) + "</span>";
        showCol4Passage(nextCite, item, String(refObj.description || ''));
        persistTopicRefs();
      } else {
        item.__col3Cite = finalCite;
        item.innerHTML = '<span class="b-col3-ref-cite">' + escHtml(finalCite) + "</span>";
      }
    }
    activeCol3RefFinish = finish;



    ["click", "dblclick", "mousedown", "pointerdown", "mouseup", "pointerup", "selectstart", "touchstart", "contextmenu"].forEach(function (evName) {
      input.addEventListener(evName, function (ev) { ev.stopPropagation(); });
    });
    input.addEventListener("input", function () {
      if (input.classList.contains("is-invalid") && String(input.value || "").trim()) {
        input.classList.remove("is-invalid");
        input.removeAttribute("aria-invalid");
      }
    });
    input.addEventListener("keydown", function (ev) {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      }
    });
    input.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement === input) return;
        finish("blur");
      }, 0);
    });

    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  function openCol3Refs(node) {
    if (!descPanelEl || !node) return;
    if (typeof activeCol3RefFinish === "function") {
      try { activeCol3RefFinish(false); } catch (e) {}
    }
    isEditingCol3Ref = false;
    activeCol3RefFinish = null;
    closeSpeechBubble();
    var descRefsEl = document.getElementById("b-desc-refs");
    if (!descRefsEl) return;
    descRefsEl.innerHTML = "";
    var refs = (node.refs && node.refs.length) ? node.refs : [];
    var firstItem = null;
    var firstCite = "";
    var firstDesc = "";
    var canEditRefs = !!(IS_DEVELOP && !node.isTopicsHome);
    for (var ri = 0; ri < refs.length; ri++) {
      (function (refObj) {
        var item = document.createElement("div");
        item.setAttribute("role", "button");
        item.tabIndex = 0;
        item.className = "b-col3-ref-item" + (canEditRefs ? " is-editable" : "");
        if (canEditRefs) item.title = "Click to view passage; double-click or right-click to edit";
        item.__col3Ref = refObj;
        item.__col3Node = node;
        var cite = String(refObj.ref || "").trim();
        var rDescRaw = String(refObj.description || "");
        item.__col3Cite = cite;
        item.innerHTML = '<span class="b-col3-ref-cite">' + escHtml(cite) + "</span>";
        var lastPointerType = "mouse";
        var lastTouchTs = 0;
        var wasActiveOnDown = false;
        item.addEventListener("pointerdown", function (ev) {
          lastPointerType = ev.pointerType || "mouse";
          if (lastPointerType === "touch") lastTouchTs = Date.now();
          wasActiveOnDown = item.classList.contains("b-col3-ref-active");
        });
        item.addEventListener("touchstart", function () {
          lastPointerType = "touch";
          lastTouchTs = Date.now();
          wasActiveOnDown = item.classList.contains("b-col3-ref-active");
        }, { passive: true });
        item.addEventListener("pointerenter", function (ev) {
          if (ev && ev.pointerType && ev.pointerType !== "mouse") return;
          if (Date.now() - lastTouchTs < 700) return;
          if (isEditingCol3Ref || isEditingCol4RefDesc) return;
          var curCite = String(refObj.ref || "").trim();
          var curDesc = String(refObj.description || "");
          if (item.classList.contains("b-col3-ref-active") && currentCol4Cite === curCite) return;
          showCol4Passage(curCite, item, curDesc);
        });
        var holdTimer = null;
        var holdTriggered = false;
        var holdStartX = 0, holdStartY = 0;
        function cancelCol3Hold() {
          if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        }
        if (canEditRefs) {
          item.addEventListener("mousedown", function (ev) {
            if (ev.button !== 0 || item.classList.contains("is-editing")) return;
            cancelCol3Hold();
            holdTriggered = false;
            holdStartX = ev.clientX;
            holdStartY = ev.clientY;
            holdTimer = setTimeout(function () {
              holdTimer = null;
              if (item.classList.contains("is-editing")) return;
              holdTriggered = true;
              startCol3RefEdit(item, refObj, node, String(refObj.description || ""));
            }, 450);
          });
          item.addEventListener("mousemove", function (ev) {
            if (!holdTimer) return;
            if (Math.abs(ev.clientX - holdStartX) > 6 || Math.abs(ev.clientY - holdStartY) > 6) cancelCol3Hold();
          });
          item.addEventListener("mouseup", cancelCol3Hold);
          item.addEventListener("mouseleave", cancelCol3Hold);
          item.addEventListener("contextmenu", cancelCol3Hold);
          item.addEventListener("touchstart", function (ev) {
            if (item.classList.contains("is-editing")) return;
            cancelCol3Hold();
            holdTriggered = false;
            var t = ev.touches && ev.touches[0];
            holdStartX = t ? t.clientX : 0;
            holdStartY = t ? t.clientY : 0;
            holdTimer = setTimeout(function () {
              holdTimer = null;
              if (item.classList.contains("is-editing")) return;
              holdTriggered = true;
              startCol3RefEdit(item, refObj, node, String(refObj.description || ""));
            }, 450);
          }, { passive: true });
          item.addEventListener("touchmove", function (ev) {
            if (!holdTimer) return;
            var t = ev.touches && ev.touches[0];
            if (t && (Math.abs(t.clientX - holdStartX) > 6 || Math.abs(t.clientY - holdStartY) > 6)) cancelCol3Hold();
          }, { passive: true });
          item.addEventListener("touchend", cancelCol3Hold);
          item.addEventListener("touchcancel", cancelCol3Hold);
        }
        item.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (holdTriggered) { holdTriggered = false; return; }
          if (item.classList.contains("is-editing")) return;
          var curCite = String(refObj.ref || "").trim();
          var curDesc = String(refObj.description || "");
          showCol4Passage(curCite, item, curDesc);
        });
        item.addEventListener("dblclick", function (ev) {
          ev.stopPropagation();
          if (!canEditRefs || item.classList.contains("is-editing")) return;
          startCol3RefEdit(item, refObj, node, String(refObj.description || ""));
        });
        item.addEventListener("keydown", function (ev) {
          if (item.classList.contains("is-editing")) return;
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            ev.stopPropagation();
            showCol4Passage(String(refObj.ref || "").trim(), item, String(refObj.description || ""));
          } else if (canEditRefs && (ev.key === "Delete" || ev.key === "Backspace")) {
            ev.preventDefault();
            ev.stopPropagation();
            deleteCol3Ref(refObj, node);
          }
        });
        descRefsEl.appendChild(item);
        if (!firstItem && cite) {
          firstItem = item;
          firstCite = cite;
          firstDesc = rDescRaw;
        }
      })(refs[ri]);
    }
    descPanelEl.hidden = refs.length === 0;
    if (canEditRefs) {
      var addRefRowBtn = document.createElement("button");
      addRefRowBtn.type = "button";
      addRefRowBtn.className = "b-col3-add-ref-btn";
      addRefRowBtn.textContent = "+ Add Ref";
      addRefRowBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var r = addRefRowBtn.getBoundingClientRect();
        showAddRefPrompt(r.left, r.bottom + 4, node.id, function (addedCite) {
          besideRefsNodeId = null;
          var keepFocus = focusedNode ? String(focusedNode.id) : String(node.id);
          selectedDescNodeId = String(node.id);
          rebuildAfterDataChange(keepFocus, "topics");
          var refreshed = nodeById[String(node.id)];
          if (refreshed) {
            openDescPanel(refreshed);
            if (addedCite) {
              var items = document.querySelectorAll("#b-desc-refs .b-col3-ref-item");
              for (var k = 0; k < items.length; k++) {
                if (items[k].__col3Cite === addedCite) {
                  showCol4Passage(addedCite, items[k], "");
                  break;
                }
              }
            }
          }
        });
      });
      descRefsEl.appendChild(addRefRowBtn);
    }
    if (firstItem && firstCite) {
      showCol4Passage(firstCite, firstItem, firstDesc);
    } else {
      clearCol4Passage();
    }
  }

  if (descCloseEl) {
    descCloseEl.addEventListener("click", function (ev) {
      ev.stopPropagation();
      closeDescPanel();
    });
  }

  function closeSpeechBubble() {
    openSpeechKey = null;
    speechEl.hidden = true;
    scrimEl.hidden = true;
    highlightActiveBubble(null);
  }


  /* ---------- Develop Right-Click Context Menu (#sn-ref-menu) ---------- */
  if (typeof window.ewBindLongPress === "function") { window.ewBindLongPress(document, { enabled: function () { return IS_DEVELOP; } }); }
  var rhmEl = null;

  function persistTopicRefs(skipUndoPush) {
    if (!IS_DEVELOP) return Promise.resolve();
    var curRefsJson = JSON.stringify(rawRefsList || []);
    var curTopicsJson = JSON.stringify(rawTopicsList || []);
    if (!lastCommittedTopicsJson) lastCommittedTopicsJson = curTopicsJson;
    if (!skipUndoPush && lastCommittedRefsJson && curRefsJson !== lastCommittedRefsJson) {
      undoStack.push({
        json: lastCommittedTopicsJson,
        refsJson: lastCommittedRefsJson,
        focusId: focusedNode ? focusedNode.id : null,
        mode: orbitMode || "topics",
        selId: selectedDescNodeId || null
      });
      if (undoStack.length > UNDO_MAX) undoStack.shift();
      lastCommittedRefsJson = curRefsJson;
      renderDevTools();
    } else {
      lastCommittedRefsJson = curRefsJson;
    }
    var payload = JSON.stringify({ refs: rawRefsList });
    function sendOnce() {
      return fetch("/dotl/topic-refs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r;
      });
    }
    return sendOnce().catch(function () {
      return new Promise(function (resolve) {
        setTimeout(function () {
          resolve(sendOnce().catch(function (err) {
            console.error("persistTopicRefs failed:", err);
            try {
              alert("Could not save Bible reference changes (" + (err && err.message ? err.message : "network error") + "). Please try again.");
            } catch (e) {}
          }));
        }, 500);
      });
    });
  }

  function allocNewTopicId() {
    return fetch("/dotl/next-topic-id", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    }).then(function (r) {
      if (!r.ok) throw new Error("Could not allocate topic id");
      return r.json();
    }).then(function (d) {
      var n = Number(d && d.id);
      if (!n) throw new Error("Invalid topic id");
      return n;
    });
  }

  function closeBubbleMenu() {
    if (rhmEl) {
      rhmEl.hidden = true;
      rhmEl.className = "";
      rhmEl.innerHTML = "";
    }
  }

  function ensureBubbleMenuEl() {
    if (rhmEl) return rhmEl;
    rhmEl = document.createElement("div");
    rhmEl.id = "sn-ref-menu";
    rhmEl.setAttribute("role", "menu");
    rhmEl.hidden = true;
    rhmEl.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    rhmEl.addEventListener("click", function (e) { e.stopPropagation(); });
    rhmEl.addEventListener("contextmenu", function (e) { e.preventDefault(); e.stopPropagation(); });
    document.body.appendChild(rhmEl);
    document.addEventListener("pointerdown", function (e) {
      if (rhmEl && !rhmEl.hidden && !rhmEl.contains(e.target)) closeBubbleMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && rhmEl && !rhmEl.hidden) closeBubbleMenu();
    });
    window.addEventListener("resize", closeBubbleMenu);
    return rhmEl;
  }

  function positionBubbleMenu(x, y) {
    var m = ensureBubbleMenuEl();
    m.hidden = false;
    m.style.left = "0px";
    m.style.top = "0px";
    var mw = m.offsetWidth || 160;
    var mh = m.offsetHeight || 120;
    var left = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - mw - 8));
    var top = Math.min(Math.max(8, y), Math.max(8, window.innerHeight - mh - 8));
    m.style.left = Math.round(left) + "px";
    m.style.top = Math.round(top) + "px";
  }

  function showBubbleConfirm(x, y, question, onYes) {
    var m = ensureBubbleMenuEl();
    m.className = "ask";
    m.innerHTML = "";
    var tit = document.createElement("div");
    tit.className = "sn-rhm-title";
    tit.textContent = question;
    m.appendChild(tit);
    var bYes = document.createElement("button");
    bYes.type = "button";
    bYes.setAttribute("data-yes", "1");
    bYes.textContent = "Yes";
    bYes.addEventListener("click", function () {
      closeBubbleMenu();
      onYes();
    });
    var bNo = document.createElement("button");
    bNo.type = "button";
    bNo.setAttribute("data-no", "1");
    bNo.textContent = "No";
    bNo.addEventListener("click", function () { closeBubbleMenu(); });
    m.appendChild(bYes);
    m.appendChild(bNo);
    positionBubbleMenu(x, y);
  }

  function showAddRefPrompt(x, y, topicId, onDone) {
    var m = ensureBubbleMenuEl();
    m.className = "";
    m.innerHTML = "";
    var tit = document.createElement("div");
    tit.className = "sn-rhm-title";
    tit.textContent = "Add Ref";
    m.appendChild(tit);
    var form = document.createElement("div");
    form.className = "sn-rhm-form";
    var inp = document.createElement("input");
    inp.type = "text";
    inp.placeholder = "e.g. Rom 8:1-4";
    var btns = document.createElement("div");
    btns.className = "sn-rhm-form-btns";
    var okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.setAttribute("data-ok", "1");
    okBtn.textContent = "Add";
    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    var errEl = document.createElement("div");
    errEl.className = "sn-rhm-err";
    errEl.style.cssText = "color:#b91c1c;font-size:12px;margin-top:4px;display:none;";
    form.appendChild(errEl);
    function normRefKey(s) {
      return String(s || "").toLowerCase().replace(/[\u2013\u2014]/g, "-").replace(/\./g, "").replace(/\s+/g, " ").trim();
    }
    function submitRef() {
      var val = String(inp.value || "").trim();
      if (!val) { inp.focus(); return; }
      var key = normRefKey(val);
      var dup = (rawRefsList || []).some(function (r) {
        return String(r.topic_id) === String(topicId) && normRefKey(r.ref) === key;
      });
      if (dup) {
        errEl.textContent = "That reference is already on this bubble.";
        errEl.style.display = "block";
        inp.focus();
        return;
      }
      errEl.style.display = "none";
      rawRefsList.push({
        topic_id: Number(topicId),
        ref: val,
        from: 0,
        to: 0,
        description: ""
      });
      closeBubbleMenu();
      persistTopicRefs().then(function () {
        if (onDone) onDone(val);
      });
    }
    okBtn.addEventListener("click", submitRef);
    cancelBtn.addEventListener("click", closeBubbleMenu);
    inp.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); submitRef(); }
      else if (e.key === "Escape") { e.preventDefault(); closeBubbleMenu(); }
    });
    inp.addEventListener("keyup", function (e) { e.stopPropagation(); });
    btns.appendChild(okBtn);
    btns.appendChild(cancelBtn);
    form.appendChild(inp);
    form.appendChild(btns);
    m.appendChild(form);
    positionBubbleMenu(x, y);
    inp.focus();
  }

  function rebuildAfterDataChange(keepFocusId, keepMode) {
    if (isTopicsHomeMode) {
      rootNode = buildHomeTree(rawTopicsList, rawRefsList);
    } else {
      rootNode = buildTree(rawTopicsList, rawRefsList, (rootNode && rootNode.id) || keepFocusId);
    }
    var target = (keepFocusId && nodeById[String(keepFocusId)]) ? String(keepFocusId) : rootNode.id;
    focusTopic(target, keepMode || "topics");
  }

  function sortedRawTopics() {
    return (rawTopicsList || []).slice().sort(function (a, b) {
      return (Number(a.seq) || 0) - (Number(b.seq) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0);
    });
  }

  function getSubtreeTopicIds(topicId) {
    var list = sortedRawTopics();
    var start = -1, lv = 1, i;
    for (i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(topicId)) {
        start = i;
        lv = Number(list[i].level) || 1;
        break;
      }
    }
    if (start < 0) return [String(topicId)];
    var ids = [String(list[start].id)];
    for (i = start + 1; i < list.length; i++) {
      if ((Number(list[i].level) || 1) <= lv) break;
      ids.push(String(list[i].id));
    }
    return ids;
  }

  function addTopicUnderNode(node) {
    allocNewTopicId().then(function (newId) {
      var list = sortedRawTopics();
      var newRow;
      var focusTarget;
      if (node.isTopicsHome) {
        newRow = {
          id: newId,
          level: 1,
          title: "New bubble",
          seq: list.length + 1,
          description: ""
        };
        list.push(newRow);
        for (var i = 0; i < list.length; i++) list[i].seq = i + 1;
        rawTopicsList = list;
        focusTarget = "topics-home";
      } else {
        var idx = -1, lv = Number(node.level) || 1, ins;
        for (var j = 0; j < list.length; j++) {
          if (String(list[j].id) === String(node.id)) { idx = j; lv = Number(list[j].level) || 1; break; }
        }
        ins = idx >= 0 ? idx + 1 : list.length;
        while (ins < list.length && (Number(list[ins].level) || 1) > lv) ins++;
        newRow = {
          id: newId,
          level: lv + 1,
          title: "New bubble",
          seq: ins + 1,
          description: ""
        };
        list.splice(ins, 0, newRow);
        for (var k = 0; k < list.length; k++) list[k].seq = k + 1;
        rawTopicsList = list;
        focusTarget = String(node.id);
      }
      pendingRenameId = String(newId);
      newlyAddedTopicId = String(newId);
      persistTopics().then(function () {
        rebuildAfterDataChange(focusTarget, "topics");
      });
    }).catch(function () {});
  }

  function deleteTopicNode(node, x, y) {
    if (node.isTopicsHome) return;

    var subIds = getSubtreeTopicIds(node.id);
    var subSet = {};
    subIds.forEach(function (id) { subSet[id] = true; });
    var affectedRefs = (rawRefsList || []).filter(function (r) { return !!subSet[String(r.topic_id)]; }).length;
    var hasChildrenOrRefs = subIds.length > 1 || affectedRefs > 0;

    function doDelete() {
      var parentId = (node.parent && node.parent.id) ? String(node.parent.id) : rootNode.id;
      var list = sortedRawTopics().filter(function (t) { return !subSet[String(t.id)]; });
      for (var i = 0; i < list.length; i++) list[i].seq = i + 1;
      rawTopicsList = list;
      rawRefsList = (rawRefsList || []).filter(function (r) { return !subSet[String(r.topic_id)]; });

      rebuildAfterDataChange(parentId, "topics");
      Promise.all([persistTopics(), persistTopicRefs()]);
    }

    if (hasChildrenOrRefs) {
      showBubbleConfirm(x, y, "Do you want to go ahead and delete all the subtopics and references?", doDelete);
    } else {
      doDelete();
    }
  }

  function moveTopicUpOneLevel(node) {
    if (!IS_DEVELOP || !node || node.isTopicsHome || !node.parent || node.parent.isTopicsHome || !node.parent.parent) return;
    var parentNode = node.parent;
    var grandParent = parentNode.parent;
    var subSet = {};
    function markSub(n) {
      subSet[String(n.id)] = true;
      for (var i = 0; i < (n.children || []).length; i++) markSub(n.children[i]);
    }
    markSub(node);

    var parentSet = {};
    function markParent(n) {
      if (subSet[String(n.id)]) return;
      parentSet[String(n.id)] = true;
      for (var i = 0; i < (n.children || []).length; i++) markParent(n.children[i]);
    }
    markParent(parentNode);

    var subRows = [];
    var remaining = [];
    for (var r = 0; r < rawTopicsList.length; r++) {
      var row = rawTopicsList[r];
      if (subSet[String(row.id)]) {
        row.level = Math.max(1, (Number(row.level) || 1) - 1);
        subRows.push(row);
      } else {
        remaining.push(row);
      }
    }
    if (!subRows.length) return;

    var insertAfterIdx = -1;
    for (var j = 0; j < remaining.length; j++) {
      if (parentSet[String(remaining[j].id)]) insertAfterIdx = j;
    }
    if (insertAfterIdx < 0) {
      remaining = remaining.concat(subRows);
    } else {
      remaining.splice.apply(remaining, [insertAfterIdx + 1, 0].concat(subRows));
    }
    for (var q = 0; q < remaining.length; q++) {
      remaining[q].seq = q + 1;
    }
    rawTopicsList = remaining;
    persistTopics().then(function () {
      rebuildAfterDataChange(String(grandParent.id), "topics");
    });
  }

  function showTopicContextMenu(ev, node) {
    if (!IS_DEVELOP || !node) return;
    ev.preventDefault();
    ev.stopPropagation();
    closeSpeechBubble();
    var x = ev.clientX, y = ev.clientY;
    var m = ensureBubbleMenuEl();
    m.className = "";
    m.innerHTML = "";

    var tit = document.createElement("div");
    tit.className = "sn-rhm-title";
    tit.textContent = "Bubble";
    m.appendChild(tit);

    var bAddTopic = document.createElement("button");
    bAddTopic.type = "button";
    bAddTopic.setAttribute("data-add-topic", "1");
    bAddTopic.textContent = "Add Bubble";
    bAddTopic.addEventListener("click", function () {
      closeBubbleMenu();
      addTopicUnderNode(node);
    });
    m.appendChild(bAddTopic);

    if (!node.isTopicsHome) {
      var bAddRef = document.createElement("button");
      bAddRef.type = "button";
      bAddRef.setAttribute("data-add-ref", "1");
      bAddRef.textContent = "Add Ref";
      bAddRef.addEventListener("click", function () {
        showAddRefPrompt(x, y, node.id, function (addedCite) {
          besideRefsNodeId = null;
          var keepFocus = focusedNode ? String(focusedNode.id) : String(node.id);
          selectedDescNodeId = String(node.id);
          rebuildAfterDataChange(keepFocus, IS_SCRIPTURE_BUBBLES ? "topics" : "refs");
          var refreshed = nodeById[String(node.id)];
          if (refreshed) {
            openDescPanel(refreshed);
            if (addedCite) {
              var items = document.querySelectorAll("#b-desc-refs .b-col3-ref-item");
              for (var k = 0; k < items.length; k++) {
                if (items[k].__col3Cite === addedCite) {
                  showCol4Passage(addedCite, items[k], "");
                  break;
                }
              }
            }
          }
        });
      });
      m.appendChild(bAddRef);

      if (node.parent && !node.parent.isTopicsHome && node.parent.parent) {
        var bMoveUp = document.createElement("button");
        bMoveUp.type = "button";
        bMoveUp.setAttribute("data-move-up", "1");
        bMoveUp.textContent = "Move up a level";
        bMoveUp.addEventListener("click", function () {
          closeBubbleMenu();
          moveTopicUpOneLevel(node);
        });
        m.appendChild(bMoveUp);
      }

      if (heldRefAction && heldRefAction.refObj) {
        var bPlaceRef = document.createElement("button");
        bPlaceRef.type = "button";
        if (heldRefAction.mode === "copy") {
          bPlaceRef.setAttribute("data-paste-ref-here", "1");
          bPlaceRef.textContent = "Paste reference here";
          bPlaceRef.addEventListener("click", function () {
            var h = heldRefAction;
            heldRefAction = null;
            closeBubbleMenu();
            if (!h || !h.refObj) return;
            rawRefsList.push({
              topic_id: Number(node.id),
              ref: String(h.refObj.ref || "").trim(),
              from: Number(h.refObj.from) || 0,
              to: Number(h.refObj.to) || 0,
              description: String(h.refObj.description || "")
            });
            persistTopicRefs().then(function () {
              var keepId = focusedNode ? String(focusedNode.id) : String(node.id);
              var keepMode = orbitMode === "refs" ? "refs" : "topics";
              rebuildAfterDataChange(keepId, keepMode);
              var updatedTarget = nodeById[String(node.id)];
              if (updatedTarget) openDescPanel(updatedTarget);
            });
          });
        } else {
          bPlaceRef.setAttribute("data-move-ref-here", "1");
          bPlaceRef.textContent = "Move reference here";
          bPlaceRef.addEventListener("click", function () {
            var h = heldRefAction;
            heldRefAction = null;
            closeBubbleMenu();
            if (!h || !h.refObj) return;
            var moved = false;
            var citeStr = String(h.refObj.ref || "").trim();
            for (var ri = 0; ri < (rawRefsList || []).length; ri++) {
              var r = rawRefsList[ri];
              if (String(r.topic_id) === String(h.sourceTopicId) && String(r.ref || "").trim() === citeStr) {
                r.topic_id = Number(node.id);
                moved = true;
                break;
              }
            }
            if (!moved) {
              rawRefsList.push({
                topic_id: Number(node.id),
                ref: citeStr,
                from: Number(h.refObj.from) || 0,
                to: Number(h.refObj.to) || 0,
                description: String(h.refObj.description || "")
              });
            }
            persistTopicRefs().then(function () {
              var keepId = focusedNode ? String(focusedNode.id) : String(node.id);
              var keepMode = orbitMode === "refs" ? "refs" : "topics";
              rebuildAfterDataChange(keepId, keepMode);
              var updatedTarget = nodeById[String(node.id)];
              if (updatedTarget) openDescPanel(updatedTarget);
            });
          });
        }
        m.appendChild(bPlaceRef);
      }

      var bDel = document.createElement("button");
      bDel.type = "button";
      bDel.setAttribute("data-delete", "1");
      bDel.setAttribute("data-danger", "1");
      bDel.textContent = "Delete";
      bDel.addEventListener("click", function () {
        closeBubbleMenu();
        deleteTopicNode(node, x, y);
      });
      m.appendChild(bDel);
    }

    positionBubbleMenu(x, y);
  }

  var heldRefAction = null;

  function deleteCol3Ref(refObj, sourceNode) {
    if (!IS_DEVELOP || !refObj || !sourceNode) return;
    var removed = false;
    rawRefsList = (rawRefsList || []).filter(function (r) {
      if (!removed && String(r.topic_id) === String(sourceNode.id) && String(r.ref || "").trim() === String(refObj.ref || "").trim()) {
        removed = true;
        return false;
      }
      return true;
    });
    if (!removed) return;
    persistTopicRefs().then(function () {
      var keepFocus = focusedNode ? String(focusedNode.id) : String(sourceNode.id);
      selectedDescNodeId = String(sourceNode.id);
      rebuildAfterDataChange(keepFocus, "topics");
      var refreshed = nodeById[String(sourceNode.id)];
      if (refreshed) openDescPanel(refreshed);
    });
  }

  function showCol3RefContextMenu(ev, refObj, sourceNode) {
    if (!IS_DEVELOP || !refObj || !sourceNode) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    closeSpeechBubble();
    var x = ev.clientX, y = ev.clientY;
    var m = ensureBubbleMenuEl();
    m.className = "";
    m.innerHTML = "";

    var tit = document.createElement("div");
    tit.className = "sn-rhm-title";
    tit.textContent = String(refObj.ref || "Reference").trim();
    m.appendChild(tit);

    var bCopy = document.createElement("button");
    bCopy.type = "button";
    bCopy.setAttribute("data-ref-copy", "1");
    bCopy.textContent = "Copy";
    bCopy.addEventListener("click", function () {
      heldRefAction = {
        mode: "copy",
        refObj: {
          topic_id: Number(sourceNode.id),
          ref: String(refObj.ref || "").trim(),
          from: Number(refObj.from) || 0,
          to: Number(refObj.to) || 0,
          description: String(refObj.description || "")
        },
        sourceTopicId: String(sourceNode.id)
      };
      closeBubbleMenu();
    });
    m.appendChild(bCopy);

    var bMove = document.createElement("button");
    bMove.type = "button";
    bMove.setAttribute("data-ref-move", "1");
    bMove.textContent = "Move to";
    bMove.addEventListener("click", function () {
      heldRefAction = {
        mode: "move",
        refObj: {
          topic_id: Number(sourceNode.id),
          ref: String(refObj.ref || "").trim(),
          from: Number(refObj.from) || 0,
          to: Number(refObj.to) || 0,
          description: String(refObj.description || "")
        },
        sourceTopicId: String(sourceNode.id)
      };
      closeBubbleMenu();
    });
    m.appendChild(bMove);

    var bEdit = document.createElement("button");
    bEdit.type = "button";
    bEdit.setAttribute("data-ref-edit", "1");
    bEdit.textContent = "Edit Ref";
    bEdit.addEventListener("click", function () {
      closeBubbleMenu();
      var items = document.querySelectorAll("#b-desc-refs .b-col3-ref-item");
      for (var k = 0; k < items.length; k++) {
        if (items[k].__col3Ref === refObj || items[k].__col3Cite === String(refObj.ref || "").trim()) {
          startCol3RefEdit(items[k], refObj, sourceNode, String(refObj.description || ""));
          break;
        }
      }
    });
    m.appendChild(bEdit);

    var bDel = document.createElement("button");
    bDel.type = "button";
    bDel.setAttribute("data-ref-delete", "1");
    bDel.className = "danger";
    bDel.textContent = "Delete Ref";
    bDel.addEventListener("click", function () {
      closeBubbleMenu();
      deleteCol3Ref(refObj, sourceNode);
    });
    m.appendChild(bDel);

    positionBubbleMenu(x, y);
  }

  function showRefContextMenu(ev, refObj) {
    if (!IS_DEVELOP || !refObj) return;
    ev.preventDefault();
    ev.stopPropagation();
    closeSpeechBubble();
    var x = ev.clientX, y = ev.clientY;
    var m = ensureBubbleMenuEl();
    m.className = "";
    m.innerHTML = "";

    var tit = document.createElement("div");
    tit.className = "sn-rhm-title";
    tit.textContent = "Ref";
    m.appendChild(tit);

    var bAddRef = document.createElement("button");
    bAddRef.type = "button";
    bAddRef.setAttribute("data-add-ref", "1");
    bAddRef.textContent = "Add Ref";
    bAddRef.addEventListener("click", function () {
      showAddRefPrompt(x, y, refObj.topic_id, function () {
        var keepId = focusedNode ? focusedNode.id : String(refObj.topic_id);
        var keepMode = orbitMode === "refs" ? "refs" : "topics";
        rebuildAfterDataChange(keepId, keepMode);
      });
    });
    m.appendChild(bAddRef);

    var bDel = document.createElement("button");
    bDel.type = "button";
    bDel.setAttribute("data-delete", "1");
    bDel.setAttribute("data-danger", "1");
    bDel.textContent = "Delete";
    bDel.addEventListener("click", function () {
      closeBubbleMenu();
      var removed = false;
      rawRefsList = (rawRefsList || []).filter(function (r) {
        if (!removed && String(r.topic_id) === String(refObj.topic_id) && String(r.ref || "").trim() === String(refObj.ref || "").trim()) {
          removed = true;
          return false;
        }
        return true;
      });
      persistTopicRefs().then(function () {
        var keepId = focusedNode ? focusedNode.id : String(refObj.topic_id);
        var remaining = (rawRefsList || []).filter(function (r) { return String(r.topic_id) === String(keepId); }).length;
        var nextMode = (orbitMode === "refs" && remaining > 0) ? "refs" : "topics";
        if (besideRefsNodeId && String(besideRefsNodeId) === String(refObj.topic_id) && remaining === 0) besideRefsNodeId = null;
        rebuildAfterDataChange(keepId, nextMode);
      });
    });
    m.appendChild(bDel);

    positionBubbleMenu(x, y);
  }


  if (IS_DEVELOP) {
    window.addEventListener("contextmenu", function (ev) {
      if (bubblePinchSuppressed() && ev.target && canvasEl && canvasEl.contains(ev.target)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      var col3Ref = ev.target && ev.target.closest ? ev.target.closest(".b-col3-ref-item, .b-ref-row") : null;
      if (col3Ref && col3Ref.classList.contains("is-editing")) return;
      if (col3Ref && col3Ref.__col3Ref && col3Ref.__col3Node) {
        showCol3RefContextMenu(ev, col3Ref.__col3Ref, col3Ref.__col3Node);
        return;
      }
      var target = ev.target && ev.target.closest ? ev.target.closest(".b-node") : null;
      if (!target) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      if (target.__bubbleRef) {
        showRefContextMenu(ev, target.__bubbleRef);
      } else if (target.__bubbleNode) {
        showTopicContextMenu(ev, target.__bubbleNode);
      }
    }, true);
  }

  /* ---------- Full-Screen Radial Oval Bubble Stage ---------- */
  function makeTopicBubbleEl(node, isCenter, x, y, widthPx, minHeightPx, orbitIndex) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node " + (isCenter ? "b-center" : "b-child") + (openSpeechKey === ("topic:" + node.id) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "topic:" + node.id);
    btn.setAttribute("data-bubble-kind", node.isTopicsHome ? "home" : "topic");
    if (!isCenter && typeof orbitIndex === "number") btn.setAttribute("data-orbit-idx", String(orbitIndex));
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    var words = String(node.title || "").trim().split(/\s+/);
    var maxWordLen = 0;
    for (var wi = 0; wi < words.length; wi++) {
      if (words[wi].length > maxWordLen) maxWordLen = words[wi].length;
    }
    var minWordW = Math.ceil(maxWordLen * 8.8 + 40);
    var effW = Math.max(widthPx, minWordW);
    btn.dataset.minWordW = String(minWordW);
    var initDia = Math.round(Math.max(effW, minHeightPx));
    btn.style.width = initDia + "px";
    btn.style.height = initDia + "px";
    btn.style.minHeight = initDia + "px";
    btn.style.setProperty("--node-color", node.style.color);
    btn.style.setProperty("--node-bg", node.style.bg);

    var topSlot = document.createElement("span");
    topSlot.className = "b-slot-top";
    btn.appendChild(topSlot);

    var titleSpan = document.createElement("span");
    titleSpan.className = "b-node-title";
    titleSpan.textContent = node.title;
    if (node.style && node.style.text) {
      titleSpan.style.color = node.style.text;
      btn.style.color = node.style.text;
    }
    btn.appendChild(titleSpan);

    var childCountNum = node.children ? node.children.length : 0;
    btn.dataset.childCount = String(childCountNum);
    if (!isCenter && childCountNum === 0) {
      var hexFill = document.createElement("span");
      hexFill.className = "b-hex-fill";
      hexFill.setAttribute("aria-hidden", "true");
      btn.insertBefore(hexFill, btn.firstChild);
      var hexSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      hexSvg.setAttribute("class", "b-hex-border");
      hexSvg.setAttribute("viewBox", "0 0 100 100");
      hexSvg.setAttribute("aria-hidden", "true");
      var hexPts = "25.5,7.56 74.5,7.56 99,50 74.5,92.44 25.5,92.44 1,50";
      ["b-hex-sel-ring", "b-hex-sel-gap", "b-hex-stroke"].forEach(function (cls) {
        var poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        poly.setAttribute("class", cls);
        poly.setAttribute("points", hexPts);
        hexSvg.appendChild(poly);
      });
      btn.insertBefore(hexSvg, hexFill.nextSibling);
    }
    var botSlot = document.createElement("span");
    botSlot.className = "b-slot-bot";
    var refCount = node.refs ? node.refs.length : 0;
    if (refCount > 0) {
      var refB = document.createElement("span");
      refB.className = "b-badge refs";
      refB.title = refCount + " Bible reference" + (refCount === 1 ? "" : "s");
      refB.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5A2.5 2.5 0 0 1 7.5 1H19a1 1 0 0 1 1 1v16.5a1 1 0 0 1-1 1H7.5A2.5 2.5 0 0 0 5 22V3.5z" fill="#1e4e8c" stroke="#12345e" stroke-width="1.2" stroke-linejoin="round"/><path d="M7.5 1v18.5" stroke="#0f294a" stroke-width="1.2"/><path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H20v4a1 1 0 0 1-1 1H7.5A2.5 2.5 0 0 1 5 19.5z" fill="#ffffff" stroke="#12345e" stroke-width="1.2" stroke-linejoin="round"/><line x1="8" y1="19.5" x2="18.5" y2="19.5" stroke="#94a3b8" stroke-width="1"/><path d="M13.5 5v8.5M10.5 8h6" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>';
      refB.addEventListener("click", function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        openDescPanel(node);
      });
      botSlot.appendChild(refB);
    }
    btn.appendChild(botSlot);

    if (IS_DEVELOP && !node.isTopicsHome) {
      var devAct = document.createElement("span");
      devAct.className = "b-dev-actions";
      var renBtn = document.createElement("button");
      renBtn.type = "button";
      renBtn.className = "b-mini-btn";
      renBtn.title = "Rename";
      renBtn.setAttribute("aria-label", "Rename");
      renBtn.textContent = "✎";
      renBtn.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      renBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        startInlineRename(node, btn);
      });
      devAct.appendChild(renBtn);

      btn.appendChild(devAct);

    }

    var dragged = false;
    if (IS_DEVELOP && !isCenter && typeof orbitIndex === "number" && orbitMode === "topics") {
      btn.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0) return;
        if (ev.pointerType === "touch" && bubblePinchActive) return;
        if (ev.target && ev.target.closest && ev.target.closest(".b-badge.refs, .b-badge.topics-badge, .b-dev-actions, .b-rename-input")) return;
        var startX = ev.clientX, startY = ev.clientY;
        var origLeft = btn.__resizeBase ? (parseFloat(btn.style.left) || 0) : x;
        var origTop = btn.__resizeBase ? (parseFloat(btn.style.top) || 0) : y;
        var origLeftStyle = btn.style.left, origTopStyle = btn.style.top;
        var dragPointerId = ev.pointerId;
        var moving = false;
        var targetIdx = orbitIndex;
        var groupTargetIdx = -1;
        var dropOutToHome = false;
        dragged = false;
        // Snapshot FIXED slot coordinates at pointerdown so the moving dragged bubble never beats sibling slots with distance 0!
        var slotSnapshots = [];
        canvasEl.querySelectorAll(".b-node.b-child[data-orbit-idx]").forEach(function (p) {
          var pi = parseInt(p.getAttribute("data-orbit-idx"), 10);
          var pr = p.getBoundingClientRect();
          slotSnapshots.push({
            el: p,
            idx: pi,
            cx: pr.left + pr.width / 2,
            cy: pr.top + pr.height / 2,
            w: pr.width,
            h: pr.height
          });
        });

        function onMove(mv) {
          if (mv.pointerId !== dragPointerId) return;
          var dragScale = spacingMode ? 1 : (col2Zoom || 1);
          var dx = (mv.clientX - startX) / dragScale;
          var dy = (mv.clientY - startY) / dragScale;
          if (!moving && Math.hypot(dx, dy) > 6) {
            moving = true;
            dragged = true;
            btn.classList.add("b-dragging");
          }
          if (!moving) return;
          btn.style.left = (origLeft + dx).toFixed(1) + "px";
          btn.style.top = (origTop + dy).toFixed(1) + "px";
          var bestIdx = orbitIndex;
          var bestDist = Infinity;
          groupTargetIdx = -1;
          dropOutToHome = false;
          navEl.querySelectorAll(".b-step.b-drop-out").forEach(function (s) { s.classList.remove("b-drop-out"); });

          for (var si = 0; si < slotSnapshots.length; si++) {
            var s = slotSnapshots[si];
            s.el.classList.remove("b-drop-target");
            s.el.classList.remove("b-group-target");
            var d = Math.hypot(mv.clientX - s.cx, mv.clientY - s.cy);
            if (d < bestDist) { bestDist = d; bestIdx = s.idx; }
            if (focusedNode && s.idx !== orbitIndex) {
              var rx = Math.max(s.w * 0.55, 34);
              var ry = Math.max(s.h * 0.55, 28);
              var norm = Math.hypot((mv.clientX - s.cx) / rx, (mv.clientY - s.cy) / ry);
              if (norm <= 1.0) {
                groupTargetIdx = s.idx;
              }
            }
          }
          targetIdx = bestIdx;
          if (groupTargetIdx >= 0) {
            var ghit = canvasEl.querySelector('.b-node.b-child[data-orbit-idx="' + groupTargetIdx + '"]');
            if (ghit) {
              ghit.classList.add("b-group-target");
              showDropPill(focusedNode && focusedNode.children[groupTargetIdx], ghit);
            }
          } else {
            hideDropPill();
            if (!dropOutToHome && targetIdx !== orbitIndex) {
              var hit = canvasEl.querySelector('.b-node.b-child[data-orbit-idx="' + targetIdx + '"]');
              if (hit) hit.classList.add("b-drop-target");
            }
          }
        }

        function forgetDrag() {
          var at = activeBubbleDrags.indexOf(cancelDrag);
          if (at >= 0) activeBubbleDrags.splice(at, 1);
        }
        function cancelDrag() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          if (moving) {
            btn.style.left = origLeftStyle;
            btn.style.top = origTopStyle;
          }
          dragged = true;
          btn.classList.remove("b-dragging");
          hideDropPill();
          canvasEl.querySelectorAll(".b-drop-target, .b-group-target").forEach(function (p) { p.classList.remove("b-drop-target", "b-group-target"); });
          navEl.querySelectorAll(".b-step.b-drop-out").forEach(function (p) { p.classList.remove("b-drop-out"); });
        }
        function onUp(up) {
          if (up && up.pointerId !== undefined && up.pointerId !== dragPointerId) return;
          forgetDrag();
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          btn.classList.remove("b-dragging");
          hideDropPill();
          canvasEl.querySelectorAll(".b-drop-target, .b-group-target").forEach(function (p) {
            p.classList.remove("b-drop-target");
            p.classList.remove("b-group-target");
          });
          navEl.querySelectorAll(".b-step.b-drop-out").forEach(function (s) { s.classList.remove("b-drop-out"); });
          if (moving) {
            lastDragEndedAt = Date.now();
            if (groupTargetIdx >= 0 && focusedNode && focusedNode.children[groupTargetIdx]) {
              groupTwoSubtopics(focusedNode, node, focusedNode.children[groupTargetIdx]);
              return;
            }
            if (targetIdx !== orbitIndex) {
              reorderChildrenAndSave(focusedNode, orbitIndex, targetIdx);
            }
            renderStage();
          }
        }

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
        activeBubbleDrags.push(cancelDrag);
      });
    }

    btn.addEventListener("keyup", function (ev) {
      if (btn.querySelector(".b-rename-input") || (ev.target && ev.target.closest && ev.target.closest(".b-rename-input"))) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    });
    if (IS_DEVELOP) {
      btn.__bubbleNode = node;
    }
    // Fix 72: ONLY clicking the 'X topics' badge navigates into a child topic.
    var onBubbleHover = function (ev) {
      if (ev && ev.pointerType && ev.pointerType !== "mouse") return;
      if (dragged) return;
      if (btn.querySelector(".b-rename-input")) return;
      previewDescPanel(node);
    };
    var onBubbleLeave = function (ev) {
      if (ev && ev.pointerType && ev.pointerType !== "mouse") return;
      if (hoverPreviewNode === node) restoreDescPanel();
    };
    btn.addEventListener("pointerenter", onBubbleHover);
    btn.addEventListener("pointerleave", onBubbleLeave);
    var longPressed = false;
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (btn.querySelector(".b-rename-input") || (ev.target && ev.target.closest && ev.target.closest(".b-rename-input"))) return;
      if (ev.target && ev.target.closest && ev.target.closest(".b-badge.refs, .b-badge.topics-badge")) return;
      if (longPressed) { longPressed = false; return; }
      if (dragged) { dragged = false; return; }
      if (!isCenter && node.children && node.children.length > 0) {
        if (String(selectedDescNodeId) === String(node.id)) {
          selectedDescNodeId = null;
          besideRefsNodeId = null;
          focusTopic(node.id);
          return;
        }
        openDescPanel(node);
        return;
      }
      openDescPanel(node);
    });
    return btn;
  }

  function makeRefBubbleEl(refObj, idx, isCenter, x, y, widthPx, minHeightPx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node " + (isCenter ? "b-center " : "b-child ") + "b-ref-node" + (openSpeechKey === ("ref:" + idx) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "ref:" + idx);
    btn.setAttribute("data-bubble-kind", "ref");
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    var initDiaRO = Math.round(Math.max(widthPx, minHeightPx));
    btn.style.width = initDiaRO + "px";
    btn.style.height = initDiaRO + "px";
    btn.style.minHeight = initDiaRO + "px";

    var refText = String(refObj.ref || "").trim();
    var otList = getOtQuotes(refObj);

    var titleSpan = document.createElement("span");
    titleSpan.className = "b-node-title";
    titleSpan.textContent = "📖 " + refText;
    btn.appendChild(titleSpan);

    var descPlain = stripHtml(refObj.description || "").trim();
    if (descPlain) {
      var descSpan = document.createElement("span");
      descSpan.className = "b-ref-desc";
      descSpan.textContent = descPlain;
      btn.appendChild(descSpan);
    }

    if (otList.length > 0) {
      var badgesWrap = document.createElement("span");
      badgesWrap.className = "b-badges";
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
      btn.appendChild(badgesWrap);
    }

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openRefSpeechBubble(refObj, idx, btn);
    });
    if (IS_DEVELOP) {
      btn.__bubbleRef = refObj;
    }
    return btn;
  }

  function makeOtBubbleEl(otObj, otIdx, parentRefObj, isCenter, x, y, widthPx, minHeightPx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "b-node " + (isCenter ? "b-center " : "b-child ") + "b-ot-node" + (openSpeechKey === ("ot:" + otIdx) ? " b-active" : "");
    btn.setAttribute("data-speech-key", "ot:" + otIdx);
    btn.setAttribute("data-bubble-kind", "ref");
    btn.style.left = x.toFixed(1) + "px";
    btn.style.top = y.toFixed(1) + "px";
    var initDiaRO = Math.round(Math.max(widthPx, minHeightPx));
    btn.style.width = initDiaRO + "px";
    btn.style.height = initDiaRO + "px";
    btn.style.minHeight = initDiaRO + "px";

    var otRef = String(otObj.ref || "").trim();
    btn.innerHTML =
      '<span class="b-node-title">📜 ' + escHtml(otRef) + "</span>" +
      '<span class="b-badges"><span class="b-badge ot-nkjv">OT · ' + escHtml(scriptureTr || "NKJV") + "</span></span>";

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (isCenter) {
        if (openSpeechKey === ("ot:" + otIdx) && !speechEl.hidden) {
          closeSpeechBubble();
        } else {
          openOtSpeechBubble(otObj, otIdx, parentRefObj, btn);
        }
      } else {
        focusSingleOt(focusedNode.id, focusedRefIdx, otIdx);
      }
    });
    return btn;
  }

  function renderStage() {
    if (!focusedNode) return;
    if (canvasEl) canvasEl.style.transform = "";
    if (linksEl) linksEl.style.transform = "";
    var rect = stageEl.getBoundingClientRect();
    var w = Math.max(rect.width || window.innerWidth, 320);
    var h = Math.max(rect.height || window.innerHeight, 320);
    var isPhone = w < 780;
    var navVisible = !navEl.hidden;

    var col1W = isPhone ? 0 : Math.round(Math.max(180, Math.min(210, w * 0.17)));
    var leftSafe = isPhone ? 16 : (col1W + 14);
    var col3W = 112;
    var col2Right = isPhone ? (w - 16) : (Math.round(w * 0.80) - col3W - 10);
    var panelReserveW = isPhone ? 16 : (w - col2Right);
    var rightSafe = panelReserveW;
    var topSafe = (isPhone && navVisible) ? 54 : (isPhone ? 24 : 46);
    var bottomSafe = isPhone ? 36 : 20;

    var availW = Math.max(240, col2Right - leftSafe);
    var availH = Math.max(240, h - topSafe - bottomSafe);
    lastCol2AvailW = availW;
    lastCol2AvailH = availH;
    var cx = leftSafe + availW / 2;
    var cy = topSafe + availH / 2;
    col2OriginX = cx;
    col2OriginY = cy;


    var showingSingleOt = (orbitMode === "ot-single" && focusedNode.refs[focusedRefIdx] && getOtQuotes(focusedNode.refs[focusedRefIdx])[focusedOtIdx]);
    var showingSingleRef = (!showingSingleOt && orbitMode === "ref" && focusedNode.refs[focusedRefIdx]);
    var showingOt = (!showingSingleOt && !showingSingleRef && orbitMode === "ot" && focusedNode.refs[focusedRefIdx]);
    var showingRefs = (!showingSingleOt && !showingSingleRef && !showingOt && orbitMode === "refs" && focusedNode.refs.length > 0);

    var parentRefObj = (showingOt || showingSingleRef || showingSingleOt) ? focusedNode.refs[focusedRefIdx] : null;
    var orbitItems = (showingSingleOt || showingSingleRef || showingRefs)
      ? []
      : (showingOt
          ? getOtQuotes(parentRefObj)
          : (focusedNode.children || []));
    var count = orbitItems.length;

    /* Dynamic scale factor so all topic & ref bubbles shrink cleanly on phone, iPad, or crowded views */
    var visibleRefTopics = 0;
    if (!showingRefs && !showingOt && !showingSingleRef && !showingSingleOt) {
      if (focusedNode.refs && focusedNode.refs.length > 0) visibleRefTopics++;
      for (var vrt = 0; vrt < orbitItems.length; vrt++) {
        if (orbitItems[vrt] && orbitItems[vrt].refs && orbitItems[vrt].refs.length > 0) visibleRefTopics++;
      }
    }
    var refExtra = visibleRefTopics > 0 ? 1 : 0;
    var wScale = Math.min(1, availW / (isPhone ? 430 : 920));
    var hScale = Math.min(1, availH / (isPhone ? 620 : 680));
    var densityScale = count >= 8 ? 0.90 : 1;
    var bScale = isPhone ? Math.max(0.72, Math.min(0.95, Math.min(wScale, hScale) * densityScale)) : densityScale;
    stageEl.style.setProperty("--b-scale", bScale.toFixed(3));

    /* Symmetrical equal-radius circular ring centred in the visible stage */
    var centerW = isPhone
      ? Math.max(132, Math.min(176, availW * 0.42))
      : Math.max(210, Math.min(285, availW * 0.28));
    var centerH = isPhone ? 78 : Math.max(106, Math.min(130, availH * 0.20));

    var pad = isPhone ? 10 : 16;
    var edgePad = isPhone ? 8 : 14;
    var childW, childH, rx, ry;
    if (count === 0) {
      childW = 200; childH = 96; rx = 0; ry = 0;
    } else if (count <= 9) {
      var ringN = Math.max(count, 2);
      var baseChildW = isPhone
        ? (count <= 4 ? Math.min(136, availW * 0.36) : Math.min(118, availW * 0.31))
        : Math.max(168, Math.min(248, (availW * 0.74) / Math.max(2.5, Math.sqrt(count) * 1.42)));
      var baseChildH = isPhone
        ? (count <= 4 ? 70 : 62)
        : Math.max(84, Math.min(112, availH * (count <= 5 ? 0.185 : 0.155)));

      // Compute exact angle extents for equal angular spacing starting at 12 o'clock (-pi/2)
      var maxAbsCos = 0, maxAbsSin = 0;
      for (var ai = 0; ai < count; ai++) {
        var angA = -Math.PI / 2 + (2 * Math.PI * ai) / count;
        var ac = Math.abs(Math.cos(angA));
        var as = Math.abs(Math.sin(angA));
        if (ac > maxAbsCos) maxAbsCos = ac;
        if (as > maxAbsSin) maxAbsSin = as;
      }

      // Compute true circular radius R = min(maxRx, maxRy) with zero overlap & zero clipping
      function computeCircleR(cW, cH, kW, kH) {
        var mRx = maxAbsCos > 0.01 ? (availW / 2 - kW / 2 - edgePad) / maxAbsCos : Infinity;
        var mRy = maxAbsSin > 0.01 ? (availH / 2 - kH / 2 - edgePad) / maxAbsSin : Infinity;
        var maxFit = Math.min(mRx, mRy);
        var minClear = 0;
        var semiA = cW * 0.5 + kW * 0.5 + pad;
        var semiB = cH * 0.5 + kH * 0.5 + pad;
        for (var ci = 0; ci < count; ci++) {
          var angC = -Math.PI / 2 + (2 * Math.PI * ci) / count;
          var req = 1 / Math.hypot(Math.cos(angC) / semiA, Math.sin(angC) / semiB);
          if (req > minClear) minClear = req;
        }
        return { maxFit: maxFit, minClear: minClear };
      }

      var fit = computeCircleR(centerW, centerH, baseChildW, baseChildH);
      // If bubbles are too large to clear the centre inside the viewport circle, scale down cleanly
      for (var step = 0; step < 6 && fit.minClear > fit.maxFit; step++) {
        centerW = Math.max(96, Math.round(centerW * 0.92));
        centerH = Math.max(54, Math.round(centerH * 0.92));
        baseChildW = Math.max(92, Math.round(baseChildW * 0.92));
        baseChildH = Math.max(50, Math.round(baseChildH * 0.92));
        fit = computeCircleR(centerW, centerH, baseChildW, baseChildH);
      }

      var R = Math.max(76, Math.min(fit.maxFit, Math.max(fit.minClear * 1.08, fit.maxFit * (isPhone ? 0.96 : 0.92))));

      // Ensure equal-spaced adjacent chords along circle R fit outer ovals without overlap
      var chordPerItem = (2 * Math.PI * R) / ringN;
      var maxOvalSpan = Math.max(88, chordPerItem - pad);
      if (baseChildW > maxOvalSpan * 1.15) {
        var shrink = (maxOvalSpan * 1.15) / baseChildW;
        baseChildW = Math.max(92, Math.round(baseChildW * shrink));
        baseChildH = Math.max(50, Math.round(baseChildH * shrink));
        fit = computeCircleR(centerW, centerH, baseChildW, baseChildH);
        R = Math.max(76, Math.min(fit.maxFit, Math.max(fit.minClear * 1.08, fit.maxFit * (isPhone ? 0.96 : 0.92))));
      }

      rx = R;
      ry = R;
      childW = baseChildW;
      childH = baseChildH;
    } else {
      childW = isPhone ? 116 : Math.max(160, Math.min(205, availW * 0.17));
      childH = isPhone ? 58 : 80;
      var Rbig = Math.max(90, Math.min(availW / 2 - childW / 2 - 10, availH / 2 - childH / 2 - 10));
      rx = Rbig;
      ry = Rbig;
    }

    canvasEl.innerHTML = "";
    linksEl.innerHTML = "";
    linksEl.setAttribute("viewBox", "0 0 " + w + " " + h);

    var positions = [];
    var angles = [];
    var i;
    if (count > 0 && count <= 9) {
      var startAng = -Math.PI / 2;
      for (i = 0; i < count; i++) {
        var ang = startAng + (2 * Math.PI * i) / count;
        angles.push(ang);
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
        angles.push(a1);
        positions.push({ x: cx + Math.cos(a1) * rx * 0.62, y: cy + Math.sin(a1) * ry * 0.62 });
      }
      for (i = 0; i < outerN; i++) {
        var a2 = -Math.PI / 2 + Math.PI / outerN + (2 * Math.PI * i) / outerN;
        angles.push(a2);
        positions.push({ x: cx + Math.cos(a2) * rx, y: cy + Math.sin(a2) * ry });
      }
    }

    var svgNS = "http://www.w3.org/2000/svg";
    var isSeqCluster = (!showingRefs && !showingOt && !!focusedNode.sequence && count >= 2);
    if (!isSeqCluster) {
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
    }

    function drawContinuousSequencePath(cPt, pts, cHalfW, cHalfH, oBoxes) {
      linksEl.querySelectorAll(".b-seq-line, .b-seq-arrow").forEach(function (el) { el.remove(); });
      if (!pts || pts.length < 2) return;

      function addStraightSeqLink(fromPt, toPt, fromHW, fromHH, toHW, toHH, segRole) {
        var ln = document.createElementNS(svgNS, "line");
        ln.setAttribute("class", "b-seq-line");
        ln.setAttribute("data-seq-seg", segRole);
        ln.setAttribute("x1", fromPt.x.toFixed(1));
        ln.setAttribute("y1", fromPt.y.toFixed(1));
        ln.setAttribute("x2", toPt.x.toFixed(1));
        ln.setAttribute("y2", toPt.y.toFixed(1));
        linksEl.appendChild(ln);

        var dx = toPt.x - fromPt.x, dy = toPt.y - fromPt.y;
        var dist = Math.hypot(dx, dy) || 1;
        var ux = dx / dist, uy = dy / dist;
        // Edge intersection distance on ellipse with semi-axes (hw, hh)
        function edgeDist(hw, hh) {
          var a = Math.max(12, hw || 40), b = Math.max(12, hh || 22);
          return 1 / Math.hypot(ux / a, uy / b);
        }
        var d1 = edgeDist(fromHW, fromHH);
        var d2 = edgeDist(toHW, toHH);
        var midD = (d1 + (dist - d2)) * 0.5;
        if (!isFinite(midD) || midD <= 0 || midD >= dist) midD = dist * 0.5;
        var ax = fromPt.x + ux * midD;
        var ay = fromPt.y + uy * midD;
        var deg = Math.atan2(dy, dx) * 180 / Math.PI;
        var arr = document.createElementNS(svgNS, "polygon");
        arr.setAttribute("class", "b-seq-arrow");
        arr.setAttribute("data-seq-seg", segRole);
        arr.setAttribute("points", "11,0 -7,-7 -4.5,0 -7,7");
        arr.setAttribute("transform", "translate(" + ax.toFixed(1) + "," + ay.toFixed(1) + ") rotate(" + deg.toFixed(1) + ")");
        linksEl.appendChild(arr);
      }

      // 1. Centre -> First bubble
      var b0 = oBoxes && oBoxes[0];
      addStraightSeqLink(cPt, pts[0], cHalfW, cHalfH, b0 ? b0.hw : childW * 0.5, b0 ? b0.hh : childH * 0.5, "start");

      // 2. First -> ... -> Last bubble along outer ring using quadratic Bezier with exact B(0.5) midpoint & B'(0.5) tangent
      for (var si = 0; si < pts.length - 1; si++) {
        var sp1 = pts[si], sp2 = pts[si + 1];
        var r1 = Math.hypot(sp1.x - cPt.x, sp1.y - cPt.y);
        var r2 = Math.hypot(sp2.x - cPt.x, sp2.y - cPt.y);
        var rAvg = (r1 + r2) * 0.5;
        var aS = Math.atan2(sp1.y - cPt.y, sp1.x - cPt.x);
        var aE = Math.atan2(sp2.y - cPt.y, sp2.x - cPt.x);
        var dA = aE - aS;
        while (dA <= 0) dA += Math.PI * 2;
        var aM = aS + dA * 0.5;
        var midTargetX = cPt.x + Math.cos(aM) * rAvg;
        var midTargetY = cPt.y + Math.sin(aM) * rAvg;
        // Control point P1 so quadratic Bezier passes through midTarget at t=0.5: B(0.5) = 0.25*P0 + 0.5*P1 + 0.25*P2
        var ctrlX = 2 * midTargetX - 0.5 * (sp1.x + sp2.x);
        var ctrlY = 2 * midTargetY - 0.5 * (sp1.y + sp2.y);

        var sPath = document.createElementNS(svgNS, "path");
        sPath.setAttribute("class", "b-seq-line");
        sPath.setAttribute("data-seq-seg", "step-" + si);
        sPath.setAttribute(
          "d",
          "M " + sp1.x.toFixed(1) + " " + sp1.y.toFixed(1) +
          " Q " + ctrlX.toFixed(1) + " " + ctrlY.toFixed(1) + " " +
          sp2.x.toFixed(1) + " " + sp2.y.toFixed(1)
        );
        linksEl.appendChild(sPath);

        // Exact Bezier midpoint B(0.5) and exact tangent B'(0.5) = P2 - P0
        var mx = 0.25 * sp1.x + 0.5 * ctrlX + 0.25 * sp2.x;
        var my = 0.25 * sp1.y + 0.5 * ctrlY + 0.25 * sp2.y;
        var deg = Math.atan2(sp2.y - sp1.y, sp2.x - sp1.x) * 180 / Math.PI;
        var arr = document.createElementNS(svgNS, "polygon");
        arr.setAttribute("class", "b-seq-arrow");
        arr.setAttribute("data-seq-seg", "step-" + si);
        arr.setAttribute("points", "11,0 -7,-7 -4.5,0 -7,7");
        arr.setAttribute("transform", "translate(" + mx.toFixed(2) + "," + my.toFixed(2) + ") rotate(" + deg.toFixed(2) + ")");
        linksEl.appendChild(arr);
      }

      // 3. Last bubble -> Centre
      var bLast = oBoxes && oBoxes[pts.length - 1];
      addStraightSeqLink(pts[pts.length - 1], cPt, bLast ? bLast.hw : childW * 0.5, bLast ? bLast.hh : childH * 0.5, cHalfW, cHalfH, "end");
    }

    if (showingSingleOt) {
      var singleOtObj = getOtQuotes(parentRefObj)[focusedOtIdx];
      canvasEl.appendChild(makeOtBubbleEl(singleOtObj, focusedOtIdx, parentRefObj, true, cx, cy, centerW, centerH));
      if (hintEl) hintEl.textContent = "Tap the centre OT oval to toggle reading • Use Higher Levels to step back";
    } else if (showingSingleRef) {
      canvasEl.appendChild(makeRefBubbleEl(parentRefObj, focusedRefIdx, true, cx, cy, centerW, centerH));
      if (hintEl) hintEl.textContent = "Tap the centre Bible ref oval to toggle reading • Use Higher Levels to step back";
    } else if (showingOt) {
      canvasEl.appendChild(makeRefBubbleEl(parentRefObj, focusedRefIdx, true, cx, cy, centerW, centerH));
      for (i = 0; i < count; i++) {
        var otEl = makeOtBubbleEl(orbitItems[i], i, parentRefObj, false, positions[i].x, positions[i].y, childW, childH);
        otEl.style.animationDelay = Math.min(i * 22, 160) + "ms";
        canvasEl.appendChild(otEl);
      }
      if (hintEl) hintEl.textContent = "Tap an outer OT oval to centre & read • Tap the centre ref to read & listen";
    } else {
      /* Clockwise circular/elliptical Sequence dotted arc (0 -> 1 -> ... -> count-1, stopping open at last) */
      if (isSeqCluster) {
        drawContinuousSequencePath({ x: cx, y: cy }, positions, centerW * 0.5, centerH * 0.5, null);
      }

      canvasEl.appendChild(makeTopicBubbleEl(focusedNode, true, cx, cy, centerW, centerH));
      for (i = 0; i < count; i++) {
        var oEl = showingRefs
          ? makeRefBubbleEl(orbitItems[i], i, false, positions[i].x, positions[i].y, childW, childH)
          : makeTopicBubbleEl(orbitItems[i], false, positions[i].x, positions[i].y, childW, childH, i);
        oEl.style.animationDelay = Math.min(i * 22, 160) + "ms";
        canvasEl.appendChild(oEl);

      }
      /* Post-render zero-overlap & even-spread solver across centre, outer topics, and opened Bible refs */
      var symRingSettled = false;
      (function resolveNonOverlap() {
        var stageR = stageEl.getBoundingClientRect();
        var padEdge = 6;
        var minLeft = (isPhone ? 8 : (col1W + 8));
        var maxRight = (!isPhone && w >= 780) ? (w - panelReserveW) : (w - padEdge);
        var minTop = topSafe;
        var maxBottom = h - bottomSafe;
        var gap = isPhone ? 6 : 10;
        var nodes = Array.from(canvasEl.querySelectorAll(".b-node"));
        if (!nodes.length) return;

        // BUB-006: Single true-circle path — no oval origW/origH snapshots
        var curScale = bScale;

        function measureBoxes() {
          var sr = stageEl.getBoundingClientRect();
          return nodes.map(function (nd) {
            var r = nd.getBoundingClientRect();
            return {
              el: nd,
              isCenter: nd.classList.contains("b-center"),
              isRef: nd.classList.contains("b-ref-node"),
              cx: parseFloat(nd.style.left) || (r.left - sr.left + r.width / 2),
              cy: parseFloat(nd.style.top) || (r.top - sr.top + r.height / 2),
              hw: r.width / 2,
              hh: r.height / 2,
              r: Math.max(r.width, r.height) / 2
            };
          });
        }

        function countOverlaps(boxes) {
          var ov = 0;
          for (var a = 0; a < boxes.length; a++) {
            for (var b = a + 1; b < boxes.length; b++) {
              var dist = Math.hypot(boxes[b].cx - boxes[a].cx, boxes[b].cy - boxes[a].cy);
              if (dist < (boxes[a].r + boxes[b].r + gap - 1)) {
                ov++;
              }
            }
          }
          return ov;
        }

        function applyBoxes(boxes) {
          for (var k = 0; k < boxes.length; k++) {
            boxes[k].el.style.left = boxes[k].cx.toFixed(1) + "px";
            boxes[k].el.style.top = boxes[k].cy.toFixed(1) + "px";
          }
        }

        function relax(boxes, iters) {
          for (var it = 0; it < iters; it++) {
            var moved = false;
            for (var a = 0; a < boxes.length; a++) {
              for (var b = a + 1; b < boxes.length; b++) {
                var A = boxes[a], B = boxes[b];
                var dx = B.cx - A.cx;
                var dy = B.cy - A.cy;
                var dist = Math.hypot(dx, dy);
                var need = A.r + B.r + gap;
                if (dist < need) {
                  moved = true;
                  var pen = need - dist;
                  var ux, uy;
                  if (dist < 0.01) {
                    var ang = (a * 1.7 + b * 2.3);
                    ux = Math.cos(ang);
                    uy = Math.sin(ang);
                  } else {
                    ux = dx / dist;
                    uy = dy / dist;
                  }
                  var wA = A.isCenter ? 0.15 : (A.isRef ? 0.65 : 0.5);
                  var wB = B.isCenter ? 0.15 : (B.isRef ? 0.65 : 0.5);
                  var wSum = wA + wB || 1;
                  wA /= wSum; wB /= wSum;
                  A.cx -= ux * pen * wA;
                  A.cy -= uy * pen * wA;
                  B.cx += ux * pen * wB;
                  B.cy += uy * pen * wB;
                }
              }
            }
            // Clamp all bubbles strictly inside safe viewport bounds
            for (var k = 0; k < boxes.length; k++) {
              var bx = boxes[k];
              bx.cx = Math.max(minLeft + bx.hw, Math.min(maxRight - bx.hw, bx.cx));
              bx.cy = Math.max(minTop + bx.hh, Math.min(maxBottom - bx.hh, bx.cy));
            }
            if (!moved) break;
          }
          applyBoxes(boxes);
        }

        function circleBoundaryRadius(rx, ry) { return Math.max(rx, ry); }

        // BUB-006: Every bubble is a true circle (width === height, border-radius: 50%).
        // Inner (centre) circle sizes independently as small as it needs;
        // all outer bubbles share ONE uniform diameter matching the largest outer bubble needed.
        function applyCircleSize(el, d) {
          var dia = Math.round(d);
          var isHex = el.classList.contains("b-child") && el.dataset.childCount === "0";
          var isCenterPad = el.classList.contains("b-center");
          var padY = isCenterPad ? Math.max(14, Math.round(dia * (isHex ? 0.16 : 0.13))) : Math.max(8, Math.round(dia * (isHex ? 0.10 : 0.08)));
          var padX = isCenterPad ? Math.max(16, Math.round(dia * (isHex ? 0.18 : 0.14))) : Math.max(10, Math.round(dia * (isHex ? 0.12 : 0.09)));
          el.style.width = dia + "px";
          el.style.minWidth = dia + "px";
          el.style.maxWidth = dia + "px";
          el.style.height = dia + "px";
          el.style.minHeight = dia + "px";
          el.style.maxHeight = dia + "px";
          el.style.padding = padY + "px " + padX + "px";
          return padX;
        }

        // BUB-012: Measure minimum true-circle diameter using exact inscribed circular chord geometry
        // so every visible slot (top, title, divider, bottom) sits strictly inside the circle border.
        function measureMinCircleDiameter(el, minD, maxD) {
          var topEl = el.querySelector(".b-slot-top");
          var titEl = el.querySelector(".b-node-title");
          var botEl = el.querySelector(".b-slot-bot");
          var slots = [];
          if (topEl && topEl.children.length) slots.push(topEl);
          if (titEl) slots.push(titEl);
          if (botEl && botEl.children.length) slots.push(botEl);

          var lo = Math.round(minD);
          var hi = Math.round(maxD);
          var best = hi;
          while (lo <= hi) {
            var mid = (lo + hi) >> 1;
            applyCircleSize(el, mid);
            var fits = (el.scrollWidth <= el.clientWidth + 1) && (el.scrollHeight <= el.clientHeight + 1) &&
                       (Math.abs(el.offsetWidth - mid) <= 1) && (Math.abs(el.offsetHeight - mid) <= 1) &&
                       (!titEl || titEl.scrollWidth <= titEl.clientWidth + 1);
            // BUB-014: Limit bubble titles to at most 3 wrapped lines so circles grow wider instead of stacking 1-2 words per line
            if (fits && titEl) {
              var csTit = window.getComputedStyle(titEl);
              var titLh = parseFloat(csTit.lineHeight);
              if (!titLh || isNaN(titLh)) titLh = (parseFloat(csTit.fontSize) || 14) * 1.25;
              var titLines = Math.round(titEl.offsetHeight / titLh);
              if (titLines > 3) fits = false;
            }
            if (fits) {
              if (botEl && botEl.children.length && titEl) {
                var trChk = titEl.getBoundingClientRect();
                var brChk = botEl.getBoundingClientRect();
                if (trChk.bottom + 3 > brChk.top) fits = false;
              }
              var er = el.getBoundingClientRect();
              var scaleX = (er.width > 0 && el.offsetWidth > 0) ? (er.width / el.offsetWidth) : 1;
              var R = (el.offsetWidth * 0.5) - 4; // inner radius inside border
              var Rtitle = (el.offsetWidth * 0.5) - 12; // comfortable inner padding for title text
              var cyEl = er.top + er.height * 0.5;
              for (var si = 0; si < slots.length; si++) {
                var sl = slots[si];
                var sr = sl.getBoundingClientRect();
                var yTop = (sr.top - cyEl) / scaleX;
                var yBot = (sr.bottom - cyEl) / scaleX;
                var maxAbsY = Math.max(Math.abs(yTop), Math.abs(yBot));
                // Measure tightest actual content width (badge or text) so full-width flex boxes don't over-report
                var contentW = sr.width / scaleX;
                if (sl === botEl || sl === topEl) {
                  var maxChildW = 0;
                  for (var ci = 0; ci < sl.children.length; ci++) {
                    var cr = sl.children[ci].getBoundingClientRect();
                    var cw = cr.width / scaleX;
                    if (cw > maxChildW) maxChildW = cw;
                  }
                  if (maxChildW > 0) contentW = Math.min(contentW, maxChildW + 4);
                } else if (sl === titEl && !el.classList.contains("b-center")) {
                  // Measure each rendered text line, not the full-width title container.
                  var textRange = document.createRange();
                  textRange.selectNodeContents(titEl);
                  var textLines = textRange.getClientRects();
                  var centerX = er.left + er.width * 0.5;
                  for (var tl = 0; tl < textLines.length; tl++) {
                    var line = textLines[tl];
                    if (!line.width || !line.height) continue;
                    var lineX = Math.max(Math.abs(line.left - centerX), Math.abs(line.right - centerX)) / scaleX;
                    var lineY = Math.max(Math.abs(line.top - cyEl), Math.abs(line.bottom - cyEl)) / scaleX;
                    if (Math.hypot(lineX, lineY) > R - 4) {
                      fits = false;
                      break;
                    }
                  }
                  continue;
                } else if (sl === titEl) {
                  contentW = Math.max(sl.scrollWidth, sr.width / scaleX);
                }
                var hw = contentW * 0.5;
                var rLim = (sl === titEl) ? Rtitle : R;
                if (maxAbsY >= rLim || Math.hypot(hw, maxAbsY) > rLim) {
                  fits = false;
                  break;
                }
              }
            }
            if (fits) {
              best = mid;
              hi = mid - 1;
            } else {
              lo = mid + 1;
            }
          }
          var finalD = Math.min(maxD, best + 2);
          applyCircleSize(el, finalD);
          return finalD;
        }

        var centerElNode = Array.prototype.find.call(nodes, function (n) { return n.classList.contains("b-center"); });
        var outerElNodes = Array.prototype.filter.call(nodes, function (n) {
          return !n.classList.contains("b-center");
        });

        // Rank-based equal-step sizing (Sir, 26 Dec 2026):
        // 0 sub-bubbles is the smallest size (rank 0); each next higher distinct sub-bubble
        // count on the ring steps up by the exact same increment (stepPx), regardless of raw count.
        function sizeTrueCircles(stepScale) {
          var sMul = (typeof stepScale === "number" && stepScale > 0) ? stepScale : 1;
          var minCenterD = isPhone ? 68 : 80;
          var minOuterD = isPhone ? 84 : 100;
          var maxCircleD = isPhone ? 220 : 320;
          var stepPx = Math.max(isPhone ? 3 : 4, Math.round((isPhone ? 6 : 8) * sMul));
          var dCenter = centerElNode ? measureMinCircleDiameter(centerElNode, minCenterD, maxCircleD) : minCenterD;

          var counts = [];
          var distinctSet = {};
          var distinct = [];
          var neededArr = [];
          for (var oi = 0; oi < outerElNodes.length; oi++) {
            var c = parseInt(outerElNodes[oi].dataset.childCount || "0", 10) || 0;
            counts.push(c);
            if (!distinctSet[c]) {
              distinctSet[c] = true;
              distinct.push(c);
            }
            neededArr.push(measureMinCircleDiameter(outerElNodes[oi], minOuterD, maxCircleD));
          }
          distinct.sort(function (a, b) { return a - b; });
          var rankOf = {};
          var hasZero = distinct.length > 0 && distinct[0] === 0;
          for (var di = 0; di < distinct.length; di++) {
            rankOf[distinct[di]] = hasZero ? di : (di + 1);
          }

          var dBase = minOuterD;
          for (var bi = 0; bi < outerElNodes.length; bi++) {
            var r = rankOf[counts[bi]] || 0;
            var reqBase = neededArr[bi] - r * stepPx;
            if (reqBase > dBase) dBase = reqBase;
          }

          var dOuterMax = minOuterD;
          var dOuters = [];
          for (var oj = 0; oj < outerElNodes.length; oj++) {
            var rj = rankOf[counts[oj]] || 0;
            var dj = Math.min(maxCircleD, Math.round(dBase + rj * stepPx));
            applyCircleSize(outerElNodes[oj], dj);
            dOuters.push(dj);
            if (dj > dOuterMax) dOuterMax = dj;
          }

          return { dCenter: dCenter, dOuter: dOuterMax, dOuters: dOuters };
        }

        var isSingleSymRing = (count > 0 && count <= 9 && angles.length === count && outerElNodes.length === count && centerElNode);
        if (isSingleSymRing) {
          var minAdjGapTarget = isPhone ? 14 : 24;
          var stepScale = 1;
          var circleSizes = sizeTrueCircles(stepScale);

          function evalCircleRing(dC, dOuters) {
            var rC = dC * 0.5;
            var maxRO = 0;
            for (var k = 0; k < dOuters.length; k++) {
              if (dOuters[k] * 0.5 > maxRO) maxRO = dOuters[k] * 0.5;
            }
            var rMinCenter = rC + maxRO + Math.max(gap, isPhone ? 14 : 26);
            var rMinAdj = 0;
            if (count >= 2) {
              var sinHalf = Math.sin(Math.PI / count);
              for (var p = 0; p < count; p++) {
                var rA = dOuters[p] * 0.5;
                var rB = dOuters[(p + 1) % count] * 0.5;
                var need = (rA + rB + minAdjGapTarget) / (2 * sinHalf);
                if (need > rMinAdj) rMinAdj = need;
              }
            }
            var rMin = Math.max(rMinCenter, rMinAdj);

            // Exact regular symmetric angles: 360° / N starting at 12 o'clock (-pi/2)
            var th = [];
            var rMax = Infinity;
            for (var i0 = 0; i0 < count; i0++) {
              var a0 = -Math.PI / 2 + (2 * Math.PI * i0) / count;
              th.push(a0);
              var rI = dOuters[i0] * 0.5;
              var cA = Math.cos(a0);
              var sA = Math.sin(a0);
              if (cA < -0.001) rMax = Math.min(rMax, (cx - minLeft - rI) / (-cA));
              if (cA > 0.001) rMax = Math.min(rMax, (maxRight - cx - rI) / cA);
              if (sA < -0.001) rMax = Math.min(rMax, (cy - minTop - rI) / (-sA));
              if (sA > 0.001) rMax = Math.min(rMax, (maxBottom - cy - rI) / sA);
            }
            if (!isFinite(rMax)) rMax = rMin;
            return { th: th, rMin: rMin, rMinCenter: rMinCenter, rMax: rMax, fits: (rMin <= rMax) };
          }

          var ringFit = evalCircleRing(circleSizes.dCenter, circleSizes.dOuters);
          // Shrink the outer circles themselves until the symmetric ring fits with clear gaps.
          if (!ringFit.fits) {
            var initialOuters = circleSizes.dOuters.slice();
            var fitScale = 1;
            for (var sAttempt = 0; sAttempt < 100 && !ringFit.fits; sAttempt++) {
              fitScale -= 0.01;
              var fitted = initialOuters.map(function (d, idx) {
                var nextD = Math.max(40, Math.floor(d * fitScale));
                applyCircleSize(outerElNodes[idx], nextD);
                return nextD;
              });
              circleSizes.dOuters = fitted;
              circleSizes.dOuter = Math.max.apply(null, fitted);
              ringFit = evalCircleRing(circleSizes.dCenter, circleSizes.dOuters);
            }
            // On narrow screens, reduce the title only as much as needed to keep it inside.
            outerElNodes.forEach(function (el) {
              var title = el.querySelector(".b-node-title");
              if (!title) return;
              var font = parseFloat(window.getComputedStyle(title).fontSize) || 14;
              for (var ft = 0; ft < 30; ft++) {
                var bounds = el.getBoundingClientRect();
                var scale = bounds.width / (el.offsetWidth || bounds.width || 1);
                var range = document.createRange();
                range.selectNodeContents(title);
                var lines = Array.from(range.getClientRects());
                var limit = el.offsetWidth * 0.5 - (el.dataset.childCount === "0" ? el.offsetWidth * 0.16 : 7);
                var bottom = el.querySelector(".b-slot-bot");
                var bottomRect = bottom && bottom.children.length ? bottom.getBoundingClientRect() : null;
                var overflow = title.scrollWidth > title.clientWidth + 1 || lines.some(function (line) {
                  if (!line.width || !line.height) return false;
                  var dx = Math.max(Math.abs(line.left - (bounds.left + bounds.width / 2)), Math.abs(line.right - (bounds.left + bounds.width / 2))) / scale;
                  var dy = Math.max(Math.abs(line.top - (bounds.top + bounds.height / 2)), Math.abs(line.bottom - (bounds.top + bounds.height / 2))) / scale;
                  return Math.hypot(dx, dy) > limit || (bottomRect && line.bottom + 2 > bottomRect.top);
                });
                if (!overflow || font <= 8) break;
                font = Math.max(8, font - 0.5);
                title.style.setProperty("font-size", font + "px", "important");
              }
            });
          }

          var R_final;
          if (ringFit.fits) {
            var desiredR = Math.max(ringFit.rMin, ringFit.rMinCenter + (isPhone ? 24 : 56));
            var expandedR = ringFit.rMin + (ringFit.rMax - ringFit.rMin) * (isPhone ? 0.55 : 0.72);
            R_final = Math.max(ringFit.rMin, Math.min(ringFit.rMax, Math.max(desiredR, expandedR)));
          } else {
            R_final = Math.max(ringFit.rMinCenter, ringFit.rMax);
          }

          centerElNode.style.left = cx.toFixed(1) + "px";
          centerElNode.style.top = cy.toFixed(1) + "px";
          var settledPts = [];
          var settledBoxes = [];
          for (var i1 = 0; i1 < count; i1++) {
            angles[i1] = ringFit.th[i1];
            var px = cx + Math.cos(angles[i1]) * R_final;
            var py = cy + Math.sin(angles[i1]) * R_final;
            outerElNodes[i1].style.left = px.toFixed(1) + "px";
            outerElNodes[i1].style.top = py.toFixed(1) + "px";
            settledPts.push({ x: px, y: py });
            var rHalfI = circleSizes.dOuters[i1] * 0.5;
            settledBoxes.push({ hw: rHalfI, hh: rHalfI });
          }

          var spokeSel = (showingRefs || showingOt) ? "line.b-link-line:not(.ref-stack-link)" : "line.b-link-line:not(.ref-link):not(.ref-stack-link)";
          var allSpokes = linksEl.querySelectorAll(spokeSel);
          for (var ls = 0; ls < Math.min(allSpokes.length, count); ls++) {
            allSpokes[ls].setAttribute("x1", cx.toFixed(1));
            allSpokes[ls].setAttribute("y1", cy.toFixed(1));
            allSpokes[ls].setAttribute("x2", settledPts[ls].x.toFixed(1));
            allSpokes[ls].setAttribute("y2", settledPts[ls].y.toFixed(1));
          }

          if (isSeqCluster) {
            drawContinuousSequencePath({ x: cx, y: cy }, settledPts, circleSizes.dCenter * 0.5, circleSizes.dCenter * 0.5, settledBoxes);
          }
          if (countOverlaps(measureBoxes()) === 0) {
            symRingSettled = true;
          }
        } else {
          sizeTrueCircles();
          var boxes = measureBoxes();
          relax(boxes, 36);

          // If any overlap still remains (crowded phone/iPad or many open refs), scale down smoothly and re-relax
          for (var attempt = 0; attempt < 5; attempt++) {
            boxes = measureBoxes();
            if (countOverlaps(boxes) === 0) break;
            curScale = Math.max(0.46, curScale * 0.87);
            stageEl.style.setProperty("--b-scale", curScale.toFixed(3));
            // BUB-006: keep every bubble a true circle (width === height) even when scaling down
            sizeTrueCircles();
            boxes = measureBoxes();
            relax(boxes, 44);
          }
        }

        // Resync SVG spoke lines so every line connects cleanly to the settled bubble centers
        var centerNode = canvasEl.querySelector(".b-node.b-center");
        var childNodes = Array.from(canvasEl.querySelectorAll(".b-node.b-child:not(.b-ref-node)"));
        if (centerNode && childNodes.length) {
          var ccx = parseFloat(centerNode.style.left) || cx;
          var ccy = parseFloat(centerNode.style.top) || cy;
          if (isSeqCluster) {
            var cRect = centerNode.getBoundingClientRect();
            var rPts = childNodes.map(function (cn) { return { x: parseFloat(cn.style.left) || 0, y: parseFloat(cn.style.top) || 0 }; });
            var rBoxes = childNodes.map(function (cn) { var cr = cn.getBoundingClientRect(); return { hw: cr.width * 0.5, hh: cr.height * 0.5 }; });
            drawContinuousSequencePath({ x: ccx, y: ccy }, rPts, cRect.width * 0.5, cRect.height * 0.5, rBoxes);
          } else {
            var spokeLines = linksEl.querySelectorAll("line.b-link-line:not(.ref-link)");
            for (var li = 0; li < Math.min(spokeLines.length, childNodes.length); li++) {
              spokeLines[li].setAttribute("x1", ccx.toFixed(1));
              spokeLines[li].setAttribute("y1", ccy.toFixed(1));
              spokeLines[li].setAttribute("x2", (parseFloat(childNodes[li].style.left) || 0).toFixed(1));
              spokeLines[li].setAttribute("y2", (parseFloat(childNodes[li].style.top) || 0).toFixed(1));
            }
          }
        }
        // Resync ref connector lines when refs are fanned beside an outer bubble
        if (!showingRefs && besideRefsNodeId) {
          var hostNode = canvasEl.querySelector('.b-node[data-speech-key="topic:' + besideRefsNodeId + '"]');
          var refNodes = Array.from(canvasEl.querySelectorAll(".b-node.b-ref-node"));
          var refLines = linksEl.querySelectorAll("line.b-link-line.ref-link");
          if (hostNode && refNodes.length && refLines.length) {
            var hx = parseFloat(hostNode.style.left) || 0;
            var hy = parseFloat(hostNode.style.top) || 0;
            for (var rli = 0; rli < Math.min(refLines.length, refNodes.length); rli++) {
              refLines[rli].setAttribute("x1", hx.toFixed(1));
              refLines[rli].setAttribute("y1", hy.toFixed(1));
              refLines[rli].setAttribute("x2", (parseFloat(refNodes[rli].style.left) || 0).toFixed(1));
              refLines[rli].setAttribute("y2", (parseFloat(refNodes[rli].style.top) || 0).toFixed(1));
            }
          }
        }
      })();

      /* Unified zero-overlap always-visible stacked rectangular Bible reference blocks */
      function measureAllBubbleRects() {
        var stageRect0 = stageEl.getBoundingClientRect();
        var arr = [];
        canvasEl.querySelectorAll(".b-node").forEach(function (nd) {
          var r = nd.getBoundingClientRect();
          arr.push({
            left: r.left - stageRect0.left,
            right: r.right - stageRect0.left,
            top: r.top - stageRect0.top,
            bottom: r.bottom - stageRect0.top
          });
        });
        return arr;
      }

      function renderRefStackFor(parentEl, refsList, preferOuterFromCenter, placedRects, compactMode) {
        if (!parentEl || !refsList || !refsList.length) return;
        var stageRect = stageEl.getBoundingClientRect();

        var stackEl = document.createElement("div");
        stackEl.className = "b-ref-stack" + (compactMode ? " b-ref-compact" : "");
        stackEl.setAttribute("role", "list");
        for (var bfi = 0; bfi < refsList.length; bfi++) {
          (function (refObj, rIdx) {
            var rowBtn = document.createElement("button");
            rowBtn.type = "button";
            rowBtn.className = "b-ref-row" + (openSpeechKey === ("ref:" + rIdx) ? " b-active" : "");
            rowBtn.setAttribute("data-speech-key", "ref:" + rIdx);
            rowBtn.setAttribute("data-bubble-kind", "ref");
            var refTxt = String(refObj.ref || "").trim();
            var descTxt = stripHtml(refObj.description || "").trim();
            rowBtn.innerHTML =
              '<strong class="b-ref-cite">' + escHtml(refTxt) + "</strong>" +
              (descTxt ? '<span class="b-ref-sep"> — </span><span class="b-ref-txt">' + escHtml(descTxt) + "</span>" : "");
            rowBtn.title = descTxt ? (refTxt + " — " + descTxt) : refTxt;
            rowBtn.addEventListener("click", function (ev) {
              ev.stopPropagation();
              openRefSpeechBubble(refObj, rIdx, rowBtn);
            });
            if (IS_DEVELOP) rowBtn.__bubbleRef = refObj;
            stackEl.appendChild(rowBtn);
          })(refsList[bfi], bfi);
        }
        canvasEl.appendChild(stackEl);

        var gapPx = compactMode ? 12 : 16;
        var minX = leftSafe;
        var maxX = col2Right;
        var minY = topSafe;
        var maxY = h - bottomSafe;

        function overlapArea(sx, sy, sw, sh, rects) {
          var area = 0;
          var padOv = 4;
          for (var ni = 0; ni < rects.length; ni++) {
            var nr = rects[ni];
            var ox = Math.max(0, Math.min(sx + sw + padOv, nr.right) - Math.max(sx - padOv, nr.left));
            var oy = Math.max(0, Math.min(sy + sh + padOv, nr.bottom) - Math.max(sy - padOv, nr.top));
            area += ox * oy;
          }
          return area;
        }

        var sRect = stackEl.getBoundingClientRect();
        var sw = sRect.width;
        var sh = sRect.height;

        var pRect = parentEl.getBoundingClientRect();
        var pCx = pRect.left - stageRect.left + pRect.width / 2;
        var pCy = pRect.top - stageRect.top + pRect.height / 2;
        var pHw = pRect.width / 2;
        var pHh = pRect.height / 2;

        var order;
        if (!preferOuterFromCenter) {
          order = isPhone ? ["bottom", "right", "left", "top"] : ["right", "left", "bottom", "top"];
        } else {
          var dxDir = pCx - cx;
          var dyDir = pCy - cy;
          if (Math.abs(dxDir) >= Math.abs(dyDir) * 0.65) {
            order = dxDir >= 0 ? ["right", "top", "bottom", "left"] : ["left", "top", "bottom", "right"];
          } else {
            order = dyDir < 0
              ? ((maxX - (pCx + pHw) >= (pCx - pHw) - minX) ? ["right", "left", "top", "bottom"] : ["left", "right", "top", "bottom"])
              : ((maxX - (pCx + pHw) >= (pCx - pHw) - minX) ? ["right", "left", "bottom", "top"] : ["left", "right", "bottom", "top"]);
          }
        }

        function makeCandidate(side, nudge) {
          var sx, sy, x1, y1, x2, y2, fits = true;
          if (side === "right") {
            sx = pCx + pHw + gapPx;
            if (sx + sw > maxX) fits = false;
            sx = Math.min(maxX - sw, Math.max(minX, sx));
            sy = Math.max(minY, Math.min(maxY - sh, pCy - sh / 2 + nudge));
            x1 = pCx + pHw; y1 = pCy;
            x2 = sx; y2 = Math.max(sy + 8, Math.min(sy + sh - 8, pCy));
          } else if (side === "left") {
            sx = pCx - pHw - gapPx - sw;
            if (sx < minX) fits = false;
            sx = Math.max(minX, Math.min(maxX - sw, sx));
            sy = Math.max(minY, Math.min(maxY - sh, pCy - sh / 2 + nudge));
            x1 = pCx - pHw; y1 = pCy;
            x2 = sx + sw; y2 = Math.max(sy + 8, Math.min(sy + sh - 8, pCy));
          } else if (side === "top") {
            sx = Math.max(minX, Math.min(maxX - sw, pCx - sw / 2 + nudge));
            sy = pCy - pHh - gapPx - sh;
            if (sy < minY) fits = false;
            sy = Math.max(minY, Math.min(maxY - sh, sy));
            x1 = pCx; y1 = pCy - pHh;
            x2 = Math.max(sx + 8, Math.min(sx + sw - 8, pCx)); y2 = sy + sh;
          } else {
            sx = Math.max(minX, Math.min(maxX - sw, pCx - sw / 2 + nudge));
            sy = pCy + pHh + gapPx;
            if (sy + sh > maxY) fits = false;
            sy = Math.min(maxY - sh, Math.max(minY, sy));
            x1 = pCx; y1 = pCy + pHh;
            x2 = Math.max(sx + 8, Math.min(sx + sw - 8, pCx)); y2 = sy;
          }
          var ov = overlapArea(sx, sy, sw, sh, placedRects);
          var dist = Math.hypot((sx + sw / 2) - pCx, (sy + sh / 2) - pCy);
          return { side: side, sx: sx, sy: sy, x1: x1, y1: y1, x2: x2, y2: y2, fits: fits, ov: ov, dist: dist };
        }

        var nudges = [0, -36, 36, -78, 78, -120, 120];
        var best = null;
        for (var oi = 0; oi < order.length; oi++) {
          for (var ni2 = 0; ni2 < nudges.length; ni2++) {
            var cand = makeCandidate(order[oi], nudges[ni2]);
            if (cand.fits && cand.ov === 0) {
              best = cand;
              break;
            }
            if (!best || (cand.ov < best.ov) || (cand.ov === best.ov && cand.fits && !best.fits) || (cand.ov === best.ov && cand.fits === best.fits && cand.dist < best.dist)) {
              best = cand;
            }
          }
          if (best && best.fits && best.ov === 0) break;
        }

        stackEl.style.left = best.sx.toFixed(1) + "px";
        stackEl.style.top = best.sy.toFixed(1) + "px";
        placedRects.push({
          left: best.sx,
          right: best.sx + sw,
          top: best.sy,
          bottom: best.sy + sh
        });

        var connLine = document.createElementNS(svgNS, "line");
        connLine.setAttribute("class", "b-link-line ref-stack-link");
        connLine.setAttribute("x1", best.x1.toFixed(1));
        connLine.setAttribute("y1", best.y1.toFixed(1));
        connLine.setAttribute("x2", best.x2.toFixed(1));
        connLine.setAttribute("y2", best.y2.toFixed(1));
        linksEl.appendChild(connLine);
      }

      // Post-layout DOM getBoundingClientRect() zero-overlap guarantee (all cluster sizes including count > 9)
      (function enforceZeroDomOverlap() {
        var MIN_CLEAR = 12;
        var allEls = Array.from(canvasEl.querySelectorAll(".b-node"));
        if (allEls.length < 2) return;
        var padEdge = 6;
        var minLeft = (isPhone ? 8 : (col1W + 8));
        var maxRight = (!isPhone && w >= 780) ? (w - panelReserveW) : (w - padEdge);
        var minTop = topSafe;
        var maxBottom = h - 10;
        function measureDom() {
          var cr = canvasEl.getBoundingClientRect();
          return allEls.map(function (el) {
            var r = el.getBoundingClientRect();
            return {
              el: el,
              isCenter: el.classList.contains("b-center"),
              cx: (r.left - cr.left) + r.width / 2,
              cy: (r.top - cr.top) + r.height / 2,
              hw: r.width / 2,
              hh: r.height / 2,
              r: Math.max(r.width, r.height) / 2
            };
          });
        }
        function countOverlaps(list) {
          var n = 0;
          for (var i = 0; i < list.length; i++) {
            for (var j = i + 1; j < list.length; j++) {
              var a = list[i], b = list[j];
              if (Math.hypot(b.cx - a.cx, b.cy - a.cy) < (a.r + b.r + MIN_CLEAR - 0.5)) {
                n++;
              }
            }
          }
          return n;
        }
        var curBoxes = measureDom();
        // BUB-006: when isSingleSymRing laid out exact 360/N circles with zero circle-to-circle overlap, never push or shrink them
        if (symRingSettled || countOverlaps(curBoxes) === 0) return;

        var cNode = curBoxes.find(function (b) { return b.isCenter; });
        var fx = cNode ? cNode.cx : cx;
        var fy = cNode ? cNode.cy : cy;
        var domScale = parseFloat(stageEl.style.getPropertyValue("--b-scale")) || 1;
        var baseDiameters = allEls.map(function (el) { return Math.max(parseFloat(el.style.width) || el.offsetWidth || 96, parseFloat(el.style.height) || el.offsetHeight || 96); });
        var initialDomScale = domScale;

        for (var outer = 0; outer < 10; outer++) {
          curBoxes = measureDom();
          if (countOverlaps(curBoxes) === 0) break;
          // Separate overlapping outer bubbles inside Column 2 using true circle-to-circle radial push while keeping centre hub fixed at (fx, fy)
          for (var iter = 0; iter < 55; iter++) {
            var moved = false;
            for (var i = 0; i < curBoxes.length; i++) {
              for (var j = i + 1; j < curBoxes.length; j++) {
                var a = curBoxes[i], b = curBoxes[j];
                var dx = b.cx - a.cx;
                var dy = b.cy - a.cy;
                var dist = Math.hypot(dx, dy);
                var need = a.r + b.r + MIN_CLEAR;
                if (dist < need) {
                  moved = true;
                  var pen = (need - dist) + 1.5;
                  var ux, uy;
                  if (dist < 0.01) {
                    var ang = (i * 1.7 + j * 2.3);
                    ux = Math.cos(ang);
                    uy = Math.sin(ang);
                  } else {
                    ux = dx / dist;
                    uy = dy / dist;
                  }
                  var pushX = ux * pen;
                  var pushY = uy * pen;
                  if (a.isCenter) {
                    b.cx += pushX;
                    b.cy += pushY;
                  } else if (b.isCenter) {
                    a.cx -= pushX;
                    a.cy -= pushY;
                  } else {
                    a.cx -= pushX * 0.5;
                    a.cy -= pushY * 0.5;
                    b.cx += pushX * 0.5;
                    b.cy += pushY * 0.5;
                  }
                }
              }
            }
            for (var k = 0; k < curBoxes.length; k++) {
              var bk = curBoxes[k];
              if (bk.isCenter) {
                bk.cx = fx;
                bk.cy = fy;
              } else {
                bk.cx = Math.max(minLeft + bk.hw, Math.min(maxRight - bk.hw, bk.cx));
                bk.cy = Math.max(minTop + bk.hh, Math.min(maxBottom - bk.hh, bk.cy));
              }
            }
            if (!moved) break;
          }
          for (var u = 0; u < curBoxes.length; u++) {
            curBoxes[u].el.style.left = curBoxes[u].cx.toFixed(1) + "px";
            curBoxes[u].el.style.top = curBoxes[u].cy.toFixed(1) + "px";
          }
          if (countOverlaps(measureDom()) === 0) break;
          // Gently scale down bubbles if Column 2 space is tight, then retry separation
          domScale = Math.max(0.36, domScale * 0.88);
          stageEl.style.setProperty("--b-scale", domScale.toFixed(3));
          var ratio = domScale / initialDomScale;
          // BUB-006: scale circle diameters uniformly while preserving true circles (width === height)
          for (var s = 0; s < allEls.length; s++) {
            var baseD = baseDiameters[s] || 96;
            var scaledD = Math.max(66, Math.round(baseD * ratio));
            setBubbleDiameter(allEls[s], scaledD);
          }
        }
        // Resync connector spokes to final settled bubble centres
        var finalBoxes = measureDom();
        var fCenter = finalBoxes.find(function (b) { return b.isCenter; });
        var fKids = finalBoxes.filter(function (b) { return !b.isCenter; });
        var spokeSel2 = (showingRefs || showingOt) ? "line.b-link-line:not(.ref-stack-link)" : "line.b-link-line:not(.ref-link):not(.ref-stack-link)";
        var allSpokes2 = linksEl.querySelectorAll(spokeSel2);
        if (fCenter) {
          for (var ls2 = 0; ls2 < Math.min(allSpokes2.length, fKids.length); ls2++) {
            allSpokes2[ls2].setAttribute("x1", fCenter.cx.toFixed(1));
            allSpokes2[ls2].setAttribute("y1", fCenter.cy.toFixed(1));
            allSpokes2[ls2].setAttribute("x2", fKids[ls2].cx.toFixed(1));
            allSpokes2[ls2].setAttribute("y2", fKids[ls2].cy.toFixed(1));
          }
        }
      })();

      var placedRects = measureAllBubbleRects();
      if (!IS_SCRIPTURE_BUBBLES) {
        if (showingRefs && focusedNode && focusedNode.refs && focusedNode.refs.length > 0) {
          var centerElForRefs = canvasEl.querySelector(".b-node.b-center");
          renderRefStackFor(centerElForRefs, focusedNode.refs, false, placedRects, false);
        } else if (!showingRefs && !showingOt && !showingSingleRef && !showingSingleOt && focusedNode) {
          var compactRefs = visibleRefTopics >= 2;
          for (var bpi = 0; bpi < orbitItems.length; bpi++) {
            if (orbitItems[bpi] && orbitItems[bpi].refs && orbitItems[bpi].refs.length > 0) {
              var bParentEl = canvasEl.querySelector('.b-node.b-child[data-orbit-idx="' + bpi + '"]');
              renderRefStackFor(bParentEl, orbitItems[bpi].refs, true, placedRects, compactRefs);
            }
          }
          if (focusedNode.refs && focusedNode.refs.length > 0) {
            var centerElAlways = canvasEl.querySelector(".b-node.b-center");
            renderRefStackFor(centerElAlways, focusedNode.refs, false, placedRects, compactRefs);
          }
        }
      }

      if (!selectedDescNodeId && orbitMode === "topics" && orbitItems && orbitItems.length > 0 && orbitItems[0]) {
        openDescPanel(orbitItems[0]);
      } else {
        syncSelectedHighlight();
      }
      if (hintEl) {
        hintEl.textContent = "";
      }
    }
    applyCol2Zoom();
    if (pendingRenameId) {
      var rid = pendingRenameId;
      pendingRenameId = null;
      var newEl = canvasEl.querySelector('[data-speech-key="topic:' + rid + '"]');
      if (newEl && nodeById[rid]) {
        setTimeout(function () { startInlineRename(nodeById[rid], newEl); }, 40);
      }
    }
  }

  function focusTopic(id, requestedMode) {
    var next = nodeById[String(id)];
    if (!next) return;
    closeSpeechBubble();
    closeDescPanel();
    focusedNode = next;
    focusedRefIdx = -1;
    besideRefsNodeId = null;
    focusedOtIdx = -1;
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
    focusedOtIdx = -1;
    orbitMode = "ot";
    renderNav();
    renderModeBar();
    renderStage();
    notifyParentL2(focusedNode);
  }

  function focusSingleRef(topicId, refIdx) {
    var next = nodeById[String(topicId)];
    if (!next || !next.refs[refIdx]) return;
    closeSpeechBubble();
    focusedNode = next;
    focusedRefIdx = refIdx;
    focusedOtIdx = -1;
    orbitMode = "ref";
    renderNav();
    renderModeBar();
    renderStage();
    notifyParentL2(focusedNode);
    var anchor = canvasEl.querySelector('[data-speech-key="ref:' + refIdx + '"]');
    if (anchor) openRefSpeechBubble(next.refs[refIdx], refIdx, anchor);
  }

  function focusSingleOt(topicId, refIdx, otIdx) {
    var next = nodeById[String(topicId)];
    if (!next || !next.refs[refIdx]) return;
    var ots = getOtQuotes(next.refs[refIdx]);
    if (!ots[otIdx]) return;
    closeSpeechBubble();
    focusedNode = next;
    focusedRefIdx = refIdx;
    focusedOtIdx = otIdx;
    orbitMode = "ot-single";
    renderNav();
    renderModeBar();
    renderStage();
    notifyParentL2(focusedNode);
    var anchor = canvasEl.querySelector('[data-speech-key="ot:' + otIdx + '"]');
    if (anchor) openOtSpeechBubble(ots[otIdx], otIdx, next.refs[refIdx], anchor);
  }

  function loadAll() {
    syncFontFromParent();
    var wantId = qparam("id");
    isTopicsHomeMode = (qparam("home") === "1" || !wantId);
    var isAdminEnv = /^\/admin(\/|$)/.test(location.pathname);
    var envQ = isAdminEnv ? "&env=admin" : "";
    var t = Date.now();

    Promise.all([
      fetch("/dotl/topics?t=" + t + envQ, { cache: "no-store" }).then(function (r) { return r.json(); }),
      fetch("/dotl/topic-refs?t=" + t + envQ, { cache: "no-store" }).then(function (r) { return r.json(); })
    ])
      .then(function (res) {
        rawTopicsList = Array.isArray(res[0]) ? res[0] : [];
        lastCommittedTopicsJson = JSON.stringify(rawTopicsList);
        rawRefsList = Array.isArray(res[1]) ? res[1] : [];
        lastCommittedRefsJson = JSON.stringify(rawRefsList);

        rootNode = isTopicsHomeMode
          ? buildHomeTree(rawTopicsList, rawRefsList)
          : buildTree(rawTopicsList, rawRefsList, wantId);
        if (!rootNode) {
          canvasEl.innerHTML = '<div style="padding:24px;color:#5a6a72;">No bubbles found for this narrative.</div>';
          return;
        }
        return loadScriptures(rootNode.folder).then(function () {
          var startId = (focusedNode && nodeById[focusedNode.id]) ? focusedNode.id : rootNode.id;
          focusTopic(startId, "topics");
        });
      })
      .catch(function (err) {
        canvasEl.innerHTML = '<div style="padding:24px;color:#9b2c2c;">Could not load bubbles: ' + escHtml(err && err.message ? err.message : String(err)) + "</div>";
      });
  }

  /* ---------- Event Wiring ---------- */
  navEl.addEventListener("click", function (ev) {
    var backOtBtn = ev.target && ev.target.closest && ev.target.closest("[data-back-ot]");
    if (backOtBtn && focusedNode && focusedRefIdx >= 0) {
      focusOtQuotes(focusedNode.id, focusedRefIdx);
      return;
    }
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

  document.addEventListener("keydown", function (ev) {
    if (!IS_DEVELOP) return;
    if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey && (ev.key === "z" || ev.key === "Z")) {
      var t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (undoStack.length > 0) {
        ev.preventDefault();
        performUndo();
      }
    }
  });

  // Column 2 mouse-wheel & finger pinch-to-zoom (bubbles + spokes only)
  var COL2_ZOOM_EXCLUDE = ".b-col1-stack, .b-desc-panel, .b-col4-panel, .b-speech, .b-vpop, .b-modal, .b-drawer, .b-toolbar";
  function isCol2ZoomTarget(target) {
    return !(target && target.closest && target.closest(COL2_ZOOM_EXCLUDE));
  }
  stageEl.addEventListener("wheel", function (ev) {
    if (!isCol2ZoomTarget(ev.target)) return;
    ev.preventDefault();
    var delta = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1);
    var step = ev.ctrlKey ? -delta * 0.01 : -delta * 0.0022;
    setPinchZoom(col2Zoom * Math.exp(step));
  }, { passive: false });

  var pinchStartDist = 0;
  var pinchStartZoom = 1;
  var pinchTouchIds = "";

  function bubbleAreaTarget(target) {
    return !!(target && stageEl && stageEl.contains(target) && isCol2ZoomTarget(target) &&
      !(target.closest && target.closest("input, textarea, select, [contenteditable='true'], .b-speech-scrim")));
  }
  function touchDistance(t) {
    return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;
  }
  function startTouchPinch(t) {
    pinchStartDist = touchDistance(t);
    pinchStartZoom = col2Zoom;
    pinchTouchIds = t[0].identifier + "," + t[1].identifier;
  }

  window.addEventListener("pointerdown", function (ev) {
    if (ev.pointerType !== "touch") {
      if (!bubblePinchActive) bubblePinchSuppressUntil = 0;
      return;
    }
    if (ev.isPrimary) {
      bubbleTouchPointers = {};
      bubblePinchActive = false;
      bubblePinchSuppressUntil = 0;
      pinchStartDist = 0;
    }
    bubbleTouchPointers[ev.pointerId] = ev.target;
    var ids = Object.keys(bubbleTouchPointers);
    if (ids.length >= 2 && ids.every(function (id) { return bubbleAreaTarget(bubbleTouchPointers[id]); })) {
      beginBubblePinch();
    }
  }, true);
  ["pointerup", "pointercancel"].forEach(function (type) {
    window.addEventListener(type, function (ev) {
      if (ev.pointerType === "touch") delete bubbleTouchPointers[ev.pointerId];
    }, true);
  });

  window.addEventListener("touchstart", function (ev) {
    if (!ev.touches) return;
    if (ev.touches.length >= 2) {
      var touches = Array.prototype.slice.call(ev.touches);
      if (touches.every(function (t) { return bubbleAreaTarget(t.target); })) {
        beginBubblePinch();
        startTouchPinch(ev.touches);
        if (ev.cancelable) ev.preventDefault();
      }
    } else if (ev.touches.length === 1) {
      pinchStartDist = 0;
    }
  }, { capture: true, passive: false });

  window.addEventListener("touchmove", function (ev) {
    if (!bubblePinchActive) return;
    if (ev.cancelable) ev.preventDefault();
    if (ev.touches && ev.touches.length >= 2) {
      var ids = ev.touches[0].identifier + "," + ev.touches[1].identifier;
      if (!pinchStartDist || ids !== pinchTouchIds) {
        startTouchPinch(ev.touches);
        return;
      }
      setPinchZoom(pinchStartZoom * (touchDistance(ev.touches) / pinchStartDist));
      bubbleLastTouchPinch = Date.now();
    }
  }, { capture: true, passive: false });

  function finishTouchPinch(ev) {
    if (!bubblePinchActive) return;
    pinchStartDist = 0;
    if (ev.touches && ev.touches.length >= 2) {
      startTouchPinch(ev.touches);
      return;
    }
    if (!ev.touches || ev.touches.length === 0) {
      if (ev.cancelable) ev.preventDefault();
      endBubblePinch();
      bubbleTouchPointers = {};
    }
  }
  window.addEventListener("touchend", finishTouchPinch, { capture: true, passive: false });
  window.addEventListener("touchcancel", finishTouchPinch, { capture: true, passive: false });

  ["click", "dblclick"].forEach(function (type) {
    window.addEventListener(type, function (ev) {
      if (ev.detail !== 0 && bubblePinchSuppressed() && bubbleAreaTarget(ev.target)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    }, true);
  });

  // Safari trackpad gestures; touch pinches are handled above only once.
  var gestureStartZoom = 1;
  stageEl.addEventListener("gesturestart", function (ev) {
    if (!isCol2ZoomTarget(ev.target)) return;
    ev.preventDefault();
    gestureStartZoom = col2Zoom;
  }, { passive: false });
  stageEl.addEventListener("gesturechange", function (ev) {
    if (!isCol2ZoomTarget(ev.target)) return;
    ev.preventDefault();
    if (bubblePinchActive || Date.now() - bubbleLastTouchPinch < 500) return;
    if (typeof ev.scale === "number" && ev.scale > 0) {
      setPinchZoom(gestureStartZoom * ev.scale);
    }
  }, { passive: false });
  stageEl.addEventListener("gestureend", function (ev) {
    if (isCol2ZoomTarget(ev.target) && ev.cancelable) ev.preventDefault();
  }, { passive: false });

  stageEl.addEventListener("dblclick", function (ev) {
    if (!isCol2ZoomTarget(ev.target)) return;
    if (ev.target && ev.target.closest && ev.target.closest(".b-node")) return;
    setCol2Zoom(1);
  });

  stageEl.addEventListener("click", function (ev) {
    if (Date.now() - lastDragEndedAt < 250) return;
    if (canvasEl.querySelector(".b-rename-input")) return;
    if (isEditingCol1Desc) return;
    if (ev.target && ev.target.closest && ev.target.closest(".b-node, .b-ref-stack, .b-desc-panel, .b-col1-desc, .b-nav, .b-toolbar, .b-speech, .b-vpop, button, a, input, textarea, select")) return;
    if (versePopEl && !versePopEl.hidden) { closeScripturePopup(); return; }
    if (rhmEl && !rhmEl.hidden) { closeBubbleMenu(); return; }
    if (speechEl && !speechEl.hidden) { closeSpeechBubble(); return; }
    var hadSelection = !!besideRefsNodeId;
    if (besideRefsNodeId) besideRefsNodeId = null;
    if (orbitMode === "refs" && focusedNode && focusedNode.children && focusedNode.children.length > 0) { focusTopic(focusedNode.id, "topics"); return; }
    if (!focusedNode) return;
    if (orbitMode === "ot-single" || orbitMode === "ot") {
      focusTopic(focusedNode.id, "refs");
      return;
    }
    if (orbitMode === "ref" || orbitMode === "refs") {
      focusTopic(focusedNode.id, "topics");
      return;
    }
    if (focusedNode.parent) {
      focusTopic(focusedNode.parent.id, "topics");
    } else if (hadSelection) {
      renderStage();
    }
  });

  speechXEl.addEventListener("click", closeSpeechBubble);
  scrimEl.addEventListener("click", closeSpeechBubble);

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

  window.addEventListener("message", function (ev) {
    if (ev && ev.data && ev.data.type === "ew-font" && ev.data.value) {
      document.documentElement.style.setProperty("--ew-font", String(ev.data.value));
    }
  });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (isEditingCol1Desc) return;
      renderStage();
      if (openSpeechKey) {
        var anchor = canvasEl.querySelector('[data-speech-key="' + openSpeechKey + '"]');
        if (anchor) positionSpeechBubble(anchor);
      }
    }, 90);
  });

  loadAll();
})();
