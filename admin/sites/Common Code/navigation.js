/* ew-navigation:setup */
// Shared navigation for pages that load Common Code directly.
(function(){
  var script = document.currentScript;
  if (!script || !script.src) return;
  // The publisher already writes the complete navigation into standard pages.
  if (script.hasAttribute("data-ew-generated")) return;
  var root = new URL(".", script.src);
  var embedded = new URLSearchParams(location.search).get("embed") === "1";
  try {
    for (var w = window; w.parent !== w; ) {
      w = w.parent;
      if (w.document.querySelector('.ew-burger, script[src*="navigation.js"]')) { embedded = true; break; }
    }
  } catch (e) {}
  if (embedded) {
    document.querySelectorAll(".ew-burger").forEach(function(b){ b.hidden = true; });
    window.ewBurgerBound = true;
    window.ewContentsPopBound = true;
    return;
  }
  document.body.classList.add("ew-navigation-page");
  document.documentElement.setAttribute("data-ew-menu-label", "Contents");

  function relative(url){
    var from = location.pathname.split("/");
    from.pop();
    var to = url.pathname.split("/");
    while (from.length && to.length > 1 && from[0] === to[0]) { from.shift(); to.shift(); }
    var path = new Array(from.length).fill("../").join("") + to.join("/");
    return (path || "./") + url.search + url.hash;
  }
  function siteLink(name){ return relative(new URL(name, root)); }
  function list(items){
    var ol = document.createElement("ol");
    ol.className = "contents-list";
    items.forEach(function(item){
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = item[1]; a.textContent = item[0];
      li.appendChild(a); ol.appendChild(li);
    });
    return ol.outerHTML;
  }

  var header = document.querySelector("header.top") || document.querySelector("header");
  if (!header) {
    header = document.createElement("header");
    header.className = "ew-navigation-header";
    var home = document.createElement("a");
    home.href = siteLink("index.html");
    home.textContent = document.title.split(" — ").slice(1).join(" — ") || document.title;
    header.appendChild(home);
    document.body.insertBefore(header, document.body.firstChild);
  }
  if (!header.classList.contains("top")) {
    header.classList.add("ew-navigation-host");
    if (getComputedStyle(header).position === "static") header.style.position = "relative";
  }
  if (!header.querySelector(".ew-burger")) {
    header.insertAdjacentHTML("beforeend",
      '<div class="ew-burger">' +
      '<button type="button" class="ew-burger-btn ew-btn-menu" title="Menu" aria-label="Menu" aria-haspopup="true" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '<div class="ew-burger-menu" role="menu" hidden>' +
      '<button type="button" class="ew-burger-item ew-burger-stories ew-btn-menu" role="menuitem" data-burger-stories="1">Contents</button>' +
      '<button type="button" class="ew-burger-item" role="menuitem" data-settings-open="1">Settings</button>' +
      '</div></div>');
  }
  var menu = header.querySelector(".ew-burger-menu");
  var about = menu.querySelector("a.ew-burger-item");
  if (!about) {
    about = document.createElement("a");
    about.className = "ew-burger-item";
    about.setAttribute("role", "menuitem");
    about.href = siteLink("about.html");
    about.textContent = "About";
    menu.appendChild(about);
  }
  if (!menu.querySelector('a[href$="copyrights.html"]')) {  // GEN-044: Copyrights at the bottom, identical on every site
    var rights = document.createElement("a");
    rights.className = "ew-burger-item";
    rights.setAttribute("role", "menuitem");
    rights.href = siteLink("copyrights.html");
    rights.textContent = "Copyrights";
    menu.appendChild(rights);
  }

  var tpl = document.getElementById("ew-contents-tpl");
  if (!tpl) {
    tpl = document.createElement("nav");
    tpl.id = "ew-contents-tpl";
    tpl.hidden = true;
    tpl.setAttribute("aria-label", "Contents");
    var parts = root.pathname.split("/").filter(Boolean);
    tpl.setAttribute("data-site", decodeURIComponent(parts[parts.length - 1] || ""));
    document.body.appendChild(tpl);
  }
  tpl.setAttribute("data-root", root.pathname);

  // About and other secondary pages reuse the website's home navigation.
  if (!tpl.innerHTML.trim() && !document.querySelector("[data-ew-contents-source]")) {
    tpl.setAttribute("data-load-home", "1");
    tpl.innerHTML = list([["Home", siteLink("index.html")], ["About", siteLink("about.html")]]);
    var cacheKey = "ewNavigation|" + root.pathname;
    var cached = null;
    try { cached = sessionStorage.getItem(cacheKey); } catch (e) {}
    if (cached) tpl.innerHTML = cached;

    function loadHome(url, depth){
      if (depth > 2) return Promise.resolve(null);
      return fetch(url, {credentials:"same-origin"}).then(function(r){
        if (!r.ok) return null;
        return r.text();
      }).then(function(text){
        if (!text) return null;
        var doc = new DOMParser().parseFromString(text, "text/html");
        if (header.classList.contains("ew-navigation-header")) {
          var signOut = Array.from(doc.querySelectorAll("header a[href]")).find(function(a){
            return /^sign out$/i.test(a.textContent.trim());
          });
          if (signOut) {
            var target = new URL(signOut.getAttribute("href"), url);
            if (target.origin === location.origin) {
              var link = document.createElement("a");
              link.href = relative(target);
              link.textContent = signOut.textContent.trim();
              link.style.marginLeft = "auto";
              header.insertBefore(link, header.querySelector(".ew-burger"));
            }
          }
        }
        var found = doc.getElementById("ew-contents-tpl");
        var sources = found && found.innerHTML.trim() ? [found] : Array.from(doc.querySelectorAll("[data-ew-contents-source]"));
        // Reuse the home page's complete navigation, including its groups and labels.
        if (sources.length && sources.every(function(source){
          return source !== found && source.tagName !== "IFRAME" && source.getAttribute("data-ew-contents-source") === "";
        })) {
          var copies = sources.map(function(source){
            var content = source.tagName === "TEMPLATE" ? source.content : source;
            var copy = document.createElement("div");
            copy.hidden = true;
            copy.setAttribute("data-ew-contents-source", "");
            if (source.hasAttribute("data-ew-contents-label")) copy.setAttribute("data-ew-contents-label", source.getAttribute("data-ew-contents-label"));
            copy.innerHTML = content.innerHTML;
            copy.querySelectorAll("script,style,iframe").forEach(function(el){ el.remove(); });
            copy.querySelectorAll("[data-ew-href]:not(a[href])").forEach(function(el){
              var link = document.createElement("a");
              Array.from(el.attributes).forEach(function(attr){ link.setAttribute(attr.name, attr.value); });
              link.setAttribute("href", el.getAttribute("data-ew-href"));
              link.innerHTML = el.innerHTML;
              el.replaceWith(link);
            });
            copy.querySelectorAll("a[href]").forEach(function(el){
              var target = new URL(el.getAttribute("href"), url);
              if (target.origin !== location.origin) { el.remove(); return; }
              el.setAttribute("href", relative(target));
              el.removeAttribute("aria-current");
              el.classList.remove("here", "is-active", "active");
              var page = function(path){ return path.replace(/index\.html$/, ""); };
              if (!target.hash && page(target.pathname) === page(location.pathname) && target.search === location.search) {
                el.setAttribute("aria-current", "page");
              }
            });
            return copy;
          });
          if (copies.some(function(copy){ return copy.querySelector("a[href]"); })) {
            tpl.homeNavigation = copies;
            return copies.map(function(copy){ return copy.innerHTML; }).join("");
          }
        }
        var out = "";
        for (var i = 0; i < sources.length; i++) {
          var source = sources[i];
          if (source.tagName === "IFRAME") return loadHome(new URL(source.getAttribute("src"), url).href, depth + 1);
          var content = source.tagName === "TEMPLATE" ? source.content : source;
          var selector = source.getAttribute("data-ew-contents-source");
          var items = [];
          content.querySelectorAll(selector || "a[href]").forEach(function(el){
            var href = el.getAttribute("href") || el.getAttribute("data-ew-href");
            if (!href) return;
            var u = new URL(href, url);
            if (u.origin === location.origin) items.push([el.textContent.replace(/\s+/g, " ").trim(), relative(u)]);
          });
          if (items.length) out += list(items);
        }
        if (out) return out;
        var redirect = doc.querySelector("[data-ew-home]");
        if (redirect) return loadHome(new URL(redirect.getAttribute("data-ew-home"), url).href, depth + 1);
        var frame = doc.querySelector("body > iframe[src]");
        if (frame) return loadHome(new URL(frame.getAttribute("src"), url).href, depth + 1);
        return null;
      }).catch(function(){ return null; });
    }
    var homeUrl = new URL("index.html", root).href;
    if (location.pathname !== new URL(homeUrl).pathname) {
      loadHome(homeUrl, 0).then(function(html){
        if (html) tpl.innerHTML = html;
      });
    }
  }

  // Pages without the standard Settings pop-up use the same page and font controls.
  if (!document.getElementById("ew-settings-pop")) {
    var dialog = document.createElement("dialog");
    dialog.className = "ew-navigation-settings";
    dialog.setAttribute("aria-label", "Settings");
    dialog.innerHTML =
      '<div class="ew-navigation-settings-head"><h2>Settings</h2><button type="button" data-close-settings aria-label="Close">×</button></div>' +
      '<div class="ew-navigation-settings-row"><span>Page</span><button type="button" data-setting="page" data-step="-1" aria-label="Page narrower">−</button><button type="button" data-setting="page" data-step="1" aria-label="Page wider">+</button></div>' +
      '<div class="ew-navigation-settings-row"><span>Font</span><button type="button" data-setting="font" data-step="-1" aria-label="Font smaller">−</button><button type="button" data-setting="font" data-step="1" aria-label="Font bigger">+</button></div>';
    document.body.appendChild(dialog);
    var steps = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4];
    var settingsKey = "ew.navigationSettings|" + root.pathname;
    var settings = {page:1, font:1};
    try { Object.assign(settings, JSON.parse(localStorage.getItem(settingsKey) || "{}")); } catch (e) {}
    var fonts = new WeakMap(), widths = new WeakMap();

    function applySettings(){
      var frame = document.querySelector(".page-frame");
      var content = frame ? [frame] : Array.from(document.body.children).filter(function(el){
        return !el.matches("#ew-cp-col,#ew-cp-dim,.ew-panel-arrow,dialog,script,style,nav[hidden],[hidden]");
      });
      content.forEach(function(el){
        if (!widths.has(el)) {
          if (settings.page === 1) return;
          widths.set(el, {width:el.style.width, left:el.style.marginLeft, right:el.style.marginRight});
        }
        var old = widths.get(el);
        el.style.width = settings.page < 1 ? (settings.page * 100) + "%" : old.width;
        el.style.marginLeft = settings.page < 1 ? "auto" : old.left;
        el.style.marginRight = settings.page < 1 ? "auto" : old.right;
      });
      var docs = [document];
      for (var i = 0; i < docs.length; i++) {
        docs[i].querySelectorAll("iframe").forEach(function(f){
          try { if (f.contentDocument && f.contentDocument.body) docs.push(f.contentDocument); } catch (e) {}
        });
      }
      docs.forEach(function(doc){
        var changes = [];
        doc.body.querySelectorAll("*").forEach(function(el){
          if (el.closest("#ew-cp-col,#ew-cp-dim,.ew-burger,.ew-navigation-settings,script,style")) return;
          var hasText = Array.from(el.childNodes).some(function(n){ return n.nodeType === 3 && n.textContent.trim(); });
          if (!hasText && !fonts.has(el)) return;
          if (!fonts.has(el)) {
            if (settings.font === 1) return;
            fonts.set(el, {base:parseFloat(doc.defaultView.getComputedStyle(el).fontSize), value:el.style.getPropertyValue("font-size"), priority:el.style.getPropertyPriority("font-size")});
          }
          changes.push(el);
        });
        changes.forEach(function(el){
          var old = fonts.get(el);
          if (settings.font === 1) {
            if (old.value) el.style.setProperty("font-size", old.value, old.priority);
            else el.style.removeProperty("font-size");
            fonts.delete(el);
          } else el.style.setProperty("font-size", (old.base * settings.font) + "px", "important");
        });
      });
      dialog.querySelectorAll("[data-setting]").forEach(function(b){
        var key = b.getAttribute("data-setting");
        var index = steps.indexOf(settings[key]) + Number(b.getAttribute("data-step"));
        b.disabled = index < 0 || index >= steps.length || (key === "page" && steps[index] > 1);
      });
    }
    document.addEventListener("click", function(ev){
      if (ev.target.closest && ev.target.closest("[data-settings-open]")) {
        ev.preventDefault();
        if (!dialog.open) dialog.showModal();
      }
    });
    dialog.addEventListener("click", function(ev){
      if (ev.target === dialog || ev.target.closest("[data-close-settings]")) { dialog.close(); return; }
      var b = ev.target.closest("[data-setting]");
      if (!b) return;
      var key = b.getAttribute("data-setting");
      var index = steps.indexOf(settings[key]) + Number(b.getAttribute("data-step"));
      if (index >= 0 && index < steps.length) settings[key] = steps[index];
      try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch (e) {}
      applySettings();
      window.dispatchEvent(new Event("resize"));
    });
    function restoreSettings(){
      if (settings.page !== 1 || settings.font !== 1) applySettings();
    }
    window.addEventListener("load", restoreSettings);
    document.querySelectorAll("iframe").forEach(function(f){ f.addEventListener("load", restoreSettings); });
    restoreSettings();
  }
})();

