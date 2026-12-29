// Stacked pop-ups that show a website page (EW-001, BIL-081, Sir 29 Dec 2026). Any page can use them.
// An element with data-ew-popup="Site/page.html" (a path from the folder holding every website) opens that page in a pop-up above whatever is already open.
// Inside the pop-up only the page title and text show, and a link to another page of the same website
// opens that page in a further pop-up.
// The close button, Escape and a click outside close only the top pop-up.
// With data-ew-swirl on the opener, the pop-up shrinks and swirls back into the element that opened it.
// BIL-083: the Builder editor loads this file too. There the homepage sits behind the editor's own page frame,
// which becomes the pop-up, so the text is edited in place. See ewPopupsInEditor below.
(function () {
  var open = [];          // open pop-ups, top one last
  var sheet = document.querySelector('link[href*="page-popups.css"]');
  var css = sheet ? sheet.href : "";
  var editor = null;      // set by ewPopupsInEditor

  function verseOpen(doc) {
    var v = doc.getElementById("ew-br-pop");
    return !!v && !v.hidden;
  }

  function pageUrl(opener) {
    // Resolved from this code's own folder, so it is right wherever the homepage is served.
    return new URL(opener.getAttribute("data-ew-popup"), new URL("../", css)).href;
  }

  function show(url, opener, swirlOnClose) {
    var pop = document.createElement("div");
    pop.className = "ew-popup";
    pop.style.zIndex = 1000 + open.length;
    pop.innerHTML = '<div class="ew-popup-card" role="dialog" aria-modal="true" tabindex="-1">' +
      '<button type="button" class="ew-popup-x" aria-label="Close">\u00d7</button><iframe class="ew-popup-page"></iframe></div>';
    pop._opener = opener;
    pop._swirl = swirlOnClose;
    var card = pop.firstChild, frame = card.lastChild;
    // Bound on the pop-up itself so that iPhones and iPads report taps on the background.
    pop.addEventListener("click", function (ev) {
      if (ev.target !== card && pop === open[open.length - 1]) closeTop();
    });
    frame.addEventListener("load", function () { prepare(pop, frame); });
    frame.src = url;
    open.push(pop);
    document.body.appendChild(pop);
    card.focus({ preventScroll: true });
  }

  // Strips a loaded page down to its title and text and keeps the frame as tall as that content.
  function dress(frame, ready) {
    var win = frame.contentWindow, doc = win.document, root = doc.documentElement;
    var title = doc.getElementById("page-title"), page = doc.querySelector(".page-frame");
    if (!page) { ready(); return null; }
    root.classList.add("ew-in-popup", editor ? "ew-popup-editing" : "ew-view-only");
    frame.title = title ? title.textContent.trim() : doc.title;
    // A page with a single section needs only its page title.
    if (doc.querySelectorAll(".ew-sec-heading").length === 1) root.classList.add("ew-popup-one");
    var link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = css;
    link.onload = function () {
      var fit = function () { frame.style.setProperty("height", page.offsetHeight + (editor ? 4 : 0) + "px", "important"); };
      new win.ResizeObserver(fit).observe(page);
      fit();
      ready();
    };
    doc.head.appendChild(link);
    return win;
  }

  function textLink(ev) {
    var a = ev.target.closest && ev.target.closest("main .col-text a[href]:not(.ref)");
    return a && a.getAttribute("href").charAt(0) !== "#" ? a : null;
  }

  function prepare(pop, frame) {
    var win = dress(frame, function () { pop.classList.add("ew-popup-ready"); });
    if (!win) return;
    var doc = win.document;
    win.addEventListener("click", function (ev) {
      var a = textLink(ev);
      if (!a) return;
      var to = new URL(a.href), here = new URL(".", win.location.href);
      ev.preventDefault();
      ev.stopPropagation();
      if (to.origin === here.origin && new URL(".", to).href === here.href) show(to.href, a, false);
      else window.open(to.href, "_blank", "noopener");
    }, true);
    // bible.js handles Escape first when its verse pop-up is open.
    var verseWasOpen = false;
    win.addEventListener("keydown", function () { verseWasOpen = verseOpen(doc); }, true);
    win.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !verseWasOpen) closeTop();
    });
  }

  function swirl(pop, done) {
    var card = pop.querySelector(".ew-popup-card");
    var from = card.getBoundingClientRect(), to = pop._opener.getBoundingClientRect();
    var dx = to.left + to.width / 2 - (from.left + from.width / 2);
    var dy = to.top + to.height / 2 - (from.top + from.height / 2);
    var timing = { duration: 800, easing: "ease-in", fill: "forwards" };
    var moves = [
      card.animate([
        { transform: "none", opacity: 1 },
        { transform: "translate(" + dx + "px," + dy + "px) rotate(720deg) scale(0.02)", opacity: 0.2 }
      ], timing),
      pop.animate([{ backgroundColor: getComputedStyle(pop).backgroundColor }, { backgroundColor: "transparent" }], timing)
    ];
    moves[0].onfinish = done;
  }

  function closeTop() {
    if (editor) return editorBack();
    var pop = open[open.length - 1];
    if (!pop || pop._closing) return;
    pop._closing = true;
    function done() {
      pop.remove();
      open.pop();
      pop._opener.focus({ preventScroll: true });
    }
    if (pop._swirl) swirl(pop, done); else done();
  }

  // ---- In the Builder editor ----
  // opts: frame (the editor's page frame), home (homepage address), go(file) shows a page in that frame,
  // keep() collects unsaved typing before the frame changes page.
  function fileOf(url) { return new URL(url, location.href).pathname.split("/").pop(); }

  function editorGo(file, fresh) {
    editor.keep().then(function () {
      if (fresh) editor.trail = [];
      if (editor.trail[editor.trail.length - 1] !== file) editor.trail.push(file);
      editorShow(file);
    });
  }

  function editorShow(file) {
    if (editor.file !== file) editor.box.classList.remove("ew-editor-ready");
    editor.box.classList.add("ew-editor-open");
    editor.go(file);
  }

  function editorBack() {
    if (!editor.trail.length) return;
    editor.keep().then(function () {
      editor.trail.pop();
      if (editor.trail.length) editorShow(editor.trail[editor.trail.length - 1]);
      else editor.box.classList.remove("ew-editor-open");
    });
  }

  function editorLoaded() {
    var frame = editor.frame, before = editor.file;
    editor.file = fileOf(frame.contentWindow.location.href);
    // The editor's own Go to list may have chosen another page.
    if (editor.trail.length ? editor.trail[editor.trail.length - 1] !== editor.file : before && before !== editor.file) {
      editor.trail = [editor.file];
      editor.box.classList.add("ew-editor-open");
    }
    editor.box.classList.remove("ew-editor-ready");
    var win = dress(frame, function () { editor.box.classList.add("ew-editor-ready"); });
    if (!win) return;
    // A click in the words edits them; the arrow drawn after a link follows it.
    win.addEventListener("click", function (ev) {
      var a = textLink(ev);
      if (!a) return;
      var rects = a.getClientRects(), last = rects[rects.length - 1];
      var arrow = parseFloat(win.getComputedStyle(a, "::after").width) || 0;
      if (!last || ev.clientY < last.top || ev.clientX < last.right - arrow) return;
      ev.preventDefault();
      ev.stopPropagation();
      var to = new URL(a.href), here = new URL(".", win.location.href);
      if (new URL(".", to).href === here.href) editorGo(fileOf(to.href), false);
      else window.open(to.href, "_blank", "noopener");
    }, true);
  }

  window.ewPopupsInEditor = function (opts) {
    var box = opts.frame.parentNode;
    editor = { frame: opts.frame, go: opts.go, keep: opts.keep, box: box, trail: [], file: "" };
    box.classList.add("ew-editor-home");
    var home = document.createElement("iframe");
    home.className = "ew-editor-back";
    home.title = "Homepage";
    var dim = document.createElement("div");
    dim.className = "ew-popup ew-editor-dim";
    dim.addEventListener("click", editorBack);
    var x = document.createElement("button");
    x.type = "button";
    x.className = "ew-popup-x ew-editor-x";
    x.setAttribute("aria-label", "Close");
    x.textContent = "\u00d7";
    x.addEventListener("click", editorBack);
    box.prepend(home, dim);
    box.appendChild(x);
    var place = function () {
      x.style.top = opts.frame.offsetTop + 8 + "px";
      x.style.left = opts.frame.offsetLeft + opts.frame.offsetWidth - x.offsetWidth - 12 + "px";
    };
    new ResizeObserver(place).observe(opts.frame);
    new ResizeObserver(place).observe(box);
    home.addEventListener("load", function () {
      var win = home.contentWindow;
      win.addEventListener("click", function (ev) {
        var opener = ev.target.closest && ev.target.closest("[data-ew-popup]");
        var a = ev.target.closest && ev.target.closest("a[href]");
        if (!opener && !a) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (opener) editorGo(fileOf(pageUrl(opener)), true);
        else if (a.classList.contains("ew-mark")) location.href = a.href;
        else window.open(a.href, "_blank");
      }, true);
    });
    home.src = opts.home;
    opts.frame.addEventListener("load", editorLoaded);
    try { if (opts.frame.contentDocument && opts.frame.contentDocument.querySelector(".page-frame")) editorLoaded(); } catch (e) {}
    // Called when the editor itself is asked to show a page (Go to, Format).
    return function (file) {
      if (editor.trail.length || !file) return;
      editor.trail = [file];
      box.classList.add("ew-editor-open");
    };
  };

  if (window.frameElement && window.frameElement.classList.contains("ew-editor-back")) return;

  document.addEventListener("click", function (ev) {
    var opener = ev.target.closest && ev.target.closest("[data-ew-popup]");
    if (!opener) return;
    ev.preventDefault();
    show(pageUrl(opener), opener, opener.hasAttribute("data-ew-swirl"));
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !editor) closeTop();
  });
})();
