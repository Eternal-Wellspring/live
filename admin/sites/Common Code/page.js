// Shared behaviour for website pages.
// Each script tag names the sections to run at that point in the page.
(function () {
  var pageScript = document.currentScript;
  if (!pageScript) return;

  var sections = {
    "right-align": function () {
      if (window.ewRightAlignBound) return;
      window.ewRightAlignBound = true;
      function fine(){ return !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) && !(/Mac/i.test(navigator.platform || "") && (navigator.maxTouchPoints || 0) > 1); }
      function showing(){
        return [].slice.call(document.querySelectorAll(".ew-cp")).some(function(e){
          if (!e || e.hidden) return false;
          if (e.classList.contains("ew-cp-slid") || e.classList.contains("ew-cp-gone")) return false;
          var c = getComputedStyle(e);
          return c.display !== "none" && c.visibility !== "hidden";
        });
      }
      function sync(){
        var on = fine() && showing() && !document.body.classList.contains("ew-cp-docked");
        if (document.body.classList.contains("ew-cp-right") !== on) document.body.classList.toggle("ew-cp-right", on);
      }
      var queued = false;
      function soon(){ if (queued) return; queued = true; requestAnimationFrame(function(){ queued = false; sync(); }); }
      try { new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style"] }); } catch (e) {}
      window.addEventListener("resize", soon);
      window.addEventListener("load", soon);
      window.addEventListener("pageshow", soon);
      document.addEventListener("click", soon, true);
      sync();
    },

    "current-section": function () {
      if (window.ewCpCurrentBound) return;
      window.ewCpCurrentBound = true;
      function activePanel(){ return document.querySelector(".tab-panel.active[id]"); }
      function currentSub(panel){
        if (!panel) return null;
        var subs = [].slice.call(panel.querySelectorAll(".subsec[data-heading]")).filter(function(s){ var r = s.getBoundingClientRect(); return r.height > 0 || r.width > 0; });
        if (!subs.length) return null;
        var st = document.querySelector(".stick-top"), line = (st ? st.getBoundingClientRect().bottom : 0) + 24, cur = subs[0];
        subs.forEach(function(s){ if (s.getBoundingClientRect().top <= line) cur = s; });
        var doc = document.documentElement;
        if ((window.pageYOffset || doc.scrollTop || 0) + window.innerHeight >= doc.scrollHeight - 2) cur = subs[subs.length - 1];
        return cur.getAttribute("data-heading");
      }
      function setCur(el, on){
        if (el.classList.contains("ew-cp-current") !== on) el.classList.toggle("ew-cp-current", on);
        if (on) { if (el.getAttribute("aria-current") !== "true") el.setAttribute("aria-current", "true"); }
        else if (el.getAttribute("aria-current") === "true") el.removeAttribute("aria-current");
      }
      function sync(){
        var pop = document.getElementById("ew-storycontent-pop");
        if (!pop) return;
        var panel = activePanel(), tab = panel ? panel.id : "", sub = currentSub(panel);
        var items = [].slice.call(pop.querySelectorAll(".ew-cp-body .ew-toc-link[data-toc-tab]"));
        items.forEach(function(b){
          var same = b.getAttribute("data-toc-tab") === tab, isSub = b.hasAttribute("data-toc-heading");
          setCur(b, same && (isSub ? b.getAttribute("data-toc-heading") === sub : true));
        });
        var any = items.some(function(b){ return b.classList.contains("ew-cp-current"); });
        if (pop.classList.contains("ew-cp-has-current") !== any) pop.classList.toggle("ew-cp-has-current", any);
      }
      var queued = false;
      function soon(){ if (queued) return; queued = true; requestAnimationFrame(function(){ queued = false; sync(); }); }
      try { new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style"] }); } catch (e) {}
      window.addEventListener("scroll", soon, { passive: true });
      window.addEventListener("resize", soon);
      window.addEventListener("load", soon);
      window.addEventListener("pageshow", soon);
      window.addEventListener("hashchange", soon);
      document.addEventListener("click", soon, true);
      document.addEventListener("ew-page-swap", soon);
      sync();
    },

    tabs: function () {
      function ewJump(h){ // BIL-293: jump so the heading sits just under the sticky header; instant, then re-applied while the layout settles (phone overlay closing, images loading); the newest jump wins
        var tok = window.__ewJumpTok = (window.__ewJumpTok || 0) + 1;
        function go(){
          if (tok !== window.__ewJumpTok || !h) return;
          var st = document.querySelector(".stick-top"), want = (st ? st.getBoundingClientRect().height : 0) + 12, top = h.getBoundingClientRect().top;
          if (Math.abs(top - want) > 2) window.scrollTo({ top: Math.max(0, top + (window.pageYOffset || 0) - want), behavior: "instant" });
        }
        go();
        requestAnimationFrame(function(){ requestAnimationFrame(go); });
        [150, 400, 900].forEach(function(t){ setTimeout(go, t); });
      }
      window.ewJump = ewJump;
      function showTab(id){
        if (!id || !document.getElementById(id)) return;
        if (document.documentElement.hasAttribute("data-ew-notabs")) { // BIL-293: no tabs, every section is on the page; a link to a section scrolls to its heading
          var np = document.getElementById(id);
          if (!window.__ewTabsLive || !np.classList.contains("active")) return;
          window.ewJump(np.querySelector(".ew-sec-heading") || np);
          return;
        }
        document.querySelectorAll(".tab[data-tab]").forEach(function(b){ b.classList.toggle("active", b.dataset.tab===id); });
        document.querySelectorAll(".tab-panel").forEach(function(p){ p.classList.toggle("active", p.id===id); });
        document.querySelectorAll(".end-sub-tabs").forEach(function(el){ el.hidden = el.getAttribute("data-for") !== id; });
        var panel = document.getElementById(id);
        if (panel) {
          panel.querySelectorAll(".ew-hidden-sub").forEach(function(btn){
            btn.classList.remove("open");
            btn.setAttribute("aria-expanded", "false");
            var wrap = btn.closest && btn.closest(".subsec");
            if (wrap) wrap.classList.remove("open");
          });
        }
        if (window.ewFitHead) requestAnimationFrame(function(){ window.ewFitHead(); });
        if (window.ewAudioShow && window.ewAudioShow.onTab) window.ewAudioShow.onTab();
      }
      function scrollToTabRow(){
        var el = document.querySelector(".stick-top") || document.querySelector(".tab-dock");
        var y = 0, n, probe;
        if (el && el.parentNode) {
          probe = document.createElement("div");
          el.parentNode.insertBefore(probe, el);
          n = probe;
          while (n) { y += n.offsetTop; n = n.offsetParent; }
          el.parentNode.removeChild(probe);
        }
        y = Math.max(0, y);
        window.scrollTo(0, y);
      }
      function pageFile(href){
        var path = String(href || "").split("#")[0].split("?")[0];
        return path ? path.split("/").pop() : "";
      }
      function isHomeName(f){
        f = String(f || "");
        return f === "home.html" || f === "index.html" || f === "1-home.html";
      }
      function samePage(href){
        var file = pageFile(href);
        var here = pageFile(location.pathname) || "index.html";
        if (!file || file === here) return true;
        return isHomeName(file) && isHomeName(here);
      }
      function tabFromHref(href){
        var i = String(href || "").indexOf("#");
        return i >= 0 ? href.slice(i + 1) : "";
      }
      Object.assign(window, {ewJump: ewJump, showTab: showTab, scrollToTabRow: scrollToTabRow, pageFile: pageFile, isHomeName: isHomeName, samePage: samePage, tabFromHref: tabFromHref});
      document.addEventListener("click", function(ev){
        var sub = ev.target.closest(".sub-tab");
        if (sub && sub.dataset.sub) {
          var wrap = sub.closest(".tab-panel");
          if (!wrap) {
            var end = sub.closest(".end-sub-tabs");
            var forId = end && end.getAttribute("data-for");
            wrap = forId ? document.getElementById(forId) : null;
          }
          if (!wrap) return;
          var id = sub.dataset.sub;
          wrap.querySelectorAll(".sub-tab").forEach(function(b){ b.classList.toggle("active", b.dataset.sub===id); });
          wrap.querySelectorAll(".sub-tab-panel").forEach(function(p){ p.classList.toggle("active", p.dataset.sub===id); });
          var endBar = document.querySelector('.end-sub-tabs[data-for="' + wrap.id + '"]');
          if (endBar) endBar.querySelectorAll(".sub-tab").forEach(function(b){ b.classList.toggle("active", b.dataset.sub===id); });
          if (window.ewFitHead) requestAnimationFrame(function(){ window.ewFitHead(); });
          return;
        }
        var btn = ev.target.closest(".tab");
        if (btn && btn.dataset.tab) {
          var id = btn.dataset.tab;
          showTab(id);
          if (id && location.hash.slice(1) !== id) {
            if (history.replaceState) history.replaceState(null, "", "#" + id);
            else location.hash = id;
          }
          scrollToTabRow();
          return;
        }
        var titleLink = ev.target.closest("a.page-title-link");
        if (titleLink) {
          var href = titleLink.getAttribute("href") || "";
          var homeTab = tabFromHref(href);
          var edit = ev.target.closest("[contenteditable=true]");
          if (edit && document.activeElement === edit) {
            ev.preventDefault();
            return;
          }
          if (samePage(href) && homeTab) {
            ev.preventDefault();
            showTab(homeTab);
            if (history.replaceState) history.replaceState(null, "", "#" + homeTab);
            else location.hash = homeTab;
            window.scrollTo(0, 0);
            return;
          }
        }
        var a = ev.target.closest(".contents-list a");
        if (!a) return;
        if (!samePage(a.getAttribute("href") || "")) return;
        ev.preventDefault();
        var tid = tabFromHref(a.getAttribute("href") || "") || "s" + pageScript.getAttribute("data-start-tab");
        showTab(tid);
        if (tid && history.replaceState) history.replaceState(null, "", "#" + tid);
        else if (tid) location.hash = tid;
        window.scrollTo(0, 0);
      });
      window.addEventListener("hashchange", function(){
        if (location.hash) showTab(location.hash.slice(1));
        window.scrollTo(0, 0);
      });
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      var __ewHashStart = window.__ewHashStart = !!location.hash;
      var startTab = window.startTab = location.hash ? location.hash.slice(1) : "s" + pageScript.getAttribute("data-start-tab");
      if (location.hash && history.replaceState) history.replaceState(null, "", location.pathname + location.search);
      showTab(startTab);
      window.scrollTo(0, 0);
      window.addEventListener("load", function(){ window.scrollTo(0, 0); });
      window.__ewTabsLive = true; // BIL-293: noTabs pages only scroll on a real jump, never on the start-up showTab
      if (__ewHashStart && document.documentElement.hasAttribute("data-ew-notabs")) window.addEventListener("load", function(){ showTab(startTab); });
    },

    video: function () {
      if (window.ewVideoBound) return;
      window.ewVideoBound = true;
      var d = document;
      function rate(v){
        var n = parseFloat(v.getAttribute("data-speed"));
        if (!(n >= 25 && n <= 400)) n = 100;
        return n / 100;
      }
      function apply(v){
        if (!v || v.tagName !== "VIDEO" || !v.classList || !v.classList.contains("col-vid")) return;
        var r = rate(v);
        try { v.defaultPlaybackRate = r; v.playbackRate = r; } catch (e) {}
      }
      function ratio(v){
        if (v.videoWidth && v.videoHeight) v.style.setProperty("--ew-vr", (v.videoWidth / v.videoHeight).toFixed(4));
      }
      // Normal view: the whole video fits in the window below the sticky header and tabs.
      function fit(){
        var top = 0;
        d.querySelectorAll(".stick-top").forEach(function(el){ top = Math.max(top, el.offsetHeight || 0); });
        var room = Math.max(120, (window.innerHeight || d.documentElement.clientHeight || 600) - top - 24);
        d.documentElement.style.setProperty("--ew-vid-room", room + "px");
      }
      d.addEventListener("loadedmetadata", function(e){ if (e.target && e.target.tagName === "VIDEO") { ratio(e.target); apply(e.target); } }, true);
      var started = typeof WeakSet === "function" ? new WeakSet() : null;
      d.addEventListener("play", function(e){
        var v = e.target;
        if (started && started.has(v)) return;
        if (started) started.add(v);
        apply(v);
      }, true);
      function reapply(){ d.querySelectorAll("video.col-vid").forEach(function(v){ setTimeout(function(){ apply(v); }, 0); }); fit(); }
      d.addEventListener("fullscreenchange", reapply);
      d.addEventListener("webkitfullscreenchange", reapply);
      d.addEventListener("webkitendfullscreen", function(e){ apply(e.target); }, true);
      function all(){
        fit();
        d.querySelectorAll("video.col-vid").forEach(function(v){ if (v.readyState > 0) ratio(v); apply(v); });
      }
      window.addEventListener("resize", fit);
      window.addEventListener("orientationchange", fit);
      window.addEventListener("load", fit);
      d.addEventListener("ew-page-swap", all);
      if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", all);
      else all();
    },

    environment: function () {
      // Job 689 (Sir, 16 Dec 2026 18:07): on a Test (or Live) page served under /test/ (or /live/), the Eternal Wellspring
      // heading link goes to that environment's own home (/test/sites/), never back to the builder's Develop view at "/".
      // BIL-082 (Sir, 29 Dec 2026): Develop too, including the editor's /create-preview/ frame. On the web it stays "/".
      // window.ewEnvHome() is shared with the page-swap code below.
      window.ewEnvHome = function(){
        var p = String(location.pathname || "");
        try { if (p.indexOf("/create-preview/") === 0) p = String(window.parent.location.pathname || ""); } catch (e) {}
        if (p.indexOf("/develop/") === 0) return "/develop/sites/";
        if (p.indexOf("/admin/") === 0) return "/admin/";
        if (p.indexOf("/test/") === 0) return "/test/sites/";
        if (p.indexOf("/live/") === 0) return "/live/sites/";
        return "/";
      };
      var home = window.ewEnvHome();
      document.querySelectorAll("a.ew-mark").forEach(function(a){ a.href = home; });
    },

    fullscreen: function () {
      function isFull(){
        return !!(document.fullscreenElement || document.webkitFullscreenElement);
      }
      function paint(){
        var btn = document.getElementById("ew-full");
        if (btn) btn.textContent = isFull() ? "Exit Full Screen" : "Full Screen";
      }
      function go(){
        if (isFull()) {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          return;
        }
        var el = document.documentElement;
        var req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
        if (req) req.call(el);
      }
      function pageFile(href){
        var path = String(href || "").split("#")[0].split("?")[0];
        return path ? path.split("/").pop() : "";
      }
      function hereFile(){
        return pageFile(location.pathname) || "index.html";
      }
      function isHomeName(f){
        f = String(f || "");
        return f === "home.html" || f === "index.html" || f === "1-home.html";
      }
      function isOtherHtml(href){
        var file = pageFile(href);
        var here = hereFile();
        if (!file || !/\.html$/i.test(file)) return false;
        if (file === here) return false;
        if (isHomeName(file) && isHomeName(here)) return false;
        return true;
      }
      function swapTo(href){
        fetch(href, { credentials: "same-origin" })
          .then(function(r){ if (!r.ok) throw new Error("nav"); return r.text(); })
          .then(function(html){
            var doc = new DOMParser().parseFromString(html, "text/html");
            var next = doc.querySelector(".page-frame");
            var cur = document.querySelector(".page-frame");
            if (!next || !cur) { location.href = href; return; }
            cur.innerHTML = next.innerHTML;
            document.title = doc.title;
            var dp = doc.documentElement.getAttribute("data-page");
            if (dp) document.documentElement.setAttribute("data-page", dp);
            var fmt = doc.getElementById("ew-format");
            var mine = document.getElementById("ew-format");
            if (fmt && mine) mine.textContent = fmt.textContent;
            try { history.pushState({ ew: 1 }, "", href); } catch (e) {}
            paint();
            var hash = "";
            var hi = String(href).indexOf("#");
            if (hi >= 0) hash = href.slice(hi + 1);
            if (hash && window.showTab) window.showTab(hash);
            document.dispatchEvent(new Event("ew-page-swap"));
            window.scrollTo(0, 0);
            document.querySelectorAll("a.ew-mark").forEach(function(a){
              a.href = window.ewEnvHome ? window.ewEnvHome() : "/";  // Job 689
            });
          })
          .catch(function(){ location.href = href; });
      }
      document.addEventListener("click", function(ev){
        if (ev.target.closest("#ew-full")) {
          ev.preventDefault();
          go();
          return;
        }
        if (!isFull()) return;
        var a = ev.target.closest("a.page-nav, .contents-list a");
        if (!a) return;
        var href = a.getAttribute("href") || "";
        if (!href || href.charAt(0) === "#") return;
        if (!isOtherHtml(href)) return;
        ev.preventDefault();
        swapTo(href);
      });
      window.addEventListener("popstate", function(){
        if (!isFull()) return;
        swapTo(location.pathname + location.search + location.hash);
      });
      document.addEventListener("fullscreenchange", paint);
      document.addEventListener("webkitfullscreenchange", paint);
      paint();
    },

    responsive: function () {
      function isPhone(){
        var ua = navigator.userAgent || "";
        if (/iPad/i.test(ua)) return false;
        if (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1) return false;
        if (/iPhone|iPod/i.test(ua)) return true;
        if (/Android/i.test(ua) && /Mobile/i.test(ua)) return true;
        return false;
      }
      function markPhone(){
        var phone = isPhone();
        document.documentElement.classList.toggle("ew-phone", phone);
        // Job 1438: any window as narrow as a phone (500px or less) also stacks columns, so text and footnote numbers fit.
        var portrait = window.matchMedia && window.matchMedia(phone ? "(orientation: portrait)" : "(max-width: 500px)").matches;
        document.documentElement.classList.toggle("ew-portrait", !!portrait);
        var btn = document.getElementById("ew-full");
        if (btn) {
          if (phone) btn.style.setProperty("display", "none", "important");
          else btn.style.removeProperty("display");
        }
      }
      function contentHeight(col){
        var inner = col.querySelector(".col-text") || col;
        var kids = [];
        for (var i = 0; i < inner.children.length; i++) {
          var ch = inner.children[i];
          if (ch.classList && ch.classList.contains("col-pic-alt") && !String(ch.textContent || "").trim()) continue;
          kids.push(ch);
        }
        var body = 0;
        if (kids.length) {
          body = Math.round(kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top);
        } else {
          body = inner.scrollHeight;
        }
        var cs = getComputedStyle(col);
        var pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        return Math.max(1, body + pad);
      }
      function equalisePics(){
        var portrait = document.documentElement.classList.contains("ew-portrait");
        document.querySelectorAll(".para").forEach(function(row){
          var panel = row.closest(".tab-panel");
          if (panel && !panel.classList.contains("active")) return;
          if (row.clientWidth < 8) return;
          var cols = [];
          for (var i = 0; i < row.children.length; i++) {
            var el = row.children[i];
            if (el.classList && el.classList.contains("col") && !el.classList.contains("col-footnotes")) cols.push(el);
          }
          var pics = [];
          var textCol = null;
          function photoCol(c){
            var imgs = c.querySelectorAll("img.col-pic");
            var i, hasBlockPic = false;
            for (i = 0; i < imgs.length; i++) {
              if (!imgs[i].getAttribute("data-intext")) { hasBlockPic = true; break; }
            }
            if (!hasBlockPic) return false;
            // POG-006 v2: a prose+banner column (text alongside a block image) must stay flexible so col-bibleref fits cleanly
            var ct = c.querySelector(".col-text") || c;
            var clone = ct.cloneNode(true);
            clone.querySelectorAll("img, .col-pic-cap, .col-pic-alt, .col-pic-note").forEach(function(n){ n.remove(); });
            if ((clone.textContent || "").replace(/\s+/g, "").length > 0) return false;
            return true;
          }
          cols.forEach(function(c){
            if (photoCol(c)) pics.push(c);
            else if (!textCol) textCol = c;
          });
          if (!pics.length) return;
          function clearPicSize(picCol){
            var img = picCol.querySelector("img.col-pic");
            if (!img) return;
            img.style.height = "";
            img.style.maxHeight = "";
            img.style.width = "";
            img.style.maxWidth = "";
            img.style.objectFit = "";
            img.style.objectPosition = "";
            picCol.style.flex = "";
            picCol.style.width = "";
            picCol.style.maxWidth = "";
            picCol.style.minWidth = "";
            picCol.style.marginLeft = "";
            picCol.style.marginRight = "";
          }
          pics.forEach(function(picCol){  // Save fix: remember the stored inline picture style once
            var simg = picCol.querySelector("img.col-pic");
            if (simg && !simg.hasAttribute("data-ew-pic-style")) simg.setAttribute("data-ew-pic-style", simg.getAttribute("style") || "");
          });
          pics.forEach(clearPicSize);
          if (portrait) return;
          if (row.closest(".ew-audio-show") && window.matchMedia && window.matchMedia("(max-width: 760px)").matches) return;
          var rowW = row.clientWidth;
          for (var fi = 0; fi < row.children.length; fi++) {
            var fel = row.children[fi];
            if (fel.classList && fel.classList.contains("col-footnotes") && fel.offsetWidth > 0) {
              rowW = Math.max(80, rowW - fel.offsetWidth - 8);
            }
          }
          var nCols = Math.max(1, cols.length);
          var maxPic = Math.max(1, Math.floor(rowW / nCols));
          function setPic(picCol, tw, capPct){
            var img = picCol.querySelector("img.col-pic");
            if (!img) return;
            var nw = img.naturalWidth || img.width;
            var nh = img.naturalHeight || img.height;
            if (!nw || !nh) return;
            tw = Math.max(1, Math.round(tw));
            var ih = Math.round(tw * nh / nw);
            img.style.boxSizing = "border-box";
            img.style.width = tw + "px";
            img.style.maxWidth = tw + "px";
            img.style.height = ih + "px";
            img.style.maxHeight = ih + "px";
            img.style.objectFit = "fill";
            img.style.objectPosition = "center center";
            picCol.style.flex = "0 0 " + tw + "px";
            picCol.style.width = tw + "px";
            picCol.style.maxWidth = (capPct != null ? capPct : (100 / nCols)) + "%";
            picCol.style.minWidth = "0";
          }
          function placePhoto(picCol){
            var n = 0;
            var i;
            for (i = 0; i < row.children.length; i++) {
              if (row.children[i].classList && row.children[i].classList.contains("col")) n++;
            }
            if (n !== 1 || !picCol.style.width) return;
            var align = (getComputedStyle(picCol).textAlign || "").toLowerCase();
            if (align === "center" || align === "centre") {
              picCol.style.marginLeft = "auto";
              picCol.style.marginRight = "auto";
            } else if (align === "right" || align === "end") {
              picCol.style.marginLeft = "auto";
              picCol.style.marginRight = "0px";
            } else {
              picCol.style.marginLeft = "0px";
              picCol.style.marginRight = "auto";
            }
          }
          var growCol = null;
          pics.forEach(function(picCol){
            var pct = parseFloat(picCol.getAttribute("data-photo-pct") || "0");
            var audioTab = picCol.closest(".ew-audio-show");
            if (audioTab) {
              var ownPct = pct;
              pct = 50;
              try { var acfg = JSON.parse(audioTab.getAttribute("data-audio-show") || "{}"); if (acfg.photoPct > 0) pct = parseFloat(acfg.photoPct); } catch (e) {}
              // GR1: a slide picture takes the width of its own picture format (data-photo-pct) over the slideshow-wide setting.
              if (ownPct > 0) pct = ownPct;
            }
            if (pct > 0) {
              if (pct > 100) pct = 100;
              setPic(picCol, rowW * pct / 100, pct);
              placePhoto(picCol);
            } else {
              growCol = picCol;
            }
          });
          if (!growCol) return;
          var picCol = growCol;
          var img = picCol.querySelector("img.col-pic");
          if (!img) return;
          // Job 1437 (Sir, 29 Dec 2026): an auto-sized picture and its text share only the width left beside the Bible Ref column.
          // Pictures with a set percentage keep it. At 700px and below the column sits under the row, so nothing is taken off.
          var refCol = row.querySelector(":scope > .ew-refcol");
          if (refCol && refCol.offsetWidth > 0 && window.matchMedia("(min-width: 701px)").matches) {
            maxPic = Math.max(1, Math.floor(Math.max(80, rowW - refCol.offsetWidth - 8) / nCols));
          }
          function setGrow(tw){
            if (tw > maxPic) tw = maxPic;
            setPic(picCol, tw, 100 / nCols);
          }
          function textWouldWrap(){
            if (!textCol) return false;
            var inner = textCol.querySelector(".col-text") || textCol;
            var bits = inner.querySelectorAll(".bit");
            var nodes = bits.length ? bits : [inner];
            var i, n, prev, overflow;
            for (i = 0; i < nodes.length; i++) {
              n = nodes[i];
              if (!n) continue;
              if (n.classList && n.classList.contains("col-pic-alt") && !String(n.textContent || "").trim()) continue;
              prev = n.style.whiteSpace;
              n.style.whiteSpace = "nowrap";
              overflow = n.scrollWidth > n.clientWidth + 1;
              n.style.whiteSpace = prev;
              if (overflow) return true;
            }
            return false;
          }
          if (!textCol) {
            var nw0 = img.naturalWidth || 0, nh0 = img.naturalHeight || 0;
            var origStyle = img.getAttribute("data-ew-pic-style") || "";
            var wm = origStyle.match(/(?:^|;)\s*width\s*:\s*(\d+(?:\.\d+)?)px/i);
            var tw0 = maxPic;
            if (wm) {
              tw0 = Math.min(tw0, parseFloat(wm[1]));
            } else if (nw0 && nh0) {
              if (nw0 < tw0) tw0 = nw0;
              var r0 = nh0 / nw0;
              if (r0 >= 0.75) {
                var mh0 = r0 > 1.2 ? 540 : 480;
                tw0 = Math.min(tw0, Math.round(mh0 / r0));
              }
            }
            setGrow(tw0);
            if (nCols === 1 && tw0 < rowW) {
              picCol.style.marginLeft = "auto";
              picCol.style.marginRight = "auto";
            }
            return;
          }
          picCol.style.flex = "0 0 0px";
          picCol.style.width = "0px";
          picCol.style.maxWidth = "0px";
          img.style.width = "0px";
          img.style.maxWidth = "0px";
          if (textWouldWrap()) {
            var th = contentHeight(textCol);
            var nw = img.naturalWidth || img.width;
            var nh = img.naturalHeight || img.height;
            var tw = (th >= 24 && nw && nh) ? Math.round(th * nw / nh) : maxPic;
            setGrow(tw);
            return;
          }
          var lo = 0, hi = maxPic, best = 0, mid;
          while (lo <= hi) {
            mid = (lo + hi) >> 1;
            setGrow(mid);
            if (textWouldWrap()) hi = mid - 1;
            else { best = mid; lo = mid + 1; }
          }
          setGrow(best > 0 ? best : maxPic);
        });
      }
      function setGutter(){
        var banners = document.querySelector(".head-banners");
        if (!banners) return;
        var bb = banners.getBoundingClientRect();
        var mark = document.querySelector(".ew-mark");
        if (mark) {
          var mb = mark.getBoundingClientRect();
          var markW = Math.ceil(Math.max(0, mb.right - bb.left) + 12);
          if (markW) banners.style.setProperty("--mark-w", markW + "px");
        }
        var btn = document.getElementById("ew-full");
        var fullW = 19;
        if (btn) {
          var cs = window.getComputedStyle(btn);
          if (cs.display !== "none" && cs.visibility !== "hidden") {
            var fb = btn.getBoundingClientRect();
            fullW = Math.ceil(Math.max(0, bb.right - fb.left) + 8);
          }
        }
        banners.style.setProperty("--full-w", fullW + "px");
      }
      function fit(el){
        if (!el) return;
        el.style.fontSize = "";
        var phone = document.documentElement.classList.contains("ew-phone");
        var base = parseFloat(window.getComputedStyle(el).fontSize) || 16;
        var cap = 15;
        if (el.classList && el.classList.contains("page-nav-name")) cap = 13;
        if (phone && base > cap) {
          base = cap;
          el.style.fontSize = cap + "px";
        }
        var size = base;
        var n = 0;
        var floor = phone ? 9 : 8;
        while (el.scrollWidth > el.clientWidth + 1 && size > floor && n < 50) {
          size *= 0.92;
          el.style.fontSize = size + "px";
          n++;
        }
      }
      function tightHead(){
        var root = document.documentElement;
        var mark = document.querySelector("header.top .ew-mark");
        var who = document.querySelector("header.top .who");
        if (!mark || !who || !document.createTreeWalker) return;
        root.classList.remove("ew-head-tight");
        var boxes = [mark.getBoundingClientRect()];
        var btn = document.getElementById("ew-full");
        if (btn && window.getComputedStyle(btn).display !== "none") boxes.push(btn.getBoundingClientRect());
        function hits(q){
          if (!q.width || !q.height) return false;
          for (var j = 0; j < boxes.length; j++) {
            var b = boxes[j];
            if (q.left < b.right + 16 && q.right > b.left - 16 && q.top < b.bottom && q.bottom > b.top) return true;
          }
          return false;
        }
        var walk = document.createTreeWalker(who, NodeFilter.SHOW_TEXT, null), t, r = document.createRange(), rects, i;
        while ((t = walk.nextNode())) {
          if (!String(t.nodeValue || "").trim()) continue;
          if (t.parentNode && t.parentNode.closest && t.parentNode.closest(".page-nav-tip")) continue;
          r.selectNodeContents(t);
          rects = r.getClientRects();
          for (i = 0; i < rects.length; i++) if (hits(rects[i])) { root.classList.add("ew-head-tight"); return; }
        }
        var signs = who.querySelectorAll(".title-sign");
        for (i = 0; i < signs.length; i++) if (hits(signs[i].getBoundingClientRect())) { root.classList.add("ew-head-tight"); return; }
      }
      function fitHead(){
        markPhone();
        tightHead();
        setGutter();
        requestAnimationFrame(function(){
          setGutter();
          document.querySelectorAll(".who .page-title-line, .who > #page-title, .title-bar h1, .page-end-title, .page-nav-name").forEach(fit);
          equalisePics();
        });
      }
      window.addEventListener("resize", fitHead);
      window.addEventListener("orientationchange", fitHead);
      document.addEventListener("ew-page-swap", fitHead);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHead);
      else window.addEventListener("load", fitHead);
      var img = document.querySelector(".ew-mark img");
      if (img && !img.complete) img.addEventListener("load", fitHead);
      document.querySelectorAll("img.col-pic").forEach(function(pic){
        if (!pic.complete) pic.addEventListener("load", fitHead);
      });
      fitHead();
      setTimeout(fitHead, 50);
      setTimeout(fitHead, 250);
      window.ewFitHead = fitHead;
    },

    settings: function () {
      var PAGE_KEY = "ew.page";
      var FONT_KEY = "ew.font";
      var NOTES_KEY = "ew.notes." + (window.ewDefaults && window.ewDefaults.site ? window.ewDefaults.site : "site");
      var STEPS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4];
      var defaults = window.ewDefaults || { notes: false };
      function nearest(v) {
        var best = STEPS[0], d = 99, i;
        for (i = 0; i < STEPS.length; i++) {
          var x = Math.abs(STEPS[i] - v);
          if (x < d) { d = x; best = STEPS[i]; }
        }
        return best;
      }
      function read(key, fallback) {
        var v = fallback;
        try { v = parseFloat(localStorage.getItem(key) || "") || fallback; } catch (e) {}
        if (key === PAGE_KEY && (v === fallback)) {
          try { v = parseFloat(localStorage.getItem("ew.screen") || "") || fallback; } catch (e2) {}
        }
        return nearest(v);
      }
      function readNotes() {
        try {
          var v = sessionStorage.getItem(NOTES_KEY);
          if (v === "1") return true;
          if (v === "0") return false;
        } catch (e) {}
        var pageDef = document.documentElement.getAttribute("data-notes-default");
        if (pageDef === "on") return true;
        if (pageDef === "off") return false;
        return !!defaults.notes;
      }
      var pageZ = read(PAGE_KEY, 1);
      var fontZ = read(FONT_KEY, 1);
      function tellSettings() {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: "ew-settings", footnotes: readNotes() }, "*");
        }
      }
        // Job 2020 tab line: the Bible Ref button copies the font and box metrics of a neighbouring tab in the top tab line (nothing hard-coded).
      function job2020MatchTab(){
        var b = document.querySelector(".tab-dock > .notes-btn");
        if (!b) return;
        var dock = b.parentElement;
        var tabs = dock.querySelectorAll(":scope > .tabs .tab");
        var t = null;
        for (var i = tabs.length - 1; i >= 0; i--) { if (tabs[i].getClientRects().length) { t = tabs[i]; break; } }
        if (!t) { if (!window.__ew2021ro && window.ResizeObserver) { window.__ew2021ro = 1; try { new ResizeObserver(function(){ job2020MatchTab(); }).observe(dock); } catch (e) {} window.addEventListener("resize", function(){ job2020MatchTab(); }); } return; } // Job 2021 job2021
        var cs = getComputedStyle(t);
        b.style.fontFamily = cs.fontFamily;
        b.style.fontSize = cs.fontSize;
        b.style.fontWeight = cs.fontWeight; b.style.letterSpacing = cs.letterSpacing; // Job 2019 (Sir 18:20 UK): copy the ordinary tab font exactly
        try { var ot = null, mids = dock.querySelectorAll(":scope > .tabs .tab:not([data-contents])"); for (var k = 0; k < mids.length; k++) { if (mids[k].getClientRects().length) { ot = mids[k]; break; } } if (ot) { var oc = getComputedStyle(ot); b.style.fontFamily = oc.fontFamily; b.style.fontSize = oc.fontSize; b.style.fontWeight = oc.fontWeight; b.style.fontStyle = oc.fontStyle; b.style.lineHeight = oc.lineHeight; b.style.letterSpacing = oc.letterSpacing; document.querySelectorAll(".tabs > .tab[data-contents]").forEach(function(L){ L.style.fontFamily = oc.fontFamily; L.style.fontSize = oc.fontSize; L.style.fontWeight = oc.fontWeight; L.style.fontStyle = oc.fontStyle; L.style.lineHeight = oc.lineHeight; L.style.letterSpacing = oc.letterSpacing; }); } } catch (e) {} // Job 2019 sidefont: both side buttons copy an ordinary middle tab font
        b.style.fontStyle = cs.fontStyle;
        b.style.lineHeight = cs.lineHeight;
        b.style.paddingTop = cs.paddingTop;
        b.style.paddingBottom = cs.paddingBottom;
        b.style.paddingLeft = cs.paddingLeft;
        b.style.paddingRight = cs.paddingRight;
        b.style.marginTop = cs.marginTop;
        b.style.marginBottom = (parseFloat(cs.marginBottom) + 2) + "px"; // Job 2021 job2021: small visible gap above the tab-line rule
        b.style.marginBottom = (parseFloat(cs.marginBottom) + 5) + "px"; // Job 2023 job2023: bottom-only trim; balances height -5px so the top edge stays put (flex-end dock)
        var gap = getComputedStyle(t.parentElement).columnGap;
        if (gap && gap !== "normal") b.style.marginLeft = gap;
        var h = t.getBoundingClientRect().height;
        if (h > 0) b.style.height = (h - 2) + "px"; // Job 2021 job2021: 2px shorter than the tabs so it clears the line
        if (h > 0) b.style.height = (h - 5) + "px"; // Job 2023 job2023: 5px shorter than the tabs, trimmed from the bottom
        try { var cbtn = document.querySelector(".tabs > .tab[data-contents]"); if (cbtn && cbtn.getClientRects().length) { var cbh = cbtn.getBoundingClientRect().height; if (cbh > 0) b.style.height = cbh + "px"; } } catch (e) {} // 12 Dec 2026 (Sir, BIL-292): the Bible Refs button is exactly the Contents button height on every width (shared look; colours come from the shared class .ew-btn-contents)
        b.style.display = "inline-flex"; b.style.alignItems = "center"; // Job 2023 job2023: label vertically centred in the shorter box
        try { if (window.innerWidth > 760) { var bh = b.getBoundingClientRect().height; if (bh > 0) document.querySelectorAll(".tabs > .tab[data-contents]").forEach(function(L){ L.style.height = bh + "px"; }); } } catch (e) {} // Job 2019 recheck (Bill Now 2): desktop only, Website Stories takes the Bible Refs height
        if (!window.__ew2021ro) { // Job 2021 job2021: re-match when a hidden frame becomes visible, on resize and when fonts load
          window.__ew2021ro = 1;
          try { if (window.ResizeObserver) new ResizeObserver(function(){ job2020MatchTab(); }).observe(dock); } catch (e) {}
          window.addEventListener("resize", function(){ job2020MatchTab(); });
          if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ job2020MatchTab(); });
        }
      }
      function applyNotes() {
        var fixedNotes = document.documentElement.getAttribute("data-footnotes-fixed");
        var notesAllowed = document.documentElement.getAttribute("data-show-footnotes") !== "0";
        if (fixedNotes === "on") document.documentElement.classList.remove("ew-notes-off");
        else if (fixedNotes === "off") document.documentElement.classList.add("ew-notes-off");
        else document.documentElement.classList.toggle("ew-notes-off", !notesAllowed || !readNotes());
        var notesOn = readNotes();
        document.querySelectorAll(".tab-notes").forEach(function(b){
          b.classList.toggle("on", notesOn);
        });
        document.querySelectorAll(".notes-btn").forEach(function(b){ // Job 2019 notes button
          b.classList.toggle("on", notesOn);
          b.setAttribute("aria-pressed", notesOn ? "true" : "false");
          b.setAttribute("title", "Bible ref — switch Bible references on or off"); // Job 2021 job2021: exact tooltip, never rewritten
        });
        job2020MatchTab();
        document.querySelectorAll(".ew-audio-fnbtn").forEach(function(b){
          b.textContent = "On/Off";
          b.setAttribute("title", "On/Off");
          var nh = document.documentElement.getAttribute("data-notes-heading") || "Scripture References";
          b.setAttribute("aria-label", nh + " On/Off");
          b.setAttribute("aria-pressed", notesOn ? "true" : "false");
        });
        document.querySelectorAll(".ew-show-refbtn").forEach(function(b){ b.setAttribute("aria-pressed", notesOn ? "true" : "false"); }); // Job 624: slide-row Bible Ref button follows the same On/Off as the header button
      }
      function apply() {
        var f = document.querySelector(".page-frame");
        var main = document.querySelector("main");
        var tabs = document.querySelector(".tab-dock");
        if (f) {
          f.style.zoom = "";
          if (pageZ < 1) {
            f.style.width = (pageZ * 100) + "%";
            f.style.maxWidth = "min(" + (pageZ * 100) + "%, " + (pageScript.getAttribute("data-max-width") || "1000") + "px)";
            f.style.marginLeft = "auto";
            f.style.marginRight = "auto";
          } else {
            // Leave width to the page CSS: full width, but never wider than 1000px on big screens.
            f.style.width = "";
            f.style.maxWidth = "";
            f.style.marginLeft = "";
            f.style.marginRight = "";
          }
        }
        document.documentElement.style.setProperty("--ew-font", String(fontZ));
        if (main) main.style.zoom = "";
        if (tabs) tabs.style.zoom = "";
        document.querySelectorAll(".who .page-title-line, .who > #page-title, .title-bar h1, .page-end-title").forEach(function(el){ el.style.zoom = ""; });
        document.querySelectorAll(".page-minus").forEach(function(b){ b.disabled = pageZ <= STEPS[0]; });
        document.querySelectorAll(".page-plus").forEach(function(b){ b.disabled = pageZ >= 1; });
        document.querySelectorAll(".font-minus").forEach(function(b){ b.disabled = fontZ <= STEPS[0]; });
        document.querySelectorAll(".font-plus").forEach(function(b){ b.disabled = fontZ >= STEPS[STEPS.length - 1]; });
        var windowBg = document.documentElement.getAttribute("data-window") || "";
        document.documentElement.style.background = windowBg;
        document.body.style.background = windowBg;
        applyNotes();
      }
      function nudge(which, dir) {
        var cur = which === "page" ? pageZ : fontZ;
        var i = STEPS.indexOf(nearest(cur));
        i = Math.max(0, Math.min(STEPS.length - 1, i + dir));
        cur = STEPS[i];
        if (which === "page") pageZ = cur;
        else fontZ = cur;
        try { localStorage.setItem(which === "page" ? PAGE_KEY : FONT_KEY, String(cur)); } catch (e) {}
        apply();
        tellSettings();
      }
      function setNotes(on) {
        try { sessionStorage.setItem(NOTES_KEY, on ? "1" : "0"); } catch (e) {}
        // GEN-042: the Bible Refs button changes only the refs, never the page's size or position.
        if (document.getElementById("ew-bible-refs")) applyNotes();
        else apply();
        tellSettings();
      }
      document.addEventListener("click", function (ev) {
        if (ev.target.closest(".page-minus")) nudge("page", -1);
        else if (ev.target.closest(".page-plus")) nudge("page", 1);
        else if (ev.target.closest(".font-minus")) nudge("font", -1);
        else if (ev.target.closest(".font-plus")) nudge("font", 1);
        else if (ev.target.closest("[data-notes-toggle]")) {
          ev.preventDefault();
          setNotes(!readNotes());
        } else if (ev.target.closest("[data-settings-open]")) {
          ev.preventDefault();
          var pop = document.getElementById("ew-settings-pop");
          if (pop) {
            pop.hidden = false;
            document.documentElement.classList.add("ew-settings-open");
          }
        } else if (ev.target.closest(".ew-settings-scrim") || ev.target.closest(".ew-settings-x")) {
          ev.preventDefault();
          var pop2 = document.getElementById("ew-settings-pop");
          if (pop2) pop2.hidden = true;
          document.documentElement.classList.remove("ew-settings-open");
        }
      });
      document.addEventListener("keydown", function (ev) {
        if (ev.key !== "Escape") return;
        var pop3 = document.getElementById("ew-settings-pop");
        if (pop3 && !pop3.hidden) {
          pop3.hidden = true;
          document.documentElement.classList.remove("ew-settings-open");
        }
      });
      document.addEventListener("ew-page-swap", function(){
        apply();
      });
      apply();
    },

    details: function () {
      if (window.ewDetailsBound) return;
      window.ewDetailsBound = true;
      function setOpen(btn, on){
        if (!btn || !btn.classList) return;
        btn.classList.toggle("open", !!on);
        btn.setAttribute("aria-expanded", on ? "true" : "false");
        if (btn.classList.contains("ew-details")) btn.textContent = on ? "Hide Details" : "Additional Details";
      }
      function setHiddenSubOpen(btn, on){
        if (!btn || !btn.classList) return;
        btn.classList.toggle("open", !!on);
        btn.setAttribute("aria-expanded", on ? "true" : "false");
        var wrap = btn.closest && btn.closest(".subsec");
        if (wrap) wrap.classList.toggle("open", !!on);
      }
      document.addEventListener("click", function(ev){
        var hbtn = ev.target.closest && ev.target.closest(".ew-hidden-sub");
        if (hbtn) {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
          setHiddenSubOpen(hbtn, !hbtn.classList.contains("open"));
          return;
        }
        var btn = ev.target.closest && ev.target.closest(".bit.ew-details");
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        setOpen(btn, !btn.classList.contains("open"));
      }, true);
      document.addEventListener("keydown", function(ev){
        var btn = ev.target && ev.target.classList && ev.target.classList.contains("ew-details") ? ev.target : null;
        if (!btn) return;
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        setOpen(btn, !btn.classList.contains("open"));
      });
    },

    date: function () {
      var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      var last = "";
      function show(t){
        var el = document.querySelector(".ew-date-updated");
        if (!el) return;
        t = String(t || "").trim().split("\n")[0];
        var m = t.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
        last = m ? (parseInt(m[3],10) + " " + months[parseInt(m[2],10)-1] + " " + m[1] + " " + m[4] + ":" + m[5]) : t;
        el.textContent = last;
      }
      function fill(){
        var el = document.querySelector(".ew-date-updated");
        if (!el) return;
        if (last) { el.textContent = last; return; }
        var folder = window.ewFolder || "";
        var urls = ["date-updated.txt"];
        if (folder) urls.push("/sites/" + folder + "/date-updated.txt");
        function next(i){
          if (i >= urls.length) return;
          fetch(urls[i], {cache:"no-store"}).then(function(r){
            if (!r.ok) return next(i + 1);
            return r.text().then(show);
          }).catch(function(){ next(i + 1); });
        }
        next(0);
      }
      document.addEventListener("ew-page-swap", fill);
      fill();
    },

    "tab-fit": function () {
      // Narrow windows (25 Nov 2026, Sir): a tab whose name wraps shrinks to its widest line; if the row still
      // does not fit, Footnotes goes above Settings; if it still does not fit, the tabs wrap onto more rows.
      // Nothing changes when every name fits on one line.
      if (window.ewTabFitBound) return;
      window.ewTabFitBound = true;
      var d = document;
      function px(v){ return parseFloat(v) || 0; }
      function lines(t){
        var r = d.createRange(), rs, rows = [], i, j, q, hit;
        r.selectNodeContents(t);
        rs = r.getClientRects();
        for (i = 0; i < rs.length; i++) {
          q = rs[i];
          if (!q.width) continue;
          hit = null;
          for (j = 0; j < rows.length; j++) if (Math.abs(rows[j].top - q.top) < 2) { hit = rows[j]; break; }
          if (hit) { hit.l = Math.min(hit.l, q.left); hit.r = Math.max(hit.r, q.right); }
          else rows.push({ top: q.top, l: q.left, r: q.right });
        }
        return rows;
      }
      function shrink(bar){
        for (var pass = 0; pass < 3; pass++) {
          var changed = false;
          bar.querySelectorAll(".tab").forEach(function(t){
            if (t.style.width || !t.getClientRects().length) return;
            var rows = lines(t);
            if (rows.length < 2) return;
            var w = 0;
            rows.forEach(function(x){ w = Math.max(w, x.r - x.l); });
            var cs = getComputedStyle(t);
            var add = cs.boxSizing === "border-box" ? px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth) : 0;
            var nw = Math.min(Math.ceil(w + add + 1), Math.ceil(t.getBoundingClientRect().width));
            t.style.width = nw + "px";
            t.classList.add("tab-fit");
            if (lines(t).length !== rows.length) { clear(t); return; }
            changed = true;
          });
          if (!changed) break;
        }
      }
      function clear(t){
        t.style.width = "";
        t.classList.remove("tab-fit");
        if (!t.getAttribute("style")) t.removeAttribute("style");
      }
      function over(bar){ return bar.scrollWidth > bar.clientWidth + 1; }
      function unfit(bar){
        bar.querySelectorAll(".tab-fit").forEach(clear);
      }
      function reset(bar){
        unfit(bar);
        bar.classList.remove("tabs-wrap");
        var st = bar.querySelector(":scope > .tab-stack");
        if (st) {
          while (st.firstChild) bar.insertBefore(st.firstChild, st);
          bar.removeChild(st);
        }
      }
      function fit(bar){
        reset(bar);
        if (!bar.getClientRects().length) return;
        shrink(bar);
        if (!over(bar)) return;
        var n = bar.querySelector(":scope > .tab-notes"), s = bar.querySelector(":scope > .tab-settings");
        if (n && s) {
          var st = d.createElement("span");
          st.className = "tab-stack";
          bar.insertBefore(st, n);
          st.appendChild(n);
          st.appendChild(s);
          unfit(bar);
          shrink(bar);
          if (!over(bar)) return;
        }
        // Keep the names wrapped as they are now, and let the tabs go onto more rows.
        bar.classList.add("tabs-wrap");
        shrink(bar);
      }
      var last = "";
      function all(force){
        var key = (d.documentElement.clientWidth || 0) + "|" + (d.documentElement.style.getPropertyValue("--ew-font") || "");
        if (!force && key === last) return;
        last = key;
        d.querySelectorAll(".tabs").forEach(fit);
      }
      var queued = false;
      function soon(force){
        if (queued) return;
        queued = true;
        requestAnimationFrame(function(){ queued = false; all(force); });
      }
      window.addEventListener("resize", function(){ soon(false); });
      window.addEventListener("orientationchange", function(){ soon(true); });
      window.addEventListener("load", function(){ soon(true); });
      d.addEventListener("ew-page-swap", function(){ soon(true); });
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(function(){ soon(true); });
      if (window.MutationObserver) new MutationObserver(function(){ soon(false); }).observe(d.documentElement, { attributes: true, attributeFilter: ["style"] });
      if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", function(){ all(true); });
      else all(true);
      window.ewFitTabs = function(){ all(true); };
    },

    "page-contents": function () {
      document.addEventListener("click", function(ev){
        var b = ev.target.closest && ev.target.closest("[data-toc-tab]");
        if (!b) return;
        ev.preventDefault();
        if (document.documentElement.hasAttribute("data-ew-notabs") && b.hasAttribute("data-toc-heading")) return; // BIL-293: the pop-up script jumps to the subsection heading itself
        showTab(b.getAttribute("data-toc-tab"));
        // Job 595 (Sir, 13 Dec 2026, requirement 1): a section chosen in the Contents pop-up opens in place and goes straight to the top of the screen (pages without tabs already jump to the section heading in showTab via ewJump).
        if (!document.documentElement.hasAttribute("data-ew-notabs") && !b.hasAttribute("data-toc-heading") && !b.hasAttribute("data-toc-slide") && b.closest && b.closest("#ew-storycontent-pop") && typeof scrollToTabRow === "function") scrollToTabRow();
        var n = b.getAttribute("data-toc-slide");
        if (n == null) return;
        n = parseInt(n, 10) || 0;
        var panel = document.getElementById(b.getAttribute("data-toc-tab"));
        var play = panel && panel.querySelector('.ew-show-act[data-show="play"]');
        if (play) play.click();
        var next = (panel && panel.querySelector('.ew-audio-btn[data-act="next"]')) || document.querySelector('.ew-audio-btn[data-act="next"]');
        for (var i = 0; next && i < n; i++) next.click();
      });
    },

    "header-row": function () {
      // Job 615: tells the CSS how tall the header button row is, so the icon keeps its size (it fills the header above the row).
      function m(){ var k = document.querySelector("header.top>.tab-dock"); document.documentElement.style.setProperty("--ew-hdr-row-h", (k ? k.offsetHeight : 0) + "px"); }
      m();
      window.addEventListener("resize", m); window.addEventListener("load", m); document.addEventListener("ew-page-swap", m);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(m);
      try { if (window.ResizeObserver) { var k0 = document.querySelector("header.top>.tab-dock"); if (k0) new ResizeObserver(m).observe(k0); } } catch (e) {}
    },

    section: function () {
      // Job 608 (Sir, 13 Dec 2026): the third header title line shows the current section's name and its arrows move to the previous/next section.
      var line = document.getElementById("ew-sec-line");
      if (!line) return;
      var secs = [];
      try { secs = JSON.parse(line.getAttribute("data-ew-secs") || "[]"); } catch (e) { secs = []; }
      if (!secs.length) return;
      var cur = -1;
      function stacked(){ return document.documentElement.hasAttribute("data-ew-notabs"); }
      function panelOf(x){ return document.getElementById(x.id); }
      function arrow(which, target){
        var a = document.createElement("a");
        a.className = "page-nav " + which + " title-sign";
        a.setAttribute("href", "#" + target.id);
        a.setAttribute("data-ew-sec-go", target.id);
        a.setAttribute("aria-label", target.name);
        a.setAttribute("contenteditable", "false");
        var t = document.createElement("span"); t.className = "page-nav-tip"; t.textContent = target.name;
        a.appendChild(t);
        return a;
      }
      function render(k){
        if (k < 0 || k >= secs.length || k === cur) return;
        cur = k;
        while (line.firstChild) line.removeChild(line.firstChild);
        if (k > 0) line.appendChild(arrow("prev", secs[k - 1]));
        var n = document.createElement("span"); n.className = "ew-sec-name"; n.textContent = secs[k].name; n.setAttribute("data-ew-sec", secs[k].sec || ""); // Job 621: the Builder editing script reads the section id here
        line.appendChild(n);
        if (k < secs.length - 1) line.appendChild(arrow("next", secs[k + 1]));
      }
      function activeIndex(){
        var k, p;
        if (stacked()) { // stacked sections: the section in view (its top at or above the line under the sticky header)
          var head = document.querySelector(".stick-top") || document.querySelector("header.top");
          var edge = (head ? head.getBoundingClientRect().bottom : 0) + 8, best = 0;
          for (k = 0; k < secs.length; k++) { p = panelOf(secs[k]); if (p && p.getBoundingClientRect().top <= edge) best = k; }
          var de = document.documentElement;
          if (window.scrollY > 0 && window.innerHeight + window.scrollY >= de.scrollHeight - 2) best = secs.length - 1; // page end: last section
          return best;
        }
        for (k = 0; k < secs.length; k++) { p = panelOf(secs[k]); if (p && p.classList.contains("active")) return k; }
        return cur < 0 ? 0 : cur;
      }
      function sync(){ render(activeIndex()); }
      function go(id){
        var k = -1, i;
        for (i = 0; i < secs.length; i++) if (secs[i].id === id) k = i;
        if (k < 0) return;
        var p = panelOf(secs[k]);
        if (stacked()) {
          if (window.ewJump) window.ewJump((p && p.querySelector(".ew-sec-heading")) || p); else if (p && p.scrollIntoView) p.scrollIntoView();
        } else if (typeof showTab === "function") {
          showTab(id);
          if (history.replaceState) history.replaceState(null, "", "#" + id);
        }
        render(k);
        setTimeout(sync, 700);
      }
      line.addEventListener("ew-sec-rename", function(ev){ // Job 621: the Builder editing view renamed a section; keep this list in step and redraw the line
        var d = (ev && ev.detail) || {};
        for (var i = 0; i < secs.length; i++) if (secs[i].sec === d.sec) secs[i].name = d.name;
        cur = -1; sync();
      });
      line.addEventListener("click", function(ev){
        var a = ev.target && ev.target.closest ? ev.target.closest("a[data-ew-sec-go]") : null;
        if (!a) return;
        ev.preventDefault(); ev.stopPropagation();
        go(a.getAttribute("data-ew-sec-go"));
      });
      var soon = function(){ setTimeout(sync, 0); setTimeout(sync, 250); setTimeout(sync, 800); };
      window.addEventListener("scroll", soon, { passive: true });
      window.addEventListener("hashchange", soon);
      window.addEventListener("load", soon);
      document.addEventListener("click", soon, true);
      document.addEventListener("ew-page-swap", soon);
      if (window.MutationObserver) {
        var mo = new MutationObserver(soon);
        secs.forEach(function(x){ var p = panelOf(x); if (p) mo.observe(p, { attributes: true, attributeFilter: ["class"] }); });
      }
      sync();
    },

    references: function () {
      // Job 547 (Sir 18:23-18:31): one Bible Refs button for every 10-Minute Stories story. Default (no saved choice) = refs off:
      // footnote numbers in the text and a Bible Ref column (.ew-refcol) per row; clicking shows the references in the text.
      // Story 5 type: refs written in the text (a.ref, rows with no footnotes column) get numbers.
      // Stories 1-4/6 type: the stored footnote markers (.fn) and their .col-footnotes refs show as the same numbers and column;
      // their old markers and column are hidden; in refs-on mode the references appear at the marker positions.
      // Numbers restart in each subsection (.subsec). One column width for the whole page. Display only: preview.js never
      // saves these nodes. The button click is not stopped, so the page's own handler still runs.
      var site = pageScript.getAttribute("data-site"), KEY = "ew.refsfn." + site, NOTES_KEY = "ew.notes." + site, DEF = pageScript.getAttribute("data-refs-default") === "true", CLS = "ew-refs-fn", root = document.documentElement, built = false;
      var brEl = document.getElementById("ew-bible-refs"), BR = brEl ? JSON.parse(brEl.textContent) : null;  // GEN-035: the new Bible refs
      var PUNCT = "\"'\u2019\u201d,.:";
      var SKIP = ".ew-refnum,.ew-refsp,.ew-refinl,.fn";
      function sp(){
        var e = document.createElement("span");
        e.className = "ew-refsp";
        e.setAttribute("contenteditable", "false");
        e.textContent = "\u00a0";
        return e;
      }
      function spot(a){
        var box = a.closest(".bit") || a.parentNode, last = null, lastK = 0, t;
        var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null);
        w.currentNode = a;
        while ((t = w.nextNode())) {
          if (a.contains(t)) continue;
          if (t.parentNode && t.parentNode.closest && t.parentNode.closest("a.ref," + SKIP)) break;
          var s = t.nodeValue || "", k = 0;
          while (k < s.length && PUNCT.indexOf(s.charAt(k)) >= 0) {
            var c = s.charAt(k);
            if ((c === "'" || c === "\u2019") && /[A-Za-z0-9]/.test(s.charAt(k + 1))) break;
            k++;
          }
          if (k) { last = t; lastK = k; }
          if (k < s.length) break;
        }
        return last ? { node: last, k: lastK } : null;
      }
      function place(a, frag){
        var p = spot(a), t;
        if (!p) { a.parentNode.insertBefore(frag, a.nextSibling); return; }
        t = p.node;
        if (p.k < t.nodeValue.length) { t = t.splitText(p.k); t.parentNode.insertBefore(frag, t); }
        else t.parentNode.insertBefore(frag, t.nextSibling);
      }
      function edge(box, node, dir){
        var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null), t;
        w.currentNode = node;
        while ((t = dir > 0 ? w.nextNode() : w.previousNode())) {
          if (t.parentNode && t.parentNode.closest && t.parentNode.closest(SKIP)) continue;
          var v = t.nodeValue || "";
          if (!v) continue;
          return dir > 0 ? v.charAt(0) : v.charAt(v.length - 1);
        }
        return "";
      }
      function trim(box, lead, trail){
        var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null), t;
        w.currentNode = trail;
        while ((t = w.nextNode())) {
          if (t.parentNode && t.parentNode.closest && t.parentNode.closest(SKIP)) continue;
          if (!t.nodeValue) continue;
          if (/^[ \t]/.test(t.nodeValue)) t.nodeValue = t.nodeValue.slice(1);
          break;
        }
        w.currentNode = lead;
        while ((t = w.previousNode())) {
          if (t.parentNode && t.parentNode.closest && t.parentNode.closest(SKIP)) continue;
          if (!t.nodeValue) continue;
          if (/[ \t]$/.test(t.nodeValue)) t.nodeValue = t.nodeValue.slice(0, -1);
          break;
        }
      }
      function label(a){
        // In-text refs (story 5 type) can wrap a quoted phrase, so use the reference itself; column refs use their own text.
        var t = (a.textContent || "").replace(/\s+/g, " ").trim();
        if (!a.closest(".col-footnotes")) return a.getAttribute("data-ref") || t;
        return t || a.getAttribute("data-ref") || "";
      }
      function markNum(f){
        var m = f.querySelector(".fn-mark"), t;
        if (m) t = m.textContent;
        else {
          var c = f.cloneNode(true);
          c.querySelectorAll(".fn-tip").forEach(function(x){ x.parentNode.removeChild(x); });
          t = c.textContent;
        }
        return parseInt(String(t || "").replace(/[^0-9]/g, ""), 10) || 0;
      }
      function noteMap(row){
        if (row._ewNotes) return row._ewNotes;
        var map = {};
        row.querySelectorAll(".col-footnotes").forEach(function(col){
          if (col.closest(".para") !== row) return;
          var cur = null;
          col.querySelectorAll(".fn, a.ref[data-ref]").forEach(function(el){
            if (el.classList.contains("fn")) {
              if (el.parentElement && el.parentElement.closest(".fn")) return;
              cur = [];
              var id = el.getAttribute("data-fn"), n = markNum(el);
              if (id) map["id:" + id] = cur;
              if (n && !map["n:" + n]) map["n:" + n] = cur;
            } else if (cur && !el.closest(".fn")) cur.push(el);
          });
        });
        return (row._ewNotes = map);
      }
      function colRefs(row){
        // Job 549: true when this row's own footnotes column holds references (story 6 type); an empty column does not count.
        return Array.prototype.some.call(row.querySelectorAll(".col-footnotes"), function(c){
          return c.closest(".para") === row && !!c.querySelector("a.ref[data-ref], .fn");
        });
      }
      function markerRefs(f, row){
        // Job 688 (Sir, 16 Dec 2026 15:57): a stored marker built straight after an in-text Bible ref (data-fn "j<row>n<k>"); its ref is that link.
        if (/^j[A-Za-z0-9]*n\d+$/.test(f.getAttribute("data-fn") || "")) {
          // Job 697 (Sir, 16 Dec 2026 18:53): bible.js wraps the marker in span.fn-keep, so its link is before the wrapper.
          var fo = f, pk = f.parentElement;
          if (pk && pk.classList && pk.classList.contains("fn-keep")) {
            var ins = pk.querySelectorAll("a.ref[data-ref]");
            for (var q = ins.length - 1; q >= 0; q--) if (ins[q].compareDocumentPosition(f) & 4) return [ins[q]];
            fo = pk;
          }
          var pa = fo.previousElementSibling;
          if (pa && pa.matches && pa.matches("a.ref[data-ref]") && !pa.closest(".col-footnotes")) return [pa];
        }
        var map = noteMap(row), id = f.getAttribute("data-fn"), r = id ? map["id:" + id] : null;
        if (!r || !r.length) { var n = markNum(f); r = n ? map["n:" + n] : null; }
        return r && r.length ? r : null;
      }
      function refSpan(cls, a){
        var e = document.createElement("span");
        e.className = cls;
        e.setAttribute("role", "button");
        e.setAttribute("tabindex", "0");
        e.textContent = label(a);
        e._ewFor = a;
        return e;
      }
      function addItem(row, head, n, refs){
        var col = row._ewRefCol;
        if (!col) {
          col = row._ewRefCol = document.createElement("div");
          col.className = "ew-refcol";
          col.setAttribute("contenteditable", "false");
          // Job 619 (Sir 14 Dec 2026 14:41): no repeated "Bible Ref" heading at the top of each row's Bible Ref column.
          row.appendChild(col);
        }
        var it = document.createElement("span");
        it.className = "ew-refcol-item";
        // Job 1436 (Sir, 29 Dec 2026): the number in the column opens the same pop-up as the same number in the text.
        var nn = refSpan("ew-refcol-n", refs[0]);
        nn.textContent = String(n);
        nn.setAttribute("aria-label", "Bible reference " + n + ": " + refs.map(label).join("; "));
        it.appendChild(nn);
        refs.forEach(function(a, k){
          if (k) it.appendChild(document.createTextNode(", "));
          it.appendChild(refSpan("ew-refcol-ref", a));
        });
        col.appendChild(it);
      }
      function fitWidth(){
        var cols = document.querySelectorAll(".para > .ew-refcol");
        if (!cols.length) return;
        var cs = getComputedStyle(cols[0].parentNode), fs = parseFloat(cs.fontSize) * 0.8, rem = parseFloat(getComputedStyle(root).fontSize) || 16;
        var br = root.classList.contains("ew-br");  // GEN-040: measure with the Bible refs format
        if (br) fs = parseFloat(getComputedStyle(cols[0]).fontSize);
        if (!(fs > 0)) return;
        var m = document.createElement("div");
        if (br) m.className = "ew-refcol";
        m.setAttribute("aria-hidden", "true");
        m.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;display:block;width:max-content;white-space:nowrap;font-family:" + cs.fontFamily + ";font-size:" + fs + "px;line-height:1.3";
        cols.forEach(function(c){
          Array.prototype.forEach.call(c.children, function(k){ var x = k.cloneNode(true); x.style.display = "block"; m.appendChild(x); });
        });
        document.body.appendChild(m);
        var w = m.getBoundingClientRect().width;
        m.parentNode.removeChild(m);
        if (w > 0) root.style.setProperty("--ew-refcol-w", ((w + rem + 2) / fs).toFixed(3) + "em");
      }
      document.addEventListener("ew-br-format", fitWidth);
      // GEN-035: footnotes numbered through each heading and paired with their column entry by hidden id.
      function brEntries(row){
        var list = [], cur = null;
        row.querySelectorAll(".col-footnotes .fn, .col-footnotes a.ref[data-ref]").forEach(function(el){
          if (el.closest(".para") !== row) return;
          if (el.classList.contains("fn")) { cur = { fn: el, id: el.getAttribute("data-fn") || "", n: markNum(el), refs: [] }; list.push(cur); }
          else if (cur && el.getAttribute("data-ref").trim()) cur.refs.push(el);
        });
        return list.filter(function(x){ return x.refs.length; });
      }
      function brPair(f, row, entries){
        var id = f.getAttribute("data-fn") || "";
        if (/^j[A-Za-z0-9]*n\d+$/.test(id)) {  // an old reference written in the text
          var old = markerRefs(f, row);
          return old && !old[0].closest(".col-footnotes") ? { refs: old, old: true } : null;
        }
        for (var i = 0; i < entries.length; i++) {
          var x = entries[i];
          if (!x.used && (id ? x.id === id : !x.id && x.n === markNum(f))) { x.used = true; return x; }
        }
        return null;
      }
      function brLink(e, a){ if (a) { e._ewFor = a; e.setAttribute("data-br", a.getAttribute("data-ref")); } return e; }  // data-br survives copying into an Information box
      function brSet(f, n){ var m = f.querySelector(".fn-mark"); if (m && m.textContent !== String(n)) m.textContent = String(n); }
      function brBuild(){
        document.querySelectorAll(".ew-refnum,.ew-refsp,.ew-refinl,.ew-refcol").forEach(function(e){ if (!e.closest("#ew-info-modal")) e.remove(); });
        document.querySelectorAll(".tab-panel .para").forEach(function(r){ r._ewRefCol = null; });
        document.querySelectorAll(".tab-panel, .subsec").forEach(function(u){ u._ewRefN = 0; });
        document.querySelectorAll(".tab-panel .para").forEach(function(row){
          var entries = brEntries(row), unit = row.closest(".subsec") || row.closest(".tab-panel");
          row.querySelectorAll(".fn").forEach(function(f){
            if (f.closest(".para") !== row || f.closest(".col-footnotes,a.ref") || !markNum(f)) return;
            var n = ++unit._ewRefN, x = brPair(f, row, entries), refs = x ? x.refs : [];
            f.setAttribute("data-ew-fnhide", "1");
            f._ewShown = f;
            brSet(f, n);
            if (x && x.fn) {
              brSet(x.fn, n);
              if (!x.id) { var id = "f" + row.getAttribute("data-para") + "_" + n; f.setAttribute("data-fn", id); x.fn.setAttribute("data-fn", id); }
            }
            f._ewOld = x && x.old ? refs[0] : null;
            if (BR.inText && x && x.old) return;
            var lead = sp(), trail = sp(), frag = document.createDocumentFragment(), s;
            if (BR.inText && x) {
              s = document.createElement("span");
              s.className = "ew-refinl";
              refs.forEach(function(a, k){ if (k) s.appendChild(document.createTextNode(", ")); s.appendChild(brLink(refSpan("ew-refinl-ref", a), a)); });
            } else {
              s = x ? refSpan("ew-refnum", refs[0]) : document.createElement("span");
              if (x) s.setAttribute("aria-label", "Bible reference " + n + ": " + refs.map(label).join("; "));
              else { s.className = "ew-refnum ew-br-error"; s.title = "No Bible reference for this footnote"; }
              s.textContent = String(n);
            }
            s.setAttribute("contenteditable", "false");
            f._ewShown = s;
            [lead, s, trail].forEach(function(e){ e._ewFn = f; brLink(e, refs[0]); frag.appendChild(e); });
            f.parentNode.insertBefore(frag, f.nextSibling);
            trim(f.closest(".bit") || f.parentNode, lead, trail);
            if (x && !BR.inText) { addItem(row, "", n, refs); var it = row._ewRefCol.lastChild; it.firstChild._ewFn = f; it.querySelectorAll("[role]").forEach(function(e){ brLink(e, e._ewFor); }); }
          });
        });
        fitWidth();
        refitPics();
      }
      function build(){
        if (BR) { brBuild(); return; }
        if (built) return;
        built = true;
        var head = root.getAttribute("data-notes-heading") || "Bible Ref";
        var list = document.querySelectorAll(".tab-panel a.ref[data-ref], .tab-panel .fn"), i;
        for (i = 0; i < list.length; i++) {
          var el = list[i];
          if (el.closest(".col-footnotes,.col-bibleref,.ew-refcol,#ew-info-modal")) continue;
          var isFn = el.classList.contains("fn");
          if (isFn ? (el.parentElement && el.parentElement.closest(".fn,a.ref")) : el.closest(".fn")) continue;
          var row = el.closest(".para");
          if (!row) continue;
          var refs;
          if (isFn) { refs = markerRefs(el, row); if (!refs) continue; }
          else continue;  // Job 688 (Sir, 16 Dec 2026 15:57): numbers come only from stored footnote markers (.fn); a Bible ref with no stored marker gets no generated number
          var unit = el.closest(".subsec") || el.closest(".tab-panel");
          var n = unit._ewRefN = (unit._ewRefN || 0) + 1;
          var s = document.createElement("sup");
          s.className = "ew-refnum";
          s.setAttribute("role", "button");
          s.setAttribute("tabindex", "0");
          s.setAttribute("contenteditable", "false");
          s.setAttribute("title", refs.map(label).join("; "));
          s.setAttribute("aria-label", "Bible reference " + n + ": " + refs.map(label).join("; "));
          s.textContent = String(n);
          s._ewFor = refs[0];
          if (isFn) el.setAttribute("data-ew-fnhide", "1");
          else el.setAttribute("data-ew-refn", String(n));
          var inText = isFn && refs[0] && !refs[0].closest(".col-footnotes");  // Job 688: stored marker right after its in-text Bible ref
          if (inText) refs[0].setAttribute("data-ew-refn", String(n));
          var lead = sp(), trail = sp(), frag = document.createDocumentFragment();
          lead._ewFor = refs[0]; trail._ewFor = refs[0];
          frag.appendChild(lead);
          frag.appendChild(s);
          frag.appendChild(trail);
          place(el, frag);
          var box = el.closest(".bit") || el.parentNode;
          trim(box, lead, trail);
          // Job 734: inline bracketed Bible references removed across all common-code sites.
          addItem(row, head, n, refs);
        }
        // Job 633 (Sir, 14 Dec 2026 16:55): on slideshow slides the right-hand Bible refs column stays present, at its normal width and place, even when the slide has no refs, so every slide keeps the same layout.
        document.querySelectorAll(".tab-panel.ew-audio-show .para").forEach(function(row){
          if (row.querySelector(":scope > .ew-refcol")) return;
          var col = row._ewRefCol = document.createElement("div");
          col.className = "ew-refcol";
          col.setAttribute("contenteditable", "false");
          row.appendChild(col);
        });
        fitWidth();
        refitPics();
      }
      function refitPics(){
        // Job 1437: pictures are sized from the width left beside the Bible Ref column, so refit them when it appears or goes.
        if (window.ewFitHead) requestAnimationFrame(function(){ window.ewFitHead(); });
      }
      function syncBtn(){
        var shown = root.classList.contains(CLS);
        document.querySelectorAll(".notes-btn[data-notes-toggle]").forEach(function(b){
          if (b.classList.contains("on") !== shown) b.classList.toggle("on", shown);
          var v = shown ? "true" : "false";
          if (b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v);
        });
      }
      function setMode(fnOn, save){
        if (BR && BR.inText) { fnOn = false; save = false; }
        root.classList.add("ew-refs-uni");
        root.classList.toggle(CLS, fnOn);
        root.classList.toggle("ew-notes-off", !fnOn);
        if (save) { try { sessionStorage.setItem(KEY, fnOn ? "1" : "0"); sessionStorage.setItem(NOTES_KEY, fnOn ? "1" : "0"); } catch (e) {} }
        syncBtn();
      }
      function open(s, ev){
        var a = s._ewFor;
        if (!a) return;
        a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX: ev.clientX || 0, clientY: ev.clientY || 0 }));
      }
      // Our own number / column / inline-ref clicks only (never the Bible Refs button).
      document.addEventListener("click", function(ev){
        var t = ev.target;
        if (!t || !t.closest) return;
        var s = t.closest(".ew-refnum,.ew-refsp,.ew-refcol-n,.ew-refcol-ref,.ew-refinl-ref");
        if (BR && s && s.hasAttribute("data-br")) return;  // bible.js opens these
        if (s) { ev.preventDefault(); ev.stopImmediatePropagation(); open(s, ev); }
      }, true);
      // The Bible Refs button. Never stopped: the page's own notes handler still runs after this. Just before it runs, ew.notes
      // is set to match the current mode, so it flips to the same state: column shown = notes on (ew-notes-off and ew-refs-fn agree).
      document.addEventListener("click", function(ev){
        var t = ev.target;
        if (!t || !t.closest || !t.closest("[data-notes-toggle]")) return;
        var fnOn = root.classList.contains(CLS);
        try { sessionStorage.setItem(NOTES_KEY, fnOn ? "1" : "0"); } catch (e) {}
        setMode(!fnOn, true);
        setTimeout(syncBtn, 0);
        refitPics();
      }, true);
      document.addEventListener("keydown", function(ev){
        if (ev.key !== "Enter" && ev.key !== " ") return;
        var s = ev.target && ev.target.closest && ev.target.closest(".ew-refnum,.ew-refcol-n,.ew-refcol-ref,.ew-refinl-ref");
        if (!s) return;
        ev.preventDefault();
        if (BR) { if (window.ewBibleRefs) window.ewBibleRefs.open(s); return; }
        var r = s.getBoundingClientRect();
        open(s, { clientX: r.left, clientY: r.bottom });
      });
      setMode((function(){ try { var v = sessionStorage.getItem(KEY); if (v === "1") return true; if (v === "0") return false; } catch (e) {} return DEF; })(), false);
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
      else build();
      window.addEventListener("load", fitWidth);
      document.addEventListener("ew-page-swap", function(){ setTimeout(syncBtn, 0); });
      if (BR) {
        document.addEventListener("ew-br-rebuild", brBuild);
        document.addEventListener("ew-page-swap", brBuild);
      }
      if (window.MutationObserver) {
        document.querySelectorAll(".notes-btn[data-notes-toggle]").forEach(function(b){
          new MutationObserver(syncBtn).observe(b, { attributes: true, attributeFilter: ["class", "aria-pressed"] });
        });
      }
    },
  };

  (pageScript.getAttribute("data-page-scripts") || "").split(/\s+/).forEach(function (name) {
    if (!Object.prototype.hasOwnProperty.call(sections, name)) return;
    try {
      sections[name].call(window);
    } catch (error) {
      // Report the error and continue with the remaining sections.
      setTimeout(function () { throw error; }, 0);
    }
  });
})();