/* ew-navigation:burger */
(function(){
  if (window.ewBurgerBound) return;
  window.ewBurgerBound = true;
  function menu(){ return document.querySelector(".ew-burger-menu"); }
  function btn(){ return document.querySelector(".ew-burger-btn"); }
  var savedMenuStyle = null;
  function setOpen(on){
    var m = menu(), b = btn();
    if (!m || !b) return;
    if (m.hasAttribute("popover")) {
      if (m.matches(":popover-open")) m.hidePopover();
      m.removeAttribute("popover");
      if (savedMenuStyle === null) m.removeAttribute("style");
      else m.setAttribute("style", savedMenuStyle);
    }
    m.hidden = !on;
    b.setAttribute("aria-expanded", on ? "true" : "false");
    if (on && typeof m.showPopover === "function") {
      var r = m.getBoundingClientRect();
      savedMenuStyle = m.getAttribute("style");
      m.setAttribute("popover", "manual");
      Object.assign(m.style, {position:"fixed", inset:"auto", margin:"0", top:r.top+"px", left:r.left+"px", width:r.width+"px", height:"auto"});
      m.showPopover();
    }
  }
  document.addEventListener("click", function(ev){
    var m = menu();
    if (!m) return;
    if (ev.target.closest(".ew-burger-btn")) { setOpen(m.hidden); return; }
    if (!m.hidden) setOpen(false);
  });
  // 12 Dec 2026 (Sir, BIL-287): the open burger menu closes on any click or tap outside it, on desktop too (this replaces the job2040 desktop exception),
  // and also when the clicked control stops its click (page button, under-header Menu button, side buttons). Capture phase on pointerdown, so it always sees the press.
  document.addEventListener("pointerdown", function(ev){
    var m = menu();
    if (!m || m.hidden) return;
    var t = ev.target;
    if (t && t.id === "ew-cp-dim") t = document.elementsFromPoint(ev.clientX, ev.clientY).find(function(e){ return e.id !== "ew-cp-dim"; });
    if (t && t.closest && (t.closest(".ew-burger-btn") || t.closest(".ew-burger-menu"))) return;
    setOpen(false);
  }, true);
  document.addEventListener("keydown", function(ev){
    if (ev.key === "Escape" && menu() && !menu().hidden) { setOpen(false); if (btn()) btn().focus(); }
  });
  // 12 Dec 2026 (Sir, Pop-up Menu & Button Spec, job 577): the burger's "Menu" entry always reads Menu and always opens the Website Menu
  // (never the Contents pop-up), on every page that has the Website Menu.
  function syncStories(){
    var it = document.querySelector(".ew-burger-stories");
    if (it) { it.hidden = !document.getElementById("ew-contents-tpl"); var ml = String(document.documentElement.getAttribute("data-ew-menu-label") || "").replace(/\s+/g, " ").trim() || "Contents"; if (it.textContent !== ml) it.textContent = ml; } // 12 Dec 2026 (Sir, BIL-287): the burger entry reads the one shared label (website.json menuButtonLabel), like the page buttons and replicas
  }
  document.addEventListener("click", function(ev){
    var it = ev.target.closest && ev.target.closest(".ew-burger-stories");
    if (!it) return;
    ev.preventDefault();
    setOpen(false);
    if (typeof window.ewOpenWebsiteMenu === "function") window.ewOpenWebsiteMenu();
  });
  // 11 Dec 2026 (Sir 18:46, BIL-275): the Menu button under the header opens/closes the Website Stories pop-up through the same handler as its (hidden) side arrow.
  document.addEventListener("click", function(ev){
    var mb = ev.target.closest && ev.target.closest("[data-ew-menu-open]");
    if (!mb) return;
    ev.preventDefault();
    if (typeof window.ewOpenWebsiteMenu === "function") window.ewOpenWebsiteMenu();
  });
  syncStories();
  document.addEventListener("DOMContentLoaded", syncStories);
  window.addEventListener("load", syncStories);
})();

