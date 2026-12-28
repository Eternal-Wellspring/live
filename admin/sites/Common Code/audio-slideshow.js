(function(){
  // 5 Dec 2026 (job 442): a page may hold several Audio Slideshow tabs. Each panel keeps its own state;
  // panelOf() is the active slideshow tab (or the first when none is active).
  // 6 Dec 2026 (job 471): notes tab / slideshow control heading. Default "Scripture References";
  // a page may override it with html[data-notes-heading] (set by notes_heading() in this program).
  function notesHeading(){
    return document.documentElement.getAttribute("data-notes-heading") || "Scripture References";
  }
  function panelOf(){
    return document.querySelector(".tab-panel.ew-audio-show.active") || document.querySelector(".tab-panel.ew-audio-show");
  }
  function useState(p){
    if (!p) return;
    if (!p.__ewState) p.__ewState = state.__owner ? { mode: "manual", audioOn: true, idx: 0, playing: false, want: false, volume: 1, ignorePause: false, text: false, textMode: "off" } : state;
    p.__ewState.__owner = true;
    state = p.__ewState;
  }
  function activePanel(){
    return document.querySelector(".tab-panel.ew-audio-show.active") || null;
  }
  function syncHtml(){
    document.documentElement.classList.toggle("ew-audio-tab", !!activePanel());
  }
  function cfg(p){
    try { return JSON.parse(p.getAttribute("data-audio-show") || "{}"); }
    catch (e) { return {}; }
  }
  function rows(p){
    return p.querySelectorAll(p.classList && p.classList.contains("ew-builds-hidden") ? ".row-block:not([data-build-step]):not(.ew-row-two)" : ".row-block:not(.ew-row-two)");
  }
  function $(p, sel){ return p.querySelector(sel); }
  function joinUrl(base, file){
    base = String(base || "").replace(/\/?$/, "/");
    return encodeURI(base + file);
  }
  function icon(name){
    var inner = "";
    var fill = "currentColor";
    if (name === "prev") inner = '<path d="M4 4h3v16H4V4zm4.5 8L20 4v16L8.5 12z"/>';
    else if (name === "next") inner = '<path d="M17 4h3v16h-3V4zM4 20V4l11.5 8L4 20z"/>';
    else if (name === "play") inner = '<path d="M7 4.5v15l13-7.5L7 4.5z"/>';
    else if (name === "pause") inner = '<path d="M6 5h5v14H6V5zm7 0h5v14h-5V5z"/>';
    else if (name === "sound") {
      fill = "none";
      inner = '<path fill="currentColor" stroke="none" d="M3 9h4l5-4v14l-5-4H3V9z"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="M14.5 9.5a3.5 3.5 0 010 5M17 7.5a6 6 0 010 9"/>';
    } else if (name === "mute") {
      fill = "none";
      inner = '<path fill="currentColor" stroke="none" d="M3 9h4l5-4v14l-5-4H3V9z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15 9l5 6M20 9l-5 6"/>';
    } else if (name === "full") {
      fill = "none";
      inner = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2"/>';
    } else if (name === "unfull") {
      fill = "none";
      inner = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="2"/>';
    }
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="'+fill+'" stroke="currentColor">'+inner+"</svg>";
  }
  // Job 2049 (Sir, 10 Dec 2026 00:17): true when this slideshow tab has no audio track and no slide clips.
  function ewNoAudio(p){
    var c = cfg(p) || {};
    if (String(c.track || "").trim()) return false;
    var sl = c.slides || [];
    for (var i = 0; i < sl.length; i++) { if (sl[i] && String(sl[i].clip || "").trim()) return false; }
    return true;
  }
  function ensureBar(p){
    if ($(p, ".ew-audio-bar")) return $(p, ".ew-audio-bar");
    // Job 24: the audio text sits under the slide, on the page background, not in the slide grid.
    var tcell = document.createElement("div");
    tcell.className = "ew-audio-tcell";
    tcell.hidden = true;
    tcell.setAttribute("role", "region");
    tcell.setAttribute("aria-label", "Slide text");
    var canEdit = !!document.querySelector("[contenteditable='true']");
    // Job 678 (Sir, 16 Dec 2026 13:00): the underlined "Audio Transcription" heading (Job 623) is replaced by a button labelled "Audio Transcription" in the same place, below the slide.
    tcell.innerHTML = '<div class="ew-audio-textbody"' + (canEdit ? ' contenteditable="true"' : '') + '></div>';
    var tbtn678 = document.createElement("button");
    tbtn678.type = "button";
    tbtn678.className = "ew-audio-trans-btn";
    tbtn678.hidden = true;
    tbtn678.textContent = "Audio Transcription";
    tbtn678.setAttribute("aria-label", "Audio Transcription");
    tbtn678.setAttribute("aria-pressed", "false");
    var slot678 = document.createElement("div");
    slot678.className = "ew-audio-trans-slot";
    slot678.hidden = true;
    slot678.appendChild(tbtn678);
    tbtn678.hidden = false;
    var sub0 = p.querySelector(".subsec");
    if (sub0 && sub0.parentNode === p) { p.insertBefore(slot678, sub0.nextSibling); p.insertBefore(tcell, slot678.nextSibling); }
    else { p.appendChild(slot678); p.appendChild(tcell); }
    var bar = document.createElement("div");
    bar.className = "ew-audio-bar";
    bar.hidden = true;
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Slideshow controls");
    bar.innerHTML =
      '<div class="ew-audio-controls">' +
      '<div class="ew-audio-modes" role="group" aria-label="Mode" title="Mode">' +
        '<button type="button" class="ew-audio-mode on" data-mode="manual" data-label="Play this slide&apos;s audio" aria-pressed="true" title="play one slide at a time" aria-label="Play this slide&apos;s audio">Play this slide\'s audio</button>' +
        '<button type="button" class="ew-audio-mode" data-mode="auto" data-label="Play all" aria-pressed="false" title="play the whole slideshow" aria-label="Automatic mode">Play all</button>' +
      "</div>" +
      '<button type="button" class="ew-audio-btn" data-act="prev" title="Previous slide" aria-label="Previous slide">'+icon("prev")+"</button>" +
      '<button type="button" class="ew-audio-btn ew-audio-play" data-act="play" title="Play" aria-label="Play">'+icon("play")+"</button>" +
      '<button type="button" class="ew-audio-btn" data-act="next" title="Next slide" aria-label="Next slide">'+icon("next")+"</button>" +
      '<button type="button" class="ew-audio-btn" data-act="sound" title="Mute" aria-label="Mute">'+icon("sound")+"</button>" +
      '<label class="ew-audio-vol" title="Volume"><span class="ew-audio-vol-lbl">Volume</span><input type="range" min="0" max="1" step="0.01" value="1" title="Volume" aria-label="Volume"></label>' +
      (hasBuilds(p) ? '<span class="ew-audio-pair"><span class="ew-audio-textlabel">Build-ups</span><button type="button" class="ew-audio-buildbtn" aria-pressed="'+(p.classList.contains("ew-builds-hidden")?"false":"true")+'" title="On/Off" aria-label="Build-ups On/Off">On/Off</button></span>' : "") +
      '<button type="button" class="ew-audio-btn" data-act="full" title="Full screen" aria-label="Full screen">'+icon("full")+"</button>" +
      "</div>" +
      '<div class="ew-audio-progress">' +
        '<input type="range" class="ew-audio-prog" min="0" max="1" step="0.1" value="0" disabled title="Progress" aria-label="Progress">' +
        '<span class="ew-audio-time" aria-hidden="true">0:00 / 0:00</span>' +
      "</div>" +
      '<audio class="ew-audio-clip" preload="auto"></audio>' +
      '<audio class="ew-audio-track" preload="auto"></audio>';
    // Job 2049: a slideshow with no audio track and no slide clips shows no player Play and no Auto/Manual.
    if (ewNoAudio(p)) {
      [".ew-audio-modes", ".ew-audio-play"].forEach(function(sel){ var e49 = bar.querySelector(sel); if (e49) e49.hidden = true; });
    }
    p.appendChild(bar);
    return bar;
  }
  // Every audio slideshow has manual slide navigation.
  function navGo(p, i){
    var n = slideCount(p);
    if (!(i >= 0 && i < n)) return;
    goTo(p, i, state.playing);
    function reveal(){
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      var row = p.querySelector(".row-block:not([hidden]):not(.ew-row-two)");
      if (!row) return;
      var st = document.querySelector(".stick-top");
      var top = st ? st.getBoundingClientRect().bottom : 0;
      var r = row.getBoundingClientRect();
      if (r.top < top || r.top > window.innerHeight * 0.8) window.scrollBy(0, r.top - top - 8);
    }
    reveal();
    setTimeout(reveal, 200);
  }
  function syncNav(p){
    var sel = p.querySelector(".ew-show-nav-sel");
    if (!sel) return;
    var n = slideCount(p);
    if (sel.options.length !== n) {
      sel.innerHTML = "";
      for (var k = 0; k < n; k++) {
        var o = document.createElement("option");
        o.value = String(k);
        o.textContent = "Slide " + (k + 1);  // job 483: "Slide N", no " of M"
        sel.appendChild(o);
      }
    }
    sel.value = String(state.idx);
    var pv = p.querySelector('.ew-show-nav-btn[data-nav="prev"]');
    var nx = p.querySelector('.ew-show-nav-btn[data-nav="next"]');
    if (pv) pv.disabled = state.idx <= 0;
    if (nx) nx.disabled = state.idx >= n - 1;
  }
  // BIL-100: a row of three buttons (Play, Print, Download) at the top of the Audio Slideshow tab,
  // directly under the tab row and above that tab's first heading. Play opens the Audio Slideshow tab and starts it as its own Play button does.
  function ensureActions(p){
    // job 442: one action row per Audio Slideshow tab (a page may hold several).
    if (!p || p.querySelector(".ew-show-actions")) return;
    var row = document.createElement("div");
    row.className = "ew-show-actions";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Slideshow");
    [["play", "Enter full screen"], ["print", "Print"], ["download", "Download"]].forEach(function(d){ // Job 628 (Sir, 14 Dec 2026 15:10): the red Play button reads Enter full screen / Exit full screen
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ew-show-act";
      b.setAttribute("data-show", d[0]);
      b.textContent = d[1];
      b.setAttribute("title", d[1]);
      if (d[0] === "play") b.setAttribute("aria-label", d[1]); // Job 628
      row.appendChild(b);
    });
    // Job 624 (Sir, 14 Dec 2026 15:06): the slide row always carries one teal Bible Ref button (shared class ew-btn-contents) on every page that has Bible refs. It is a plain data-notes-toggle button, so the existing toggle handlers flip the references and the header Bible Refs button stays in step.
    var refBtn = null;
    if (document.documentElement.getAttribute("data-show-footnotes") !== "0") {
      refBtn = document.createElement("button");
      refBtn.type = "button";
      refBtn.className = "ew-show-refbtn ew-btn-contents";
      refBtn.setAttribute("data-notes-toggle", "1");
      refBtn.setAttribute("aria-pressed", document.documentElement.classList.contains("ew-notes-off") ? "false" : "true");
      refBtn.setAttribute("title", "Bible ref — switch Bible references on or off");
      refBtn.setAttribute("aria-label", notesHeading() + " On/Off");
      refBtn.textContent = notesHeading();
    }
    var nav = document.createElement("span");
    nav.className = "ew-show-nav";
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", "Slide navigation");
    var pvB = document.createElement("button");
    pvB.type = "button"; pvB.className = "ew-show-nav-btn"; pvB.setAttribute("data-nav", "prev");
    pvB.textContent = "<"; pvB.setAttribute("title", "Previous slide"); pvB.setAttribute("aria-label", "Previous slide");
    var nxB = document.createElement("button");
    nxB.type = "button"; nxB.className = "ew-show-nav-btn"; nxB.setAttribute("data-nav", "next");
    nxB.textContent = ">"; nxB.setAttribute("title", "Next slide"); nxB.setAttribute("aria-label", "Next slide");
    var selB = document.createElement("select");
    selB.className = "ew-show-nav-sel"; selB.setAttribute("title", "Go to slide"); selB.setAttribute("aria-label", "Go to slide");
    nav.appendChild(pvB); nav.appendChild(selB); nav.appendChild(nxB);
    // 6 Dec 2026 (Sir, 22:36): Audio transcription and Bible Ref toggles sit after ">", not in the lower bar.
    // Job 678 (Sir, 16 Dec 2026): the top-row "Audio transcription" label and its On/Off switch are removed; the "Audio Transcription" button below the slide replaces them.
    // Job 624 (Sir, 14 Dec 2026 15:06) overrides Job 600 for the slide row only: the Bible Ref button (refBtn, above) is always here, whether or not the header has its own. The header button is untouched.
    if (refBtn) nav.appendChild(refBtn);
    row.appendChild(nav);
    pvB.addEventListener("click", function(){ navGo(p, state.idx - 1); });
    nxB.addEventListener("click", function(){ navGo(p, state.idx + 1); });
    selB.addEventListener("change", function(){ navGo(p, parseInt(selB.value, 10)); });
    // 11 Dec 2026 (Sir): the section description box (.ew-sec-desc) stays above this row.
    var secDesc = p.firstElementChild && p.firstElementChild.classList && p.firstElementChild.classList.contains("ew-sec-desc") ? p.firstElementChild : null;
    if (secDesc) secDesc.insertAdjacentElement("afterend", row); else p.insertBefore(row, p.firstChild);
    // Job 2049: a slideshow with no audio track and no slide clips shows no Play button.
    if (ewNoAudio(p)) { var pb49 = row.querySelector('.ew-show-act[data-show="play"]'); if (pb49) pb49.hidden = true; }
    row.addEventListener("click", function(ev){
      var b = ev.target.closest(".ew-show-act");
      if (!b) return;
      var act = b.getAttribute("data-show");
      if (act === "play") {
        // 11 Dec 2026 (Sir, 18:55): the bottom player bar is hidden in Play, so this Play button starts / pauses the talk once Play is on.
        // Job 631 (Sir, 14 Dec 2026 16:54): while the slideshow is in full screen this button reads Exit full screen, so clicking it leaves full screen (fullscreenchange then closes Play and the label returns to Enter full screen).
        if (document.fullscreenElement || document.webkitFullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); }
        else if (p.classList.contains("ew-audio-playing")) { if (state.playing) pause(p); else { state.modeBtn630 = null; play(p); } }
        else { enterFull(p); openBar(p); }
      } else if (act === "print" || act === "download") {
        var api = window.ewAudioShow || {};
        if (typeof api[act] === "function") api[act](b);
      }
    });
  }
  // Job 634 (Sir, 14 Dec 2026 18:20; phones excluded at his order 18:57): at 1000px and wider the teal slide Bible Ref button sits at the right of the slide, level with the slide's control row and directly above the Bible refs column (.ew-refcol), or above the slide's right edge when the column is not shown. Narrower than 1000px nothing changes: the button stays in its row.
  function placeRefBtn(){
    try {
      var wide = !!(window.matchMedia && window.matchMedia("(min-width:1000px)").matches);
      var p = activePanel();
      var b = p ? p.querySelector(".ew-show-refbtn") : null;
      document.querySelectorAll(".ew-show-refbtn").forEach(function(x){ if (x !== b || !wide) { x.style.left = ""; x.style.top = ""; } });
      if (!b || !wide) return;
      var act = p.querySelector(".ew-show-actions");
      var row = p.querySelector(".row-block:not([hidden])");
      var sub = row ? row.closest(".subsec") : null;
      if (!act || !sub) return;
      var col = row.querySelector(".para > .ew-refcol");
      var cr = col ? col.getBoundingClientRect() : null;
      var tgt = (cr && cr.width > 0) ? cr.right : sub.getBoundingClientRect().right;
      var ar = act.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(act);
      var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
      b.style.left = (tgt - br.width - ar.left - bl) + "px";
      b.style.top = ((ar.height - bt - bb - br.height) / 2) + "px";
    } catch (e) {}
  }
  (function(){
    var later = function(){ placeRefBtn(); setTimeout(placeRefBtn, 60); setTimeout(placeRefBtn, 350); };
    window.addEventListener("resize", later);
    document.addEventListener("click", later, true);
    document.addEventListener("change", later, true);
    document.addEventListener("keyup", later, true);
    document.addEventListener("fullscreenchange", later);
    document.addEventListener("webkitfullscreenchange", later);
    setTimeout(placeRefBtn, 0); setTimeout(placeRefBtn, 400); setTimeout(placeRefBtn, 1500);
  })();
  // BIL-93 (Job M): Print Slideshow and Download Slideshow. One portrait (A4) layout for both: for each slide its title, picture,
  // the words on the slide, the transcript and the footnotes. A video or song slide is kept small and compact.
  // Print uses the browser's print dialog; Download builds the PDF in the browser (no server, no library).
  function escH(s){
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function showDocTitle(){
    var t = String(document.title || "").replace(/\s+/g, " ").trim();
    return t || "Slideshow";
  }
  function showFileName(p){
    // Job 443: a page with more than one slideshow adds the tab name, so each tab downloads to its own file.
    var name = showDocTitle();
    if (p && document.querySelectorAll(".tab-panel.ew-audio-show").length > 1) {
      var tb = document.querySelector('.tab[data-tab="' + p.id + '"]');
      var tn = tb ? String(tb.textContent || "").trim() : "";
      if (tn) name += " - " + tn;
    }
    return name.replace(/[\\\/:*?"<>|\u2014\u2013]+/g, " ").replace(/\s+/g, " ").trim() + " - Slideshow.pdf";
  }
  function textAlignOf(el){
    if (!el) return "left";
    var a = "";
    try { a = String((window.getComputedStyle(el).textAlign || "")).toLowerCase(); } catch (e) {}
    if (a === "center" || a === "-webkit-center") return "center";
    if (a === "right" || a === "end" || a === "-webkit-right") return "right";
    return "left";
  }
  function wordText(w){ return w && typeof w === "object" ? String(w.t || "") : String(w == null ? "" : w); }
  function wordAlign(w, fallback){ return (w && typeof w === "object" && w.align) ? w.align : (fallback || "left"); }
  function cssColor(c){
    var m = String(c || "").match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/);
    if (!m) return null;
    var a = m[4] == null ? 1 : parseFloat(m[4]);
    if (!(a > 0)) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: a };
  }
  function colorHex(c){
    if (!c) return "";
    return "#" + [c.r, c.g, c.b].map(function(n){ return ("0" + Math.round(n).toString(16)).slice(-2); }).join("");
  }
  function colorPdf(c){
    if (!c) return "0 0 0";
    return (c.r / 255).toFixed(3) + " " + (c.g / 255).toFixed(3) + " " + (c.b / 255).toFixed(3);
  }
  function titleStyle(el, kind){
    if (!el) return null;
    var text = el.textContent.replace(/\s+/g, " ").trim();
    if (!text) return null;
    var cs;
    try { cs = window.getComputedStyle(el); } catch (e) { cs = null; }
    if (!cs) return { kind: kind || "title", text: text, fontSize: 16, fontWeight: "700", fontStyle: "normal", align: "left", color: null, bg: null, padT: 0, padR: 0, padB: 0, padL: 0, borderTop: 0, borderTopColor: null, marginTop: 0, marginBottom: 0 };
    var bg = cssColor(cs.backgroundColor);
    if (bg && (bg.a < 0.05 || (bg.r > 250 && bg.g > 250 && bg.b > 250))) bg = null;
    return {
      kind: kind || "title",
      text: text,
      fontSize: parseFloat(cs.fontSize) || 16,
      fontWeight: cs.fontWeight,
      fontStyle: cs.fontStyle,
      align: textAlignOf(el),
      underline: /underline/.test(String(cs.textDecorationLine || cs.textDecoration || "")),
      color: cssColor(cs.color),
      bg: bg,
      padT: parseFloat(cs.paddingTop) || 0,
      padR: parseFloat(cs.paddingRight) || 0,
      padB: parseFloat(cs.paddingBottom) || 0,
      padL: parseFloat(cs.paddingLeft) || 0,
      borderTop: parseFloat(cs.borderTopWidth) || 0,
      borderTopColor: cssColor(cs.borderTopColor),
      marginTop: parseFloat(cs.marginTop) || 0,
      marginBottom: parseFloat(cs.marginBottom) || 0
    };
  }
  function styleAttr(st){
    if (!st) return "";
    var parts = ["font-family:Arial,Helvetica,sans-serif", "font-size:" + st.fontSize + "px", "font-weight:" + (st.fontWeight || "700"), "font-style:" + (st.fontStyle || "normal"), "text-align:" + (st.align || "left"), "box-sizing:border-box"];
    if (st.underline) parts.push("text-decoration:underline");
    if (st.color) parts.push("color:" + colorHex(st.color));
    if (st.bg) parts.push("background:" + colorHex(st.bg));
    parts.push("padding:" + [st.padT, st.padR, st.padB, st.padL].map(function(n){ return n + "px"; }).join(" "));
    if (st.borderTop) parts.push("border-top:" + st.borderTop + "px solid " + (st.borderTopColor ? colorHex(st.borderTopColor) : "#aaaaaa"));
    parts.push("margin:" + (st.marginTop || 0) + "px 0 " + (st.marginBottom || 0) + "px 0");
    return parts.join(";");
  }
  function titleHtml(st, tag){
    if (!st || !st.text) return "";
    tag = tag || "div";
    var cls = "ew-ps-title ew-ps-al-" + (st.align || "left") + (st.kind ? " ew-ps-title-" + st.kind : "");
    return "<" + tag + ' class="' + cls + '" style="' + styleAttr(st) + '">' + escH(st.text) + "</" + tag + ">";
  }
  function firstHeadingOf(sub){
    if (!sub) return null;
    for (var ch = sub.firstElementChild; ch; ch = ch.nextElementSibling) {
      if (ch.tagName === "H2") return ch;
    }
    return null;
  }
  function chooseShowData(data, opts){
    opts = opts || { slides: true, text: true };
    var res = (data || []).map(function(s){
      return {
        n: s.n, title: s.title, titleAlign: s.titleAlign || "left", textAlign: s.textAlign || "left",
        titleStyle: s.titleStyle || null, preTitles: s.preTitles || [],
        colTitles: opts.slides ? (s.colTitles || {}) : {},
        alt: s.alt, kind: s.kind,
        img: opts.slides ? s.img : "",
        words: opts.slides ? (s.words || []) : [],
        text: opts.text ? s.text : "",
        notes: opts.slides ? (s.notes || []) : [],
        compact: !!(opts.slides && s.compact)
      };
    }).filter(function(s){
      if (opts.slides) return true;
      return !!s.text;
    });
    res.header = (data && data.header) || null;
    return res;
  }
  function showSlidesData(p){
    var cf = cfg(p), out = [];
    var blocks = rows(p);
    var tcell = (p.querySelector(".ew-audio-tcell") || document.querySelector(".ew-audio-tcell"));
    var audioAlign = textAlignOf(tcell);
    for (var i = 0; i < blocks.length; i++) {
      var rb = blocks[i];
      var para = rb.querySelector(".para");
      var t = rb.querySelector(".row-title");
      var preTitles = [];
      var sub = rb.closest ? rb.closest(".subsec") : null;
      var h2 = firstHeadingOf(sub);
      if (h2 && sub && sub.querySelector(".row-block:not(.ew-row-two)") === rb) {
        var subSt = titleStyle(h2, "sub");
        // Job 333: the first (teal) subsection header is printed once at the very top of the document, not with slide 1.
        if (subSt && !out.header && i === 0) out.header = subSt;
        else if (subSt) preTitles.push(subSt);
      }
      var colTitles = {};
      if (para) {
        para.querySelectorAll(".col").forEach(function(c){
          var st = titleStyle(c.querySelector(".col-title"), "col");
          if (!st) return;
          if (c.classList.contains("col-photo")) colTitles.photo = st;
          else if (c.classList.contains("col-footnotes")) colTitles.notes = st;
          else if (!colTitles.words) colTitles.words = st;
        });
      }
      var img = rb.querySelector("img.col-pic") || rb.querySelector("img");
      var media = rb.querySelector("video, iframe, audio");
      var sd = slides(p)[i] || {};
      var title = t ? t.textContent.replace(/\s+/g, " ").trim() : "";
      var words = [];
      if (para) {
        para.querySelectorAll(".col:not(.col-photo):not(.col-footnotes)").forEach(function(c){
          var colAlign = textAlignOf(c);
          var cl = c.cloneNode(true);
          cl.querySelectorAll(".col-title").forEach(function(f){ if (f.parentNode) f.parentNode.removeChild(f); });
          cl.querySelectorAll(".fn").forEach(function(f){ if (f.parentNode) f.parentNode.removeChild(f); });
          cl.querySelectorAll("br").forEach(function(br){ br.parentNode.replaceChild(document.createTextNode("\n"), br); });
          cl.querySelectorAll(".bit").forEach(function(b){ b.appendChild(document.createTextNode("\n")); });
          cl.textContent.split("\n").forEach(function(line){
            line = line.replace(/\s+/g, " ").trim();
            if (line) words.push({ t: line, align: colAlign });
          });
        });
      }
      var notes = [], seen = {};
      rb.querySelectorAll(".fn").forEach(function(f){
        var m = f.querySelector(".fn-mark"), tip = f.querySelector(".fn-tip");
        var mk = m ? m.textContent.replace(/\s+/g, " ").trim() : "";
        var tx = tip ? tip.textContent.replace(/\s+/g, " ").trim() : "";
        var key = mk + "|" + tx;
        if (!tx || seen[key]) return;
        seen[key] = 1;
        notes.push((mk ? mk + "  " : "") + tx);
      });
      var poster = (media && media.tagName === "VIDEO") ? (media.getAttribute("poster") || "") : "";
      var compact = !!media || !!sd.video || !!sd.song || /^(video|song)\b/i.test(title);
      var src = img ? (img.currentSrc || img.src || "") : (poster ? new URL(poster, location.href).href : "");
      out.push({ n: i + 1, title: title, titleAlign: textAlignOf(t), titleStyle: titleStyle(t, "row"), preTitles: preTitles, colTitles: colTitles,
        img: src, alt: img ? (img.getAttribute("alt") || "") : "", words: words,
        text: String(sd.text || "").trim(), textAlign: audioAlign, notes: notes, compact: compact, kind: /song/i.test(title) || sd.song ? "Song" : "Video" });
    }
    return out;
  }

  function showExportChoice(kind, done){
    var old = document.getElementById("ew-show-choice");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement("div");
    box.id = "ew-show-choice";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "ew-show-choice-title");
    var goLab = kind === "download" ? "Download" : "Print";
    box.innerHTML = '<div class="ew-show-choice-card">' +
      '<p id="ew-show-choice-title" class="ew-show-choice-title">' + goLab + "</p>" +
      '<label class="ew-show-choice-opt"><input type="checkbox" data-choice="slides" checked> Slides</label>' +
      '<label class="ew-show-choice-opt"><input type="checkbox" data-choice="text" checked> Audio text</label>' +
      '<div class="ew-show-choice-btns">' +
        '<button type="button" class="ew-show-act" data-choice="go">' + goLab + "</button>" +
        '<button type="button" class="ew-show-choice-cancel" data-choice="cancel">Cancel</button>' +
      "</div></div>";
    // Job 331: while the slideshow is full-screen (Play) only the full-screen element is drawn, so the pop-up goes inside it.
    var hostEl = document.fullscreenElement || document.webkitFullscreenElement || document.body;
    hostEl.appendChild(box);
    function rehome(){
      var fe = document.fullscreenElement || document.webkitFullscreenElement || document.body;
      if (box.parentNode && box.parentNode !== fe) fe.appendChild(box);
    }
    document.addEventListener("fullscreenchange", rehome);
    document.addEventListener("webkitfullscreenchange", rehome);
    var slidesEl = box.querySelector("[data-choice='slides']");
    var textEl = box.querySelector("[data-choice='text']");
    var go = box.querySelector("[data-choice='go']");
    function sync(){
      var ok = !!(slidesEl.checked || textEl.checked);
      go.disabled = !ok;
      go.setAttribute("aria-disabled", ok ? "false" : "true");
    }
    function close(){
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("fullscreenchange", rehome);
      document.removeEventListener("webkitfullscreenchange", rehome);
      if (box.parentNode) box.parentNode.removeChild(box);
    }
    function onKey(ev){
      if (ev.key === "Escape") { ev.preventDefault(); close(); }
      else if (ev.key === "Enter" && !go.disabled) { ev.preventDefault(); confirm(); }
    }
    function confirm(){
      if (go.disabled) return;
      var opts = { slides: !!slidesEl.checked, text: !!textEl.checked };
      close();
      done(opts);
    }
    ["mousedown", "mouseup", "pointerdown", "pointerup", "dblclick", "contextmenu"].forEach(function(t){
      box.addEventListener(t, function(ev){ ev.stopPropagation(); });
    });
    box.addEventListener("click", function(ev){
      ev.stopPropagation();
      if (ev.target === box) { close(); return; }
      var b = ev.target.closest("[data-choice='go'], [data-choice='cancel']");
      if (!b) return;
      if (b.getAttribute("data-choice") === "cancel") close();
      else confirm();
    });
    box.addEventListener("change", sync);
    sync();
    window.addEventListener("keydown", onKey, true);
    try { go.focus(); } catch (e) {}
  }
  // Job 336 (Sir, 3 Dec 2026 22:19-22:20): Print and Download are a faithful copy of the slides as the slideshow draws them.
  // Each slide is shown in turn and copied exactly as drawn: positions, colours, backgrounds, borders, shadows, text sizes and spacing,
  // so every heading sits beside its picture as on screen. The copy is scaled as one piece (same picture-to-text proportions as on screen)
  // so five slides fit on each A4 page; a slide is never split. The teal subsection header is copied once at the very top.
  // Job 337: a small "Slide N" label sits just above each slide, on the same page; slides shrink slightly if needed so five still fit.
  var PF = { W: 680, H: 1009, GAP: 12, PT: 0.75, M: 28.35 };
  function pfVisible(el, cs){
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    if (el.closest && el.closest(".fn-tip, [hidden], .ew-audio-bar, .ew-show-actions, .ew-audio-launch-wrap, .ew-audio-launch, script, style, audio, #ew-show-choice")) return false;
    return true;
  }
  function pfShadow(cs){
    var s = cs.boxShadow;
    if (!s || s === "none" || /inset/.test(s)) return null;
    var m = s.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+([\d.]+)px)?(?:\s+(-?[\d.]+)px)?/);
    if (!m) return null;
    var c = cssColor(m[1]);
    if (!c) return null;
    return { c: c, dx: +m[2], dy: +m[3], blur: +(m[4] || 0), spread: +(m[5] || 0) };
  }
  function pfUnder(el, stop){
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = window.getComputedStyle(e);
      if (/underline/.test(String(cs.textDecorationLine || cs.textDecoration || ""))) return cssColor(cs.textDecorationColor) || cssColor(cs.color);
      if (e === stop) break;
    }
    return null;
  }
  function pfBaseBg(el){
    for (var e = el.parentElement; e; e = e.parentElement) {
      var c = cssColor(window.getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function pfMeasure(t, cs, fs){
    if (!MEASURE) MEASURE = document.createElement("canvas").getContext("2d");
    MEASURE.font = (cs.fontStyle !== "normal" ? "italic " : "") + (cs.fontWeight || "400") + " " + fs + "px " + (cs.fontFamily || "Arial");
    return MEASURE.measureText(t).width;
  }
  function pfSnap(root, base){
    var R = root.getBoundingClientRect();
    var items = [], x0 = 0, y0 = 0, x1 = R.width, y1 = R.height;
    function grow(x, y, w, h){ x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); }
    var els = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*")));
    els.forEach(function(el){
      var cs = window.getComputedStyle(el);
      if (!pfVisible(el, cs)) return;
      var r = el.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return;
      var b = { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height };
      var sh = pfShadow(cs);
      if (sh) {
        items.push({ t: "shadow", x: b.x, y: b.y, w: b.w, h: b.h, dx: sh.dx, dy: sh.dy, blur: sh.blur, spread: sh.spread, c: sh.c });
        var ext = sh.blur + Math.max(0, sh.spread);
        grow(b.x + sh.dx - ext, b.y + sh.dy - ext, b.w + 2 * ext, b.h + 2 * ext);
      }
      // the slide's own background is the slideshow panel colour showing through it
      if (el === root && base) items.push({ t: "rect", x: 0, y: 0, w: R.width, h: R.height, c: pfBaseBg(root) });
      var bg = cssColor(cs.backgroundColor);
      if (bg) items.push({ t: "rect", x: b.x, y: b.y, w: b.w, h: b.h, c: bg });
      [["Top", b.x, b.y, b.x + b.w, b.y], ["Bottom", b.x, b.y + b.h, b.x + b.w, b.y + b.h], ["Left", b.x, b.y, b.x, b.y + b.h], ["Right", b.x + b.w, b.y, b.x + b.w, b.y + b.h]].forEach(function(s){
        var w = parseFloat(cs["border" + s[0] + "Width"]) || 0, st = cs["border" + s[0] + "Style"], c = cssColor(cs["border" + s[0] + "Color"]);
        if (!(w > 0) || st === "none" || st === "hidden" || !c) return;
        var o = w / 2, horiz = s[0] === "Top" || s[0] === "Bottom", sign = (s[0] === "Top" || s[0] === "Left") ? 1 : -1;
        items.push({ t: "line", x1: s[1] + (horiz ? 0 : sign * o), y1: s[2] + (horiz ? sign * o : 0), x2: s[3] + (horiz ? 0 : sign * o), y2: s[4] + (horiz ? sign * o : 0), w: w, c: c });
      });
      if (el.tagName === "IMG") {
        var ix = b.x, iy = b.y, iw = b.w, ih = b.h, nw = el.naturalWidth, nh = el.naturalHeight, fit = cs.objectFit;
        if (nw > 0 && nh > 0 && (fit === "contain" || fit === "scale-down")) {
          var kk = Math.min(b.w / nw, b.h / nh);
          if (fit === "scale-down") kk = Math.min(1, kk);
          iw = nw * kk; ih = nh * kk; ix = b.x + (b.w - iw) / 2; iy = b.y + (b.h - ih) / 2;
        }
        items.push({ t: "img", x: ix, y: iy, w: iw, h: ih, src: el.currentSrc || el.src || "" });
      } else if (el.tagName === "VIDEO" || el.tagName === "IFRAME") {
        var pst = el.getAttribute("poster");
        items.push({ t: "media", x: b.x, y: b.y, w: b.w, h: b.h, src: pst ? new URL(pst, location.href).href : "", kind: el.tagName === "VIDEO" ? "Video" : "Media" });
      }
    });
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), tn;
    while ((tn = walker.nextNode())) {
      var pe = tn.parentElement;
      if (!pe) continue;
      var cs = window.getComputedStyle(pe);
      if (!pfVisible(pe, cs)) continue;
      var s = tn.nodeValue, re = /\S+/g, m, words = [];
      while ((m = re.exec(s))) {
        var rg = document.createRange();
        rg.setStart(tn, m.index);
        rg.setEnd(tn, m.index + m[0].length);
        var rs = rg.getClientRects();
        if (!rs.length || !(rs[0].width > 0)) continue;
        words.push({ s: m.index, e: m.index + m[0].length, l: rs[0].left, t: rs[0].top, r: rs[0].right, b: rs[0].bottom });
      }
      if (!words.length) continue;
      var col = cssColor(cs.color) || { r: 0, g: 0, b: 0, a: 1 }, ul = pfUnder(pe, root);
      var fw = parseInt(cs.fontWeight, 10) || (/bold/.test(cs.fontWeight) ? 700 : 400), fs = parseFloat(cs.fontSize) || 16;
      var runs = [], cur = null;
      words.forEach(function(w){
        if (cur && Math.abs(w.t - cur.t) < 2 && w.l >= cur.r - 1) { cur.e = w.e; cur.r = w.r; cur.b = Math.max(cur.b, w.b); }
        else { cur = { s: w.s, e: w.e, l: w.l, t: w.t, r: w.r, b: w.b }; runs.push(cur); }
      });
      runs.forEach(function(u){
        var txt = s.slice(u.s, u.e).replace(/\s+/g, " ");
        var mw = pfMeasure(txt, cs, fs), z = mw > 0 ? (u.r - u.l) / mw : 1;
        if (!(z > 0.2 && z < 5)) z = 1;
        items.push({ t: "text", s: txt, x: u.l - R.left, y: u.t - R.top, w: u.r - u.l, h: u.b - u.t, fs: fs * z, bold: fw >= 600, it: cs.fontStyle !== "normal", c: col, ul: ul });
      });
    }
    return { w: R.width, h: R.height, bx: x0, by: y0, bw: x1 - x0, bh: y1 - y0, items: items };
  }
  // A header that is not drawn at this moment (e.g. hidden in full screen) is copied from its own style instead.
  function pfHeader(h2, w){
    if (!h2) return null;
    var r = h2.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return pfSnap(h2, false);
    var st = titleStyle(h2, "sub");
    if (!st) return null;
    var fs = st.fontSize, lh = fs * 1.15, h = st.padT + st.padB + Math.max(lh, fs * 1.4), items = [];
    if (st.bg) items.push({ t: "rect", x: 0, y: 0, w: w, h: h, c: st.bg });
    var bold = parseInt(st.fontWeight, 10) >= 600 || /bold/i.test(String(st.fontWeight || ""));
    var tw = textW(st.text, bold ? "B" : "R", fs), tx = st.padL;
    if (st.align === "center") tx = (w - tw) / 2; else if (st.align === "right") tx = w - st.padR - tw;
    items.push({ t: "text", s: st.text, x: tx, y: (h - lh) / 2, w: tw, h: lh, fs: fs, bold: bold, it: st.fontStyle !== "normal", c: st.color || { r: 0, g: 0, b: 0, a: 1 }, ul: st.underline ? (st.color || { r: 0, g: 0, b: 0, a: 1 }) : null });
    return { w: w, h: h, bx: 0, by: 0, bw: w, bh: h, items: items };
  }
  function pfCollect(p, cb){
    var blocks = Array.prototype.slice.call(rows(p)), saved = state.idx || 0, out = [], sd = slides(p), header = null, firstSub = null;
    if (state.playing) { try { pause(p); } catch (e) {} }
    var tAlign = textAlignOf((p.querySelector(".ew-audio-tcell") || document.querySelector(".ew-audio-tcell")));
    var i = 0;
    function step(){
      if (i >= blocks.length) {
        showVisual(p, saved);
        var w = 0;
        out.forEach(function(s){ w = Math.max(w, s.w); });
        if (header && header.fallback) header = pfHeader(header.fallback, w || 800);
        out.forEach(function(s){ if (s.preEl) { s.pre = pfHeader(s.preEl, w || 800); delete s.preEl; } });
        cb({ header: header, slides: out, textAlign: tAlign });
        return;
      }
      showVisual(p, i);
      requestAnimationFrame(function(){
        setTimeout(function(){
          var rb = blocks[i], sub = rb.closest ? rb.closest(".subsec") : null, h2 = firstHeadingOf(sub);
          var s = pfSnap(rb, true);
          s.text = String((sd[i] || {}).text || "").trim();
          if (h2 && sub.querySelector(".row-block:not(.ew-row-two)") === rb) {
            var hr = h2.getBoundingClientRect(), vis = hr.width > 0 && hr.height > 0;
            if (!firstSub) { firstSub = sub; header = vis ? pfSnap(h2, false) : { fallback: h2 }; }
            else if (vis) s.pre = pfSnap(h2, false);
            else s.preEl = h2;
          }
          out.push(s);
          i++;
          step();
        }, 180);
      });
    }
    step();
  }
  // Pages in CSS pixels (A4, 10 mm margins). Slides only: exactly five per page, never split across pages. With the audio text: as many as fit, each slide kept on the same page as all its text; if the text is longer than one page, the slide stays with the start of the text.
  function pfLayout(d, withText){
    var maxW = 1, list = d.slides;
    list.forEach(function(s){ maxW = Math.max(maxW, s.bw); if (s.pre) maxW = Math.max(maxW, s.pre.bw); });
    if (d.header) maxW = Math.max(maxW, d.header.bw);
    var LS = 9, LH = 12, LG = 3;
    var k = (0.62 * PF.W) / maxW;
    for (var a = 0; a < list.length; a += 5) {
      var sum = a === 0 && d.header ? d.header.bh : 0, n = a === 0 && d.header ? 1 : 0, labs = 0;
      for (var j = a; j < Math.min(a + 5, list.length); j++) { sum += list[j].bh + (list[j].pre ? list[j].pre.bh : 0); n += list[j].pre ? 2 : 1; labs++; }
      if (sum > 0) k = Math.min(k, (PF.H - (n - 1) * PF.GAP - labs * (LH + LG)) / sum);
    }
    var slideW = maxW * k, left = (PF.W - slideW) / 2, pages = [], pg = null, y = 0, onPage = 0;
    function newPage(){ pg = { els: [] }; pages.push(pg); y = 0; onPage = 0; }
    function place(s){
      pg.els.push({ snap: s, x: left - s.bx * k, y: y - s.by * k, k: k });
      y += s.bh * k + PF.GAP;
    }
    newPage();
    if (d.header) place(d.header);
    var TS = 12, TL = 15, TW = maxW * k, textW = PF.W, textLeft = 0;
    list.forEach(function(s, si){
      var lines = withText && s.text ? wrapText(s.text, "R", TS, textW) : [];
      var slideNeed = (LH + LG) + s.bh * k + (s.pre ? s.pre.bh * k + PF.GAP : 0);
      var textNeed = lines.length ? 4 + lines.length * TL + PF.GAP : 0;
      var need = slideNeed + textNeed;
      if (withText) {
        var startNeed = slideNeed + (lines.length ? 4 + TL : 0);
        if (y + need > PF.H) {
          if (onPage > 0) newPage();
          else if (y > 0 && y + startNeed > PF.H) newPage();
        } else if (y > 0 && y + startNeed > PF.H) {
          newPage();
        }
      } else {
        if (onPage >= 5) newPage();
        if (y > 0 && y + slideNeed > PF.H) newPage();
      }
      onPage++;
      if (s.pre) place(s.pre);
      pg.els.push({ label: "Slide " + (si + 1), x: left, y: y, w: TW, size: LS });
      y += LH + LG;
      place(s);
      if (lines.length) {
        y -= PF.GAP - 4;
        lines.forEach(function(l){
          if (y + TL > PF.H) newPage();
          pg.els.push({ line: l, x: textLeft, y: y, w: textW, size: TS, lead: TL, align: d.textAlign || "left" });
          y += TL;
        });
        y += PF.GAP;
      }
    });
    pages.k = k;
    window.ewShowPdfPerPage = pages.map(function(p){ return p.els.filter(function(e){ return e.snap && list.indexOf(e.snap) >= 0; }).length; });
    window.ewShowPdfScale = k;
    return pages;
  }
  function pfRgba(c){ return c ? "rgba(" + Math.round(c.r) + "," + Math.round(c.g) + "," + Math.round(c.b) + "," + (c.a == null ? 1 : c.a) + ")" : "#000"; }
  function pfN(n){ return (Math.round(n * 100) / 100) + "px"; }
  function pfPageHtml(pg){
    var h = "";
    pg.els.forEach(function(e){
      if (e.label) {
        h += '<div style="position:absolute;left:' + pfN(e.x) + ";top:" + pfN(e.y) + ";width:" + pfN(e.w) + ";font:" + e.size + "px/" + e.size + 'px Arial,Helvetica,sans-serif;color:#666;white-space:pre">' + escH(e.label) + "</div>";
        return;
      }
      if (e.line != null) {
        h += '<div style="position:absolute;left:' + pfN(e.x) + ";top:" + pfN(e.y) + ";width:" + pfN(e.w) + ";font:" + e.size + "px/" + e.lead + "px Arial,Helvetica,sans-serif;color:#000;white-space:pre;text-align:" + e.align + '">' + escH(e.line) + "</div>";
        return;
      }
      var k = e.k, ox = e.x, oy = e.y;
      e.snap.items.forEach(function(it){
        var pos = "position:absolute;left:" + pfN(ox + (it.x || 0) * k) + ";top:" + pfN(oy + (it.y || 0) * k) + ";";
        if (it.t === "shadow") h += '<div style="' + pos + "width:" + pfN(it.w * k) + ";height:" + pfN(it.h * k) + ";box-shadow:" + pfN(it.dx * k) + " " + pfN(it.dy * k) + " " + pfN(it.blur * k) + " " + pfN(it.spread * k) + " " + pfRgba(it.c) + '"></div>';
        else if (it.t === "rect") h += '<div style="' + pos + "width:" + pfN(it.w * k) + ";height:" + pfN(it.h * k) + ";background:" + pfRgba(it.c) + '"></div>';
        else if (it.t === "line") {
          var lx = Math.min(it.x1, it.x2), ly = Math.min(it.y1, it.y2), lw = Math.abs(it.x2 - it.x1), lh = Math.abs(it.y2 - it.y1);
          if (lw < lh) { lx -= it.w / 2; lw = it.w; } else { ly -= it.w / 2; lh = it.w; }
          h += '<div style="position:absolute;left:' + pfN(ox + lx * k) + ";top:" + pfN(oy + ly * k) + ";width:" + pfN(Math.max(0.5, lw * k)) + ";height:" + pfN(Math.max(0.5, lh * k)) + ";background:" + pfRgba(it.c) + '"></div>';
        }
        else if (it.t === "img") h += '<img src="' + escH(it.src) + '" alt="" style="' + pos + "display:block;margin:0;width:" + pfN(it.w * k) + ";height:" + pfN(it.h * k) + ';max-width:none;max-height:none;object-fit:fill">';
        else if (it.t === "media") h += '<div style="' + pos + "width:" + pfN(it.w * k) + ";height:" + pfN(it.h * k) + ";background:#222;color:#fff;display:flex;align-items:center;justify-content:center;font:700 " + pfN(Math.max(8, 14 * k)) + ' Arial,Helvetica,sans-serif">' + escH(it.kind || "Video") + "</div>";
        else if (it.t === "text") h += '<span style="' + pos + "white-space:pre;font-family:Arial,Helvetica,sans-serif;font-size:" + pfN(it.fs * k) + ";line-height:" + pfN(it.h * k) + ";font-weight:" + (it.bold ? 700 : 400) + ";font-style:" + (it.it ? "italic" : "normal") + ";color:" + pfRgba(it.c) + (it.ul ? ";text-decoration:underline;text-decoration-color:" + pfRgba(it.ul) : ";text-decoration:none") + '">' + escH(it.s) + "</span>";
      });
    });
    return h;
  }
  function pfPrint(p, btn, opts){
    if (btn) btn.setAttribute("aria-busy", "true");
    pfCollect(p, function(d){
      var pages = pfLayout(d, !!opts.text);
      var old = document.getElementById("ew-show-print");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var box = document.createElement("div");
      box.id = "ew-show-print";
      box.className = "ew-pf";
      box.innerHTML = pages.map(function(pg, i){
        return '<div class="ew-pf-page" style="position:relative;overflow:hidden;break-inside:avoid;page-break-inside:avoid;-webkit-column-break-inside:avoid;width:' + PF.W + "px;height:" + PF.H + "px;margin:0;padding:0" + (i < pages.length - 1 ? ";break-after:page;page-break-after:always" : "") + '">' + pfPageHtml(pg) + "</div>";
      }).join("");
      document.body.appendChild(box);
      var st = document.getElementById("ew-show-print-page");
      if (st && st.parentNode) st.parentNode.removeChild(st);
      st = document.createElement("style");
      st.id = "ew-show-print-page";
      st.textContent = "@page{size:A4 portrait;margin:10mm}";
      document.head.appendChild(st);
      document.documentElement.classList.add("ew-printing-show");
      var cleaned = false;
      function cleanup(){
        if (cleaned) return;
        cleaned = true;
        window.removeEventListener("afterprint", cleanup);
        document.documentElement.classList.remove("ew-printing-show");
        if (box.parentNode) box.parentNode.removeChild(box);
        if (st.parentNode) st.parentNode.removeChild(st);
        if (btn) btn.removeAttribute("aria-busy");
      }
      window.addEventListener("afterprint", cleanup);
      var imgs = [].slice.call(box.querySelectorAll("img"));
      Promise.all(imgs.map(function(im){
        return im.complete ? Promise.resolve() : new Promise(function(r){ im.onload = r; im.onerror = r; });
      })).then(function(){
        setTimeout(function(){
          try { window.print(); } catch (e) {}
          if (btn) btn.removeAttribute("aria-busy");
        }, 60);
      });
    });
  }
  function pfPdf(pages, jpgs, docTitle){
    var PW = 595.28, PH = 841.89, M = PF.M, T = PF.PT;
    var FN = function(it){ return it.bold && it.it ? "F4" : (it.bold ? "F2" : (it.it ? "F3" : "F1")); };
    function X(px){ return (M + px * T).toFixed(2); }
    function Y(px){ return (PH - M - px * T).toFixed(2); }
    function rgb(c){ return colorPdf(c); }
    var gsNames = {}, gsList = [];
    function gs(a){
      var key = a.toFixed(2);
      if (!gsNames[key]) { gsNames[key] = "GS" + (gsList.length + 1); gsList.push({ name: gsNames[key], a: key }); }
      return gsNames[key];
    }
    var out = [], imgN = 0, imgName = {};
    pages.forEach(function(pg){
      var ops = [], used = {};
      pg.els.forEach(function(e){
        if (e.label) {
          var lsz = e.size * T, lby = e.y + e.size * 0.8;
          ops.push("BT /F1 " + lsz.toFixed(2) + " Tf 0.4 0.4 0.4 rg " + X(e.x) + " " + Y(lby) + " Td " + pdfStr(e.label) + " Tj ET");
          return;
        }
        if (e.line != null) {
          var sz = e.size * T, tw = textW(e.line, "R", e.size), lx = e.x;
          if (e.align === "center") lx += Math.max(0, (e.w - tw) / 2); else if (e.align === "right") lx += Math.max(0, e.w - tw);
          var by = e.y + (e.lead - e.size * 1.117) / 2 + e.size * 0.905;
          if (e.line) ops.push("BT /F1 " + sz.toFixed(2) + " Tf 0 0 0 rg " + X(lx) + " " + Y(by) + " Td " + pdfStr(e.line) + " Tj ET");
          return;
        }
        var k = e.k, ox = e.x, oy = e.y;
        e.snap.items.forEach(function(it){
          if (it.t === "shadow") {
            var n = 5, a = Math.min(0.85, it.c.a == null ? 1 : it.c.a), al = 1 - Math.pow(1 - a, 1 / n), bl = it.blur;
            // the shadow shows only outside its box, as on screen
            var ebx = ox + it.x * k, eby = oy + it.y * k, ebw = it.w * k, ebh = it.h * k;
            ops.push("q 0 0 " + PW + " " + PH + " re " + X(ebx) + " " + Y(eby + ebh) + " " + (ebw * T).toFixed(2) + " " + (ebh * T).toFixed(2) + " re W* n /" + gs(al) + " gs " + rgb(it.c) + " rg");
            for (var q = 0; q < n; q++) {
              var ex = it.spread + bl / 2 - (q + 0.5) * bl / n;
              var sx = ox + (it.x + it.dx - ex) * k, sy = oy + (it.y + it.dy - ex) * k, sw = (it.w + 2 * ex) * k, sh = (it.h + 2 * ex) * k;
              if (sw > 0 && sh > 0) ops.push(X(sx) + " " + Y(sy + sh) + " " + (sw * T).toFixed(2) + " " + (sh * T).toFixed(2) + " re f");
            }
            ops.push("Q");
          } else if (it.t === "rect") {
            var rx = ox + it.x * k, ry = oy + it.y * k, rw = it.w * k, rh = it.h * k;
            var ra = it.c.a == null ? 1 : it.c.a;
            ops.push((ra < 0.99 ? "q /" + gs(ra) + " gs " : "") + rgb(it.c) + " rg " + X(rx) + " " + Y(ry + rh) + " " + (rw * T).toFixed(2) + " " + (rh * T).toFixed(2) + " re f" + (ra < 0.99 ? " Q" : ""));
          } else if (it.t === "line") {
            ops.push(rgb(it.c) + " RG " + Math.max(0.3, it.w * k * T).toFixed(2) + " w " + X(ox + it.x1 * k) + " " + Y(oy + it.y1 * k) + " m " + X(ox + it.x2 * k) + " " + Y(oy + it.y2 * k) + " l S");
          } else if (it.t === "img" || it.t === "media") {
            var ix = ox + it.x * k, iy = oy + it.y * k, iw = it.w * k, ih = it.h * k, im = jpgs[it.src];
            if (im) {
              if (!imgName[it.src]) imgName[it.src] = "Im" + (++imgN);
              used[imgName[it.src]] = im;
              ops.push("q " + (iw * T).toFixed(2) + " 0 0 " + (ih * T).toFixed(2) + " " + X(ix) + " " + Y(iy + ih) + " cm /" + imgName[it.src] + " Do Q");
            } else if (it.t === "media") {
              ops.push("0.133 0.133 0.133 rg " + X(ix) + " " + Y(iy + ih) + " " + (iw * T).toFixed(2) + " " + (ih * T).toFixed(2) + " re f");
              var ms = Math.max(8, 14 * k) * T, mt = it.kind || "Video";
              ops.push("BT /F2 " + ms.toFixed(2) + " Tf 1 1 1 rg " + X(ix + iw / 2 - textW(mt, "B", ms / T) / 2) + " " + Y(iy + ih / 2 + ms / T * 0.35) + " Td " + pdfStr(mt) + " Tj ET");
            }
          } else if (it.t === "text") {
            var fs = it.fs * k, tx = ox + it.x * k, ty = oy + it.y * k, th = it.h * k;
            var base = ty + (th - fs * 1.117) / 2 + fs * 0.905;
            ops.push("BT /" + FN(it) + " " + (fs * T).toFixed(2) + " Tf " + rgb(it.c) + " rg " + X(tx) + " " + Y(base) + " Td " + pdfStr(it.s) + " Tj ET");
            if (it.ul) {
              var uy = base + fs * 0.106;
              ops.push(rgb(it.ul) + " RG " + Math.max(0.3, fs * 0.073 * T).toFixed(2) + " w " + X(tx) + " " + Y(uy) + " m " + X(tx + it.w * k) + " " + Y(uy) + " l S");
            }
          }
        });
      });
      out.push({ ops: ops, used: used });
    });
    var objs = [];
    function add(b){ objs.push(b); return objs.length; }
    var catalogId = add(""), pagesId = add("");
    var fonts = { F1: "Helvetica", F2: "Helvetica-Bold", F3: "Helvetica-Oblique", F4: "Helvetica-BoldOblique" }, fontRes = "";
    Object.keys(fonts).forEach(function(f){ fontRes += "/" + f + " " + add("<< /Type /Font /Subtype /Type1 /BaseFont /" + fonts[f] + " /Encoding /WinAnsiEncoding >>") + " 0 R "; });
    var imgIds = {};
    var kids = [];
    out.forEach(function(pg, pi){
      var foot = "Page " + (pi + 1) + " of " + out.length;
      pg.ops.push("BT /F1 7 Tf 0.4 0.4 0.4 rg " + (PW - M - textW(foot, "R", 7)).toFixed(2) + " 12 Td " + pdfStr(foot) + " Tj ET");
      var xo = "";
      Object.keys(pg.used).forEach(function(nm){
        var im = pg.used[nm];
        if (!imgIds[nm]) imgIds[nm] = add("<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h +
          " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + im.data.length + " >>\nstream\n" + im.data + "\nendstream");
        xo += "/" + nm + " " + imgIds[nm] + " 0 R ";
      });
      var gsRes = "";
      gsList.forEach(function(g){ gsRes += "/" + g.name + " << /Type /ExtGState /ca " + g.a + " /CA " + g.a + " >> "; });
      var content = pg.ops.join("\n");
      var cid = add("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream");
      var pid = add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + PW + " " + PH + "] /Resources << /Font << " + fontRes + ">> /XObject << " + xo + ">> /ExtGState << " + gsRes + ">> >> /Contents " + cid + " 0 R >>");
      kids.push(pid + " 0 R");
    });
    objs[catalogId - 1] = "<< /Type /Catalog /Pages " + pagesId + " 0 R >>";
    objs[pagesId - 1] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + kids.length + " >>";
    var infoId = add("<< /Title " + pdfStr(docTitle + " - Slideshow") + " /Producer (Eternal Wellspring) >>");
    var s = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n", offs = [];
    objs.forEach(function(o, i){ offs.push(s.length); s += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    var xref = s.length;
    s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
    offs.forEach(function(o){ s += ("0000000000" + o).slice(-10) + " 00000 n \n"; });
    s += "trailer\n<< /Size " + (objs.length + 1) + " /Root " + catalogId + " 0 R /Info " + infoId + " 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i) & 255;
    return bytes;
  }
  function pfDownload(p, btn, opts){
    if (btn) btn.setAttribute("aria-busy", "true");
    pfCollect(p, function(d){
      var pages = pfLayout(d, !!opts.text), srcs = {};
      pages.forEach(function(pg){ pg.els.forEach(function(e){ if (e.snap) e.snap.items.forEach(function(it){ if ((it.t === "img" || it.t === "media") && it.src) srcs[it.src] = 1; }); }); });
      var list = Object.keys(srcs);
      Promise.all(list.map(function(src){ return jpegOf(src, 900); })).then(function(ims){
        var jpgs = {};
        list.forEach(function(src, i){ if (ims[i]) jpgs[src] = ims[i]; });
        var bytes = pfPdf(pages, jpgs, showDocTitle());
        var blob = new Blob([bytes], { type: "application/pdf" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = showFileName(p);
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        setTimeout(function(){ URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 5000);
      }).catch(function(){}).then(function(){ if (btn) btn.removeAttribute("aria-busy"); });
    });
  }
  function printShow(p, btn, opts){
    if (!p) return;
    if (opts && opts.slides) { pfPrint(p, btn, opts); return; }
    var data = chooseShowData(showSlidesData(p), opts);
    var old = document.getElementById("ew-show-print");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement("div");
    box.id = "ew-show-print";
    var h = (data.header ? titleHtml(data.header, "div").replace('class="ew-ps-title ', 'class="ew-ps-title ew-ps-header ') : "") + '<h1 class="ew-ps-doc">' + escH(showDocTitle()) + " \u2013 Slideshow</h1>";
    data.forEach(function(s){
      var headingStyle = s.titleStyle || (s.title ? { kind: "row", text: s.title, fontSize: 16, fontWeight: "700", fontStyle: "normal", align: s.titleAlign || "left", color: { r: 27, g: 58, b: 75, a: 1 }, bg: null, padT: 0, padR: 0, padB: 0, padL: 0, borderTop: 0, borderTopColor: null, marginTop: 0, marginBottom: 0 } : null);
      if (!headingStyle && (s.img || s.words.length || s.compact)) headingStyle = { kind: "row", text: "Slide " + s.n, fontSize: 16, fontWeight: "700", fontStyle: "normal", align: "left", color: { r: 27, g: 58, b: 75, a: 1 }, bg: null, padT: 0, padR: 0, padB: 0, padL: 0, borderTop: 0, borderTopColor: null, marginTop: 0, marginBottom: 0 };
      var onlyText = !(s.img || s.words.length || s.notes.length || s.compact);
      var wordBits = (s.words || []).map(function(w){ return escH(wordText(w)); });
      var wordAligns = (s.words || []).map(function(w){ return wordAlign(w, "left"); });
      var sameW = !wordAligns.length || wordAligns.every(function(a){ return a === wordAligns[0]; });
      var wordsHtml = !s.words.length ? "" : (sameW
        ? '<div class="ew-ps-words ew-ps-al-' + wordAligns[0] + '">' + wordBits.join("<br>") + "</div>"
        : '<div class="ew-ps-words">' + (s.words || []).map(function(w){ return '<div class="ew-ps-al-' + wordAlign(w, "left") + '">' + escH(wordText(w)) + "</div>"; }).join("") + "</div>");
      var cols = s.colTitles || {};
      // Job 334: every heading of the slide sits in one full-width block directly above its own picture/words row.
      h += '<div class="ew-ps-unit"><section class="ew-ps-slide' + (s.compact ? " ew-ps-compact" : "") + (onlyText ? " ew-ps-textonly" : "") + '">' +
        '<div class="ew-ps-heads">' +
        (s.preTitles || []).map(function(st){ return titleHtml(st, "div"); }).join("") +
        (headingStyle ? titleHtml(headingStyle, "h2") : "") +
        (cols.photo ? titleHtml(cols.photo, "div") : "") +
        (cols.words ? titleHtml(cols.words, "div") : "") +
        (cols.notes ? titleHtml(cols.notes, "div") : "") +
        "</div>" +
        (s.img ? '<img src="' + escH(s.img) + '" alt="' + escH(s.alt) + '">' : (s.compact ? '<div class="ew-ps-media">' + escH(s.kind) + "</div>" : "")) +
        wordsHtml +
        (s.text ? '<div class="ew-ps-text ew-ps-al-' + (s.textAlign || "left") + '">' + escH(s.text) + "</div>" : "") +
        (s.notes.length ? '<ul class="ew-ps-notes">' + s.notes.map(function(n){ return "<li>" + escH(n) + "</li>"; }).join("") + "</ul>" : "") +
        "</section></div>";
    });
    box.innerHTML = h;
    document.body.appendChild(box);
    var st = document.getElementById("ew-show-print-page");
    if (!st) {
      st = document.createElement("style");
      st.id = "ew-show-print-page";
      st.textContent = "@page{size:A4 portrait;margin:14mm}";
      document.head.appendChild(st);
    }
    document.documentElement.classList.add("ew-printing-show");
    var cleaned = false;
    function cleanup(){
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener("afterprint", cleanup);
      document.documentElement.classList.remove("ew-printing-show");
      if (box.parentNode) box.parentNode.removeChild(box);
      if (st.parentNode) st.parentNode.removeChild(st);
      if (btn) btn.removeAttribute("aria-busy");
    }
    window.addEventListener("afterprint", cleanup);
    if (btn) btn.setAttribute("aria-busy", "true");
    var imgs = [].slice.call(box.querySelectorAll("img"));
    Promise.all(imgs.map(function(im){
      return im.complete ? Promise.resolve() : new Promise(function(r){ im.onload = r; im.onerror = r; });
    })).then(function(){
      setTimeout(function(){
        try { window.print(); } catch (e) {}
        if (btn) btn.removeAttribute("aria-busy");
      }, 60);
    });
  }

  var WIN1252 = { 8364: 128, 8218: 130, 402: 131, 8222: 132, 8230: 133, 8224: 134, 8225: 135, 710: 136, 8240: 137, 352: 138, 8249: 139, 338: 140, 381: 142,
    8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 732: 152, 8482: 153, 353: 154, 8250: 155, 339: 156, 382: 158, 376: 159 };
  function winAnsi(t){
    var o = "";
    t = String(t == null ? "" : t);
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if (c === 9 || c === 160) c = 32;
      if (c < 32) continue;
      if (c >= 0xD800 && c <= 0xDBFF) { i++; o += "?"; continue; }
      if (c < 128 || (c > 160 && c < 256)) o += String.fromCharCode(c);
      else if (WIN1252[c]) o += String.fromCharCode(WIN1252[c]);
      else if (c === 0x2010 || c === 0x2011 || c === 0x2212) o += "-";
      else o += "?";
    }
    return o;
  }
  function pdfStr(t){
    return "(" + winAnsi(t).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)") + ")";
  }
  var MEASURE = null;
  function textW(t, f, size){
    if (!MEASURE) MEASURE = document.createElement("canvas").getContext("2d");
    MEASURE.font = (f === "B" ? "bold " : (f === "I" ? "italic " : "")) + size + "px Arial, Helvetica, sans-serif";
    return MEASURE.measureText(t).width;
  }
  function wrapText(t, f, size, maxW){
    var out = [];
    String(t).split(/\r?\n/).forEach(function(par){
      var ws = par.replace(/\s+/g, " ").trim().split(" ");
      if (!ws[0]) { out.push(""); return; }
      var cur = "";
      ws.forEach(function(w){
        while (textW(w, f, size) > maxW && w.length > 1) {
          var k = w.length - 1;
          while (k > 1 && textW(w.slice(0, k), f, size) > maxW) k--;
          if (cur) { out.push(cur); cur = ""; }
          out.push(w.slice(0, k));
          w = w.slice(k);
        }
        var tryL = cur ? cur + " " + w : w;
        if (!cur || textW(tryL, f, size) <= maxW) cur = tryL;
        else { out.push(cur); cur = w; }
      });
      if (cur) out.push(cur);
    });
    return out;
  }
  function jpegOf(src, maxPx){
    return new Promise(function(res){
      if (!src) { res(null); return; }
      var im = new Image();
      im.onload = function(){
        try {
          var w = im.naturalWidth, h = im.naturalHeight;
          if (!(w > 0 && h > 0)) { res(null); return; }
          var k = Math.min(1, maxPx / Math.max(w, h));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * k));
          c.height = Math.max(1, Math.round(h * k));
          var g = c.getContext("2d");
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(im, 0, 0, c.width, c.height);
          var d = c.toDataURL("image/jpeg", 0.86);
          res({ w: c.width, h: c.height, data: atob(d.split(",")[1]) });
        } catch (e) { res(null); }
      };
      im.onerror = function(){ res(null); };
      im.src = src;
    });
  }
  function buildShowPdf(data, imgs, docTitle){
    var PW = 595.28, PH = 841.89, M = 42, CW = PW - 2 * M;
    var FN = { R: "F1", B: "F2", I: "F3" };
    var pages = [], cur = null, y = 0, imgN = 0;
    function newPage(){ cur = { ops: [], imgs: [] }; pages.push(cur); y = PH - M; }
    function put(t, f, size, x, yy, col){
      cur.ops.push("BT /" + FN[f] + " " + size + " Tf " + (col || "0 0 0") + " rg " + x.toFixed(2) + " " + yy.toFixed(2) + " Td " + pdfStr(t) + " Tj ET");
    }
    function para(t, f, size, lead, col){
      wrapText(t, f, size, CW).forEach(function(l){
        if (y - lead < M) newPage();
        y -= lead;
        if (l) put(l, f, size, M, y + (lead - size) * 0.35, col);
      });
    }
    // BIL-93 (21:40 correction): small pictures, slides flow one after another and a page breaks only when the next slide
    // does not fit; a slide is never split across pages (unless it alone is taller than a page).
    // Job 27: picture at two-thirds of its former size (84 -> 56, 50 -> 33.3); slide content beside the picture, footnotes/scriptures in
    // their own column on the same line level as the content; audio text underneath at full page width. Print/PDF only.
    // Job 335: pictures at two-thirds of their former printed size (56 -> 37.33, 33.3 -> 22.2).
    var PIC = 37.33, PICC = 22.2, GAP = 14, NW = 150;
    function lineSet(t, f, size, lead, w, col, align){ return wrapText(t, f, size, w).map(function(l){ return { t: l, f: f, size: size, lead: lead, col: col, align: align || "left" }; }); }
    function putLine(l, left, width, baseline){
      var tw = l.t ? textW(l.t, l.f, l.size) : 0;
      var x = left;
      if (l.align === "center") x = left + Math.max(0, (width - tw) / 2);
      else if (l.align === "right") x = left + Math.max(0, width - tw);
      if (l.t) put(l.t, l.f, l.size, x, baseline, l.col);
    }
    function pxPt(n){ return (n || 0) * 0.75; }
    function styledTitleHeight(st){
      if (!st || !st.text) return 0;
      var size = pxPt(st.fontSize || 16), lead = size * 1.25;
      var w = Math.max(20, CW - pxPt(st.padL) - pxPt(st.padR));
      var lines = wrapText(st.text, (parseInt(st.fontWeight, 10) >= 600 || /bold/i.test(String(st.fontWeight || ""))) ? "B" : "R", size, w);
      var h = lines.length * lead + pxPt(st.padT) + pxPt(st.padB);
      return pxPt(st.marginTop) + pxPt(st.borderTop) + h + pxPt(st.marginBottom);
    }
    function drawStyledTitle(st, y){
      if (!st || !st.text) return y;
      var size = pxPt(st.fontSize || 16), lead = size * 1.25;
      var bold = parseInt(st.fontWeight, 10) >= 600 || /bold/i.test(String(st.fontWeight || ""));
      var col = st.color ? colorPdf(st.color) : "0.106 0.227 0.294";
      var padT = pxPt(st.padT), padB = pxPt(st.padB), padL = pxPt(st.padL), padR = pxPt(st.padR);
      var bTop = pxPt(st.borderTop), mTop = pxPt(st.marginTop), mBot = pxPt(st.marginBottom);
      var innerW = Math.max(20, CW - padL - padR);
      var lines = lineSet(st.text, bold ? "B" : "R", size, lead, innerW, col, st.align || "left");
      var boxH = 0;
      lines.forEach(function(l){ boxH += l.lead; });
      boxH += padT + padB;
      var need = mTop + bTop + boxH + mBot;
      if (y - need < M) newPage();
      y -= mTop;
      if (bTop) {
        var bc = st.borderTopColor ? colorPdf(st.borderTopColor) : "0.667 0.667 0.667";
        y -= bTop;
        cur.ops.push(bc + " RG " + bTop.toFixed(2) + " w " + M.toFixed(2) + " " + y.toFixed(2) + " m " + (M + CW).toFixed(2) + " " + y.toFixed(2) + " l S");
      }
      y -= boxH;
      if (st.bg) cur.ops.push(colorPdf(st.bg) + " rg " + M.toFixed(2) + " " + y.toFixed(2) + " " + CW.toFixed(2) + " " + boxH.toFixed(2) + " re f");
      var yy = y + boxH - padT;
      lines.forEach(function(l){
        yy -= l.lead;
        putLine(l, M + padL, innerW, yy + (l.lead - l.size) * 0.35);
        if (st.underline && l.t) {
          var utw = textW(l.t, l.f, l.size), ux = M + padL;
          if (l.align === "center") ux += Math.max(0, (innerW - utw) / 2); else if (l.align === "right") ux += Math.max(0, innerW - utw);
          var uy = yy + (l.lead - l.size) * 0.35 - l.size * 0.12;
          cur.ops.push(l.col + " RG " + Math.max(0.5, l.size * 0.05).toFixed(2) + " w " + ux.toFixed(2) + " " + uy.toFixed(2) + " m " + (ux + utw).toFixed(2) + " " + uy.toFixed(2) + " l S");
        }
      });
      return y - mBot;
    }
    function slideBlock(s, im){
      var hasPic = !!(im || s.compact);
      var pw = s.compact ? PICC : PIC, mw = hasPic ? (CW - pw - 2 * GAP - NW) : CW;
      var headTitle = s.title || (hasPic || (s.words && s.words.length) ? ("Slide " + s.n) : "");
      var useStyledHead = !!(s.titleStyle && s.titleStyle.text);
      var head = (useStyledHead || !headTitle) ? [] : lineSet(headTitle, "B", s.compact ? 10.5 : 12, s.compact ? 14 : 16, CW, "0.106 0.227 0.294", s.titleAlign || "left");
      var styledHeadH = useStyledHead ? styledTitleHeight(s.titleStyle) : 0;
      var colHeadH = 0;
      var cols = s.colTitles || {};
      if (cols.photo) colHeadH += styledTitleHeight(cols.photo);
      if (cols.words) colHeadH += styledTitleHeight(cols.words);
      if (cols.notes) colHeadH += styledTitleHeight(cols.notes);
      var words = [], notes = [], text = [];
      (s.words || []).forEach(function(wd){ words = words.concat(lineSet(wordText(wd), "I", 9, 10.8, mw, "0 0.427 0.561", wordAlign(wd, "left"))); });
      s.notes.forEach(function(n, k){ var ls = lineSet(n, "R", 7.5, 10, NW, "0.3 0.3 0.3"); if (ls.length) ls[ls.length - 1].after = 3; notes = notes.concat(ls); });
      if (s.text) text = lineSet(s.text, "R", 8.8, 10.8, CW, null, s.textAlign || "left");
      var picH = hasPic ? pw : 0, picW = hasPic ? pw : 0;
      if (im) { var kk = Math.min(pw / im.w, pw / im.h); picW = im.w * kk; picH = im.h * kk; }
      function hOf(a){ var t = 0; a.forEach(function(l){ t += l.lead + (l.after || 0); }); return t; }
      var rowH = Math.max(picH, hOf(words), hOf(notes));
      if (!hasPic && !words.length && !notes.length) rowH = 0;
      return { head: head, words: words, notes: notes, text: text, pw: hasPic ? pw : 0, mw: mw, picW: picW, picH: picH, rowH: rowH, styledHeadH: styledHeadH, colTitles: cols, h: styledHeadH + hOf(head) + (head.length || styledHeadH ? 3 : 0) + colHeadH + rowH + (text.length ? 6 + hOf(text) : 0) + 8 };
    }
    newPage();
    if (data.header) y = drawStyledTitle(data.header, y);
    para(showDocTitle() + " \u2013 Slideshow", "B", 16, 22, "0 0.427 0.561");
    y -= 6;
    var perPage = [0];
    data.forEach(function(s, i){
      var im = imgs[i], b = slideBlock(s, im);
      var preH = 0;
      (s.preTitles || []).forEach(function(st){ preH += styledTitleHeight(st); });
      var textH = 0; b.text.forEach(function(l){ textH += l.lead; });
      var keepH = b.h - textH + (b.text.length ? 6 + Math.min(2, b.text.length) * b.text[0].lead : 0);
      if ((y - preH - b.h < M || y - preH - keepH < M) && y < PH - M - 1) { newPage(); perPage.push(0); }
      perPage[perPage.length - 1]++;
      (s.preTitles || []).forEach(function(st){ y = drawStyledTitle(st, y); });
      if (s.titleStyle && s.titleStyle.text) y = drawStyledTitle(s.titleStyle, y);
      else {
        b.head.forEach(function(l){ y -= l.lead; putLine(l, M, CW, y + (l.lead - l.size) * 0.35); });
        if (b.head.length) y -= 3;
      }
      var cols = b.colTitles || {};
      if (cols.photo) y = drawStyledTitle(cols.photo, y);
      if (cols.words && !cols.photo) { /* drawn with the words row after the picture, as a full-width title above the row */ }
      if (cols.words) y = drawStyledTitle(cols.words, y);
      if (cols.notes) y = drawStyledTitle(cols.notes, y);
      var top = y;
      if (im) {
        var name = "Im" + (++imgN);
        cur.imgs.push({ name: name, img: im });
        cur.ops.push("q " + b.picW.toFixed(2) + " 0 0 " + b.picH.toFixed(2) + " " + M.toFixed(2) + " " + (top - b.picH).toFixed(2) + " cm /" + name + " Do Q");
      } else if (s.compact) {
        cur.ops.push("0.5 0.5 0.5 RG 0.8 w " + M.toFixed(2) + " " + (top - 30).toFixed(2) + " " + b.pw + " 30 re S");
        put(s.kind, "B", 9, M + b.pw / 2 - textW(s.kind, "B", 9) / 2, top - 18);
      }
      var x = M + (b.pw ? b.pw + GAP : 0), yy = top;
      b.words.forEach(function(l){
        yy -= l.lead;
        putLine(l, x, b.mw, yy + (l.lead - l.size) * 0.35);
      });
      var nx = x + b.mw + GAP, ny = top;
      if (b.notes.length) cur.ops.push("0.6 0.6 0.6 RG 0.5 w " + (nx - GAP / 2).toFixed(2) + " " + top.toFixed(2) + " m " + (nx - GAP / 2).toFixed(2) + " " + (top - Math.max(b.rowH, 12)).toFixed(2) + " l S");
      b.notes.forEach(function(l){
        ny -= l.lead;
        if (l.t) put(l.t, l.f, l.size, nx, ny + (l.lead - l.size) * 0.35, l.col);
        if (l.after) ny -= l.after;
      });
      y = top - b.rowH;
      if (b.text.length) {
        y -= 6;
        b.text.forEach(function(l){
          if (y - l.lead < M) { newPage(); perPage.push(0); }
          y -= l.lead;
          putLine(l, M, CW, y + (l.lead - l.size) * 0.35);
        });
      }
      y -= 8;
    });
    window.ewShowPdfPerPage = perPage;
    var objs = [];
    function add(b){ objs.push(b); return objs.length; }
    var catalogId = add(""), pagesId = add("");
    var f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    var f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    var f3 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>");
    var kids = [];
    pages.forEach(function(pg, pi){
      var foot = "Page " + (pi + 1) + " of " + pages.length;
      pg.ops.push("BT /F1 8 Tf 0.4 0.4 0.4 rg " + (PW - M - textW(foot, "R", 8)).toFixed(2) + " 22 Td " + pdfStr(foot) + " Tj ET");
      var xo = "";
      pg.imgs.forEach(function(it){
        var id = add("<< /Type /XObject /Subtype /Image /Width " + it.img.w + " /Height " + it.img.h +
          " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + it.img.data.length + " >>\nstream\n" + it.img.data + "\nendstream");
        xo += "/" + it.name + " " + id + " 0 R ";
      });
      var content = pg.ops.join("\n");
      var cid = add("<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream");
      var pid = add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + PW + " " + PH + "] /Resources << /Font << /F1 " + f1 + " 0 R /F2 " + f2 + " 0 R /F3 " + f3 +
        " 0 R >> /XObject << " + xo + ">> >> /Contents " + cid + " 0 R >>");
      kids.push(pid + " 0 R");
    });
    objs[catalogId - 1] = "<< /Type /Catalog /Pages " + pagesId + " 0 R >>";
    objs[pagesId - 1] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + kids.length + " >>";
    var infoId = add("<< /Title " + pdfStr(docTitle + " - Slideshow") + " /Producer (Eternal Wellspring) >>");
    var out = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n", offs = [];
    objs.forEach(function(b, i){ offs.push(out.length); out += (i + 1) + " 0 obj\n" + b + "\nendobj\n"; });
    var xref = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
    offs.forEach(function(o){ out += ("0000000000" + o).slice(-10) + " 00000 n \n"; });
    out += "trailer\n<< /Size " + (objs.length + 1) + " /Root " + catalogId + " 0 R /Info " + infoId + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    var bytes = new Uint8Array(out.length);
    for (var j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 255;
    return bytes;
  }
  function downloadShow(p, btn, opts){
    if (!p) return;
    if (opts && opts.slides) { pfDownload(p, btn, opts); return; }
    if (btn) btn.setAttribute("aria-busy", "true");
    var data = chooseShowData(showSlidesData(p), opts);
    Promise.all(data.map(function(s){ return jpegOf(s.img, s.compact ? 240 : 420); })).then(function(imgs){
      var bytes = buildShowPdf(data, imgs, showDocTitle());
      var blob = new Blob([bytes], { type: "application/pdf" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = showFileName(p);
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function(){ URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 5000);
    }).catch(function(){}).then(function(){ if (btn) btn.removeAttribute("aria-busy"); });
  }
  function openBar(p){
    var launch = $(p, ".ew-audio-launch");
    var wrap = $(p, ".ew-audio-launch-wrap");
    var bar = $(p, ".ew-audio-bar");
    if (launch) launch.hidden = true;
    if (wrap) wrap.hidden = true;
    if (bar) bar.hidden = false;
    p.classList.add("ew-audio-playing");
    // Job 367 (Sir, 4 Dec 15:16): pressing Play starts with the slide text shown (Audio text On, Underneath).
    state.textMode = "under"; state.text = true;
    p.classList.add("ew-audio-text-on");
    updateText(p);
    setButtons(p);
    if (bar) { bar.setAttribute("tabindex", "-1"); try { bar.focus({ preventScroll: true }); } catch (e) {} }
    updateProg(p);
    refit(p);
  }
  function closeBar(p){
    clearHold(p);
    if (state.playing || state.want) pause(p);
    var launch = $(p, ".ew-audio-launch");
    var wrap = $(p, ".ew-audio-launch-wrap");
    var bar = $(p, ".ew-audio-bar");
    if (bar) bar.hidden = true;
    if (launch) launch.hidden = false;
    if (wrap) wrap.hidden = false;
    p.classList.remove("ew-audio-playing");
    refit(p);
  }
  function fmt(s){
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  var prog = { drag: false };
  // Progress bar: Automatic = position in the full track (seekable); Manual = position in the current slide's clip.
  function lastBuiltEnd(p){
    var n = slides(p).length;
    return n ? endOf(p, n - 1) : 0;
  }
  function updateProg(p){
    var r = $(p, ".ew-audio-prog");
    var tm = $(p, ".ew-audio-time");
    if (!r) return;
    var auto = state.mode === "auto";
    var el = $(p, auto ? "audio.ew-audio-track" : "audio.ew-audio-clip");
    var d = (el && isFinite(el.duration) && el.duration > 0) ? el.duration : 0;
    var label = auto ? "Position in the audio track. Drag to seek." : "Position in this slide's audio clip";
    r.setAttribute("title", auto ? "Seek in the audio track" : "Clip progress");
    r.setAttribute("aria-label", label);
    r.disabled = !(d > 0);
    if (!prog.drag) {
      r.max = String(d || 1);
      r.value = String(el && el.currentTime ? Math.min(el.currentTime, d || 0) : 0);
    }
    if (tm) tm.textContent = fmt(el ? el.currentTime : 0) + " / " + fmt(d);
  }
  function slideIndexAt(p, t){
    var n = slides(p).length, idx = 0;
    for (var i = 0; i < n; i++) if (startOf(p, i) <= t + 0.001) idx = i;
    return idx;
  }
  function seekProg(p, v){
    if (state.mode === "auto") {
      var track = $(p, "audio.ew-audio-track");
      if (!track) return;
      var t = Math.max(0, Math.min(v, lastBuiltEnd(p) || v));
      clearHold(p);
      var idx = slideIndexAt(p, t);
      if (idx !== state.idx) showVisual(p, idx);
      try { track.currentTime = t; } catch (e) {}
    } else {
      var clip = $(p, "audio.ew-audio-clip");
      if (clip) { try { clip.currentTime = v; } catch (e) {} }
    }
    updateProg(p);
  }

  // state.want is true only after the user pressed Play (or Auto's Play, or Press to continue while it was playing). Nothing else may call play().
  var state = { mode: "manual", audioOn: true, idx: 0, playing: false, want: false, modeBtn630: null, volume: 1, ignorePause: false, text: false, textMode: "off" };
  function isPlaying(p){
    var c = $(p, "audio.ew-audio-clip"), t = $(p, "audio.ew-audio-track");
    return !!((c && !c.paused && !c.ended) || (t && !t.paused && !t.ended));
  }

  function slideCount(p){ return rows(p).length; }
  function slides(p){
    var s = (cfg(p).slides || []);
    return p.classList.contains("ew-builds-hidden") ? s.filter(function(x){ return !(x && x.buildStep); }) : s;
  }
  function hasBuilds(p){ return (cfg(p).slides || []).some(function(x){ return x && x.buildStep; }); }
  // Build-ups On/Off: show or hide the build-up slides; stay on the same slide, or on the complete slide its build ends in.
  function toggleBuilds(p){
    var cur = rows(p)[state.idx] || null;
    p.classList.toggle("ew-builds-hidden");
    var all = p.querySelectorAll(".row-block:not(.ew-row-two)"), vis = Array.prototype.slice.call(rows(p)), j = 0, after = false;
    for (var k = 0; cur && k < all.length; k++) {
      if (all[k] === cur) after = true;
      if (after && vis.indexOf(all[k]) >= 0) { j = vis.indexOf(all[k]); break; }
    }
    var b = $(p, ".ew-audio-buildbtn");
    if (b) b.setAttribute("aria-pressed", p.classList.contains("ew-builds-hidden") ? "false" : "true");
    showVisual(p, j);
  }
  function slideAt(p, i){ return slides(p)[i] || {}; }
  // A group is the run of slides that came from one original web slide (slides[i].group). A slide with no group is its own group.
  function groupOf(p, i){
    var g = slideAt(p, i).group;
    return (g === undefined || g === null || g === "") ? ("g" + i) : String(g);
  }
  function groupStart(p, i){
    var g = groupOf(p, i);
    while (i > 0 && groupOf(p, i - 1) === g) i--;
    return i;
  }
  function nextGroupIdx(p, i){
    var g = groupOf(p, i), n = slideCount(p);
    for (var j = i + 1; j < n; j++) if (groupOf(p, j) !== g) return j;
    return -1;
  }
  function prevGroupIdx(p, i){
    var s = groupStart(p, i);
    return s > 0 ? groupStart(p, s - 1) : -1;
  }
  function stepTarget(p, dir){
    if (state.mode === "auto") return dir > 0 ? nextGroupIdx(p, state.idx) : prevGroupIdx(p, state.idx);
    var j = state.idx + dir;
    return (j >= 0 && j < slideCount(p)) ? j : -1;
  }
  function startOf(p, i){
    var n = parseFloat(slideAt(p, i).start);
    return (n >= 0) ? n : 0;
  }
  function endOf(p, i){
    var n = parseFloat(slideAt(p, i).end);
    if (n > 0) return n;
    if (i + 1 < slides(p).length) return startOf(p, i + 1);
    var track = $(p, "audio.ew-audio-track");
    if (track && isFinite(track.duration) && track.duration > 0) return track.duration;
    return startOf(p, i) + 1;
  }

  function setButtons(p){
    var n = slideCount(p);
    var prev = $(p, '[data-act="prev"]');
    var next = $(p, '[data-act="next"]');
    var play = $(p, '[data-act="play"]');
    var sound = $(p, '[data-act="sound"]');
    var full = $(p, '[data-act="full"]');
    if (prev) prev.disabled = stepTarget(p, -1) < 0;
    if (next) next.disabled = stepTarget(p, 1) < 0;
    if (play) {
      play.setAttribute("aria-label", state.playing ? "Pause" : "Play");
      play.setAttribute("title", state.playing ? "Pause" : "Play");
      play.innerHTML = icon(state.playing ? "pause" : "play");
    }
    if (sound) {
      sound.setAttribute("aria-label", state.audioOn ? "Mute" : "Sound on");
      sound.setAttribute("title", state.audioOn ? "Mute" : "Sound on");
      sound.innerHTML = icon(state.audioOn ? "sound" : "mute");
      sound.classList.toggle("off", !state.audioOn);
    }
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (full) {
      full.setAttribute("aria-label", fs ? "Exit full screen" : "Full screen");
      full.setAttribute("title", fs ? "Exit full screen" : "Full screen");
      full.innerHTML = icon(fs ? "unfull" : "full");
    }
    // Job 628 (Sir, 14 Dec 2026 15:10): the red Play button in the slide's top row reads Enter full screen, or Exit full screen while in full screen.
    var showPlay628 = p.querySelector('.ew-show-act[data-show="play"]');
    if (showPlay628) {
      var lab628 = fs ? "Exit full screen" : "Enter full screen";
      showPlay628.textContent = lab628;
      showPlay628.setAttribute("title", lab628);
      showPlay628.setAttribute("aria-label", lab628);
    }
    p.querySelectorAll(".ew-audio-mode").forEach(function(b){
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      // Job 630 (Sir, 14 Dec 2026 16:45): the mode button that started playback reads Pause while it plays; otherwise it shows its own label.
      var pausing630 = !!(state.playing && state.modeBtn630 && state.modeBtn630 === b.getAttribute("data-mode"));
      if (!b.hasAttribute("data-aria0")) { b.setAttribute("data-aria0", b.getAttribute("aria-label") || ""); b.setAttribute("data-title0", b.getAttribute("title") || ""); }
      var lab630 = pausing630 ? "Pause" : (b.getAttribute("data-label") || b.textContent);
      if (!pausing630) b.style.minWidth = ""; // keep the button the same width while it reads Pause, so the row does not jump
      if (b.textContent !== lab630) b.textContent = lab630;
      if (!pausing630) { var w630 = b.offsetWidth; if (w630 > 0) b.setAttribute("data-w630", String(w630)); }
      else if (b.getAttribute("data-w630")) b.style.minWidth = b.getAttribute("data-w630") + "px";
      b.setAttribute("aria-label", pausing630 ? "Pause" : b.getAttribute("data-aria0"));
      b.setAttribute("title", pausing630 ? "Pause" : b.getAttribute("data-title0"));
    });
    var tbtn = $(p, ".ew-audio-textbtn");
    if (tbtn) {
      // 3 Dec 2026 (Sir, jobs 329 and 330): On/Off, matching Footnotes. On = Underneath, Off = None. A leftover At the side is treated as On.
      if (state.textMode === "beside" || state.textMode === "side") { state.textMode = "under"; state.text = true; }
      tbtn.textContent = "On/Off";
      tbtn.setAttribute("title", "On/Off");
      tbtn.setAttribute("aria-label", "Audio transcription On/Off");
      tbtn.setAttribute("aria-pressed", state.text ? "true" : "false");
      // Job 7: on the video slide the Audio text button is disabled and greyed; it does nothing.
      var vidOn = isVidRow(p, state.idx);
      tbtn.disabled = vidOn;
      tbtn.setAttribute("aria-disabled", vidOn ? "true" : "false");
    }
    syncNav(p);
    updateProg(p);
  }

  function applySound(p){
    var clip = $(p, "audio.ew-audio-clip");
    var track = $(p, "audio.ew-audio-track");
    if (clip) { clip.volume = state.volume; clip.muted = !state.audioOn; }
    if (track) { track.volume = state.volume; track.muted = !state.audioOn; }
  }

  function pauseEl(el){
    if (!el) return;
    try { el.pause(); } catch (e) {}
  }

  function cueTrack(p){
    var track = $(p, "audio.ew-audio-track");
    if (!track) return track;
    var file = cfg(p).track;
    if (!file) return track;
    var url = joinUrl(cfg(p).base, file);
    if (track.getAttribute("data-src") !== url) {
      track.setAttribute("data-src", url);
      track.src = url;
      track.load();
    }
    applySound(p);
    return track;
  }

  function cueClip(p, i){
    var audio = $(p, "audio.ew-audio-clip");
    if (!audio) return audio;
    var file = slideAt(p, i).clip || "";
    if (!file) {
      audio.removeAttribute("src");
      audio.removeAttribute("data-src");
      audio.load();
      return audio;
    }
    var url = joinUrl(cfg(p).base, file);
    if (audio.getAttribute("data-src") !== url) {
      audio.setAttribute("data-src", url);
      audio.src = url;
      audio.load();
    }
    applySound(p);
    return audio;
  }

  // Display text: shows the transcript of the slide on view. Default is hidden (Off / None). On shows it Underneath. Plain text from audioShow.slides[i].text.
  function updateText(p){
    var tp = $(p, ".ew-audio-tcell");
    if (!tp) return;
    var curRow = rows(p)[state.idx];
    var subV = (curRow && curRow.closest && curRow.closest(".subsec")) || p.querySelector(".subsec");
    if (subV && subV.parentNode === p) {
      if (tp.parentNode !== p || tp.previousSibling !== subV) p.insertBefore(tp, subV.nextSibling);
    }
    var body = tp.querySelector(".ew-audio-textbody") || tp.firstChild;
    var t = String(slideAt(p, state.idx).text || "");
    // Job 678: the slide has a transcription when its text is not empty and it is not the video slide.
    var has678 = t.replace(/\u00a0/g, " ").trim() !== "" && !isVidRow(p, state.idx);
    var tb678 = $(p, ".ew-audio-trans-btn");
    var ts678 = $(p, ".ew-audio-trans-slot");
    if (tb678 && ts678) {
      if (subV && subV.parentNode === p) {
        if (ts678.parentNode !== p || ts678.previousSibling !== subV) p.insertBefore(ts678, subV.nextSibling);
      }
      if (tp.parentNode !== p || tp.previousSibling !== ts678) p.insertBefore(tp, ts678.nextSibling);
      ts678.hidden = !has678;
      var on678 = has678 && !!state.text;
      tb678.setAttribute("aria-pressed", on678 ? "true" : "false");
      if (tb678.textContent !== "Audio Transcription") tb678.textContent = "Audio Transcription";
    }
    var same = tp.getAttribute("data-slide") === String(state.idx + 1);
    if (body && document.activeElement === body && !same) {
      try { body.blur(); } catch (e) {}
    }
    if (body && !(same && document.activeElement === body)) body.textContent = t;
    tp.setAttribute("data-slide", String(state.idx + 1));
    tp.hidden = !state.text || !has678;
  }
  function toggleText(p){
    if (isVidRow(p, state.idx)) return;
    // 3 Dec 2026 (Sir, jobs 329 and 330): On (Underneath) <-> Off (None).
    if (state.textMode === "under" || state.textMode === "beside" || state.textMode === "side") { state.textMode = "off"; state.text = false; }
    else { state.textMode = "under"; state.text = true; }
    p.classList.toggle("ew-audio-text-on", state.text);
    updateText(p);
    setButtons(p);
    refit(p);
  }

  // Job 7: the video slide (the row holding a video, second last in the Chapter Four show). Audio stops when it is reached; the only thing on it is
  // the "play video, King of Kings, Lord of Lords" pop-up over the video. No autoplay. Slideshow controls at the bottom work as on every slide.
  var VID_LABEL = "play video, King of Kings, Lord of Lords";
  function isVidRow(p, i){
    var b = rows(p)[i];
    return !!(b && b.querySelector("video.col-vid"));
  }
  function vidPop(p, v){
    var w = v.parentNode;
    if (!w) return null;
    w.classList.add("ew-vid-wrap");
    var pop = w.querySelector(".ew-vid-pop");
    if (!pop) {
      pop = document.createElement("button");
      pop.type = "button";
      pop.className = "ew-vid-pop";
      pop.textContent = VID_LABEL;
      pop.setAttribute("aria-label", VID_LABEL);
      pop.addEventListener("click", function(ev){
        ev.preventDefault();
        ev.stopPropagation();
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function(){ w.classList.remove("ew-vid-on"); });
      });
      w.appendChild(pop);
      v.addEventListener("play", function(){ w.classList.add("ew-vid-on"); });
    }
    return pop;
  }
  // Centre the video slide in the slide area (below the page header, above the slideshow controls), both ways.
  function setVidArea(p){
    var sub = p.querySelector(".subsec"), bar = $(p, ".ew-audio-bar");
    if (!sub) return;
    if (!isVidRow(p, state.idx)) { p.style.removeProperty("--ew-vid-area"); return; }
    p.style.removeProperty("--ew-vid-area");
    var top = sub.getBoundingClientRect().top;
    var bottom = (bar && !bar.hidden) ? bar.getBoundingClientRect().top : window.innerHeight;
    p.style.setProperty("--ew-vid-area", Math.max(160, Math.floor(bottom - top - 6)) + "px");
  }
  window.addEventListener("resize", function(){ var q = document.querySelector(".ew-audio-show"); if (q) setVidArea(q); });
  function videoSlide(p, i){
    var blocks = rows(p);
    for (var n = 0; n < blocks.length; n++) {
      var v = blocks[n].querySelector("video.col-vid");
      if (!v) continue;
      vidPop(p, v);
      blocks[n].classList.add("ew-vid-row");
      try { v.pause(); } catch (e) {}
      if (n !== i) {
        try { v.currentTime = 0; } catch (e) {}
        if (v.parentNode) v.parentNode.classList.remove("ew-vid-on");
      }
    }
    p.classList.toggle("ew-audio-video-slide", isVidRow(p, i));
    setVidArea(p);
    setTimeout(function(){ setVidArea(p); }, 120);
    if (isVidRow(p, i)) {
      state.ignorePause = true;
      state.want = false;
      state.playing = false;
      pauseEl($(p, "audio.ew-audio-track"));
      pauseEl($(p, "audio.ew-audio-clip"));
      setTimeout(function(){ state.ignorePause = false; }, 50);
    }
  }

  function showVisual(p, i){
    var blocks = rows(p);
    if (!blocks.length) return 0;
    if (i < 0) i = 0;
    if (i >= blocks.length) i = blocks.length - 1;
    state.idx = i;
    for (var n = 0; n < blocks.length; n++) {
      if (n === i) blocks[n].removeAttribute("hidden");
      else blocks[n].setAttribute("hidden", "");
    }
    p.querySelectorAll(".row-block.ew-row-two").forEach(function(r){
      var prev = r.previousElementSibling;
      while (prev && prev.classList && prev.classList.contains("ew-row-two")) prev = prev.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains("row-block") && !prev.hasAttribute("hidden")) r.removeAttribute("hidden");
      else r.setAttribute("hidden", "");
    });
    updateText(p);
    videoSlide(p, i);
    setButtons(p);
    if (window.ewFitHead) requestAnimationFrame(function(){ window.ewFitHead(); });
    refit(p);
    return i;
  }

  function tryPlay(el, p){
    if (!el || !state.want) return;
    applySound(p);
    var pr = el.play();
    if (pr && pr.catch) pr.catch(function(){ state.playing = false; setButtons(p); });
  }

  function playManual(p){
    if (isVidRow(p, state.idx)) { videoSlide(p, state.idx); setButtons(p); return; }
    state.want = true;
    state.ignorePause = true;
    pauseEl($(p, "audio.ew-audio-track"));
    var clip = cueClip(p, state.idx);
    state.playing = true;
    setButtons(p);
    tryPlay(clip, p);
    setTimeout(function(){ state.ignorePause = false; }, 50);
  }

  function trackCanSeekTo(track, t0){
    if (!track || !(t0 >= 0)) return false;
    try {
      var r = track.seekable;
      if (r && r.length) {
        for (var i = 0; i < r.length; i++) {
          if (r.start(i) <= t0 + 0.01 && r.end(i) >= t0 - 0.01) return true;
        }
      }
    } catch (e) {}
    return false;
  }
  function playAuto(p, fromStart){
    if (isVidRow(p, state.idx)) { videoSlide(p, state.idx); setButtons(p); return; }
    state.want = true;
    pauseEl($(p, "audio.ew-audio-clip"));
    var track = cueTrack(p);
    if (!track) return;
    var t0 = startOf(p, state.idx);
    function seekAndPlay(){
      if (!state.want) return;
      if (fromStart && t0 > 0.2 && !trackCanSeekTo(track, t0)) {
        playManual(p);
        return;
      }
      try {
        if (fromStart || track.currentTime < t0 - 0.15 || track.currentTime >= endOf(p, state.idx) - 0.05) {
          track.currentTime = t0;
        }
      } catch (e) {}
      state.playing = true;
      setButtons(p);
      tryPlay(track, p);
      if (fromStart && t0 > 0.2) {
        setTimeout(function(){
          if (!state.want || state.mode !== "auto") return;
          var t = track.currentTime || 0;
          if (t < t0 - 0.75) playManual(p);
        }, 80);
      }
    }
    if (track.readyState >= 1) seekAndPlay();
    else {
      track.addEventListener("loadedmetadata", function once(){
        track.removeEventListener("loadedmetadata", once);
        seekAndPlay();
      });
      tryPlay(track, p);
    }
  }

  function play(p){
    if (hold.on) { releaseHold(p, true); return; }
    if (state.mode === "auto") playAuto(p, false);
    else playManual(p);
  }

  function pause(p){
    state.modeBtn630 = null; // Job 630: a pause returns the mode button to its own label
    state.want = false;
    state.playing = false;
    pauseEl($(p, "audio.ew-audio-clip"));
    pauseEl($(p, "audio.ew-audio-track"));
    setButtons(p);
  }

  function goTo(p, i, keepPlaying){
    clearHold(p);
    i = showVisual(p, i);
    if (state.mode === "auto") {
      cueTrack(p);
      if (keepPlaying) playAuto(p, true);
      else {
        var track = $(p, "audio.ew-audio-track");
        pauseEl(track);
        state.playing = false;
        function seek(){
          try { track.currentTime = startOf(p, i); } catch (e) {}
        }
        if (track && track.readyState >= 1) seek();
        else if (track) track.addEventListener("loadedmetadata", function once(){
          track.removeEventListener("loadedmetadata", once);
          seek();
        });
        setButtons(p);
      }
    } else {
      pauseEl($(p, "audio.ew-audio-track"));
      cueClip(p, i);
      if (keepPlaying) playManual(p);
      else {
        pauseEl($(p, "audio.ew-audio-clip"));
        state.playing = false;
        setButtons(p);
      }
    }
  }

  function onClipEnded(p){
    if (state.mode === "auto") {
      var nxt = nextGroupIdx(p, state.idx);
      if (nxt < 0 && state.idx + 1 < slideCount(p)) nxt = state.idx + 1;
      if (nxt >= 0) {
        showVisual(p, nxt);
        playAuto(p, true);
        return;
      }
    }
    state.want = false;
    state.playing = false;
    setButtons(p);
  }

  function onTrackTime(p){
    if (state.mode !== "auto" || !state.playing) return;
    var track = $(p, "audio.ew-audio-track");
    if (!track) return;
    var t = track.currentTime || 0;
    var n = slideCount(p);
    var end = endOf(p, state.idx);
    if (state.idx < n - 1) {
      var nextAt = startOf(p, state.idx + 1);
      if (t >= nextAt - 0.05) {
        if (popOpen()) { startHold(p, state.idx + 1); return; }
        showVisual(p, state.idx + 1);
        return;
      }
    }
    if (t >= end - 0.05) {
      state.ignorePause = true;
      pauseEl(track);
      try { track.currentTime = end; } catch (e) {}
      state.want = false;
      state.playing = false;
      state.ignorePause = false;
      setButtons(p);
    }
  }

  function onTrackEnded(p){
    if (state.mode !== "auto") return;
    state.want = false;
    state.playing = false;
    setButtons(p);
  }

  function setMode(p, mode){
    if (mode !== "auto") mode = "manual";
    if (state.mode === mode) { setButtons(p); return; }
    clearHold(p);
    var was = state.playing;
    pause(p);
    state.mode = mode;
    if (mode === "auto") {
      cueTrack(p);
      goTo(p, state.idx, false);
    } else {
      pauseEl($(p, "audio.ew-audio-track"));
      cueClip(p, state.idx);
      setButtons(p);
    }
  }

  // Scripture reference pop-up (#ew-verse or #ew-chapter). Audio keeps playing while it is open. If it is still open when a slide's
  // change time arrives in Automatic mode, the audio pauses at that time and "Press to continue" waits for a click.
  function popOpen(){
    var ids = ["ew-verse", "ew-chapter"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.hidden && getComputedStyle(el).display !== "none") return true;
    }
    return false;
  }
  var hold = { on: false, target: -1 };
  function holdBtn(p){
    var b = $(p, ".ew-audio-continue");
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "ew-audio-continue";
      b.textContent = "Press to continue";
      b.hidden = true;
      b.addEventListener("click", function(){ releaseHold(p, true); });
      p.appendChild(b);
    }
    return b;
  }
  function startHold(p, target){
    hold.on = true;
    hold.target = target;
    state.want = false;
    state.playing = false;
    var track = $(p, "audio.ew-audio-track");
    pauseEl(track);
    try { track.currentTime = startOf(p, target); } catch (e) {}
    setButtons(p);
    var b = holdBtn(p);
    b.hidden = false;
    try { b.focus(); } catch (e) {}
  }
  function clearHold(p){
    hold.on = false;
    hold.target = -1;
    var b = $(p, ".ew-audio-continue");
    if (b) b.hidden = true;
  }
  function releaseHold(p, go){
    if (!hold.on) return;
    var target = hold.target;
    clearHold(p);
    if (go) {
      showVisual(p, target);
      playAuto(p, true);
    }
  }
  // Fit: the slide row is made as wide as the window allows, but never wider than twice the height left for the picture,
  // so the picture (50% of the row, square) and everything else is visible without scrolling. Text is scaled with the row.
  var FIT = { busy: false };
  function fitSlide(p){
    if (FIT.busy || !activePanel() || activePanel() !== p) return;
    FIT.busy = true;
    try {
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      var inFs = fsEl === p;
      p.classList.toggle("ew-audio-fs", inFs);
      var para = p.querySelector(".row-block:not([hidden]):not(.ew-row-two) .para");
      var sub = p.querySelector(".subsec");
      if (!para || !sub) return;
      var cs = getComputedStyle(p);
      var inner = p.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      var bar = $(p, ".ew-audio-bar");
      var barH = (bar && !bar.hidden) ? bar.getBoundingClientRect().height : 0;
      var launchBox = $(p, ".ew-audio-launch-wrap") || $(p, ".ew-audio-launch");
      var launchH = 0;
      if (launchBox && !launchBox.hidden) {
        var lr = launchBox.getBoundingClientRect();
        var lcs = getComputedStyle(launchBox);
        launchH = lr.height + (parseFloat(lcs.marginTop) || 0) + (parseFloat(lcs.marginBottom) || 0);
      }
      var vh = window.innerHeight;
      var below = barH + launchH + (inFs ? 14 : 30);
      var W = inner;
      if (state.textMode === "beside" || state.textMode === "side") { state.textMode = "under"; state.text = true; }
      var textOn = !!state.text;
      var portrait = (window.innerWidth <= 760) || (window.innerHeight > window.innerWidth);
      var beside = false;
      // Job 678 (Sir, 14 Dec 2026 16:56: slides never change size): the slide keeps its size while the transcription shows below it.
      var under = false;
      p.classList.toggle("ew-audio-text-on", textOn);
      p.classList.toggle("ew-audio-text-below", under);
      p.classList.toggle("ew-audio-text-beside", false);
      p.classList.toggle("ew-audio-text-under", under);
      p.style.removeProperty("--as-ph");
      // Job 24/25/28/329: GR1 picture in every state. Underneath caps the slide at 1000px. At the side is no longer a placement.
      for (var k = 0; k < 6; k++) {
        p.style.setProperty("--as-w", Math.floor(W) + "px");
        p.style.setProperty("--as-f", String(Math.max(0.5, Math.min(2.2, W / 1000))));
        var top = para.getBoundingClientRect().top + (inFs ? p.scrollTop : (window.pageYOffset || 0));
        var avail = vh - top - below;
        // GR1: the picture is its format's share of the slide width (data-photo-pct, 31.8 for GR1), fitted to the visible height.
        var gr1Pct = 50;
        try { var gcfg = JSON.parse(p.getAttribute("data-audio-show") || "{}"); if (gcfg.photoPct > 0) gr1Pct = parseFloat(gcfg.photoPct); } catch (e) {}
        var gr1Col = para.querySelector(".col-photo");
        var gr1Own = gr1Col ? parseFloat(gr1Col.getAttribute("data-photo-pct") || "0") : 0;
        if (gr1Own > 0) gr1Pct = gr1Own;
        var gr1Frac = Math.max(0.1, Math.min(1, gr1Pct / 100));
        p.style.setProperty("--as-gr1", gr1Pct + "%");
        var cap = inner;
        if (beside) cap = Math.max(240, inner - Math.max(320, Math.floor(inner * 0.34)) - 24);
        if (under) cap = Math.min(cap, 1000);
        var fitAvail = avail;
        if (under) fitAvail = Math.max(80, avail - 120 - 16);
        var Wn = Math.max(240, Math.min(cap, Math.floor(fitAvail / gr1Frac)));
        if (Math.abs(Wn - W) < 2) { W = Wn; break; }
        W = Wn;
      }
      p.style.setProperty("--as-w", Math.floor(W) + "px");
      p.style.setProperty("--as-f", String(Math.max(0.5, Math.min(2.2, W / 1000))));
      var tcellA = $(p, ".ew-audio-tcell");
      if (tcellA) {
        if (beside) {
          var picA = para.querySelector("img.col-pic") || para.querySelector("video") || para.querySelector(".col-photo");
          if (picA && !tcellA.hidden) {
            tcellA.style.marginTop = "0px";
            tcellA.style.marginTop = Math.round(picA.getBoundingClientRect().top - tcellA.getBoundingClientRect().top) + "px";
          }
          p.style.removeProperty("--as-ph");
          document.documentElement.classList.remove("ew-audio-under-lock");
        } else if (under && !tcellA.hidden) {
          tcellA.style.marginTop = "";
          var tTopA = tcellA.getBoundingClientRect().top + (inFs ? p.scrollTop : 0);
          p.style.setProperty("--as-ph", Math.max(120, Math.floor(vh - below - tTopA)) + "px");
          document.documentElement.classList.add("ew-audio-under-lock");
        } else {
          tcellA.style.marginTop = "";
          p.style.removeProperty("--as-ph");
          document.documentElement.classList.remove("ew-audio-under-lock");
        }
      } else {
        document.documentElement.classList.remove("ew-audio-under-lock");
      }
    var launchWrap = $(p, ".ew-audio-launch-wrap");
    if (launchWrap && !launchWrap.hidden) {
      var visRow = p.querySelector(".row-block:not([hidden]):not(.ew-row-two)") || p.querySelector(".row-block:not(.ew-row-two)");
      var picCol = visRow && visRow.querySelector(".col-photo");
      if (picCol) {
        var wr = launchWrap.getBoundingClientRect();
        var pr = picCol.getBoundingClientRect();
        if (wr.width > 0) {
          launchWrap.style.setProperty("--as-pic-left", Math.max(0, Math.round(pr.left - wr.left)) + "px");
          launchWrap.style.setProperty("--as-pic", Math.max(0, Math.round(pr.width)) + "px");
        }
      }
    }
    } finally { FIT.busy = false; }
  }
  function refit(p){
    fitSlide(p);
    requestAnimationFrame(function(){ fitSlide(p); setTimeout(function(){ fitSlide(p); }, 120); });
  }
  function enterFull(p){
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    try {
      var pr = p.requestFullscreen ? p.requestFullscreen({ navigationUI: "hide" }) : (p.webkitRequestFullscreen ? p.webkitRequestFullscreen() : null);
      if (pr && pr.catch) pr.catch(function(){});
    } catch (e) {}
  }
  function toggleFull(p){
    var cur = document.fullscreenElement || document.webkitFullscreenElement;
    if (cur) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    if (p.requestFullscreen) p.requestFullscreen();
    else if (p.webkitRequestFullscreen) p.webkitRequestFullscreen();
  }

  function bind(p){
    if (p.getAttribute("data-ew-audio-bound")) return;
    p.setAttribute("data-ew-audio-bound", "1");
    ensureBar(p);
    ensureActions(p);
    var clip = $(p, "audio.ew-audio-clip");
    var track = $(p, "audio.ew-audio-track");
    [clip, track].forEach(function(a){
      if (!a) return;
      a.autoplay = false;
      a.removeAttribute("autoplay");
      a.addEventListener("play", function(){
        if (!state.want) { state.ignorePause = true; try { a.pause(); } catch (e) {} state.ignorePause = false; state.playing = false; setButtons(p); }
      });
    });
    window.addEventListener("pageshow", function(ev){ if (ev.persisted && !state.want) pause(p); });
    if (clip) {
      clip.addEventListener("ended", function(){ onClipEnded(p); });
      clip.addEventListener("play", function(){
        if (state.mode === "manual" && state.want) { state.playing = true; setButtons(p); }
      });
      clip.addEventListener("pause", function(){
        if (state.mode !== "manual" || clip.ended || state.ignorePause) return;
        state.want = false;
        state.playing = false;
        setButtons(p);
      });
    }
    if (track) {
      track.addEventListener("timeupdate", function(){ onTrackTime(p); });
      track.addEventListener("ended", function(){ onTrackEnded(p); });
      track.addEventListener("play", function(){
        if (state.mode === "auto" && state.want) { state.playing = true; setButtons(p); }
      });
      track.addEventListener("pause", function(){
        if (state.mode !== "auto" || track.ended || state.ignorePause) return;
        state.want = false;
        state.playing = false;
        setButtons(p);
      });
    }
    [clip, track].forEach(function(a){
      if (!a) return;
      ["timeupdate", "loadedmetadata", "durationchange", "seeked", "emptied"].forEach(function(n){
        a.addEventListener(n, function(){ updateProg(p); });
      });
    });
    var launchBtn = $(p, ".ew-audio-launch");
    if (launchBtn) launchBtn.addEventListener("click", function(){ enterFull(p); openBar(p); });
    var progIn = $(p, ".ew-audio-prog");
    if (progIn) {
      progIn.addEventListener("input", function(){
        prog.drag = true;
        seekProg(p, parseFloat(progIn.value) || 0);
      });
      progIn.addEventListener("change", function(){ prog.drag = false; updateProg(p); });
      progIn.addEventListener("pointerup", function(){ prog.drag = false; updateProg(p); });
      progIn.addEventListener("blur", function(){ prog.drag = false; });
    }
    p.addEventListener("click", function(ev){
      var modeBtn = ev.target.closest(".ew-audio-mode");
      if (modeBtn) {
        // Job 630 (Sir, 14 Dec 2026 16:45): pressing Play all or Play this slide's audio starts playing in that mode; while it reads Pause, pressing it pauses.
        var m630 = modeBtn.getAttribute("data-mode") === "auto" ? "auto" : "manual";
        if (state.playing && state.modeBtn630 === m630) { pause(p); return; }
        if (state.playing && state.mode === m630) { state.modeBtn630 = m630; setButtons(p); return; } // already playing in this mode (started by the Play button): it now reads Pause
        setMode(p, m630);
        state.modeBtn630 = m630;
        play(p);
        setButtons(p);
        return;
      }
      var buildBtn = ev.target.closest(".ew-audio-buildbtn");
      if (buildBtn) { toggleBuilds(p); return; }
      var transBtn678 = ev.target.closest(".ew-audio-trans-btn");
      if (transBtn678) {
        var p678 = transBtn678.closest(".tab-panel.ew-audio-show");
        if (p678 === p) toggleText(p);
        return;
      }
      var textBtn = ev.target.closest(".ew-audio-textbtn");
      if (textBtn) {
        if (textBtn.disabled) return;
        toggleText(p);
        return;
      }
      var btn = ev.target.closest(".ew-audio-btn");
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      if (act === "prev" || act === "next") {
        var tgt = stepTarget(p, act === "prev" ? -1 : 1);
        if (tgt >= 0) goTo(p, tgt, state.playing);
      }
      else if (act === "play") { if (state.playing) pause(p); else { state.modeBtn630 = null; play(p); } }
      else if (act === "sound") {
        state.audioOn = !state.audioOn;
        applySound(p);
        setButtons(p);
      } else if (act === "full") toggleFull(p);
    });
    var vol = $(p, ".ew-audio-vol input");
    if (vol) {
      vol.addEventListener("input", function(){
        state.volume = parseFloat(vol.value);
        if (!(state.volume >= 0)) state.volume = 1;
        applySound(p);
      });
    }
    // Escape (or any other way of leaving full screen) leaves Play: the bottom row of buttons is hidden and the Play button comes back.
    // Job 454 (Sir 6 Dec 2026, reverses the keep-playing part of job 452): leaving the browser tab (or the page) stops the talk.
    var wasFs = false;
    function fsChanged(){
      var fe = document.fullscreenElement || document.webkitFullscreenElement;
      if (fe === p) wasFs = true;
      else if (wasFs && !fe) { wasFs = false; closeBar(p); setButtons(p); return; } // Job 628: refresh the red Play button label after leaving full screen
      setButtons(p); refit(p);
    }
    function stopOnLeave(){ if (document.hidden && (state.playing || state.want)) pause(p); }
    document.addEventListener("visibilitychange", stopOnLeave);
    window.addEventListener("pagehide", function(){ if (state.playing || state.want) pause(p); });
    document.addEventListener("fullscreenchange", fsChanged);
    document.addEventListener("webkitfullscreenchange", fsChanged);
    document.addEventListener("keydown", function(ev){
      if (ev.key !== "Escape" || !activePanel() || activePanel() !== p) return;
      var bar = $(p, ".ew-audio-bar");
      if (!bar || bar.hidden || popOpen()) return;
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      closeBar(p);
    });
    window.addEventListener("resize", function(){ refit(p); });
    window.addEventListener("load", function(){ refit(p); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ refit(p); });
    p.querySelectorAll("img").forEach(function(im){ if (!im.complete) im.addEventListener("load", function(){ refit(p); }); });
    showVisual(p, 0);
    cueClip(p, 0);
    cueTrack(p);
    // Default mode is Automatic (slides advance with the audio) whenever the slideshow has its talk recording; Manual only if it has none.
    if (cfg(p).track) setMode(p, "auto");
  }

  function bindAll(){
    var all = document.querySelectorAll(".tab-panel.ew-audio-show");
    if (all.length < 2) { if (all[0]) { useState(all[0]); bind(all[0]); } return; }
    var ET = window.EventTarget && EventTarget.prototype, orig = ET && ET.addEventListener;
    all.forEach(function(q){
      useState(q);
      // Listeners added while this panel is bound run with this panel's state, then hand back to the active panel.
      if (orig) ET.addEventListener = function(type, fn, opt){
        var f = (typeof fn === "function") ? function(){ var was = state; useState(q); try { return fn.apply(this, arguments); } finally { useState(panelOf()); } } : fn;
        return orig.call(this, type, f, opt);
      };
      try { bind(q); } finally { if (orig) ET.addEventListener = orig; }
    });
    useState(panelOf());
  }
  function boot(){
    syncHtml();
    var p = panelOf();
    if (p) bindAll();
    if (activePanel() && window.ewFitHead) requestAnimationFrame(function(){ window.ewFitHead(); });
    if (p && activePanel()) refit(p);
  }

  window.ewAudioShow = { onTab: function(){
    syncHtml();
    var p = panelOf();
    if (!p) return;
    document.querySelectorAll(".tab-panel.ew-audio-show").forEach(function(q){
      if (q === activePanel() || !q.__ewState || q.__ewState === state) return;
      var keep = state; useState(q);
      if (state.playing) pause(q);
      if ((document.fullscreenElement || document.webkitFullscreenElement) === q) {
        if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
      state = keep;
    });
    useState(p);
    if (!activePanel()) {
      if (state.playing) pause(p);
      if ((document.fullscreenElement || document.webkitFullscreenElement) === p) {
        if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
      return;
    }
    refit(p);
  } };
  // 3 Dec 2026 (Sir, job 326): so the Builder can put the slideshow back on the same slide after a preview refresh.
  window.ewAudioShow.index = function(q){ return ((q && q.__ewState) ? q.__ewState.idx : state.idx) || 0; };
  window.ewAudioShow.goTo = function(i, keepPlaying){
    var p = panelOf();
    if (p) goTo(p, i, keepPlaying);
  };
  window.ewAudioShow.print = function(btn){ showExportChoice("print", function(opts){ printShow(panelOf(), btn, opts); }); };
  window.ewAudioShow.download = function(btn){ showExportChoice("download", function(opts){ downloadShow(panelOf(), btn, opts); }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
