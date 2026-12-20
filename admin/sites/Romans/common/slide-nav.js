/* Layout runtime: common slide navigation for every Audio Slideshow (any site, any page).
   Runtime Display Requirements 1-3 (layout requirements.txt), 4 Dec 2026:
   1 slide number indicator ("Slide 1 of 20"),
   2 First slide / Last slide buttons at the outer ends of the play row (beginning, previous, play/pause, next, end),
   3 a vertical slide scroll bar on the left-hand side.
   Separate add-on: it does not change the slideshow code. It drives the slideshow only through
   window.ewAudioShow.index() and window.ewAudioShow.goTo(i, keepPlaying), so audio seeking (Automatic = whole track,
   Manual = per-slide clip) is done by the slideshow's own goTo. */
(function(){
  if (window.ewSlideNav) return;
  var CSS =
    ".ew-sn-count{flex:0 0 auto;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--ink,#1b3a4b);font-size:0.92rem}" +
    ".ew-audio-progress .ew-audio-prog{flex:1 1 auto;min-width:0}" +
    ".ew-sn-rail{position:fixed;z-index:61;width:18px;box-sizing:border-box;touch-action:none;cursor:pointer;outline:none}" +
    ".ew-sn-rail[hidden]{display:none!important}" +
    ".ew-sn-rail::before{content:'';position:absolute;left:6px;top:0;bottom:0;width:6px;border-radius:3px;background:#c5d0d4}" +
    ".ew-sn-thumb{position:absolute;left:1px;width:16px;border-radius:8px;background:var(--ink,#1b3a4b);opacity:.8;box-sizing:border-box}" +
    ".ew-sn-rail:hover::before,.ew-sn-rail.ew-sn-drag::before{background:#9aa8ae}" +
    ".ew-sn-rail:hover .ew-sn-thumb,.ew-sn-rail.ew-sn-drag .ew-sn-thumb{opacity:1;background:#0d2530}" +
    ".ew-sn-rail:focus-visible{outline:3px solid #ffbf00;outline-offset:2px}" +
    ".ew-sn-tip{position:absolute;left:22px;transform:translateY(-50%);white-space:nowrap;background:#1b3a4b;color:#fff;font-size:0.8rem;line-height:1;padding:4px 6px;border-radius:4px;pointer-events:none}" +
    ".ew-sn-tip[hidden]{display:none}" +
    ".ew-sn-rail.ew-sn-slim{width:18px}.ew-sn-rail.ew-sn-slim::before{left:6px;width:6px}.ew-sn-rail.ew-sn-slim .ew-sn-thumb{left:1px;width:16px}.ew-sn-rail.ew-sn-slim .ew-sn-tip{left:22px}";
  function icon(name){
    // Skip to start / skip to end (U+23EE / U+23ED): bar with two triangles, so they read differently from Previous / Next (bar with one triangle).
    var d = name === "first" ? '<path d="M3 4h2.6v16H3V4zm3.4 8L13 6.5v11L6.4 12zm6.6 0l7-5.5v11L13 12z"/>' : '<path d="M18.4 4H21v16h-2.6V4zM17.6 12L11 17.5v-11l6.6 5.5zM11 12l-7 5.5v-11l7 5.5z"/>';
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' + d + "</svg>";
  }
  function panel(){ return document.querySelector(".tab-panel.ew-audio-show.active") || document.querySelector(".tab-panel.ew-audio-show"); }
  function api(){ return window.ewAudioShow || null; }
  function blocks(p){
    return p.querySelectorAll(p.classList.contains("ew-builds-hidden") ? ".row-block:not([data-build-step]):not(.ew-row-two)" : ".row-block:not(.ew-row-two)");
  }
  function count(p){ return blocks(p).length; }
  function index(p){
    var a = api();
    if (a && typeof a.index === "function") return a.index(p) || 0;
    var b = blocks(p);
    for (var i = 0; i < b.length; i++) if (!b[i].hasAttribute("hidden")) return i;
    return 0;
  }
  function playing(p){
    var b = p.querySelector('.ew-audio-bar [data-act="play"]');
    return !!(b && b.getAttribute("aria-label") === "Pause");
  }
  function go(p, i, keep){
    var n = count(p), a = api();
    if (!n || !a || typeof a.goTo !== "function") return;
    i = Math.max(0, Math.min(n - 1, i));
    a.goTo(i, !!keep);
    update(p);
  }
  function addCss(){
    if (document.getElementById("ew-slide-nav-css")) return;
    var st = document.createElement("style");
    st.id = "ew-slide-nav-css";
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  function mkBtn(act, label){
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ew-audio-btn ew-sn-btn";
    b.setAttribute("data-act", act);
    b.setAttribute("title", label);
    b.setAttribute("aria-label", label);
    b.innerHTML = icon(act);
    return b;
  }
  function enhance(p){
    var bar = p.querySelector(".ew-audio-bar");
    if (!bar) return false;
    if (bar.getAttribute("data-ew-sn")) return true;
    bar.setAttribute("data-ew-sn", "1");
    addCss();
    var prev = bar.querySelector('[data-act="prev"]');
    var next = bar.querySelector('[data-act="next"]');
    if (prev && next) {
      var first = mkBtn("first", "First slide");
      var last = mkBtn("last", "Last slide");
      prev.parentNode.insertBefore(first, prev);
      next.parentNode.insertBefore(last, next.nextSibling);
      first.addEventListener("click", function(){ go(p, 0, playing(p)); });
      last.addEventListener("click", function(){ go(p, count(p) - 1, playing(p)); });
    }
    var progRow = bar.querySelector(".ew-audio-progress");
    if (progRow) {
      var c = document.createElement("span");
      c.className = "ew-sn-count";
      c.setAttribute("role", "status");
      c.setAttribute("aria-live", "polite");
      progRow.insertBefore(c, progRow.firstChild);
    }
    buildRail(p);
    var mo = new MutationObserver(function(){ soon(p); });
    mo.observe(p, { subtree: true, attributes: true, attributeFilter: ["hidden", "class", "aria-label"] });
    window.addEventListener("resize", function(){ soon(p); });
    window.addEventListener("scroll", function(){ soon(p); }, { passive: true });
    p.addEventListener("scroll", function(){ soon(p); }, { passive: true });
    document.addEventListener("fullscreenchange", function(){ soon(p); });
    document.addEventListener("webkitfullscreenchange", function(){ soon(p); });
    if (window.ResizeObserver) { try { new ResizeObserver(function(){ soon(p); }).observe(p); } catch (e) {} }
    update(p);
    return true;
  }
  var tick = 0;
  function soon(p){
    // job 442: one pending update per slideshow tab.
    if (p.__snTick) return;
    p.__snTick = requestAnimationFrame(function(){ p.__snTick = 0; update(p); });
  }
  var drag = { on: false, was: false, idx: -1, box: null };
  function buildRail(p){
    var rail = document.createElement("div");
    rail.className = "ew-sn-rail";
    rail.hidden = true;
    rail.tabIndex = 0;
    rail.setAttribute("role", "slider");
    rail.setAttribute("aria-orientation", "vertical");
    rail.setAttribute("aria-label", "Slides");
    rail.setAttribute("title", "Scroll through the slides");
    rail.innerHTML = '<div class="ew-sn-thumb"></div><div class="ew-sn-tip" hidden></div>';
    p.appendChild(rail);
    function idxAt(y){
      var r = (drag.on && drag.box) ? { top: drag.box.top, height: drag.box.h } : rail.getBoundingClientRect(), n = count(p);
      if (n < 2 || r.height <= 0) return 0;
      var f = Math.max(0, Math.min(1, (y - r.top) / r.height));
      return Math.max(0, Math.min(n - 1, Math.floor(f * n)));
    }
    function moveTo(y){
      var i = idxAt(y);
      if (i !== drag.idx) { drag.idx = i; go(p, i, false); }
      showTip(p, true);
    }
    rail.addEventListener("pointerdown", function(ev){
      ev.preventDefault();
      var b0 = rail.getBoundingClientRect();
      drag.box = { top: b0.top, h: b0.height };
      drag.on = true; drag.was = playing(p); drag.idx = index(p);
      rail.classList.add("ew-sn-drag");
      try { rail.setPointerCapture(ev.pointerId); } catch (e) {}
      try { rail.focus({ preventScroll: true }); } catch (e) {}
      moveTo(ev.clientY);
    });
    rail.addEventListener("pointermove", function(ev){ if (drag.on) moveTo(ev.clientY); });
    function end(){
      if (!drag.on) return;
      drag.on = false;
      drag.box = null;
      rail.classList.remove("ew-sn-drag");
      update(p);
      showTip(p, false);
      if (drag.was) go(p, index(p), true);
    }
    rail.addEventListener("pointerup", end);
    rail.addEventListener("pointercancel", end);
    var wheelAt = 0;
    rail.addEventListener("wheel", function(ev){
      ev.preventDefault();
      var now = Date.now();
      if (now - wheelAt < 160 || !ev.deltaY) return;
      wheelAt = now;
      go(p, index(p) + (ev.deltaY > 0 ? 1 : -1), playing(p));
    }, { passive: false });
    rail.addEventListener("keydown", function(ev){
      var i = index(p), n = count(p), t = -1;
      if (ev.key === "ArrowDown" || ev.key === "ArrowRight") t = i + 1;
      else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") t = i - 1;
      else if (ev.key === "PageDown") t = i + 5;
      else if (ev.key === "PageUp") t = i - 5;
      else if (ev.key === "Home") t = 0;
      else if (ev.key === "End") t = n - 1;
      else return;
      ev.preventDefault();
      ev.stopPropagation();
      go(p, t, playing(p));
    });
  }
  function showTip(p, on){
    var tip = p.querySelector(".ew-sn-tip");
    if (tip) tip.hidden = !on;
  }
  function label(p){ return "Slide " + (index(p) + 1) + " of " + count(p); }
  function update(p){
    var bar = p.querySelector(".ew-audio-bar");
    if (!bar) return;
    var n = count(p), i = index(p), txt = label(p);
    var c = bar.querySelector(".ew-sn-count");
    if (c && c.textContent !== txt) c.textContent = txt;
    var first = bar.querySelector('[data-act="first"]'), last = bar.querySelector('[data-act="last"]');
    if (first) first.disabled = i <= 0;
    if (last) last.disabled = i >= n - 1;
    var rail = p.querySelector(".ew-sn-rail");
    if (!rail) return;
    var on = !bar.hidden && n > 1 && p.classList.contains("active");
    rail.hidden = !on;
    if (!on) return;
    rail.setAttribute("aria-valuemin", "1");
    rail.setAttribute("aria-valuemax", String(n));
    rail.setAttribute("aria-valuenow", String(i + 1));
    rail.setAttribute("aria-valuetext", txt);
    // Rail beside the slide on view: same height as the slide, just left of it (inside the panel's margin on a phone).
    // It runs down past the slide text when that is shown (a longer rail is easier to drag on a phone), never under the control bar.
    // While the rail is being dragged its size and place stay fixed, so the slide under the finger does not move.
    if (drag.on && drag.box) { placeThumb(p, rail, drag.box.h, n, i, txt); return; }
    var row = p.querySelector(".row-block:not([hidden]):not(.ew-row-two)");
    var rr = row ? row.getBoundingClientRect() : p.getBoundingClientRect();
    var br = bar.getBoundingClientRect();
    var tc = p.querySelector(".ew-audio-tcell");
    var tr = (tc && !tc.hidden) ? tc.getBoundingClientRect() : null;
    var top = Math.max(4, rr.top);
    var limit = (br.top || window.innerHeight) - 8;
    var bottom = Math.min(Math.max(rr.bottom, tr && tr.height ? tr.bottom : 0, top + 160), limit);
    var h = Math.max(80, bottom - top);
    var slim = rr.left < 30;
    rail.classList.toggle("ew-sn-slim", slim);
    var left = slim ? 0 : Math.round(rr.left) - 26;
    rail.style.top = Math.round(top) + "px";
    rail.style.height = Math.round(h) + "px";
    rail.style.left = left + "px";
    placeThumb(p, rail, h, n, i, txt);
  }
  function placeThumb(p, rail, h, n, i, txt){
    var th = Math.max(18, h / n);
    var thumb = rail.querySelector(".ew-sn-thumb");
    var y = n > 1 ? (h - th) * i / (n - 1) : 0;
    if (thumb) { thumb.style.height = Math.round(th) + "px"; thumb.style.top = Math.round(y) + "px"; }
    var tip = rail.querySelector(".ew-sn-tip");
    if (tip) { tip.textContent = txt; tip.style.top = Math.round(y + th / 2) + "px"; }
  }
  function bootOne(p){
    if (enhance(p)) return;
    // The slideshow builds its control bar on DOMContentLoaded; wait for it.
    var mo = new MutationObserver(function(){ if (enhance(p)) mo.disconnect(); });
    mo.observe(p, { childList: true });
  }
  // 5 Dec 2026 (job 442): every Audio Slideshow tab on the page gets its own controls.
  function boot(){
    var all = document.querySelectorAll(".tab-panel.ew-audio-show");
    for (var i = 0; i < all.length; i++) bootOne(all[i]);
  }
  window.ewSlideNav = { refresh: function(){ var p = panel(); if (p) update(p); }, boot: boot };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ setTimeout(boot, 0); });
  else setTimeout(boot, 0);
  document.addEventListener("ew-page-swap", function(){ setTimeout(boot, 0); });
})();
