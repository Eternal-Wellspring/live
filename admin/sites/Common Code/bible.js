(function () {
  window.ewVerseHits = function (raw, chapter) {
    var s = String(raw || "").replace(/\u2013|\u2014/g, "-").trim();
    var head = s.match(/^(\S+)\s+(\d+)\s*:\s*(.+)$/);
    if (!head) return null;
    var ch = Number(head[2]);
    var want = chapter == null ? ch : Number(chapter);
    var bits = head[3].split(",");
    var set = {};
    var n = 0;
    var i, bit, m, a, b, v;
    for (i = 0; i < bits.length; i++) {
      bit = bits[i].trim();
      if (!bit) continue;
      m = bit.match(/^(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?$/);
      if (m) {
        ch = Number(m[1]);
        a = Number(m[2]);
        b = m[3] ? Number(m[3]) : a;
      } else {
        m = bit.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
        if (!m) continue;
        a = Number(m[1]);
        b = m[2] ? Number(m[2]) : a;
      }
      if (b < a) { v = a; a = b; b = v; }
      if (ch !== want) continue;
      for (v = a; v <= b; v++) { set[v] = 1; n++; }
    }
    return n ? set : null;
  };
  if (window.ewOwnChapter) return;
  var _ewFetch = window.fetch;
  window.fetch = function (url, opts) {
    var method = String((opts && opts.method) || "GET").toUpperCase();
    if (method !== "GET") return _ewFetch.apply(this, arguments);
    var u;
    try {
      u = new URL(url, location.href);
    } catch (e) {
      return _ewFetch.apply(this, arguments);
    }
    if (u.pathname !== "/scriptures") return _ewFetch.apply(this, arguments);
    if (
      location.port === "8775" ||
      location.port === "8776" ||
      location.port === "8777" ||
      location.port === "8778" ||
      location.port === "8779" ||
      location.port === "8780"
    ) {
      return _ewFetch.apply(this, arguments);
    }
    var ref = u.searchParams.get("ref") || "";
    var want = String(ref).replace(/\s+/g, " ").trim().toLowerCase();
    var files = [];
    try {
      files.push(new URL("scriptures.json", location.href).href);
    } catch (e2) {}
    files.push("/scriptures.json");
    function seek(i) {
      if (i >= files.length) return _ewFetch.apply(window, [url, opts]);
      return _ewFetch(files[i])
        .then(function (r) {
          if (!r.ok) throw new Error("no");
          return r.json();
        })
        .then(function (data) {
          var list = (data && data.verses) || [];
          var hit = null;
          for (var n = 0; n < list.length; n++) {
            var key = String(list[n].reference || "")
              .replace(/\s+/g, " ")
              .trim()
              .toLowerCase();
            if (key === want) {
              hit = list[n];
              break;
            }
          }
          var body = JSON.stringify(
            hit
              ? { found: true, reference: hit.reference || ref, text: hit.text || "" }
              : { found: false, reference: ref, text: "" }
          );
          return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
        })
        .catch(function () {
          return seek(i + 1);
        });
    }
    return seek(0);
  };
})();
(function () {
  var TRANSLATIONS = [
    { id: "NKJV", label: "NKJV", full: "New King James Version", year: "1982", copy: "Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.", by: ["Thomas Nelson", "https://www.thomasnelsonbibles.com"] },
    { id: "ESV", label: "ESV", full: "English Standard Version", year: "2001, 2016/2025", copy: "Scripture quotations marked (ESV) are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. ESV Text Edition: 2025. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated in whole or in part into any other language. Used by permission. All rights reserved.", by: ["Crossway", "https://www.crossway.org"] },
    { id: "AV", label: "AV", slug: "KJV", full: "Authorised Version", year: "1769" },
    { id: "KJV", label: "KJV", full: "King James Version", year: "1769" },
    { id: "NIV", label: "NIV", full: "New International Version", year: "2011", gone: true, yv: 111, copy: "New International Version®, Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® All rights reserved.", by: ["Biblica", "https://www.biblica.com"] },  // gone: bolls.life sends a notice, not verses. yv: the new Bible refs show it from YouVersion (BIL-088)
    { id: "NASB", label: "NASB", full: "New American Standard Bible", year: "1995", copy: "Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995, 2020 by The Lockman Foundation. Used by permission. All rights reserved. www.lockman.org", by: ["Lockman", "https://www.lockman.org"] },
    { id: "NLT", label: "NLT", full: "New Living Translation", year: "2015", copy: "Scripture quotations marked (NLT) are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Ministries. Used by permission. All rights reserved.", by: ["Tyndale", "https://www.tyndale.com"] },
    { id: "WEB", label: "WEB", full: "World English Bible" },
    { id: "ASV", label: "ASV", full: "American Standard Version", year: "1901" },
    { id: "NET", label: "NET", full: "New English Translation", year: "2007", copy: "Scripture quoted by permission. Quotations designated (NET) are from the NET Bible® copyright ©1996, 2019 by Biblical Studies Press, L.L.C. http://netbible.com All rights reserved.", by: ["NET Bible", "https://netbible.com"] },
    { id: "RSV", label: "RSV", full: "Revised Standard Version", year: "1952", copy: "Revised Standard Version of the Bible, copyright © 1946, 1952, and 1971 National Council of the Churches of Christ in the United States of America. Used by permission. All rights reserved worldwide.", by: ["National Council of Churches", "https://nationalcouncilofchurches.us"] },
    { id: "YLT", label: "YLT", full: "Young's Literal Translation", year: "1898" },
    { id: "LSB", label: "LSB", full: "Legacy Standard Bible", year: "2021", copy: "Scripture quotations taken from the (LSB®) Legacy Standard Bible®, Copyright © 2021 by The Lockman Foundation. Used by permission. All rights reserved. Managed in partnership with Three Sixteen Publishing Inc. LSBible.org and 316publishing.com.", by: ["Lockman", "https://lsbible.org"] },
    { id: "GNT", label: "GNT", full: "Good News Bible", year: "1976", copy: "Scriptures and additional materials quoted are from the Good News Bible © 1994 published by the British and Foreign Bible Society. Good News Bible © American Bible Society 1966, 1971, 1976, 1992. Used with permission.", by: ["American Bible Society", "https://www.americanbible.org"] },
  ];
  var STORE = "ew.bible";
  var BOOKS = [
    ["Gen", 1, ["genesis", "gen"]],
    ["Exo", 2, ["exodus", "exo", "ex"]],
    ["Lev", 3, ["leviticus", "lev"]],
    ["Num", 4, ["numbers", "num", "nu"]],
    ["Deu", 5, ["deuteronomy", "deu", "deut", "dt"]],
    ["Jos", 6, ["joshua", "jos", "josh"]],
    ["Jdg", 7, ["judges", "jdg", "judg"]],
    ["Rut", 8, ["ruth", "rut"]],
    ["1Sa", 9, ["1 samuel", "1samuel", "1sa", "1sam", "1 sam"]],
    ["2Sa", 10, ["2 samuel", "2samuel", "2sa", "2sam", "2 sam"]],
    ["1Ki", 11, ["1 kings", "1kings", "1ki", "1kin", "1 kings"]],
    ["2Ki", 12, ["2 kings", "2kings", "2ki", "2kin"]],
    ["1Ch", 13, ["1 chronicles", "1chronicles", "1ch", "1chr"]],
    ["2Ch", 14, ["2 chronicles", "2chronicles", "2ch", "2chr"]],
    ["Ezr", 15, ["ezra", "ezr"]],
    ["Neh", 16, ["nehemiah", "neh"]],
    ["Est", 17, ["esther", "est"]],
    ["Job", 18, ["job"]],
    ["Psa", 19, ["psalms", "psalm", "psa", "ps"]],
    ["Pro", 20, ["proverbs", "pro", "prov"]],
    ["Ecc", 21, ["ecclesiastes", "ecc", "eccl"]],
    ["Sng", 22, ["song of solomon", "song of songs", "sng", "sos", "song"]],
    ["Isa", 23, ["isaiah", "isa"]],
    ["Jer", 24, ["jeremiah", "jer"]],
    ["Lam", 25, ["lamentations", "lam"]],
    ["Ezk", 26, ["ezekiel", "ezk", "ezek", "eze"]],
    ["Dan", 27, ["daniel", "dan"]],
    ["Hos", 28, ["hosea", "hos"]],
    ["Jol", 29, ["joel", "jol", "joe"]],
    ["Amo", 30, ["amos", "amo"]],
    ["Oba", 31, ["obadiah", "oba"]],
    ["Jon", 32, ["jonah", "jon"]],
    ["Mic", 33, ["micah", "mic"]],
    ["Nam", 34, ["nahum", "nam", "nah"]],
    ["Hab", 35, ["habakkuk", "hab"]],
    ["Zep", 36, ["zephaniah", "zep", "zeph"]],
    ["Hag", 37, ["haggai", "hag"]],
    ["Zec", 38, ["zechariah", "zec", "zech"]],
    ["Mal", 39, ["malachi", "mal"]],
    ["Mat", 40, ["matthew", "mat", "matt", "mt"]],
    ["Mrk", 41, ["mark", "mrk", "mk"]],
    ["Luk", 42, ["luke", "luk", "lk"]],
    ["Jhn", 43, ["john", "jhn", "jn"]],
    ["Act", 44, ["acts", "act"]],
    ["Rom", 45, ["romans", "rom"]],
    ["1Co", 46, ["1 corinthians", "1corinthians", "1co", "1cor", "1 cor"]],
    ["2Co", 47, ["2 corinthians", "2corinthians", "2co", "2cor", "2 cor"]],
    ["Gal", 48, ["galatians", "gal"]],
    ["Eph", 49, ["ephesians", "eph"]],
    ["Php", 50, ["philippians", "php", "phil"]],
    ["Col", 51, ["colossians", "col"]],
    ["1Th", 52, ["1 thessalonians", "1thessalonians", "1th", "1thess", "1 thess"]],
    ["2Th", 53, ["2 thessalonians", "2thessalonians", "2th", "2thess", "2 thess"]],
    ["1Ti", 54, ["1 timothy", "1timothy", "1ti", "1tim", "1 tim"]],
    ["2Ti", 55, ["2 timothy", "2timothy", "2ti", "2tim", "2 tim"]],
    ["Tit", 56, ["titus", "tit"]],
    ["Phm", 57, ["philemon", "phm", "phlm"]],
    ["Heb", 58, ["hebrews", "heb"]],
    ["Jas", 59, ["james", "jas"]],
    ["1Pe", 60, ["1 peter", "1peter", "1pe", "1pet", "1 pet"]],
    ["2Pe", 61, ["2 peter", "2peter", "2pe", "2pet", "2 pet"]],
    ["1Jn", 62, ["1 john", "1john", "1jn", "1 jn"]],
    ["2Jn", 63, ["2 john", "2john", "2jn", "2 jn"]],
    ["3Jn", 64, ["3 john", "3john", "3jn", "3 jn"]],
    ["Jud", 65, ["jude", "jud"]],
    ["Rev", 66, ["revelation", "rev"]],
    ["1Es", 67, ["1 esdras", "1esdras", "1esd", "1 esd", "1 es"], 9],
    ["Tob", 68, ["tobit", "tob"], 14],
    ["Jdt", 69, ["judith", "jdt"], 16],
    ["Wis", 70, ["wisdom of solomon", "wisdom", "wis", "wisd"], 19],
    ["Sir", 71, ["ecclesiasticus", "sirach", "ecclus", "sir"], 51],
    ["Lje", 72, ["letter of jeremiah", "epistle of jeremiah", "lje", "epjer"], 1],
    ["Bar", 73, ["baruch", "bar"], 5],
    ["1Ma", 74, ["1 maccabees", "1maccabees", "1 macc", "1macc", "1 mac", "1mac", "1ma"], 16],
    ["2Ma", 75, ["2 maccabees", "2maccabees", "2 macc", "2macc", "2 mac", "2mac", "2ma"], 15],
    ["Man", 76, ["prayer of manasseh", "pr manasseh", "manasseh", "prman"], 1],
    ["2Es", 77, ["2 esdras", "2esdras", "2esd", "2 esd", "2 es", "4 ezra"], 16],
    ["Sus", 78, ["susanna", "sus"], 1],
    ["Bel", 79, ["bel and the dragon", "bel and dragon", "bel"], 1],
    ["Aza", 88, ["prayer of azariah", "song of the three", "azariah", "aza"], 1],
    ["Jub", 90, ["jubilees", "jubilee", "jub"], 50],
    ["1En", 91, ["1 enoch", "1enoch", "1en", "enoch"], 108],
  ];
  var CHAPS = [0, 50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
  var ALIAS = {};
  BOOKS.forEach(function (b) {
    ALIAS[b[0].toLowerCase()] = b;
    b[2].forEach(function (a) {
      ALIAS[a.toLowerCase()] = b;
    });
  });
  var BOOK_RE = BOOKS.map(function (b) {
    return b[2]
      .slice()
      .sort(function (a, c) {
        return c.length - a.length;
      })
      .concat([b[0].toLowerCase()])
      .map(function (a) {
        return a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("|");
  }).join("|");
  var REF_RE = new RegExp(
    "\\b(" + BOOK_RE + ")\\.?\\s+(\\d{1,3})\\s*:\\s*(\\d{1,3})(?:\\s*[-–—]\\s*(?:(\\d{1,3})\\s*:\\s*)?(\\d{1,3}))?",
    "gi"
  );

  function chosen() {
    try {
      var v = localStorage.getItem(STORE);
      if (TRANSLATIONS.some(function (t) { return t.id === v; })) return v;
    } catch (e) {}
    return "NKJV";
  }
  function prefOn() {
    try {
      return localStorage.getItem(STORE + ".on") === "1";
    } catch (e) {
      return false;
    }
  }
  function setPrefOn(on) {
    try {
      localStorage.setItem(STORE + ".on", on ? "1" : "0");
    } catch (e) {}
  }
  function builderPort() {
    var p = String(location.port || "");
    return p === "8775" || p === "8776" || p === "8777";
  }
  function isViewOnlyEnv() {
    if (document.documentElement && document.documentElement.classList.contains("ew-view-only")) return true;
    var own = String(location.pathname || "").split("/").filter(Boolean)[0] || "";
    if (own === "test" || own === "live") return true;
    try {
      if (window.parent && window.parent !== window) {
        var pb = String(window.parent.location.pathname || "").split("/").filter(Boolean)[0] || "";
        if (pb === "test" || pb === "live") return true;
      }
    } catch (e) {}
    var m = String(document.cookie || "").match(/(?:^|;\s*)ew-env=([^;]+)/);
    if (m && (m[1] === "test" || m[1] === "live")) return true;
    return false;
  }
  function canEditVerses() {
    if (isViewOnlyEnv()) return false;
    if (builderPort()) return true;
    return String(location.hostname || "") === "builder.eternalwellspring.com";
  }
  function hasLocalApi() {
    return (
      builderPort() ||
      location.port === "8778" ||
      location.port === "8779" ||
      location.port === "8780"
    );
  }
  function scriptureKey(ref) {
    return String(ref || "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  var scripturesFile = null;
  function snNarratives() {
    return window.ewFolder === "Scripture-Narratives";
  }
  function loadScripturesFile() {
    if (scripturesFile) return Promise.resolve(scripturesFile);
    var urls = [];
    try {
      urls.push(new URL("scriptures.json", location.href).href);
    } catch (e) {}
    urls.push("scriptures.json");
    if (window.ewFolder) {
      urls.push("/sites/" + encodeURIComponent(window.ewFolder) + "/scriptures.json");
    }
    function next(i) {
      if (i >= urls.length) {
        scripturesFile = { verses: [] };
        return Promise.resolve(scripturesFile);
      }
      return fetch(urls[i])
        .then(function (r) {
          if (!r.ok) throw new Error("no file");
          var ct = String(r.headers.get("content-type") || "").toLowerCase();
          if (ct.indexOf("json") === -1) throw new Error("not json");
          return r.json();
        })
        .then(function (data) {
          if (!data || typeof data !== "object" || !Array.isArray(data.verses)) throw new Error("bad");
          scripturesFile = data;
          return scripturesFile;
        })
        .catch(function () {
          return next(i + 1);
        });
    }
    return next(0);
  }
  function findStored(ref) {
    var want = scriptureKey(ref);
    return loadScripturesFile().then(function (data) {
      var list = data.verses || [];
      for (var i = 0; i < list.length; i++) {
        if (scriptureKey(list[i].reference) === want) {
          return {
            found: true,
            reference: list[i].reference || ref,
            text: list[i].text || "",
            missing: [],
          };
        }
      }
      return { found: false, reference: ref, text: "", missing: [] };
    });
  }
  function rememberSaved(ref, html) {
    if (!scripturesFile || !Array.isArray(scripturesFile.verses)) {
      scripturesFile = { verses: [] };
    }
    var want = scriptureKey(ref);
    var list = scripturesFile.verses;
    var i;
    for (i = 0; i < list.length; i++) {
      if (scriptureKey(list[i].reference) === want) {
        list[i].reference = ref;
        list[i].text = html;
        list[i].source = "edited";
        return;
      }
    }
    list.push({ reference: ref, text: html, source: "edited" });
  }
  function fetchStored(ref) {
    if (snNarratives()) return findStored(ref);
    if (hasLocalApi()) {
      var q = "/scriptures?ref=" + encodeURIComponent(ref);
      if (window.ewFolder) q += "&folder=" + encodeURIComponent(window.ewFolder);
      return fetch(q)
        .then(function (r) {
          if (!r.ok) throw new Error("no api");
          return r.json();
        })
        .then(function (api) {
          if (api && api.found && api.text) {
            rememberSaved(api.reference || ref, api.text);
            return api;
          }
          return findStored(ref);
        })
        .catch(function () {
          return findStored(ref);
        });
    }
    return findStored(ref);
  }
  function sanitizeVerseInner(html) {
    var s = String(html || "");
    var n = 0;
    while (n < 3 && /&lt;\s*\/?\s*(div|span)\b/i.test(s)) {
      s = s.replace(/&lt;/gi, "<").replace(/&gt;/gi, ">");
      n++;
    }
    s = s.replace(/<\s*\/?\s*div\b[^>]*>/gi, " ");
    s = s.replace(/<\s*span\b(?![^>]*\bfn\b)[^>]*>/gi, "");
    s = s.replace(/<\s*\/\s*span\s*>/gi, function () {
      return "";
    });
    s = s.replace(/\s*style\s*=\s*("[^"]*"|'[^']*')/gi, "");
    s = s.replace(/font-size\s*:\s*calc\([^)]*\)/gi, "");
    return s.replace(/[ \t]+/g, " ").replace(/\s*<br>\s*/gi, "<br>").trim();
  }
  function storedHtml(text) {
    return sanitizeVerseInner(
      String(text || "")
        .replace(/&amp;nbsp;/gi, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&#160;|&#x0*a0;/gi, " ")
        .replace(/\u00a0/g, " ")
        .replace(/\n/g, "<br>")
    );
  }
  // Job 688 (Sir, 16 Dec 2026 15:57): stored footnote text written into the page at build (#ew-fn-store span[data-ref]).
  var pageStore = null;
  function pageStoredText(label) {
    if (!pageStore) {
      pageStore = {};
      var box = document.getElementById("ew-fn-store");
      if (box) {
        Array.prototype.forEach.call(box.querySelectorAll("span[data-ref]"), function (sp) {
          var raw = sp.getAttribute("data-ref") || "";
          var html = sp.innerHTML || "";
          if (!raw || !html) return;
          pageStore[scriptureKey(raw)] = html;
          try {
            var pr = parseRef(raw);
            if (pr && pr.label && !pageStore[scriptureKey(pr.label)]) pageStore[scriptureKey(pr.label)] = html;
          } catch (e) {}
        });
      }
    }
    return pageStore[scriptureKey(label)] || "";
  }
  function setChosen(id) {
    try {
      localStorage.setItem(STORE, id);
    } catch (e) {}
  }
  function parseRef(raw) {
    REF_RE.lastIndex = 0;
    var m = REF_RE.exec(String(raw || ""));
    if (!m) return null;
    var book = ALIAS[m[1].toLowerCase()];
    if (!book) return null;
    var ch1 = Number(m[2]);
    var vs1 = Number(m[3]);
    var ch2 = m[4] ? Number(m[4]) : ch1;
    var vs2 = m[5] ? Number(m[5]) : vs1;
    var out = {
      label: book[0] + " " + ch1 + ":" + vs1 + (ch2 !== ch1 || vs2 !== vs1 ? "-" + (ch2 !== ch1 ? ch2 + ":" : "") + vs2 : ""),
      book: book[1],
      name: book[0],
      ch1: ch1,
      vs1: vs1,
      ch2: ch2,
      vs2: vs2,
    };
    // Translation code typed after the ref ("Deu 32:8 ESV"; John, 22 Nov 2026): keep it in the label so the
    // ref is looked up as its own scriptures.json entry and opens in that translation with that code shown.
    var tr = trAfterRef(String(raw || "").slice(m.index + m[0].length));
    if (tr) {
      out.tr = tr;
      out.label += " " + tr;
    }
    return out;
  }
  // A known translation id (TRANSLATIONS, upper case) straight after a ref, or "". Refs without one are unchanged.
  function trAfterRef(rest) {
    var m = /^\s+([A-Z]{2,4})(?![A-Za-z0-9])/.exec(String(rest || ""));
    if (!m) return "";
    return TRANSLATIONS.some(function (t) { return t.id === m[1]; }) ? m[1] : "";
  }
  // The ref as shown in a title: the label without its translation code (the code is shown in the NKJV slot).
  function refShown(ref) {
    var s = (ref && ref.label) || "";
    return ref && ref.tr && s.slice(-(ref.tr.length + 1)) === " " + ref.tr ? s.slice(0, -(ref.tr.length + 1)) : s;
  }
  function parseChapter(raw) {
    var full = parseRef(raw);
    if (full) return full;
    var re = new RegExp("\\b(" + BOOK_RE + ")\\.?\\s+(\\d{1,3})\\b", "i");
    var m = String(raw || "").match(re);
    if (!m) return null;
    var book = ALIAS[m[1].toLowerCase()];
    if (!book) return null;
    return {
      label: book[0] + " " + m[2],
      book: book[1],
      name: book[0],
      ch1: Number(m[2]),
      vs1: 0,
      ch2: Number(m[2]),
      vs2: 0,
    };
  }
  function isTenMinuteStoriesSite() {
    try {
      return /10[- ]minute[- ]stories|ten[- ]minute[- ]stories/i.test(String(location.pathname || "") + " " + String(document.title || ""));
    } catch (e) { return false; }
  }
  // Job 1435 (GEN-029, Sir 29 Dec 2026): drop the extra "the" before Yahweh ("the LORD" reads "Yahweh").
  function dropTheBeforeYahweh(s) {
    return s.replace(/\b(?:the|The|THE)\s+((?:<(?:strong|b|em|i|u|span)[^>]*>\s*)*)(?=Yahweh\b)/g, "$1");
  }
  function nkjvYahweh(text) {
    if (!text) return text;
    // Strip Strong's tags first; collapse any pre-existing doubled [Yahweh] tags.
    var s = String(text).replace(/<S>\d+<\/S>/gi, "");
    s = s.replace(/\[Yahweh\](?:'s|\u2019s)?\s*\[Yahweh\]/g, "[Yahweh]");
    var hold = "\u0000KEEP\u0000";  // BIL-085: the placeholder must not contain LORD
    s = s.replace(/LORD OF LORDS/g, hold);
    if (isTenMinuteStoriesSite()) {
      s = s.replace(/\b(?:LORD|GOD)(?:'S|'s|\u2019s)?(?:\s*\[Yahweh\])?/g, function(m) {
        return /(?:'S|'s|\u2019s)/i.test(m) ? "Yahweh\u2019s" : "Yahweh";
      });
      s = dropTheBeforeYahweh(s);
    } else {
      s = s.replace(/\b(LORD|GOD)(?:('S|'s|\u2019s))?(?!\s*\[Yahweh\])/g, function(m, word, poss) {
        return word + (poss || "") + ' <span class="ew-note">[Yahweh]</span>';
      });
    }
    return s.replace(new RegExp(hold, "g"), "LORD OF LORDS");
  }
  function cleanVerse(html, tr) {
    var t = nkjvYahweh(html)
      .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
      .replace(/<\/?sup\b[^>]*>/gi, "")
      .replace(/\{(?:H|G)?\d+\}/gi, "")
      .replace(/<br\b[^>]*>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    t = nkjvYahweh(t);
    return t;
  }
  // Romans only: fresh verse text from the Bible keeps the source's poetic line breaks (a <br> or a
  // double space in the bolls.life text) where the next phrase starts with a capital letter.
  function poemLines(html, tr) {
    var s = String(html || "").replace(/<br\b[^>]*>\s*/gi, "\uE000").replace(/ {2,}/g, "\uE000");
    s = s.replace(/\uE000(?=\s*(?:<[^>]+>\s*)*[\u201c\u2018"'(]?[A-Z])/g, " \uE001 ").replace(/\uE000/g, " ");
    return escTxt(cleanVerse(s, tr))
      .replace(/\s*\uE001\s*/g, "<br>")
      .replace(/^(?:<br>)+|(?:<br>)+$/g, "")
      .replace(/(?:<br>){2,}/g, "<br>");
  }
  function trById(id) {
    return TRANSLATIONS.filter(function (t) { return t.id === id; })[0];
  }
  function trYear(id) {
    var t = trById(id);
    if (!t || !t.year) return "";
    var parts = String(t.year).split(/,\s*/);
    return parts[parts.length - 1];
  }
  function trShort(id) {
    var t = trById(id);
    if (!t) return id;
    var y = trYear(id);
    return y ? t.label + " " + y : t.label;
  }
  function trHover(id) {
    var t = trById(id);
    if (!t || !t.full) return "";
    var y = trYear(id);
    return y ? t.full + ", " + y : t.full;
  }
  function altTranslations() {
    return TRANSLATIONS.filter(function (t) {
      return t.id !== "NKJV";
    }).sort(function (a, b) {
      return a.label.localeCompare(b.label);
    });
  }
  function fillVersionsList(list) {
    if (!list) return;
    list.innerHTML = '<button type="button" role="option" data-tr="NKJV"><span>NKJV</span><span class="ew-tr-year">1982</span></button>';
    altTranslations().forEach(function (t) {
      var row = document.createElement("div");
      row.setAttribute("role", "option");
      row.setAttribute("data-tr", t.id);
      row.title = trHover(t.id);
      var code = document.createElement("span");
      code.className = "ew-tr-code";
      code.textContent = t.label;
      var year = document.createElement("span");
      year.className = "ew-tr-year";
      year.textContent = trYear(t.id);
      row.appendChild(code);
      row.appendChild(year);
      list.appendChild(row);
    });
  }
  function fillTrList(list) {
    if (!list) return;
    list.innerHTML = "";
    altTranslations().forEach(function (t) {
      var row = document.createElement("div");
      row.setAttribute("role", "option");
      row.setAttribute("data-tr", t.id);
      row.title = trHover(t.id);
      var code = document.createElement("span");
      code.className = "ew-tr-code";
      code.textContent = t.label;
      var year = document.createElement("span");
      year.className = "ew-tr-year";
      year.textContent = trYear(t.id);
      row.appendChild(code);
      row.appendChild(year);
      list.appendChild(row);
    });
  }
  function closeTrLists() {
    if (trList) trList.hidden = true;
    if (trNow) trNow.setAttribute("aria-expanded", "false");
    if (chTrList) chTrList.hidden = true;
    if (chTrNow) chTrNow.setAttribute("aria-expanded", "false");
  }
  function trGone(id) { return !!(trById(id) || {}).gone; }
  function slugOf(id) {
    var hit = trById(id);
    return (hit && hit.slug) || id;
  }
  function setAbbrTitle(el, before, id) {
    if (!el) return;
    el.textContent = "";
    if (before) el.appendChild(document.createTextNode(before));
    if (!id) return;
    el.appendChild(document.createTextNode(" "));
    var mark = document.createElement("span");
    mark.className = "ew-tr-abbr";
    mark.textContent = id;
    mark.title = trHover(id);
    el.appendChild(mark);
  }
  function fetchChapter(tr, book, chapter) {
    function get(slug) {
      var remote = "https://bolls.life/get-text/" + encodeURIComponent(slug) + "/" + book + "/" + chapter + "/";
      function fromRemote() {
        return fetch(remote).then(function (r) {
          if (!r.ok) throw new Error("Could not open that passage.");
          return r.json();
        });
      }
      if (!hasLocalApi()) return fromRemote();
      var local = "/bible?tr=" + encodeURIComponent(slug) + "&book=" + book + "&chapter=" + chapter;
      return fetch(local)
        .then(function (r) {
          if (!r.ok) throw new Error("local");
          return r.json();
        })
        .catch(fromRemote);
    }
    var slug = slugOf(tr);
    return (trGone(tr) ? Promise.resolve([]) : get(slug)).then(function (rows) {
      if (rows && rows.length) return rows;
      if (Number(book) <= 66) return rows || [];
      if (slug !== "KJV") {
        return get("KJV").then(function (rows2) {
          if (rows2 && rows2.length) return rows2;
          return extraBookChapter(book, chapter);
        });
      }
      return extraBookChapter(book, chapter);
    });
  }
  var EXTRA_BOOK_ROOT = (function () { var m = /^\/(develop|test|live)\//.exec(location.pathname || ""); return m ? "/" + m[1] : ""; })(); var EXTRA_BOOK_FILES = { 90: EXTRA_BOOK_ROOT + "/extra-books/jubilees.json", 91: EXTRA_BOOK_ROOT + "/extra-books/1enoch.json" };
  function extraBookChapter(book, chapter) {
    var href = EXTRA_BOOK_FILES[Number(book)];
    if (!href) return Promise.resolve([]);
    return fetch(href)
      .then(function (r) {
        if (!r.ok) throw new Error("no extra");
        return r.json();
      })
      .then(function (data) {
        var verses = (data && data.chapters && data.chapters[String(chapter)]) || [];
        return verses.map(function (t, i) {
          return { verse: i + 1, text: t };
        });
      })
      .catch(function () {
        return [];
      });
  }
  function loadPassage(ref, tr) {
    var jobs = [];
    for (var ch = ref.ch1; ch <= ref.ch2; ch++) jobs.push(fetchChapter(tr, ref.book, ch));
    return Promise.all(jobs).then(function (chapters) {
      var out = [];
      chapters.forEach(function (rows, i) {
        var ch = ref.ch1 + i;
        (rows || []).forEach(function (row) {
          var v = Number(row.verse);
          var from = ch === ref.ch1 ? ref.vs1 : 1;
          var to = ch === ref.ch2 ? ref.vs2 : 999;
          if (v >= from && v <= to) out.push({ ch: ch, vs: v, text: cleanVerse(row.text, tr) });
        });
      });
      return out;
    });
  }
  function refLabel(ref) {
    return ref.name + " " + ref.ch1 + ":" + ref.vs1 + (ref.ch2 !== ref.ch1 || ref.vs2 !== ref.vs1 ? "-" + (ref.ch2 !== ref.ch1 ? ref.ch2 + ":" : "") + vs2Safe(ref) : "") + (ref.tr ? " " + ref.tr : "");
  }
  function holdRef(ref, raw) {
    currentRef = ref;
    var s = String(raw || "").replace(/\u2013|\u2014/g, "-").replace(/\s+/g, " ").trim();
    currentRef.raw = s;
    currentRef.label = s.indexOf(",") >= 0 ? s : (ref.vs1 ? refLabel(ref) : ref.label);
  }
  function vs2Safe(ref) {
    return ref.vs2;
  }
  function versesToHtml(verses) {
    return verses
      .map(function (v) {
        return "<p><sup>" + v.vs + "</sup> " + v.text.replace(/</g, "&lt;") + "</p>";
      })
      .join("");
  }
  function escTxt(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  function splitWords(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }
  function normWord(w) {
    return String(w || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }
  function nkjvShape(html) {
    var wrap = document.createElement("div");
    wrap.innerHTML = html || "";
    var segs = [];
    function pushWords(str, bold, italic) {
      var words = splitWords(str);
      if (words.length) segs.push({ type: "words", n: words.length, bold: !!bold, italic: !!italic, sample: words });
    }
    function walk(node, bold, italic) {
      if (!node) return;
      if (node.nodeType === 3) {
        String(node.nodeValue || "")
          .split(/\n/)
          .forEach(function (bit, i) {
            if (i) segs.push({ type: "break" });
            pushWords(bit, bold, italic);
          });
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = node.tagName;
      if (tag === "BR") {
        segs.push({ type: "break" });
        return;
      }
      if (tag === "SUP") return;
      var nowBold = bold || tag === "B" || tag === "STRONG";
      var nowItalic = italic || tag === "I" || tag === "EM";
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i], nowBold, nowItalic);
    }
    walk(wrap, false, false);
    return segs;
  }
  function overlapScore(a, b) {
    var left = {};
    b.forEach(function (w) {
      if (w) left[w] = (left[w] || 0) + 1;
    });
    var hit = 0;
    a.forEach(function (w) {
      if (left[w]) {
        hit += 1;
        left[w] -= 1;
      }
    });
    return hit / Math.max(a.length, b.length, 1);
  }
  function markBold(prefWords, boldWords) {
    var b = boldWords.map(normWord).filter(Boolean);
    var p = prefWords.map(normWord);
    if (!b.length || !p.length) return null;
    var best = { score: 0, start: 0, end: 0 };
    var maxLen = Math.min(p.length, b.length + 4);
    var minLen = Math.max(1, b.length - 2);
    for (var len = minLen; len <= maxLen; len++) {
      for (var i = 0; i + len <= p.length; i++) {
        var sc = overlapScore(p.slice(i, i + len), b);
        if (sc > best.score) best = { score: sc, start: i, end: i + len };
      }
    }
    return best.score >= 0.34 ? best : null;
  }
  function shapeLike(nkjvInner, plain) {
    var words = splitWords(plain);
    if (!words.length) return "";
    var segs = nkjvShape(nkjvInner);
    var nkjvN = 0;
    segs.forEach(function (s) {
      if (s.type === "words") nkjvN += s.n;
    });
    if (!nkjvN) return escTxt(words.join(" "));
    var boldMarks = [];
    var italicMarks = [];
    for (var k = 0; k < words.length; k++) {
      boldMarks[k] = false;
      italicMarks[k] = false;
    }
    segs.forEach(function (s) {
      if (s.type !== "words" || !s.sample) return;
      if (s.bold) {
        var win = markBold(words, s.sample);
        if (win) {
          for (var i = win.start; i < win.end; i++) boldMarks[i] = true;
        }
      }
      if (s.italic) {
        var iwin = markBold(words, s.sample);
        if (iwin) {
          for (var j = iwin.start; j < iwin.end; j++) italicMarks[j] = true;
        }
      }
    });
    var breakAt = {};
    var seen = 0;
    segs.forEach(function (s) {
      if (s.type === "words") seen += s.n;
      else if (s.type === "break" && seen) {
        var at = Math.round((seen / nkjvN) * words.length);
        if (at > 0 && at < words.length) breakAt[at] = true;
      }
    });
    var html = "";
    var i = 0;
    while (i < words.length) {
      var bold = !!boldMarks[i];
      var italic = !!italicMarks[i];
      var j = i + 1;
      while (j < words.length && !!boldMarks[j] === bold && !!italicMarks[j] === italic && !breakAt[j]) j++;
      var chunk = escTxt(words.slice(i, j).join(" "));
      if (italic) chunk = "<i>" + chunk + "</i>";
      if (bold) chunk = "<b>" + chunk + "</b>";
      if (html) html += breakAt[i] ? "<br>" : " ";
      html += chunk;
      i = j;
    }
    return html;
  }
  function sameWord(a, b) {
    if (a === b) return true;
    if (a.length > 4 && b.length > 4 && (a === b + "s" || b === a + "s")) return true;
    return false;
  }
  function findPhrase(prefNorms, phraseNorms) {
    var n = phraseNorms.length;
    if (!n || !prefNorms.length) return null;
    var best = null;
    var i, j, pi, start;
    for (i = 0; i < prefNorms.length; i++) {
      pi = 0;
      start = -1;
      for (j = i; j < prefNorms.length && pi < n && j < i + n + 3; j++) {
        if (!sameWord(prefNorms[j], phraseNorms[pi])) continue;
        if (start < 0) start = j;
        pi += 1;
        if (pi === n) {
          var extra = j + 1 - start - n;
          if (!best || extra < best.extra) best = { start: start, end: j + 1, extra: extra };
          break;
        }
      }
    }
    return best && best.extra <= 2 ? best : null;
  }
  function nkjvPhrases(html) {
    var out = [];
    nkjvShape(html).forEach(function (s) {
      if (s.type !== "words" || !s.sample || (!s.bold && !s.italic)) return;
      var words = s.sample.map(normWord).filter(Boolean);
      if (words.length) out.push({ words: words, bold: !!s.bold, italic: !!s.italic });
    });
    return out;
  }
  function formatWithPhrases(plain, phrases, nkjvInner) {
    var words = splitWords(plain);
    if (!words.length) return "";
    var norms = words.map(normWord);
    var boldMarks = [];
    var italicMarks = [];
    var k;
    for (k = 0; k < words.length; k++) {
      boldMarks[k] = false;
      italicMarks[k] = false;
    }
    (phrases || []).forEach(function (ph) {
      var win = findPhrase(norms, ph.words);
      if (!win) return;
      var i;
      for (i = win.start; i < win.end; i++) {
        if (ph.bold) boldMarks[i] = true;
        if (ph.italic) italicMarks[i] = true;
      }
    });
    var shaped = nkjvInner ? shapeLike(nkjvInner, plain) : "";
    var breakAt = {};
    if (shaped.indexOf("<br>") >= 0) {
      var seen = 0;
      var segs = nkjvShape(nkjvInner);
      var nkjvN = 0;
      segs.forEach(function (s) {
        if (s.type === "words") nkjvN += s.n;
      });
      segs.forEach(function (s) {
        if (s.type === "words") seen += s.n;
        else if (s.type === "break" && seen && nkjvN) {
          var at = Math.round((seen / nkjvN) * words.length);
          if (at > 0 && at < words.length) breakAt[at] = true;
        }
      });
    }
    var html = "";
    var i = 0;
    while (i < words.length) {
      var bold = !!boldMarks[i];
      var italic = !!italicMarks[i];
      var j = i + 1;
      while (j < words.length && !!boldMarks[j] === bold && !!italicMarks[j] === italic && !breakAt[j]) j++;
      var chunk = escTxt(words.slice(i, j).join(" "));
      if (italic) chunk = "<i>" + chunk + "</i>";
      if (bold) chunk = "<b>" + chunk + "</b>";
      if (html) html += breakAt[i] ? "<br>" : " ";
      html += chunk;
      i = j;
    }
    return html;
  }
  function verseMapFromHtml(html) {
    var map = {};
    var raw = String(html || "");
    var leftover = raw.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi, function (_, attrs, inner) {
      var vs = /data-vs\s*=\s*["']?(\d+)/i.exec(attrs || "");
      var sup = /^\s*<sup\b[^>]*>\s*(\d+)\s*<\/sup>\s*/i.exec(inner);
      var n = vs ? Number(vs[1]) : sup ? Number(sup[1]) : 0;
      if (sup) inner = inner.replace(/^\s*<sup\b[^>]*>\s*\d+\s*<\/sup>\s*/i, "");
      inner = inner.replace(/<span\b[^>]*\bew-vs\b[^>]*>[\s\S]*?<\/span>\s*/gi, "");
      inner = inner.replace(/<span\b[^>]*\bew-vs-text\b[^>]*>([\s\S]*?)<\/span>/gi, "$1");
      inner = sanitizeVerseInner(inner);
      if (n && inner) map[n] = inner;
      return "";
    });
    leftover = sanitizeVerseInner(leftover);
    if (leftover && Object.keys(map).length) {
      var last = Math.max.apply(null, Object.keys(map).map(Number));
      map[last] = (map[last] ? map[last] + " " : "") + leftover;
    }
    if (Object.keys(map).length) return map;
    var parts = raw.split(/<br\s*\/?>|\n/);
    if (parts[0] && /\b\d+\s*:\s*\d+/.test(parts[0])) parts = parts.slice(1);
    var cur = 0;
    var buf = [];
    function flush() {
      if (cur && buf.length) map[cur] = buf.join("<br>").replace(/^(<br>)+|(<br>)+$/g, "").trim();
    }
    function pushLine(line) {
      var s = String(line || "");
      var cut = s.match(/^(.*?)\s*(?:\.{2,}|…)\s*(\d+)\s+([\s\S]*)$/);
      if (cut && (String(cut[1] || "").trim() || cur)) {
        if (String(cut[1] || "").trim()) buf.push(cut[1]);
        flush();
        cur = Number(cut[2]);
        buf = [cut[3]];
        return;
      }
      var m = s.match(/^\s*(\d+)\s+([\s\S]*)$/);
      if (m) {
        flush();
        cur = Number(m[1]);
        buf = [m[2]];
      } else if (cur) buf.push(s);
    }
    parts.forEach(function (line) {
      var s = String(line || "");
      var start = s.match(/^\s*(\d+)\s+/);
      var previous = start ? Number(start[1]) : cur;
      var offset = start ? start[0].length : 0;
      var re = /\s+(\d+)\s+(?=\S)/g;
      re.lastIndex = offset;
      var from = 0;
      var m;
      while ((m = re.exec(s))) {
        if (previous && m.index > 0 && Number(m[1]) === previous + 1) {
          pushLine(s.slice(from, m.index));
          from = m.index;
          previous++;
        }
      }
      pushLine(s.slice(from));
    });
    flush();
    return map;
  }
  function extraBookName(ref) {
    var b = ref && bookByNum(ref.book);
    if (!b) return "";
    var names = {
      "1Es": "1 Esdras",
      Tob: "Tobit",
      Jdt: "Judith",
      Wis: "Wisdom",
      Sir: "Sirach",
      Lje: "the Letter of Jeremiah",
      Bar: "Baruch",
      "1Ma": "1 Maccabees",
      "2Ma": "2 Maccabees",
      Man: "the Prayer of Manasseh",
      "2Es": "2 Esdras",
      Sus: "Susanna",
      Bel: "Bel and the Dragon",
      Aza: "the Prayer of Azariah",
      Jub: "Jubilees",
      "1En": "1 Enoch",
    };
    return names[b[0]] || b[0];
  }
  function extraWarningHtml(ref) {
    var name = extraBookName(ref);
    return (
      '<p class="ew-extra-note">This book of ' +
      name +
      " is not inspired scripture but shows what people of that time might of believed.</p>"
    );
  }
  function withExtraWarning(html, ref) {
    html = String(html || "");
    html = html.replace(/<p[^>]*class="[^"]*ew-extra-note[^"]*"[^>]*>[\s\S]*?<\/p>/gi, "");
    html = html.replace(/<p>\s*<sup>\s*This book of [\s\S]*?<\/sup>\s*<\/p>/gi, "");
    html = html.replace(/<p[^>]*>This book of [\s\S]*?is not (?:authorised|inspired) scripture[\s\S]*?<\/p>/gi, "");
    if (!html || !ref || !isExtraBook(ref.book)) return html;
    return extraWarningHtml(ref) + html;
  }
  function styleBrackets(html) {
    var s = String(html || "");
    if (!s || s.indexOf("[") === -1) return s;
    s = s.replace(/<span class="ew-note">([\s\S]*?)<\/span>/gi, "$1");
    return s.replace(/(<[^>]*>)|(\[[^\[\]]+\])/g, function (m, tag, br) {
      if (tag) return tag;
      return '<span class="ew-note">' + br + "</span>";
    });
  }
  function cleanPopupVerseHtml(html) {
    var s = String(html || "");
    if (!isTenMinuteStoriesSite()) {
      return s.replace(/(<span[^>]*class="ew-note"[^>]*>\[Yahweh\]<\/span>)|(\[Yahweh\])/g, function(m, wrapped, bare){
        return wrapped ? wrapped : '<span class="ew-note">[Yahweh]</span>';
      });
    }
    // 10-Minute-Stories: replace LORD / GOD (even inside inline tags or followed by [Yahweh]) directly with Yahweh
    s = s.replace(/(?:<\/?(?:strong|b|em|i|span)[^>]*>\s*)*\b(?:LORD|GOD)(['\u2019]s)?(?:\s*<\/(?:strong|b|em|i|span)>)*\s*(?:<span[^>]*class="ew-note"[^>]*>)?\s*\[Yahweh\](?:<\/span>)?/g, function(m, poss) {
      var openStrong = /<strong\b/i.test(m) && !/<\/strong>/i.test(m) ? "<strong>" : "";
      var closeStrong = !/<strong\b/i.test(m) && /<\/strong>/i.test(m) ? "</strong>" : "";
      return openStrong + "Yahweh" + (poss || "") + closeStrong;
    });
    s = s.replace(/\b(?:LORD(?! OF LORDS)|GOD)(['\u2019]s)?\b/g, function(_m, poss) {
      return "Yahweh" + (poss || "");
    });
    s = s.replace(/(?:<span[^>]*class="ew-note"[^>]*>)?\s*\[Yahweh\](?:<\/span>)?/g, "");
    s = s.replace(/Yahweh(?=[A-Za-z])/g, "Yahweh ");
    return dropTheBeforeYahweh(s);
  }
  function setPopupHtml(html) {
    html = cleanPopupVerseHtml(html);
    html = withExtraWarning(html, currentRef);
    nkjvHtml = html;
    if (body) body.innerHTML = styleBrackets(html);
  }
  function htmlFromVerseMap(map, from, to) {
    var a = Number(from);
    var b = Number(to || from);
    var bits = [];
    for (var n = a; n <= b; n++) {
      if (!map[n]) continue;
      bits.push("<p><sup>" + n + "</sup> " + map[n] + "</p>");
    }
    return bits.join("");
  }
  function applyPopupVerses(storedText, verses) {
    var kept = storedText ? verseMapFromHtml(storedHtml(storedText)) : {};
    addMissingVerses(kept, verses || []);
    var html = htmlFromVerseMap(kept, currentRef.vs1, vs2Safe(currentRef));
    if (!html) return false;
    setPopupHtml(html);
    savedCopy = nkjvHtml;
    markHitPassages();
    return true;
  }
  function addMissingVerses(map, verses) {
    (verses || []).forEach(function (v) {
      if (v && v.vs && !map[v.vs]) map[v.vs] = String(v.text || "").replace(/</g, "&lt;");
    });
    return map;
  }

  var box, body, title, select, alt, altWrap, saveBtn, saveCloseBtn, revertBtn, cancelBtn, chapterBtn, prefBtn;
  var dirty = false;
  var snapshot = "";
  var savedCopy = "";
  var trNow, trList, chTrPick, chTrNow, chTrList, chView = "NKJV";
  var chBox, chList, chTitle, chHint, chPickBtn, chPrev, chNext, chPick = false, chBrowse;
  var currentRef, nkjvHtml, savedLink, linkSnap, inFile;
  var chStart, chEnd, chRows, chFreshRange = false;
  var refMode = false, rbClose;

  function setRefRange(start, end) {
    var a = Number(start);
    var b = Number(end || start);
    if (b < a) {
      var t = a;
      a = b;
      b = t;
    }
    currentRef.vs1 = a;
    currentRef.vs2 = b;
    currentRef.ch2 = currentRef.ch1;
    currentRef.raw = "";
    currentRef.label = refLabel(currentRef);
    if (title) setAbbrTitle(title, refShown(currentRef), currentRef.tr || "NKJV");
    if (chTitle) chTitle.textContent = refShown(currentRef);
  }
  function updateSavedLink() {
    if (!savedLink || !currentRef || !currentRef.vs1) return;
    savedLink.setAttribute("data-ref", currentRef.label);
    // 28 Nov 2026 (job 21): in the footnotes column the link always shows the saved ref, and its number stays outside it.
    var noteLink = window.ewFootnotes.inFootnotesCol(savedLink);
    if (noteLink && savedLink.querySelector(".fn")) window.ewFootnotes.liftFnOutOfRef(savedLink);
    var shown = String(savedLink.textContent || "").replace(/\s+/g, " ").trim();
    var label = String(currentRef.label || "").replace(/\s+/g, " ").trim();
    if (noteLink || !shown || shown.toLowerCase() === label.toLowerCase() || parseChapter(shown)) savedLink.textContent = currentRef.label;
    var host = savedLink.closest && savedLink.closest("[contenteditable='true']");
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function refFromSelection() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var node = sel.anchorNode;
    var el = node && node.nodeType === 1 ? node : node && node.parentNode;
    if (el && el.closest) return el.closest("a.ref");
    return null;
  }
  function bumpHost(el) {
    if (el && el.closest && el.closest("#ew-info-modal") && typeof window.ewSyncInfo === "function") {
      window.ewSyncInfo();
      return;
    }
    var host = el && el.closest && el.closest("[contenteditable='true']");
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function unwrapRef(a) {
    if (!a || !a.parentNode) return;
    var host = a.closest && a.closest("[contenteditable='true']");
    while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
    a.remove();
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function linkFromNode(node) {
    var el = node && node.nodeType === 1 ? node : node && node.parentNode;
    if (!el || !el.closest) return null;
    var a = el.closest("a.ref");
    if (a) return a;
    var fn = el.closest(".fn");
    if (!fn) return null;
    var hit = noteRefForFn(fn);
    return hit && hit.a ? hit.a : null;
  }
  function linkInRange(range) {
    if (!range) return null;
    var direct = linkFromNode(range.startContainer) || linkFromNode(range.endContainer);
    if (direct) return direct;
    var root = range.commonAncestorContainer;
    var el = root && root.nodeType === 1 ? root : root && root.parentNode;
    if (!el || !el.querySelectorAll) return null;
    var list = el.querySelectorAll("a.ref");
    for (var i = 0; i < list.length; i++) {
      try {
        if (range.intersectsNode(list[i])) return list[i];
      } catch (err) {}
    }
    return null;
  }
  function linkAtEvent(ev) {
    var found = ev ? linkFromNode(ev.target) : null;
    if (found) return found;
    if (ev && ev.clientX != null && document.caretRangeFromPoint) {
      var caret = null;
      try { caret = document.caretRangeFromPoint(ev.clientX, ev.clientY); } catch (err) {}
      found = caret ? linkFromNode(caret.startContainer) : null;
      if (found) return found;
    }
    var sel = window.getSelection();
    if (sel && sel.rangeCount && !sel.isCollapsed) return linkInRange(sel.getRangeAt(0));
    return null;
  }
  function markLookup(a) {
    var old = document.querySelectorAll("a.ref[data-ew-hit]");
    for (var i = 0; i < old.length; i++) {
      if (old[i] !== a) old[i].removeAttribute("data-ew-hit");
    }
    if (a && a.setAttribute) a.setAttribute("data-ew-hit", "1");
  }
  function removeAnyLookup() {
    var menu = refMenu || ensureRefMenu();
    var link = menu._lookup || (menu._hit && menu._hit.a) || null;
    if (link && (!link.isConnected || !link.classList || !link.classList.contains("ref"))) link = null;
    if (!link) link = document.querySelector("a.ref[data-ew-hit]");
    if (!link && selectLookupMark()) {
      var sel = window.getSelection();
      link = (sel && sel.rangeCount && linkInRange(sel.getRangeAt(0))) || refFromSelection();
    }
    if (!link && menu._range) link = linkInRange(menu._range);
    if (!link) {
      var live = window.getSelection();
      if (live && live.rangeCount) link = linkInRange(live.getRangeAt(0)) || refFromSelection();
    }
    hideRefMenu();
    if (!link) return false;
    link.removeAttribute("data-ew-hit");
    unwrapRef(link);
    menu._lookup = null;
    if (menu._hit) menu._hit.a = null;
    return true;
  }
  function wrapCurrentSelection(ref) {
    var existing = refFromSelection();
    if (existing) {
      savedLink = existing;
      return existing;
    }
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return savedLink || null;
    var range = sel.getRangeAt(0);
    var a = document.createElement("a");
    a.className = "ref";
    a.href = "#ref";
    a.setAttribute("data-ref", ref.label);
    try {
      range.surroundContents(a);
    } catch (e) {
      a.appendChild(range.extractContents());
      range.insertNode(a);
    }
    savedLink = a;
    bumpHost(a);
    return a;
  }
  var lookupMark = null;
  function lookupHostOf(node) {
    var el = node && node.nodeType === 1 ? node : node && node.parentNode;
    return el && el.closest ? el.closest("[contenteditable='true']") : null;
  }
  function offsetInHost(host, node, offset) {
    var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    var count = 0;
    var n;
    while ((n = walker.nextNode())) {
      if (n === node) return count + offset;
      count += n.nodeValue.length;
    }
    return -1;
  }
  function rememberLookupRange() {
    lookupMark = null;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return;
    var range = sel.getRangeAt(0);
    var host = lookupHostOf(range.commonAncestorContainer);
    if (!host || !host.contains(range.startContainer) || !host.contains(range.endContainer)) return;
    var start = offsetInHost(host, range.startContainer, range.startOffset);
    var end = offsetInHost(host, range.endContainer, range.endOffset);
    if (start < 0 || end < 0 || end <= start) return;
    lookupMark = { host: host, start: start, end: end };
  }
  function selectLookupMark() {
    if (!lookupMark || !lookupMark.host || !lookupMark.host.isConnected) return false;
    var host = lookupMark.host;
    var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    var n;
    var count = 0;
    var startNode = null;
    var startOff = 0;
    var endNode = null;
    var endOff = 0;
    while ((n = walker.nextNode())) {
      var next = count + n.nodeValue.length;
      if (!startNode && lookupMark.start < next) {
        startNode = n;
        startOff = lookupMark.start - count;
      }
      if (lookupMark.end <= next) {
        endNode = n;
        endOff = lookupMark.end - count;
        break;
      }
      count = next;
    }
    if (!startNode || !endNode) return false;
    var range = document.createRange();
    try {
      range.setStart(startNode, startOff);
      range.setEnd(endNode, endOff);
    } catch (err) {
      return false;
    }
    var sel = window.getSelection();
    if (!sel) return false;
    sel.removeAllRanges();
    sel.addRange(range);
    return !sel.isCollapsed;
  }
  function applyTextLookup(ref) {
    if (!ref) return false;
    if (!selectLookupMark()) restoreRhmRange();
    var live = window.getSelection();
    if (!live || !live.rangeCount || live.isCollapsed) return false;
    var a = wrapCurrentSelection(ref);
    if (!a) return false;
    a.className = "ref";
    a.href = "#ref";
    a.setAttribute("data-ref", ref.label);
    bumpHost(a);
    if (savedLink === a) savedLink = null;
    lookupMark = null;
    return true;
  }
  function wrapNode(node, ref) {
    if (!node || !ref) return null;
    if (node.nodeType === 1) {
      if (node.closest) {
        var inside = node.closest("a.ref");
        if (inside) return inside;
      }
      var had = node.querySelector && node.querySelector("a.ref");
      if (had) return had;
    }
    if (!node.parentNode) return null;
    var a = document.createElement("a");
    a.className = "ref";
    a.href = "#ref";
    a.setAttribute("data-ref", ref.label);
    node.parentNode.insertBefore(a, node);
    a.appendChild(node);
    savedLink = a;
    bumpHost(a);
    return a;
  }
  var refMenu;
  function ensureRefStyle() {
    if (document.getElementById("ew-ref-style")) return;
    var s = document.createElement("style");
    s.id = "ew-ref-style";
    s.textContent =
      ".ew-note{color:#6e6e6e;font-weight:normal;font-style:normal}" +
      "a.ref,.col a.ref,.col-text a.ref,.para a.ref{color:var(--title,#005eb8)!important;font-family:inherit!important;font-size:inherit!important;font-weight:inherit!important;font-style:inherit!important;text-decoration:underline;text-underline-offset:0.15em;cursor:pointer;white-space:normal;overflow-wrap:anywhere}" +
      "#ew-ref-menu{position:fixed;z-index:200;min-width:12rem;background:#fff;border:1px solid #c5d0d4;box-shadow:0 8px 22px rgba(0,0,0,.16);padding:0.15rem 0 0.35rem}" +
      "#ew-ref-menu[hidden]{display:none!important}" +
      "#ew-ref-menu .ew-ref-title{padding:0.3rem 0.75rem 0.15rem;font:800 0.82rem Arial,Helvetica,sans-serif;color:#1f6f78}" +
      "#ew-ref-menu .ew-ref-title:first-child{padding:0.08rem 0.75rem 0.02rem}" +
      "#ew-ref-menu .ew-ref-title.ew-rhm-font{border-top:2px solid var(--title,#004d97);margin-top:0.08rem;padding-top:0.22rem}" +
      "#ew-ref-menu button{display:block;width:100%;text-align:left;border:0;background:none;padding:0.35rem 0.75rem;font:700 0.88rem Arial,Helvetica,sans-serif;color:#1b3a4b;cursor:pointer}" +
      "#ew-ref-menu button[data-act]{padding:0.1rem 0.75rem}" +
      "#ew-ref-menu button[data-fn-act]{padding:0.1rem 0.75rem}" +
      "#ew-ref-menu button[hidden],#ew-ref-menu div[hidden]{display:none!important}" +
      "#ew-ref-menu .ew-fn-msg{padding:0.1rem 0.75rem 0.15rem;max-width:14rem;font:400 0.8rem Arial,Helvetica,sans-serif;color:#a33}" +
      "#ew-ref-menu .ew-rhm-ref-line{display:flex;align-items:center;gap:0.35rem;margin:0.1rem 0.75rem 0.15rem}" +
      "#ew-ref-menu .ew-rhm-ref-line button{display:inline-block;width:auto;flex:0 0 auto;padding:0.1rem 0.35rem;white-space:nowrap}" +
      "#ew-ref-menu .ew-rhm-ref-line input.ew-rhm-lookup{display:block;width:auto;flex:1 1 5.5rem;min-width:4.5rem;margin:0;height:1.55rem;padding:0 0.35rem;border:1px solid #c5d0d4;font:400 0.82rem Arial,Helvetica,sans-serif;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-open-line{display:flex;align-items:center;gap:0.35rem;margin:0.1rem 0.75rem 0.15rem}" +
      "#ew-ref-menu .ew-rhm-open-line button{display:inline-block;width:auto;flex:0 0 auto;padding:0.1rem 0.35rem;border:1px solid #c5d0d4;border-radius:3px;white-space:nowrap}" +
      "#ew-ref-menu .ew-rhm-open-line button.on{background:#e8eef6;color:#005eb8;border-color:#005eb8}" +
      "#ew-ref-menu .ew-rhm-open-line button:disabled{opacity:.45;cursor:default}" +
      "#ew-ref-menu button:hover{background:#eef3f4}" +
      "#ew-ref-menu .ew-rhm-size-pair{display:flex;align-items:stretch;gap:0.35rem;margin:0.08rem 0.75rem 0.3rem}" +
      "#ew-ref-menu .ew-rhm-size-row{display:flex;align-items:stretch;margin:0;width:4.7rem;height:1.55rem;border:1px solid #c5d0d4;background:#fff;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-size-row input{width:3.2rem;border:0;margin:0;padding:0 0.3rem;font:400 0.82rem Arial,Helvetica,sans-serif;background:#fff;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-spin{display:flex;flex-direction:column;width:1.15rem;border-left:1px solid #c5d0d4}" +
      "#ew-ref-menu .ew-rhm-spin button{display:flex;align-items:center;justify-content:center;flex:1;width:100%;height:auto;padding:0;margin:0;border:0;border-radius:0;font:700 7px/1 Arial,Helvetica,sans-serif;color:#1b3a4b;background:#f4f7f8;text-align:center;cursor:pointer}" +
      "#ew-ref-menu .ew-rhm-spin button+button{border-top:1px solid #c5d0d4}" +
      "#ew-ref-menu .ew-rhm-spin button:hover{background:#e4eaec}" +
      "#ew-ref-menu .ew-rhm-spin button:active{background:#d5dde0}" +
      "#ew-ref-menu .ew-rhm-color-row{display:flex;align-items:center;gap:0.22rem;margin:0.08rem 0.75rem 0.3rem}" +
      "#ew-ref-menu .ew-rhm-color-row input[type='color']{-webkit-appearance:none;appearance:none;width:1.1rem;height:1.1rem;padding:0;border:1px solid #c5d0d4;border-radius:2px;background:none;cursor:pointer;flex:0 0 1.1rem}" +
      "#ew-ref-menu .ew-rhm-color-row input[type='text']{width:5.2rem;height:1.55rem;margin:0;padding:0 0.35rem;font:400 0.82rem Arial,Helvetica,sans-serif;border:1px solid #c5d0d4;background:#fff;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-color-clear{display:inline-flex;align-items:center;justify-content:center;width:1.35rem;height:1.35rem;padding:0;margin:0;border:1px solid #c5d0d4;border-radius:2px;background:#f4f7f8;color:#1b3a4b;font:700 0.85rem Arial,Helvetica,sans-serif;line-height:1;text-align:center;cursor:pointer;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-color-clear:hover{background:#e4eaec;border-color:#9aa8ae}" +
      "#ew-ref-menu .ew-rhm-color-clear:active{background:#d5dde0}" +
      "#ew-ref-menu .ew-rhm-indent{display:flex;gap:0.25rem;padding:0.1rem 0.75rem 0.3rem}" +
      "#ew-ref-menu .ew-rhm-indent button{display:inline-flex;align-items:center;justify-content:center;width:1.6rem;height:1.6rem;padding:0;margin:0;border:1px solid #c5d0d4;border-radius:2px;background:#f4f7f8;color:#1b3a4b;font:700 1rem Arial,Helvetica,sans-serif;line-height:1;text-align:center;cursor:pointer;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-indent button:hover{background:#e4eaec;border-color:#9aa8ae}" +
      "#ew-ref-menu .ew-rhm-indent button:active{background:#d5dde0}" +
      "#ew-ref-menu [hidden]{display:none!important}" +
      "#ew-ref-menu .ew-rhm-align{display:grid;grid-template-columns:repeat(3,1.6rem);gap:0.2rem;padding:0.1rem 0.75rem 0.3rem}" +
      "#ew-ref-menu .ew-rhm-align button{display:inline-flex;align-items:center;justify-content:center;width:1.6rem;height:1.6rem;padding:0;margin:0;border:1px solid #c5d0d4;border-radius:2px;background:#f4f7f8;color:#1b3a4b;font:700 0.95rem Arial,Helvetica,sans-serif;line-height:1;text-align:center;cursor:pointer;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-align button:hover{background:#e4eaec;border-color:#9aa8ae}" +
      "#ew-ref-menu .ew-rhm-align button.on{background:#e8eef6;color:#005eb8;border-color:#005eb8}" +
      "#ew-ref-menu button.ew-rhm-align-clear:disabled{opacity:.45;cursor:default}" +
      "#ew-ref-menu .ew-rhm-list{display:flex;align-items:center;gap:0.25rem;padding:0.1rem 0.75rem 0.3rem}" +
      "#ew-ref-menu .ew-rhm-list button{display:inline-flex;align-items:center;justify-content:center;width:1.6rem;height:1.6rem;padding:0;margin:0;border:1px solid #c5d0d4;border-radius:2px;background:#f4f7f8;color:#1b3a4b;font:700 1rem Arial,Helvetica,sans-serif;line-height:1;text-align:center;cursor:pointer;box-sizing:border-box}" +
      "#ew-ref-menu .ew-rhm-list button:hover{background:#e4eaec;border-color:#9aa8ae}" +
      "#ew-ref-menu .ew-rhm-list button:active{background:#d5dde0}" +
      "#ew-ref-menu .ew-rhm-list input{width:2.4rem;height:1.6rem;margin:0;padding:0 0.2rem;border:1px solid #c5d0d4;background:#fff;font:400 0.82rem Arial,Helvetica,sans-serif;box-sizing:border-box}" +
      ".col-text .bit[data-gap]{margin-bottom:var(--bit-gap,0px)!important}" +
      "#ew-ref-menu button[data-rhm='details'],#ew-ref-menu button[data-rhm='info'],#ew-ref-menu button[data-rhm='hidden-sub']{display:block;width:auto;max-width:calc(100% - 1.5rem);margin:0.06rem 0.75rem;padding:0.28rem 0.55rem;border:1px solid #c5d0d4;border-radius:2px;background:#e4eaec;color:#5a6d75;font:400 0.82rem Arial,Helvetica,sans-serif;text-align:left;cursor:pointer;box-sizing:border-box}" +
      "#ew-ref-menu button[data-rhm='details']:hover,#ew-ref-menu button[data-rhm='info']:hover,#ew-ref-menu button[data-rhm='hidden-sub']:hover{background:#d5dde0;color:#1b3a4b}" +
      ".bit.ew-details{display:block;width:max-content;max-width:100%;margin:0.25rem 0 var(--para-gap,0px);padding:0.22rem 0.55rem;border:1px solid #c5d0d4;border-radius:2px;background:#e4eaec;color:#5a6d75;font:400 0.88em Arial,Helvetica,sans-serif;line-height:1.25;cursor:pointer;user-select:none;-webkit-user-select:none;box-sizing:border-box}" +
      ".bit.ew-details.open{background:#1f6f78;color:#f6f7eb;border-color:#1f6f78}" +
      ".col-text .bit.ew-details:not(.open)~.bit{display:none!important}" +
      ".bit.ew-info{display:block;width:max-content;max-width:100%;cursor:pointer;user-select:none;-webkit-user-select:none;box-sizing:border-box}" +
      ".bit.ew-info .ew-info-mark{font-weight:700;margin-right:0.35em}" +
      ".col-text .bit.ew-info~.bit{display:none!important}" +
      "#ew-info-modal{display:none;position:fixed;z-index:70;inset:0;align-items:center;justify-content:center;background:rgba(0,0,0,.45)}" +
      "#ew-info-modal.open{display:flex}" +
      "#ew-info-modal .ew-info-card{position:relative;box-sizing:border-box;width:85%;max-width:720px;max-height:88vh;overflow:visible;margin:20px;padding:1.4rem 1.8rem 1.6rem;background:#f6f7eb;border:2px solid #0058B0;border-radius:5px;box-shadow:0 10px 30px rgba(0,0,0,.35);color:#333;font:400 16px/1.25 Arial,Helvetica,sans-serif}" +
      "#ew-info-modal .ew-info-body{overflow:auto;max-height:calc(88vh - 4.5rem)}" +
      "#ew-info-modal .ew-info-x{position:absolute;top:0.55rem;right:0.7rem;border:0;background:transparent;color:#0058B0;font:700 2rem/1 Arial,Helvetica,sans-serif;cursor:pointer}" +
      "#ew-info-modal .ew-info-title{margin:0 2rem 0.85rem 0;padding:0 0 8px;background:transparent;border:0;color:#0058B0;font-size:18px;font-weight:700;line-height:1.2;letter-spacing:0.01em;text-decoration:underline;text-underline-offset:0.12em}" +
      "#ew-info-modal .ew-info-body .bit{display:block;margin:0 0 8px;padding:4px 0 2px;font-size:16px;font-weight:400;line-height:1.25;color:#333}" +
      "#ew-info-modal .ew-info-body .bit.indent{margin-left:15px;padding-left:0}" +
      "#ew-info-modal .ew-info-body a.ref{color:#0066cc;font-weight:700;font-size:16px;text-decoration:underline;text-underline-offset:0.12em}" +
      "a.ref.ew-extra,.fn.ew-extra,.fn.ew-extra .fn-mark,.fn.ew-extra .fn-tip,#ew-verse.ew-extra .ew-verse-ref,#ew-verse.ew-extra .ew-extra-note{color:#0a7a22!important}" +
      "#ew-verse.ew-extra .ew-verse-body{font-size:1.22em;line-height:1.28}" +
      "#ew-verse.ew-extra .ew-verse-body p{margin:0 0 .18em;line-height:inherit}" +
      "#ew-verse.ew-extra .ew-extra-note{font-size:.92em;line-height:1.3;margin:0 0 .45em}";
    if (!document.getElementById("ew-fn-style")) {
      s.textContent +=
        ".fn-keep{white-space:nowrap}" +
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
    }
    document.head.appendChild(s);
  }
  // 24 Nov 2026 (John): Align shows only for a column in the editor's page view.
  function paintRhmAlign(menu, ev) {
    var colEl = ev && ev.target && ev.target.closest ? ev.target.closest(".col") : null;
    var paraEl = colEl && colEl.closest ? colEl.closest(".para") : null;
    var inFrame = window.parent && window.parent !== window;
    var cid = colEl ? colEl.getAttribute("data-col") || "" : "";
    menu._col = inFrame && paraEl && cid ? { para: paraEl.getAttribute("data-para") || "", col: cid } : null;
    var cur = menu._col ? colEl.getAttribute("data-align") || "" : "";
    var parts = menu.querySelectorAll(".ew-rhm-align-title, .ew-rhm-align, .ew-rhm-align-clear");
    for (var i = 0; i < parts.length; i++) parts[i].hidden = !menu._col;
    var btns = menu.querySelectorAll("[data-col-align]");
    for (var j = 0; j < btns.length; j++) {
      var v = btns[j].getAttribute("data-col-align");
      if (btns[j].classList) btns[j].classList.toggle("on", !!cur && v === cur);
      if (v === "clear") btns[j].disabled = !cur;
    }
  }
  function hideRefMenu() {
    // job2040 (Bill Now 1, 9 Dec 2026): a scroll or wheel nudge of under 80px (and any scroll inside the menu) leaves the menu open; a click away, Escape and a real scroll still close it.
    var j40e = arguments[0];
    if (j40e && j40e.type === "scroll" && refMenu && !refMenu.hidden) {
      var j40t = j40e.target;
      if (j40t && j40t.nodeType === 1 && refMenu.contains(j40t)) return;
      var j40y = (j40t && j40t.nodeType === 1) ? (j40t.scrollTop || 0) : (window.pageYOffset || 0);
      if (refMenu._j40y == null) refMenu._j40y = j40y;
      if (Math.abs(j40y - refMenu._j40y) < 80) return;
    }
    if (refMenu) { refMenu._j40y = null; refMenu.hidden = true; }
  }
  function openFirst(a) {
    // Job 688 (Sir, 16 Dec 2026 15:57): clicking a footnote always opens the stored footnote box; Context opens the chapter.
    return "ref";
  }
  function rhmLink() {
    var a = refMenu && (refMenu._lookup || (refMenu._hit && refMenu._hit.a));
    return a && a.isConnected && a.classList && a.classList.contains("ref") ? a : null;
  }
  function paintRhmOpen() {
    if (!refMenu) return;
    var a = rhmLink();
    var first = openFirst(a);
    Array.prototype.forEach.call(refMenu.querySelectorAll("[data-act='open-ref'], [data-act='open-chapter']"), function (btn) {
      btn.disabled = !a;
      btn.classList.toggle("on", !!a && btn.getAttribute("data-act") === "open-" + first);
    });
  }
  function applyOpenFirst(act) {
    var a = rhmLink();
    if (!a) return false;
    if (act === "open-chapter") a.setAttribute("data-open", "chapter");
    else a.removeAttribute("data-open");
    bumpHost(a);
    paintRhmOpen();
    return true;
  }
  function selectedText() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return "";
    return String(sel.toString() || "").replace(/\s+/g, " ").trim();
  }
  function hitFromEvent(ev) {
    var t = ev.target && ev.target.nodeType === 1 ? ev.target : ev.target && ev.target.parentNode;
    if (!t || !t.closest) return null;
    var a = t.closest("a.ref");
    if (a) return { a: a, text: a.getAttribute("data-ref") || a.textContent, node: null };
    var fn = t.closest(".fn");
    if (fn) {
      var near = fn.nextElementSibling;
      if (!(near && near.classList && near.classList.contains("ref"))) {
        var bit = fn.closest ? fn.closest(".bit") || fn.parentNode : fn.parentNode;
        near = bit && bit.querySelector ? bit.querySelector("a.ref") : null;
      }
      if (near && near.classList && near.classList.contains("ref")) {
        return { a: near, fn: fn, text: near.getAttribute("data-ref") || near.textContent, node: null };
      }
      return { a: null, fn: fn, text: selectedText() || "", node: fn };
    }
    var sel = selectedText();
    if (sel) {
      var fromSel = refFromSelection();
      if (fromSel) return { a: fromSel, text: fromSel.getAttribute("data-ref") || sel, node: null };
      if (parseChapter(sel)) return { a: null, text: sel, node: null };
    }
    return null;
  }
  function ensureRefMenu() {
    ensureRefStyle();
    if (refMenu) return refMenu;
    refMenu = document.createElement("div");
    refMenu.id = "ew-ref-menu";
    refMenu.hidden = true;
    refMenu.innerHTML =
      '<div class="ew-ref-title">Popups</div>' +
      '<button type="button" data-rhm="text-popup">Text Popup</button>' +
      '<button type="button" data-rhm="pic" class="ew-pic-item">Picture</button>' +
      '<button type="button" data-rhm="pic-end" class="ew-pic-item">End text beside picture</button>' +
      // 28 Nov 2026 (Sir, job 21): one Refs and Footnotes block; only the items that fit what was right-clicked show.
      '<div class="ew-ref-title">Refs and Footnotes</div>' +
      '<div class="ew-rhm-ref-line">' +
      '<input id="ew-rhm-lookup" class="ew-rhm-lookup" type="text" placeholder="Ref, e.g. Eph 1:4" spellcheck="false" aria-label="Scripture ref" />' +
      "</div>" +
      '<button type="button" data-fn-act="add" title="Adds a numbered marker here and its footnote with this ref">Add footnote here</button>' +
      '<button type="button" data-act="lookup" data-fn-show="lookup" title="Links the selected words to this ref (no footnote)">Add plain ref</button>' +
      '<button type="button" data-fn-act="change" title="Changes this ref; the number stays">Change ref</button>' +
      '<button type="button" data-fn-act="plain" title="The word before the marker links to the ref; the footnote goes">Make plain ref</button>' +
      '<button type="button" data-fn-act="footnote" title="The link goes; a marker and footnote with its ref take its place">Make footnote</button>' +
      '<div class="ew-rhm-open-line ew-fn-move">' +
      '<button type="button" data-fn-act="up" title="Swaps this footnote\'s ref with the one above">Move up</button>' +
      '<button type="button" data-fn-act="down" title="Swaps this footnote\'s ref with the one below">Move down</button>' +
      "</div>" +
      '<button type="button" data-fn-act="delete">Delete</button>' +
      '<div class="ew-fn-msg" hidden></div>' +
      '<button type="button" data-act="new" hidden>New</button>' +
      '<button type="button" data-act="remove" hidden>Remove</button>' +
      '<button type="button" data-act="footnote" hidden>Foot note</button>' +
      '<div class="ew-rhm-open-line">' +
      '<button type="button" data-act="open-ref" title="Opens the Ref Box first">Ref Box</button>' +
      '<button type="button" data-act="open-chapter" title="Opens the Chapter Box first">Chapter Box</button>' +
      "</div>" +
      '<div class="ew-ref-title ew-rhm-font">Font Size</div>' +
      '<div class="ew-rhm-size-pair">' +
      '<div class="ew-rhm-size-row">' +
      '<input id="ew-rhm-size" type="text" inputmode="numeric" value="20" title="Font size" aria-label="Font size" />' +
      '<span class="ew-rhm-spin">' +
      '<button type="button" data-size="up" tabindex="-1" title="Larger" aria-label="Larger">▲</button>' +
      '<button type="button" data-size="down" tabindex="-1" title="Smaller" aria-label="Smaller">▼</button>' +
      "</span></div>" +
      '<div class="ew-rhm-size-row">' +
      '<input id="ew-rhm-para" type="text" inputmode="numeric" value="0" title="Paragraph size" aria-label="Paragraph size" />' +
      '<span class="ew-rhm-spin">' +
      '<button type="button" data-para="up" tabindex="-1" title="More space" aria-label="More space">▲</button>' +
      '<button type="button" data-para="down" tabindex="-1" title="Less space" aria-label="Less space">▼</button>' +
      "</span></div></div>" +
      '<div class="ew-ref-title">Colour</div>' +
      '<span class="ew-rhm-color-row">' +
      '<input type="color" id="ew-rhm-color" value="#1b3a4b" title="Colour" />' +
      '<input type="text" id="ew-rhm-color-text" value="#1b3a4b" spellcheck="false" />' +
      '<button type="button" class="ew-rhm-color-clear" id="ew-rhm-color-clear" title="Remove colour" aria-label="Remove colour">×</button>' +
      "</span>" +
      '<div class="ew-ref-title">Indent</div>' +
      '<div class="ew-rhm-indent">' +
      '<button type="button" data-rhm="indent" data-on="1" title="Indent" aria-label="Indent">+</button>' +
      '<button type="button" data-rhm="indent" data-on="0" title="Remove indent" aria-label="Remove indent">-</button>' +
      "</div>" +
      '<div class="ew-ref-title">List</div>' +
      '<div class="ew-rhm-list">' +
      '<button type="button" data-rhm="list" data-kind="bullet" title="Bullet list" aria-label="Bullet list">•</button>' +
      '<button type="button" data-rhm="list" data-kind="number" title="Numbered list" aria-label="Numbered list">1.</button>' +
      '<input id="ew-rhm-list-start" type="number" min="1" step="1" value="1" title="Start number" aria-label="Start number" />' +
      '<button type="button" data-rhm="list" data-kind="none" title="Remove list" aria-label="Remove list">−</button>' +
      "</div>" +
      '<button type="button" data-rhm="details">Additional Details</button>' +
      '<button type="button" data-rhm="info">Information</button>' +
      '<button type="button" data-rhm="hidden-sub">Hidden-Sub-Section</button>' +
      // 24 Nov 2026 (John): the column's own alignment (a local override, not the shared format).
      '<div class="ew-ref-title ew-rhm-align-title">Align</div>' +
      '<div class="ew-rhm-align">' +
      '<button type="button" data-col-align="top-left" title="Top left" aria-label="Top left">↖</button>' +
      '<button type="button" data-col-align="top-centre" title="Top centre" aria-label="Top centre">↑</button>' +
      '<button type="button" data-col-align="top-right" title="Top right" aria-label="Top right">↗</button>' +
      '<button type="button" data-col-align="middle-left" title="Middle left" aria-label="Middle left">←</button>' +
      '<button type="button" data-col-align="middle-centre" title="Middle centre" aria-label="Middle centre">•</button>' +
      '<button type="button" data-col-align="middle-right" title="Middle right" aria-label="Middle right">→</button>' +
      '<button type="button" data-col-align="bottom-left" title="Bottom left" aria-label="Bottom left">↙</button>' +
      '<button type="button" data-col-align="bottom-centre" title="Bottom centre" aria-label="Bottom centre">↓</button>' +
      '<button type="button" data-col-align="bottom-right" title="Bottom right" aria-label="Bottom right">↘</button>' +
      "</div>" +
      '<button type="button" class="ew-rhm-align-clear" data-col-align="clear" title="Back to the format\'s own alignment">Clear alignment</button>';
    document.body.appendChild(refMenu);
    refMenu.addEventListener("mousedown", function (ev) {
      ev.stopPropagation();
      if (ev.target.closest && ev.target.closest("[data-size], [data-para]")) ev.preventDefault();
    });
    var lookupField = refMenu.querySelector("#ew-rhm-lookup");
    if (lookupField) {
      lookupField.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        ev.stopPropagation();
        var rawLookup = String(lookupField.value || "").replace(/\s+/g, " ").trim();
        var fnState = refMenu._fnState;
        if (fnState && fnState.change) {
          runFnAct("change");
          return;
        }
        var lookupRef = parseChapter(rawLookup);
        if (!lookupRef) return;
        if (!applyTextLookup(lookupRef)) return;
        hideRefMenu();
      });
    }
    refMenu.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("input, .ew-rhm-size-box, .ew-rhm-color-row")) {
        if (ev.target.id === "ew-rhm-color-clear" || (ev.target.closest && ev.target.closest("#ew-rhm-color-clear"))) {
          ev.preventDefault();
          ev.stopPropagation();
          restoreRhmRange();
          applyRhmColor("#1b3a4b");
          var t = refMenu.querySelector("#ew-rhm-color-text");
          if (t) t.value = "";
        }
        return;
      }
      var alignBtn = ev.target.closest && ev.target.closest("[data-col-align]");
      if (alignBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        if (alignBtn.disabled) return;
        var alignCol = refMenu._col;
        if (alignCol && window.parent && window.parent !== window) {
          window.parent.postMessage({ type: "col-align", id: alignCol.para, col: alignCol.col, align: alignBtn.getAttribute("data-col-align") }, "*");
        }
        hideRefMenu();
        return;
      }
      var sizeBtn = ev.target.closest && ev.target.closest("[data-size]");
      if (sizeBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        nudgeRhmSize(sizeBtn.getAttribute("data-size") === "up" ? 1 : -1);
        return;
      }
      var paraBtn = ev.target.closest && ev.target.closest("[data-para]");
      if (paraBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        nudgeRhmPara(paraBtn.getAttribute("data-para") === "up" ? 1 : -1);
        return;
      }
      var indentBtn = ev.target.closest && ev.target.closest("[data-rhm='indent']");
      if (indentBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        applyRhmIndent(indentBtn.getAttribute("data-on") !== "0");
        return;
      }
      var listBtn = ev.target.closest && ev.target.closest("[data-rhm='list']");
      if (listBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        var startEl = refMenu.querySelector("#ew-rhm-list-start");
        var start = parseInt((startEl && startEl.value) || "1", 10);
        applyRhmList(listBtn.getAttribute("data-kind") || "none", start);
        return;
      }
      // 2 Dec 2026 (Sir): Picture in the text, and End text beside picture.
      var picBtn = ev.target.closest && ev.target.closest("[data-rhm='pic'], [data-rhm='pic-end']");
      if (picBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        if (picBtn.getAttribute("data-rhm") === "pic-end") {
          var whyEnd = picEnd();
          if (whyEnd && whyEnd !== "removed") {
            fnMsg(whyEnd);
            return;
          }
          hideRefMenu();
          return;
        }
        hideRefMenu();
        picOpen(picInfo());
        return;
      }
      // 25 Nov 2026 (John): Text Popup, first under Popups, same action as the edit-form menu.
      var textPopBtn = ev.target.closest && ev.target.closest("[data-rhm='text-popup']");
      if (textPopBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        refMenu.hidden = true;
        if (typeof window.ewInsertTextPopup === "function") window.ewInsertTextPopup(true);
        else if (window.parent && window.parent !== window) window.parent.postMessage({ type: "insert-text-popup" }, "*");
        return;
      }
      var hiddenSubBtn = ev.target.closest && ev.target.closest("[data-rhm='hidden-sub']");
      if (hiddenSubBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        var htext = "";
        var hid = "";
        var sel = window.getSelection();
        if (sel && !sel.isCollapsed) htext = String(sel.toString() || "").replace(/\s+/g, " ").trim();
        var node = sel && sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null;
        if (node && node.nodeType === 3) node = node.parentNode;
        var el = node && node.nodeType === 1 ? node : null;
        var heading = el && el.closest && (el.closest("h2.edit-heading") || el.closest("button.ew-hidden-sub") || el.closest(".subsec"));
        if (heading) {
          hid = heading.getAttribute("data-heading") || "";
          if (!htext) htext = String(heading.innerText || heading.textContent || "").replace(/\s+/g, " ").trim();
        }
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: "heading-rhm-apply", id: hid, text: htext }, "*");
        }
        hideRefMenu();
        return;
      }
      var detailsBtn = ev.target.closest && ev.target.closest("[data-rhm='details']");
      if (detailsBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        insertRhmDetails((refMenu && refMenu._bits) || []);
        hideRefMenu();
        return;
      }
      var infoBtn = ev.target.closest && ev.target.closest("[data-rhm='info']");
      if (infoBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        insertRhmInfo((refMenu && refMenu._bits) || []);
        hideRefMenu();
        return;
      }
      var fnBtn = ev.target.closest && ev.target.closest("[data-fn-act]");
      if (fnBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        runFnAct(fnBtn.getAttribute("data-fn-act"));
        return;
      }
      var btn = ev.target.closest && ev.target.closest("[data-act]");
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      var act = btn.getAttribute("data-act");
      if (act === "lookup") {
        var field = refMenu.querySelector("#ew-rhm-lookup");
        var rawLookup = field ? String(field.value || "").replace(/\s+/g, " ").trim() : "";
        var lookupRef = parseChapter(rawLookup);
        if (!lookupRef) {
          fnMsg("Type the ref first, e.g. Eph 1:4");
          return;
        }
        if (!applyTextLookup(lookupRef)) {
          fnMsg("Select the words to link first.");
          return;
        }
        hideRefMenu();
        return;
      }
      if (act === "remove") {
        removeAnyLookup();
        return;
      }
      if (act === "open-ref" || act === "open-chapter") {
        if (!applyOpenFirst(act)) return;
        hideRefMenu();
        return;
      }
      var hit = refMenu._hit;
      if (act === "new" && !(hit && parseChapter(String(hit.text || "")))) {
        // 2 Dec 2026 (Sir): say so instead of closing silently when what is selected is not a ref.
        fnMsg("Type the ref first, e.g. Eph 1:4");
        return;
      }
      hideRefMenu();
      if (!hit) return;
      if (act === "edit" && hit.a) {
        var rawEdit = hit.a.getAttribute("data-ref") || hit.a.textContent;
        var er = parseChapter(rawEdit);
        if (!er) return;
        ensureBox();
        holdRef(er, rawEdit);
        savedLink = hit.a;
        lookupThenShow();
        return;
      }
      if (act === "new") {
        var nr = parseChapter(hit.text);
        if (!nr) return;
        var a = null;
        if (hit.a) a = hit.a;
        else if (selectedText()) a = wrapCurrentSelection(nr);
        else if (hit.node) a = wrapNode(hit.node, nr);
        if (a && window.ewFootnotes.inFootnotesCol(a)) {
          var key = String(a.getAttribute("data-ref") || "").replace(/\s+/g, " ").trim().toLowerCase();
          var col = a.closest(".col");
          var copies = 0;
          if (col && key) {
            var links = col.querySelectorAll("a.ref");
            for (var i = 0; i < links.length; i++) {
              var k = String(links[i].getAttribute("data-ref") || "").replace(/\s+/g, " ").trim().toLowerCase();
              if (k === key) copies += 1;
            }
          }
          if (copies <= 1) window.ewFootnotes.prependFootnote(a);
          window.ewFootnotes.renumberRow(a.closest(".para"));
        }
        ensureBox();
        holdRef(nr, hit.text);
        lookupThenShow();
        return;
      }
      if (act === "footnote") window.ewFootnotes.applyFootnote(hit);
    });
    var sizeInp = refMenu.querySelector("#ew-rhm-size");
    if (sizeInp) {
      sizeInp.addEventListener("change", function () {
        applyRhmSize(sizeInp.value);
      });
    }
    var paraInp = refMenu.querySelector("#ew-rhm-para");
    if (paraInp) {
      paraInp.addEventListener("change", function () {
        applyRhmPara(paraInp.value);
      });
    }
    var color = refMenu.querySelector("#ew-rhm-color");
    var colorText = refMenu.querySelector("#ew-rhm-color-text");
    if (color) {
      color.addEventListener("input", function () {
        if (colorText) colorText.value = color.value;
        applyRhmColor(color.value);
      });
    }
    if (colorText) {
      colorText.addEventListener("change", function () {
        var hex = String(colorText.value || "").trim();
        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
        if (color) color.value = hex.length === 4 ? hex : hex.slice(0, 7);
        applyRhmColor(hex);
      });
    }
    document.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("#ew-ref-menu")) return;
      hideRefMenu();
    });
    document.addEventListener("scroll", hideRefMenu, true);
    return refMenu;
  }
  function rgbToHex(c) {
    var m = String(c || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!m) {
      var s = String(c || "").trim();
      return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? s : "#1b3a4b";
    }
    function h(n) {
      n = Number(n);
      return (n < 16 ? "0" : "") + n.toString(16);
    }
    return "#" + h(m[1]) + h(m[2]) + h(m[3]);
  }
  function rangeHost() {
    var node = null;
    if (refMenu && refMenu._range) node = refMenu._range.startContainer;
    else {
      var sel = window.getSelection();
      if (sel && sel.rangeCount) node = sel.anchorNode;
    }
    if (!node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el.classList && el.classList.contains("fn")) el = el.parentElement;
    return el;
  }
  function storyPx(el) {
    var host = el || rangeHost();
    if (!host || !host.closest) return 20;
    var bit = host.closest(".bit") || host.closest(".col-text") || host.closest(".col");
    if (!bit) return 20;
    var px = parseFloat(window.getComputedStyle(bit).fontSize);
    return px > 0 ? Math.round(px) : 20;
  }
  function selectionPx() {
    var host = rangeHost();
    var base = storyPx(host);
    var el = host;
    while (el && el.classList && !el.classList.contains("bit") && !el.classList.contains("col-text") && !el.classList.contains("col")) {
      if (el.style && el.style.fontSize) {
        var n = parseInt(el.style.fontSize, 10);
        if (n > 0 && Math.abs(n - base) <= 8) return n;
        break;
      }
      el = el.parentElement;
    }
    return base;
  }
  function nudgeRhmSize(delta) {
    restoreRhmRange();
    var n = selectionPx() + delta;
    if (n < 4) n = 4;
    if (n > 120) n = 120;
    var sizeInp = refMenu && refMenu.querySelector("#ew-rhm-size");
    if (sizeInp) sizeInp.value = String(n);
    applyRhmSize(n);
  }
  function fillRhmFields(el) {
    var host = rangeHost() || (el && (el.nodeType === 1 ? el : el.parentElement));
    var cs = host && window.getComputedStyle(host);
    var size = refMenu && refMenu.querySelector("#ew-rhm-size");
    var para = refMenu && refMenu.querySelector("#ew-rhm-para");
    var pick = refMenu && refMenu.querySelector("#ew-rhm-color");
    var text = refMenu && refMenu.querySelector("#ew-rhm-color-text");
    if (size) size.value = String(selectionPx());
    if (para) para.value = String(selectionParaGap());
    var hex = cs ? rgbToHex(cs.color) : "#1b3a4b";
    if (pick) pick.value = hex;
    if (text) text.value = hex;
  }
  function keepRhmRange() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || !refMenu) return;
    try {
      refMenu._range = sel.getRangeAt(0).cloneRange();
    } catch (e) {}
  }
  function applyRhmColor(hex) {
    restoreRhmRange();
    if (!hex) return;
    try {
      document.execCommand("styleWithCSS", false, true);
    } catch (e2) {}
    document.execCommand("foreColor", false, hex);
    keepRhmRange();
    bumpHost(document.activeElement);
    restoreRhmRange();
  }
  function restoreRhmRange() {
    var sel = window.getSelection();
    if (!sel || !refMenu || !refMenu._range) return;
    sel.removeAllRanges();
    try {
      sel.addRange(refMenu._range);
    } catch (e) {}
  }
  function tellTitleFontSize(titleEl, px) {
    if (!(titleEl && window.parent && window.parent !== window)) return;
    var colEl = titleEl.closest(".col");
    var paraEl = titleEl.closest(".para") || titleEl.closest("[data-para]");
    window.parent.postMessage({
      type: "edit-col",
      id: paraEl ? paraEl.getAttribute("data-para") : "",
      col: colEl ? colEl.getAttribute("data-col") : "",
      field: titleEl.classList.contains("row-title") ? "rowTitleFontSize" : "titleFontSize",
      text: String(titleEl.innerText || "").replace(/\s+$/, ""),
      size: px,
      editedAt: Date.now(),
      leave: true
    }, "*");
  }
  function applyRhmSize(px) {
    px = parseInt(px, 10);
    if (!(px > 0)) return;
    restoreRhmRange();
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return;
    var range = sel.getRangeAt(0);
    var node = range.commonAncestorContainer;
    var el = node && node.nodeType === 1 ? node : node && node.parentElement;
    // 3 Dec 2026 (Sir, job 318): column/row titles are stored as plain text, so a size span would be
    // stripped on save. Set the size on the title element and persist it as titleFontSize.
    var titleEl = el && el.closest && el.closest(".col-title, .row-title");
    if (titleEl) {
      titleEl.style.fontSize = px + "px";
      keepRhmRange();
      tellTitleFontSize(titleEl, px);
      bumpHost(titleEl);
      restoreRhmRange();
      return;
    }
    var span = null;
    if (el && el.style && el.style.fontSize && el.classList && !el.classList.contains("bit") && !el.classList.contains("col-text") && el.textContent === range.toString()) {
      span = el;
    }
    if (span) {
      span.style.fontSize = px + "px";
    } else {
      span = document.createElement("span");
      span.style.fontSize = px + "px";
      try {
        range.surroundContents(span);
      } catch (e) {
        span.appendChild(range.extractContents());
        range.insertNode(span);
      }
    }
    try {
      var nr = document.createRange();
      nr.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(nr);
    } catch (e2) {}
    keepRhmRange();
    bumpHost(span);
    restoreRhmRange();
  }
  function rhmBits(ev) {
    var bits = [];
    var root = ev && ev.target && ev.target.closest && ev.target.closest(".col-text, #ew-info-modal .ew-info-body");
    if (!root) return bits;
    var sel = window.getSelection();
    var list = root.querySelectorAll(".bit");
    if (sel && sel.rangeCount) {
      var range = sel.getRangeAt(0);
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        try {
          var br = document.createRange();
          br.selectNodeContents(b);
          if (range.compareBoundaryPoints(Range.END_TO_START, br) < 0 && range.compareBoundaryPoints(Range.START_TO_END, br) > 0) bits.push(b);
        } catch (e) {}
      }
    }
    if (!bits.length) {
      var cur = ev && ev.target;
      if (cur && cur.nodeType === 3) cur = cur.parentNode;
      while (cur && cur !== root && !(cur.classList && cur.classList.contains("bit"))) cur = cur.parentNode;
      if (cur && cur.classList && cur.classList.contains("bit")) bits.push(cur);
    }
    return bits;
  }

/* 9 Dec 2026 (Sir, job listfix): numbering and indent from the right-hand menu must apply to the selected
   text lines only, never to a picture. A text block that holds an in-text picture (img data-intext) used to be
   numbered or indented whole, so the number sat beside the picture instead of the text. Here the selected
   text lines are split out into their own blocks (and a leading in-text picture into a picture-only block)
   before the list or indent is applied. Other blocks are returned unchanged. */
function ewPicSafeBits(bits, range) {
  var out = [];
  for (var i = 0; i < (bits || []).length; i++) {
    var part = ewPicSplitBit(bits[i], range);
    for (var j = 0; j < part.length; j++) out.push(part[j]);
  }
  return out;
}
function ewPicSplitBit(b, range) {
  if (!b || b.nodeType !== 1 || !b.querySelector) return [b];
  var PIC = "img, video, .ew-pic-box, .pic-mark, .pic-end";
  if (!b.querySelector(PIC)) return [b];
  if (!range) return [];
  var all = b.querySelectorAll(PIC);
  for (var a = 0; a < all.length; a++) {
    if (!(all[a].tagName === "IMG" && all[a].hasAttribute("data-intext"))) return [];
  }
  var doc = b.ownerDocument;
  var isPic = function (n) {
    return n.nodeType === 1 && n.tagName === "IMG" && n.hasAttribute("data-intext");
  };
  var lines = [[]];
  var kids = Array.prototype.slice.call(b.childNodes);
  for (var k = 0; k < kids.length; k++) {
    if (kids[k].nodeType === 1 && kids[k].tagName === "BR") lines.push([]);
    else lines[lines.length - 1].push(kids[k]);
  }
  var hit = function (nodes) {
    if (!nodes.length) return false;
    try {
      var lr = doc.createRange();
      lr.setStartBefore(nodes[0]);
      lr.setEndAfter(nodes[nodes.length - 1]);
      if (range.collapsed) {
        return range.compareBoundaryPoints(Range.END_TO_START, lr) <= 0 && range.compareBoundaryPoints(Range.START_TO_END, lr) >= 0;
      }
      return range.compareBoundaryPoints(Range.END_TO_START, lr) < 0 && range.compareBoundaryPoints(Range.START_TO_END, lr) > 0;
    } catch (e) {
      return false;
    }
  };
  var info = [];
  var anyTarget = false;
  for (var li = 0; li < lines.length; li++) {
    var nodes = lines[li];
    var lead = 0;
    while (lead < nodes.length && (isPic(nodes[lead]) || (nodes[lead].nodeType === 3 && !/\S/.test(nodes[lead].nodeValue || "")))) lead++;
    var rest = nodes.slice(lead);
    var restPic = false;
    var restText = false;
    for (var r = 0; r < rest.length; r++) {
      if (isPic(rest[r]) || (rest[r].nodeType === 1 && rest[r].querySelector && rest[r].querySelector(PIC))) restPic = true;
      if (/\S/.test(rest[r].textContent || "")) restText = true;
    }
    var target = !restPic && restText && hit(rest);
    if (target) anyTarget = true;
    info.push({ nodes: nodes, pics: nodes.slice(0, lead), rest: rest, target: target });
  }
  if (!anyTarget) return [];
  var pieces = [];
  var pending = null;
  for (var x = 0; x < info.length; x++) {
    var ln = info[x];
    if (ln.target) {
      pending = null;
      var hasPic = false;
      for (var p = 0; p < ln.pics.length; p++) if (isPic(ln.pics[p])) hasPic = true;
      if (hasPic) pieces.push({ lines: [ln.pics], target: false, picOnly: true });
      pieces.push({ lines: [ln.rest], target: true });
    } else if (pending) {
      pending.lines.push(ln.nodes);
    } else {
      pending = { lines: [ln.nodes], target: false };
      pieces.push(pending);
    }
  }
  var firstText = -1;
  for (var q = 0; q < pieces.length; q++) {
    if (!pieces[q].picOnly) {
      firstText = q;
      break;
    }
  }
  var host = b.parentNode;
  var els = [];
  for (var e = 0; e < pieces.length; e++) {
    var pc = pieces[e];
    if (e === firstText) pc.el = b;
    else {
      var nb = pc.picOnly ? doc.createElement(b.tagName) : b.cloneNode(false);
      if (pc.picOnly) nb.className = "bit";
      pc.el = nb;
    }
    els.push(pc);
  }
  while (b.firstChild) b.removeChild(b.firstChild);
  var prev = null;
  for (var m = 0; m < els.length; m++) {
    var pe = els[m];
    if (pe.el !== b) {
      if (m < firstText) host.insertBefore(pe.el, b);
      else host.insertBefore(pe.el, prev ? prev.nextSibling : b.nextSibling);
    }
    for (var ls = 0; ls < pe.lines.length; ls++) {
      if (ls > 0) pe.el.appendChild(doc.createElement("br"));
      for (var nn = 0; nn < pe.lines[ls].length; nn++) pe.el.appendChild(pe.lines[ls][nn]);
    }
    if (!pe.el.firstChild) pe.el.appendChild(doc.createElement("br"));
    prev = pe.el;
  }
  var res = [];
  for (var t = 0; t < els.length; t++) if (els[t].target) res.push(els[t].el);
  return res;
}
  function applyRhmIndent(on) {
    restoreRhmRange();
    var bits = (refMenu && refMenu._bits) || [];
    bits = ewPicSafeBits(bits, refMenu && refMenu._range);
    if (bits.length && refMenu) refMenu._bits = bits;
    bits.forEach(function (b) {
      b.classList.toggle("indent", !!on);
    });
    if (bits[0]) bumpHost(bits[0]);
    restoreRhmRange();
    keepRhmRange();
  }
  function selectionParaGap() {
    var bits = (refMenu && refMenu._bits) || [];
    var b = bits[0];
    if (!b) {
      var host = rangeHost();
      b = host && host.closest && host.closest(".bit");
    }
    if (!b) return 0;
    var attr = b.getAttribute && b.getAttribute("data-gap");
    if (attr != null && attr !== "") {
      var n = parseInt(attr, 10);
      if (n >= 0) return n;
    }
    var cs = window.getComputedStyle(b);
    var raw = (cs.getPropertyValue("--para-gap") || cs.marginBottom || "").trim();
    var n = parseInt(raw, 10);
    return n >= 0 ? n : 0;
  }
  function setBitParaGap(b, px) {
    if (!b || !b.setAttribute) return;
    b.setAttribute("data-gap", String(px));
    b.style.marginBottom = px + "px";
    try {
      b.style.setProperty("--bit-gap", px + "px");
    } catch (e) {}
  }
  function applyRhmPara(px) {
    px = parseInt(px, 10);
    if (!(px >= 0)) px = 0;
    restoreRhmRange();
    var bits = (refMenu && refMenu._bits) || [];
    if (!bits.length) {
      var host = rangeHost();
      var one = host && host.closest && host.closest(".bit");
      if (one) bits = [one];
    }
    bits.forEach(function (b) {
      setBitParaGap(b, px);
    });
    var inp = refMenu && refMenu.querySelector("#ew-rhm-para");
    if (inp) inp.value = String(px);
    if (bits[0]) bumpHost(bits[0]);
    restoreRhmRange();
    keepRhmRange();
  }
  function nudgeRhmPara(delta) {
    restoreRhmRange();
    var inp = refMenu && refMenu.querySelector("#ew-rhm-para");
    var n = parseInt((inp && inp.value) || "", 10);
    if (!(n >= 0)) n = selectionParaGap();
    n += delta;
    if (n < 0) n = 0;
    if (n > 120) n = 120;
    if (inp) inp.value = String(n);
    applyRhmPara(n);
  }
  function applyRhmList(kind, start) {
    restoreRhmRange();
    var bits = (refMenu && refMenu._bits) || [];
    bits = ewPicSafeBits(bits, refMenu && refMenu._range);
    if (bits.length && refMenu) refMenu._bits = bits;
    var n = parseInt(start, 10);
    if (!(n > 0)) n = 1;
    bits.forEach(function (b) {
      if (!b || !b.classList) return;
      b.classList.remove("bullet", "numbered");
      b.removeAttribute("data-n");
      if (kind === "bullet") b.classList.add("bullet");
      else if (kind === "number") {
        b.classList.add("numbered");
        b.setAttribute("data-n", String(n));
        n += 1;
      }
    });
    if (kind === "number" && bits.length) {
      var last = bits[bits.length - 1];
      var m = parseInt(last.getAttribute("data-n") || "1", 10);
      var cur = last.nextElementSibling;
      while (cur && cur.classList && cur.classList.contains("bit") && cur.classList.contains("numbered")) {
        m += 1;
        cur.setAttribute("data-n", String(m));
        cur = cur.nextElementSibling;
      }
    }
    if (bits[0]) bumpHost(bits[0]);
    restoreRhmRange();
    keepRhmRange();
  }
  function fillRhmListStart(bits) {
    var inp = refMenu && refMenu.querySelector("#ew-rhm-list-start");
    if (!inp) return;
    var n = 1;
    for (var i = 0; i < (bits || []).length; i++) {
      var b = bits[i];
      if (b && b.classList && b.classList.contains("numbered")) {
        var sn = parseInt(b.getAttribute("data-n") || "1", 10);
        if (sn > 0) {
          n = sn;
          break;
        }
      }
    }
    inp.value = String(n);
  }
  function makeDetailsBit(doc) {
    var btn = (doc || document).createElement("span");
    btn.className = "bit ew-details";
    btn.setAttribute("contenteditable", "false");
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = "Additional Details";
    return btn;
  }
  function setDetailsOpen(btn, on) {
    if (!btn || !btn.classList) return;
    btn.classList.toggle("open", !!on);
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    btn.textContent = on ? "Hide Details" : "Additional Details";
  }
  function toggleDetails(btn) {
    setDetailsOpen(btn, !(btn && btn.classList && btn.classList.contains("open")));
  }
  function insertRhmDetails(bits) {
    var bit = bits && bits[0];
    if (!bit || !bit.parentNode) return;
    var host = bit.parentNode;
    var old = host.querySelector && host.querySelector(".bit.ew-details");
    if (old) old.remove();
    if (bit.classList && bit.classList.contains("ew-details")) {
      bumpHost(host);
      return;
    }
    host.insertBefore(makeDetailsBit(bit.ownerDocument), bit);
    bumpHost(host);
  }
  function makeInfoBit(doc, label) {
    var btn = (doc || document).createElement("span");
    btn.className = "bit ew-info";
    btn.setAttribute("contenteditable", "false");
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    btn.setAttribute("aria-expanded", "false");
    var lab = String(label || "").replace(/\s+/g, " ").trim() || "Information";
    btn.setAttribute("data-label", lab);
    btn.innerHTML = '<span class="ew-info-mark" aria-hidden="true">ⓘ</span> ' + lab.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return btn;
  }
  function insertRhmInfo(bits) {
    var bit = bits && bits[0];
    if (!bit || !bit.parentNode) return;
    if (bit.classList && (bit.classList.contains("ew-info") || bit.classList.contains("ew-details"))) {
      bumpHost(bit.parentNode);
      return;
    }
    var host = bit.parentNode;
    var old = host.querySelector && host.querySelector(".bit.ew-info");
    if (old) old.remove();
    var btn = makeInfoBit(bit.ownerDocument, bit.textContent);
    if (bit.classList.contains("indent")) btn.classList.add("indent");
    host.insertBefore(btn, bit);
    bit.remove();
    var extra = btn.nextElementSibling;
    if (extra && extra.classList && extra.classList.contains("ew-details")) extra.remove();
    bumpHost(host);
  }
  function fnTitleText(fn) {
    var hit = noteRefForFn(fn);
    if (!hit) return "";
    if (hit.a) {
      var dr = String(hit.a.getAttribute("data-ref") || "").replace(/\s+/g, " ").trim();
      if (dr) return dr;
    }
    return (hit.ref && hit.ref.label) || "";
  }
  function paintFnTitle(fn) {
    if (!fn) return;
    var lab = fnTitleText(fn);
    fn.removeAttribute("title");
    var tip = fn.querySelector(".fn-tip");
    if (lab) {
      if (!tip) {
        tip = document.createElement("span");
        tip.className = "fn-tip";
        fn.appendChild(tip);
      }
      tip.textContent = lab;
    } else if (tip) tip.parentNode.removeChild(tip);
    var hit = noteRefForFn(fn);
    fn.classList.toggle("ew-extra", !!(hit && hit.ref && Number(hit.ref.book) > 66));
  }
  // 28 Nov 2026 (Sir, job 21): the Refs and Footnotes items (footnotes.js does the work).
  function fnMsg(text) {
    var box = refMenu && refMenu.querySelector(".ew-fn-msg");
    if (!box) return;
    box.textContent = text || "";
    box.hidden = !text;
  }
  function paintFnItems(menu, ev) {
    var fx = window.ewFootnotes;
    var ctx = fx && fx.fnContext ? fx.fnContext(ev) : null;
    var st = fx && fx.fnMenuState ? fx.fnMenuState(ctx) : {};
    menu._fnCtx = ctx;
    menu._fnState = st;
    var kind = (ctx && ctx.kind) || "";
    var show = {
      add: !!st.add,
      lookup: kind === "text" || kind === "",
      change: !!st.change,
      plain: !!st.plain,
      footnote: !!st.footnote,
      up: !!st.up,
      down: !!st.down,
      "delete": !!st.del
    };
    Array.prototype.forEach.call(menu.querySelectorAll("[data-fn-act], [data-fn-show]"), function (b) {
      var k = b.getAttribute("data-fn-act") || b.getAttribute("data-fn-show");
      b.hidden = !show[k];
    });
    var move = menu.querySelector(".ew-fn-move");
    if (move) move.hidden = !(show.up || show.down);
    var del = menu.querySelector("[data-fn-act='delete']");
    if (del) del.textContent = kind === "link" || kind === "noteplain" ? "Delete ref" : "Delete footnote";
    var field = menu.querySelector("#ew-rhm-lookup");
    if (field && ctx && ctx.ref) field.value = ctx.ref;
    fnMsg("");
  }
  function runFnAct(act) {
    var fx = window.ewFootnotes;
    if (!fx || !fx.fnAct || !refMenu) return;
    var field = refMenu.querySelector("#ew-rhm-lookup");
    var res = fx.fnAct(act, refMenu._fnCtx, field ? field.value : "");
    if (res && res.ok) hideRefMenu();
    else fnMsg((res && res.msg) || "");
  }
  function showRefMenu(ev, hit) {
    var menu = ensureRefMenu();
    if (brMenuFor && !menu._br) {  // GEN-035: references are added only from the "Bible reference" item
      menu._br = true;
      var gone = menu.querySelector(".ew-rhm-ref-line").previousElementSibling, end = menu.querySelector(".ew-rhm-font");
      while (gone && gone !== end) { gone.style.display = "none"; gone = gone.nextElementSibling; }
    }
    paintFnItems(menu, ev);
    picHit(ev);
    paintPicItems(menu);
    menu._hit = hit || { text: selectedText(), a: null };
    var looked = (hit && hit.a) || linkAtEvent(ev);
    if (looked && !menu._hit.a) menu._hit.a = looked;
    menu._lookup = looked || menu._hit.a || null;
    markLookup(menu._lookup);
    menu._bits = rhmBits(ev);
    paintRhmAlign(menu, ev);
    menu._range = null;
    var sel = window.getSelection();
    if (sel && sel.rangeCount) {
      try {
        menu._range = sel.getRangeAt(0).cloneRange();
      } catch (e) {}
    }
    rememberLookupRange();
    menu.hidden = false;
    menu.style.visibility = "hidden";
    menu.style.left = "0px";
    menu.style.top = "0px";
    var w = menu.offsetWidth || 220;
    var h = menu.offsetHeight || 360;
    var x = ev.clientX || 0;
    var y = ev.clientY || 0;
    menu.style.left = Math.max(8, Math.min(x, window.innerWidth - w - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - h - 8)) + "px";
    menu.style.visibility = "";
    fillRhmFields(ev && ev.target);
    fillRhmListStart(menu._bits);
    paintRhmOpen();
    restoreRhmRange();
    return true;
  }
  function ensureBox() {
    if (box) return box;
    box = document.createElement("div");
    box.id = "ew-verse";
    box.hidden = true;
    box.innerHTML =
      '<div class="ew-verse-card">' +
      '<div class="ew-verse-bar">' +
      '<div class="ew-verse-bar-left">' +
      '<strong class="ew-verse-ref"></strong>' +
      '<button type="button" class="ew-chapter-btn">Show Chapter</button>' +
      "</div>" +
      '<div class="ew-verse-bar-right">' +
      '<button type="button" class="ew-revert" hidden>Revert</button>' +
      '<button type="button" class="ew-save" hidden>Save</button>' +
      '<button type="button" class="ew-save-close" hidden>Save and Close</button>' +
      '<button type="button" class="ew-verse-x">Close</button>' +
      "</div>" +
      "</div>" +
      '<div class="ew-verse-body"></div>' +
      '<div class="ew-verse-tools">' +
      '<button type="button" class="ew-pref-btn">Preferred Version</button>' +
      '<div class="ew-tr-pick" hidden>' +
      '<button type="button" class="ew-tr-now" aria-haspopup="listbox" aria-expanded="false" aria-label="Preferred version"></button>' +
      '<div class="ew-tr-list" role="listbox" hidden></div>' +
      "</div>" +
      "</div>" +
      '<div class="ew-verse-alt-wrap" hidden>' +
      '<div class="ew-verse-alt"></div>' +
      "</div>" +
      "</div>";
    document.body.appendChild(box);
    chBox = document.createElement("div");
    chBox.id = "ew-chapter";
    chBox.hidden = true;
    chBox.className = "ew-fn-pop";
    chBox.innerHTML =
      '<div class="ew-chapter-card ew-fn-card">' +
      '<div class="ew-verse-bar ew-fn-bar">' +
      '<button type="button" class="ew-ch-prev" aria-label="Previous chapter">&lt;</button>' +
      '<strong class="ew-chapter-title"></strong>' +
      '<span class="ew-rb-tr">NKJV</span>' +
      '<button type="button" class="ew-ch-next" aria-label="Next chapter">&gt;</button>' +
      '<div class="ew-tr-pick ew-ch-tr">' +
      '<button type="button" class="ew-versions-btn" aria-haspopup="listbox" aria-expanded="false">Versions</button>' +
      '<span class="ew-ver-now"></span>' +
      '<div class="ew-tr-list" role="listbox" hidden></div>' +
      "</div>" +
      '<span class="ew-fn-mod">' +
      '<button type="button" class="ew-fn-modify">Modify</button>' +
      '<span class="ew-fn-msg" hidden>Click the first verse</span>' +
      "</span>" +
      '<button type="button" class="ew-save" hidden>Save</button>' +
      '<button type="button" class="ew-save-close" hidden>Save and Close</button>' +
      '<button type="button" class="ew-chapter-x">Close</button>' +
      '<button type="button" class="ew-rb-x" aria-label="Close">×</button>' +
      "</div>" +
      '<div class="ew-chapter-list"></div>' +
      '<div class="ew-rb-foot">' +
      '<button type="button" class="ew-rb-context">Context</button>' +
      '<button type="button" class="ew-rb-close">Close</button>' +
      "</div>" +
      "</div>";
    ensureFootnoteStyle();
    document.body.appendChild(chBox);
    title = box.querySelector(".ew-verse-ref");
    body = box.querySelector(".ew-verse-body");
    alt = box.querySelector(".ew-verse-alt");
    altWrap = box.querySelector(".ew-verse-alt-wrap");
    saveBtn = chBox.querySelector(".ew-save");
    saveCloseBtn = chBox.querySelector(".ew-save-close");
    revertBtn = null;
    cancelBtn = chBox.querySelector(".ew-chapter-x");
    chapterBtn = box.querySelector(".ew-chapter-btn");
    prefBtn = box.querySelector(".ew-pref-btn");
    chList = chBox.querySelector(".ew-chapter-list");
    chTitle = chBox.querySelector(".ew-chapter-title");
    chHint = chBox.querySelector(".ew-chapter-hint");
    chPickBtn = chBox.querySelector(".ew-fn-modify");
    chPrev = chBox.querySelector(".ew-ch-prev");
    chNext = chBox.querySelector(".ew-ch-next");
    select = box.querySelector(".ew-tr-pick");
    trNow = box.querySelector(".ew-tr-now");
    trList = box.querySelector(".ew-tr-list");
    fillTrList(trList);
    trNow.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var open = trList.hidden;
      closeTrLists();
      if (open) {
        trList.hidden = false;
        trNow.setAttribute("aria-expanded", "true");
      }
    });
    trList.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var row = ev.target.closest && ev.target.closest("[data-tr]");
      if (!row) return;
      setChosen(row.getAttribute("data-tr"));
      closeTrLists();
      paintTrPick();
      paintPreferred();
      if (chBox && !chBox.hidden) {
        chView = currentTr();
        loadChapter();
      }
    });
    chTrPick = chBox.querySelector(".ew-ch-tr");
    chTrNow = chBox.querySelector(".ew-versions-btn");
    chTrList = chTrPick.querySelector(".ew-tr-list");
    fillVersionsList(chTrList);
    function placeVersionList(btn, list) {
      var r = btn.getBoundingClientRect();
      list.style.setProperty("position", "fixed", "important");
      list.style.setProperty("left", r.left + "px", "important");
      list.style.setProperty("top", r.bottom + 4 + "px", "important");
      list.style.setProperty("min-width", "0", "important");
      list.style.setProperty("width", "max-content", "important");
      list.style.setProperty("max-height", "none", "important");
      list.style.setProperty("height", "auto", "important");
      list.style.setProperty("overflow", "visible", "important");
      list.style.setProperty("z-index", "200", "important");
    }
    chTrNow.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (currentRef && isExtraBook(currentRef.book)) return;
      var open = chTrList.hidden;
      closeTrLists();
      if (open) {
        chTrList.hidden = false;
        chTrNow.setAttribute("aria-expanded", "true");
        placeVersionList(chTrNow, chTrList);
      }
    });
    chTrList.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var row = ev.target.closest && ev.target.closest("[data-tr]");
      if (!row) return;
      setChosen(row.getAttribute("data-tr"));
      chView = row.getAttribute("data-tr");
      closeTrLists();
      paintVersionsBtn();
      loadChapter();
    });
    box.addEventListener("click", closeTrLists);
    chBox.addEventListener("click", closeTrLists);
    paintTrPick();
    saveBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      saveCurrent();
    });
    if (saveCloseBtn) {
      saveCloseBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        saveCurrent(true);
      });
    }
    if (revertBtn) {
      revertBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        revertSaved();
      });
    }
    cancelBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (dirty || chPick) cancelFootnote();
      else hide();
    });
    rbClose = chBox.querySelector(".ew-rb-close");
    [chBox.querySelector(".ew-rb-x"), rbClose].forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (dirty || chPick) cancelFootnote();
        else hide();
      });
    });
    chBox.querySelector(".ew-rb-context").addEventListener("click", function (ev) {
      ev.stopPropagation();
      expandRefBox();
    });
    chapterBtn.addEventListener("click", function () {
      openChapter();
    });
    prefBtn.addEventListener("click", function () {
      setPrefOn(!prefOn());
      syncPref();
    });
    function noteEdit() {
      if (!canEditVerses()) return;
      if ((body.innerHTML || "") !== snapshot) markDirty();
      else {
        dirty = false;
        syncChrome();
      }
    }
    body.addEventListener("input", noteEdit);
    body.addEventListener("keyup", noteEdit);
    body.addEventListener("keydown", function (ev) {
      if (!canEditVerses()) return;
      if (ev.isComposing) return;
      if (ev.key === "Enter") {
        ev.preventDefault();
        document.execCommand(ev.shiftKey ? "insertLineBreak" : "insertParagraph");
        noteEdit();
        return;
      }
      if (!(ev.metaKey || ev.ctrlKey) || ev.altKey) return;
      var key = (ev.key || "").toLowerCase();
      if (key !== "b" && key !== "i" && key !== "u") return;
      ev.preventDefault();
      document.execCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
      noteEdit();
    });
    body.addEventListener("paste", function () {
      setTimeout(noteEdit, 0);
    });
    if (chPickBtn) {
      chPickBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!canEditVerses()) return;
        if (refMode) expandRefBox();
        chPick = !chPick;
        if (chPick) {
          chStart = 0;
          chEnd = 0;
          paintChapterRows();
        }
        syncPickBtn();
      });
    }
    if (chPrev) chPrev.addEventListener("click", function (ev) {
      ev.stopPropagation();
      shiftChapter(-1);
    });
    if (chNext) chNext.addEventListener("click", function (ev) {
      ev.stopPropagation();
      shiftChapter(1);
    });
    chList.addEventListener("mousedown", function (ev) {
      if (chPick || !canEditVerses()) return;
      var text = ev.target.closest && ev.target.closest(".ew-vs-text");
      if (!text) return;
      text.contentEditable = "true";
    });
    chList.addEventListener("click", function (ev) {
      if (!chPick) return;
      var row = ev.target.closest && ev.target.closest("[data-vs]");
      if (!row || !chList.contains(row)) return;
      ev.preventDefault();
      onChapterClick({ currentTarget: row });
    });
    chList.addEventListener("input", noteHits);
    chList.addEventListener("keyup", noteHits);
    function verseSibling(el, dir) {
      var n = el;
      while (n) {
        n = dir < 0 ? n.previousElementSibling : n.nextElementSibling;
        if (!n) return null;
        if (n.classList && n.classList.contains("ew-ch-gap")) continue;
        return n;
      }
      return null;
    }
    function editBlock(node) {
      var el = node && (node.nodeType === 1 ? node : node.parentElement);
      var hits = el && el.closest && el.closest(".ew-ch-hits");
      if (!hits) return null;
      while (el && el.parentElement !== hits) el = el.parentElement;
      return el && el !== hits ? el : null;
    }
    function caretText(block, before) {
      var sel = window.getSelection();
      if (!sel || !sel.isCollapsed || !sel.rangeCount || !block) return null;
      var range = sel.getRangeAt(0);
      if (!block.contains(range.startContainer)) return null;
      var slice = range.cloneRange();
      slice.selectNodeContents(block);
      if (before) slice.setEnd(range.startContainer, range.startOffset);
      else slice.setStart(range.startContainer, range.startOffset);
      return slice.toString();
    }
    function placeCaret(node) {
      var sel = window.getSelection();
      var range = document.createRange();
      range.setStart(node, 0);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    chList.addEventListener("keydown", function (ev) {
      if (!canEditVerses() || chPick || ev.isComposing) return;
      var node = ev.target;
      var host = node && node.closest && node.closest(".ew-ch-hits");
      if (!host) {
        var sel = window.getSelection();
        node = sel && sel.anchorNode;
        if (node && node.nodeType === 3) node = node.parentElement;
        host = node && node.closest && node.closest(".ew-ch-hits");
      }
      if (!host) return;
      var key = (ev.key || "").toLowerCase();
      if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && (key === "b" || key === "i" || key === "u")) {
        ev.preventDefault();
        document.execCommand(key === "b" ? "bold" : key === "i" ? "italic" : "underline");
        noteHits();
        return;
      }
      var text = node.closest && node.closest(".ew-vs-text");
      if (!text) return;
      if (ev.key === "Backspace" && caretText(text, true) === "") {
        var prev = verseSibling(text.parentElement, -1);
        var prevText = prev && prev.querySelector && prev.querySelector(".ew-vs-text");
        if (!prevText) return;
        ev.preventDefault();
        var mark = document.createTextNode("");
        prevText.appendChild(mark);
        while (text.firstChild) prevText.appendChild(text.firstChild);
        text.parentElement.remove();
        placeCaret(mark);
        noteHits();
        return;
      }
      if (ev.key === "Delete" && caretText(text, false) === "") {
        var next = verseSibling(text.parentElement, 1);
        var nextText = next && next.querySelector && next.querySelector(".ew-vs-text");
        if (!nextText) return;
        ev.preventDefault();
        while (nextText.firstChild) text.appendChild(nextText.firstChild);
        next.remove();
        noteHits();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape") return;
      if ((chBox && !chBox.hidden) || (box && !box.hidden)) cancelFootnote();
    });
    document.addEventListener("mousedown", function (ev) {
      var open = (chBox && !chBox.hidden) || (box && !box.hidden);
      if (!open) return;
      var t = ev.target;
      if (t.closest && t.closest("#ew-verse, #ew-chapter, a.ref, #ew-pick, #ew-ref-menu")) return;
      cancelFootnote();
    });
    return box;
  }
  function hideChapter() {
    closeTrLists();
    setRefMode(false);
    chPick = false;
    syncPickBtn();
    if (chBox) chBox.hidden = true;
  }
  function hide() {
    hideChapter();
    closeTrLists();
    if (box) box.hidden = true;
    currentRef = null;
    nkjvHtml = "";
    savedLink = null;
    inFile = false;
    dirty = false;
    snapshot = "";
    savedCopy = "";
    chStart = 0;
    chEnd = 0;
  }
  function markClean() {
    dirty = false;
    var hits = chList && chList.querySelector(".ew-ch-hits");
    snapshot = hits ? hits.innerHTML : body ? body.innerHTML : "";
    syncChrome();
  }
  function markDirty() {
    if (!canEditVerses()) return;
    dirty = true;
    syncChrome();
  }
  function syncChrome() {
    var edit = canEditVerses();
    if (chapterBtn) chapterBtn.hidden = false;
    if (chHint) chHint.hidden = true;
    syncPickBtn();
    if (body) body.contentEditable = edit ? "true" : "false";
    if (!cancelBtn) return;
    if (saveBtn) {
      saveBtn.hidden = !edit || !dirty;
      saveBtn.disabled = !edit || !dirty;
      saveBtn.textContent = "Save";
    }
    if (saveCloseBtn) {
      saveCloseBtn.hidden = !edit || !dirty;
      saveCloseBtn.disabled = !edit || !dirty;
      saveCloseBtn.textContent = "Save and Close";
    }
    if (revertBtn) revertBtn.hidden = true;
    cancelBtn.hidden = false;
    cancelBtn.textContent = edit && (dirty || chPick) ? "Cancel" : "Close";
    cancelBtn.disabled = false;
    if (rbClose) rbClose.textContent = cancelBtn.textContent;
    syncPref();
  }
  function syncTools() {
    syncChrome();
  }
  function currentTr() {
    var id = chosen();
    return id === "NKJV" ? "ESV" : id;
  }
  function paintTrPick() {
    var cur = currentTr();
    if (trNow) trNow.textContent = trShort(cur);
    if (trList) {
      Array.prototype.forEach.call(trList.querySelectorAll("[data-tr]"), function (row) {
        row.classList.toggle("on", row.getAttribute("data-tr") === cur);
      });
    }
    if (chTrList) {
      Array.prototype.forEach.call(chTrList.querySelectorAll("[data-tr]"), function (row) {
        row.classList.toggle("on", row.getAttribute("data-tr") === cur && chView !== "NKJV");
      });
    }
    if (chTrPick) chTrPick.classList.toggle("on", chView !== "NKJV");
  }
  function syncPref() {
    var extra = !!(currentRef && isExtraBook(currentRef.book));
    if (prefBtn) prefBtn.hidden = extra;
    if (extra) {
      if (altWrap) altWrap.hidden = true;
      return;
    }
    var on = prefOn();
    prefBtn.classList.toggle("on", on);
    prefBtn.setAttribute("aria-pressed", on ? "true" : "false");
    prefBtn.textContent = "Preferred Version";
    if (select) select.hidden = !on;
    altWrap.hidden = !on;
    paintTrPick();
    if (on) paintPreferred();
    else alt.textContent = "";
  }
  function paintPreferred() {
    if (!alt || !currentRef || !currentRef.vs1 || !prefOn()) return;
    var tr = currentTr();
    paintTrPick();
    alt.textContent = "Opening " + tr + "…";
    loadPassage(currentRef, tr)
      .then(function (verses) {
        if (!verses.length) {
          alt.textContent = "That passage was not found in " + tr + ".";
          return;
        }
        var nkjvMap = verseMapFromHtml(nkjvHtml || (body && body.innerHTML) || "");
        alt.innerHTML = verses
          .map(function (v) {
            var inner = shapeLike(nkjvMap[v.vs] || "", v.text);
            return "<p><sup>" + v.vs + "</sup> " + inner + "</p>";
          })
          .join("");
        paintChapterRows();
      })
      .catch(function () {
        alt.textContent = "Could not open " + tr + " just now.";
      });
  }
  function markHitPassages() {
    paintChapterRows();
  }
  function refHitRange() {
    if (!currentRef || !currentRef.vs1) return null;
    var a = Number(currentRef.vs1);
    var b = Number(currentRef.vs2 || currentRef.vs1);
    if (b < a) {
      var t = a;
      a = b;
      b = t;
    }
    return { a: a, b: b };
  }
  function chapterHitSet() {
    if (!sameChapter() || !currentRef || !window.ewVerseHits) return null;
    return window.ewVerseHits(currentRef.raw || currentRef.label || "", Number(chBrowse.ch));
  }
  function paintChapterRows() {
    if (!chList) return;
    var a = chStart;
    var b = chEnd || chStart;
    if (b && a && b < a) {
      var t = a;
      a = b;
      b = t;
    }
    var listed = chapterHitSet();
    var hit = refHitRange();
    var same =
      !!(chBrowse && currentRef && currentRef.book === chBrowse.book && Number(currentRef.ch1) === Number(chBrowse.ch));
    Array.prototype.forEach.call(chList.querySelectorAll(".ew-ch-row"), function (row) {
      var n = Number(row.getAttribute("data-vs"));
      row.classList.remove("on", "mid", "hit");
      if (same && listed) {
        if (listed[n]) row.classList.add("hit");
      } else if (same && hit && n >= hit.a && n <= hit.b) row.classList.add("hit");
      if (n === chStart || n === chEnd) row.classList.add("on");
      else if (a && b && n > a && n < b) row.classList.add("mid");
    });
  }
  function syncPickBtn() {
    if (!chPickBtn) return;
    chPickBtn.hidden = !canEditVerses();
    chPickBtn.classList.toggle("on", chPick);
    chPickBtn.textContent = "Modify";
    var msg = chBox && chBox.querySelector(".ew-fn-msg");
    if (msg) {
      msg.hidden = !chPick;
      msg.textContent = !chStart ? "Click the first verse" : "Click the second verse";
    }
    var hits = chList && chList.querySelector(".ew-ch-hits");
    if (hits) {
      hits.contentEditable = "false";
      Array.prototype.forEach.call(hits.querySelectorAll(".ew-vs-text"), function (text) {
        text.contentEditable = canEditVerses() && !chPick ? "true" : "false";
      });
    }
  }
  function bookByNum(n) {
    var i;
    for (i = 0; i < BOOKS.length; i++) {
      if (BOOKS[i][1] === n) return BOOKS[i];
    }
    return null;
  }
  function chCount(book) {
    var b = bookByNum(book);
    if (b && b[3]) return b[3];
    return CHAPS[book] || 1;
  }
  function bookIndex(n) {
    var i;
    for (i = 0; i < BOOKS.length; i++) {
      if (BOOKS[i][1] === n) return i;
    }
    return -1;
  }
  function syncChNav() {
    if (!chBrowse) return;
    var i = bookIndex(chBrowse.book);
    if (chPrev) chPrev.hidden = i <= 0 && chBrowse.ch <= 1;
    if (chNext) chNext.hidden = i >= BOOKS.length - 1 && chBrowse.ch >= chCount(chBrowse.book);
  }
  function shiftChapter(dir) {
    if (!chBrowse) return;
    var book = chBrowse.book;
    var ch = chBrowse.ch + dir;
    var max = chCount(book);
    var i = bookIndex(book);
    if (ch < 1) {
      if (i <= 0) return;
      book = BOOKS[i - 1][1];
      ch = chCount(book);
    } else if (ch > max) {
      if (i < 0 || i >= BOOKS.length - 1) return;
      book = BOOKS[i + 1][1];
      ch = 1;
    }
    var b = bookByNum(book);
    if (!b) return;
    chBrowse = { book: book, name: b[0], ch: ch };
    loadChapter();
  }
  function onChapterClick(ev) {
    if (!canEditVerses() || !chPick) return;
    var row = ev.currentTarget;
    var n = Number(row.getAttribute("data-vs"));
    if (!chStart || chEnd) {
      chStart = n;
      chEnd = 0;
      paintChapterRows();
      syncPickBtn();
      return;
    }
    chEnd = n;
    if (chBrowse) {
      currentRef.book = chBrowse.book;
      currentRef.name = chBrowse.name;
      currentRef.ch1 = chBrowse.ch;
      currentRef.ch2 = chBrowse.ch;
    }
    paintChapterRows();
    setRefRange(chStart, chEnd);
    chPick = false;
    syncPickBtn();
    markDirty();
    // A range picked with Modify takes every verse from the selected translation,
    // not from the site's stored pieces, so gap dots are never shown or saved.
    chFreshRange = true;
    loadChapter();
  }
  function openChapter() {
    if (!currentRef) return;
    ensureBox();
    chView = prefOn() ? currentTr() : "NKJV";
    chPick = false;
    chBrowse = { book: currentRef.book, name: currentRef.name, ch: currentRef.ch1 };
    chStart = currentRef.vs1 || 0;
    chEnd = currentRef.vs2 || currentRef.vs1 || 0;
    chBox.hidden = false;
    markExtraChrome();
    syncPickBtn();
    loadChapter();
  }
  function sameChapter() {
    return !!(
      chBrowse &&
      currentRef &&
      currentRef.book === chBrowse.book &&
      Number(currentRef.ch1) === Number(chBrowse.ch)
    );
  }
  function spaceRefVerses(box) {
    if (!box) return;
    var old = box.querySelectorAll(".ew-ch-gap, .gap");
    var i, rows, p, hit, prev, g;
    for (i = old.length - 1; i >= 0; i--) {
      if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    }
    function gap() {
      g = document.createElement("div");
      g.className = "ew-ch-gap gap";
      g.setAttribute("aria-hidden", "true");
      g.textContent = "\u00a0";
      g.style.setProperty("display", "block", "important");
      g.style.setProperty("height", "1.25em", "important");
      g.style.setProperty("min-height", "1.25em", "important");
      g.style.setProperty("margin", "0", "important");
      g.style.setProperty("padding", "0", "important");
      g.style.setProperty("border", "0", "important");
      g.style.setProperty("background", "transparent", "important");
      g.style.setProperty("line-height", "1.25", "important");
      g.style.setProperty("pointer-events", "none", "important");
      g.style.setProperty("overflow", "hidden", "important");
      g.style.setProperty("user-select", "none", "important");
      return g;
    }
    rows = box.querySelectorAll(".ew-ch-row");
    if (!rows.length) rows = box.querySelectorAll("p[data-vs]");
    if (!rows.length) rows = box.querySelectorAll("p:not(.gap):not(.ew-ch-gap)");
    prev = false;
    for (i = 0; i < rows.length; i++) {
      p = rows[i];
      hit = p.classList.contains("hit");
      if (hit && !prev) p.parentNode.insertBefore(gap(), p);
      if (!hit && prev) p.parentNode.insertBefore(gap(), p);
      prev = hit;
    }
    if (prev && rows.length) {
      p = rows[rows.length - 1];
      if (p.parentNode) p.parentNode.appendChild(gap());
    }
  }
  var chFromPage = false;  // Job 688: the open box shows only the verses stored in the page
  function loadChapter() {
    if (!chBrowse || !chList) return;
    var tr = chView || "NKJV";
    var heading = chBrowse.name + " " + chBrowse.ch;
    if (sameChapter() && currentRef.label) heading = refShown(currentRef);
    if (chTitle) chTitle.textContent = heading;
    syncChNav();
    paintVersionsBtn();
    chList.textContent = "Opening…";
    var freshRange = chFreshRange;
    chFreshRange = false;
    // Job 688: in the footnote box, the verses come from the text stored in the page (no fetch). Context fetches the chapter.
    var fromPage = "";
    if (refMode && !freshRange && !dirty && currentRef && currentRef.label && currentRef.vs1 && sameChapter() &&
        Number(currentRef.ch2 || currentRef.ch1) === Number(currentRef.ch1) && (tr === "NKJV" || tr === currentRef.tr)) {
      fromPage = pageStoredText(currentRef.label);
    }
    var pageRows = null;
    if (fromPage) {
      var pm = verseMapFromHtml(storedHtml(fromPage));
      pageRows = Object.keys(pm).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
        return { verse: n, text: String(pm[n] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() };
      });
      if (!pageRows.length) pageRows = null;
    }
    chFromPage = !!pageRows;
    var storedJob = pageRows
      ? Promise.resolve({ found: true, reference: currentRef.label, text: fromPage, missing: [] })
      : currentRef && currentRef.label && !freshRange
        ? fetchStored(currentRef.label).catch(function () {
            return null;
          })
        : Promise.resolve(null);
    Promise.all([pageRows ? Promise.resolve(pageRows) : fetchChapter(tr, chBrowse.book, chBrowse.ch), storedJob])
      .then(function (pair) {
        var rows = pair[0] || [];
        var stored = pair[1];
        var storedMap = stored && stored.text ? verseMapFromHtml(storedHtml(stored.text)) : {};
        var phrases = tr !== "NKJV" && stored && stored.text ? nkjvPhrases(stored.text) : [];
        chRows = rows;
        chList.innerHTML = "";
        if (!rows.length) {
          chList.textContent = "Could not open that chapter.";
          return;
        }
        if (currentRef && isExtraBook(currentRef.book)) {
          var warn = document.createElement("div");
          warn.innerHTML = extraWarningHtml(currentRef);
          if (warn.firstChild) chList.appendChild(warn.firstChild);
        }
        var listed = chapterHitSet();
        var hit = null;
        var loose = false;
        if (listed) {
          var ks = Object.keys(listed).map(Number).sort(function (a, b) { return a - b; });
          if (ks.length && ks[ks.length - 1] - ks[0] + 1 === ks.length) hit = { a: ks[0], b: ks[ks.length - 1] };
          else loose = true;
        } else hit = sameChapter() ? refHitRange() : null;
        var before = document.createElement("div");
        var hits = document.createElement("div");
        hits.className = "ew-ch-hits";
        hits.contentEditable = "false";
        var after = document.createElement("div");
        rows.forEach(function (row) {
          var n = Number(row.verse);
          var inHit = loose ? !!listed[n] : !!(hit && n >= hit.a && n <= hit.b);
          var plain = cleanVerse(row.text, tr);
          var inner = inHit && saveFolder() === "Romans" ? poemLines(row.text, tr) : escTxt(plain);
          if (inHit && tr !== "NKJV" && phrases.length) inner = formatWithPhrases(plain, phrases, storedMap[n]) || inner;
          else if (inHit && storedMap[n]) inner = storedMap[n];
          var el = document.createElement(inHit ? "p" : "div");
          el.className = "ew-ch-row" + (inHit ? " hit" : "");
          el.setAttribute("data-vs", String(n));
          var words = String(inner || "").replace(/^\s*<sup\b[^>]*>\s*\d+\s*<\/sup>\s*/i, "");
          var num = document.createElement("span");
          num.className = "ew-vs";
          num.setAttribute("contenteditable", "false");
          num.textContent = String(n);
          var text = document.createElement("span");
          text.className = "ew-vs-text";
          if (inHit && canEditVerses() && !chPick) text.contentEditable = "true";
          text.innerHTML = cleanPopupVerseHtml(words);
          el.appendChild(num);
          el.appendChild(document.createTextNode(" "));
          el.appendChild(text);
          if (loose) after.appendChild(el);
          else if (hit && n > hit.b) after.appendChild(el);
          else if (inHit) hits.appendChild(el);
          else if (hit && n < hit.a) before.appendChild(el);
          else after.appendChild(el);
        });
        if (hit) {
          var seenHit = {};
          Array.prototype.forEach.call(hits.querySelectorAll("[data-vs]"), function (el) {
            seenHit[Number(el.getAttribute("data-vs"))] = true;
          });
          for (var miss = hit.a; miss <= hit.b; miss++) {
            if (seenHit[miss]) continue;
            var missPlain = storedMap[miss] ? cleanVerse(storedMap[miss], "NKJV") : "";
            var missInner = missPlain
              ? tr !== "NKJV" && storedMap[miss]
                ? shapeLike(storedMap[miss], missPlain) || escTxt(missPlain)
                : storedMap[miss]
              : "…";
            var missEl = document.createElement("p");
            missEl.className = "ew-ch-row hit";
            missEl.setAttribute("data-vs", String(miss));
            var missNum = document.createElement("span");
            missNum.className = "ew-vs";
            missNum.setAttribute("contenteditable", "false");
            missNum.textContent = String(miss);
            var missText = document.createElement("span");
            missText.className = "ew-vs-text";
            if (canEditVerses() && !chPick) missText.contentEditable = "true";
            missText.innerHTML = missInner;
            missEl.appendChild(missNum);
            missEl.appendChild(document.createTextNode(" "));
            missEl.appendChild(missText);
            var placed = false;
            Array.prototype.forEach.call(hits.querySelectorAll("[data-vs]"), function (el) {
              if (placed) return;
              if (Number(el.getAttribute("data-vs")) > miss) {
                hits.insertBefore(missEl, el);
                placed = true;
              }
            });
            if (!placed) hits.appendChild(missEl);
          }
        }
        if (before.childNodes.length) chList.appendChild(before);
        if (hits.childNodes.length) chList.appendChild(hits);
        if (after.childNodes.length) chList.appendChild(after);
        spaceRefVerses(chList);
        if (!dirty) snapshot = hits.innerHTML;
        paintChapterRows();
        sizeFootnoteList();
        scrollHitToMiddle();
        syncChrome();
      })
      .catch(function () {
        chList.textContent = "Could not open that chapter.";
      });
  }
  function sizeFootnoteList() {
    if (!chBox) return;
    if (refMode) {
      var rbWidth = "min(36rem, 92vw)";
      chBox.style.setProperty("transform", "translateX(-50%)", "important");
      chBox.style.setProperty("left", "50%", "important");
      chBox.style.setProperty("top", "12vh", "important");
      chBox.style.setProperty("width", rbWidth, "important");
      chBox.style.setProperty("max-width", rbWidth, "important");
      chBox.style.setProperty("height", "auto", "important");
      chBox.style.setProperty("max-height", "76vh", "important");
      if (chList) {
        chList.style.setProperty("max-height", "none", "important");
        chList.style.setProperty("height", "auto", "important");
        chList.style.flex = "1 1 auto";
      }
      return;
    }
    var portrait = window.matchMedia("(orientation: portrait)").matches;
    var width = portrait ? "80vw" : "60vw";
    chBox.style.setProperty("transform", "none", "important");
    chBox.style.setProperty("left", portrait ? "10vw" : "20vw", "important");
    chBox.style.setProperty("top", "10vh", "important");
    chBox.style.setProperty("width", width, "important");
    chBox.style.setProperty("max-width", width, "important");
    chBox.style.setProperty("height", "80vh", "important");
    chBox.style.setProperty("max-height", "80vh", "important");
    if (!chList) return;
    chList.style.setProperty("max-height", "none", "important");
    chList.style.setProperty("height", "auto", "important");
    chList.style.flex = "1 1 auto";
  }
  function scrollHitToMiddle() {
    if (!chList) return;
    requestAnimationFrame(function () {
      var nodes = chList.querySelectorAll(".hit");
      if (!nodes.length) return;
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      chList.style.setProperty("padding-top", "0px", "important");
      chList.style.setProperty("padding-bottom", "0px", "important");
      var list = chList.getBoundingClientRect();
      var topR = first.getBoundingClientRect();
      var botR = last.getBoundingClientRect();
      var mid = (topR.top + botR.bottom) / 2;
      var delta = mid - (list.top + list.height / 2);
      var next = chList.scrollTop + delta;
      var firstTop = chList.scrollTop + (topR.top - list.top);
      if (next > firstTop) next = firstTop;
      var max = Math.max(0, chList.scrollHeight - chList.clientHeight);
      if (next < 0) next = 0;
      if (next > max) next = max;
      chList.scrollTop = next;
    });
  }
  function isExtraBook(n) {
    return Number(n) > 66;
  }
  function markExtraChrome() {
    var extra = !!(currentRef && isExtraBook(currentRef.book));
    if (box) box.classList.toggle("ew-extra", extra);
    if (chBox) chBox.classList.toggle("ew-extra", extra);
    var tools = box && box.querySelector(".ew-verse-tools");
    if (tools) tools.hidden = true;
    if (prefBtn) prefBtn.hidden = true;
    if (altWrap) altWrap.hidden = true;
    if (chTrList && extra) chTrList.hidden = true;
    paintVersionsBtn();
  }
  function paintVersionsBtn() {
    var extra = !!(currentRef && isExtraBook(currentRef.book));
    var other = !extra && chView && chView !== "NKJV";
    var rbTr = chBox && chBox.querySelector(".ew-rb-tr");
    if (rbTr) rbTr.textContent = extra ? extraBookName(currentRef) || "Extra-biblical" : (currentRef && currentRef.tr) || "NKJV";
    var hideVersion = extra && refMode;
    if (chTrPick) chTrPick.hidden = hideVersion;
    if (chTrNow) {
      chTrNow.hidden = hideVersion;
      var curPick = trById(chView);
      chTrNow.textContent = extra ? extraBookName(currentRef) || "Extra-biblical" : other ? ((curPick && curPick.label) || chView) : "NKJV";
      chTrNow.classList.toggle("on", !extra);
    }
    var verNow = chBox && chBox.querySelector(".ew-ver-now");
    if (verNow) {
      var picked = trById(chView);
      verNow.hidden = false;
      verNow.textContent = other ? (picked && picked.label) || chView : "";
      verNow.classList.toggle("on", !!other);
    }
    if (!chTrList) return;
    if (extra) chTrList.hidden = true;
    Array.prototype.forEach.call(chTrList.querySelectorAll("[data-tr]"), function (row) {
      row.classList.toggle("on", !extra && row.getAttribute("data-tr") === chView);
    });
  }
  function noteHits() {
    if (!canEditVerses() || chPick) return;
    var hits = chList && chList.querySelector(".ew-ch-hits");
    if (!hits) return;
    if ((hits.innerHTML || "") !== snapshot) markDirty();
    else {
      dirty = false;
      syncChrome();
    }
  }
  function cancelFootnote() {
    if (savedLink && linkSnap) {
      if (linkSnap.ref) savedLink.setAttribute("data-ref", linkSnap.ref);
      if (linkSnap.html != null) savedLink.innerHTML = linkSnap.html;
      var host = savedLink.closest && savedLink.closest("[contenteditable='true']");
      if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
    }
    hide();
  }
  function ensureFootnoteStyle() {
    var el = document.getElementById("ew-fn-pop-style");
    if (!el) {
      el = document.createElement("style");
      el.id = "ew-fn-pop-style";
      el.textContent =
        "#ew-chapter.ew-fn-pop{position:fixed;z-index:90;left:20vw;right:auto;top:10vh;bottom:auto;transform:none!important;width:60vw!important;max-width:60vw!important;height:80vh!important;max-height:80vh!important;background:transparent;box-shadow:none!important;flex-direction:column;box-sizing:border-box}" +
        "#ew-chapter.ew-fn-pop:not([hidden]){display:flex!important}" +
        "#ew-chapter.ew-fn-pop[hidden]{display:none!important}" +
        "@media (orientation:portrait){#ew-chapter.ew-fn-pop{left:10vw!important;width:80vw!important;max-width:80vw!important}}" +
        "#ew-chapter.ew-fn-pop .ew-fn-card{background:#eaf6e8!important;color:#1b3a4b;border:2px solid #1b3a4b!important;border-radius:6px;box-shadow:18px 28px 48px rgba(20,40,30,.55)!important;height:100%!important;max-height:100%!important;overflow:hidden!important;display:flex;flex-direction:column;box-sizing:border-box}" +
        "#ew-chapter.ew-fn-pop .ew-fn-bar{display:flex!important;flex-wrap:nowrap!important;align-items:center;gap:.4rem;margin:0 0 .7rem}" +
        "#ew-chapter.ew-fn-pop .ew-fn-bar button{width:auto!important;min-width:0!important;min-height:0!important;flex:0 0 auto!important;display:inline-block!important;margin:0!important;padding:.22rem .65rem!important;font:600 13px/1.2 Arial,Helvetica,sans-serif!important;white-space:nowrap!important;border:1px solid #c5d0d4;background:#fff;color:#1b3a4b;border-radius:4px;cursor:pointer}" +
        "#ew-chapter.ew-fn-pop .ew-fn-bar button[hidden]{display:none!important}" +
        "#ew-chapter.ew-fn-pop .ew-versions-btn.on{background:#e8eef6!important;color:#005eb8!important;border-color:#005eb8!important}" +
        "#ew-chapter.ew-fn-pop .ew-ch-tr{display:inline-flex!important;align-items:center;gap:.35rem;flex:0 0 auto}" +
        "#ew-chapter.ew-fn-pop .ew-ver-now{display:inline-block!important;box-sizing:border-box;width:4.8ch;min-width:4.8ch;visibility:hidden;overflow:hidden;text-align:left;font:600 13px/1.2 Arial,Helvetica,sans-serif;color:#005eb8;white-space:nowrap}" +
        "#ew-chapter.ew-fn-pop .ew-ver-now.on{visibility:visible}" +
        "#ew-chapter.ew-fn-pop .ew-ch-prev,#ew-chapter.ew-fn-pop .ew-ch-next{border:0!important;background:transparent!important;color:#1b3a4b;padding:0 .35rem!important}" +
        "#ew-chapter.ew-fn-pop .ew-ch-prev::before,#ew-chapter.ew-fn-pop .ew-ch-next::before{content:none;display:none}" +
        "#ew-chapter.ew-fn-pop .ew-chapter-title{flex:0 1 auto;color:#005eb8;font-weight:400;white-space:nowrap}" +
        "#ew-chapter.ew-fn-pop .ew-fn-mod{position:relative;display:inline-flex;flex:0 0 auto}" +
        "#ew-chapter.ew-fn-pop .ew-fn-msg{position:absolute;top:calc(100% + 4px);left:0;z-index:6;background:#fff;border:1px solid #c5d0d4;border-radius:4px;padding:.2rem .5rem;font:600 13px/1.2 Arial,Helvetica,sans-serif;color:#1b3a4b;white-space:nowrap;box-shadow:0 6px 16px rgba(27,58,75,.12)}" +
        "#ew-chapter.ew-fn-pop .ew-chapter-list{background:transparent!important;overflow:auto;flex:1 1 auto!important;min-height:0;height:auto!important;max-height:none!important}" +
        "#ew-chapter.ew-fn-pop .ew-ch-row{display:block;width:100%;text-align:left;border:0;background:transparent;padding:.12rem .2rem;font:400 .98rem/1.35 Arial,Helvetica,sans-serif;color:#1b3a4b}" +
        "#ew-chapter.ew-fn-pop .ew-vs{color:#1f6f78;font-weight:700;padding-right:.15rem;-webkit-user-select:none;user-select:none}" +
        "#ew-chapter.ew-fn-pop .ew-vs-text[contenteditable='true']{cursor:text;-webkit-user-modify:read-write;-webkit-user-select:text!important;user-select:text!important}" +
        "#ew-chapter.ew-fn-pop .ew-tr-list{position:fixed!important;width:max-content!important;min-width:0!important;max-width:max-content!important;max-height:none!important;height:auto!important;overflow:visible!important;z-index:200!important;padding:.15rem 0!important}" +
        "#ew-chapter.ew-fn-pop .ew-tr-list [data-tr]{display:grid!important;grid-template-columns:max-content 4.6ch!important;column-gap:.9rem!important;width:auto!important;min-width:0!important;padding:.15rem .55rem!important}" +
        "#ew-chapter.ew-fn-pop .ew-tr-year{text-align:right!important;justify-self:end!important}" +
        "#ew-chapter.ew-fn-pop .ew-ch-row.hit,#ew-chapter.ew-fn-pop .ew-ch-hits p:not(.ew-ch-gap){background:#dce8f2!important;margin:0}" +
        "#ew-chapter.ew-fn-pop .ew-ch-gap{display:block!important;height:1.25em!important;min-height:1.25em!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;pointer-events:none!important;line-height:1.25!important;overflow:hidden!important}" +
        "#ew-chapter.ew-fn-pop .ew-ch-row sup{color:#1f6f78;font-weight:700;padding-right:.25rem}" +

        "#ew-chapter.ew-fn-pop .ew-extra-note{color:#0a7a22;font-weight:700;margin:0 0 .6rem}" +
        "#ew-verse{display:none!important}" +
        "#ew-chapter.ew-fn-pop .ew-rb-tr,#ew-chapter.ew-fn-pop .ew-ver-now,#ew-chapter.ew-fn-pop .ew-fn-bar .ew-rb-x,#ew-chapter.ew-fn-pop .ew-rb-foot{display:none!important}" +
        "#ew-chapter.ew-refbox .ew-fn-bar .ew-ch-prev,#ew-chapter.ew-refbox .ew-fn-bar .ew-ch-next,#ew-chapter.ew-refbox .ew-rb-tr,#ew-chapter.ew-refbox .ew-ver-now,#ew-chapter.ew-refbox .ew-fn-bar .ew-chapter-x{display:none!important}" +
        "#ew-chapter.ew-refbox .ew-ch-tr{display:inline-flex!important;align-items:center;flex:0 0 auto}" +
        "#ew-chapter.ew-refbox .ew-fn-card{height:auto!important;max-height:76vh!important}" +
        "#ew-chapter.ew-refbox .ew-fn-bar{margin:0 0 .5rem}" +
        "#ew-chapter.ew-refbox .ew-chapter-title{font-weight:700}" +
        "#ew-chapter.ew-refbox .ew-fn-bar .ew-rb-x{display:inline-block!important;margin-left:auto!important;padding:0 .15rem!important;border:0!important;background:transparent!important;color:#1b3a4b;font:700 22px/1 Arial,Helvetica,sans-serif!important}" +
        "#ew-chapter.ew-refbox .ew-fn-bar .ew-fn-mod{margin-left:auto}" +
        "#ew-chapter.ew-refbox .ew-fn-bar .ew-fn-mod~.ew-rb-x{margin-left:.2rem!important}" +
        "#ew-chapter.ew-refbox .ew-ch-row:not(.hit),#ew-chapter.ew-refbox .ew-ch-gap{display:none!important}" +
        "#ew-chapter.ew-refbox .ew-ch-row.hit,#ew-chapter.ew-refbox .ew-ch-hits p:not(.ew-ch-gap){background:transparent!important}" +
        "#ew-chapter.ew-refbox .ew-rb-foot{display:flex!important;justify-content:space-between;align-items:center;gap:.5rem;margin:.6rem 0 0;flex:0 0 auto}" +
        "#ew-chapter.ew-refbox .ew-rb-foot button{width:auto!important;min-width:0!important;margin:0!important;padding:.22rem .8rem!important;font:600 13px/1.2 Arial,Helvetica,sans-serif!important;white-space:nowrap;border:1px solid #c5d0d4;background:#fff;color:#1b3a4b;border-radius:4px;cursor:pointer}" +
        "#ew-chapter.ew-refbox .ew-rb-foot button:hover{background:#e8eef6;color:#005eb8;border-color:#005eb8}";
    }
    document.body.appendChild(el);
  }
  function markExtraRefs() {
    document.querySelectorAll("a.ref").forEach(function (a) {
      var r = parseChapter(a.getAttribute("data-ref") || a.textContent);
      a.classList.toggle("ew-extra", !!(r && isExtraBook(r.book)));
    });
    document.querySelectorAll(".fn").forEach(function (fn) {
      var hit = noteRefForFn(fn);
      fn.classList.toggle("ew-extra", !!(hit && hit.ref && isExtraBook(hit.ref.book)));
    });
  }
  function setRefMode(on) {
    refMode = !!on;
    if (chBox) chBox.classList.toggle("ew-refbox", refMode);
  }
  function expandRefBox() {
    if (!refMode) return;
    setRefMode(false);
    sizeFootnoteList();
    var want = currentRef && currentRef.tr ? currentRef.tr : currentRef && !isExtraBook(currentRef.book) ? chosen() : "NKJV";
    if ((want !== chView || chFromPage) && !dirty) {  // Job 688: Context fetches the full chapter
      chView = want;
      paintVersionsBtn();
      loadChapter();
      return;
    }
    paintVersionsBtn();
    scrollHitToMiddle();
  }
  function showPopup() {
    ensureBox();
    box.hidden = false;
    markExtraChrome();
    setAbbrTitle(
      title,
      currentRef && currentRef.vs1 ? refShown(currentRef) : currentRef.name + " " + currentRef.ch1,
      currentRef && isExtraBook(currentRef.book) ? "" : currentRef.tr || "NKJV"
    );
    syncTools();
    syncPref();
  }
  function fillFromChapter() {
    if (!currentRef || !currentRef.vs1) return;
    var kept = verseMapFromHtml(body ? body.innerHTML : "");
    showPopup();
    Promise.all([
      fetchStored(currentRef.label).catch(function () {
        return null;
      }),
      loadPassage(currentRef, currentRef.tr || "NKJV"),
    ])
      .then(function (pair) {
        var stored = pair[0];
        var verses = pair[1] || [];
        if (stored && stored.text) {
          var fromStore = verseMapFromHtml(storedHtml(stored.text));
          Object.keys(fromStore).forEach(function (k) {
            if (!kept[k]) kept[k] = fromStore[k];
          });
        }
        addMissingVerses(kept, verses);
        var html = htmlFromVerseMap(kept, currentRef.vs1, vs2Safe(currentRef));
        if (!html) {
          body.textContent = "Those verses were not found.";
          nkjvHtml = "";
          return;
        }
        inFile = !!(stored && stored.found);
        setPopupHtml(html);
        savedCopy = nkjvHtml;
        markHitPassages();
        markDirty();
      })
      .catch(function () {
        body.textContent = "Could not open the NKJV.";
      });
  }
  function waitForVerses() {
    showPopup();
    body.textContent = "Use Show Chapter to choose the passage.";
    nkjvHtml = "";
    markClean();
  }
  function lookupThenShow(first) {
    ensureBox();
    linkSnap = savedLink
      ? { ref: savedLink.getAttribute("data-ref") || "", html: savedLink.innerHTML || "" }
      : null;
    if (box) box.hidden = true;
    chPick = false;
    chStart = 0;
    chEnd = 0;
    var asRef = !!(currentRef && currentRef.vs1) && (first || openFirst(savedLink)) !== "chapter";
    setRefMode(asRef);
    chView = currentRef && currentRef.tr ? currentRef.tr : currentRef && !isExtraBook(currentRef.book) && !asRef ? chosen() : "NKJV";
    chBrowse = currentRef
      ? { book: currentRef.book, name: currentRef.name, ch: currentRef.ch1 || 1 }
      : null;
    chBox.hidden = false;
    sizeFootnoteList();
    markExtraChrome();
    paintVersionsBtn();
    syncPickBtn();
    if (!currentRef.vs1) {
      loadChapter();
      if (canEditVerses()) {
        chPick = true;
        syncPickBtn();
      }
      return;
    }
    loadChapter();
  }
  function bodyHtml() {
    return body ? body.innerHTML : "";
  }
  function inlineHtml(el) {
    var html = el ? el.innerHTML || "" : "";
    html = html.replace(/<strong\b[^>]*>/gi, "<b>").replace(/<\/strong>/gi, "</b>");
    html = html.replace(/<em\b[^>]*>/gi, "<i>").replace(/<\/em>/gi, "</i>");
    html = html.replace(/<span\b[^>]*font-weight:\s*(?:bold|[6-9]00)[^>]*>([\s\S]*?)<\/span>/gi, "<b>$1</b>");
    html = html.replace(/<span\b[^>]*font-style:\s*italic[^>]*>([\s\S]*?)<\/span>/gi, "<i>$1</i>");
    html = html.replace(/<span\b[^>]*text-decoration:[^>]*underline[^>]*>([\s\S]*?)<\/span>/gi, "<u>$1</u>");
    html = html.replace(/<div><br\s*\/?><\/div>/gi, "<br>");
    html = html.replace(/<\/div>\s*<div\b[^>]*>/gi, "<br>");
    html = html.replace(/<div\b[^>]*>/gi, "").replace(/<\/div>/gi, "<br>");
    html = html.replace(/<span\b[^>]*>/gi, "").replace(/<\/span>/gi, "");
    return html.replace(/(<br>\s*)+$/gi, "").trim();
  }
  function htmlToSave() {
    var hits = chList && chList.querySelector(".ew-ch-hits");
    if (!hits) return bodyHtml();
    var lines = [];
    Array.prototype.forEach.call(hits.querySelectorAll(".ew-ch-row"), function (row) {
      var n = row.getAttribute("data-vs") || "";
      var text = row.querySelector(".ew-vs-text");
      var html = inlineHtml(text || row);
      if (!n && !html) return;
      lines.push((n ? n + " " : "") + html);
    });
    if (!lines.length) return bodyHtml();
    var head = currentRef && currentRef.label ? currentRef.label + "<br>" : "";
    return head + lines.join("<br>");
  }
  function revertSaved() {
    if (!savedCopy || !body) return;
    body.innerHTML = styleBrackets(savedCopy);
    nkjvHtml = savedCopy;
    markClean();
  }
  function saveFolder() {
    if (window.ewFolder) return String(window.ewFolder);
    try {
      var q = new URLSearchParams(parent.location.search || "");
      if (q.get("folder")) return q.get("folder");
    } catch (e) {}
    var m = String(location.pathname || "").match(/\/(?:sites|published)\/([^/]+)\//);
    return m ? m[1] : "";
  }
  function saveCurrent(andClose) {
    if (!currentRef || !canEditVerses()) return;
    var html = htmlToSave();
    if (!html) return;
    var folder = saveFolder();
    if (!folder) {
      if (saveBtn) saveBtn.textContent = "Need a site.";
      return;
    }
    if (saveBtn) saveBtn.disabled = true;
    if (saveCloseBtn) saveCloseBtn.disabled = true;
    fetch("/scriptures?folder=" + encodeURIComponent(folder), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: currentRef.label, text: html, folder: folder }),
    })
      .then(function (r) {
        return r.json().then(function (d) {
          return { r: r, d: d };
        });
      })
      .then(function (out) {
        if (saveBtn) saveBtn.disabled = false;
        if (saveCloseBtn) saveCloseBtn.disabled = false;
        if (out.r.ok) {
          inFile = true;
          nkjvHtml = html;
          savedCopy = html;
          snapshot = html;
          if (savedLink) {
            linkSnap = { ref: savedLink.getAttribute("data-ref") || "", html: savedLink.innerHTML || "" };
          }
          rememberSaved(currentRef.label, html);
          updateSavedLink();
          scripturesFile = null;
          markClean();
          if (andClose) hide();
        } else if (saveBtn) {
          saveBtn.textContent = (out.d && out.d.error) || "Could not save.";
        }
      })
      .catch(function () {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Could not save.";
        }
        if (saveCloseBtn) saveCloseBtn.disabled = false;
      });
  }
  function openFromText(raw, wrap) {
    var ref = parseChapter(raw);
    if (!ref) return false;
    ensureBox();
    holdRef(ref, raw);
    savedLink = null;
    if (wrap) wrapCurrentSelection(ref);
    lookupThenShow();
    return true;
  }

  function fnNumber(el) {
    var n = parseInt(String((el && el.textContent) || "").trim(), 10);
    return n > 0 ? n : 0;
  }
  function parseRefNode(a) {
    if (!a) return null;
    return parseChapter(a.getAttribute("data-ref") || a.textContent);
  }
  function textAfterFn(fn) {
    var t = "";
    var n = fn && fn.nextSibling;
    while (n) {
      if (n.nodeType === 3) t += n.nodeValue || "";
      else if (n.nodeType === 1) {
        if ((n.className || "").indexOf("ref") >= 0) {
          var dr = n.getAttribute("data-ref");
          if (dr) return String(dr).trim();
        }
        t += n.innerText || n.textContent || "";
      }
      n = n.nextSibling;
    }
    return String(t || "")
      .replace(/\s+/g, " ")
      .trim();
  }
  function refFromAroundFn(fn) {
    if (!fn) return null;
    var a = fn.closest && fn.closest("a.ref");
    var r = parseRefNode(a);
    if (r) return { ref: r, a: a };
    var after = textAfterFn(fn);
    r = parseChapter(after);
    if (r) {
      a = fn.parentNode && fn.parentNode.querySelector ? fn.parentNode.querySelector("a.ref") : null;
      return { ref: r, a: a };
    }
    var host = (fn.closest && (fn.closest(".bit") || fn.closest(".col"))) || fn.parentNode;
    if (host && host.querySelectorAll) {
      var links = host.querySelectorAll("a.ref");
      for (var i = 0; i < links.length; i++) {
        if (fn.compareDocumentPosition(links[i]) & 4) {
          r = parseRefNode(links[i]);
          if (r) return { ref: r, a: links[i] };
        }
      }
    }
    return null;
  }
  function noteRefForFn(fn) {
    if (!fn) return null;
    // Job 688: a stored marker straight after an in-text Bible ref carries that ref.
    if (/^j[A-Za-z0-9]*n\d+$/.test((fn.getAttribute && fn.getAttribute("data-fn")) || "")) {
      // Job 697 (Sir, 16 Dec 2026 18:53): the marker sits inside span.fn-keep, so its link is before the wrapper (or inside it).
      var fo = fn, pk = fn.parentElement;
      if (pk && pk.classList && pk.classList.contains("fn-keep")) {
        var ins = pk.querySelectorAll("a.ref[data-ref]");
        for (var q = ins.length - 1; q >= 0; q--) {
          if (ins[q].compareDocumentPosition(fn) & 4) { var ir = parseRefNode(ins[q]); if (ir) return { ref: ir, a: ins[q] }; }
        }
        fo = pk;
      }
      var fa = fo.previousElementSibling;
      if (fa && fa.matches && fa.matches("a.ref[data-ref]")) {
        var fr = parseRefNode(fa);
        if (fr) return { ref: fr, a: fa };
      }
    }
    var hit = refFromAroundFn(fn);
    if (hit) return hit;
    var para = fn.closest && fn.closest(".para");
    // 28 Nov 2026 (job 21): a marker and its footnote share a data-fn id; that pairs first.
    var pid = String(fn.getAttribute("data-fn") || "");
    if (para && /^[A-Za-z0-9_]{1,24}$/.test(pid)) {
      var same = para.querySelectorAll('.col-footnotes .fn[data-fn="' + pid + '"]');
      for (var s0 = 0; s0 < same.length; s0++) {
        if (same[s0] === fn || (same[s0].classList && same[s0].classList.contains("fn-off"))) continue;
        hit = refFromAroundFn(same[s0]);
        if (hit) return hit;
      }
    }
    var num = fnNumber(fn);
    if (!para || !num) return null;
    var list = para.querySelectorAll(".fn");
    for (var i = 0; i < list.length; i++) {
      if (list[i] === fn) continue;
      // A footnote with no marker in the text is shown without a number (Sir, 25 Nov 2026): never pair with it.
      if (list[i].classList && list[i].classList.contains("fn-off")) continue;
      if (fnNumber(list[i]) !== num) continue;
      hit = refFromAroundFn(list[i]);
      if (hit) return hit;
    }
    var cols = para.querySelectorAll(".col");
    for (var c = 0; c < cols.length; c++) {
      if (fn.closest && fn.closest(".col") === cols[c]) continue;
      var link = cols[c].querySelector("a.ref");
      var r = parseRefNode(link);
      if (r) return { ref: r, a: link };
    }
    return null;
  }
  function openParsed(ref, a) {
    if (!ref) return false;
    ensureBox();
    holdRef(ref, a ? (a.getAttribute("data-ref") || a.textContent || "") : (ref.raw || ""));
    savedLink = a || null;
    lookupThenShow();
    return true;
  }



  // Nested verse pop-ups (Sir, 25 Nov 2026). A scripture ref in a Text Popup's text shows as a link (same look
  // as a Text Popup word). Clicking it opens that ref's verses in a new pop-up, placed just below the heading of
  // the last pop-up opened and a little to the right, so every heading stays visible. Each pop-up keeps its own
  // parent: its x closes it (and any pop-ups opened from it) and goes back to that parent. A click on any open
  // pop-up brings it to the front, the others stay open. A click on the page outside them closes them all.
  // Verse text comes from the site's saved scriptures (the same store the page refs use), with any missing
  // verses filled from the Bible, NKJV with Yahweh unless the ref names a translation ("Deu 32:8 ESV").
  // The links are display only: the Text Popup's saved text (data-body) is never changed.
  var nestZ = 10;
  var nestLast = null;
  function nestLinkRefs(el) {
    if (!el || !el.ownerDocument) return;
    var doc = el.ownerDocument;
    var walker = doc.createTreeWalker(el, 4, null);
    var texts = [];
    var n;
    while ((n = walker.nextNode())) {
      var up = n.parentNode;
      if (up && up.closest && up.closest(".ew-nest-ref")) continue;
      texts.push(n);
    }
    texts.forEach(function (t) {
      var s = t.nodeValue || "";
      var re = new RegExp(REF_RE.source, "gi");
      var m;
      var last = 0;
      var frag = null;
      while ((m = re.exec(s))) {
        if (!ALIAS[m[1].toLowerCase()]) continue;
        var end = m.index + m[0].length;
        if (trAfterRef(s.slice(end))) end += /^\s+[A-Z]{2,4}/.exec(s.slice(end))[0].length;
        re.lastIndex = end;
        frag = frag || doc.createDocumentFragment();
        if (m.index > last) frag.appendChild(doc.createTextNode(s.slice(last, m.index)));
        var link = doc.createElement("span");
        link.className = "ew-term ew-nest-ref";
        link.setAttribute("role", "button");
        link.setAttribute("tabindex", "0");
        link.setAttribute("data-ref", s.slice(m.index, end).replace(/\s+/g, " "));
        link.textContent = s.slice(m.index, end);
        frag.appendChild(link);
        last = end;
      }
      if (!frag) return;
      if (last < s.length) frag.appendChild(doc.createTextNode(s.slice(last)));
      t.parentNode.replaceChild(frag, t);
    });
  }
  function nestVersesHtml(raw) {
    var ref = parseRef(raw);
    if (!ref || !ref.vs1) return Promise.resolve("");
    var label = refLabel(ref);
    return fetchStored(label)
      .catch(function () {
        return { found: false };
      })
      .then(function (st) {
        var map = st && st.found && st.text ? verseMapFromHtml(storedHtml(st.text)) : {};
        var one = ref.ch1 === ref.ch2;
        var need = !Object.keys(map).length;
        if (one) for (var v = ref.vs1; v <= ref.vs2; v++) if (!map[v]) need = true;
        var more = need ? loadPassage(ref, ref.tr || "NKJV").catch(function () { return []; }) : Promise.resolve([]);
        return more.then(function (verses) {
          var lines = [];
          if (one) {
            addMissingVerses(map, verses);
            for (var k = ref.vs1; k <= ref.vs2; k++) if (map[k]) lines.push(k + " " + map[k]);
          } else if (st && st.found && Object.keys(map).length) {
            Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
              lines.push(k + " " + map[k]);
            });
          } else {
            (verses || []).forEach(function (x) {
              lines.push(x.vs + " " + escTxt(x.text));
            });
          }
          if (!lines.length) return "";
          return (isExtraBook(ref.book) ? extraWarningHtml(ref) : "") + lines.join("\n\n");
        });
      });
  }
  function nestRaise(card) {
    if (!card) return;
    card.style.zIndex = String(++nestZ);
    if (card.classList.contains("ew-nest-card")) nestLast = card;
  }
  function nestKids(card) {
    return Array.prototype.filter.call(card.ownerDocument.querySelectorAll(".ew-nest-card"), function (c) {
      return c._nestParent === card;
    });
  }
  function nestClose(card) {
    nestKids(card).forEach(nestClose);
    if (card.parentNode) card.parentNode.removeChild(card);
    if (nestLast === card) nestLast = null;
  }
  function nestCloseAll(doc) {
    Array.prototype.forEach.call((doc || document).querySelectorAll(".ew-nest-card"), function (c) {
      if (c.parentNode) c.parentNode.removeChild(c);
    });
    nestLast = null;
  }
  function nestPlace(card, anchor) {
    var win = anchor.ownerDocument.defaultView || window;
    var vw = win.innerWidth;
    var vh = win.innerHeight;
    var r = anchor.getBoundingClientRect();
    var head = anchor.querySelector(".ew-text-title");
    var hb = head ? head.getBoundingClientRect().bottom : r.top + 48;
    var top = Math.round(hb + 6);
    var left = Math.round(r.left + 24);
    var width = Math.round(r.width);
    if (left + width > vw - 6) width = Math.max(240, vw - 6 - left);
    if (left + width > vw - 6) left = Math.max(6, vw - 6 - width);
    if (top > vh - 140) top = Math.max(6, vh - 140);
    card.style.position = "fixed";
    card.style.margin = "0";
    card.style.left = left + "px";
    card.style.top = top + "px";
    card.style.width = width + "px";
    card.style.maxWidth = "none";
    card.style.maxHeight = vh - top - 10 + "px";
    card.style.display = "flex";
    card.style.flexDirection = "column";
    var body = card.querySelector(".ew-text-body");
    if (body) {
      body.style.maxHeight = "none";
      body.style.minHeight = "0";
      body.style.flex = "1 1 auto";
      body.style.overflow = "auto";
    }
  }
  function nestOpen(link) {
    var doc = link.ownerDocument;
    if (doc === document && window.ewBibleRefs) { window.ewBibleRefs.open(link); return; }  // GEN-033
    var modal = link.closest("#ew-text-modal");
    var parentCard = link.closest(".ew-text-card");
    if (!modal || !parentCard) return;
    var raw = String(link.getAttribute("data-ref") || link.textContent || "").replace(/\s+/g, " ").trim();
    var have = nestKids(parentCard).filter(function (c) {
      return c._nestRef === raw;
    })[0];
    if (have) {
      nestRaise(have);
      return;
    }
    var anchor = nestLast && nestLast.parentNode === modal ? nestLast : parentCard;
    var card = doc.createElement("div");
    card.className = "ew-text-card ew-nest-card";
    card.innerHTML =
      '<button type="button" class="ew-text-x ew-nest-x" aria-label="Close">\u00d7</button><h2 class="ew-text-title"></h2><div class="ew-text-body"></div>';
    card._nestParent = parentCard;
    card._nestRef = raw;
    card.querySelector(".ew-text-title").textContent = raw;
    var body = card.querySelector(".ew-text-body");
    body.textContent = "\u2026";
    // Placed before it joins the pop-up layer, so the open pop-ups do not move while it is measured.
    nestPlace(card, anchor);
    modal.appendChild(card);
    nestRaise(card);
    nestVersesHtml(raw).then(function (html) {
      if (!card.parentNode) return;
      if (html) {
        body.innerHTML = styleBrackets(html);
        nestLinkRefs(body);
      } else body.textContent = "Could not open that passage.";
    });
  }
  function nestBind(doc) {
    if (!doc || doc.__ewNestBound) return;
    doc.__ewNestBound = true;
    doc.addEventListener(
      "click",
      function (ev) {
        var t = ev.target;
        if (!t || !t.closest) return;
        var modal = t.closest("#ew-text-modal");
        if (!modal) return;
        if (t === modal) {
          nestCloseAll(doc);
          return;
        }
        var card = t.closest(".ew-text-card");
        var link = t.closest(".ew-nest-ref");
        if (link) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          nestOpen(link);
          return;
        }
        if (card && card.classList.contains("ew-nest-card")) {
          ev.stopImmediatePropagation();
          if (t.closest(".ew-nest-x")) {
            ev.preventDefault();
            var p = card._nestParent;
            nestClose(card);
            if (p && p.parentNode) nestRaise(p);
            return;
          }
          nestRaise(card);
          return;
        }
        if (card && t.closest(".ew-text-x")) {
          nestCloseAll(doc);
          return;
        }
        if (card) nestRaise(card);
      },
      true
    );
    doc.addEventListener(
      "keydown",
      function (ev) {
        if (ev.key === "Escape") {
          nestCloseAll(doc);
          return;
        }
        var t = ev.target;
        if (!t || !t.classList || !t.classList.contains("ew-nest-ref")) return;
        if (ev.key !== "Enter" && ev.key !== " ") return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        nestOpen(t);
      },
      true
    );
  }
  window.ewNest = { bind: nestBind, link: nestLinkRefs, closeAll: nestCloseAll, verses: nestVersesHtml };
  nestBind(document);

  window.ewSpaceRefVerses = spaceRefVerses;
  if (window.ewOwnChapter) return;

  ensureRefStyle();
  window.ewFootnotes.setTitlePainter(paintFnTitle);
  window.ewFootnotes.paintAll();
  markExtraRefs();
  if (!window.ewInfoBound) {
    window.ewInfoBound = true;
    function syncInfoModal() {
      var box = document.getElementById("ew-info-modal");
      if (!box || !box._srcBtn || !box._srcHost) return;
      var btn = box._srcBtn;
      var host = box._srcHost;
      if (!btn.parentNode) return;
      var title = box.querySelector(".ew-info-title");
      var body = box.querySelector(".ew-info-body");
      if (title) {
        var newLab = String(title.textContent || "").replace(/\s+/g, " ").trim();
        if (newLab) {
          btn.setAttribute("data-label", newLab);
          btn.innerHTML = '<span class="ew-info-mark" aria-hidden="true">ⓘ</span> ' + newLab.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        }
      }
      if (body) {
        var cur = btn.nextElementSibling;
        while (cur && cur.classList && cur.classList.contains("bit") && !cur.classList.contains("ew-info") && !cur.classList.contains("ew-details")) {
          var nxt = cur.nextElementSibling;
          cur.remove();
          cur = nxt;
        }
        var insertBeforeNode = cur;
        var nodes = Array.prototype.slice.call(body.childNodes);
        for (var i = 0; i < nodes.length; i++) {
          var ch = nodes[i];
          var el;
          if (ch.nodeType === 1 && ch.classList && ch.classList.contains("bit")) {
            el = ch.cloneNode(true);
          } else if (ch.nodeType === 1) {
            el = document.createElement("span");
            el.className = "bit";
            el.innerHTML = ch.innerHTML;
          } else if (ch.nodeType === 3 && String(ch.nodeValue || "").trim()) {
            el = document.createElement("span");
            el.className = "bit";
            el.textContent = ch.nodeValue;
          } else {
            continue;
          }
          btn.parentNode.insertBefore(el, insertBeforeNode);
        }
      }
      host.dispatchEvent(new Event("input", { bubbles: true }));
      document.dispatchEvent(new Event("ew-br-rebuild"));  // GEN-035
    }
    function closeInfoModal() {
      syncInfoModal();
      var box = document.getElementById("ew-info-modal");
      if (box) {
        box.classList.remove("open");
        box._srcBtn = null;
        box._srcHost = null;
      }
      document.querySelectorAll(".bit.ew-info.open").forEach(function (b) {
        b.classList.remove("open");
        b.setAttribute("aria-expanded", "false");
      });
    }
    function openInfoModal(btn) {
      if (!btn) return;
      var box = document.getElementById("ew-info-modal");
      if (!box) {
        box = document.createElement("div");
        box.id = "ew-info-modal";
        box.innerHTML =
          '<div class="ew-info-card"><button type="button" class="ew-info-x" aria-label="Close">×</button><h2 class="ew-info-title"></h2><div class="ew-info-body"></div></div>';
        document.body.appendChild(box);
        box.addEventListener("click", function (ev) {
          if (ev.target === box || (ev.target.classList && ev.target.classList.contains("ew-info-x"))) closeInfoModal();
        });
        box.querySelector(".ew-info-body").addEventListener("input", syncInfoModal);
        box.querySelector(".ew-info-title").addEventListener("input", syncInfoModal);
      }
      var srcHost = btn.closest && btn.closest(".col-text[contenteditable='true']");
      box._srcBtn = btn;
      box._srcHost = srcHost || null;
      var title = box.querySelector(".ew-info-title");
      var body = box.querySelector(".ew-info-body");
      var lab = (btn.getAttribute("data-label") || "").trim();
      if (!lab) lab = String(btn.textContent || "").replace(/^[ⓘ\s]+/, "").replace(/\s+/g, " ").trim() || "Information";
      title.textContent = lab;
      title.contentEditable = srcHost ? "true" : "false";
      body.contentEditable = srcHost ? "true" : "false";
      body.innerHTML = "";
      var n = btn.nextElementSibling;
      while (n && n.classList && n.classList.contains("bit") && !n.classList.contains("ew-info") && !n.classList.contains("ew-details")) {
        body.appendChild(n.cloneNode(true));
        n = n.nextElementSibling;
      }
      box.classList.add("open");
      btn.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
    }
    window.ewSyncInfo = syncInfoModal;
    window.ewOpenInfo = openInfoModal;
    window.ewCloseInfo = closeInfoModal;
    document.addEventListener(
      "click",
      function (ev) {
        var btn = ev.target.closest && ev.target.closest(".bit.ew-info");
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
        openInfoModal(btn);
      },
      true
    );
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") closeInfoModal();
      var btn = ev.target && ev.target.classList && ev.target.classList.contains("ew-info") ? ev.target : null;
      if (!btn) return;
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      openInfoModal(btn);
    });
  }
  if (!window.ewTextBound && window.parent === window && !document.getElementById("format-fields")) {
    window.ewTextBound = true;
    function closeTextModal() {
      var box = document.getElementById("ew-text-modal");
      if (box) box.classList.remove("open");
      nestCloseAll(document);
    }
    function openTextModal(term) {
      if (!term) return;
      nestCloseAll(document);
      var box = document.getElementById("ew-text-modal");
      if (!box) {
        box = document.createElement("div");
        box.id = "ew-text-modal";
        box.innerHTML =
          '<div class="ew-text-card"><button type="button" class="ew-text-x" aria-label="Close">×</button><h2 class="ew-text-title"></h2><div class="ew-text-body"></div></div>';
        document.body.appendChild(box);
        box.addEventListener("click", function (ev) {
          if (ev.target === box || (ev.target.classList && ev.target.classList.contains("ew-text-x"))) closeTextModal();
        });
      }
      var title = box.querySelector(".ew-text-title");
      var body = box.querySelector(".ew-text-body");
      var paint = function (g) {
        var ownTitle = String(term.getAttribute("data-title") || "").trim();
        var ownBody = String(term.getAttribute("data-body") || "");
        title.textContent = ownTitle || (g && g.title) || String(term.textContent || "").trim();
        var rawBody = String(ownBody || (g && g.body) || "").replace(/\r\n?/g, "\n").trim();
        var paras = rawBody ? rawBody.split(/\n\s*\n+/) : [];
        var hasFmt = /<(?:b|i|u)\b/i.test(rawBody);
        var escHtml = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
        body.innerHTML = paras.map(function (p, idx) {
          var inner = hasFmt ? p.replace(/\n/g, "<br>") : escHtml(p).replace(/\n/g, "<br>");
          var mb = idx < paras.length - 1 ? "12px" : "0";
          return '<p style="margin:0 0 ' + mb + ' 0;line-height:1.55;font-size:18px;">' + inner + '</p>';
        }).join("");
        nestLinkRefs(body);
      };
      var id = String(term.getAttribute("data-term") || "").trim().toLowerCase();
      paint(null);
      box.classList.add("open");
      if (id) {
        ewGlossary(function (terms) {
          if (box.classList.contains("open")) paint(terms[id] || null);
        });
      }
    }
    // Shared glossary: one definition per term id, loaded once from this site's glossary.json.
    var ewGlossaryData = null;
    var ewGlossaryWait = null;
    function ewGlossary(done) {
      if (ewGlossaryData) return done(ewGlossaryData);
      if (ewGlossaryWait) return ewGlossaryWait.push(done);
      ewGlossaryWait = [done];
      var src = window.EW_GLOSSARY_SRC || "glossary.json";
      var finish = function (terms) {
        ewGlossaryData = terms || {};
        var q = ewGlossaryWait || [];
        ewGlossaryWait = null;
        q.forEach(function (fn) { try { fn(ewGlossaryData); } catch (e) {} });
      };
      try {
        fetch(src, { cache: "default" })
          .then(function (r) { return r.ok ? r.json() : {}; })
          .then(function (j) { finish((j && j.terms) || {}); })
          .catch(function () { finish({}); });
      } catch (e) {
        finish({});
      }
    }
    window.ewGlossary = ewGlossary;
    window.ewOpenTextPopup = openTextModal;
    document.addEventListener(
      "click",
      function (ev) {
        var term = ev.target.closest && ev.target.closest(".ew-term");
        if (!term || term.classList.contains("ew-nest-ref")) return;
        ev.preventDefault();
        ev.stopPropagation();
        openTextModal(term);
      },
      true
    );
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") closeTextModal();
      var term = ev.target && ev.target.classList && ev.target.classList.contains("ew-term") ? ev.target : null;
      if (!term || term.classList.contains("ew-nest-ref")) return;
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      openTextModal(term);
    });
  }
  function linkStandaloneRefs() {
    document.querySelectorAll(".col-text > .bit").forEach(function (bit) {
      if (bit.children.length) return;
      var text = bit.textContent.trim();
      if (!text || text.length > 80 || text.indexOf(":") < 0) return;
      REF_RE.lastIndex = 0;
      var m = REF_RE.exec(text);
      REF_RE.lastIndex = 0;
      if (!m || m.index !== 0 || m[0] !== text) return;
      var ref = parseRef(text);
      if (!ref) return;
      var a = document.createElement("a");
      a.className = "ref";
      a.setAttribute("href", "#ref");
      a.setAttribute("data-ref", ref.label);
      a.textContent = text;
      bit.replaceChildren(a);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", linkStandaloneRefs);
  else linkStandaloneRefs();
  document.addEventListener("ew-page-swap", linkStandaloneRefs);

  document.addEventListener("click", function (ev) {
    if (ev.target.closest && ev.target.closest(".bit.ew-details, .bit.ew-info, .ew-term, #ew-text-modal")) return;
    if (ev.target.closest && ev.target.closest("#ew-verse, #ew-chapter, #ew-ref-menu")) return;
    var a = ev.target.closest && ev.target.closest("a.ref");
    if (a) {
      ev.preventDefault();
      ev.stopPropagation();
      var ref = parseChapter(a.getAttribute("data-ref") || a.textContent);
      if (!ref) return;
      openParsed(ref, a);
      return;
    }
    var fn = ev.target.closest && ev.target.closest(".fn");
    if (!fn) return;
    // 3 Dec 2026 (Sir, job 323): in the Builder, a click in the footnotes column that is not on the
    // ref text itself must place the caret so the note can be edited. The popup still opens from a.ref.
    // Superscript markers in the body text still open the popup, as on the published page.
    var editingNotes = fn.closest && fn.closest(".col-footnotes") && fn.closest("[contenteditable='true'], [contenteditable=true]");
    if (editingNotes) return;
    var hit = noteRefForFn(fn);
    if (!hit || !hit.ref) return;
    ev.preventDefault();
    ev.stopPropagation();
    openParsed(hit.ref, hit.a);
  });
  // 3 Dec 2026 (Sir): in the full-screen slideshow only the full-screen element is drawn, so a verse pop-up or menu left on <body>
  // is invisible. While something is full-screen, keep the pop-ups inside it; put them back on <body> afterwards.
  (function () {
    var IDS = ["ew-chapter", "ew-br-pop", "ew-ref-menu", "ew-verse", "ew-text-modal", "ew-info-modal", "ew-pick", "ew-fn-tip"];
    function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    function home() {
      var host = fsEl() || document.body;
      IDS.forEach(function (id) {
        var el = document.getElementById(id);
        if (el && el.parentNode !== host && !(host.contains && host !== document.body && el.contains(host))) host.appendChild(el);
      });
    }
    document.addEventListener("fullscreenchange", home);
    document.addEventListener("webkitfullscreenchange", home);
    if (window.MutationObserver && document.body) {
      new MutationObserver(function () { if (fsEl()) home(); }).observe(document.body, { childList: true });
    }
  })();
  document.addEventListener(
    "mousedown",
    function (ev) {
      if (ev.target.closest && ev.target.closest(".bit.ew-details, .bit.ew-info")) ev.preventDefault();
    },
    true
  );
  // ---- Job 707 (Sir, 16 Dec 2026 23:05): Develop view right-click menu: Structure, Standard formats, Text formatting ----
  // Inside the Builder's Develop view (iframe), a right-click on the page opens a top menu with exactly three items:
  // 1) Structure > Insert > Section (tab) / Subsection (heading) / Row / Column > Before this / After this,
  // 2) Standard formats (the Builder's format menu for the column or subsection under the cursor),
  // 3) Text formatting (the existing right-click menu, #ew-ref-menu, unchanged, opened as its submenu).
  // The insert target is the place under the mouse cursor at the moment of the right-click (caret point), not the item
  // later clicked in the menu. Inserts are done by the Builder in memory only; Sir's Save writes them.
  var j707Menu = null;
  var j707Subs = [];
  var j707Ev = null;
  var j707Hit = null;
  var j707Ids = null;
  function j707NodeAt(ev) {
    var n = null;
    try {
      if (document.caretRangeFromPoint) {
        var r = document.caretRangeFromPoint(ev.clientX, ev.clientY);
        n = r && r.startContainer;
      } else if (document.caretPositionFromPoint) {
        var cp = document.caretPositionFromPoint(ev.clientX, ev.clientY);
        n = cp && cp.offsetNode;
      }
    } catch (e) {
      n = null;
    }
    if (n && n.nodeType !== 1) n = n.parentNode;
    if (!n || !n.closest) n = ev.target;
    return n;
  }
  function j707IdsAt(el) {
    function g(sel, attr) {
      var x = el && el.closest ? el.closest(sel) : null;
      return x ? x.getAttribute(attr) || "" : "";
    }
    var colEl = el && el.closest ? el.closest(".col[data-col]") : null;
    return {
      sec: g(".tab[data-sec], .tab-panel[data-sec]", "data-sec"),
      heading: g("[data-heading]", "data-heading"),
      para: g("[data-para]", "data-para"),
      col: g(".col[data-col]", "data-col"),
      // Job 709: the one element Move acts on: a subsection heading, else the row, else the tab (button or panel).
      move: (function () {
        if (!el || !el.closest) return null;
        var h2 = el.closest("h2.edit-heading[data-heading]");
        if (h2) return { kind: "heading", id: h2.getAttribute("data-heading") || "" };
        // Job 712 (Sir, 17 Dec 2026): a click in a column of a row with more than one column moves that column
        // (Left/Right); a click in a one-column row moves the row (Up/Down).
        var pr0 = el.closest("[data-para]");
        if (colEl && pr0 && pr0.querySelectorAll(".col[data-col]").length > 1) return { kind: "column", id: colEl.getAttribute("data-col") || "" };
        var pr = pr0;
        if (pr) return { kind: "row", id: pr.getAttribute("data-para") || "" };
        var tb = el.closest(".tab[data-sec], .tab-panel[data-sec]");
        if (tb) return { kind: "section", id: tb.getAttribute("data-sec") || "" };
        var sh = el.closest("[data-heading]");
        if (sh) return { kind: "heading", id: sh.getAttribute("data-heading") || "" };
        return null;
      })(),
      hasPic: !!(colEl && colEl.querySelector && colEl.querySelector("img.col-pic")),
      photoCol: !!(colEl && colEl.classList && colEl.classList.contains("col-photo"))
    };
  }
  function j707Style() {
    if (document.getElementById("ew-j707-style")) return;
    var st = document.createElement("style");
    st.id = "ew-j707-style";
    st.textContent =
      ".ew-j707-menu{position:fixed;z-index:201;min-width:11rem;background:#fff;border:1px solid #c5d0d4;box-shadow:0 8px 22px rgba(0,0,0,.16);padding:0.25rem 0;font:600 0.9rem Arial,Helvetica,sans-serif;color:#1b3a4b}" +
      ".ew-j707-menu[hidden]{display:none!important}" +
      ".ew-j707-menu button{display:flex;justify-content:space-between;gap:1rem;width:100%;border:0;background:none;padding:0.35rem 0.8rem;text-align:left;font:inherit;color:inherit;cursor:pointer}" +
      ".ew-j707-menu button:hover,.ew-j707-menu button.on{background:#e6f1f2}" +
      ".ew-j707-menu .ew-j707-arrow{color:#1f6f78}";
    document.head.appendChild(st);
  }
  function j707Panel(items, x, y, pr) {
    j707Style();
    var m = document.createElement("div");
    m.className = "ew-j707-menu";
    m.setAttribute("role", "menu");
    items.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitem");
      b.innerHTML = '<span></span>' + (it.sub ? '<span class="ew-j707-arrow">&#8250;</span>' : "");
      b.firstChild.textContent = it.label;
      b.addEventListener("mousedown", function (e) {
        e.preventDefault();
      });
      function open() {
        var level = m._level || 0;
        j707CloseFrom(level + 1);
        Array.prototype.forEach.call(m.children, function (c) {
          c.classList.remove("on");
        });
        b.classList.add("on");
        var r = b.getBoundingClientRect();
        if (it.sub) {
          var sm = j707Panel(it.sub(), r.right - 2, r.top - 4, { left: m.getBoundingClientRect().left, dirLeft: !!m._dirLeft });
          sm._level = level + 1;
          j707Subs[level + 1] = sm;
        } else if (it.open) {
          it.open(r);
        }
      }
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (it.sub || it.open) open();
        else if (it.run) {
          j707Close();
          it.run();
        }
      });
      // Job 711 (Sir, 16 Dec 2026 23:19): a submenu belongs only to the item under the pointer. Job 710's 400 ms delay
      // left the previous item's submenu open while the pointer sat on the next item, so "After this tab (section)" of
      // a stale Section submenu lay directly beside "Subsection (heading)" and was picked by mistake (an empty tab was
      // inserted after Victory). Now entering any item at once closes every other item's submenu and opens its own,
      // level with it, so what is beside the pointer is always the hovered item's own Before/After choice.
      b.addEventListener("mouseenter", function () {
        if (b.classList.contains("on")) return;
        if (it.sub || it.open) {
          open();
          return;
        }
        j707CloseFrom((m._level || 0) + 1);
        Array.prototype.forEach.call(m.children, function (c) {
          c.classList.remove("on");
        });
        b.classList.add("on");
      });
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var w = m.offsetWidth || 180;
    var h = m.offsetHeight || 120;
    var left = Math.max(4, Math.min(x, window.innerWidth - w - 4));
    // Job 711 (16 Dec 2026, real cause of the wrong insert): near the right edge a submenu used to be pushed back left
    // ON TOP of its own parent menu, so "After this tab (section)" covered "Subsection (heading)" and was clicked in its
    // place. A submenu now never overlaps its parent: it opens to the right, or, when there is no room, to the left of
    // the parent, and keeps that side for deeper levels.
    if (pr) {
      var goLeft = !!(pr.dirLeft) || x + w > window.innerWidth - 4;
      if (goLeft && pr.left - w + 2 >= 4) {
        left = pr.left - w + 2;
        m._dirLeft = true;
      } else if (goLeft) {
        left = Math.min(x, window.innerWidth - w - 4);
      }
    }
    m.style.left = left + "px";
    m.style.top = Math.max(4, Math.min(y, window.innerHeight - h - 4)) + "px";
    return m;
  }
  function j707CloseFrom(level) {
    for (var i = j707Subs.length - 1; i >= level; i--) {
      if (j707Subs[i] && j707Subs[i].parentNode) j707Subs[i].parentNode.removeChild(j707Subs[i]);
      j707Subs[i] = null;
    }
    if (level <= 1 && refMenu && !refMenu.hidden && refMenu._j707) {
      refMenu._j707 = false;
      hideRefMenu();
    }
  }
  function j707Close() {
    if (refMenu) refMenu._j707 = false;
    j707CloseFrom(1);
    if (j707Menu && j707Menu.parentNode) j707Menu.parentNode.removeChild(j707Menu);
    j707Menu = null;
    j707Subs = [];
  }

  // ---- Job 717 (Sir, 17 Dec 2026): click-to-edit row titles; Enter/Escape on headings ----
  // Clicking a row title opens it for typing. Enter or clicking away saves (message j717-row-title, saved as the
  // row's title); Escape cancels. An empty title on Enter or click-away disappears and no title is saved.
  // A row with no title gets "Add row title" on the right-click Structure menu, which opens an empty title box.
  var j717Cur = null;
  function j717Clean(t) { return String(t || "").replace(/\s+/g, " ").trim(); }
  function j717Finish(save) {
    var el = j717Cur;
    if (!el) return;
    j717Cur = null;
    var old = el.getAttribute("data-ew-j717-old") || "";
    var text = j717Clean(el.textContent);
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-ew-j717-old");
    el.classList.remove("ew-j717-editing");
    try { el.blur(); } catch (e) {}
    if (!save) text = old;
    if (!text) {
      if (el.parentNode) el.parentNode.removeChild(el);
    } else {
      el.textContent = text;
    }
    if (save && text !== old) j707Tell({ type: "j717-row-title", id: el.getAttribute("data-para") || "", text: text, leave: true });
  }
  function j717Start(el) {
    if (j717Cur) j717Finish(true);
    j717Cur = el;
    el.setAttribute("data-ew-j717-old", j717Clean(el.textContent));
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "false");
    el.classList.add("ew-j717-editing");
    try {
      el.focus();
      var r = document.createRange();
      r.selectNodeContents(el);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    } catch (e) {}
  }
  function j717RowBlock(id) {
    if (!id) return null;
    var p = document.querySelector('.para[data-para="' + String(id).replace(/"/g, "") + '"]');
    return p ? p.closest(".row-block") || p.parentNode : null;
  }
  function j717HasTitle(id) {
    var rb = j717RowBlock(id);
    var t = rb && rb.querySelector("h3.row-title");
    return !!(t && j717Clean(t.textContent));
  }
  function j717AddTitle(id) {
    var rb = j717RowBlock(id);
    if (!rb) return;
    var t = rb.querySelector("h3.row-title");
    if (!t) {
      t = document.createElement("h3");
      t.className = "row-title";
      t.setAttribute("data-para", id);
      var p = rb.querySelector(".para");
      if (p && p.parentNode) p.parentNode.insertBefore(t, p);
      else rb.insertBefore(t, rb.firstChild);
    }
    j717Start(t);
  }
  function j717Editable() {
    return window.parent && window.parent !== window && canEditVerses() && !document.fullscreenElement && !document.webkitFullscreenElement;
  }
  (function () {
    var st = document.createElement("style");
    st.id = "ew-j717-css";
    st.textContent = "h3.row-title.ew-j717-editing{outline:2px dashed #f59e0b !important;outline-offset:2px;cursor:text !important;display:block !important;min-height:1.2em;min-width:4em;}";
    (document.head || document.documentElement).appendChild(st);
    // The rendered row title was typeable but never saved; it now opens only by clicking.
    function lock() {
      document.querySelectorAll('h3.row-title[contenteditable]').forEach(function (h) {
        if (h !== j717Cur) h.removeAttribute("contenteditable");
      });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lock); else lock();
    document.addEventListener("click", function (ev) {
      if (j717Cur && j717Cur.contains(ev.target)) { ev.stopPropagation(); return; }
      if (ev.button !== 0 || !j717Editable()) return;
      var h = ev.target && ev.target.closest ? ev.target.closest("h3.row-title[data-para]") : null;
      if (!h) return;
      var rb = h.closest(".row-block");
      if (rb && rb.querySelector(".describe-para")) return;
      ev.preventDefault();
      ev.stopPropagation();
      j717Start(h);
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (j717Cur) {
        ev.stopPropagation();
        if (ev.key === "Enter") { ev.preventDefault(); j717Finish(true); }
        else if (ev.key === "Escape") { ev.preventDefault(); j717Finish(false); }
        return;
      }
      // Headings: Enter finishes (no new line), Escape puts back the text it had when the typing started.
      var h2 = ev.target && ev.target.closest ? ev.target.closest("h2.edit-heading") : null;
      if (!h2) return;
      if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); try { h2.blur(); } catch (e) {} }
      else if (ev.key === "Escape") {
        ev.preventDefault(); ev.stopPropagation();
        if (h2.hasAttribute("data-ew-j717-old")) h2.textContent = h2.getAttribute("data-ew-j717-old");
        try { h2.blur(); } catch (e) {}
      }
    }, true);
    document.addEventListener("keyup", function (ev) { if (j717Cur) ev.stopPropagation(); }, true);
    document.addEventListener("focusin", function (ev) {
      var h2 = ev.target && ev.target.closest ? ev.target.closest("h2.edit-heading") : null;
      if (h2) h2.setAttribute("data-ew-j717-old", h2.textContent);
    }, true);
    document.addEventListener("focusout", function (ev) {
      if (j717Cur && ev.target === j717Cur) { j717Finish(true); return; }
      var h2 = ev.target && ev.target.closest ? ev.target.closest("h2.edit-heading") : null;
      if (h2) {
        h2.removeAttribute("data-ew-j717-old");
        if (!j717Clean(h2.textContent)) h2.textContent = "";
      }
    }, true);
    document.addEventListener("pointerdown", function (ev) { if (j717Cur && !j717Cur.contains(ev.target)) j717Finish(true); }, true);
  })();
  // ---- end Job 717 ----
  // ---- Job 721 (Sir, 17 Dec 2026 10:22): double-click a row or a column (outside its text and pictures, e.g. its
  // padding or its label) to open its title box, even when the title is empty. Rows use Job 717's title box (saved as
  // the row's title; never on a Contents row). Columns open their existing hidden title line (h4.col-title, saved by the
  // normal column edit as the column's title). Enter or clicking away keeps it, Escape puts back the old title.
  (function () {
    var st = document.createElement("style");
    st.id = "ew-j721-css";
    st.textContent = "h4.col-title.ew-j721-open{display:block !important;outline:2px dashed #f59e0b !important;outline-offset:2px;min-height:1.2em;min-width:4em;margin:0 0 0.35rem !important;cursor:text}";
    (document.head || document.documentElement).appendChild(st);
    var curCol = null, before = "";
    function inText(t) { return !!(t.closest && t.closest(".col-text, img, .ew-pic, .col-photo img, h3.row-title, h4.col-title, a, .fn, input, button, [contenteditable='true'] *")); }
    function openCol(col) {
      var h = col.querySelector("h4.col-title");
      if (!h) return false;
      curCol = h; before = h.textContent;
      h.classList.add("ew-j721-open");
      h.setAttribute("contenteditable", "true");
      h.focus();
      try { var r = document.createRange(); r.selectNodeContents(h); r.collapse(false); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (e) {}
      return true;
    }
    function closeCol(cancel) {
      var h = curCol; if (!h) return;
      curCol = null;
      if (cancel) { h.textContent = before; try { h.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) {} }
      if (!h.textContent.trim()) h.textContent = "";
      h.classList.remove("ew-j721-open");
    }
    document.addEventListener("dblclick", function (ev) {
      if (!j717Editable()) return;
      var t = ev.target;
      if (!t || !t.closest || inText(t)) return;
      var col = t.closest(".col[data-col]");
      if (col && !col.closest(".describe-para")) {
        if (openCol(col)) { ev.preventDefault(); ev.stopPropagation(); }
        return;
      }
      var rb = t.closest(".row-block[data-para]");
      if (!rb || rb.querySelector(".describe-para")) return;
      var id = rb.getAttribute("data-para");
      var h3 = rb.querySelector("h3.row-title");
      ev.preventDefault(); ev.stopPropagation();
      if (h3) j717Start(h3); else j717AddTitle(id);
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (!curCol || ev.target !== curCol) return;
      if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); curCol.blur(); }
      else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); closeCol(true); try { document.activeElement.blur(); } catch (e) {} }
    }, true);
    document.addEventListener("focusout", function (ev) { if (curCol && ev.target === curCol) closeCol(false); }, true);
  })();
  // ---- end Job 721 ----
  // ---- Jobs 722 & 723 (Sir, 18 Dec 2026 via Eternal Wellspring): Pop-up menu visual design & scroll behaviour ----
  // Job 722: unselected pages muted (opacity .45, matching unchecked pages in Develop) while the active expanded page
  // stays full colour; bold marks current position only (selected page title + currently displayed section in viewport);
  // clear hierarchy indentation (sections under page title, headings further under sections).
  // Job 723: center active page block vertically in #ew-contents-pop .ew-cp-body (or anchor its top to top if taller
  // than the panel); when the bold-marked active section goes below the bottom of the panel, auto-scroll the menu up to
  // place that section's title at the middle of the panel; user scroll overrides auto-scroll except for that trigger.
  (function () {
    if (window.ewJ722Bound) return;
    window.ewJ722Bound = true;
    // Job 732: pop-up CSS consolidated into publish.py CONTENTS_POP_STYLE.

    function fileOf(u) {
      return String(u || "").split("#")[0].split("?")[0].split("/").pop().toLowerCase();
    }
    function popEl() { return document.getElementById("ew-contents-pop"); }
    function popVisible(pop) {
      if (!pop || pop.hidden) return false;
      if (pop.classList.contains("ew-cp-slid") || pop.classList.contains("ew-cp-gone")) return false;
      return pop.getBoundingClientRect().height > 0;
    }
    function scrollEdge() {
      var head = document.querySelector(".stick-top") || document.querySelector("header.top");
      var top = head ? head.getBoundingClientRect().bottom : 0;
      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      // Job 727 (Sir, 18 Dec 2026): trigger at three-quarters of the way up the visible reading area (25% down from header bottom)
      return top + Math.max(24, (vh - top) * 0.25);
    }
    function activeSecId() {
      var panels = [].slice.call(document.querySelectorAll(".tab-panel[data-sec]")).filter(function (p) {
        var s = p.getAttribute("data-sec") || "";
        return !/^pc/i.test(s) && !p.hidden;
      });
      if (!panels.length) return "";
      if (document.documentElement.hasAttribute("data-ew-notabs")) {
        var vis = panels.filter(function (p) {
          return p.classList.contains("active") && p.getBoundingClientRect().height > 0;
        });
        if (!vis.length) return "";
        var edge = scrollEdge();
        var best = vis[0];
        for (var i = 0; i < vis.length; i++) {
          if (vis[i].getBoundingClientRect().top <= edge) best = vis[i];
        }
        var de = document.documentElement;
        var sy = window.scrollY || de.scrollTop || 0;
        if (sy > 0 && window.innerHeight + sy >= de.scrollHeight - 2) best = vis[vis.length - 1];
        return best ? (best.getAttribute("data-sec") || "") : "";
      }
      for (var j = 0; j < panels.length; j++) {
        if (panels[j].classList.contains("active")) return panels[j].getAttribute("data-sec") || "";
      }
      return panels[0].getAttribute("data-sec") || "";
    }
    function activeHeadId(secId) {
      if (!secId) return "";
      var panel = document.querySelector('.tab-panel[data-sec="' + secId + '"]');
      if (!panel) return "";
      var seen = {}, hs = [];
      [].slice.call(panel.querySelectorAll("h2[data-heading], [data-heading]")).forEach(function (el) {
        var id = el.getAttribute("data-heading") || "";
        if (!id || seen[id] || el.getBoundingClientRect().height <= 0) return;
        seen[id] = true;
        hs.push(el);
      });
      if (!hs.length) return "";
      var edge = scrollEdge();
      var best = hs[0];
      for (var i = 0; i < hs.length; i++) {
        if (hs[i].getBoundingClientRect().top <= edge) best = hs[i];
      }
      var de = document.documentElement;
      var sy = window.scrollY || de.scrollTop || 0;
      if (sy > 0 && window.innerHeight + sy >= de.scrollHeight - 2) best = hs[hs.length - 1];
      return best ? (best.getAttribute("data-heading") || "") : "";
    }

    var userScrolled = false, progScroll = false, progTimer = 0;
    var lastOpenLine = null, lastVisible = false, boundBody = null;

    function setScroll(body, top) {
      if (!body) return;
      var max = Math.max(0, body.scrollHeight - body.clientHeight);
      var clamped = Math.round(Math.max(0, Math.min(top, max)));
      progScroll = true;
      clearTimeout(progTimer);
      body.scrollTop = clamped;
      progTimer = setTimeout(function () { progScroll = false; }, 120);
    }

    function bindBodyScroll(body) {
      if (!body || boundBody === body) return;
      boundBody = body;
      var markUser = function () { userScrolled = true; };
      body.addEventListener("wheel", markUser, { passive: true });
      body.addEventListener("touchstart", markUser, { passive: true });
      body.addEventListener("pointerdown", markUser, { passive: true });
      body.addEventListener("scroll", function () { if (!progScroll) userScrolled = true; }, { passive: true });
    }

    function syncBold(pop) {
      if (!pop) return null;
      var openLine = pop.querySelector(".describe-line.ew-sm-open");
      pop.classList.toggle("ew-j722-has-open", !!openLine);
      if (!openLine) return null;
      var toc = openLine.querySelector(".ew-sm-toc");
      if (!toc) return null;
      var items = [].slice.call(toc.querySelectorAll(".ew-page-toc-tabs > li > .ew-toc-link, .ew-page-toc-tabs > li > .ew-toc-head"));
      if (!items.length) return null;
      var samePage = fileOf(toc.getAttribute("data-sm-file")) === fileOf(location.pathname);
      var sec = samePage ? activeSecId() : "";
      var hit = null;
      if (sec) {
        for (var i = 0; i < items.length; i++) {
          if (items[i].getAttribute("data-sm-sec") === sec) { hit = items[i]; break; }
        }
      }
      if (!hit) hit = items[0];
      items.forEach(function (el) {
        var on = el === hit;
        if (el.classList.contains("ew-j722-cur") !== on) el.classList.toggle("ew-j722-cur", on);
        if (on) { if (el.getAttribute("aria-current") !== "true") el.setAttribute("aria-current", "true"); }
        else if (el.getAttribute("aria-current") === "true") el.removeAttribute("aria-current");
      });
      // Job 727: also bold the active heading inside the active section
      var hitSec = hit ? (hit.getAttribute("data-sm-sec") || sec) : sec;
      var hid = activeHeadId(hitSec);
      var hItems = [].slice.call(toc.querySelectorAll(".ew-page-toc-headings .ew-toc-link"));
      var hHit = null;
      if (hid) {
        for (var k = 0; k < hItems.length; k++) {
          if (hItems[k].getAttribute("data-sm-sec") === hitSec && hItems[k].getAttribute("data-sm-head") === hid) { hHit = hItems[k]; break; }
        }
      }
      if (!hHit && hitSec) {
        for (var m = 0; m < hItems.length; m++) {
          if (hItems[m].getAttribute("data-sm-sec") === hitSec) { hHit = hItems[m]; break; }
        }
      }
      hItems.forEach(function (el) {
        var on = el === hHit;
        if (el.classList.contains("ew-j722-cur") !== on) el.classList.toggle("ew-j722-cur", on);
        if (on) { if (el.getAttribute("aria-current") !== "true") el.setAttribute("aria-current", "true"); }
        else if (el.getAttribute("aria-current") === "true") el.removeAttribute("aria-current");
      });
      return hHit || hit;
    }

    function scrollSecToMiddleIfBelow(body, secEl) {
      if (!body || !secEl || !body.clientHeight) return false;
      var bRect = body.getBoundingClientRect();
      var sRect = secEl.getBoundingClientRect();
      if (sRect.bottom > bRect.bottom - 2) {
        var secTop = sRect.top - bRect.top - body.clientTop + body.scrollTop;
        var target = secTop - (body.clientHeight - sRect.height) / 2;
        setScroll(body, target);
        return true;
      }
      return false;
    }

    function centerActive(pop) {
      if (!popVisible(pop)) return;
      var body = pop.querySelector(".ew-cp-body");
      var line = pop.querySelector(".describe-line.ew-sm-open");
      if (!body || !line || !body.clientHeight) return;
      bindBodyScroll(body);
      var pad = body.querySelector(":scope > .ew-sm-pad");
      if (pad) pad.style.height = "0px";
      var bRect = body.getBoundingClientRect();
      var lRect = line.getBoundingClientRect();
      var lineTop = lRect.top - bRect.top - body.clientTop + body.scrollTop;
      var target = lRect.height >= body.clientHeight
        ? lineTop
        : lineTop - (body.clientHeight - lRect.height) / 2;
      setScroll(body, target);
      var secEl = syncBold(pop);
      if (secEl) scrollSecToMiddleIfBelow(body, secEl);
    }

    function scheduleCenter(pop) {
      // Job 731: publish.py's smSettle now centres directly (no scroll-to-top to override)
      if (!userScrolled) centerActive(pop);
    }

    function checkState(fromPageScroll) {
      var pop = popEl();
      if (!pop) return;
      var body = pop.querySelector(".ew-cp-body");
      if (body) bindBodyScroll(body);
      var openLine = pop.querySelector(".describe-line.ew-sm-open");
      var vis = popVisible(pop);
      var secEl = syncBold(pop);
      if (vis && openLine && (openLine !== lastOpenLine || !lastVisible)) {
        lastOpenLine = openLine;
        lastVisible = vis;
        userScrolled = false;
        scheduleCenter(pop);
        return;
      }
      lastOpenLine = openLine;
      lastVisible = vis;
      if (fromPageScroll && vis && body && secEl) {
        scrollSecToMiddleIfBelow(body, secEl);
      }
    }

    var rafPage = 0, rafMut = 0;
    function onPageActivity() {
      if (rafPage) return;
      rafPage = requestAnimationFrame(function () { rafPage = 0; checkState(true); });
    }
    function onDomChange() {
      if (rafMut) return;
      rafMut = requestAnimationFrame(function () { rafMut = 0; checkState(false); });
    }

    window.addEventListener("scroll", onPageActivity, { passive: true });
    window.addEventListener("hashchange", onPageActivity);
    window.addEventListener("resize", onDomChange);
    window.addEventListener("load", function () { checkState(false); });
    document.addEventListener("ew-page-swap", function () { lastOpenLine = null; userScrolled = false; checkState(false); });
    document.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".tab, .ew-toc-link, .page-nav")) onPageActivity();
    }, true);

    function startObs() {
      var target = popEl() || document.body || document.documentElement;
      if (!target) return;
      try {
        new MutationObserver(onDomChange).observe(target, {
          subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style"]
        });
      } catch (e) {}
      checkState(false);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startObs);
    else startObs();
  })();
  // ---- end Jobs 722 & 723 ----
  // ---- Job 725 (Sir, 18 Dec 2026 11:58-12:00): Compact pop-up header, tighter left margin/indentation, and Heading name in pop-up width ----
  // 1. Replace the green Chapters/Stories button look in #ew-contents-pop .ew-cp-head with a compact heading aligned with
  //    a smaller X close button and move the header divider line up (stays editable in Develop for Website menuButtonLabel).
  // 2. Reclaim the excess left-hand gap (42px -> 24px on desktop, 14px on overlay) and tighten section/heading indentation.
  // 3. Measure Heading name alongside Page title and Section tabName when sizing #ew-cp-col (capped at Pop-up maxWidth).
  // Job 732: Job 725 pop-up CSS consolidated into publish.py CONTENTS_POP_STYLE.
  // ---- end Job 725 ----
  // ---- Job 726 (Sir, 18 Dec 2026 12:06): Pop-up heading shows Website title (unlinked from menuButtonLabel) ----
  // Page button and burger menu item continue to use website.json menuButtonLabel ("Contents").
  (function () {
    if (window.ewJ726Bound) return;
    window.ewJ726Bound = true;
    function getSiteTitle() {
      var el = document.querySelector('a.site[data-id="website"], .site');
      var t = el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "";
      if (!t && document.title) t = document.title.split(" — ")[0].trim();
      return t;
    }
    function syncPopTitle() {
      var pop = document.getElementById("ew-contents-pop");
      if (!pop) return;
      var rep = pop.querySelector(".ew-cp-head .ew-cp-rep");
      if (!rep) return;
      var t = getSiteTitle();
      if (t && rep.textContent !== t) rep.textContent = t;
      if (rep.hasAttribute("contenteditable")) rep.removeAttribute("contenteditable");
      if (rep.hasAttribute("data-ew-label")) rep.removeAttribute("data-ew-label");
      rep.removeAttribute("title");
    }
    // Unlink pop-up heading from publish.py's edit-menu-label click/dblclick handlers
    ["click", "dblclick", "mousedown"].forEach(function (evName) {
      document.addEventListener(evName, function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("#ew-contents-pop .ew-cp-head .ew-cp-rep")) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      }, true);
    });
    var mo = null;
    function watch() {
      syncPopTitle();
      if (mo) return;
      mo = new MutationObserver(syncPopTitle);
      var pop = document.getElementById("ew-contents-pop");
      var reps = pop && pop.querySelector(".ew-cp-reps");
      if (reps) mo.observe(reps, { childList: true, subtree: true, characterData: true, attributes: true });
      var siteEl = document.querySelector('a.site[data-id="website"], .site');
      if (siteEl) mo.observe(siteEl, { childList: true, subtree: true, characterData: true });
    }
    window.addEventListener("load", watch);
    document.addEventListener("ew-page-swap", function () { mo = null; requestAnimationFrame(watch); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { requestAnimationFrame(watch); });
    else requestAnimationFrame(watch);
  })();
  // ---- end Job 726 ----
  // ---- Job 728 (Sir, 18 Dec 2026 12:15): Lock scrolling inside #ew-contents-pop so wheel/trackpad never leaks to webpage ----
  (function () {
    if (window.ewJ728Bound) return;
    window.ewJ728Bound = true;
    var st = document.createElement("style");
    st.id = "ew-j728-css";
    st.textContent = "#ew-contents-pop,#ew-contents-pop .ew-cp-body{overscroll-behavior:contain!important}";
    (document.head || document.documentElement).appendChild(st);
    document.addEventListener("wheel", function (ev) {
      var pop = ev.target && ev.target.closest ? ev.target.closest("#ew-contents-pop") : null;
      if (!pop || pop.hidden || pop.classList.contains("ew-cp-slid") || pop.classList.contains("ew-cp-gone")) return;
      var body = pop.querySelector(".ew-cp-body");
      if (!body) { ev.preventDefault(); return; }
      var dy = ev.deltaY || 0;
      var max = Math.max(0, body.scrollHeight - body.clientHeight);
      if (max <= 0) { ev.preventDefault(); return; }
      if (!ev.target.closest(".ew-cp-body")) {
        body.scrollTop = Math.max(0, Math.min(max, body.scrollTop + dy));
        ev.preventDefault();
        return;
      }
      if ((dy < 0 && body.scrollTop <= 0) || (dy > 0 && body.scrollTop >= max - 1)) {
        ev.preventDefault();
      }
    }, { passive: false, capture: true });
  })();
  // ---- end Job 728 ----
  // ---- Job 730 (Sir, 18 Dec 2026 12:22): Matching divider line below website description in #ew-contents-pop ----
  // Job 732: Job 730 divider CSS consolidated into publish.py CONTENTS_POP_STYLE.
  // ---- end Job 730 ----





  function j707Tell(msg) {
    try {
      window.parent.postMessage(msg, "*");
    } catch (e) {}
  }
  function j707Insert(kind, where) {
    var ids = j707Ids || {};
    j707Tell({ type: "j707-insert", kind: kind, where: where, sec: ids.sec, heading: ids.heading, para: ids.para, col: ids.col });
  }
  function j707Where(kind) {
    // Job 710: the before/after choice names what it acts on, so a wrong submenu cannot pass unnoticed.
    var word = { section: "tab (section)", heading: "subsection (heading)", row: "row", column: "column" }[kind] || kind;
    return function () {
      return [
        { label: "Before this " + word, run: function () { j707Insert(kind, "before"); } },
        { label: "After this " + word, run: function () { j707Insert(kind, "after"); } }
      ];
    };
  }
  function j709Move(kind, dir, block) {
    // Job 711: Move names its element (tab, subsection, row or column), like Insert, and sends every id under the
    // right-click; website.js moves it one step and says why on screen if it cannot.
    var ids = j707Ids || {};
    j707Tell({ type: "j709-move", kind: kind, dir: dir, block: !!block, sec: ids.sec || "", heading: ids.heading || "", para: ids.para || "", col: ids.col || "" });
  }
  // Job 715 (Sir, 17 Dec 2026 09:22): every move (single or block) is pick and place. Pick the section, section block,
  // heading, heading block or row from Move; then right-click the row to put it by and choose Above or Below.
  var j715Picked = null;
  try { j715Picked = JSON.parse(sessionStorage.getItem("ew-j715-picked") || "null"); } catch (e) { j715Picked = null; }
  function j715Mark() {
    Array.prototype.forEach.call(document.querySelectorAll(".ew-j715-picked"), function (x) { x.classList.remove("ew-j715-picked"); });
    var p = j715Picked;
    if (!p) return;
    var el = p.kind === "section" ? document.getElementById("sec-" + p.id) : p.kind === "heading" ? document.querySelector('h2.edit-heading[data-heading="' + p.id + '"]') : document.querySelector('[data-para="' + p.id + '"]');
    if (el) el.classList.add("ew-j715-picked");
  }
  function j715Set(p) {
    j715Picked = p;
    try { if (p) sessionStorage.setItem("ew-j715-picked", JSON.stringify(p)); else sessionStorage.removeItem("ew-j715-picked"); } catch (e) {}
    if (!document.getElementById("ew-j715-style")) {
      var st = document.createElement("style");
      st.id = "ew-j715-style";
      st.textContent = ".ew-j715-picked{outline:3px dashed #1f6f78!important;outline-offset:3px}";
      document.head.appendChild(st);
    }
    j715Mark();
  }
  function j715Pick(kind, block) {
    return function () {
      var ids = j707Ids || {};
      var id = kind === "section" ? ids.sec : kind === "heading" ? ids.heading : ids.para;
      if (!id) return;
      var word = kind === "row" ? "row" : kind + (block ? " block" : "");
      j715Set({ kind: kind, block: !!block, id: id, sec: ids.sec || "", heading: ids.heading || "", para: ids.para || "", word: word });
      j707Tell({ type: "j707-status", text: "Move: " + word + " picked. Right-click the row to put it by, then choose Move " + word + " here, Above or Below. (Cancel move is on the same menu.)" });
    };
  }
  function j715Target() {
    var mv = (j707Ids || {}).move;
    if (!mv) return null;
    if (mv.kind === "column") return { kind: "row", id: (j707Ids || {}).para || "" };
    return { kind: mv.kind, id: mv.id };
  }
  function j715Place(where) {
    return function () {
      var p = j715Picked, tg = j715Target();
      if (!p || !tg || !tg.id) return;
      j707Tell({ type: "j709-move", kind: p.kind, dir: where === "above" ? "up" : "down", block: !!p.block, sec: p.sec, heading: p.heading, para: p.para, col: "", target: { kind: tg.kind, id: tg.id, where: where } });
      j715Set(null);
    };
  }
  function j715RowItem(it) {
    // A row says just "Move": one click picks it.
    var mv = (j707Ids || {}).move;
    if (mv && mv.kind === "row") return { label: "Move", run: j715Pick("row", false) };
    return it;
  }
  function j715Here() {
    // While something is picked, the right-click menu starts with "Move <it> here" (Above / Below this row) and Cancel move.
    var p = j715Picked;
    if (!p) return [];
    var tg = j715Target();
    var items = [];
    if (tg && tg.id) {
      var tw = tg.kind === "section" ? "section heading" : tg.kind === "heading" ? "heading" : "row";
      items.push({ label: "Move " + p.word + " here", sub: function () {
        return [
          { label: "Above this " + tw, run: j715Place("above") },
          { label: "Below this " + tw, run: j715Place("below") }
        ];
      } });
    }
    items.push({ label: "Cancel move", run: function () { j715Set(null); j707Tell({ type: "j707-status", text: "Move cancelled." }); } });
    return items;
  }
  setTimeout(function () { if (j715Picked) j715Set(j715Picked); }, 0);
  function j709Dirs(kind, block) {
    return function () {
      var a = kind === "column" ? "Left" : "Up";
      var b = kind === "column" ? "Right" : "Down";
      return [
        { label: a, run: function () { j709Move(kind, "up", block); } },
        { label: b, run: function () { j709Move(kind, "down", block); } }
      ];
    };
  }
  function j707StandardFormats() {
    var ids = j707Ids || {};
    var ev = j707Ev || { clientX: 0, clientY: 0 };
    var sel = window.getSelection();
    var selText = sel && !sel.isCollapsed ? String(sel.toString() || "").replace(/\s+/g, " ").trim() : "";
    if (ids.para) {
      j707Tell({ type: "col-image-menu", id: ids.para, col: ids.col, x: ev.clientX, y: ev.clientY, canIndent: false, indentOn: false, listStart: 1, hasPic: ids.hasPic, photoCol: ids.photoCol, hasSel: !!selText, selText: selText });
    } else if (ids.heading) {
      j707Tell({ type: "heading-rhm", id: ids.heading, x: ev.clientX, y: ev.clientY, text: selText, hasSel: !!selText });
    } else {
      j707Tell({ type: "j707-status", text: "Standard formats: right-click on a subsection or a column." });
    }
  }
  function j707TextFormatting(r) {
    if (!j707Ev) return;
    showRefMenu(j707Ev, j707Hit);
    var menu = refMenu;
    if (!menu) return;
    menu._j707 = true;
    var w = menu.offsetWidth || 220;
    var h = menu.offsetHeight || 360;
    var x = r.right - 2;
    if (x + w > window.innerWidth - 8) x = Math.max(8, r.left - w + 2);
    menu.style.left = x + "px";
    menu.style.top = Math.max(8, Math.min(r.top - 4, window.innerHeight - h - 8)) + "px";
  }
  var brMenuFor = null;  // GEN-035: set on pages with the new Bible refs
  function j707Open(ev, hit) {
    j707Close();
    hideRefMenu();
    j707Ev = ev;
    j707Hit = hit;
    j707Ids = j707IdsAt(j707NodeAt(ev));
    j707Menu = j707Panel(
      (brMenuFor ? brMenuFor(ev) : []).concat(j715Here(), [
        {
          label: "Structure",
          sub: function () {
            return [
              {
                label: "Insert",
                sub: function () {
                  return [
                    { label: "Section (tab)", sub: j707Where("section") },
                    { label: "Subsection (heading)", sub: j707Where("heading") },
                    { label: "Row", sub: j707Where("row") },
                    { label: "Column", sub: j707Where("column") }
                  ];
                }
              },
              j715RowItem({
                // Job 714 (Sir, 17 Dec 2026): a section says "Move section" (Move section / Move section block), a heading
                // says "Move heading" (Move heading / Move heading block), a row or column says "Move".
                label: (function () { var m0 = (j707Ids || {}).move; return m0 && m0.kind === "section" ? "Move section" : m0 && m0.kind === "heading" ? "Move heading" : "Move"; })(),
                // Job 712 (Sir, 17 Dec 2026): no element list. Move acts on what was right-clicked: Up/Down for a
                // tab, subsection or row, Left/Right for a column.
                sub: function () {
                  var mv = (j707Ids || {}).move;
                  if (!mv) {
                    return [{ label: "Nothing here to move", run: function () { j707Tell({ type: "j707-status", text: "Move: right-click on a tab, subsection, row or column." }); } }];
                  }
                  if (mv.kind === "section" || mv.kind === "heading") {
                    return [
                      { label: "Move " + mv.kind, run: j715Pick(mv.kind, false) },
                      { label: "Move " + mv.kind + " block", run: j715Pick(mv.kind, true) }
                    ];
                  }
                  return j709Dirs(mv.kind)();
                }
              })
            ].concat((function () {
              // Job 717: a row with no title gets "Add row title".
              var mv = (j707Ids || {}).move, rid = mv && (mv.kind === "row" || mv.kind === "column") ? (j707Ids || {}).para || (mv.kind === "row" ? mv.id : "") : "";
              if (!rid || j717HasTitle(rid)) return [];
              var rb = j717RowBlock(rid);
              if (!rb || rb.querySelector(".describe-para")) return [];
              return [{ label: "Add row title", run: function () { j707Close(); j717AddTitle(rid); } }];
            })());
          }
        },
        { label: "Standard formats", run: j707StandardFormats },
        { label: "Text formatting", open: j707TextFormatting }
      ]),
      ev.clientX,
      ev.clientY
    );
    j707Menu._level = 0;
    j707Subs = [j707Menu];
  }
  document.addEventListener("click", function (ev) {
    if (!j707Menu) return;
    if (ev.target.closest && ev.target.closest(".ew-j707-menu, #ew-ref-menu")) return;
    j707Close();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && j707Menu) j707Close();
  });
  window.addEventListener("blur", function () {
    if (j707Menu) j707Close();
  });
  // ---- end Job 707 helpers ----
  // BUB-007 (Sir, 25 Dec 2026): Disable old Website Builder page-block right-click menu
  // (Structure, Standard formats, Text formatting) across Scripture Bubbles & Scripture Narratives.
  function isBubblesOrNarrativesSite() {
    var p = String((window.location && window.location.pathname) || "");
    return /\/(Scripture-Bubbles|Scripture-Narratives)\//i.test(p) || /topics-bubble\.html/i.test(p) || !!document.getElementById("b-stage");
  }
  document.addEventListener(
    "contextmenu",
    function (ev) {
      if (!canEditVerses()) return;
      if (isBubblesOrNarrativesSite()) return;
      if (ev.target.closest && ev.target.closest("#ew-ref-menu, #ew-chapter, .ew-j707-menu")) return;
      // 2 Dec 2026 (Sir): right-click on a picture in the text opens its edit pop-up.
      var picBoxHit = ev.target.closest && ev.target.closest(".ew-pic-box");
      if (picBoxHit && picHost(picBoxHit.parentNode)) {
        ev.preventDefault();
        ev.stopPropagation();
        picHit(ev);
        picOpen(picInfo());
        return;
      }
      if (ev.target.closest && ev.target.closest("#ew-verse, #ew-text-modal, #ew-info-modal")) {
        ev.preventDefault();
        ev.stopPropagation();
        showRefMenu(ev, hitFromEvent(ev) || { text: selectedText(), a: null });
        return;
      }
      var inIframe = window.parent && window.parent !== window;
      // Job 707 replaces the Job 706 heading-only menu: subsection headings get the Job 707 menu below.
      var inLong = ev.target.closest && ev.target.closest("#long-desc");
      if (!inIframe && !inLong) return;
      // 3 Dec 2026 19:18 (Sir, job 319): in play (full-screen) the Builder's font-size menu must appear
      // on the selected slide text, inside the full-screen element (see the move of #ew-ref-menu).
      ev.preventDefault();
      ev.stopPropagation();
      // Job 707: in the Develop view (iframe, not in play/full screen) the top menu comes first; the old menu is its Text formatting.
      if (inIframe && !document.fullscreenElement && !document.webkitFullscreenElement) {
        j707Open(ev, hitFromEvent(ev) || { text: selectedText(), a: null });
        return;
      }
      showRefMenu(ev, hitFromEvent(ev) || { text: selectedText(), a: null });
    },
    true
  );
  var pressTimer;
  document.addEventListener(
    "touchstart",
    function (ev) {
      if (!canEditVerses()) return;
      if (isBubblesOrNarrativesSite()) return;
      var t = ev.touches && ev.touches[0];
      if (!t) return;
      var target = document.elementFromPoint(t.clientX, t.clientY);
      pressTimer = setTimeout(function () {
        var hit = hitFromEvent({ target: target, clientX: t.clientX, clientY: t.clientY });
        if (hit) showRefMenu({ clientX: t.clientX, clientY: t.clientY, target: target }, hit);
      }, 550);
    },
    { passive: true }
  );
  document.addEventListener("touchend", function () {
    clearTimeout(pressTimer);
  });
  document.addEventListener("touchmove", function () {
    clearTimeout(pressTimer);
  });

  // 2 Dec 2026 (Sir): pictures inside a text column. Stored in the column text as
  //   <span class="pic-mark"></span><img class="ew-pic" src alt data-pic="left w50 m16 v8 solo cap" /><span class="pic-mark"></span>
  // and drawn as a box (publish.py ew_pic_html draws the same). <span class="pic-end"></span> at the end of a
  // paragraph ends text beside a picture. The two pic-mark spans anchor the picture; they show light orange in the Builder only.
  var picCtx = null;
  function picNum(v, d) {
    var n = parseInt(v, 10);
    return n >= 0 && n <= 200 ? n : d;
  }
  // Presets are 38.2, 50, 61.8, 100 (Sir, 2 Dec 2026, 14:25). 30 and 70 still render for pictures already stored.
  var PIC_WIDTHS = { "30": 30, "38.2": 38.2, "50": 50, "61.8": 61.8, "70": 70, "100": 100 };
  function picWidth(v) {
    var k = String(v);
    if (k === "382") k = "38.2";
    if (k === "618") k = "61.8";
    return PIC_WIDTHS.hasOwnProperty(k) ? PIC_WIDTHS[k] : 50;
  }
  function picSpec(o) {
    o = o || {};
    var align = o.align === "right" || o.align === "center" ? o.align : "left";
    var w = picWidth(o.w);
    var solo = o.solo == null ? true : !!o.solo;
    if (align === "center" || w === 100) solo = true;
    var s = { src: String(o.src || ""), alt: String(o.alt || ""), align: align, w: w, m: picNum(o.m, 16), v: picNum(o.v, 8), solo: solo, cap: !!o.cap };
    if (o.caption != null) s.caption = String(o.caption);
    return s;
  }
  function picTokens(s) {
    return s.align + " w" + s.w + " m" + s.m + " v" + s.v + (s.solo ? " solo" : "") + (s.cap ? " cap" : "");
  }
  function picParse(tokens, src, alt) {
    var o = { src: src, alt: alt, solo: false, cap: false };
    String(tokens || "").toLowerCase().split(/\s+/).forEach(function (k) {
      if (k === "left" || k === "right" || k === "center") o.align = k;
      else if (/^w\d+(?:\.\d+)?$/.test(k)) o.w = k.slice(1);
      else if (/^m\d+$/.test(k)) o.m = k.slice(1);
      else if (/^v\d+$/.test(k)) o.v = k.slice(1);
      else if (k === "solo") o.solo = true;
      else if (k === "cap") o.cap = true;
    });
    return picSpec(o);
  }
  function picStyle(s) {
    // 2 Dec 2026 (Sir): flush at the top, so no top margin; the value is the space under the picture.
    var v = s.v + "px";
    if (s.solo) {
      var ml = s.align === "left" ? "0" : "auto";
      var mr = s.align === "right" ? "0" : "auto";
      return "width:" + s.w + "%;margin:0 " + mr + " " + v + " " + ml;
    }
    if (s.align === "right") return "float:right;width:" + s.w + "%;margin:0 0 " + v + " " + s.m + "px";
    return "float:left;width:" + s.w + "%;margin:0 " + s.m + "px " + v + " 0";
  }
  function picEsc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function picUnesc(s) {
    var t = document.createElement("textarea");
    t.innerHTML = String(s || "");
    return t.value;
  }
  var PIC_MARK = '<span class="pic-mark" contenteditable="false" aria-hidden="true"></span>';
  var PIC_END = '<span class="pic-end" contenteditable="false" aria-hidden="true"></span>';
  function picCapText(s) {
    return s && s.caption != null ? String(s.caption) : String((s && s.alt) || "");
  }
  function picBoxHtml(s) {
    var capText = picCapText(s);
    var capAttr = s.caption != null && s.caption !== s.alt ? ' data-caption="' + picEsc(s.caption) + '"' : "";
    return (
      '<span class="ew-pic-box" contenteditable="false" data-pic="' + picTokens(s) + '"' + capAttr + ' style="' + picStyle(s) + '">' +
      '<img class="ew-pic" src="' + picEsc(s.src) + '" alt="' + picEsc(s.alt) + '" />' +
      (s.cap && capText ? '<span class="ew-pic-cap">' + picEsc(capText) + "</span>" : "") +
      "</span>"
    );
  }
  // Stored column text to the drawn form (the Builder's edit form uses this; publish.py does the same for pages).
  function picExpand(text) {
    return String(text || "")
      .replace(/<img\b[^>]*\bclass=["']ew-pic["'][^>]*>/gi, function (tag) {
        var src = (tag.match(/\bsrc=["']([^"']*)["']/i) || [])[1] || "";
        var alt = (tag.match(/\balt="([^"]*)"/i) || [])[1] || "";
        var tok = (tag.match(/\bdata-pic=["']([^"']*)["']/i) || [])[1] || "";
        var capM = tag.match(/\bdata-caption="([^"]*)"/i);
        var parsed = picParse(tok, picUnesc(src), picUnesc(alt));
        if (capM) parsed.caption = picUnesc(capM[1]);
        return picBoxHtml(parsed);
      })
      .replace(/<span class=["']pic-mark["'][^>]*><\/span>/gi, PIC_MARK)
      .replace(/<span class=["']pic-end["'][^>]*><\/span>/gi, PIC_END);
  }
  function picHost(el) {
    if (el && el.nodeType === 3) el = el.parentNode;
    var host = el && el.closest && el.closest("[contenteditable='true']");
    if (!host) return null;
    return host.classList.contains("col-text") || host.hasAttribute("data-col-text") ? host : null;
  }
  function picIs(n) {
    return !!(n && n.nodeType === 1 && n.classList && (n.classList.contains("pic-mark") || n.classList.contains("ew-pic-box") || n.classList.contains("pic-end")));
  }
  function picSib(node, dir) {
    var s = dir < 0 ? node.previousSibling : node.nextSibling;
    while (s && s.nodeType === 3 && !s.nodeValue) s = dir < 0 ? s.previousSibling : s.nextSibling;
    return s;
  }
  function picBit(node, host) {
    var cur = node && node.nodeType === 3 ? node.parentNode : node;
    while (cur && cur !== host && !(cur.classList && cur.classList.contains("bit"))) cur = cur.parentNode;
    return cur && cur !== host ? cur : null;
  }
  // Right-click: remember the text spot (or the picture) the menu is for.
  function picHit(ev) {
    picCtx = null;
    var t = ev && ev.target;
    if (t && t.nodeType === 3) t = t.parentNode;
    if (!t || !t.closest) return null;
    var boxEl = t.closest(".ew-pic-box");
    var host = picHost(boxEl ? boxEl.parentNode : t);
    if (!host) return null;
    if (boxEl) {
      picCtx = { host: host, box: boxEl };
      return picCtx;
    }
    var r = null;
    try {
      if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(ev.clientX, ev.clientY);
      else if (document.caretPositionFromPoint) {
        var cp = document.caretPositionFromPoint(ev.clientX, ev.clientY);
        if (cp) {
          r = document.createRange();
          r.setStart(cp.offsetNode, cp.offset);
        }
      }
    } catch (e) {
      r = null;
    }
    if (!r || !host.contains(r.startContainer)) {
      var sel = window.getSelection();
      r = sel && sel.rangeCount && host.contains(sel.getRangeAt(0).startContainer) ? sel.getRangeAt(0).cloneRange() : null;
    }
    if (!r) return null;
    r.collapse(true);
    picCtx = { host: host, range: r };
    return picCtx;
  }
  // The picture goes in at the start of the word under the cursor, so its top sits on that text line.
  function picInsertPoint(r, host) {
    var n = r.startContainer;
    var off = r.startOffset;
    if (n.nodeType === 3) {
      var s = n.nodeValue || "";
      while (off > 0 && /\S/.test(s.charAt(off - 1))) off--;
    }
    var at = document.createRange();
    at.setStart(n, off);
    at.collapse(true);
    var el = n.nodeType === 3 ? n.parentNode : n;
    var wrap = el && el.closest && el.closest("a.ref, .fn, sup, .ew-term, .ew-pic-box");
    if (wrap && wrap !== host && host.contains(wrap)) {
      at.setStartBefore(wrap);
      at.collapse(true);
    }
    return at;
  }
  function picMarkEl() {
    var tmp = document.createElement("span");
    tmp.innerHTML = PIC_MARK;
    return tmp.firstChild;
  }
  function picEnsureMarks(box) {
    var p = picSib(box, -1);
    var n = picSib(box, 1);
    if (!(p && p.classList && p.classList.contains("pic-mark"))) box.parentNode.insertBefore(picMarkEl(), box);
    if (!(n && n.classList && n.classList.contains("pic-mark"))) box.parentNode.insertBefore(picMarkEl(), box.nextSibling);
  }
  function picGroup(n) {
    if (!n || !n.classList) return [n];
    var box = n.classList.contains("ew-pic-box") ? n : null;
    if (!box && n.classList.contains("pic-mark")) {
      var a = picSib(n, 1);
      var b = picSib(n, -1);
      if (a && a.classList && a.classList.contains("ew-pic-box")) box = a;
      else if (b && b.classList && b.classList.contains("ew-pic-box")) box = b;
    }
    if (!box) return [n];
    var out = [box];
    var p = picSib(box, -1);
    var q = picSib(box, 1);
    if (p && p.classList && p.classList.contains("pic-mark")) out.unshift(p);
    if (q && q.classList && q.classList.contains("pic-mark")) out.push(q);
    return out;
  }
  function picTell(host) {
    if (host) host.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function picApply(o) {
    var c = picCtx;
    if (!c || !c.host || !c.host.isConnected) return "Right-click in the text where the picture goes first.";
    var s = picSpec(o);
    if (!s.src) return "Choose a picture first.";
    var tmp = document.createElement("span");
    if (c.box) {
      if (!c.box.isConnected) return "That picture is no longer on the page.";
      tmp.innerHTML = picBoxHtml(s);
      var nb = tmp.firstChild;
      c.box.parentNode.replaceChild(nb, c.box);
      c.box = nb;
      picEnsureMarks(nb);
      picTell(c.host);
      return "";
    }
    if (!c.range) return "Right-click in the text where the picture goes first.";
    var at = picInsertPoint(c.range, c.host);
    tmp.innerHTML = PIC_MARK + picBoxHtml(s) + PIC_MARK;
    var box = tmp.childNodes[1];
    var frag = document.createDocumentFragment();
    while (tmp.firstChild) frag.appendChild(tmp.firstChild);
    at.insertNode(frag);
    picCtx = { host: c.host, box: box };
    picTell(c.host);
    return "";
  }
  function picInfo() {
    var c = picCtx;
    if (!c || !c.box || !c.box.isConnected) return null;
    var img = c.box.querySelector("img");
    var s = picParse(c.box.getAttribute("data-pic"), img ? img.getAttribute("src") : "", img ? img.getAttribute("alt") : "");
    var capAttr = c.box.getAttribute("data-caption");
    if (capAttr == null && img) capAttr = img.getAttribute("data-caption");
    if (capAttr != null) s.caption = capAttr;
    return s;
  }
  function picRemove() {
    var c = picCtx;
    if (!c || !c.box || !c.box.isConnected) return "No picture picked.";
    picGroup(c.box).forEach(function (x) {
      if (x && x.parentNode) x.parentNode.removeChild(x);
    });
    picCtx = null;
    picTell(c.host);
    return "";
  }
  function picEndOf(bit) {
    for (var i = 0; bit && i < bit.childNodes.length; i++) {
      var k = bit.childNodes[i];
      if (k.nodeType === 1 && k.classList && k.classList.contains("pic-end")) return k;
    }
    return null;
  }
  function picCtxBit() {
    var c = picCtx;
    if (!c || !c.host || !c.host.isConnected) return null;
    return picBit(c.box || (c.range && c.range.startContainer), c.host);
  }
  // End text beside picture after this paragraph (a second click on the same paragraph takes it away again).
  function picEnd() {
    var bit = picCtxBit();
    if (!bit) return "Right-click in the paragraph first.";
    var had = picEndOf(bit);
    if (had) bit.removeChild(had);
    else {
      var tmp = document.createElement("span");
      tmp.innerHTML = PIC_END;
      bit.appendChild(tmp.firstChild);
    }
    picTell(picCtx.host);
    return had ? "removed" : "";
  }
  function picState() {
    var c = picCtx;
    return { ok: !!(c && c.host), box: !!(c && c.box), ended: !!picEndOf(picCtxBit()) };
  }
  function picOpen(spec) {
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: "intext-pic-open", spec: spec || null }, "*");
    else if (typeof window.ewOpenInTextPic === "function") window.ewOpenInTextPic(spec || null);
  }
  function paintPicItems(menu) {
    var st = picState();
    Array.prototype.forEach.call(menu.querySelectorAll(".ew-pic-item"), function (b) {
      b.hidden = !st.ok;
      if (b.getAttribute("data-rhm") === "pic-end") b.textContent = st.ended ? "Undo end of text beside picture" : "End text beside picture";
    });
  }
  // Delete protection: a selection over a picture marker asks first. No keeps the picture and deletes the rest.
  function picSegsAround(r, keep) {
    keep = keep.filter(function (k) {
      return r.intersectsNode(k);
    });
    keep.sort(function (a, b) {
      return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    var segs = [];
    var sn = r.startContainer;
    var so = r.startOffset;
    keep.forEach(function (k) {
      var s = document.createRange();
      s.setStart(sn, so);
      s.setEndBefore(k);
      segs.push(s);
      var after = document.createRange();
      after.setStartAfter(k);
      sn = after.startContainer;
      so = after.startOffset;
    });
    var last = document.createRange();
    last.setStart(sn, so);
    last.setEnd(r.endContainer, r.endOffset);
    segs.push(last);
    return segs;
  }
  function picDeleteAround(r, keep) {
    var segs = picSegsAround(r, keep);
    for (var i = segs.length - 1; i >= 0; i--) if (!segs[i].collapsed) segs[i].deleteContents();
  }
  function picHitsIn(r, host, ev) {
    var hits = [];
    if (!r.collapsed) {
      var all = host.querySelectorAll(".pic-mark, .ew-pic-box, .pic-end");
      for (var i = 0; i < all.length; i++) if (r.intersectsNode(all[i])) hits.push(all[i]);
    } else if (ev && (ev.key === "Backspace" || ev.key === "Delete")) {
      var nb = picNextTo(r, ev.key === "Backspace" ? -1 : 1);
      if (nb) hits.push(nb);
    }
    return hits;
  }
  function picGroupHits(hits) {
    var group = [];
    hits.forEach(function (h) {
      picGroup(h).forEach(function (x) {
        if (x && group.indexOf(x) < 0) group.push(x);
      });
    });
    return group;
  }
  function picClipOf(ranges) {
    var text = "";
    var div = document.createElement("div");
    ranges.forEach(function (x) {
      if (!x || x.collapsed) return;
      text += x.toString();
      div.appendChild(x.cloneContents());
    });
    return { text: text, html: div.innerHTML };
  }
  function picWriteClip(ev, clip) {
    if (!ev.clipboardData || !clip) return;
    ev.clipboardData.setData("text/plain", clip.text || "");
    ev.clipboardData.setData("text/html", clip.html || "");
  }
  // Yes removes the picture and its markers; No skips the markers and removes/cuts the rest.
  function picGuard(r, sel, host, group, yes) {
    if (yes) {
      if (!r.collapsed) r.deleteContents();
      group.forEach(function (x) {
        if (x.parentNode) x.parentNode.removeChild(x);
      });
    } else if (!r.collapsed) {
      picDeleteAround(r, group);
      sel.removeAllRanges();
      r.collapse(true);
      try { sel.addRange(r); } catch (e) {}
    } else {
      return false;
    }
    picTell(host);
    return true;
  }
  function picNextTo(r, dir) {
    var n = r.startContainer;
    var off = r.startOffset;
    var s = null;
    if (n.nodeType === 3) {
      if (dir < 0 && off > 0) return null;
      if (dir > 0 && off < (n.nodeValue || "").length) return null;
      s = picSib(n, dir);
    } else {
      s = dir < 0 ? n.childNodes[off - 1] : n.childNodes[off];
      while (s && s.nodeType === 3 && !s.nodeValue) s = dir < 0 ? s.previousSibling : s.nextSibling;
    }
    return picIs(s) ? s : null;
  }
  document.addEventListener(
    "keydown",
    function (ev) {
      if (ev.key !== "Backspace" && ev.key !== "Delete") return;
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      var r = sel.getRangeAt(0);
      var host = picHost(r.startContainer);
      if (!host || !host.querySelector(".pic-mark, .ew-pic-box, .pic-end")) return;
      var hits = picHitsIn(r, host, ev);
      if (!hits.length) return;
      ev.preventDefault();
      ev.stopPropagation();
      picGuard(r, sel, host, picGroupHits(hits), window.confirm("Do you want to delete this picture marker?"));
    },
    true
  );
  document.addEventListener(
    "cut",
    function (ev) {
      if (!canEditVerses()) return;
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      var r = sel.getRangeAt(0);
      if (r.collapsed) return;
      var host = picHost(r.startContainer);
      if (!host || !host.querySelector(".pic-mark, .ew-pic-box, .pic-end")) return;
      var hits = picHitsIn(r, host, ev);
      if (!hits.length) return;
      ev.preventDefault();
      ev.stopPropagation();
      var group = picGroupHits(hits);
      var yes = window.confirm("Do you want to delete this picture marker?");
      picWriteClip(ev, yes ? picClipOf([r]) : picClipOf(picSegsAround(r, group)));
      picGuard(r, sel, host, group, yes);
    },
    true
  );
  document.addEventListener(
    "paste",
    function (ev) {
      if (!canEditVerses()) return;
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      var r = sel.getRangeAt(0);
      if (r.collapsed) return;
      var host = picHost(r.startContainer);
      if (!host || !host.querySelector(".pic-mark, .ew-pic-box, .pic-end")) return;
      var hits = picHitsIn(r, host, ev);
      if (!hits.length) return;
      ev.preventDefault();
      ev.stopPropagation();
      var group = picGroupHits(hits);
      var yes = window.confirm("Do you want to delete this picture marker?");
      if (!picGuard(r, sel, host, group, yes)) return;
      var html = ev.clipboardData && ev.clipboardData.getData("text/html");
      var text = ev.clipboardData && ev.clipboardData.getData("text/plain");
      if (html) document.execCommand("insertHTML", false, html);
      else if (text) document.execCommand("insertText", false, text);
    },
    true
  );
  // Sir 10 Dec 2026 12:39 (option 2): the orange picture-position markers show only in the
  // Builder's editing view (the /create-preview/ page in the Builder frame), never to readers,
  // including Develop and Test pages viewed through 8777. Test/Live stages are view-only.
  function picMarksEditingView() {
    var path = String(location.pathname || "");
    if (path.indexOf("/create-preview/") === -1) return false;
    var bits = path.split("/").filter(Boolean);
    if (bits[0] === "test" || bits[0] === "live") return false;
    try {
      if (window.parent && window.parent !== window) {
        var pbits = String(window.parent.location.pathname || "").split("/").filter(Boolean);
        if (pbits[0] === "test" || pbits[0] === "live") return false;
      }
    } catch (e) {}
    return true;
  }
  function picStyleTag() {
    if (document.getElementById("ew-pic-style")) return;
    var st = document.createElement("style");
    st.id = "ew-pic-style";
    st.textContent =
      ".ew-pic-box{display:block;box-sizing:border-box;max-width:100%}" +
      ".ew-pic-box img.ew-pic{display:block;width:100%;max-width:100%;height:auto;margin:0;padding:0;border:0;box-sizing:border-box}" +
      ".ew-pic-box .ew-pic-cap{display:block;margin-top:.3em;font-size:.85em;line-height:1.35;text-align:center}" +
      ".pic-mark{display:none}" +
      ".pic-end{display:block;clear:both;height:0;overflow:hidden}" +
      ".col-text:has(.ew-pic-box),[data-col-text]:has(.ew-pic-box){display:flow-root}" +
      (picMarksEditingView()
        ? "html .pic-mark{display:inline-block;width:3px;height:1.05em;margin:0 1px;vertical-align:text-bottom;background:#ffcf9e;border-radius:1px}" +
          "html .pic-end{height:3px;margin:1px 0;background:#ffe3c4;border-radius:1px}" +
          "html .ew-pic-box{cursor:context-menu}"
        : "");
    (document.head || document.documentElement).appendChild(st);
  }
  picStyleTag();
  window.ewPicExpand = picExpand;
  window.ewPicHit = picHit;
  window.ewPicApply = picApply;
  window.ewPicInfo = picInfo;
  window.ewPicRemove = picRemove;
  window.ewPicEnd = picEnd;
  window.ewPicState = picState;
  window.ewRhmHit = function (ev) {
    var menu = ensureRefMenu();
    var link = linkAtEvent(ev);
    menu._hit = hitFromEvent(ev) || { text: selectedText(), a: null };
    if (!menu._hit.a && link) menu._hit.a = link;
    menu._lookup = link || menu._hit.a || null;
    markLookup(menu._lookup);
  };
  window.ewRhmOpenFirst = function () {
    ensureRefMenu();
    var a = rhmLink();
    return a ? openFirst(a) : "";
  };
  window.ewRemoveLookup = function () {
    return removeAnyLookup();
  };
  window.ewRememberLookup = rememberLookupRange;
  window.ewLookupMsg = "";
  window.ewTextLookup = function (raw) {
    window.ewLookupMsg = "";
    var ref = parseChapter(String(raw || "").replace(/\s+/g, " ").trim());
    if (!ref) {
      window.ewLookupMsg = "Type the ref first, e.g. Eph 1:4";
      return false;
    }
    var done = applyTextLookup(ref);
    if (!done) window.ewLookupMsg = "Select the words to link first.";
    return done;
  };
  // 2 Dec 2026 (Sir): the popup menu used for picture columns asks this before it closes on New.
  window.ewRhmCheck = function (act) {
    if (act !== "new") return "";
    var menu = ensureRefMenu();
    var hit = menu._hit;
    return hit && parseChapter(String(hit.text || "")) ? "" : "Select the ref in the text first, e.g. Eph 1:4, or type it in the box and use Ref Lookup.";
  };
  window.ewRhmAct = function (act) {
    if (act === "remove") return removeAnyLookup();
    if (act === "open-ref" || act === "open-chapter") {
      ensureRefMenu();
      return applyOpenFirst(act);
    }
    var menu = ensureRefMenu();
    var btn = menu.querySelector('[data-act="' + act + '"]');
    if (btn) btn.click();
  };
  window.ewRhmPara = function (px) {
    applyRhmPara(px);
  };
  window.ewOpenPopup = function (raw) {
    return openFromText(raw, true);
  };
  window.ewTogglePopup = function (raw) {
    var existing = refFromSelection();
    if (existing) {
      unwrapRef(existing);
      return { ok: true, removed: true };
    }
    if (!raw) return { ok: false };
    return { ok: openFromText(raw, true), removed: false };
  };
  window.ewParseRef = parseChapter;
  window.ewPopupAtSelection = function () {
    return !!refFromSelection();
  };
  (function fillUpdated() {
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var last = "";
    function show(t) {
      var el = document.querySelector(".ew-date-updated");
      if (!el) return;
      t = String(t || "").trim().split("\n")[0];
      var m = t.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
      last = m
        ? parseInt(m[3], 10) + " " + months[parseInt(m[2], 10) - 1] + " " + m[1] + " " + m[4] + ":" + m[5]
        : t;
      el.textContent = last;
    }
    function fill() {
      var el = document.querySelector(".ew-date-updated");
      if (!el) return;
      if (last) {
        el.textContent = last;
        return;
      }
      var folder = window.ewFolder || "";
      var urls = ["date-updated.txt"];
      if (folder) urls.push("/sites/" + folder + "/date-updated.txt");
      function next(i) {
        if (i >= urls.length) return;
        fetch(urls[i], { cache: "no-store" })
          .then(function (r) {
            if (!r.ok) return next(i + 1);
            return r.text().then(show);
          })
          .catch(function () {
            next(i + 1);
          });
      }
      next(0);
    }
    document.addEventListener("ew-page-swap", fill);
    fill();
  })();

  // ---- Bible refs (GEN-040 onwards, Sir 29 Dec 2026) ----
  // Runs only on pages where publish.py wrote #ew-bible-refs (BIBLE_REFS_SITES).
  (function () {
    var confEl = document.getElementById("ew-bible-refs");
    if (!confEl) return;
    var conf = JSON.parse(confEl.textContent);
    var root = document.documentElement;
    root.classList.add("ew-br");

    // Each format rule becomes a CSS variable --br-<element>-<rule>, used by page.css.
    function brCss(part, key, val) {
      var v = String(val == null ? "" : val).trim();
      if (key === "bold") return val ? "700" : "400";
      if (key === "italic") return val ? "italic" : "normal";
      if (key === "underline") return val ? "underline" : "none";
      if (!v) return "";
      if (key === "size") return "calc(" + v + "px * var(--ew-font, 1))";
      if (key === "lineHeight" || key === "font" || /color$/i.test(key) || key === "background") return v;
      if (part === "context") return v + (key === "width" ? "vw" : "vh");
      return v + "px";
    }
    function brApplyFormat(look) {
      Object.keys(look || {}).forEach(function (part) {
        var o = look[part] || {};
        Object.keys(o).forEach(function (key) {
          if (key.indexOf("shadow") === 0) return;
          var name = "--br-" + part + "-" + key, v = brCss(part, key, o[key]);
          if (v) root.style.setProperty(name, v);
          else root.style.removeProperty(name);
        });
        if ("shadow" in o) {
          root.style.setProperty("--br-" + part + "-shadow", o.shadow
            ? (o.shadowX || 0) + "px " + (o.shadowY || 0) + "px " + (o.shadowBlur || 0) + "px " + (o.shadowColor || "#00000040")
            : "none");
        }
      });
      document.dispatchEvent(new Event("ew-br-format"));
    }
    brApplyFormat(conf.format);
    // ---- GEN-035: the scripture pop-up ----
    var pop = document.createElement("div");
    pop.id = "ew-br-pop";
    pop.hidden = true;
    pop.setAttribute("role", "dialog");
    pop.innerHTML = '<div class="ew-br-head"><button type="button" class="ew-br-btn ew-br-prev" aria-label="Previous chapter" hidden>&lt;</button><span class="ew-br-title"></span><button type="button" class="ew-br-btn ew-br-next" aria-label="Next chapter" hidden>&gt;</button><button type="button" class="ew-br-btn ew-br-ctx" title="Show full chapter">Chapter</button><select class="ew-br-ver" aria-label="Bible version"></select><button type="button" class="ew-br-btn ew-br-x" aria-label="Close">&times;</button></div><div class="ew-br-ask" role="alertdialog" hidden><span>Use this translation for all future scriptures?</span><button type="button" class="ew-br-btn" data-ask="yes">Yes</button><button type="button" class="ew-br-btn" data-ask="no">No</button></div><div class="ew-br-ask ew-br-msg" role="status" hidden></div><div class="ew-br-body"></div><p class="ew-br-copy" hidden></p><div class="ew-br-foot"><button type="button" class="ew-br-btn ew-br-mod" hidden>Modify</button></div>';
    document.body.appendChild(pop);
    var popTitle = pop.querySelector(".ew-br-title"), popBody = pop.querySelector(".ew-br-body"), popCopy = pop.querySelector(".ew-br-copy");
    var popVer = pop.querySelector(".ew-br-ver"), popAsk = pop.querySelector(".ew-br-ask");
    var cur = null;  // { raw, link, anchor, ref, tr, pinned, shown }
    pop.querySelector(".ew-br-x").onclick = brClose;
    pop.addEventListener("click", function (ev) { ev.stopPropagation(); });

    // "Jhn 14:16-17,26" or "Gen 1:30-2:2" as a list of { ch, from, to }.
    function brRanges(ref, raw) {
      if (raw.indexOf(",") < 0) {
        var out = [];
        for (var c = ref.ch1; c <= ref.ch2; c++) out.push({ ch: c, from: c === ref.ch1 ? ref.vs1 || 1 : 1, to: c === ref.ch2 ? ref.vs2 || 999 : 999 });
        return out;
      }
      var ch = ref.ch1, list = [];
      raw.slice(raw.indexOf(":") + 1).replace(/[–—]/g, "-").split(",").forEach(function (bit) {
        var m = /^\s*(?:(\d+)\s*:\s*)?(\d+)(?:\s*-\s*(\d+))?/.exec(bit);
        if (!m) return;
        if (m[1]) ch = Number(m[1]);
        list.push({ ch: ch, from: Number(m[2]), to: Number(m[3] || m[2]) });
      });
      return list;
    }
    var brCache = {};
    function brChapter(tr, book, ch) {
      var k = tr + " " + book + " " + ch;
      if (!brCache[k]) brCache[k] = fetchChapter(tr, book, ch).then(function (rows) { return rows || []; }, function (e) { delete brCache[k]; throw e; });
      return brCache[k];
    }
    // ---- GEN-032: [Yahweh] after the word that stands for the Hebrew name ----
    // Checked one by one. Each phrase ends with the word that stands for the name. Key: "book chapter:verse".
    var BR_NAME_MAP = {
      GNT: {
        "1 2:9": ["He"],
        "1 6:6": ["he"],
        "1 6:7": ["that he"],
        "1 11:6": ["and he"],
        "1 11:9": ["there he"],
        "1 18:19": ["obey me", "do, I"],
        "2 19:11": ["day I"],
        "2 19:21": ["at me"],
        "2 19:22": ["near me", "or I"],
        "5 7:6": ["earth he"],
        "5 7:8": ["why he"],
        "5 28:1": ["today, he"],
        "5 28:9": ["commands, he"],
        "5 28:11": ["that he"],
        "5 28:12": ["He"],
        "5 28:13": ["all his"],
        "5 30:3": ["where he"],
        "23 65:23": ["I"],
        "23 66:16": ["sword he"],
        "24 23:7": ["by me"],
        "24 23:8": ["by me"],
        "24 31:11": ["I"],
        "24 31:12": ["my"],
        "38 13:9": ["that I"]
      },
      NLT: {
        "1 11:6": ["he"],
        "1 11:9": ["way he"],
        "1 18:19": ["Then I"],
        "5 11:12": ["He"],
        "5 28:11": ["he"],
        "5 30:3": ["where he"],
        "23 66:16": ["him"]
      },
      NET: {
        "5 7:6": ["He"],
        "5 7:8": ["of his"],
        "5 11:12": ["He"],
        "5 28:9": ["keep his"],
        "5 28:11": ["which he"],
        "5 28:13": ["his"],
        "5 30:3": ["whom he"],
        "5 30:5": ["Then he"],
        "24 31:34": ["know me"]
      },
    };
    var BR_NOTE = "\\[(?:[^\\[\\]]|\\[[^\\[\\]]*\\])*\\]";  // an [annotation], which may hold another inside it
    function brName(html, tr, book, ch, vs) {
      var add = " [Yahweh]";
      // The possessive is part of the match. RSV writes LORD'S as LORDS or LORD"s; the Builder's proxy splits LORD’S.
      // Tags and existing annotations are left alone.
      var s = String(html).replace(new RegExp("(<[^>]*>|" + BR_NOTE + ")|\\b(LORD|GOD|Jehovah|JEHOVAH)(?: \\[Yahweh\\])?((?:S|['’\"][sS])?)\\b", "g"), function (m, tag, name, end, at, all) {
        if (tag || (end === "S" && tr !== "RSV")) return m;
        var next = all.slice(at + m.length);
        if (next.indexOf(" OF LORDS") === 0) return m;
        return name + end + (/^(?:<[^>]*>|\s)*\[Yahweh\]/.test(next) ? "" : add);
      });
      ((BR_NAME_MAP[tr] || {})[book + " " + ch + ":" + vs] || []).forEach(function (w) {
        var re = new RegExp("\\b" + w + "\\b");
        if (!new RegExp(re.source + " \\[Yahweh\\]").test(s)) s = s.replace(re, w + add);
      });
      return s;
    }
    function brPlain(text) {  // the translation's own words, with no stray space before punctuation
      return String(text || "").replace(/<S>\d+<\/S>/gi, "").replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "").replace(/\{(?:H|G)?\d+\}/gi, "")
        .replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ")
        .replace(/(\w) (?=[,;:.!?])(?!\. ?\.)/g, "$1").trim();
    }
    function brFresh(ranges, ref, tr) {
      return Promise.all(ranges.map(function (r) {
        return brChapter(tr, ref.book, r.ch).then(function (rows) {
          return rows.filter(function (v) { return v.verse >= r.from && v.verse <= r.to; })
            .map(function (v) { return { ch: r.ch, vs: Number(v.verse), html: brName(escTxt(brPlain(v.text)), tr, ref.book, r.ch, Number(v.verse)) }; });
        });
      })).then(function (parts) { return [].concat.apply([], parts); });
    }
    // ---- GEN-036: scripture as a list of verses, each a list of characters { c, f } ----
    // f holds the formatting ("b", "i", "u"); "\n" is a new line and "\u2029" a new paragraph.
    var PARA = "\u2029", DOTS = "...", BR_TAGS = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u" };
    function brChars(html) {
      var box = document.createElement("div"), out = [];
      box.innerHTML = String(html || "");
      (function walk(n, f) {
        if (n.nodeType === 3) { for (var i = 0; i < n.data.length; i++) out.push({ c: /\s/.test(n.data[i]) ? " " : n.data[i], f: f }); return; }
        if (n.nodeName === "BR") { out.push({ c: "\n", f: "" }); return; }
        var t = BR_TAGS[n.nodeName];
        if (t && f.indexOf(t) < 0) f = (f + t).split("").sort().join("");
        Array.prototype.forEach.call(n.childNodes, function (k) { walk(k, f); });
      })(box, "");
      return brTidy(out);
    }
    function brText(cs) { return cs.map(function (x) { return x.c; }).join(""); }
    // One space between words, none around breaks, two breaks make a paragraph.
    function brTidy(cs) {
      var out = [];
      cs.forEach(function (x) {
        var last = out[out.length - 1];
        if (x.c === " " && (!last || /[\s]/.test(last.c))) return;
        if (x.c === "\n" || x.c === PARA) {
          if (last && last.c === " ") { out.pop(); last = out[out.length - 1]; }
          if (!last) return;
          if (last.c === "\n" || last.c === PARA) { out[out.length - 1] = { c: PARA, f: "" }; return; }
        }
        out.push(x);
      });
      while (out.length && /\s/.test(out[out.length - 1].c)) out.pop();
      return out;
    }
    function brHtml(cs, notes) {
      var s = brText(cs), note = [], html = "", open = "", inNote = false, m, re = new RegExp(BR_NOTE, "g");
      if (notes) while ((m = re.exec(s))) for (var k = m.index; k < m.index + m[0].length; k++) note[k] = true;
      function set(f, n) {
        if (f === open && n === inNote) return;
        html += open.split("").reverse().map(function (t) { return "</" + t + ">"; }).join("") + (inNote ? "</span>" : "");
        html += (n ? '<span class="ew-note">' : "") + f.split("").map(function (t) { return "<" + t + ">"; }).join("");
        open = f; inNote = n;
      }
      cs.forEach(function (x, i) {
        if (x.c === "\n") { set("", false); html += "<br>"; return; }
        set(x.f, !!note[i]);
        html += escTxt(x.c);
      });
      set("", false);
      return html;
    }
    function brVerse(ch, vs, html) { return { ch: ch, vs: vs, cs: brChars(html) }; }
    function brIsDots(cs) { return /^(?:\.{2,}|…)$/.test(brText(cs).trim()); }

    // Saved scripture, in reading order. A "..." line stands for the verses left out there.
    function brRead(text, c) {
      var html = storedHtml(text), ranges = brRanges(c.ref, c.raw), own = c.ref.tr || "NKJV", list = [], head = "";
      function add(vs, body) {
        var prev = list.filter(function (v) { return v.vs; }).pop(), ch = prev ? prev.ch : c.ref.ch1;
        if (prev && vs < prev.vs) { var nx = ranges.filter(function (r) { return r.ch > ch; })[0]; ch = nx ? nx.ch : ch + 1; }
        list.push(brVerse(ch, vs, brName(body, own, c.ref.book, ch, vs)));
      }
      if (/<p\b/i.test(html)) {
        var map = verseMapFromHtml(html);
        Object.keys(map).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { add(k, map[k]); });
        return { list: list, head: "" };
      }
      var lines = html.split("<br>"), vs = 0, buf = [], open = [], nextRef = new RegExp("^\\s*(?:" + REF_RE.source + ")", "i");
      if (/\d+:\d+/.test(lines[0]) && !/^\s*\d+\s/.test(lines[0])) head = lines.shift();
      function flush() {
        if (!vs) return;
        var body = open.map(function (t) { return "<" + t + ">"; }).join("") + buf.join("<br>");
        open = [];
        body.replace(/<(\/?)(strong|b|em|i|u)\b[^>]*>/gi, function (m, end, t) { t = t.toLowerCase(); if (end) open.pop(); else open.push(t); });
        add(vs, body);
        buf = []; vs = 0;
      }
      lines.forEach(function (line) {
        var m = /^\s*(?:<(strong|b|em|i|u)>)?\s*(\d{1,3})(?:\s+|(?=[A-Z<…]))([\s\S]*)$/.exec(line);
        if (/^\s*(?:\.{2,}|…)\s*$/.test(line)) { flush(); list.push({ cut: true, ch: list.length ? list[list.length - 1].ch : c.ref.ch1 }); return; }
        if (c.borrowed && vs && nextRef.test(line)) { flush(); return; }  // the Builder can carry over the next passage's heading
        if (m && !list.length && !vs && buf.length) { head += "\n" + buf.join("\n"); buf = []; }
        if (m) { flush(); vs = Number(m[2]); line = (m[1] ? "<" + m[1] + ">" : "") + m[3]; }
        if (!vs) { if (line.trim()) buf.push(line); return; }
        for (;;) {  // the next verse may start on the same line
          var n = new RegExp("\\s(" + (vs + 1) + ")\\s+(?=\\S)").exec(line);
          if (!n) break;
          buf.push(line.slice(0, n.index)); flush(); vs = Number(n[1]); line = line.slice(n.index + n[0].length);
        }
        buf.push(line);
      });
      if (!list.length && buf.length) { add(c.ref.vs1 || 1, buf.join("<br>")); list[0].whole = true; }
      else flush();
      return { list: list, head: head };
    }
    function brWrite(c) {
      var out = [c.head || c.raw];
      c.list.forEach(function (v, i) {
        if (v.cut) { if (!(c.list[i - 1] || {}).cut) out.push(DOTS); return; }
        out.push(v.vs + " " + brParas(v.cs).map(function (p) { return brHtml(p.cs).replace(/<br>/g, "\n"); }).join("\n\n"));
      });
      return out.join("\n").replace(/ ?\[\s*\]/g, "");
    }
    function brParas(cs) {
      var out = [], o = 0;
      cs.forEach(function (x, i) { if (x.c === PARA) { out.push({ o: o, cs: cs.slice(o, i) }); o = i + 1; } });
      out.push({ o: o, cs: cs.slice(o) });
      return out;
    }

    // Carry edits from one translation's verse to another's, where the words can be matched.
    function brWords(cs) {
      var s = brText(cs), words = [], notes = [], m, re = new RegExp(BR_NOTE + "|[^\\s\\[]+", "g");
      while ((m = re.exec(s))) {
        var w = { t: m[0], n: normWord(m[0]), a: m.index, b: m.index + m[0].length, f: "" };
        if (m[0][0] === "[") { notes.push({ t: m[0], at: words.length }); continue; }
        var mid = cs.slice(w.a, w.b).filter(function (x) { return /\w/.test(x.c); })[0];
        if (mid) w.f = mid.f;
        var prev = words[words.length - 1];
        if (prev && s[w.a - 1] === "]" && /^[,;:.!?"'”’)]+$/.test(w.t) && !/[\n\u2029]/.test(s.slice(prev.b, w.a))) { prev.t += w.t; prev.b = w.b; continue; }  // "LORD [note]," is one word
        if (prev) { var gap = s.slice(prev.b, w.a); w.br = gap.indexOf(PARA) >= 0 ? PARA : gap.indexOf("\n") >= 0 ? "\n" : ""; }
        words.push(w);
      }
      return { words: words, notes: notes };
    }
    // Gives every break in a its own place in b, in order, choosing the places with the lowest total cost.
    // Cost grows with distance from where the words match. best[n][g] is the lowest cost of putting break n before b[g].
    function brBreaks(a, b, at) {
      var LENGTH_COST = 0.5;    // per word a line is longer or shorter than expected
      var ONE_WORD_COST = 3;    // a line squeezed to one word
      var NO_PAUSE_COST = 3.5;  // a break that wanted a pause but has none
      var PARA_WEIGHT = 4;      // paragraph breaks matter most
      var MATCH_WEIGHT = 3;     // a break straight after a matched word stays there
      var endsPause = function (w) { return /[,;:.!?]\W*$/.test(w.t); };
      var lineCost = function (was, now) {
        return Math.abs(was * b.length / a.length - now) * LENGTH_COST + (now === 1 && was > 1 ? ONE_WORD_COST : 0);
      };

      var list = [];
      a.forEach(function (w, i) { if (w.br) list.push(i); });
      while (list.length && list.length > b.length - 1) {  // more breaks than places: drop line breaks first
        list.splice(Math.max(0, list.map(function (i) { return a[i].br; }).lastIndexOf("\n")), 1);
      }
      if (!list.length) return;

      var best = [], from = [];
      list.concat(a.length).forEach(function (i, n) {
        var isEnd = n === list.length;  // the last step is the end of the verse
        var k = isEnd ? b.length : at(i), was = i - (list[n - 1] || 0);
        var matched = b[k - 1] && sameWord(b[k - 1].n, a[i - 1].n);
        var wantsPause = !isEnd && (endsPause(a[i - 1]) || !matched);
        var weight = (!isEnd && a[i].br === PARA ? PARA_WEIGHT : 1) * (wantsPause ? 1 : MATCH_WEIGHT);
        var top = b.length - (list.length - n);
        best[n] = []; from[n] = [];
        for (var g = isEnd ? top : n + 1; g <= top; g++) {
          var cost = n ? Infinity : lineCost(was, g);
          for (var p = n; n && p < g && p < top; p++) {
            var c = best[n - 1][p] + lineCost(was, g - p);
            if (c <= cost) { cost = c; from[n][g] = p; }
          }
          if (!isEnd) cost += weight * (Math.abs(g - k) + (wantsPause && !endsPause(b[g - 1]) ? NO_PAUSE_COST : 0));
          best[n][g] = cost;
        }
      });

      var g = from[list.length][b.length];
      for (var n = list.length - 1; n >= 0; n--) {
        b[g].br = a[list[n]].br;
        g = from[n][g];
      }
    }
    // Pairs up the words two verses share, in order, and returns where in b the gap before a[i] falls.
    // Where b has extra words in that gap, it falls before them, or after them when `late` is set.
    function brAlign(a, b) {
      var n = a.length, m = b.length, L = [], i, j, pairs = [[-1, -1]];
      var same = function (i, j) { return !!a[i].n && sameWord(a[i].n, b[j].n); };
      for (i = n; i >= 0; i--) {
        L[i] = [];
        for (j = m; j >= 0; j--) L[i][j] = i === n || j === m ? 0 : same(i, j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      }
      for (i = 0, j = 0; i < n && j < m;) {
        if (same(i, j)) pairs.push([i++, j++]);
        else if (L[i + 1][j] >= L[i][j + 1]) i++;
        else j++;
      }
      pairs.push([n, m]);
      return function (i, late) {
        var k = 1;
        while (pairs[k][0] < i) k++;
        var x = pairs[k - 1][0] + 1, y = pairs[k - 1][1] + 1, X = pairs[k][0], Y = pairs[k][1];
        if (X === x) return late ? Y : y;
        return y + Math.round((i - x) / (X - x) * (Y - y));
      };
    }
    function brCarry(from, to, full) {
      var core = brCore(from), lead = core[0] > 0, tail = core[1] < from.length;
      var A = brWords(from.slice(core[0], core[1])), B = brWords(to), a = A.words, b = B.words;
      if (!a.length && lead) return from;  // nothing left of the verse
      // A last line that is only an added remark, such as "(Read Psa 118 for context)", is left out.
      var e = a.length - 1;
      while (e > 0 && !a[e].br) e--;
      var rest = a.slice(e).map(function (w) { return w.t; }).join(" ");
      var added = /^\([^()]*\)\W*$/.test(rest) && full && !/\)\W*$/.test(brText(full));
      if (e > 0 && (added || !/[a-z0-9]/i.test(rest))) {
        a = a.slice(0, e);
        A.notes.forEach(function (n) { n.at = Math.min(n.at, e); });
      }
      if (!a.length || !b.length) return to;
      var start = 0, end = b.length;
      if ((lead || tail) && full) {  // full = the uncut verse in the edited translation
        var F = brWords(full).words, inF = brAlign(a, F), toB = brAlign(F, b);
        if (lead) start = Math.min(toB(inF(0, true), true), b.length - 1);
        if (tail) end = Math.max(start + 1, toB(inF(a.length)));
      }
      b = b.slice(start, end).map(function (w) { return { t: w.t, n: w.n, f: "", br: "", pre: "", post: "" }; });
      var at = brAlign(a, b);
      for (var i = 0; i < a.length;) {
        var f = a[i].f, j = i;
        while (j < a.length && a[j].f === f) j++;
        if (f) {
          var part = a.slice(i, j).map(function (w) { return w.t; }), all = b.map(function (w) { return w.t; });
          var win = i === 0 && j === a.length ? { start: 0, end: b.length } : findPhrase(b.map(function (w) { return w.n; }), part.map(normWord).filter(Boolean)) || markBold(all, part);
          if (win) for (var k = win.start; k < win.end; k++) b[k].f = f;
        }
        i = j;
      }
      brBreaks(a, b, at);
      B.notes.forEach(function (n) { var k = n.at - start - 1; if (k >= 0 && k < b.length) b[k].post += " " + n.t; });
      A.notes.forEach(function (n) {
        if (n.t === "[Yahweh]") return;
        if (!n.at) { b[0].pre += n.t + " "; return; }
        b[Math.max(0, at(n.at) - 1)].post += " " + n.t;
      });
      var out = lead ? DOTS + " " : "";
      b.forEach(function (w, i) {
        var mark = w.post && w.n ? /[,;:.!?"'”’)]*$/.exec(w.t)[0] : "";  // punctuation follows the annotation
        var t = escTxt(w.t.slice(0, w.t.length - mark.length));
        w.f.split("").forEach(function (g) { t = "<" + g + ">" + t + "</" + g + ">"; });
        out += (i ? (w.br === PARA ? "<br><br>" : w.br ? "<br>" : " ") : "") + escTxt(w.pre) + t + escTxt(w.post + mark);
      });
      ["u", "i", "b"].forEach(function (g) { out = out.split("</" + g + "> <" + g + ">").join(" "); });
      return brChars(out + (tail ? " " + DOTS : ""));
    }
    function brCarryAll(list, fresh, full) {
      var key = function (v) { return v.ch + ":" + v.vs; }, F = {}, G = {}, out = [];
      fresh.forEach(function (v) { F[key(v)] = v; });
      (full || []).forEach(function (v) { G[key(v)] = v; });
      if (list.length === 1 && list[0].whole && fresh.length > 1) return fresh;
      list.forEach(function (v) {
        if (v.cut) { out.push({ cut: true, ch: v.ch }); return; }
        var w = F[key(v)];
        if (w) out.push({ ch: v.ch, vs: v.vs, cs: brCarry(v.cs, w.cs, G[key(v)] && G[key(v)].cs) });
      });
      return out.some(function (v) { return !v.cut; }) ? out : fresh;
    }

    // In Develop the site's file is read once, so edits made since the page was built are seen.
    var brSaved = {};
    function brSavedLoad() {
      return fetch("/sites/" + encodeURIComponent(saveFolder()) + "/scriptures.json", { cache: "no-store" }).then(function (r) { return r.json(); })
        .then(function (d) { (d.verses || []).forEach(function (v) { if (v.text) brSaved[scriptureKey(v.reference)] = v.text; }); }).catch(function () {});
    }
    if (hasLocalApi()) brSavedLoad();
    function brStored(c) {
      var here = brSaved[scriptureKey(c.raw)] || brSaved[scriptureKey(c.ref.label)] || pageStoredText(c.raw) || pageStoredText(c.ref.label);
      if (here) return Promise.resolve({ text: here, missing: [] });
      return fetchStored(c.raw).then(function (s) { return (s && s.text) || c.raw === c.ref.label ? s : fetchStored(c.ref.label); }).then(function (s) {
        c.borrowed = hasLocalApi() && !!s && !brSaved[scriptureKey(s.reference)];  // verses gathered from overlapping entries
        return s && s.text ? s : { text: here, missing: [] };
      }).catch(function () { return { text: here, missing: [] }; });
    }
    function brFreshList(ranges, ref, tr) {
      return brFresh(ranges, ref, tr).then(function (l) { return l.map(function (v) { return brVerse(v.ch, v.vs, v.html); }); });
    }
    // The verses of the reference in the translation being shown.
    function brVerses(c) {
      var ranges = brRanges(c.ref, c.raw), own = c.ref.tr || "NKJV", tr = c.tr;
      if (!c.mine) c.mine = brStored(c).then(function (s) {
        var got = s.text ? brRead(s.text, c) : { list: [] }, miss = s.missing || [];
        c.head = got.head || "";
        c.stored = !!got.list.length;
        if (!got.list.length) return brFreshList(ranges, c.ref, own);
        if (!miss.length) return got.list;
        return brFreshList(ranges, c.ref, own).then(function (fresh) {  // verses the store does not have yet
          return got.list.map(function (v) { return miss.indexOf(v.vs) >= 0 ? fresh.filter(function (w) { return w.vs === v.vs; })[0] || v : v; });
        });
      });
      c.mine.catch(function () { c.mine = null; });
      return c.mine.then(function (list) {
        if (tr === own) return list;
        // The uncut verse is needed to place a cut, or to tell whether a closing (remark) was added.
        var needFull = list.some(function (v) { return !v.cut && /^(?:\.{2,}|…)|(?:\.{2,}|…|\)\W*)$/.test(brText(v.cs)); });
        return Promise.all([brFreshList(ranges, c.ref, tr), needFull ? brFreshList(ranges, c.ref, own) : null])
          .then(function (r) { return brCarryAll(list, r[0], r[1]); });
      });
    }
    function brRow(v, i, list) {
      if (v.cut) return (list[i - 1] || {}).cut ? "" : '<p class="ew-br-cut" data-i="' + i + '">' + DOTS + "</p>";
      return brParas(v.cs).map(function (p) {
        return '<p' + (v.hit ? ' class="ew-br-hit"' : "") + ' data-i="' + i + '" data-o="' + p.o + '" data-ch="' + v.ch + '" data-vs="' + v.vs + '">' + (p.o ? "" : '<span class="ew-br-vs">' + v.vs + "</span> ") + (brHtml(p.cs, true) || "<br>") + "</p>";
      }).join("");
    }
    // ---- BIL-088 (Sir, 30 Dec 2026): a translation with a YouVersion id (yv) is shown exactly as YouVersion sends it, ----
    // with its own footnotes, its copyright notice and a link to its publisher. It is never edited, carried over or stored.
    function brYv(tr) { return conf.yvKey ? (trById(tr) || {}).yv : 0; }
    function brYvGet(path) {
      return fetch("https://api.youversion.com/v1/" + path, { headers: { "X-YVP-App-Key": conf.yvKey } })
        .then(function (r) { if (!r.ok) throw new Error("Could not open that passage."); return r.json(); });
    }
    function brYouVersion(c) {
      var t = trById(c.tr), x = c.ctx, code = bookByNum(x ? x.book : c.ref.book)[0].toUpperCase();
      var hits = x ? (x.book === c.ref.book ? brRanges(c.ref, c.raw).filter(function (r) { return r.ch === x.ch; }) : []) : [];
      var ids = x ? [code + "." + x.ch] : brRanges(c.ref, c.raw).map(function (r) {
        return code + "." + r.ch + (r.from === 1 && r.to >= 999 ? "" : "." + r.from + (r.to === r.from ? "" : "-" + r.to));
      });
      return Promise.all([brYvGet("bibles/" + t.yv)].concat(ids.map(function (id) { return brYvGet("bibles/" + t.yv + "/passages/" + id + "?format=html&include_notes=true"); })))
        .then(function (r) {
          var ver = r.shift(), box = document.createElement("div"), notes = document.createElement("ol");
          box.className = "ew-yv";
          box.innerHTML = r.map(function (p) { return p.content; }).join("");
          box.querySelectorAll(".yv-n.f").forEach(function (n, i) {  // each footnote: a letter in the text, its note listed below
            var mark = String.fromCharCode(97 + i % 26), li = document.createElement("li"), sup = document.createElement("sup");
            sup.className = "ew-yv-fn"; sup.textContent = mark;
            li.innerHTML = "<sup>" + mark + "</sup> " + n.innerHTML;
            notes.appendChild(li);
            n.replaceWith(sup);
          });
          box.querySelectorAll(".yv-v[v]").forEach(function (v) {
            var n = +v.getAttribute("v");
            if (hits.some(function (h) { return n >= h.from && n <= h.to; })) v.classList.add("ew-br-hit");
          });
          notes.className = "ew-yv-notes";
          if (notes.children.length) box.appendChild(notes);
          c.copy = String(ver.copyright || "").trim();  // YouVersion's own notice, shown by brDrawCopy
          return box.outerHTML;
        });
    }
    function brDraw() {
      var c = cur, turn = c.turn = {}, yv = brYv(c.tr);
      brDrawHead();
      brDrawVer();
      popBody.textContent = "Opening…";
      popBody.contentEditable = "false";
      popCopy.hidden = true;
      c.copy = "";
      c.list = null;
      (yv ? brYouVersion(c) : c.ctx ? brContext(c) : brVerses(c)).then(function (list) {
        if (cur !== c || c.turn !== turn) return;
        if (yv) popBody.innerHTML = list;
        else if ((c.list = list).length) brPaint();
        else popBody.textContent = trGone(c.tr) ? c.tr + " is not available at present. Please choose another version." : "Could not open that passage.";
        if (yv || c.list.length) brDrawCopy(c);
        brPlace();
        brCentre();
      }).catch(function () {
        if (cur === c && c.turn === turn) popBody.textContent = "Could not open that passage.";
      });
    }
    // Sir, 30 Dec 2026: the copyright notice at the bottom of the pop-up for every copyrighted version, none for public domain ones.
    function brDrawCopy(c) {
      var t = trById(c.tr);
      if (!t || !t.by) return;
      var a = document.createElement("a");
      a.href = t.by[1]; a.target = "_blank"; a.rel = "noopener"; a.textContent = t.by[0];
      // GEN-044: the notice links to the Copyrights page, using the burger menu's own link.
      var page = document.querySelector('a[href$="copyrights.html"]'), note = document.createElement(page ? "a" : "span");
      if (page) note.href = page.href;
      note.textContent = c.copy || t.copy;
      popCopy.textContent = "";
      popCopy.append(note, " ", a);
      popCopy.hidden = false;
    }
    // Beside the number or reference that opened it, never over it.
    function brPlace() {
      if (!cur) return;
      pop.style.maxHeight = "";
      var r = cur.anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, W = window.innerWidth, H = window.innerHeight;
      var left = Math.max(8, Math.min(r.left - 20, W - w - 8)), top = r.bottom + 6;
      if (cur.ctx) { left = (W - w) / 2; top = (H - h) / 2; }
      else if (top + h > H - 8) {
        var above = r.top - 14, below = H - r.bottom - 14;
        if (h <= above) top = r.top - h - 6;
        else if (r.right + 6 + w <= W - 8 || r.left - 6 - w >= 8) {  // too tall: beside it
          left = r.right + 6 + w <= W - 8 ? r.right + 6 : r.left - 6 - w;
          top = Math.max(8, Math.min(r.top - 20, H - h - 8));
        } else {  // or shortened to fit the larger space
          pop.style.maxHeight = Math.max(above, below) + "px";
          if (above > below) top = 8;
        }
      }
      pop.style.left = left + "px";
      pop.style.top = top + "px";
    }
    function brOpen(anchor, pinned) {
      var link = anchor._ewFor || anchor;  // a copy inside an Information box has only data-br
      if (cur && cur.link === link && (cur.anchor === anchor || (anchor._ewFn && cur.anchor._ewFn === anchor._ewFn))) {
        if (pinned) cur.pinned = true;
        return;
      }
      if (cur && cur.typing) brCommit(true);
      var raw = String(link.getAttribute("data-ref") || link.getAttribute("data-br") || link.textContent).replace(/\s+/g, " ").trim();
      var ref = brParse(raw);
      if (!ref) return;
      if (cur) brSave(cur);
      cur = { raw: raw, link: link, anchor: anchor, ref: ref, tr: brDefault(ref), pinned: pinned, shown: refShown(ref) };
      popAsk.hidden = true;
      pop.hidden = false;
      brDraw();
      brPlace();
    }
    // ---- GEN-034: choosing a translation. The reader's default is the shared ew.bible setting. ----
    function brParse(raw) {
      var ref = parseChapter(raw);
      if (!ref || raw.indexOf(",") < 0) return ref;
      var m = /\s+([A-Z]{2,4})$/.exec(raw);
      if (m && trById(m[1])) ref.tr = m[1];
      ref.label = raw;
      return ref;
    }
    function brDefault(ref) { return ref.tr || (isExtraBook(ref.book) ? "NKJV" : chosen()); }
    function brDrawVer() {
      popVer.hidden = isExtraBook(cur.ref.book);
      popVer.title = trHover(cur.tr);
      // BIL-096 (Sir, 30 Dec 2026 16:34): alphabetical by acronym, the acronym first; full title and year after it (BIL-093). The version in use is listed but cannot be re-picked.
      popVer.innerHTML = '<option hidden selected>' + cur.tr + "</option>" + TRANSLATIONS.slice().sort(function (a, b) { return a.label.localeCompare(b.label); })
        .map(function (t) { return '<option value="' + t.id + '"' + (t.id === cur.tr ? " disabled" : "") + ">" + t.label + " – " + escTxt(t.full) + (trYear(t.id) ? " " + trYear(t.id) : "") + "</option>"; }).join("");
    }
    popVer.onchange = function () {
      brSave(cur);
      cur.tr = popVer.value;
      popAsk.hidden = !!cur.ref.tr || cur.tr === chosen() || (trGone(cur.tr) && !brYv(cur.tr));
      brDraw();
      brPlace();
      if (!popAsk.hidden) popAsk.querySelector('[data-ask="no"]').focus();
    };
    popAsk.onclick = function (ev) {
      var a = ev.target.getAttribute("data-ask");
      if (!a) return;
      if (a === "yes") setChosen(cur.tr);
      popAsk.hidden = true;
      brPlace();
    };
    // ---- GEN-036: editing scripture in Develop ----
    function brCanEdit() { return !!cur && !cur.ctx && canEditVerses() && cur.tr === (cur.ref.tr || "NKJV"); }
    function brPaint() {
      popBody.innerHTML = withExtraWarning(cur.list.map(brRow).join(""), cur.ref);
      popBody.contentEditable = brCanEdit() ? "true" : "false";
    }
    // A point in the text: { i: verse, o: offset, num: true when before the verse number }.
    function brPoint(node, off) {
      var el = node.nodeType === 1 ? node : node.parentNode, p = el.closest("p[data-i]");
      if (!p) {
        var ps = popBody.querySelectorAll("p[data-i]"), k = node === popBody ? node.childNodes[off] : null;
        if (k && k.dataset && k.dataset.i) return { i: +k.dataset.i, o: +(k.dataset.o || 0), num: true };
        var last = ps[ps.length - 1], v = cur.list[+last.dataset.i];
        return { i: +last.dataset.i, o: v.cut ? DOTS.length : v.cs.length };
      }
      var r = document.createRange(); r.selectNodeContents(p); r.setEnd(node, off);
      var frag = r.cloneContents(), n = frag.textContent.length + frag.querySelectorAll("br").length, vs = p.querySelector(".ew-br-vs");
      if (vs) { var skip = vs.textContent.length + 1; return { i: +p.dataset.i, o: Math.max(0, n - skip), num: n < skip - 1 }; }
      return { i: +p.dataset.i, o: +p.dataset.o + n };
    }
    function brSel() {
      var s = getSelection();
      if (!s.rangeCount || !popBody.contains(s.anchorNode) || !cur.list) return null;
      var r = s.getRangeAt(0);
      return { a: brPoint(r.startContainer, r.startOffset), b: brPoint(r.endContainer, r.endOffset), none: r.collapsed };
    }
    function brDom(pt) {
      var ps = popBody.querySelectorAll('p[data-i="' + pt.i + '"]'), p = ps[0];
      if (!p) return null;
      Array.prototype.forEach.call(ps, function (x) { if (+x.dataset.o <= pt.o) p = x; });
      var vs = p.querySelector(".ew-br-vs"), left = pt.o - (+p.dataset.o || 0) + (vs ? vs.textContent.length + 1 : 0);
      var w = document.createTreeWalker(p, NodeFilter.SHOW_ALL), n;
      while ((n = w.nextNode())) {
        if (n.nodeName === "BR") { if (!left) { var q = Array.prototype.indexOf.call(n.parentNode.childNodes, n); return [n.parentNode, q]; } left--; }
        else if (n.nodeType === 3) { if (left <= n.data.length) return [n, left]; left -= n.data.length; }
      }
      return [p, p.childNodes.length];
    }
    function brSelect(a, b) {
      var x = brDom(a), y = brDom(b || a);
      if (!x || !y) return;
      var r = document.createRange(); r.setStart(x[0], x[1]); r.setEnd(y[0], y[1]);
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    function brCopy(list) { return list.map(function (v) { return v.cut ? v : { ch: v.ch, vs: v.vs, whole: v.whole, cs: v.cs.map(function (x) { return { c: x.c, f: x.f }; }) }; }); }
    function brChanged(a, b) {
      cur.mine = Promise.resolve(cur.list);
      cur.stored = true;
      brPaint();
      if (a) brSelect(a, b);
      var c = cur;
      clearTimeout(c.timer); c.dirty = true;
      c.timer = setTimeout(function () { brSave(c); }, 800);
    }
    function brSave(c) {
      clearTimeout(c.timer);
      if (!c.dirty) return Promise.resolve();
      c.dirty = false;
      var text = brWrite(c), folder = saveFolder();
      brSaved[scriptureKey(c.raw)] = text;
      return fetch("/scriptures?folder=" + encodeURIComponent(folder), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference: c.raw, text: text, folder: folder }) })
        .then(function (r) { if (!r.ok) throw 0; scripturesFile = null; })
        .catch(function () { c.dirty = true; if (cur === c) popTitle.textContent = c.shown + " (could not save)"; });
    }
    function brEdit(fn) {
      var before = brCopy(cur.list), at = fn();
      if (!at) { cur.list = before; return; }
      (cur.undo = cur.undo || []).push(before);
      brChanged(at[0], at[1]);
    }
    // The [annotation] around offset o, as [start, end].
    function brNoteAt(cs, o) {
      var s = brText(cs), re = new RegExp(BR_NOTE, "g"), m;
      while ((m = re.exec(s)) && m.index < o) if (o < re.lastIndex) return [m.index, re.lastIndex];
      return null;
    }
    function brPut(cs, o, n, str, f) { cs.splice.apply(cs, [o, n].concat(str.split("").map(function (c) { return { c: c, f: f || "" }; }))); }
    function brCore(cs) {  // where the verse's own words start and end, inside any "..."
      var s = brText(cs), a = /^(?:\.{2,}|…)\s*/.exec(s), b = /\s*(?:\.{2,}|…)$/.exec(s);
      return [a ? a[0].length : 0, b ? b.index : s.length];
    }
    function brDelete(sel, dir) {
      var L = cur.list, a = sel.a, b = sel.b, v = L[a.i];
      if (sel.none) {
        if (v.cut) return null;
        var k = dir < 0 ? a.o - 1 : a.o, x = v.cs[k];
        if (!x) return null;
        if (x.c === "\n" || x.c === PARA) { brPut(v.cs, k, 1, " "); return [{ i: a.i, o: dir < 0 ? k : k + 1 }]; }
        var nt = brNoteAt(v.cs, dir < 0 ? k : k + 1);
        if (!nt || x.c === "[" || x.c === "]") {  // Backspace just after "]" or Delete just before "[" removes an empty one
          nt = brNoteAt(v.cs, dir < 0 ? a.o - 1 : a.o + 1);
          if (nt && nt[1] - nt[0] === 2) { var sp = (v.cs[nt[0] - 1] || {}).c === " " ? 1 : 0; brPut(v.cs, nt[0] - sp, 2 + sp, ""); return [{ i: a.i, o: nt[0] - sp }]; }
          return null;
        }
        brPut(v.cs, k, 1, ""); return [{ i: a.i, o: k }];
      }
      if (a.i === b.i && !v.cut) {
        var n1 = brNoteAt(v.cs, a.o + 1);
        if (n1 && a.o === n1[0] && b.o === n1[1]) { var g = (v.cs[a.o - 1] || {}).c === " " ? 1 : 0; brPut(v.cs, a.o - g, b.o - a.o + g, ""); return [{ i: a.i, o: a.o - g }]; }
        if (n1 && a.o > n1[0] && b.o < n1[1] && !/[\[\]]/.test(brText(v.cs.slice(a.o, b.o)).replace(new RegExp(BR_NOTE, "g"), ""))) { brPut(v.cs, a.o, b.o - a.o, ""); return [{ i: a.i, o: a.o }]; }
      }
      var plan = [];
      for (var i = a.i; i <= b.i; i++) {
        var w = L[i];
        if (w.cut) continue;
        var core = brCore(w.cs), s = brText(w.cs), from = i === a.i ? a.o : 0, to = i === b.i ? b.o : s.length;
        if (from === to) continue;
        var head = !s.slice(core[0], Math.max(core[0], from)).trim(), end = !s.slice(Math.min(to, core[1]), core[1]).trim();
        if (!head && !end) return null;  // not from the middle of a verse
        plan.push({ i: i, head: head, end: end, from: from, to: to });
      }
      if (!plan.length) return null;
      var left = L.filter(function (w) { return !w.cut; }).length - plan.filter(function (p) { return p.head && p.end; }).length;
      if (left < 1) return null;
      var at = null;
      plan.forEach(function (p) {
        var w = L[p.i];
        if (p.head && p.end) { L[p.i] = { cut: true, ch: w.ch }; return; }
        if (p.head) { w.cs = brTidy(brChars(DOTS + " ").concat([{ c: " ", f: "" }], brTidy(w.cs.slice(p.to)))); at = { i: p.i, o: 4 }; }
        else { w.cs = brTidy(w.cs.slice(0, p.from)).concat([{ c: " ", f: "" }], brChars(DOTS)); at = { i: p.i, o: w.cs.length }; }
      });
      return [at];
    }
    function brType(sel, str) {
      var v = cur.list[sel.a.i], o = sel.a.o;
      if (v.cut || sel.a.i !== sel.b.i) return null;
      var nt = brNoteAt(v.cs, o);
      if (nt && sel.b.o < nt[1]) {
        if (str === "]") { brSelect({ i: sel.a.i, o: nt[1] }); return null; }
        str = str.replace(/[\[\]\n]/g, "");
        if (!str) return null;
        brPut(v.cs, o, sel.b.o - o, str); return [{ i: sel.a.i, o: o + str.length }];
      }
      if (str !== "[" || !sel.none) return null;
      var pre = o && !/\s/.test(v.cs[o - 1].c) ? " " : "", post = v.cs[o] && /\w/.test(v.cs[o].c) ? " " : "";
      brPut(v.cs, o, 0, pre + "[]" + post);
      return [{ i: sel.a.i, o: o + pre.length + 1 }];
    }
    function brBreak(sel, ch) {
      var v = cur.list[sel.a.i], o = sel.a.o;
      if (v.cut || !sel.none || brNoteAt(v.cs, o)) return null;
      var a = o, b = o;
      while (a > 0 && v.cs[a - 1].c === " ") a--;
      while (b < v.cs.length && v.cs[b].c === " ") b++;
      if (!a || b === v.cs.length) return null;
      if (/\s/.test(v.cs[a - 1].c)) a--; else if (/\s/.test(v.cs[b].c)) b++;
      brPut(v.cs, a, b - a, ch);
      return [{ i: sel.a.i, o: a + 1 }];
    }
    function brStyle(sel, t) {
      if (sel.none) return null;
      var all = [];
      for (var i = sel.a.i; i <= sel.b.i; i++) {
        var v = cur.list[i];
        if (!v.cut) all = all.concat(v.cs.slice(i === sel.a.i ? sel.a.o : 0, i === sel.b.i ? sel.b.o : v.cs.length));
      }
      all = all.filter(function (x) { return x.c !== "\n" && x.c !== PARA; });
      if (!all.length) return null;
      var off = all.every(function (x) { return x.c === " " || x.f.indexOf(t) >= 0; });
      all.forEach(function (x) { x.f = (x.f.replace(t, "") + (off ? "" : t)).split("").sort().join(""); });
      return [sel.a, sel.b];
    }
    popBody.addEventListener("beforeinput", function (ev) {
      ev.preventDefault();
      var sel = brCanEdit() && brSel(), t = ev.inputType;
      if (!sel) return;
      if (/^delete/.test(t)) brEdit(function () { return brDelete(sel, /Backward/.test(t) ? -1 : 1); });
      else if (t === "insertParagraph") brEdit(function () { return brBreak(sel, PARA); });
      else if (t === "insertLineBreak") brEdit(function () { return brBreak(sel, "\n"); });
      else if (t === "insertText" || t === "insertFromPaste") brEdit(function () { return brType(sel, ev.data || (ev.dataTransfer ? ev.dataTransfer.getData("text/plain") : "")); });
    });
    window.addEventListener("keydown", function (ev) {
      if (cur && ev.target === popTitle && cur.typing) { ev.stopImmediatePropagation(); brTyped(ev); return; }
      if (!cur || !popBody.contains(ev.target) || !brCanEdit() || ev.key === "Escape") return;
      ev.stopPropagation();  // the page's own editing keys stay out of the pop-up
      var k = ev.key.toLowerCase(), sel = brSel();
      if (ev.key === "Enter" && sel) { ev.preventDefault(); brEdit(function () { return brBreak(sel, ev.shiftKey ? "\n" : PARA); }); return; }
      if (!(ev.metaKey || ev.ctrlKey)) return;
      if (k === "z" && cur.undo && cur.undo.length) { ev.preventDefault(); cur.list = cur.undo.pop(); brChanged(); }
      else if (/^[biu]$/.test(k) && sel) { ev.preventDefault(); brEdit(function () { return brStyle(sel, k); }); }
    }, true);
    // ---- GEN-038: the full chapter around the reference ----
    var popPrev = pop.querySelector(".ew-br-prev"), popNext = pop.querySelector(".ew-br-next");
    function brStep(x, dir) {  // the chapter before or after, crossing into the next book
      var i = bookIndex(x.book), ch = x.ch + dir;
      if (ch < 1) { if (i <= 0) return null; i--; ch = chCount(BOOKS[i][1]); }
      else if (ch > chCount(x.book)) { if (i >= BOOKS.length - 1) return null; i++; ch = 1; }
      return { book: BOOKS[i][1], ch: ch };
    }
    function brDrawHead() {
      var x = cur.ctx;
      pop.classList.toggle("ew-br-wide", !!x);
      popTitle.textContent = x ? bookByNum(x.book)[0] + " " + x.ch : cur.shown;
      popPrev.hidden = !x || !brStep(x, -1);
      popNext.hidden = !x || !brStep(x, 1);
      brDrawModify();
    }
    function brContext(c) {
      var x = c.ctx, first = c.pick && c.pick.first;
      var ranges = first ? (first.book === x.book ? [{ ch: first.ch, from: first.vs, to: first.vs }] : []) : x.book === c.ref.book ? brRanges(c.ref, c.raw) : [];
      ranges = ranges.filter(function (r) { return r.ch === x.ch; });
      return brFreshList([{ ch: x.ch, from: 1, to: 999 }], { book: x.book }, c.tr).then(function (list) {
        list.forEach(function (v) { v.hit = ranges.some(function (r) { return v.vs >= r.from && v.vs <= r.to; }); });
        return list;
      });
    }
    function brCentre() {
      var hits = popBody.querySelectorAll(".ew-br-hit");
      popBody.scrollTop = 0;
      if (!hits.length) return;
      var top = hits[0].getBoundingClientRect().top - popBody.getBoundingClientRect().top, h = hits[hits.length - 1].getBoundingClientRect().bottom - hits[0].getBoundingClientRect().top;
      popBody.scrollTop = top - Math.max(4, (popBody.clientHeight - h) / 2);
    }
    function brShow(x) { brSave(cur); cur.ctx = x; if (!x) cur.pick = null; brDraw(); brPlace(); }
    pop.querySelector(".ew-br-ctx").onclick = function () { brShow(cur.ctx ? null : { book: cur.ref.book, ch: cur.ref.ch1 }); };
    popPrev.onclick = function () { brShow(brStep(cur.ctx, -1)); };
    popNext.onclick = function () { brShow(brStep(cur.ctx, 1)); };

    // ---- GEN-039: modifying the reference in Develop, by picking verses or by typing over the title ----
    var popMod = pop.querySelector(".ew-br-mod"), popMsg = pop.querySelector(".ew-br-msg");
    // The stored link behind the pop-up, when this page is open in the editor and can save it.
    function brSource(c) {
      if (!canEditVerses() || window.parent === window || typeof window.readBreaks !== "function") return null;
      var a = c.link, box = a.closest("#ew-info-modal");
      if (box) {  // a copy in an Information box: find its original on the page
        var host = box._srcHost, f = a.closest(".bit") && a.closest(".bit").querySelector(".fn[data-fn]");
        var orig = host && f && host.querySelector('.fn[data-fn="' + f.getAttribute("data-fn") + '"]');
        a = orig && orig._ewShown ? orig._ewShown._ewFor : null;
      }
      return a && a.isConnected && a.matches("a.ref") && a.closest(".col-text[data-field='text']") ? a : null;
    }
    function brDrawModify() {
      var can = !!brSource(cur) && !brYv(cur.tr);  // BIL-088: verses are picked from the editable list, which a YouVersion text has not
      popMod.hidden = !can;
      popMod.parentNode.hidden = false;
      popTitle.classList.toggle("ew-br-editable", can && !cur.ctx);
      pop.classList.toggle("ew-br-picking", !!cur.pick);
      popMsg.hidden = !cur.pick;
      if (cur.pick) popMsg.textContent = cur.pick.first ? "Click on the last verse" : "Click on the first verse";
    }
    popMod.onclick = function () {
      if (cur.pick) { brShow(null); return; }
      cur.pick = {};
      brShow(cur.ctx || { book: cur.ref.book, ch: cur.ref.ch1 });
    };
    popBody.addEventListener("click", function (ev) {
      var p = cur && cur.pick && ev.target.closest("p[data-vs]");
      if (!p) return;
      var at = { book: cur.ctx.book, ch: +p.dataset.ch, vs: +p.dataset.vs }, first = cur.pick.first;
      if (!first || first.book !== at.book) {
        cur.pick.first = at;
        cur.list.forEach(function (v) { v.hit = v.vs === at.vs; });
        brPaint(); brDrawModify();
        return;
      }
      var pair = [first, at].sort(function (x, y) { return x.ch - y.ch || x.vs - y.vs; });
      brModify(refLabel({ name: bookByNum(at.book)[0], ch1: pair[0].ch, vs1: pair[0].vs, ch2: pair[1].ch, vs2: pair[1].vs, tr: cur.ref.tr }));
    });
    popTitle.onclick = function () {
      if (!cur || cur.ctx || cur.typing || cur.busy || !brSource(cur)) return;
      cur.typing = true; cur.pinned = true;
      popTitle.textContent = cur.shown;
      popTitle.contentEditable = "true";
      popTitle.focus();
      getSelection().selectAllChildren(popTitle);
    };
    function brStopTyping() {
      if (cur) cur.typing = false;
      popTitle.contentEditable = "false";
      popTitle.classList.remove("ew-br-bad");
      if (cur) brDrawHead();
    }
    function brCommit(leaving) {
      var text = popTitle.textContent.replace(/\s+/g, " ").trim(), label = brLabel(text, cur.ref.tr);
      if (text === cur.shown || (leaving && !label)) { brStopTyping(); return; }
      if (!label) { popTitle.classList.add("ew-br-bad"); return; }
      brStopTyping();
      brModify(label);
    }
    function brTyped(ev) {
      if (ev.key === "Enter") { ev.preventDefault(); brCommit(false); }
      else if (ev.key === "Escape") { ev.preventDefault(); brStopTyping(); }
    }
    popTitle.addEventListener("blur", function () { if (cur && cur.typing) brCommit(true); });
    popTitle.addEventListener("paste", function (ev) { ev.preventDefault(); document.execCommand("insertText", false, ev.clipboardData.getData("text/plain")); });
    // A typed reference in the stored form, or "" when it is not one.
    function brLabel(text, tr) {
      var re = new RegExp("^(?:" + BR_FIND.source + ")(?:\\s+([A-Z]{2,4}))?$", "i"), m = re.exec(text);
      if (!m || (m[6] && !trAfterRef(m[6]))) return "";
      var body = m[6] ? text.slice(0, -m[6].length).trim() : text, ref = parseRef(body);
      if (!ref || ref.ch1 < 1 || ref.ch2 < ref.ch1 || ref.ch2 > chCount(ref.book) || (ref.ch1 === ref.ch2 && ref.vs2 < ref.vs1)) return "";
      return brWrittenLabel(body, m[1], ref, m[6] || tr);
    }
    function brWrittenLabel(body, book, ref, tr) {
      var s = body.indexOf(",") >= 0 ? ref.name + " " + body.slice(book.length).replace(/^\.?\s*/, "").replace(/[–—]/g, "-") : refShown(ref);
      return s + (tr ? " " + tr : "");
    }
    // The new reference's verses, with the earlier edits to any of them kept.
    function brKeep(old, from, to, fresh) {
      var key = function (v) { return v.ch * 1000 + v.vs; }, was = {}, now = {}, had = brRanges(old.ref, old.raw);
      var real = from.filter(function (v) { return !v.cut; });
      if (!real.length || (real[0].whole && !(had.length === 1 && had[0].from === had[0].to))) return null;
      real.forEach(function (v) { was[key(v)] = v; });
      to.forEach(function (v) { if (!v.cut) now[key(v)] = v; });
      var kept = fresh.filter(function (v) { return was[key(v)]; }).map(key);
      if (!kept.length) return null;
      var lo = Math.min.apply(null, kept), hi = Math.max.apply(null, kept);
      return fresh.map(function (v) {
        var k = key(v);
        if (was[k]) return { ch: v.ch, vs: v.vs, cs: was[k].cs };
        if (k > lo && k < hi && had.some(function (r) { return r.ch === v.ch && v.vs >= r.from && v.vs <= r.to; })) return { cut: true, ch: v.ch };  // left out before
        return now[k] || v;
      });
    }
    // Both references have edits for the same verses: show both and ask which to use. Closing the pop-up cancels.
    function brChoose(old, label, lists) {
      return new Promise(function (done) {
        if (cur !== old) return;
        var names = [label, old.shown].map(escTxt);
        popAsk.hidden = popVer.hidden = popMod.parentNode.hidden = true;
        popTitle.classList.remove("ew-br-editable");
        popMsg.hidden = false;
        popMsg.innerHTML = "<span>" + names[0] + " already has saved edits. Which edits should be used?</span>" +
          names.map(function (n, i) { return '<button type="button" class="ew-br-btn" data-pick="' + i + '">' + n + "</button>"; }).join("");
        popBody.innerHTML = lists.map(function (l, i) { return "<p><b>Edits from " + names[i] + "</b></p>" + l.map(brRow).join(""); }).join("<br>");
        popMsg.onclick = function (ev) {
          var i = ev.target.getAttribute("data-pick");
          if (i === null || cur !== old) return;
          popMsg.onclick = null;
          done(lists[+i]);
        };
        brPlace();
      });
    }
    function brModify(label) {
      var old = cur, a = brSource(old), ref = brParse(label);
      if (!a || !ref || old.busy) return;
      if (label === old.ref.label) { if (old.ctx) brShow(null); return; }
      var saved = brSave(old);
      brVerses(old);
      var own = ref.tr || "NKJV", same = ref.book === old.ref.book && own === (old.ref.tr || "NKJV");
      var c = { raw: label, link: a, anchor: old.anchor, ref: ref, tr: ref.tr || old.ref.tr || isExtraBook(ref.book) ? brDefault(ref) : old.tr, pinned: true, shown: refShown(ref) };
      old.ctx = old.pick = null;
      brDrawHead();
      popBody.textContent = "Opening…"; popBody.contentEditable = "false";
      old.turn = {}; old.busy = true;  // the change is saved even if the pop-up is closed meanwhile
      var mine = saved.then(brSavedLoad).then(function () { brVerses(c); return c.mine; });
      Promise.all([old.mine, mine, brFreshList(brRanges(ref, label), ref, own)]).then(function (r) {
        if (!r[2].length) throw 0;
        var list = same && old.stored ? brKeep(old, r[0], r[1], r[2]) : null;
        var text = function (l) { return brWrite({ raw: label, list: l }); };
        // An entry already saved for the new reference may be used elsewhere, so ask before replacing it.
        if (list && brSaved[scriptureKey(label)]) list = text(list) === text(r[1]) ? null : brChoose(old, label, [r[1], list]);
        return Promise.resolve(list).then(function (l) { return [r[1], l === r[1] ? null : l]; });
      }).then(function (r) {
        var list = r[1];
        if (list) {
          var before = brWrite({ raw: label, list: r[0] });
          c.head = c.head || String(old.head || "").replace(new RegExp("^(?:" + BR_FIND.source + ")", "i"), label);
          c.list = list; c.mine = Promise.resolve(list); c.stored = true;
          c.dirty = brWrite({ raw: label, list: list }) !== before;
        }
        return brSave(c).then(function () {
          var cls = old.anchor.className, isRef = !!parseChapter(a.textContent);
          var bit = old.anchor.closest("#ew-info-modal .bit");
          if (bit) bit.querySelectorAll("[data-br],a.ref").forEach(function (e) {  // the box copies itself back to the page when it closes
            var at = e.matches("a.ref") ? "data-ref" : "data-br";
            if (e.getAttribute(at) !== old.raw) return;
            e.setAttribute(at, label);
            if (at === "data-ref" ? isRef : e.matches(".ew-refinl-ref")) e.textContent = label;
          });
          window.ewFootnotes.brChange(a, label, isRef);
          if (!old.anchor.isConnected) {
            var all = Array.prototype.filter.call(document.querySelectorAll("[data-br]"), function (e) { return e._ewFor === a; });
            c.anchor = all.filter(function (e) { return e.className === cls; })[0] || all[0] || a;
          }
          if (cur !== old) return;
          cur = c;
          brDraw(); brPlace();
        });
      }).catch(function () {
        old.busy = false;
        if (cur !== old) return;
        brDraw();
        popTitle.textContent = old.shown + " (could not find " + label + ")";
      });
    }
    function brClose() {
      if (cur && cur.typing) brCommit(true);
      if (cur) brSave(cur);
      cur = null;
      pop.hidden = true;
    }
    function brTarget(t, hover) {
      if (!t || !t.closest || t.closest("#ew-br-pop")) return null;
      var s = t.closest(".ew-refnum,.ew-refsp,.ew-refinl-ref,a.ref,.ew-nest-ref" + (hover ? "" : ",.ew-refcol-n,.ew-refcol-ref"));
      return s && s.matches("[data-br],a.ref,.ew-nest-ref") ? s : null;
    }
    // GEN-033: hover is for a mouse; a tap opens and keeps the pop-up through the click below.
    document.addEventListener("pointerover", function (ev) {
      if (ev.pointerType !== "mouse" || (cur && cur.pinned) || j707Menu) return;
      var s = brTarget(ev.target, true);
      if (s) brOpen(s, false);
      else if (cur) brClose();
    });
    document.documentElement.addEventListener("pointerleave", function () { if (cur && !cur.pinned) brClose(); });
    document.addEventListener("click", function (ev) {
      var s = brTarget(ev.target, false);
      if (s) { ev.preventDefault(); ev.stopImmediatePropagation(); brOpen(s, true); }
      else if (cur && !pop.contains(ev.target)) brClose();
    }, true);
    window.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" || !cur) return;
      ev.stopPropagation();  // close only this pop-up, not an Information box under it
      brClose();
    }, true);
    document.addEventListener("contextmenu", function () { if (cur && !cur.pinned) brClose(); }, true);
    document.addEventListener("ew-page-swap", brClose);

    // ---- GEN-035: right-click a reference written in the text, then "Bible reference" ----
    var BR_FIND = new RegExp(REF_RE.source + "(?:,\\s*(?:\\d{1,3}\\s*:\\s*)?\\d{1,3}(?:\\s*[-–—]\\s*\\d{1,3})?)*", "gi");
    function brWritten(ev) {
      var t = ev.target, host = t && t.closest && t.closest(".col-text[contenteditable='true']");
      if (!host || host.closest(".col-footnotes") || !host.closest(".para[data-para]")) return null;
      var at = window.ewFootnotes.brCaret(ev), sel = window.getSelection();
      if (sel && !sel.isCollapsed && host.contains(sel.anchorNode) && parseRef(sel.toString())) at = sel.getRangeAt(0);
      if (!at || !host.contains(at.startContainer)) return null;
      var el = at.startContainer.nodeType === 1 ? at.startContainer : at.startContainer.parentNode;
      var box = el.closest(".bit") || host, nodes = [], text = "", pos = -1, n;
      var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while ((n = w.nextNode())) {
        if (n.parentNode.closest(".fn,.ew-refnum,.ew-refsp,.ew-refinl")) { text += "\n"; continue; }
        if (n === at.startContainer) pos = text.length + at.startOffset;
        nodes.push({ n: n, i: text.length });
        text += n.nodeValue;
      }
      if (pos < 0) return null;
      function point(i, end) {
        for (var k = 0; k < nodes.length; k++) {
          var len = nodes[k].n.nodeValue.length, o = i - nodes[k].i;
          if (o >= 0 && (end ? o <= len && o > 0 : o < len)) return [nodes[k].n, o];
        }
      }
      var m;
      BR_FIND.lastIndex = 0;
      while ((m = BR_FIND.exec(text))) {
        var ref = parseRef(m[0]);
        if (!ref) continue;
        var stop = m.index + m[0].length, tr = trAfterRef(text.slice(stop));
        if (tr) stop = text.indexOf(tr, stop) + tr.length;
        if (pos < m.index || pos > stop) continue;
        var label = brWrittenLabel(m[0], m[1], ref, tr);
        var a = point(m.index), b = point(stop, true), range = document.createRange();
        range.setStart(a[0], a[1]);
        range.setEnd(b[0], b[1]);
        return { range: range, ref: label, row: host.closest(".para") };
      }
      return null;
    }
    function brMenu(ev) {
      var found = brWritten(ev);
      if (!found) return [];
      return [{ label: "Bible reference", run: function () {
        var id = "";
        if (!found.row.querySelector(".col-footnotes")) {
          id = window.parent.ewBrColumn ? window.parent.ewBrColumn(found.row.getAttribute("data-para")) : "";
          if (!id) { j707Tell({ type: "j707-status", text: "A Bible reference cannot be added to this row." }); return; }
        }
        window.ewFootnotes.brAdd(found.range, found.ref, id);
      } }];
    }
    brMenuFor = brMenu;

    // GEN-037: [annotations] in quotations typed into the page text show like those in the pop-up. Only the plain text is saved.
    function brPageNotes() {
      var mark = /\[[^\[\]]+\]/, walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = [], n;
      while ((n = walk.nextNode())) if (mark.test(n.data) && n.parentNode.closest(".col-text") && !n.parentNode.closest(".ew-note")) found.push(n);
      found.forEach(function (n) {
        for (var m; (m = mark.exec(n.data));) {
          var mid = n.splitText(m.index), span = document.createElement("span");
          n = mid.splitText(m[0].length);
          span.className = "ew-note";
          mid.parentNode.replaceChild(span, mid);
          span.appendChild(mid);
        }
      });
    }
    document.addEventListener("ew-page-swap", brPageNotes);
    brPageNotes();

    window.ewBibleRefs = { applyFormat: brApplyFormat, open: function (s) { brOpen(s, true); } };
  })();
})();


/* Job 681 Part 3 (Sir, 16 Dec 2026 14:44-14:46): the description pop-up (#ew-text-modal, .ew-term) and the footnote
   pop-up (#ew-chapter.ew-fn-pop) always sit on top of everything, including the menu (#ew-cp-col, z-index 80) and the
   page (z-index 90 when in front), and are centred on the centre of the page content (.page-frame), not the window.
   One shared helper, ewPopCentre(), positions both. Common Code: Romans and 10-Minute Stories alike. */
(function () {
  if (typeof window === "undefined" || window.ewJ681Pops) return;
  window.ewJ681Pops = true;
  var Z = 100000;
  function addCss() {
    if (document.getElementById("ew-j681-pop-css")) return;
    var s = document.createElement("style");
    s.id = "ew-j681-pop-css";
    s.textContent = "#ew-text-modal,#ew-info-modal{z-index:" + Z + "!important}#ew-chapter.ew-fn-pop{z-index:" + (Z + 1) + "!important}#ew-ref-menu{z-index:" + (Z + 10) + "!important}.ew-j707-menu{z-index:" + (Z + 11) + "!important}";
    (document.head || document.documentElement).appendChild(s);
  }
  function pageCentreX() {
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var pf = document.querySelector(".page-frame");
    if (!pf) return { x: vw / 2, vw: vw };
    var r = pf.getBoundingClientRect();
    var l = Math.max(0, r.left), rt = Math.min(vw, r.right);
    if (!(rt - l > 50)) return { x: vw / 2, vw: vw };
    return { x: (l + rt) / 2, vw: vw };
  }
  // Shared helper: returns the left edge (px) that centres a box of width w on the page, kept inside the window.
  function ewPopCentre(w) {
    var p = pageCentreX();
    var left = p.x - w / 2;
    var max = p.vw - w - 8;
    if (left > max) left = max;
    if (left < 8) left = Math.min(8, Math.max(0, (p.vw - w) / 2));
    return left;
  }
  window.ewPopCentre = ewPopCentre;
  function shown(el) {
    return !!(el && !el.hidden && getComputedStyle(el).display !== "none");
  }
  var running = false;
  function tick() {
    var any = false;
    var tm = document.getElementById("ew-text-modal");
    if (tm && tm.classList.contains("open") && shown(tm)) {
      var card = tm.querySelector(".ew-text-card");
      if (card) {
        var vw = document.documentElement.clientWidth || window.innerWidth;
        var cw = card.offsetWidth;
        var dx = Math.round(ewPopCentre(cw) - (vw - cw) / 2);
        var want = dx ? "translateX(" + dx + "px)" : "";
        if (card.style.transform !== want) card.style.transform = want;
      }
      any = true;
    }
    var ch = document.getElementById("ew-chapter");
    if (ch && ch.classList.contains("ew-fn-pop") && shown(ch)) {
      var lw = Math.round(ewPopCentre(ch.offsetWidth)) + "px";
      // Job 688 addition (Sir, 16 Dec 2026 16:05/18:02): the compact footnote box (Romans layout) carries translateX(-50%)
      // from sizeFootnoteList(); with a page-centred left that pushed it half its width too far left. Clear it so the
      // box centres on the content page (.page-frame), not the window, exactly like the large chapter box.
      if (ch.style.getPropertyValue("transform") !== "none") ch.style.setProperty("transform", "none", "important");
      if (ch.style.getPropertyValue("left") !== lw) ch.style.setProperty("left", lw, "important");
      if (ch.style.getPropertyValue("right") !== "auto") ch.style.setProperty("right", "auto", "important");
      any = true;
    }
    if (any) window.requestAnimationFrame(tick);
    else running = false;
  }
  function kick() {
    addCss();
    if (running) return;
    running = true;
    window.requestAnimationFrame(tick);
  }
  function later(ev) {
    if (ev && ev.target && ev.target.closest && ev.target.closest("textarea, input, [contenteditable='true']")) return;
    setTimeout(kick, 0);
    setTimeout(kick, 250);
    setTimeout(kick, 700);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addCss);
  else addCss();
  document.addEventListener("click", later, true);
  document.addEventListener("keyup", later, true);
  window.addEventListener("resize", kick);
})();


/* Job 684 (Sir, 16 Dec 2026 15:02): every Bible ref uses Arial (font-family: Arial, Helvetica, sans-serif): footnote markers and
   numbers (.fn, .fn-mark, superscript .ew-refnum), the Bible reference text (a.ref, inline .ew-refinl), the Bible refs column
   (.col-bibleref / .col-footnotes and the slide column .ew-refcol), and the ref text in the footnote pop-up
   (#ew-chapter .ew-chapter-title). Common Code: Romans and 10-Minute Stories alike. Develop only (Sir, 15:03). */
(function () {
  if (typeof document === "undefined" || document.getElementById("ew-j684-ref-font")) return;
  var A = "Arial, Helvetica, sans-serif";
  var sels = [".fn", ".fn-mark", ".ew-refnum", "a.ref", ".ew-refinl", ".ew-refinl-ref",
    ".col-bibleref", ".col-bibleref *", ".col-footnotes", ".col-footnotes *", ".col-bibleref-head",
    ".ew-refcol", ".ew-refcol *", "#ew-chapter .ew-chapter-title", "#ew-chapter.ew-fn-pop .ew-chapter-title"];
  var s = document.createElement("style");
  s.id = "ew-j684-ref-font";
  s.textContent = sels.map(function (x) { return "html " + x; }).join(",") + "{font-family:" + A + "!important}";
  (document.head || document.documentElement).appendChild(s);
})();


/* Job 685 (Sir, 16 Dec 2026 15:19): every footnote number (sup.ew-refnum, and the stored markers span.fn) stays attached to the
   word before it, so it never wraps onto a line by itself. The Bible refs script puts a normal space in <span class="ew-refsp">
   before each sup.ew-refnum; that space is a line-break opportunity. Here it becomes a no-break space, and a normal space
   directly before a marker becomes a no-break space too. Display only: the ew-refnum/ew-refsp nodes are never saved.
   Common Code and the Builder preview (create-preview): Romans and 10-Minute Stories alike. Develop only. */
(function () {
  if (typeof document === "undefined" || window.ewJ685Glue) return;
  window.ewJ685Glue = true;
  var NB = "\u00a0";
  function fixSpaceSpan(sp) {
    if (sp && sp.nodeType === 1 && sp.classList && sp.classList.contains("ew-refsp") && /[ \t\n]/.test(sp.textContent || "")) {
      sp.textContent = (sp.textContent || "").replace(/[ \t\n]+/g, NB);
    }
  }
  function fixTextBefore(node) {
    if (node && node.nodeType === 3 && /[ \t\n\u00a0]$/.test(node.nodeValue || "") && /[ \t\n]$/.test(node.nodeValue || "")) {
      node.nodeValue = node.nodeValue.replace(/[ \t\n]+$/, NB);
    }
  }
  function glue() {
    var list = document.querySelectorAll("sup.ew-refnum, span.fn"), i;
    for (i = 0; i < list.length; i++) {
      var m = list[i], prev = m.previousSibling;
      if (prev && prev.nodeType === 1 && prev.classList && prev.classList.contains("ew-refsp")) {
        fixSpaceSpan(prev);
        prev = prev.previousSibling;
      }
      fixTextBefore(prev);
      if (m.classList.contains("fn") && m.parentNode && m.parentNode.classList && m.parentNode.classList.contains("fn-keep")) {
        fixTextBefore(m.parentNode.previousSibling);
      }
    }
  }
  var queued = false;
  function soon(ev) {
    if (ev && ev.target && ev.target.closest && ev.target.closest("textarea, input, [contenteditable='true']")) return;
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; try { glue(); } catch (e) {} }, 30);
  }
  function start() {
    glue();
    setTimeout(glue, 300);
    setTimeout(glue, 1200);
    try {
      new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    document.addEventListener("click", soon, true);
    document.addEventListener("ew-page-swap", soon);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.addEventListener("load", soon);
})();

// ---- Job 716 (Sir, 17 Dec 2026): element labels in the Develop view. When the Labels toggle (next to Format) is on,
// every section, heading, row and column shows a label above it: dark orange, Arial, no border, no background.
// All labels are drawn at once (not only those on screen). Labels are CSS ::before text from a data attribute, so
// nothing is added to the page text and nothing is saved.
(function () {
  if (window.__ewJ716) return;
  window.__ewJ716 = true;
  var ATTR = "data-ew-j716";
  function isOn() { try { return localStorage.getItem("ew-j716-labels") === "1"; } catch (e) { return false; } }
  function style() {
    if (document.getElementById("ew-j716-style")) return;
    var st = document.createElement("style");
    st.id = "ew-j716-style";
    st.textContent =
      "html.ew-j716-on [" + ATTR + "]::before{content:attr(" + ATTR + ");display:block;font-family:Arial,Helvetica,sans-serif;" +
      "font-size:12px;font-weight:700;font-style:normal;line-height:1.25;letter-spacing:0;text-transform:none;text-align:left;" +
      "color:#b34700;background:none;border:0;margin:0 0 2px 0;padding:0;pointer-events:none;user-select:none;-webkit-user-select:none}";
    st.textContent +=
      "html.ew-j716-on #ew-contents-pop .ew-cp-reps[" + ATTR + "]{flex-wrap:wrap}" +
      "html.ew-j716-on #ew-contents-pop .ew-cp-reps[" + ATTR + "]::before{flex:0 0 100%;white-space:nowrap}" +
      "html.ew-j716-on #ew-contents-pop label.ew-pop-live[" + ATTR + "]::before{display:block;white-space:nowrap}" + // Job 719
      "html.ew-j716-on .b-node[" + ATTR + "]::before{text-align:center;font-size:11px;margin:0 0 2px 0;white-space:nowrap}";
    (document.head || document.documentElement).appendChild(st);
  }
  function colWord(c) {
    var pic = !!(c.querySelector("img") || c.classList.contains("col-photo")); // Job 716a: any picture (col-pic or ew-pic)
    var t = c.querySelector(".col-text");
    var ti = c.querySelector(".col-title");
    var txt = !!((t && t.textContent.trim()) || (ti && ti.textContent.trim()));
    if (pic && txt) return "Picture text column";
    if (pic) return "Picture column";
    return "Text column";
  }
  function tag() {
    var want = [];
    function add(sel, word) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
        want.push([el, typeof word === "function" ? word(el) : word]);
      });
    }
    add("h2.ew-sec-heading", "Section");
    add("h2.edit-heading[data-heading]", "Heading");
    add(".row-block[data-para]", "Row");
    add(".col[data-col]", colWord);
    add(".ew-refcol", "Bible ref column");
    // Job 719 (Sir, 17 Dec 2026): every field in the contents pop-up gets its label, using the official field
    // name, prefixed Website or Page to show where it is stored (website.json or pages.json).
    var CP = "#ew-contents-pop ";
    add(CP + ".ew-cp-reps", "Website title");
    add(CP + "p.ew-cp-desc.ew-cp-tagline", "Website shortDesc");
    add(CP + "p.ew-cp-desc:not(.ew-cp-tagline)", "Website longDesc");
    add(CP + ".describe-line label.ew-pop-live", "Page live");
    add(CP + ".describe-line > a", "Page title");
    add(CP + ".describe-note", "Page shortDesc");
    // Job 724 (Sir, 18 Dec 2026): section and heading labels inside the contents pop-up.
    add(CP + ".ew-sm-toc .ew-page-toc-tabs > li > .ew-toc-link, " + CP + ".ew-sm-toc .ew-page-toc-tabs > li > .ew-toc-head", "Section tabName");
    add(CP + ".ew-sm-toc .ew-page-toc-headings > li > .ew-toc-link", "Heading name");
    // Job 1407 (Sir, 28 Dec 2026): labels inside the pop-up Page Menu.
    var PCP = "#ew-pagecontent-pop ";
    add(PCP + ".ew-cp-title > a", "Page title");
    add(PCP + ".ew-page-toc-tabs > li > .ew-toc-link, " + PCP + ".ew-page-toc-tabs > li > .ew-toc-head", "Section tabName");
    add(PCP + ".ew-page-toc-headings > li > .ew-toc-link", "Heading name");
    // Job 1093: page header and Scripture Bubbles field labels so Labels works on every page including Scripture Bubbles.
    add("header.top a.site", "Website title");
    add("header.top #page-title", "Page title");
    add("header.top #ew-sec-name", function (el) { return el.textContent.trim() ? "Section tabName" : ""; });
    add("header.top #sb-header-actions .b-seq-btn", "Sequence");
    add(".b-node[data-bubble-kind='home']", "Website title");
    add(".b-node[data-bubble-kind='group']", "Group title");
    add(".b-node[data-bubble-kind='topic']", "Topic title");
    add(".b-node[data-bubble-kind='ref']", "Bible ref");
    add("#b-col1-desc-title", function (el) {
      if (!el.textContent.trim()) return "";
      var k = el.getAttribute("data-desc-kind");
      return k === "home" ? "Website title" : (k === "group" ? "Group title" : "Topic title");
    });
    add("#b-col1-desc-body", function (el) {
      if (!el.textContent.trim() && !el.querySelector("textarea")) return "";
      var k = el.getAttribute("data-desc-kind");
      return k === "home" ? "Website description" : (k === "group" ? "Group description" : "Topic description");
    });
    var keep = [];
    want.forEach(function (w) {
      if (w[1] && w[0].getAttribute(ATTR) !== w[1]) w[0].setAttribute(ATTR, w[1]);
      keep.push(w[0]);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[" + ATTR + "]"), function (el) {
      if (keep.indexOf(el) < 0) el.removeAttribute(ATTR);
    });
  }
  var obs = null, timer = null;
  function apply() {
    var on = isOn();
    document.documentElement.classList.toggle("ew-j716-on", on);
    if (on) {
      style();
      tag();
      if (!obs && window.MutationObserver && document.body) {
        obs = new MutationObserver(function () {
          clearTimeout(timer);
          timer = setTimeout(function () { if (isOn()) tag(); }, 150);
        });
        obs.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
    } else if (obs) {
      obs.disconnect();
      obs = null;
    }
  }
  window.addEventListener("message", function (ev) {
    var m = ev.data;
    if (m && m.type === "ew-j716-labels") {
      apply();
      Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (fr) {
        try { if (fr.contentWindow) fr.contentWindow.postMessage(m, "*"); } catch (e) {}
      });
    }
  });
  window.addEventListener("storage", function (ev) { if (ev.key === "ew-j716-labels") apply(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();
  setTimeout(apply, 600);
})();
// ---- end Job 716 ----

// ---- Job 720 (Sir, 17 Dec 2026): the website long description (website.json longDesc, Builder state.description) shown in the
// contents pop-up is edited in place in the Develop view by a single click (Job 720a, Sir 10:20: same as the short description). Enter or clicking away saves, Shift+Enter starts a new
// line (each line is saved as one description bit), Escape puts back the old text. Develop view only (html carries data-ew-site-tagline).
(function () {
  if (window.__ewJ720) return;
  window.__ewJ720 = true;
  var de = document.documentElement;
  if (!de.hasAttribute("data-ew-site-tagline")) return;
  if (de.classList.contains("ew-view-only")) return;
  var _ob = String(location.pathname || "").split("/").filter(Boolean)[0] || "";
  if (_ob === "test" || _ob === "live") return;
  try { if (window.parent && window.parent !== window) { var _pb = String(window.parent.location.pathname || "").split("/").filter(Boolean)[0] || ""; if (_pb === "test" || _pb === "live") return; } } catch (e) {}
  var _cm = String(document.cookie || "").match(/(?:^|;\s*)ew-env=([^;]+)/);
  if (_cm && (_cm[1] === "test" || _cm[1] === "live")) return;
  var SEL = "#ew-contents-pop p.ew-cp-desc:not(.ew-cp-tagline)";
  var cur = null, before = "", cancel = false;
  function fld(n) { return n && n.closest ? n.closest(SEL) : null; }
  function tell(msg) { try { window.parent.postMessage(msg, "*"); } catch (e) {} }
  function txt(el) { return String(el.innerText || "").replace(/\r/g, "").replace(/\s+$/, ""); }
  function style() {
    if (document.getElementById("ew-j720-style")) return;
    var st = document.createElement("style");
    st.id = "ew-j720-style";
    st.textContent = SEL + ".ew-j720-editing{outline:2px dashed #d08a00;outline-offset:2px;cursor:text}";
    (document.head || de).appendChild(st);
  }
  function start(el) {
    if (cur === el) return;
    style();
    cur = el; before = txt(el); cancel = false;
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "true");
    el.classList.add("ew-j720-editing");
    el.focus();
  }
  function finish(el) {
    if (cur !== el) return;
    cur = null;
    el.removeAttribute("contenteditable");
    el.classList.remove("ew-j720-editing");
    if (cancel) { el.textContent = before; return; }
    var t = txt(el);
    if (t === before) return;
    de.setAttribute("data-ew-site-long", t.replace(/\s+/g, " ").trim());
    if (de.hasAttribute("data-ew-site-desc")) de.setAttribute("data-ew-site-desc", t.replace(/\s+/g, " ").trim());
    tell({ type: "j720-site-desc", text: t, leave: true });
  }
  document.addEventListener("click", function (ev) { // Job 720a: one click goes straight into editing
    var el = fld(ev.target);
    if (el) start(el);
  }, true);
  document.addEventListener("keydown", function (ev) {
    var el = fld(ev.target);
    if (!el || el !== cur) return;
    if (ev.key === "Escape") { ev.preventDefault(); cancel = true; el.blur(); }
    else if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); el.blur(); }
    else if (ev.key === "Enter" && ev.shiftKey) { ev.preventDefault(); document.execCommand("insertLineBreak"); }
    ev.stopPropagation();
  }, true);
  document.addEventListener("paste", function (ev) {
    var el = fld(ev.target);
    if (!el || el !== cur) return;
    ev.preventDefault();
    var t = (ev.clipboardData || window.clipboardData).getData("text/plain") || "";
    document.execCommand("insertText", false, t);
  }, true);
  document.addEventListener("focusout", function (ev) {
    var el = fld(ev.target);
    if (el) finish(el);
  }, true);
  // Job 720: a pop-up title tells the writer how to edit
  if (window.MutationObserver) new MutationObserver(function () {
    var el = document.querySelector(SEL);
    if (el && !el.title) el.title = "Website description (longDesc): click to edit, Enter or click away saves, Escape cancels";
  }).observe(de, { subtree: true, childList: true });
})();
// ---- end Job 720 ----

/* Job 883: Shared YouTube chapter-seeking & active-chapter highlighting (inert on pages without .ew-yt-wrap iframe). */
(function(){
  if (window.__ewYtChaptersBound) return;
  window.__ewYtChaptersBound = true;
  function init(){
    var iframe = document.querySelector('.ew-yt-wrap iframe');
    if (!iframe) return;
    var src = iframe.getAttribute('src') || '';
    var m = src.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})/);
    if (!m) return;
    var videoId = m[1];
    if (!iframe.id) iframe.id = 'ew-yt-player-' + videoId;
    var links = [];
    document.querySelectorAll('a[href]').forEach(function(a){
      var h = a.getAttribute('href') || '';
      var hm = h.match(/youtube\.com\/watch\?[^#]*v=([A-Za-z0-9_-]{11})[^#]*[&?]t=(\d+)s?/);
      if (hm && hm[1] === videoId) {
        links.push({ el: a, sec: parseInt(hm[2], 10) || 0 });
      }
    });
    if (!links.length) return;
    links.sort(function(a, b){ return a.sec - b.sec; });
    var player = null, ready = false, pendingSeek = null, timer = null;
    function setActive(sec){
      var active = null;
      for (var i = 0; i < links.length; i++){
        if (sec >= links[i].sec) active = links[i];
      }
      for (var j = 0; j < links.length; j++){
        var node = links[j].el;
        if (links[j] === active) {
          node.style.fontWeight = '700';
          node.setAttribute('aria-current', 'true');
        } else {
          node.style.fontWeight = '';
          node.removeAttribute('aria-current');
        }
      }
    }
    function startPoll(){
      if (timer) return;
      timer = setInterval(function(){
        if (!player || !ready || typeof player.getCurrentTime !== 'function') return;
        try { setActive(player.getCurrentTime()); } catch(e) {}
      }, 1000);
    }
    function stopPoll(){
      if (timer) { clearInterval(timer); timer = null; }
    }
    function bindPlayer(){
      if (player || !window.YT || !window.YT.Player) return;
      try {
        player = new window.YT.Player(iframe.id, {
          events: {
            onReady: function(){
              ready = true;
              if (pendingSeek !== null) {
                try { player.seekTo(pendingSeek, true); player.playVideo(); setActive(pendingSeek); } catch(e) {}
                pendingSeek = null;
              }
            },
            onStateChange: function(ev){
              if (window.YT && window.YT.PlayerState && ev.data === window.YT.PlayerState.PLAYING) startPoll();
              else stopPoll();
            }
          }
        });
      } catch(e) {}
    }
    links.forEach(function(item){
      item.el.addEventListener('click', function(ev){
        if (player && ready && typeof player.seekTo === 'function') {
          ev.preventDefault();
          try {
            player.seekTo(item.sec, true);
            player.playVideo();
            setActive(item.sec);
            iframe.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch(e) {
            window.location.href = item.el.href;
          }
        } else if (window.YT && window.YT.Player) {
          ev.preventDefault();
          pendingSeek = item.sec;
          bindPlayer();
          iframe.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });
    if (window.YT && window.YT.Player) {
      bindPlayer();
    } else {
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function(){
        if (typeof prev === 'function') { try { prev(); } catch(e) {} }
        bindPlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  if (typeof document !== "undefined" && !document.getElementById("ew-10ms-hide-nkjv")) {
    var is10msDoc = false;
    try {
      var p = String((location && location.pathname) || "");
      var t = String(document.title || "");
      is10msDoc = /10[- ]minute[- ]stories|ten[- ]minute[- ]stories/i.test(p + " " + t);
    } catch (e) {}
    if (is10msDoc) {
      var st10 = document.createElement("style");
      st10.id = "ew-10ms-hide-nkjv";
      st10.textContent = "html body #ew-chapter.ew-fn-pop .ew-versions-btn, html body #ew-chapter.ew-fn-pop .ew-rb-tr, html body #ew-chapter.ew-fn-pop .ew-ver-now, html body #ew-chapter.ew-refbox .ew-versions-btn, html body #ew-chapter.ew-refbox .ew-rb-tr, html body #ew-chapter.ew-refbox .ew-ver-now, html body #ew-chapter .ew-rb-tr, html body #ew-chapter .ew-ch-tr, html body #ew-chapter .ew-tr-pick, html body #ew-chapter .ew-versions-btn, html body #ew-chapter .ew-ver-now, html body .ew-fn-pop .ew-rb-tr, html body .ew-fn-pop .ew-versions-btn, html body .ew-fn-pop .ew-ver-now, html body .ew-versions-btn, html body .ew-ver-now, html body .ew-bp-tr-now, html body .ew-bp-nkjv, html body .ew-bp-tr-tag, html body [data-ew-tr-label] { display: none !important; }";
      (document.head || document.documentElement).appendChild(st10);
    }
  }

  if (typeof document !== "undefined" && !document.getElementById("ew-note-popup-css")) {
    var stn = document.createElement("style");
    stn.id = "ew-note-popup-css";
    stn.textContent = ".ew-note, .ew-bp .ew-note, #ew-chapter .ew-note, #ew-chapter strong .ew-note, #ew-chapter b .ew-note, .ew-fn-pop .ew-note, .ew-fn-pop strong .ew-note, .ew-verse-body .ew-note, .ew-verse-body strong .ew-note { color: rgb(110, 110, 110) !important; font-style: normal !important; font-weight: 400 !important; }";
    (document.head || document.documentElement).appendChild(stn);
  }
})();
