/* Reusable long-press helper: a still finger hold (~500 ms, move no more than ~10 px)
   dispatches the same contextmenu event as a right-click. Enable only where wanted
   (Scripture Narratives for now; other sites can switch it on by calling ewBindLongPress).
   A long press must not leave text selected, and the menu is offset so it is not under the finger. */
(function (root) {
  "use strict";
  var HOLD_MS = 500;
  var MOVE_PX = 10;
  var CLEAR_MS = 600;
  var MENU_OFFSET = 28;
  var BOUND = "__ewLongPressBound";
  var STYLE_ID = "ew-long-press-css";
  var MENU_SEL = [
    "#sn-l1-menu",
    "#sn-ref-menu",
    "#sn-row-menu",
    "#col-pic-menu",
    "#tree-add-menu",
    "#fmt-look-menu",
    "#ew-ref-menu"
  ].join(", ");
  var READONLY_SEL = [
    ".ew-l1-row",
    "#s-l1 .ew-l1-row a",
    "#sn-l1-menu",
    ".tbox",
    "#sn-ref-menu",
    "#list tr.row",
    "tr.row",
    "#sn-row-menu",
    "#tree",
    "#format-types",
    "#col-pic-menu",
    "#tree-add-menu",
    "#fmt-look-menu",
    "#ew-ref-menu"
  ].join(",\n");
  var CALLOUT_ONLY_SEL = [
    "#form-body",
    ".fn",
    "a.ref",
    ".col"
  ].join(",\n");

  function prefix(sel, pre) {
    return pre + " " + sel.replace(/\n/g, "\n" + pre + " ");
  }

  function inMenu(target) {
    if (!target || !target.closest) return false;
    var hit = target.closest(MENU_SEL);
    if (!hit) return false;
    if (hit.hidden) return false;
    if (hit.getAttribute && hit.getAttribute("hidden") != null && hit.hidden !== false) return false;
    return true;
  }

  function addCalloutStyle(doc) {
    if (!doc || !doc.head || doc.getElementById(STYLE_ID)) return;
    var tag = doc.createElement("style");
    tag.id = STYLE_ID;
    var none = " { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }";
    var callout = " { -webkit-touch-callout: none; }";
    var holdingSel = [
      "#form-body",
      "#form-body [contenteditable]",
      "#form-body [data-col-text]",
      "#edit-pane [data-col-text]",
      ".col",
      ".col-text[contenteditable=\"true\"]",
      "[contenteditable=\"true\"]"
    ].join(",\n");
    var holdingCss = " { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none; }";
    tag.textContent =
      prefix(READONLY_SEL, "html.ew-long-press") + none + "\n" +
      prefix(CALLOUT_ONLY_SEL, "html.ew-long-press") + callout + "\n" +
      prefix(MENU_SEL.replace(/, /g, ",\n"), "html.ew-long-press") + none + "\n" +
      prefix(holdingSel, "html.ew-long-press.ew-long-press-holding") + holdingCss;
    doc.head.appendChild(tag);
  }

  function clearSelection(doc) {
    var view = doc.defaultView || root;
    function wipe(sel) {
      if (sel && sel.rangeCount) {
        try { sel.removeAllRanges(); } catch (err) {}
      }
    }
    try { if (view && view.getSelection) wipe(view.getSelection()); } catch (err) {}
    try { if (doc.getSelection) wipe(doc.getSelection()); } catch (err) {}
  }

  function visibleMenus(doc) {
    var list = [];
    var nodes, i, el;
    try { nodes = doc.querySelectorAll(MENU_SEL); } catch (err) { return list; }
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      if (!el || el.hidden) continue;
      if (el.getAttribute && el.getAttribute("hidden") != null && el.hidden !== false) continue;
      if (el.style && el.style.display === "none") continue;
      list.push(el);
    }
    return list;
  }

  function nudgeMenus(doc, x, y) {
    var view = doc.defaultView || root;
    var iw = (view && view.innerWidth) || 320;
    var ih = (view && view.innerHeight) || 480;
    visibleMenus(doc).forEach(function (m) {
      var w = m.offsetWidth || 140;
      var h = m.offsetHeight || 120;
      var nx = x + MENU_OFFSET;
      var ny = y + MENU_OFFSET;
      if (nx + w > iw - 8) nx = x - w - 8;
      if (ny + h > ih - 8) ny = y - h - 8;
      nx = Math.max(8, nx);
      ny = Math.max(8, ny);
      m.style.left = nx + "px";
      m.style.top = ny + "px";
    });
  }

  function cancelOtherPressTimers(doc, x, y, target) {
    /* Cancels a leftover 550 ms timer in shared bible.js without editing that file:
       its touchmove listener clears pressTimer. Desktop right-click does not run this. */
    var ev, touch;
    try {
      touch = new Touch({
        identifier: 1,
        target: target || doc.body || doc.documentElement,
        clientX: x + 1,
        clientY: y + 1,
        pageX: x + 1,
        pageY: y + 1,
        screenX: x + 1,
        screenY: y + 1,
        radiusX: 1,
        radiusY: 1,
        rotationAngle: 0,
        force: 1
      });
      ev = new TouchEvent("touchmove", {
        bubbles: true,
        cancelable: true,
        touches: [touch],
        targetTouches: [touch],
        changedTouches: [touch]
      });
      doc.dispatchEvent(ev);
    } catch (err) {}
  }

  function bind(doc, opts) {
    doc = doc || (root && root.document);
    if (!doc || doc.nodeType !== 1 && doc.nodeType !== 9) return;
    if (doc.nodeType === 1) doc = doc.ownerDocument || doc;
    if (!doc || doc[BOUND]) return;
    opts = opts || {};
    var enabled = opts.enabled;
    var timer = null;
    var startX = 0;
    var startY = 0;
    var startTarget = null;
    var opened = false;
    var suppress = 0;
    var clearUntil = 0;
    var holding = false;

    function isOn() {
      if (typeof enabled === "function") return !!enabled();
      if (enabled === false) return false;
      return true;
    }

    function clearTimer() {
      if (timer) {
        root.clearTimeout(timer);
        timer = null;
      }
    }

    function setHolding(on) {
      holding = !!on;
      if (doc.documentElement) doc.documentElement.classList.toggle("ew-long-press-holding", holding);
    }

    function cancel() {
      clearTimer();
      startTarget = null;
      opened = false;
      setHolding(false);
    }

    function keepClear() {
      if (Date.now() > clearUntil) return;
      clearSelection(doc);
    }

    function fire(x, y, target) {
      timer = null;
      opened = true;
      setHolding(true);
      suppress = Date.now() + 400;
      clearUntil = Date.now() + CLEAR_MS;
      clearSelection(doc);
      cancelOtherPressTimers(doc, x, y, target);
      var view = doc.defaultView || root;
      var ev;
      try {
        ev = new view.MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          view: view,
          clientX: x,
          clientY: y,
          screenX: x,
          screenY: y,
          button: 2,
          buttons: 2,
          detail: 1
        });
      } catch (err) {
        ev = doc.createEvent("MouseEvents");
        ev.initMouseEvent("contextmenu", true, true, view, 1, 0, 0, x, y, false, false, false, false, 2, null);
      }
      (target && target.dispatchEvent ? target : doc.body || doc.documentElement).dispatchEvent(ev);
      clearSelection(doc);
      function place() {
        nudgeMenus(doc, x, y);
        clearSelection(doc);
      }
      if (root.requestAnimationFrame) {
        root.requestAnimationFrame(function () {
          place();
          root.requestAnimationFrame(place);
        });
      } else {
        root.setTimeout(place, 0);
      }
    }

    function onStart(ev) {
      if (!isOn()) return;
      if (!ev.touches || ev.touches.length !== 1) {
        cancel();
        return;
      }
      var t = ev.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      startTarget = ev.target;
      opened = false;
      clearTimer();
      setHolding(true);
      timer = root.setTimeout(function () {
        fire(startX, startY, startTarget);
      }, HOLD_MS);
    }

    function onMove(ev) {
      if (!timer) return;
      if (ev.touches && ev.touches.length > 1) {
        cancel();
        return;
      }
      var t = ev.touches && ev.touches[0];
      if (!t) return;
      var dx = t.clientX - startX;
      var dy = t.clientY - startY;
      if (dx * dx + dy * dy > MOVE_PX * MOVE_PX) cancel();
    }

    function onEnd(ev) {
      if (timer) {
        clearTimer();
        startTarget = null;
        setHolding(false);
      }
      if (opened) {
        if (ev.cancelable) ev.preventDefault();
        ev.stopPropagation();
        opened = false;
        suppress = Date.now() + 400;
        clearUntil = Math.max(clearUntil, Date.now() + CLEAR_MS);
        clearSelection(doc);
        root.setTimeout(function () { setHolding(false); }, CLEAR_MS);
      }
    }

    function onSynthetic(ev) {
      if (!suppress || Date.now() > suppress) return;
      if (inMenu(ev.target)) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    }

    function onSelectStart(ev) {
      if (!isOn()) return;
      if (inMenu(ev.target)) return;
      if (timer || opened || holding || Date.now() < clearUntil) ev.preventDefault();
    }

    function onSelectionChange() {
      if (Date.now() <= clearUntil) keepClear();
    }

    doc.addEventListener("touchstart", onStart, { capture: true, passive: true });
    doc.addEventListener("touchmove", onMove, { capture: true, passive: true });
    doc.addEventListener("touchend", onEnd, { capture: true, passive: false });
    doc.addEventListener("touchcancel", function () { cancel(); }, { capture: true, passive: true });
    doc.addEventListener("click", onSynthetic, true);
    doc.addEventListener("mousedown", onSynthetic, true);
    doc.addEventListener("mouseup", onSynthetic, true);
    doc.addEventListener("selectstart", onSelectStart, true);
    doc.addEventListener("selectionchange", onSelectionChange, true);
    doc[BOUND] = true;
    if (doc.documentElement) doc.documentElement.classList.add("ew-long-press");
    addCalloutStyle(doc);
  }

  root.ewBindLongPress = bind;
})(typeof window !== "undefined" ? window : this);
