// Stacked pop-ups (EW-001, Sir 29 Dec 2026). Any page can use them.
// An element with data-ew-popup="id" opens the .ew-popup with that id above whatever is already open.
// The close button, Escape and a click outside close only the top pop-up.
// With data-ew-swirl, the pop-up shrinks and swirls back into the element that opened it.
(function () {
  var open = [];          // open pop-ups, top one last
  var verseWasOpen = false;

  function verseOpen() {
    var v = document.getElementById("ew-br-pop");
    return !!v && !v.hidden;
  }

  function show(pop, opener) {
    if (open.indexOf(pop) >= 0) return;
    pop._opener = opener;
    pop.style.zIndex = 1000 + open.length;
    open.push(pop);
    pop.hidden = false;
    pop.querySelector(".ew-popup-body").scrollTop = 0;
    pop.querySelector(".ew-popup-card").focus({ preventScroll: true });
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
    moves[0].onfinish = function () {
      done();
      moves.forEach(function (m) { m.cancel(); });
    };
  }

  function closeTop() {
    var pop = open[open.length - 1];
    if (!pop || pop._closing) return;
    function done() {
      pop._closing = false;
      pop.hidden = true;
      open.pop();
      pop._opener.focus({ preventScroll: true });
    }
    if (!pop.hasAttribute("data-ew-swirl")) return done();
    pop._closing = true;
    swirl(pop, done);
  }

  document.querySelectorAll(".ew-popup").forEach(function (pop) {
    var card = pop.querySelector(".ew-popup-card");
    var x = document.createElement("button");
    x.type = "button";
    x.className = "ew-popup-x";
    x.setAttribute("aria-label", "Close");
    x.textContent = "\u00d7";
    card.prepend(x);
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.tabIndex = -1;
    // Bound on the pop-up itself so that iPhones and iPads report taps on the background.
    pop.addEventListener("click", function (ev) {
      if (verseWasOpen || pop !== open[open.length - 1]) return;
      if (ev.target === pop || ev.target === x) closeTop();
    });
  });

  // Runs before bible.js closes its verse pop-up, so that click does not also close the pop-up under it.
  window.addEventListener("click", function () { verseWasOpen = verseOpen(); }, true);

  document.addEventListener("click", function (ev) {
    var opener = ev.target.closest && ev.target.closest("[data-ew-popup]");
    if (!opener) return;
    ev.preventDefault();
    if (!verseWasOpen) show(document.getElementById(opener.getAttribute("data-ew-popup")), opener);
  });

  // bible.js handles Escape first when its verse pop-up is open.
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") closeTop();
  });
})();