/* ew-navigation:contents */
(function(){
  // 9 Dec 2026 (Sir via Bill; Jobs 7, 9 and 10, bot 25). Left pop-ups in ONE column, Website Stories on top, Story Contents below.
  // DESKTOP (mouse or trackpad: hover + fine pointer + min-width 800, not an iPad posing as a Mac): both pop-ups pin on the left, keep their
  // open/slid state in sessionStorage per site folder (own key each), stay open across internal pages until Close or leaving the site,
  // and push the page aside when at least MIN_PAGE px of page remain, else overlap (same rule for both; one shared column width).
  // NON-DESKTOP (phones, tablets, touch): Website Stories and Story Contents both open as a brief OVERLAY (no push, no sessionStorage; Stage 1,
  // Job 11, Sir 17:53) that closes on a link tap or on Hide (no idle timer, Sir 18:22e). The site title opens Website Stories.
  if (window.ewContentsPopBound) return;
  window.ewContentsPopBound = true;
  var tpl = document.getElementById("ew-contents-tpl");
  if (!tpl) return;
  var SITE = tpl.getAttribute("data-site") || "";
  var DIR = tpl.getAttribute("data-root") || location.pathname.replace(/[^\/]*$/, "");
  var MIN_PAGE = 600;   // px: narrowest the page may be squashed to before the pop-ups overlap instead (Job 844: lowered from 800px to 600px)
  var GAP = 12;         // px: small margin between the pop-up column and the page
  // Job 617 redo (Sir, 14 Dec 2026 16:01): the ceiling is the Pop-up format's maxWidth (85vw) on every screen, phones included; see maxWidth().
  var POP_MAX = tpl.getAttribute("data-max-width") || "min(85vw, 600px)"; // Common pop-up format maxWidth
  var DESKTOP = "(hover: hover) and (pointer: fine) and (min-width: 800px)";
  var col = null;
  var SINGLE = document.documentElement.getAttribute("data-ew-single-menu") === "1"; // Job 596: generic website.json "singleMenu" (one Stories menu)
  function isIpadAsMac(){ return /Mac/i.test(navigator.platform || "") && (navigator.maxTouchPoints || 0) > 1; }
  function isFineDesktop(){ return !!(window.matchMedia && window.matchMedia(DESKTOP).matches) && !isIpadAsMac(); }
  function isIpadLandscape(){ return !!(window.matchMedia && window.matchMedia("(min-width: 900px) and (orientation: landscape)").matches); } // Job 845: height check /* and (min-height: 600px) */ commented out so iPad Safari toolbars never block landscape docking
  function desktop(){ return isFineDesktop() || isIpadLandscape(); }
  function getState(k){ try { return JSON.parse(sessionStorage.getItem(k) || "null") || {}; } catch (e) { return {}; } }
  function setState(k, o){ try { sessionStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  function isSiteTab(b){
    if (!b || !b.dataset || !b.dataset.tab || b.dataset.tab === "s-fn") return false;
    // Keyed off the section type, never the visible label (labels are renamed per site).
    return b.hasAttribute("data-contents") || b.classList.contains("tab-contents-left") || b.classList.contains("tab-contents");
  }
  function isStoryTab(b){
    return !!(b && b.dataset && b.dataset.tab && b.dataset.tab !== "s-fn" && String(b.dataset.sec || "").indexOf("pc") === 0);
  }
  function scHidden(){ return document.documentElement.getAttribute("data-ew-hide-sc") === "1"; } // 11 Dec 2026 (Sir): this page's Story Contents side button is switched off
  // 11 Dec 2026 (Sir 18:53, BIL-279): a page with no Story Contents (switched off, 10MS non-story page, or an empty Story Contents panel) has nothing for the Story Contents arrow / Contents button to show, so they open Website Stories instead.
  function noSC(){
    if (scHidden()) return true;
    var p = document.querySelector('.tab-panel[data-sec^="pc"]'); // BIL-293: the Contents panel is read directly, there is no Contents tab button
    return !(p && String(p.innerHTML).replace(/\s+/g, ""));
  }
  // Existing navigation can supply the side menu, including navigation inside a same-origin frame.
  var navigationTargets = [], shownNavigation = [], navigationHtml = null;
  function navigationContents(){
    var sources = tpl.homeNavigation || document.querySelectorAll("[data-ew-contents-source]");
    if (!sources.length) return tpl.innerHTML;
    navigationTargets = [];
    var out = "";
    sources.forEach(function(source){
      var content = source;
      if (source.tagName === "IFRAME") {
        try { content = source.contentDocument && source.contentDocument.body; } catch (e) { content = null; }
      }
      if (!content) return;
      source.dispatchEvent(new Event("ew-contents-read"));
      var selector = source.getAttribute("data-ew-contents-source");
      var labelSelector = source.getAttribute("data-ew-contents-label");
      function item(el){
        var labelEl = labelSelector && el.querySelector(labelSelector);
        var labelRoot = labelEl || el;
        var walker = labelRoot.ownerDocument.createTreeWalker(labelRoot, 4);
        var words = [];
        while (walker.nextNode()) words.push(walker.currentNode.textContent);
        var label = words.join(" ").replace(/\s+/g, " ").trim();
        if (!label) return null;
        var copy;
        if (el.tagName === "A" && el.hasAttribute("href")) {
          copy = document.createElement("a");
          var url = new URL(el.getAttribute("href"), el.ownerDocument.baseURI);
          copy.href = url.origin === location.origin ? url.pathname + url.search + url.hash : url.href;
          if (el.hasAttribute("aria-current") || el.classList.contains("here")) copy.setAttribute("aria-current", "page");
          copy.setAttribute("data-ew-nav-item", String(navigationTargets.length));
          navigationTargets.push(el);
        } else {
          copy = document.createElement("button");
          copy.type = "button";
          copy.className = "ew-toc-link";
          copy.setAttribute("data-ew-nav-item", String(navigationTargets.length));
          navigationTargets.push(el);
          if (el.classList.contains("is-active") || el.classList.contains("active")) copy.setAttribute("aria-current", "page");
        }
        copy.textContent = label;
        return copy;
      }
      function excluded(el){
        for (var n = el; n && n !== content; n = n.parentElement) {
          if (n.hidden || (n.getAttribute && n.getAttribute("aria-hidden") === "true")) return true;
        }
        return !!el.disabled;
      }
      if (selector) {
        var list = document.createElement("ol");
        list.className = "contents-list";
        content.querySelectorAll(selector).forEach(function(el){
          if (excluded(el)) return;
          var copy = item(el);
          if (copy) { var li = document.createElement("li"); li.appendChild(copy); list.appendChild(li); }
        });
        out += list.outerHTML;
      } else {
        var clone = document.createElement("div");
        clone.className = "ew-navigation-list";
        clone.innerHTML = content.innerHTML;
        var originals = content.querySelectorAll("a[href],button");
        clone.querySelectorAll("a[href],button").forEach(function(el,i){
          var copy = excluded(originals[i]) ? null : item(originals[i]);
          if (copy) el.replaceWith(copy); else el.remove();
        });
        clone.querySelectorAll("script,style,iframe").forEach(function(el){ el.remove(); });
        clone.querySelectorAll("[id]").forEach(function(el){ el.removeAttribute("id"); });
        out += clone.outerHTML;
      }
    });
    navigationHtml = out;
    return out;
  }
  var WS = { id: "ew-contents-pop", key: "ewContentsPop|" + DIR + "|" + SITE, title: "Website Menu", label: "Website", isTab: isSiteTab, hl: true, // 12 Dec 2026 (job 577): fixed title
    source: function(){
      return navigationContents();
    } }; // Job 919 (Sir, 20 Dec 2026): website title and short description removed from top of Contents pop-up
  var SC = { id: "ew-storycontent-pop", key: "ewStoryContentPop|" + DIR + "|" + SITE, title: "Contents", label: "Contents", isTab: isStoryTab, hl: false,
    source: function(){
      var p = document.querySelector('.tab-panel[data-sec^="pc"]'); // BIL-293: the Contents panel is read directly, there is no Contents tab button
      var h = p ? p.innerHTML : "";
      if (scHidden()) return null;
      if (String(h).replace(/\s+/g, "") && h.indexOf("ew-story-desc") < 0) h = descHtml(document.documentElement.getAttribute("data-ew-page-desc")) + h; // addendum 6: page description on top (10MS panels already start with it)
      return String(h).replace(/\s+/g, "") ? h : '<p class="ew-cp-muted">Open a story to see its contents</p>'; // this page's own Story Contents panel; a muted line on About / home (Sir 17:59)
    } };
  var pops = [WS, SC];
  function cmOn(){ return !noSC(); } // 12 Dec 2026 (job 577): content menu on = flag on and this page has contents to show
  // 12 Dec 2026 09:31 (Sir, addendum 5, replaces the fixed-title rule): the Menu and Contents labels are Sir's to edit in Develop, on the pop-up itself
  // (the open pop-up's own replica button). Stored once per site (website.json menuButtonLabel / contentsButtonLabel); the page buttons follow.
  var ML = String(document.documentElement.getAttribute("data-ew-menu-label") || "").trim() || "Contents";
  var CL = String(document.documentElement.getAttribute("data-ew-contents-label") || "").trim() || "Contents";
  var FL = document.documentElement.hasAttribute("data-ew-fmt-labels"); // Job 610: labels come from the format file; the buttons carry data-ew-label
  document.addEventListener("ew-labels-changed", function(){ ML = String(document.documentElement.getAttribute("data-ew-menu-label") || "").trim() || "Menu"; CL = String(document.documentElement.getAttribute("data-ew-contents-label") || "").trim() || "Contents"; pageButtons(); }); // Job 610
  function labelOf(which){ return which === "contents" ? CL : ML; }
  function repLook(b){ // replica = same look as the page button on this page
    var s = document.querySelector('.tab-dock .tab[data-contents="1"]') || document.querySelector('.tab[data-contents="1"]') || document.querySelector(".ew-menu-btn");
    if (!s) return;
    var c = getComputedStyle(s);
    ["fontFamily", "fontSize", "fontWeight", "fontStyle", "paddingLeft", "paddingRight", "height", "borderRadius", "boxShadow"].forEach(function(k){ if (c[k]) b.style[k] = c[k]; });
  }
  function labelEdit(b, which){
    var old = null, cancel = false; // Job 616 (Sir, 14 Dec 2026): a single click or hover is normal; a double-click starts editing this one label (dashed outline only while editing); Enter or leaving saves, Escape cancels (the Job 610 rule)
    b.setAttribute("spellcheck", "false");
    b.addEventListener("dblclick", function(ev){
      if (b.getAttribute("contenteditable") === "true") return;
      ev.preventDefault(); ev.stopPropagation();
      old = String(b.textContent || ""); cancel = false;
      b.setAttribute("contenteditable", "true"); b.focus();
      try { var r = document.createRange(); r.selectNodeContents(b); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r); } catch (e) {}
    });
    b.addEventListener("keydown", function(ev){ ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); b.blur(); } else if (ev.key === "Escape") { ev.preventDefault(); cancel = true; b.blur(); } });
    b.addEventListener("input", function(ev){ ev.stopPropagation(); });
    b.addEventListener("blur", function(){
      if (b.getAttribute("contenteditable") !== "true") return;
      b.removeAttribute("contenteditable");
      if (cancel) { cancel = false; if (old !== null) b.textContent = old; return; }
      var def = which === "contents" ? "Contents" : "Menu";
      var text = String(b.innerText || "").replace(/\s+/g, " ").trim() || def;
      if (which === "contents") CL = text; else ML = text;
      pageButtons();
      if (window.parent && window.parent !== window) window.parent.postMessage({ type: "edit-menu-label", which: which, text: text === def ? "" : text, leave: true }, "*");
    });
  }
  function drawReps(o){
    var box = o.el && o.el.querySelector(".ew-cp-reps");
    if (!box || box.contains(document.activeElement)) return;
    if (o === WS) { // Job 1424 (Sir, 28 Dec 2026): no Expand button; the Website Menu shows a green heading with the Contents button's own label
      box.innerHTML = ""; box.style.display = "none";
      var wt = o.el.querySelector(".ew-cp-title"); wt.textContent = ML; wt.classList.remove("ew-cp-sr"); repLook(wt); // Job 1425: a green bar the same size and font as the Contents button
      return;
    }
    var order = !cmOn() ? ["menu"] : (o === SC ? ["contents", "menu"] : ["menu", "contents"]);
    var edit = document.documentElement.getAttribute("data-ew-label-edit") === "1";
    box.innerHTML = "";
    order.forEach(function(which){
      var here = (which === "contents") === (o === SC);
      var b = document.createElement(here && edit ? "span" : "button");
      if (b.tagName === "BUTTON") b.type = "button"; else b.setAttribute("role", "button");
      b.className = "ew-cp-rep " + (which === "contents" ? "ew-btn-contents" : "ew-btn-menu"); // 12 Dec 2026 (Sir, BIL-290): the two shared button classes
      b.setAttribute("data-rep", which);
      b.setAttribute("aria-current", here ? "true" : "false");
      b.textContent = labelOf(which);
      b.title = labelOf(which);
      repLook(b);
      if (here && edit) labelEdit(b, which);
      box.appendChild(b);
    });
    var t = o.el.querySelector(".ew-cp-title");
    if (t) t.textContent = labelOf(o === SC ? "contents" : "menu");
  }
  document.addEventListener("click", function(ev){ // a replica button: the open pop-up's own stays open; the other one switches to its pop-up
    var b = ev.target && ev.target.closest ? ev.target.closest(".ew-cp-rep") : null;
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (b.getAttribute("aria-current") === "true") return;
    var to = b.getAttribute("data-rep") === "contents" ? SC : WS;
    if (!desktop()) showOverlay(to); else openOnly(to);
  }, true);
  function taglineLine(text){ // Job 606: editing preview only; the editor script makes this line editable and saves it as website.json tagline
    var d = document.createElement("p"); d.className = "ew-cp-desc ew-cp-tagline"; d.setAttribute("data-ew-tagline", "1");
    d.title = "Short description (tagline): type here, it is saved when you click away"; d.textContent = String(text || "");
    return d.outerHTML;
  }
  function descHtml(text){ // addendum 6: description line at the top of a pop-up
    text = String(text || "").trim();
    if (!text) return "";
    var d = document.createElement("p"); d.className = "ew-cp-desc"; d.textContent = text;
    return d.outerHTML;
  }
  // 28 Dec 2026 (Sir, BIL-020): every Contents button opens or closes the side menus.
  function ewToggleBothContents(){
    var visible = function(el){ return !!(el && !el.hidden && !el.classList.contains("ew-cp-slid") && !el.classList.contains("ew-cp-gone")); };
    if (pops.some(function(o){ return visible(o.el); }) || visible(pcPop)) {
      pops.forEach(function(o){
        if (o.ovl) closeOverlay(o);
        else if (o.el && !o.el.hidden) closePop(o);
      });
      if (pcPop) { pcPop.hidden = true; pcPop.classList.remove("ew-cp-slid"); }
      if (col) col.classList.remove("ew-pc-open");
      pcSlid = false;
      relayout();
      syncEdgeTab();
      return;
    }
    pcClosedFile = null;
    pcSlid = false;
    if (pcPop) pcPop.classList.remove("ew-cp-slid");
    if (!desktop()) { showOverlay(WS); return; }
    openOnly(WS);
    syncPageContentPop();
    syncEdgeTab();
  }
  window.ewOpenWebsiteMenu = ewToggleBothContents;
  function fileOf(h){
    var f = String(h || "").split("#")[0].split("?")[0].split("/").pop();
    try { f = decodeURIComponent(f); } catch (e) {}
    if (!f || f === "home.html" || f === "1-home.html") f = "index.html";
    return f;
  }
  function highlight(o){
    if (!o.hl || !o.el) return;
    var cur = fileOf(location.pathname), hit = null;
    o.el.querySelectorAll(".ew-cp-body a").forEach(function(a){
      var on = fileOf(a.getAttribute("href")) === cur;
      if (tpl.hasAttribute("data-root")) {
        var targetUrl = new URL(a.href, location.href);
        var normal = function(path){ return path.replace(/index\.html$/, ""); };
        on = targetUrl.origin === location.origin && normal(targetUrl.pathname) === normal(location.pathname);
      }
      a.classList.toggle("here", on);
      if (on) { a.setAttribute("aria-current", "page"); if (!hit) hit = a; } else a.removeAttribute("aria-current");
    });
    if (hit && hit.scrollIntoView && !(SINGLE && o === WS)) { try { hit.scrollIntoView({ block: "nearest" }); } catch (e) {} } // Job 731: singleMenu WS uses smSettle centring only
  }
  function ensureCol(){
    if (col) return;
    col = document.createElement("div");
    col.id = "ew-cp-col";
    col.hidden = true;
    document.body.appendChild(col);
  }
  // Stage 1 (Sir 17:58-17:59): ONE fixed arrow per pop-up, on the left from the moment the page loads (before either pop-up is opened), on every
  // page and device. Its top and left never change (position:fixed, constant top per pop-up, left:0, constant size); only the glyph and colour show
  // the state: ‹ = open (click tucks it), › = tucked or closed (click restores or opens it). Title and aria-label are the pop-up's name in every state.
  function scTitleEdit(h){
    if (document.documentElement.getAttribute("data-ew-sc-edit") !== "1") return; // editor-only attribute: never on a published page
    h.setAttribute("contenteditable", "true");
    h.setAttribute("spellcheck", "false");
    h.style.outline = "1px dashed #1f6f78"; h.style.outlineOffset = "2px"; h.style.cursor = "text";
    var timer = 0;
    function say(leave){
      var text = String(h.innerText || "").replace(/\s+/g, " ").trim();
      var shown = text || "Story Contents";
      SC.title = shown;
      if (SC.el) SC.el.setAttribute("aria-label", shown);
      if (text && text !== "Story Contents") document.documentElement.setAttribute("data-ew-sc-title", text); else document.documentElement.removeAttribute("data-ew-sc-title");
      if (leave && !text) h.textContent = shown;
      if (window.parent && window.parent !== window) window.parent.postMessage({ type: "edit-sc-title", pageId: document.documentElement.getAttribute("data-page") || "", text: text, leave: !!leave }, "*");
    }
    h.addEventListener("keydown", function(ev){ ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); h.blur(); } });
    h.addEventListener("input", function(){ clearTimeout(timer); timer = setTimeout(function(){ say(false); }, 250); });
    h.addEventListener("blur", function(){ clearTimeout(timer); say(true); });
  }
  function build(o){
    if (o.el) return;
    ensureCol();
    var el = document.createElement("aside");
    el.id = o.id;
    el.className = "ew-cp";
    el.hidden = true;
    el.setAttribute("aria-label", o.title);
    el.innerHTML = '<div class="ew-cp-head"><h2 class="ew-cp-title ew-cp-sr"></h2><div class="ew-cp-reps"></div>' + (o === WS ? '' : '<button type="button" class="ew-cp-close ew-cp-x" title="Close" aria-label="Close">&#215;</button>') + '</div><div class="ew-cp-body"></div>'; // Job 1407: no X close button on Website Menu
    el.querySelector(".ew-cp-title").textContent = o.title;
    // 12 Dec 2026 (Sir, job 577): pop-up titles are fixed ("Website Menu", "Contents") and not editable (scTitleEdit no longer called)
    // 12 Dec 2026 (Sir, addendum 4): the Job 523 Stories/Contents swap buttons are replaced on every site by the replica buttons (drawReps).
    if (o === WS) col.insertBefore(el, col.firstChild); else col.appendChild(el);
    o.el = el; o.filled = null; o.slid = false; o.ovl = false;
    syncPageBgVar(); // Job 1426: page colour is known before any menu shows (no cream flash)
    containMenuScroll(el);
    drawReps(o);

    var xCloseBtn = el.querySelector(".ew-cp-close:not(.ew-cp-swap)");
    if (xCloseBtn) xCloseBtn.addEventListener("click", function(ev){ ev.preventDefault(); ev.stopPropagation(); if (o.ovl) closeOverlay(o); else closePop(o); }); // Job 544 + Job 1407
    { // both pop-ups share the phone/tablet overlay timer and link-tap close (Stage 1, Job 11)
      el.addEventListener("click", function(ev){ if (o.ovl && ev.target.closest && ev.target.closest("a,.ew-toc-link")) closeOverlay(o); }); // Job 835: clicking a page link navigates directly; + button toggles sections without closing overlay
    }
  }
  function fill(o, html){
    if (o === WS && html === navigationHtml) shownNavigation = navigationTargets.slice();
    if (o.filled === html) return;
    var body = o.el.querySelector(".ew-cp-body");
    body.innerHTML = html;
    body.querySelectorAll("[id]").forEach(function(n){ n.removeAttribute("id"); });
    body.querySelectorAll("[contenteditable]").forEach(function(n){ n.removeAttribute("contenteditable"); });
    body.scrollTop = 0;
    o.filled = html;
    if (o === WS) {
      POP_TITLES = null;
      smFill(body);
    } // Job 596; Sir 22:35: every site
  }
  /* ew-ws-outside-close-v2 */
  document.addEventListener("click", function(ev){
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("#ew-cp-col") || t.closest("#ew-contents-pop") || t.closest("#ew-pagecontent-pop") || t.closest(".ew-panel-arrow") || t.closest(".ew-burger-btn") || t.closest(".ew-burger-menu") || t.closest("[data-ew-burger]") || t.closest("[data-ew-menu-open]") || t.closest("[data-contents]") || t.closest("[data-ew-contents-toggle]")) return;
    if (desktop() && t.closest(".page-frame")) return;
    if (WS && WS.el && !WS.el.hidden) { closePop(WS); }
    if (pcPop && !pcPop.hidden && !pcSlid) { pcPop.hidden = true; pcSlid = false; pcPop.classList.remove("ew-cp-slid"); if (col) col.classList.remove("ew-pc-open"); }
    syncEdgeTab();
  }, true);
  function mark(){
    pops.forEach(function(o){
      var on = !!(o.el && !o.el.hidden && !o.slid && !o.ovl);
      document.querySelectorAll(".tab[data-tab]").forEach(function(b){
        if (!o.isTab(b)) return;
        b.classList.toggle("ew-cp-open", on);
        b.setAttribute("aria-expanded", on ? "true" : "false");
      });
    });
  }
  // Job 595 (Sir, 13 Dec 2026, requirement 2): the pop-up column auto-fits its content instead of a fixed width. The most it may ever be is the width it always had (POP_W, and 100vw-40px on desktop; 22rem and 85vw on phones/tablets).
  // It is as wide as the widest title it has shown (Website Menu page titles, Contents section and subsection titles, and the header buttons), measured on one line in bold, and then it is held there: a high-water mark kept in sessionStorage per site folder, so switching to a page or pop-up with narrower titles never shrinks or moves it.
  var PW_KEY = "ewPopW|" + DIR + "|" + SITE;
  function maxWidth(){ // Common pop-up ceiling from website-formats.json (supports single unit or min()/max() e.g. min(85vw, 600px))
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    function one(s){
      var m = /^\s*([\d.]+)\s*(vw|%|px|rem)?\s*$/.exec(s || "");
      if (!m) return NaN;
      var n = parseFloat(m[1]), u = m[2] || "px";
      if (u === "vw" || u === "%") return vw * n / 100;
      if (u === "rem") return n * rem;
      return n;
    }
    var raw = String(POP_MAX || "").trim();
    var fm = /^(min|max)\(([^()]+)\)$/i.exec(raw);
    if (fm){
      var vals = fm[2].split(",").map(one).filter(function(v){ return !isNaN(v); });
      if (vals.length) return fm[1].toLowerCase() === "min" ? Math.min.apply(null, vals) : Math.max.apply(null, vals);
    }
    var v = one(raw);
    return isNaN(v) ? Math.min(vw * 0.85, 600) : v;
  }
  function textWidth(el){
    var c = getComputedStyle(el), s = document.createElement("span");
    s.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-weight:700;";
    if (!(el.matches && el.matches(".describe-line > a, #ew-storycontent-pop .ew-toc-link"))) s.style.fontWeight = c.fontWeight; // Job 617: titles that never turn bold are measured at their own weight, so the width is the narrowest that keeps every title on one row
    s.style.fontFamily = c.fontFamily; s.style.fontSize = c.fontSize; s.style.fontStyle = c.fontStyle; s.style.letterSpacing = c.letterSpacing; s.style.textTransform = c.textTransform;
    s.textContent = el.textContent;
    document.body.appendChild(s);
    var w = s.getBoundingClientRect().width;
    document.body.removeChild(s);
    return w;
  }
  function needWidth(){
    var need = 0;
    pops.forEach(function(o){
      if (!o.el || o.el.hidden) return;
      var pr = o.el.getBoundingClientRect(), body = o.el.querySelector(".ew-cp-body"), head = o.el.querySelector(".ew-cp-head");
      var bc = getComputedStyle(body), hc = getComputedStyle(head), reps = [].slice.call(o.el.querySelectorAll(".ew-cp-rep")), rw = 0;
      reps.forEach(function(b){ rw += b.getBoundingClientRect().width; });
      if (reps.length) need = Math.max(need, rw + 8 * (reps.length - 1) + parseFloat(hc.paddingLeft) + parseFloat(hc.paddingRight));
      [].slice.call(body.querySelectorAll(".describe-line > a, .ew-toc-link, .ew-toc-head")).forEach(function(t){
        var r = t.getBoundingClientRect();
        if (!r.width) return;
        var tc = getComputedStyle(t);
        need = Math.max(need, (r.left - pr.left) + parseFloat(tc.paddingLeft) + textWidth(t) + parseFloat(tc.paddingRight) + parseFloat(bc.paddingRight) + 2);
      });
    });
    return Math.ceil(need);
  }
  function popHeight(){ // Job 617 redo: total content height of everything in the open pop-ups as rendered (headers, lists, descriptions, the open story's contents), without the scroll spacer
    var h = 0;
    pops.forEach(function(o){
      if (!o.el || o.el.hidden || o.el.classList.contains("ew-cp-gone")) return;
      var head = o.el.querySelector(".ew-cp-head"), body = o.el.querySelector(".ew-cp-body"), pad = body && body.querySelector(":scope > .ew-sm-pad");
      if (head) h += head.getBoundingClientRect().height;
      if (body) { // content height = from the top of the body's content to the bottom of its lowest item (scrollHeight cannot see growth while the content is shorter than the body box)
        var br = body.getBoundingClientRect(), top = br.top + body.clientTop, bot = top;
        [].slice.call(body.querySelectorAll("*")).forEach(function(k){
          if (k.closest(".ew-sm-pad")) return;
          var r = k.getBoundingClientRect();
          if (r.height > 0 && r.bottom > bot) bot = r.bottom;
        });
        h += bot - top + body.scrollTop + (parseFloat(getComputedStyle(body).paddingBottom) || 0); // Job 617 redo: add scrollTop, because the list is scrolled to the open story after the first fit and a scrolled list would otherwise measure short
      }
    });
    return h;
  }
  // Job 617 (Sir, 15 Dec 2026 14:20): the pop-up width is the width its longest title needs, plus 5px. The titles are exactly two fields of this website: the page title (pages[].title) and the section title (pages[].sections[].tabName),
  // read as they render in the pop-up (a page title with its number prefix such as "4. ", a section title as the Contents list shows it), measured in the pop-up's own font and size in bold (a current page title and every section title can be bold).
  // Width = the title's left offset in the pop-up + its text width + the body's right padding + the pop-up's right border (+ the scrollbar, if the list shows one) + 5px. The Pop-up format maxWidth (POP_MAX, 85vw) is the ceiling.
  // Subsection titles (headings), contentsNote, descriptions and every other field are not measured. This replaces the fixed 489px and the Babel heading measurement (Job 617, 14 Dec 2026); there is no narrowing.
  // Job 732 (Sir, 18 Dec 2026 12:34): single fixed pop-up width computed ONCE from all page titles, section tabNames,
  // and heading names in the website templates, using fixed layout indents and browser scrollbar width so clicking any
  // chapter/story NEVER resizes the pop-up left or right.
  var POP_TITLES = null, POP_FIXED_W = {}, POP_SB_W = null;
  function popScrollbarWidth(){
    if (POP_SB_W !== null) return POP_SB_W;
    var d = document.createElement("div");
    d.style.cssText = "position:absolute;left:-9999px;top:0;width:80px;height:80px;overflow-y:scroll;visibility:hidden;";
    document.body.appendChild(d);
    POP_SB_W = Math.max(0, d.offsetWidth - d.clientWidth);
    document.body.removeChild(d);
    return POP_SB_W;
  }
  function popTitles(){
    if (POP_TITLES) return POP_TITLES;
    var pages = [], byFile = {}, offFiles = {};
    var ct = document.getElementById("ew-contents-tpl");
    var ctRoot = ct && (ct.content || ct);
    if (ctRoot) {
      var rows = [].slice.call(ctRoot.querySelectorAll(".describe-line"));
      if (!rows.length) rows = [].slice.call(ctRoot.querySelectorAll(".contents-list > li"));
      rows.forEach(function(line){
        var a = line.querySelector(":scope > a");
        if (!a) return;
        var cb = line.querySelector("[data-ew-live-tick]");
        var isOff = line.classList.contains("describe-off") || !!(cb && !cb.hasAttribute("checked"));
        var f = fileOf(a.getAttribute("href"));
        if (isOff) { if (f) offFiles[f] = true; return; }
        var s = (a.textContent || "").replace(/\s+/g, " ").trim();
        if (s) pages.push(s);
      });
    }
    var sm = document.getElementById("ew-sm-tpl");
    if (sm && sm.content) {
      [].slice.call(sm.content.querySelectorAll(".ew-sm-toc")).forEach(function(blk){
        var f = fileOf(blk.getAttribute("data-sm-file") || "");
        if (!f || offFiles[f]) return;
        var fSecs = [], fHeads = [];
        [].slice.call(blk.querySelectorAll(".ew-page-toc-tabs > li")).forEach(function(li){
          var scb = li.querySelector("[data-ew-sec-tick]");
          if (li.classList.contains("ew-sec-off") || (scb && !scb.hasAttribute("checked"))) return;
          var sn = li.querySelector(":scope > .ew-toc-link, :scope > .ew-toc-head");
          if (sn) { var s = (sn.textContent || "").replace(/\s+/g, " ").trim(); if (s) fSecs.push(s); }
          [].slice.call(li.querySelectorAll(".ew-page-toc-headings .ew-toc-link")).forEach(function(n){
            var h = (n.textContent || "").replace(/\s+/g, " ").trim(); if (h) fHeads.push(h);
          });
        });
        byFile[f] = { secs: fSecs, heads: fHeads };
      });
    }
    POP_TITLES = { pages: pages, byFile: byFile };
    return POP_TITLES;
  }
  function popTitleWidth(list, ref, bold){
    if (!list.length) return 0;
    var c = getComputedStyle(ref), s = document.createElement("span"), best = 0;
    s.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font-weight:" + (bold ? "700" : "400") + ";";
    s.style.fontFamily = c.fontFamily; s.style.fontSize = c.fontSize; s.style.fontStyle = c.fontStyle; s.style.letterSpacing = c.letterSpacing; s.style.textTransform = c.textTransform;
    document.body.appendChild(s);
    list.forEach(function(t){ s.textContent = t; best = Math.max(best, s.getBoundingClientRect().width); });
    document.body.removeChild(s);
    return best;
  }
  function popFitWidth(el){ // Job 835: only as wide as page names require; + expands only enough for that open page's sections and headings
    var key = el.classList.contains("ew-cp-ovl") ? "ovl" : "desk";
    var T = popTitles(), body = el.querySelector(".ew-cp-body");
    var dynamic = !!(body && body.querySelector("[data-ew-nav-item]"));
    if (dynamic) {
      var dynamicTitles = Array.from(body.querySelectorAll("[data-ew-nav-item], .ew-navigation-list li, .ew-navigation-list h3, .ew-navigation-list p")).map(function(n){
        return n.textContent.replace(/\s+/g, " ").trim();
      });
      T = {pages:dynamicTitles, byFile:T.byFile};
    }
    if (!body || !T.pages.length) return 0;
    var pc = getComputedStyle(el), bc = getComputedStyle(body);
    var basePad = parseFloat(bc.paddingLeft) || 10;
    var pl = body.querySelector(".describe-line > a, .contents-list > li > a, [data-ew-nav-item]");
    var hasLive = !!body.querySelector(".ew-pop-live");
    var hasToggle = !!body.querySelector(".ew-sm-toggle");
    function left(n){ var r = document.createRange(), q; r.selectNodeContents(n); q = r.getClientRects()[0]; return (q ? q.left : n.getBoundingClientRect().left) - el.getBoundingClientRect().left; }
    var livePad = hasLive ? 28 : 0;
    var pageLeft = Math.max(pl ? left(pl) : basePad, (parseFloat(pc.paddingLeft) || 0) + (parseFloat(pc.borderLeftWidth) || 0) + basePad + livePad);
    var togglePad = hasToggle ? 32 : 0; // Job 841: minimal width on every device (20px + button, 6px gap, 4px active pill, 2px margin)
    var need = pageLeft + popTitleWidth(T.pages, pl || body, true) + togglePad;
    if (dynamic) {
      body.querySelectorAll(".ew-navigation-list h3, .ew-navigation-list p").forEach(function(n){
        var text = n.textContent.replace(/\s+/g, " ").trim();
        need = Math.max(need, pageLeft + popTitleWidth([text], n, true));
      });
    }
    var openLine = body.querySelector(".describe-line.ew-sm-open, .contents-list > li.ew-sm-open, .describe-line.ew-sm-selected, .contents-list > li.ew-sm-selected");
    if (openLine) {
      var oa = openLine.querySelector(":scope > a");
      var of = oa ? fileOf(oa.getAttribute("href")) : "";
      var entry = of && T.byFile ? T.byFile[of] : null;
      if (entry) {
        var secLeft = basePad + (hasLive ? 14 : 0) + 12 + (hasLive ? 22 : 0);
        var headLeft = secLeft + 4;
        var HEAD_BOLD_PAD = 20;
        if (entry.secs.length) need = Math.max(need, secLeft + popTitleWidth(entry.secs, body, false));
        if (entry.heads.length) need = Math.max(need, headLeft + popTitleWidth(entry.heads, body, false) + HEAD_BOLD_PAD);
      }
    }
    var w = Math.ceil(need + (parseFloat(bc.paddingRight) || 0) + (parseFloat(pc.paddingRight) || 0) + (parseFloat(pc.marginLeft) || 0) + (parseFloat(pc.marginRight) || 0) + (parseFloat(pc.borderRightWidth) || 0) + popScrollbarWidth()) + 10;
    if (dynamic) w = Math.min(w, 352); // Long labels wrap in a standard-width side menu.
    if (el.id === "ew-contents-pop") {
      var head = el.querySelector(".ew-cp-head");
      var hc = getComputedStyle(head);
      var controls = Array.from(head.querySelectorAll("button")).filter(function(n){ return getComputedStyle(n).display !== "none"; });
      var headerWidth = (parseFloat(hc.paddingLeft) || 0) + (parseFloat(hc.paddingRight) || 0)
        + (parseFloat(pc.paddingLeft) || 0) + (parseFloat(pc.paddingRight) || 0)
        + (parseFloat(pc.borderLeftWidth) || 0) + (parseFloat(pc.borderRightWidth) || 0)
        + (parseFloat(pc.marginLeft) || 0) + (parseFloat(pc.marginRight) || 0);
      controls.forEach(function(n){
        headerWidth += n.getBoundingClientRect().width;
      });
      headerWidth += (parseFloat(hc.columnGap) || 0) * Math.max(0, controls.length - 1);
      w = Math.max(w, Math.ceil(headerWidth));
    }
    return w;
  }
  window.__ewRefitContentsWidth = function(){ POP_TITLES = null; POP_FIXED_W = {}; fitWidth(); };
  function fitWidth(){ // Job 732: fixed cached width per site
    var cap = Math.floor(maxWidth()), el = null, w;
    pops.forEach(function(o){ if (!el && o.el && !o.el.hidden && !o.el.classList.contains("ew-cp-gone")) el = o.el; });
    w = el ? popFitWidth(el) : 0;
    col.style.width = (w > 0 ? Math.min(w, cap) : cap) + "px";
  }


  // An overlapping side menu opens below the page's Contents button so that button remains usable.
  function positionBelowContentsButton(){
    if (!col) return;
    var top = 0;
    if (!col.hidden && !document.body.classList.contains("ew-cp-docked")) {
      var panels = Array.from(col.querySelectorAll(".ew-cp")).filter(function(e){
        return !e.hidden && !e.classList.contains("ew-cp-slid") && !e.classList.contains("ew-cp-gone");
      });
      if (panels.length) {
        var right = Math.max.apply(null, panels.map(function(e){ return e.offsetLeft + e.offsetWidth; }));
        var margin = parseFloat(getComputedStyle(panels[0]).marginTop) || 0;
        document.querySelectorAll('.tab[data-contents], .ew-menu-btn, [data-ew-contents-toggle]').forEach(function(b){
          if (b.closest("#ew-cp-col, .ew-burger")) return;
          var r = b.getBoundingClientRect(), s = getComputedStyle(b);
          if (!r.width || !r.height || s.visibility === "hidden") return;
          if (r.bottom <= 0 || r.bottom > window.innerHeight / 2 || r.left >= right || r.right <= 0) return;
          top = Math.max(top, Math.ceil(r.bottom + 6 - margin));
        });
      }
    }
    col.style.top = top > 0 ? top + "px" : "";
  }
  window.addEventListener("scroll", function(){
    if (col && !col.hidden && !document.body.classList.contains("ew-cp-docked")) positionBelowContentsButton();
  }, {passive:true});

  function relayout(){
    var any = false, docked = false;
    pops.forEach(function(o){
      if (o.el && !o.el.hidden && !o.el.classList.contains("ew-cp-gone")) { any = true; if (!o.slid && !o.ovl) docked = true; }
    });
    if (pcPop && !pcPop.hidden) { any = true; if (!pcSlid && desktop()) docked = true; }
    if (col) col.hidden = !any;
    if (col) { col.style.maxWidth = POP_MAX; if (any) fitWidth(); } // Job 617 redo: ceiling = Pop-up format maxWidth (85vw) on every screen; was calc(100vw - 40px) on desktop
    var on = docked, pad = 0;
    if (on) {
      pad = Math.ceil(col.offsetWidth) + GAP;
      if ((document.documentElement.clientWidth || window.innerWidth) - pad < MIN_PAGE) on = false; // not enough room: overlap
    }
    document.body.classList.toggle("ew-cp-docked", on);
    updatePageShift(on, pad);
    positionBelowContentsButton();
    syncPageContentPop();
    mark();
    pops.forEach(fit);
    syncEdgeTab();
    if (WS.el && !WS.el.dataset.ewLayerHover) { WS.el.dataset.ewLayerHover = "1"; WS.el.addEventListener("mouseenter", function(){ if (desktop()) setActiveLayer("ws"); }); }
    var wsA = document.getElementById("ew-ws-edge-arrow");
    if (wsA && !wsA.dataset.ewLayerHover) { wsA.dataset.ewLayerHover = "1"; wsA.addEventListener("mouseenter", function(){ if (desktop()) setActiveLayer("ws"); }); }
    updateDim();
    if (SINGLE) smSettle(); // Job 596
  }
  // Sir 18:23g (bot 25): light dim over the page while a pop-up is showing. Lifted when nothing is showing or the pop-up is tucked.
  var dim = null;
  function showing(){
    return pops.some(function(o){ return o.el && !o.el.hidden && !o.slid && !o.el.classList.contains("ew-cp-gone"); });
  }
  function updateDim(){
    if (!dim) {
      dim = document.createElement("div");
      dim.id = "ew-cp-dim";
      dim.hidden = true;
      dim.setAttribute("aria-hidden", "true");
      document.body.appendChild(dim);
    }
    var on = showing() && !desktop(); // Job 2030 (Sir 19:05): no dim on desktop/laptop; phones and touch tablets keep it
    dim.hidden = !on;
    document.body.classList.toggle("ew-cp-dimmed", on);
  }
  // Stage 1 (Job 11, Sir 17:56): each pop-up fits the viewport height with no inner scrollbar. Tighten line-height and spacing first,
  // then scale the font down (floor 11px). Only if it still overflows at the floor does the body scroll (o.scrolls = true).
  function fit(o){
    if (!o.el || o.el.hidden || !col || col.hidden) return;
    var body = o.el.querySelector(".ew-cp-body");
    var FS = 16, MIN = 11;
    if ((SINGLE && o === WS) || body.querySelector("[data-ew-nav-item]")) { o.el.classList.remove("ew-cp-tight"); body.style.setProperty("--cp-fs", FS + "px"); body.style.overflowY = "auto"; o.scrolls = true; return; } // Job 596: the Stories list scrolls, never shrinks
    function over(){ return body.scrollHeight > body.clientHeight + 1; }
    body.style.overflowY = "hidden";
    o.el.classList.remove("ew-cp-tight");
    body.style.setProperty("--cp-fs", FS + "px");
    if (over()) {
      o.el.classList.add("ew-cp-tight");
      var fs = FS;
      while (over() && fs > MIN) { fs -= 0.5; body.style.setProperty("--cp-fs", fs + "px"); }
    }
    o.scrolls = over();
    body.style.overflowY = o.scrolls ? "auto" : "hidden";
  }
  // Only one pop-up is open at a time. Opening one removes the other at once (no transition, same frame), keeping the push width.
  function openOnly(o){
    pops.forEach(function(x){
      if (x === o) return;
      setState(x.key, { open: false });
      if (x.el && !x.ovl) {
        clearTimeout(x.timer);
        x.el.style.transition = "none";
        x.el.hidden = true;
        x.el.classList.remove("ew-cp-slid", "ew-cp-gone");
        x.slid = false;
        requestAnimationFrame(function(){ requestAnimationFrame(function(){ x.el.style.transition = ""; }); });
      }
    });
    setState(o.key, { open: true, slid: false });
    render(o, true);
    relayout();
  }
  // desktop: show or hide one pop-up from its stored state (and from whether this page has content for it)
  function render(o, instant){
    if (o.ovl) return;
    var html = o.source();
    var st = getState(o.key);
    var want = desktop() && !!st.open && html !== null;
    if (!want) {
      if (o.el) { clearTimeout(o.timer); o.el.hidden = true; o.el.classList.remove("ew-cp-slid", "ew-cp-gone"); }
      if (o.el) o.slid = false;
      return;
    }
    build(o);
    fill(o, html);
    if (instant) o.el.style.transition = "none";
    o.slid = !!st.slid;
    o.el.hidden = false;
    o.el.classList.toggle("ew-cp-slid", o.slid);
    o.el.classList.toggle("ew-cp-gone", o.slid);
    highlight(o);
    if (instant) { requestAnimationFrame(function(){ requestAnimationFrame(function(){ o.el.style.transition = ""; }); }); }
  }
  function sync(instant){
    if (getState(WS.key).open && getState(SC.key).open) setState(SC.key, { open: false }); // one pop-up at a time
    pops.forEach(function(o){ if (o.ovl && desktop()) closeOverlay(o, true); render(o, instant); });
    relayout();
    if (instant && document.body) { document.body.style.transition = "none"; requestAnimationFrame(function(){ requestAnimationFrame(function(){ document.body.style.transition = ""; }); }); }
  }
  function closePop(o){ clearTimeout(o.timer); setState(o.key, { open: false }); render(o, false); relayout(); }
  function slideOff(o){
    if (!o.el || o.el.hidden || o.slid || o.ovl) return;
    setState(o.key, { open: true, slid: true });
    o.slid = true;
    o.el.classList.add("ew-cp-slid");
    relayout();
    clearTimeout(o.timer);
    o.timer = setTimeout(function(){ if (o.slid) { o.el.classList.add("ew-cp-gone"); relayout(); } }, 280);
  }
  function slideBack(o){
    if (!o.el || o.el.hidden || o.ovl) return;
    clearTimeout(o.timer);
    setState(o.key, { open: true, slid: false });
    o.slid = false;
    o.el.classList.remove("ew-cp-gone");
    void o.el.offsetWidth;
    o.el.classList.remove("ew-cp-slid");
    relayout();
  }
  // phones, tablets, touch: Story Contents is a brief overlay, never stored, never restored
  function showOverlay(o){
    var html = o.source();
    if (html === null) return;
    pops.forEach(function(x){ if (x !== o && x.ovl) closeOverlay(x); }); // one brief overlay at a time on a phone
    build(o);
    fill(o, html);
    highlight(o);
    o.ovl = true;
    o.slid = false;
    o.el.classList.add("ew-cp-ovl");
    o.el.classList.remove("ew-cp-slid", "ew-cp-gone");
    o.el.hidden = false;
    relayout();
  }
  function closeOverlay(o, skipRender){
    o.ovl = false;
    if (o.el) { o.el.hidden = true; o.el.classList.remove("ew-cp-ovl"); }
    relayout();
  }
  document.addEventListener("click", function(ev){
    var t = ev.target;
    if (!t || !t.closest) return;
    var a = t.closest("a[href]");
    if (a && !a.closest("#ew-cp-col")) {
      try {
        var u = new URL(a.href, location.href);
        var d = u.pathname.replace(/[^\/]*$/, "");
        if (u.origin !== location.origin || d !== DIR) {
          // leaving the site (Eternal Wellspring, another domain or another site folder) closes both for good
          pops.forEach(function(o){ if (getState(o.key).open) setState(o.key, { open: false }); });
        } else if (desktop() && a.classList.contains("site")) {
          setState(WS.key, { open: true, slid: false }); setState(SC.key, { open: false }); // site title: Website Stories open on arrival (one pop-up at a time)
        }
      } catch (e) {}
      // Sir 10 Dec 2026 12:49 (bot 19): the website name always goes to this site's index.html, on phones, tablets and touch too
      // (it no longer opens the Website Stories overlay on non-desktop).
      if (a.classList.contains("site") && desktop()) sync(false);
    }
    var toggle = t.closest("[data-ew-contents-toggle]");
    if (toggle) {
      ev.preventDefault(); ev.stopPropagation();
      ewToggleBothContents();
      return;
    }
    var btn = t.closest(".tab");
    if (!btn) return;
    var o = WS.isTab(btn) ? WS : (SC.isTab(btn) ? SC : null);
    // Sir 10 Dec 2026 12:32 (Job 527, bot 19): on 10MS story pages the left tab (renamed "Contents") opens THAT story's own Story Contents
    // pop-up, not the Website Stories list. The homepage Menu tab is not a story page, so it still opens Website Stories.
    // 12 Dec 2026 (Sir, job 577, rule 3): the page button (data-contents) opens the Contents pop-up when this page's content-menu flag is on, else the Website Menu.
    if (btn.hasAttribute("data-contents")) o = cmOn() ? SC : WS;
    if (o === SC && scHidden()) o = null; // BIL-269: Story Contents switched off for this page, it never opens
    if (o === SC && noSC()) o = WS; // BIL-279: no Story Contents on this page, Website Stories is the only contents there is
    if (!o) return;
    if (btn.hasAttribute("data-contents")) { // BIL-020: the page Contents button toggles the side menus
      ev.preventDefault(); ev.stopPropagation();
      var anyOpen = pops.some(function(x){ return x.el && !x.el.hidden && !x.slid; }) || (pcPop && !pcPop.hidden && !pcSlid);
      if (o === WS || anyOpen) { ewToggleBothContents(); return; }
      if (!desktop()) showOverlay(o); else openOnly(o);
      return;
    }
    if (!desktop()) {
      ev.preventDefault();
      ev.stopPropagation();
      if (o.ovl) closeOverlay(o); else showOverlay(o);
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (o.el && !o.el.hidden) { if (o.slid) slideBack(o); else closePop(o); }
    else openOnly(o);
  }, true);
  // Job 2024 (Bill Now 1, bot 22, Sir 9 Dec 2026): tapping a subsection title in the Story Contents pop-up jumps the story to that subsection
  // (its tab first, via the page's own showTab), landing just below the sticky header. Description lines do nothing. The existing link-tap
  // rule in build() still closes the overlay on phones/tablets; on desktop the pop-up stays open.
  document.addEventListener("click", function(ev){
    var t = ev.target;
    if (!t || !t.closest || !t.closest("#ew-storycontent-pop")) return;
    var b = t.closest(".ew-page-toc-headings .ew-toc-link");
    if (!b) return;
    var tab = b.getAttribute("data-toc-tab"), panel = tab ? document.getElementById(tab) : null;
    if (!panel) return;
    var id = b.getAttribute("data-toc-heading"), sub = null, subs = panel.querySelectorAll(".subsec[data-heading]"), i, h0;
    for (i = 0; id && i < subs.length; i++) if (subs[i].getAttribute("data-heading") === id) { sub = subs[i]; break; }
    for (i = 0; !sub && i < subs.length; i++) { h0 = subs[i].querySelector("h2"); if (h0 && h0.textContent.trim() === b.textContent.trim()) sub = subs[i]; }
    if (!sub) return;
    ev.preventDefault();
    if (!panel.classList.contains("active") && typeof showTab === "function") showTab(tab);
    var h = sub.querySelector("h2");
    if (!h || !h.getBoundingClientRect().height) h = sub;
    if (document.documentElement.hasAttribute("data-ew-notabs") && window.ewJump) { window.ewJump(h); return; } // BIL-293: stacked page, one settled jump
    function go(){
      var st = document.querySelector(".stick-top"), hh = st ? st.getBoundingClientRect().height : 0, want = hh + 12;
      var top = h.getBoundingClientRect().top;
      if (Math.abs(top - want) > 2) { var gy = Math.max(0, top + (window.pageYOffset || 0) - want); window.scrollTo(0, gy); }
    }
    go();
    requestAnimationFrame(function(){ requestAnimationFrame(go); });
    setTimeout(go, 350); // the header can re-fit after a tab change; settle once more
  });
  // Job 596 (Sir, 13 Dec 2026): website.json "singleMenu" (generic option, set per site in website.json). One Stories menu, no Contents pop-up.
  // Choosing a story in the Stories list opens its contents (section and subsection titles, from the #ew-sm-tpl template) directly under it;
  // the stories below move down, the chosen story scrolls to the top of the list and the rest of the list stays as it was, scrolled up.
  // A section or subsection link goes there (another story: that page opens and lands on it under the sticky header). On a story page the
  // current story is shown open. Only one story is open at a time.
  var SM_KEY = "ewSmJump|" + DIR + "|" + SITE, smWant = null;
  function smBlock(f){
    var t = document.getElementById("ew-sm-tpl"), b = null;
    if (!t || !t.content) return null;
    [].slice.call(t.content.querySelectorAll(".ew-sm-toc")).forEach(function(x){ if (!b && fileOf(x.getAttribute("data-sm-file")) === f) b = x; });
    return b;
  }
  function smHas(a){ return !!(a && smBlock(fileOf(a.getAttribute("href")))); }
  function smOpen(line, toTop){
    var body = WS.el && WS.el.querySelector(".ew-cp-body");
    if (!body || !line) return;
    [].slice.call(body.querySelectorAll(".describe-line.ew-sm-open, .contents-list > li.ew-sm-open")).forEach(function(l){
      if (l === line) return;
      l.classList.remove("ew-sm-open");
      var x = l.querySelector(".ew-sm-toc"); if (x) x.parentNode.removeChild(x);
      var tg0 = l.querySelector(":scope > .ew-sm-toggle");
      if (tg0) { tg0.textContent = "+"; tg0.setAttribute("aria-expanded", "false"); tg0.title = "Expand sections"; }
    });
    var a = line.querySelector(":scope > a"), b = a ? smBlock(fileOf(a.getAttribute("href"))) : null;
    if (!b) return;
    if (!line.querySelector(".ew-sm-toc")) line.appendChild(b.cloneNode(true));
    line.classList.add("ew-sm-open");
    var tg = line.querySelector(":scope > .ew-sm-toggle");
    if (tg) { tg.textContent = "\u2212"; tg.setAttribute("aria-expanded", "true"); tg.title = "Collapse sections"; }
    if (toTop) smWant = line;
  }
  function smClose(line){
    var body = WS.el && WS.el.querySelector(".ew-cp-body");
    smWant = null;
    if (line) {
      line.classList.remove("ew-sm-open");
      var x = line.querySelector(".ew-sm-toc"); if (x) x.parentNode.removeChild(x);
      var tg0 = line.querySelector(":scope > .ew-sm-toggle");
      if (tg0) { tg0.textContent = "+"; tg0.setAttribute("aria-expanded", "false"); tg0.title = "Expand sections"; }
    }
    if (!body) return;
    var pad = body.querySelector(":scope > .ew-sm-pad");
    if (pad) pad.parentNode.removeChild(pad);
  }
  function smBindRollover(body){
    if (!body || document.documentElement.getAttribute("data-ew-desc-info") !== "1") return;
    [].slice.call(body.querySelectorAll(".describe-line")).forEach(function(line){
      var a = line.querySelector(":scope > a");
      var note = line.querySelector(":scope > .describe-note");
      if (!a || !note) return;
      var txt = String(note.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) a.title = txt;
    });
  }
  var pcPop = null, pcClosedFile = null, pcSlid = false;
  function syncPageBgVar(){
    try {
      document.documentElement.style.setProperty("--ew-page-bg", getPageBgColor());
      var wbg = pageLookValue("windowColour") || getComputedStyle(document.body).backgroundColor || "";
      if (!wbg || wbg === "transparent" || wbg === "rgba(0, 0, 0, 0)") wbg = getComputedStyle(document.documentElement).backgroundColor || "";
      if (!wbg || wbg === "transparent" || wbg === "rgba(0, 0, 0, 0)") wbg = "#ffffff";
      document.documentElement.style.setProperty("--ew-window-bg", wbg);
      if (WS && WS.el) WS.el.style.setProperty("background", wbg, "important");
    } catch (e) {}
  }
  function containMenuScroll(panel){
    if (!panel || panel.__ewScrollContained) return;
    panel.__ewScrollContained = true;
    panel.style.setProperty("overscroll-behavior", "contain", "important");
    var body = panel.querySelector(".ew-cp-body");
    if (body) body.style.setProperty("overscroll-behavior", "contain", "important");
    panel.addEventListener("wheel", function(ev){
      var sc = panel.querySelector(".ew-cp-body");
      if (!sc || sc.scrollHeight <= sc.clientHeight) sc = panel;
      var dy = ev.deltaY || 0;
      if (sc.scrollHeight <= sc.clientHeight) {
        ev.preventDefault();
        return;
      }
      var atTop = sc.scrollTop <= 0 && dy < 0;
      var atBottom = (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1) && dy > 0;
      if (atTop || atBottom) ev.preventDefault();
    }, { passive: false });
  }
  function ensurePageContentPop(){
    if (pcPop && pcPop.isConnected) return pcPop;
    if (!col) return null;
    pcPop = document.createElement("div");
    pcPop.id = "ew-pagecontent-pop";
    pcPop.className = "ew-cp";
    pcPop.hidden = true;
    pcPop.innerHTML =
      '<div class="ew-cp-head">' +
      '<h2 class="ew-cp-title"></h2>' +
      '</div>' +
      '<div class="ew-cp-body"></div>';
    pcPop.addEventListener("click", function(ev){
      var item = ev.target && ev.target.closest && ev.target.closest(".ew-cp-body .ew-toc-link, .ew-cp-body .ew-toc-head, .ew-cp-body a");
      if (!item || !pcPop.contains(item)) return;
      [].slice.call(pcPop.querySelectorAll(".ew-pc-selected")).forEach(function(n){ n.classList.remove("ew-pc-selected"); });
      item.classList.add("ew-pc-selected");
    });
    col.appendChild(pcPop);
    syncPageBgVar(); // Job 1426
    containMenuScroll(pcPop);
    return pcPop;
  }
  // Job 1252 (Sir, 26 Dec 2026): independent left-pointing minimize/restore arrow on the right edge of each content panel
  function ensurePanelArrow(id, onClick){
    var b = document.getElementById(id);
    if (b) return b;
    b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.className = "ew-panel-arrow";
    b.hidden = true;
    b.addEventListener("click", function(ev){ ev.preventDefault(); ev.stopPropagation(); onClick(); });
    document.body.appendChild(b);
    return b;
  }
  var wsArrowTop = null;
  var pcArrowTop = null;
  function setPcSlid(on){
    pcSlid = !!on;
    if (!pcPop) return;
    pcPop.classList.toggle("ew-cp-slid", pcSlid);
    if (pcSlid) {
      var offX = (pcPop.offsetLeft || 0) + (pcPop.offsetWidth || 360) + 40;
      pcPop.style.setProperty("transform", "translateX(" + (-offX) + "px)", "important");
      pcPop.style.setProperty("pointer-events", "none", "important");
    } else {
      pcPop.style.removeProperty("transform");
      pcPop.style.removeProperty("pointer-events");
      positionPageContentPop();
      setActiveLayer("pc");
    }
    updatePageShift(document.body.classList.contains("ew-cp-docked"), 0);
  }
  function syncEdgeTab(){
    var old = document.getElementById("ew-cp-edge-tab");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    syncPageBgVar();
    var docked = desktop();
    var wsArrow = ensurePanelArrow("ew-ws-edge-arrow", function(){
      if (!WS.el || WS.el.hidden) return;
      if (WS.slid) { slideBack(WS); } else { slideOff(WS); }
      syncEdgeTab();
      setTimeout(syncEdgeTab, 280);
    });
    var pcArrow = ensurePanelArrow("ew-pc-edge-arrow", function(){
      if (!pcPop || pcPop.hidden) return;
      setPcSlid(!pcSlid);
      syncEdgeTab();
      setTimeout(syncEdgeTab, 280);
    });
    var wsActive = !!(docked && WS.el && !WS.el.hidden && !WS.ovl);
    function placeArrow(el, topPx, leftPx){
      var wasHidden = el.hidden;
      if (wasHidden) el.style.transition = "none";
      el.style.top = topPx + "px";
      el.style.left = leftPx + "px";
      if (wasHidden) {
        el.hidden = false;
        void el.offsetWidth;
        requestAnimationFrame(function(){ el.style.transition = ""; });
      }
    }
    function watchMenuResize(el){
      if (!el || el.dataset.ewArrowRo || typeof ResizeObserver === "undefined") return;
      el.dataset.ewArrowRo = "1";
      new ResizeObserver(function(){ syncEdgeTab(); }).observe(el);
    }
    if (!wsActive) {
      wsArrow.hidden = true;
    } else {
      watchMenuResize(WS.el);
      var wsTxt = WS.slid ? "\u203A" : "\u2039";
      if (wsArrow.textContent !== wsTxt) wsArrow.textContent = wsTxt;
      wsArrow.title = WS.slid ? "Show Website Contents" : "Minimize Website Contents";
      wsArrow.setAttribute("aria-label", wsArrow.title);
      var wr = WS.el.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      if (wr.height > 0) {
        wsArrowTop = Math.round(Math.max(48, Math.min(vh - 48, wr.top + wr.height / 2)));
      }
      var wTop = wsArrowTop !== null ? Math.max(48, Math.min(vh - 48, wsArrowTop)) : Math.round(vh / 2);
      var colLeft = col ? col.getBoundingClientRect().left : 0;
      var wsRestRight = Math.max(0, Math.round(colLeft + WS.el.offsetLeft + WS.el.offsetWidth));
      placeArrow(wsArrow, wTop, WS.slid ? 0 : wsRestRight);
    }
    if (!pcPop || pcPop.hidden) {
      pcArrow.hidden = true;
    } else {
      watchMenuResize(pcPop);
      var pcTxt = pcSlid ? "\u203A" : "\u2039";
      if (pcArrow.textContent !== pcTxt) pcArrow.textContent = pcTxt;
      pcArrow.title = pcSlid ? "Open Page Menu" : "Close Page Menu";
      pcArrow.setAttribute("aria-label", pcArrow.title);
      var vh2 = window.innerHeight || 800;
      var pr = pcPop.getBoundingClientRect();
      if (!pcSlid && pr.height > 0) {
        pcArrowTop = Math.round(Math.max(48, Math.min(vh2 - 48, pr.top + pr.height / 2)));
      }
      var pTop = pcArrowTop !== null ? Math.max(48, Math.min(vh2 - 48, pcArrowTop)) : Math.round(vh2 / 2);
      if (pcSlid && wsActive && WS.slid && wsArrowTop !== null && Math.abs(pTop - wsArrowTop) < 42) {
        pTop = Math.min(vh2 - 48, wsArrowTop + 44);
      }
      var pcRestRight = Math.max(0, Math.round((pcPop.offsetLeft || 0) + (pcPop.offsetWidth || 0)));
      pcArrow.style.setProperty("z-index", String((parseInt(pcPop.style.getPropertyValue("z-index"), 10) || 86) + 1), "important");
      placeArrow(pcArrow, pTop, pcSlid ? 0 : pcRestRight);
    }
  }
  var pcPopupAnchor = null;
  var pcPopupFile = null;
  // Job 1430: a page whose site has look files carries its decided look in <html data-look>; read it first.
  function pageLookValue(key){
    try {
      var look = JSON.parse(document.documentElement.getAttribute("data-look") || "null");
      return look && look[key] ? String(look[key]) : "";
    } catch (e) { return ""; }
  }
  function getPageBgColor(){
    var own = pageLookValue("pageColour");
    if (own) return own;
    try {
      var candidates = [document.querySelector(".page-frame"), document.querySelector(".wrap"), document.querySelector("header.top"), document.querySelector(".page"), document.querySelector("main"), document.body, document.documentElement];
      for (var i = 0; i < candidates.length; i++) {
        if (!candidates[i]) continue;
        var bg = getComputedStyle(candidates[i]).backgroundColor || "";
        if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") return bg; // Job 1422 (Sir, 28 Dec 2026): the Page Menu is whatever the page background is, white included
      }
    } catch (e) {}
    return "#ffffff";
  }
  var pcHoverBound = false;
  var activeLayer = "ws";
  function setActiveLayer(layer){
    activeLayer = layer || "ws";
    var wsArr = document.getElementById("ew-ws-edge-arrow");
    var pcArr = document.getElementById("ew-pc-edge-arrow");
    var pf = document.querySelector(".page-frame");
    var pcOpen = !!(pcPop && !pcPop.hidden);
    var wsZ = "80", wsArrZ = "81", pcZ = "82", pcArrZ = "83", pfZ = "";
    if (activeLayer === "page") {
      pfZ = "86";
      wsZ = "80"; wsArrZ = "81";
      pcZ = "82"; pcArrZ = "83";
    } else if (activeLayer === "pc" && pcOpen) {
      pcZ = "86"; pcArrZ = "87";
      wsZ = "82"; wsArrZ = "83";
      pfZ = "80";
    } else {
      wsZ = "86"; wsArrZ = "87";
      pcZ = "82"; pcArrZ = "83";
      pfZ = "80";
    }
    if (col) col.style.setProperty("z-index", wsZ, "important");
    if (wsArr) wsArr.style.setProperty("z-index", wsArrZ, "important");
    if (pcPop) pcPop.style.setProperty("z-index", pcZ, "important");
    if (pcArr) pcArr.style.setProperty("z-index", pcArrZ, "important");
    if (pf) {
      if (pfZ) pf.style.setProperty("z-index", pfZ, "important");
      else pf.style.removeProperty("z-index");
    }

    document.documentElement.classList.toggle("ew-cp-behind", activeLayer === "page" && desktop());
  }
  function setWebsiteMenuOnTop(on){
    setActiveLayer(on ? "ws" : (pcPop && !pcPop.hidden ? "pc" : "ws"));
  }
  function ensureMenuHoverLayering(){
    if (pcHoverBound) return;
    pcHoverBound = true;
    var bindHover = function(el, layer){
      if (!el || el.dataset.ewLayerHover) return;
      el.dataset.ewLayerHover = "1";
      el.addEventListener("mouseenter", function(){ if (desktop()) setActiveLayer(layer); });
    };
    bindHover(WS.el, "ws");
    bindHover(document.getElementById("ew-ws-edge-arrow"), "ws");
    bindHover(pcPop, "pc");
    bindHover(document.getElementById("ew-pc-edge-arrow"), "pc");
  }
  function updatePageShift(dockedOn, fallbackPad){
    var pf = document.querySelector(".page-frame");
    var vw = document.documentElement.clientWidth || window.innerWidth || 1280;
    if (!pf) {
      document.body.style.paddingLeft = dockedOn ? (fallbackPad || 0) + "px" : "";
      return;
    }
    if (!dockedOn || !desktop() || vw < 1040) {
      document.body.style.paddingLeft = "";
      pf.style.removeProperty("margin-left");
      pf.style.removeProperty("margin-right");
      if (!dockedOn) pf.style.removeProperty("z-index");
      return;
    }
    document.body.style.paddingLeft = "";
    var pfW = Math.min(1000, Math.max(320, vw - 40));
    var centeredLeft = Math.round((vw - pfW) / 2);
    var wsRight = (WS.el && !WS.el.hidden) ? Math.round(WS.el.getBoundingClientRect().right) : 0;
    var menusRight = wsRight + 24;
    if (pcPop && !pcPop.hidden) {
      var pcW = Math.min(vw - 32, Math.max(Math.round((WS.el && !WS.el.hidden) ? WS.el.getBoundingClientRect().width : 200), 230, getSiteMaxPopupWidth()));
      menusRight = wsRight + 8 + pcW + 34;
    }
    var maxLeft = Math.max(20, vw - pfW - 20);
    var targetLeft = Math.min(maxLeft, Math.max(centeredLeft, menusRight));
    pf.style.setProperty("margin-left", targetLeft + "px", "important");
    pf.style.setProperty("margin-right", "auto", "important");
  }
  function closePageContentPopup(){
    pcPopupAnchor = null;
    pcPopupFile = null;
    if (pcPop) {
      pcPop.hidden = true;
      pcSlid = false;
      pcPop.classList.remove("ew-cp-slid");
      pcPop.style.removeProperty("transform");
      pcPop.style.removeProperty("pointer-events");
    }
    if (col) col.classList.remove("ew-pc-open");
    var pa = document.getElementById("ew-pc-edge-arrow");
    if (pa) pa.hidden = true;
    updatePageShift(document.body.classList.contains("ew-cp-docked"), 0);
    setActiveLayer("ws");
  }
  function openPageContentPopup(anchorEl, targetFile, targetHref, titleText){
    var blk = targetFile ? smBlock(targetFile) : null;
    if (!blk) return false;
    var pop = ensurePageContentPop();
    if (!pop) return false;
    if (pop.parentNode !== document.body) document.body.appendChild(pop);
    pcPopupAnchor = anchorEl || null;
    pcPopupFile = targetFile;
    var titleEl = pop.querySelector(".ew-cp-title");
    var bodyEl = pop.querySelector(".ew-cp-body");
    if (titleEl) {
      titleEl.innerHTML = "";
      var aTitle = document.createElement("a");
      aTitle.href = targetHref || targetFile;
      aTitle.textContent = titleText || "Page Contents";
      aTitle.style.cssText = "color:inherit;text-decoration:none;";
      titleEl.appendChild(aTitle);
    }
    if (bodyEl) {
      bodyEl.innerHTML = "";
      var pcClone = blk.cloneNode(true);
      [].slice.call(pcClone.querySelectorAll(".ew-page-toc-subheadings")).forEach(function(n){ n.remove(); });
      bodyEl.appendChild(pcClone);
      pop.setAttribute("data-pc-file", targetFile);
      var firstItem = bodyEl.querySelector(".ew-toc-link, .ew-toc-head, a");
      if (firstItem) firstItem.classList.add("ew-pc-selected");
    }
    var pageBg = getPageBgColor();
    document.documentElement.style.setProperty("--ew-page-bg", pageBg);
    pop.style.setProperty("position", "fixed", "important");
    pop.style.setProperty("background", pageBg, "important");
    pop.style.setProperty("border", "1px solid #c5d0d4", "important");
    pop.style.setProperty("border-radius", "8px", "important");
    pop.style.setProperty("box-shadow", "0 10px 28px rgba(0,0,0,.22)", "important");
    pop.style.setProperty("z-index", "86", "important");
    pop.style.setProperty("max-height", "calc(100vh - 32px)", "important");
    pop.style.setProperty("overflow-y", "auto", "important");
    pop.style.setProperty("right", "auto", "important");
    pop.hidden = false;
    if (col) col.classList.add("ew-pc-open");
    if (!window.__ewPcOutsideBound) {
      window.__ewPcOutsideBound = true;
      document.addEventListener("click", function(ev){
        var t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest("#ew-pagecontent-pop")) return;
        if (t.closest("#ew-contents-pop")) return;
        if (t.closest("#ew-cp-col") || t.closest(".ew-panel-arrow") || t.closest("#ew-burger") || t.closest(".ew-burger-btn") || t.closest(".ew-burger-menu") || t.closest(".ew-menu-pop") || t.closest("[data-ew-burger]") || t.closest("[data-ew-menu-open]") || t.closest("[data-contents]") || t.closest("[data-ew-contents-toggle]")) return;
        if (desktop() && t.closest(".page-frame")) return;
        closePageContentPopup();
        if (WS && WS.el && !WS.el.hidden) closePop(WS);
        syncEdgeTab();
      }, true);
    }
    setWebsiteMenuOnTop(false);
    ensureMenuHoverLayering();
    ensurePcPosObservers();
    positionPageContentPop();
    requestAnimationFrame(positionPageContentPop);
    if (document.documentElement.classList.contains("ew-j716-on")) {
      window.postMessage({ type: "ew-j716-labels" }, "*");
    }
    return true;
  }
  function syncPageContentPop(){
    var body = WS.el && WS.el.querySelector(".ew-cp-body");
    var curFile = fileOf(location.pathname);
    if (body) {
      [].slice.call(body.querySelectorAll(".describe-line, .contents-list > li")).forEach(function(line){
        var a = line.querySelector(":scope > a");
        var hit = !!(a && fileOf(a.getAttribute("href")) === (pcPopupFile || curFile));
        line.classList.toggle("ew-sm-selected", hit);
      });
    }
    var wsOpen = !!(WS.el && !WS.el.hidden && !WS.ovl);
    if (!wsOpen) {
      closePageContentPopup();
    } else if (pcPop && !pcPop.hidden) {
      positionPageContentPop();
    }
  }
  var pcPosBound = false;
  var pcSiteMaxWidth = 0;
  function getSiteMaxPopupWidth(){
    if (pcSiteMaxWidth > 0) return pcSiteMaxWidth;
    if (!pcPop) return 230;
    var body = pcPop.querySelector(".ew-cp-body");
    if (!body) return 230;
    var savedHtml = body.innerHTML;
    var savedW = pcPop.style.getPropertyValue("width");
    var savedMaxW = pcPop.style.getPropertyValue("max-width");
    var savedRight = pcPop.style.getPropertyValue("right");
    var savedVis = pcPop.style.getPropertyValue("visibility");
    var wasHidden = pcPop.hidden;
    pcPop.style.setProperty("visibility", "hidden", "important");
    pcPop.style.setProperty("right", "auto", "important");
    pcPop.style.setProperty("width", "max-content", "important");
    pcPop.style.setProperty("max-width", "none", "important");
    if (wasHidden) pcPop.hidden = false;
    var maxW = 0;
    var popupFiles = {};
    var popupFileCount = 0;
    if (WS.el) {
      [].slice.call(WS.el.querySelectorAll(".ew-cp-body a")).forEach(function(a){
        var lbl = (a.textContent || "").replace(/\s+/g, " ").trim();
        var m = /^(\d+)\./.exec(lbl);
        if (m && +m[1] >= 1 && +m[1] <= 12) {
          var f = fileOf(a.getAttribute("href"));
          if (f) { popupFiles[f] = true; popupFileCount++; }
        }
      });
    }
    var smTpl = document.getElementById("ew-sm-tpl");
    if (smTpl && smTpl.content) {
      [].slice.call(smTpl.content.querySelectorAll(".ew-sm-toc")).forEach(function(toc){
        var tf = fileOf(toc.getAttribute("data-sm-file"));
        if (popupFileCount > 0 && !popupFiles[tf]) return;
        var clone = toc.cloneNode(true);
        [].slice.call(clone.querySelectorAll(".ew-page-toc-subheadings")).forEach(function(n){ n.remove(); });
        body.innerHTML = "";
        body.appendChild(clone);
        [].slice.call(clone.querySelectorAll("a, button, li, div")).forEach(function(el){
          el.style.whiteSpace = "nowrap";
        });
        var popR = pcPop.getBoundingClientRect();
        var bodyNeed = Math.ceil(body.scrollWidth + 16);
        if (bodyNeed > maxW) maxW = bodyNeed;
        [].slice.call(clone.querySelectorAll("a, button")).forEach(function(el){
          var r = el.getBoundingClientRect();
          var elW = Math.max(r.width, el.scrollWidth || 0);
          if (elW > 0) {
            var need = Math.ceil((r.left - popR.left) + elW + 20);
            if (need > maxW) maxW = need;
          }
        });
      });
    }
    if (WS.el) {
      [].slice.call(WS.el.querySelectorAll(".ew-cp-body a")).forEach(function(orig){
        var a = orig.cloneNode(true);
        a.style.whiteSpace = "nowrap";
        a.style.display = "inline-block";
        body.innerHTML = "";
        body.appendChild(a);
        var popR = pcPop.getBoundingClientRect();
        var r = a.getBoundingClientRect();
        if (r.width > 0) {
          var need = Math.ceil(r.right - popR.left + 12);
          if (need > maxW) maxW = need;
        }
      });
    }
    body.innerHTML = savedHtml;
    if (savedW) pcPop.style.setProperty("width", savedW, "important"); else pcPop.style.removeProperty("width");
    if (savedMaxW) pcPop.style.setProperty("max-width", savedMaxW, "important"); else pcPop.style.removeProperty("max-width");
    if (savedRight) pcPop.style.setProperty("right", savedRight, "important"); else pcPop.style.removeProperty("right");
    if (savedVis) pcPop.style.setProperty("visibility", savedVis, "important"); else pcPop.style.removeProperty("visibility");
    if (wasHidden) pcPop.hidden = true;
    if (maxW > 0) pcSiteMaxWidth = Math.max(230, maxW);
    return Math.max(230, maxW);
  }
  function measureLivePopupWidth(){
    if (!pcPop || pcPop.hidden) return 0;
    var savedW = pcPop.style.getPropertyValue("width");
    var savedMaxW = pcPop.style.getPropertyValue("max-width");
    var savedRight = pcPop.style.getPropertyValue("right");
    pcPop.style.setProperty("right", "auto", "important");
    pcPop.style.setProperty("width", "max-content", "important");
    pcPop.style.setProperty("max-width", "none", "important");
    var items = [].slice.call(pcPop.querySelectorAll(".ew-cp-title, .ew-cp-body a, .ew-cp-body button, .ew-cp-body li"));
    var prevWS = items.map(function(el){ var s = el.style.whiteSpace; el.style.whiteSpace = "nowrap"; return s; });
    var popR = pcPop.getBoundingClientRect();
    var need = Math.ceil(Math.max(popR.width, pcPop.scrollWidth || 0) + 12);
    var body = pcPop.querySelector(".ew-cp-body");
    if (body) need = Math.max(need, Math.ceil(body.scrollWidth + 24));
    items.forEach(function(el){
      var r = el.getBoundingClientRect();
      var elW = Math.max(r.width, el.scrollWidth || 0);
      if (elW > 0) need = Math.max(need, Math.ceil((r.left - popR.left) + elW + 24));
    });
    items.forEach(function(el, i){ el.style.whiteSpace = prevWS[i]; });
    if (savedW) pcPop.style.setProperty("width", savedW, "important"); else pcPop.style.removeProperty("width");
    if (savedMaxW) pcPop.style.setProperty("max-width", savedMaxW, "important"); else pcPop.style.removeProperty("max-width");
    if (savedRight) pcPop.style.setProperty("right", savedRight, "important"); else pcPop.style.removeProperty("right");
    return need;
  }
  function positionPageContentPop(){
    if (!pcPop || pcPop.hidden) return;
    var vh = window.innerHeight || 800;
    var vw = window.innerWidth || 1280;
    var wsRect = (WS.el && !WS.el.hidden) ? WS.el.getBoundingClientRect() : { left: 16, top: 16, width: 200, right: 216 };
    var width = Math.min(vw - 32, Math.max(Math.round(wsRect.width), 230, getSiteMaxPopupWidth(), measureLivePopupWidth()));
    pcPop.style.setProperty("right", "auto", "important");
    updatePageShift(document.body.classList.contains("ew-cp-docked"), 0);
    var left = Math.max(14, Math.round(wsRect.right + 8));
    var pf = document.querySelector(".page-frame");
    var pfLeft = pf ? Math.round(pf.getBoundingClientRect().left) : vw;
    var arrowRoom = 30;
    if (pf && desktop() && left + width + arrowRoom > pfLeft) {
      left = Math.max(14, pfLeft - width - arrowRoom);
    }
    if (left + width > vw - 36) left = Math.max(14, vw - width - 36);
    pcPop.style.setProperty("left", left + "px", "important");
    pcPop.style.setProperty("width", width + "px", "important");
    pcPop.style.setProperty("max-width", (vw - 32) + "px", "important");
    [].slice.call(pcPop.querySelectorAll(".ew-cp-body a, .ew-cp-body button")).forEach(function(el){
      el.style.whiteSpace = (width < vw - 32) ? "nowrap" : "";
    });
    var cardH = pcPop.offsetHeight || 220;
    var top = Math.max(16, Math.round((vh - cardH) / 2));
    pcPop.style.setProperty("--ew-pc-center-top", top + "px");
    pcPop.style.setProperty("top", top + "px", "important");
    syncEdgeTab();
  }
  function ensurePcPosObservers(){
    if (pcPosBound) return;
    pcPosBound = true;
    window.addEventListener("resize", positionPageContentPop);
    if (typeof ResizeObserver === "function") {
      var ro = new ResizeObserver(function(){ positionPageContentPop(); });
      if (col) ro.observe(col);
      if (WS.el) ro.observe(WS.el);
      if (pcPop) ro.observe(pcPop);
    }
  }
  function smFill(body){ // Job 937 (Sir, 20 Dec 2026): obey Contents menu flags (Sections, Headings, Short descriptions, Section numbers)
    smBindRollover(body);
    if (!body) return;
    [].slice.call(body.querySelectorAll(".ew-sm-toggle, .ew-sm-toc")).forEach(function(el){
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    [].slice.call(body.querySelectorAll(".ew-sm-open")).forEach(function(el){
      el.classList.remove("ew-sm-open");
    });
    var showSec = document.documentElement.getAttribute("data-ew-menu-sections") === "1";
    var showHead = document.documentElement.getAttribute("data-ew-menu-headings") === "1";
    var showNum = document.documentElement.getAttribute("data-ew-menu-numbers") === "1";
    if (showSec || showHead) {
      var lines = [].slice.call(body.querySelectorAll(".describe-line, .contents-list > li"));
      lines.forEach(function(ln){
        var a = ln.querySelector("a[href]");
        if (!a) return;
        var f = fileOf(a.getAttribute("href"));
        if (!f) return;
        var tocEl = smBlock(f);
        if (!tocEl) return;
        var box = tocEl.cloneNode(true);
        [].slice.call(box.querySelectorAll(".ew-page-toc-subheadings")).forEach(function(n){ n.remove(); });
        if (showNum) {
          var sIdx = 0;
          [].slice.call(box.querySelectorAll(".ew-page-toc-tabs > li")).forEach(function(li){
            var lbl = li.querySelector(":scope > .ew-toc-link, :scope > .ew-toc-head");
            if (!lbl) return;
            sIdx += 1;
            if (!/^\d+\.\s/.test((lbl.textContent || "").trim())) {
              lbl.textContent = sIdx + ". " + lbl.textContent;
            }
          });
        }
        if (box.textContent.trim()) ln.appendChild(box);
      });
    }
    syncPageContentPop();
  }
  function smSettle(){ // Job 731 (replaces Job 596 scroll-to-top): centre the active page block in .ew-cp-body (or top-anchor if taller than panel) in one move
    if (!smWant || !WS.el || WS.el.hidden) return;
    var line = smWant, body = WS.el.querySelector(".ew-cp-body");
    if (!body || !line.isConnected) { smWant = null; return; }
    if (!body.clientHeight) return;
    smWant = null;
    var pad = body.querySelector(":scope > .ew-sm-pad");
    if (pad) pad.parentNode.removeChild(pad);
    var bRect = body.getBoundingClientRect(), lRect = line.getBoundingClientRect();
    var off = lRect.top - bRect.top - body.clientTop + body.scrollTop;
    var target = lRect.height >= body.clientHeight ? off : off - (body.clientHeight - lRect.height) / 2;
    var max = Math.max(0, body.scrollHeight - body.clientHeight);
    body.scrollTop = Math.max(0, Math.min(max, Math.round(target)));
  }
  function smJump(sec, head, para){
    var p = null, h = null, r = null;
    [].slice.call(document.querySelectorAll(".tab-panel[data-sec]")).forEach(function(x){ if (!p && x.getAttribute("data-sec") === sec) p = x; });
    if (!p) return false;
    if (head) [].slice.call(p.querySelectorAll(".subsec[data-heading]")).forEach(function(x){ if (!h && x.getAttribute("data-heading") === head) h = x; });
    if (para) [].slice.call((h || p).querySelectorAll(".row-block[data-para]")).forEach(function(x){ if (!r && x.getAttribute("data-para") === para) r = x; });
    if (!document.documentElement.hasAttribute("data-ew-notabs") && !p.classList.contains("active") && typeof showTab === "function") showTab(p.id);
    var target = null;
    if (r) { var h3 = r.querySelector("h3.row-title"); target = (h3 && h3.getBoundingClientRect().height) ? h3 : r; }
    else if (h) { var h2 = h.querySelector("h2"); target = (h2 && h2.getBoundingClientRect().height) ? h2 : h; }
    if (!target) target = p.querySelector(".ew-sec-heading") || p;
    if (window.ewJump) window.ewJump(target); else if (target.scrollIntoView) target.scrollIntoView();
    return true;
  }
  document.addEventListener("click", function(ev){
    var t = ev.target; // Job 835: clicking a page title navigates normally; + toggles that page's sections & headings
    if (!t || !t.closest || (!t.closest("#ew-contents-pop") && !t.closest("#ew-pagecontent-pop"))) return;
    if (t.closest("#ew-contents-pop")) {
      var ca = t.closest("a[href]");
      if (ca && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
        var labelTxt = (ca.textContent || "").replace(/\s+/g, " ").trim();
        var hrefVal = ca.getAttribute("href") || "";
        var targetFile = fileOf(hrefVal);
        if (/^(?:[1-9]|1[0-2])\.\s/.test(labelTxt) && smBlock(targetFile)) {
          var curF = fileOf(location.pathname);
          if (targetFile && targetFile !== curF) {
            try { sessionStorage.setItem("ew-pc-open", targetFile); } catch (e) {}
            return;
          }
          ev.preventDefault();
          ev.stopPropagation();
          window.scrollTo(0, 0);
          if (pcPop && !pcPop.hidden && pcPopupFile === targetFile) {
            closePageContentPopup();
          } else {
            openPageContentPopup(ca, targetFile, hrefVal, labelTxt);
            syncPageContentPop();
          }
          return;
        } else {
          closePageContentPopup();
        }
      }
    }
    var tg = t.closest(".ew-sm-toggle");
    if (tg) {
      ev.preventDefault(); ev.stopPropagation();
      var ln = tg.closest(".describe-line, .contents-list > li");
      if (!ln) return;
      if (ln.classList.contains("ew-sm-open")) smClose(ln);
      else smOpen(ln, false);
      relayout();
      return;
    }
    var b = t.closest(".ew-sm-toc .ew-toc-link");
    if (!b) return;
    ev.preventDefault();
    var box = b.closest(".ew-sm-toc"), f = box.getAttribute("data-sm-file") || "", sec = b.getAttribute("data-sm-sec") || "", head = b.getAttribute("data-sm-head") || "", para = b.getAttribute("data-sm-para") || "";
    if (fileOf(f) === fileOf(location.pathname) && smJump(sec, head, para)) return;
    try { sessionStorage.setItem(SM_KEY, JSON.stringify({ f: fileOf(f), sec: sec, head: head, para: para })); } catch (e) {}
    location.href = f;
  });
  document.addEventListener("ew-page-swap", function(){ if (WS.el) smFill(WS.el.querySelector(".ew-cp-body")); }); // Sir 22:35: every site
  { // arriving from a section link on another story (Sir 22:35: every site): land on that section once the page has settled
    var smJ = null;
    try { smJ = JSON.parse(sessionStorage.getItem(SM_KEY) || "null"); sessionStorage.removeItem(SM_KEY); } catch (e) {}
    if (smJ && fileOf(smJ.f) === fileOf(location.pathname)) {
      var smGo = function(){ smJump(String(smJ.sec || ""), String(smJ.head || ""), String(smJ.para || "")); };
      if (document.readyState === "complete") smGo(); else window.addEventListener("load", smGo);
    }
  }
  // Job 2025 (Bill Now 1, bot 22, Sir 9 Dec 2026): choosing a story in the Website Stories pop-up opens that story with its Story Contents pop-up
  // already open, in place of Website Stories. One-shot sessionStorage flag, no timer; links elsewhere set nothing.
  var AUTO_KEY = "ew-open-story-contents";
  document.addEventListener("click", function(ev){
    var a = ev.target && ev.target.closest ? ev.target.closest("#ew-contents-pop a[href]") : null;
    if (!a) return;
    if (ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || a.target === "_blank") return;
    try {
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname.replace(/[^\/]*$/, "") !== DIR) return;
      sessionStorage.setItem(AUTO_KEY, JSON.stringify({ f: fileOf(a.getAttribute("href")) }));
    } catch (e) {}
  });
  function autoTake(){ // true when the flag was set for THIS page and it has a Story Contents tab; the flag is always removed
    var raw = null, f = null;
    try { raw = sessionStorage.getItem(AUTO_KEY); sessionStorage.removeItem(AUTO_KEY); f = raw ? JSON.parse(raw) : null; } catch (e) { return false; }
    return !!(f && f.f && fileOf(f.f) === fileOf(location.pathname) && document.querySelector('.tab-panel[data-sec^="pc"]') && !scHidden()); // BIL-269: no auto-open when switched off
  }
  // Job 635 (Sir, 15 Dec 2026): iPad and other touch devices. A tap on a story title that has contents sets this one-shot flag (see the click handler above); the overlay keeps no state
  // across page loads, so the story's page used to arrive with no pop-up at all (the Job 2025 flag above only ever opens Story Contents, and not at all when this page's Story Contents button is off).
  // On arrival, for THIS page, the flag is taken (always removed) and the Website Menu overlay opens again, its list already expanded on this story by smFill.
  var OVL_KEY = "ew-open-stories-overlay";
  function ovlTake(){
    var raw = null, f = null;
    try { raw = sessionStorage.getItem(OVL_KEY); sessionStorage.removeItem(OVL_KEY); f = raw ? JSON.parse(raw) : null; } catch (e) { return false; }
    return !!(f && f.f && fileOf(f.f) === fileOf(location.pathname));
  }
  function autoState(){ if (desktop()) { setState(WS.key, { open: false }); setState(SC.key, { open: true, slid: false }); } }
  document.addEventListener("ew-page-swap", function(){ if (ovlTake() && !desktop()) { autoTake(); showOverlay(WS); return; } if (!autoTake()) return; if (desktop()) autoState(); else showOverlay(SC); }); // soft page swap: runs before the sync below
  window.addEventListener("resize", function(){ sync(false); });
  window.addEventListener("pageshow", function(){ sync(true); });
  function restorePendingPagePopup(){
    if (!desktop() || !WS.el || WS.el.hidden) return;
    var pending = "";
    try { pending = sessionStorage.getItem("ew-pc-open") || ""; } catch (e) {}
    var curF = fileOf(location.pathname);
    if (!pending || pending !== curF) return;
    try { sessionStorage.removeItem("ew-pc-open"); } catch (e) {}
    var matchA = null;
    [].slice.call(WS.el.querySelectorAll(".ew-cp-body a[href]")).forEach(function(a){
      if (!matchA && fileOf(a.getAttribute("href")) === curF) matchA = a;
    });
    if (matchA) {
      var lbl = (matchA.textContent || "").replace(/\s+/g, " ").trim();
      openPageContentPopup(matchA, curF, matchA.getAttribute("href") || curF, lbl);
      syncPageContentPop();
    }
  }
  document.addEventListener("ew-page-swap", function(){ sync(false); restorePendingPagePopup(); });
  // Job 617 (Sir, 14 Dec 2026): desktop only. Click on the page content: the page comes to the front, the pop-up goes behind it (still in the DOM). Click on the pop-up or on the area beside the page: the pop-up comes back to the front. A click on the pop-up while it is behind only brings it forward and does not follow a link. Phones and tablets are unchanged.
  var behindClick = false;
  function popShowing(){ return !!(col && !col.hidden); }
  function setBehind(on){
    if (!desktop()) { document.documentElement.classList.remove("ew-cp-behind"); return; }
    if (on) setActiveLayer("page");
    else setActiveLayer(pcPop && !pcPop.hidden ? "pc" : "ws");
  }
  document.addEventListener("pointerdown", function(ev){
    var t = ev.target;
    if (!desktop() || !popShowing() || !t || !t.closest) return;
    if (t.closest("#ew-cp-col") || t.closest("#ew-pagecontent-pop") || t.closest(".ew-panel-arrow")) {
      if (document.documentElement.classList.contains("ew-cp-behind")) { behindClick = true; setBehind(false); ev.preventDefault(); ev.stopPropagation(); }
      return;
    }
    if (t.closest(".ew-menu-btn") || t.closest(".ew-burger") || t.closest("a.site")) return;
    if (t.closest("[data-notes-toggle]") && document.getElementById("ew-bible-refs")) return;  // GEN-042: the Bible Refs button leaves open menus as they are
    var tb = t.closest(".tab");
    if (tb && ((WS && WS.isTab(tb)) || (SC && SC.isTab(tb)))) return;
    if (t.closest(".page-frame")) setBehind(true);
    else setBehind(false);
  }, true);
  document.addEventListener("click", function(ev){ if (behindClick) { behindClick = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
  document.addEventListener("dblclick", function(ev){ if (behindClick) { behindClick = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
  // Sir 18:23f (bot 25): a tap/click outside an open pop-up closes it (desktop: ends the push and clears the stored state).
  // Openers (fixed arrows, the Website Stories / Story Contents tabs, the site title) and taps inside the pop-up are not outside.
  // A tucked pop-up is left tucked.
  var swallow = false;
  function burgerUnderDim(ev){
    var under = document.elementsFromPoint(ev.clientX, ev.clientY).find(function(e){ return e.id !== "ew-cp-dim"; });
    return under && under.closest(".ew-burger-btn, .ew-burger-menu .ew-burger-item");
  }
  window.addEventListener("click", function(ev){
    if (!swallow) return;
    swallow = false;
    ev.preventDefault();
    ev.stopPropagation();
    var burger = burgerUnderDim(ev);
    if (burger) {
      if (burger.hasAttribute("data-settings-open")) ewToggleBothContents();
      burger.click();
    }
  }, true);
  document.addEventListener("pointerdown", function(ev){
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("#ew-cp-col") || t.closest(".ew-menu-btn")) return;
    if (t.closest(".ew-burger-menu")) {
      if (dim && !dim.hidden && t.closest("[data-settings-open]")) ewToggleBothContents();
      return;
    }
    if (t.id === "ew-cp-dim") {
      swallow = true; setTimeout(function(){ swallow = false; }, 600);
      if (burgerUnderDim(ev)) return; // Keep the side menus open while using the burger menu.
    }
    else if (t.closest("a.site")) return;
    if (t.closest("[data-ew-contents-toggle]")) return;
    var tb = t.closest(".tab");
    if (tb && (WS.isTab(tb) || SC.isTab(tb))) return;
    if (desktop() && t.id !== "ew-cp-dim") return; // job2040 (Bill Now 1, 9 Dec 2026, Sir 22:13): on desktop a click, selection or typing in the page content no longer closes the pop-ups (they close on their Hide button, Escape, or the dim on narrow windows/touch)
    pops.forEach(function(o){
      if (o.ovl) { closeOverlay(o); return; }
      if (o.el && !o.el.hidden && !o.slid && desktop()) closePop(o);
    });
  }, true);
  document.addEventListener("keydown", function(ev){ // job2040 (Bill Now 1, 9 Dec 2026): Escape closes the open Website Stories / Story Contents pop-up (same as its Hide button)
    if (ev.key !== "Escape") return;
    pops.forEach(function(o){
      if (o.ovl) closeOverlay(o);
      else if (o.el && !o.el.hidden && !o.slid) closePop(o);
    });
  });
  var storyOvl = ovlTake(); // Job 635
  var autoOpen = autoTake();
  if (autoOpen) autoState();
  // Sir 10 Dec 2026 11:51 (Job 513, bot 19): the 10-Minute Stories homepage opens the Website Stories pop-up on load,
  // on desktop/laptop only (the existing desktop() test: hover:hover + pointer:fine + min-width 800px, not an iPad-as-Mac). Never on phones.
  var homeOpen = !autoOpen && fileOf(location.pathname) === "index.html" && (!tpl.hasAttribute("data-root") || location.pathname.replace(/[^\/]*$/, "") === DIR); // 12 Dec 2026 (Sir, BIL-294): every site's homepage, no site-name check
  if (homeOpen && desktop()) {
    setState(WS.key, { open: true, slid: false });
    setState(SC.key, { open: false });
  }
  document.addEventListener("ew-sc-visibility", function(){ // 11 Dec 2026 (Sir): the Develop tick box was ticked or unticked in the Builder preview
    var h = scHidden();
    if (h) { setState(SC.key, { open: false }); if (SC.ovl) closeOverlay(SC); }
    pageButtons();
    sync(true);
  });
  // 12 Dec 2026 (Sir, Pop-up Menu & Button Spec, job 577, rule 3; replaces the Job 523 10MS-only relabel): every site. The page button reads "Contents"
  // when this page's content-menu flag is on (html data-ew-cm="1" turns it teal #006d8f), otherwise "Menu" (deep teal #1f6f78).
  function pageButtons(){
    var on = cmOn();
    document.documentElement.setAttribute("data-ew-cm", on ? "1" : "0");
    document.querySelectorAll('.tab[data-contents="1"]').forEach(function(b){
      var want = on ? CL : ML; // 12 Dec 2026 addendum 5: labels editable by Sir in Develop (website.json menuButtonLabel / contentsButtonLabel)
      if (b.textContent.trim() !== want) b.textContent = want;
      b.setAttribute("aria-label", on ? CL : ML);
      if (FL) b.setAttribute("data-ew-label", on ? "contentsButtonLabel" : "menuButtonLabel"); // Job 610
      b.classList.toggle("ew-btn-contents", on); b.classList.toggle("ew-btn-menu", !on); // 12 Dec 2026 (Sir, BIL-290): page button takes the shared class of what it shows
    });
    document.querySelectorAll(".ew-menu-btn").forEach(function(b){ if (b.textContent.trim() !== ML) b.textContent = ML; if (FL) b.setAttribute("data-ew-label", "menuButtonLabel"); }); // homepage Menu button takes the Menu label (Job 610: data-ew-label)
    document.querySelectorAll(".ew-burger-stories").forEach(function(b){ if (b.textContent.trim() !== ML) b.textContent = ML; }); // 12 Dec 2026 (Sir, BIL-287): burger entry from the same shared label
    var pbx = document.querySelector('.tab[data-contents="1"]'), pcx = !!(pbx && pbx.classList.contains("ew-btn-contents"));
    document.querySelectorAll(".ew-burger-btn").forEach(function(bb){ bb.classList.toggle("ew-btn-contents", pcx); bb.classList.toggle("ew-btn-menu", !pcx); }); // 12 Dec 2026 (Sir, BIL-290): burger button matches the live page button
    pops.forEach(function(o){ if (o.el) drawReps(o); });
  }
  pageButtons();
  sync(true);
  restorePendingPagePopup();
  if (storyOvl && !desktop()) showOverlay(WS); // Job 635: touch: story title tapped in the Website Menu overlay; this story's page opens with the overlay showing and the story expanded
  else if (autoOpen && !desktop()) showOverlay(SC);
  else if (homeOpen && !desktop()) showOverlay(WS); // BIL-294: phones and tablets get the Website Menu as the overlay on homepage load
  // Keep a side menu built from existing navigation in step with that navigation.
  if (document.querySelector("[data-ew-contents-source]") || tpl.hasAttribute("data-load-home")) {
    var navigationTimer = null;
    var observed = new Set();
    function refreshNavigation(){
      clearTimeout(navigationTimer);
      navigationTimer = setTimeout(function(){
        observeNavigation();
        if (!WS.el || WS.el.hidden) return;
        var html = WS.source();
        if (WS.filled !== html) {
          fill(WS, html);
          smFill(WS.el.querySelector(".ew-cp-body"));
          relayout();
        }
      }, 80);
    }
    var navigationObserver = new MutationObserver(refreshNavigation);
    function observeNavigation(){
      var targets = [tpl];
      document.querySelectorAll("[data-ew-contents-source]").forEach(function(source){
        if (source.tagName === "IFRAME") {
          try { if (source.contentDocument && source.contentDocument.body) targets.push(source.contentDocument.body); } catch (e) {}
        } else targets.push(source);
      });
      targets.forEach(function(target){
        if (observed.has(target)) return;
        observed.add(target);
        navigationObserver.observe(target, {childList:true, subtree:true, attributes:true, attributeFilter:["hidden"]});
      });
    }
    document.querySelectorAll("iframe[data-ew-contents-source]").forEach(function(frame){
      frame.addEventListener("load", refreshNavigation);
    });
    observeNavigation();
  }
  document.addEventListener("click", function(ev){
    var item = ev.target.closest && ev.target.closest("#ew-contents-pop [data-ew-nav-item]");
    if (!item) return;
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    var target = shownNavigation[Number(item.getAttribute("data-ew-nav-item"))];
    if (target && target.isConnected) {
      ev.preventDefault();
      target.click();
    }
  });
  // Job 1421 (Sir, 28 Dec 2026): when a section is renamed on the page, update the section name in the Page Menu, Contents panel, #ew-sm-tpl template, Website Menu, and section heading immediately.
  var secLine = document.getElementById("ew-sec-line");
  if (secLine) {
    secLine.addEventListener("ew-sec-rename", function(ev){
      var d = ev && ev.detail;
      if (!d || !d.sec || !d.name) return;
      var sec = String(d.sec), name = String(d.name);
      var h = document.getElementById("sec-" + sec);
      if (h) h.textContent = name;
      var panel = null;
      [].slice.call(document.querySelectorAll(".tab-panel[data-sec]")).forEach(function(p){
        if (!panel && p.getAttribute("data-sec") === sec) panel = p;
      });
      var pid = panel ? panel.id : "";
      function syncBtns(root){
        if (!root) return;
        [].slice.call(root.querySelectorAll(".ew-toc-link[data-sm-sec]:not([data-sm-head])")).forEach(function(b){
          if (b.getAttribute("data-sm-sec") === sec) b.textContent = name;
        });
        if (pid) {
          [].slice.call(root.querySelectorAll(".ew-toc-link[data-toc-tab]:not([data-toc-head])")).forEach(function(b){
            if (b.getAttribute("data-toc-tab") === pid) b.textContent = name;
          });
        }
      }
      syncBtns(document.getElementById("ew-pagecontent-pop"));
      syncBtns(document.getElementById("ew-contents-pop"));
      [].slice.call(document.querySelectorAll('.tab-panel[data-sec^="pc"]')).forEach(syncBtns);
      var smTpl = document.getElementById("ew-sm-tpl");
      if (smTpl && smTpl.content) syncBtns(smTpl.content);
      if (pcPop && !pcPop.hidden) positionPageContentPop();
    });
  }
})();
