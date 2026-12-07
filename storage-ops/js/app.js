/* app.js — boots Storage Ops: navigation, routes, the clock, badges, share links and the tour */
(function () {
  "use strict";
  const { ICON, fmt } = Kit;
  const S = TWSim, W = S.W;
  S.reset();
  const mark = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 9l9-5 9 5v11H3z"/><path d="M7 20v-7h10v7M7 16h10"/></svg>';
  const crumbsFor = {
    map: (s) => [{ label: "Site map", href: "#/map" }, { label: W.fac[s[1]] ? W.fac[s[1]].name : W.facs[0].name }],
    units: () => [{ label: "Units & rates" }], pricing: () => [{ label: "Pricing" }], ecri: () => [{ label: "Rate increases" }],
    collections: () => [{ label: "Collections" }], access: () => [{ label: "Gate & access" }], rent: () => [{ label: "Rent a unit" }],
    finance: () => [{ label: "Finance" }], about: () => [{ label: "About this prototype" }],
  };
  Kit.boot({
    prefix: "twso", title: "Storage Ops", sub: "Tidewater Self Storage", mark,
    synth: "Simulated · fictional operator",
    nav: [
      { label: "Operate", items: [["#/", ICON.grid, "Portfolio overview"], ["#/map/MLB", ICON.map, "Millbrook", "nMLB"], ["#/map/RVP", ICON.map, "Riverside Pike", "nRVP"], ["#/map/R3C", ICON.map, "Route 3 Commons", "nR3C"], ["#/access", ICON.key, "Gate & access", "nGate"]] },
      { label: "Revenue", items: [["#/units", ICON.box, "Units & rates"], ["#/pricing", ICON.sliders, "Street-rate pricing"], ["#/ecri", ICON.trend, "Rate increases", "nEcri"], ["#/collections", ICON.alert, "Collections", "nColl"], ["#/finance", ICON.dollar, "Finance"]] },
      { label: "Customers", items: [["#/rent", ICON.user, "Rent a unit (tenant view)"]] },
      { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] },
    ],
    home: (v) => renderOverview(v),
    routes: { map: renderMap, units: renderUnits, pricing: renderPricing, ecri: renderEcri, collections: renderCollections, access: renderAccess, rent: renderRent, finance: renderFinance, about: renderAbout },
    crumbs: (s) => !s.length ? [{ label: "Portfolio overview" }] : (crumbsFor[s[0]] || (() => [{ label: s[0] }]))(s),
    foot: `A Stellar Grove prototype. Fictional operator · simulated tenants, rates and money.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: {
      start: S.dateAt(0), perTick: S.STEP, tickMs: 250,
      speeds: [[1, "Live", "20 simulated minutes per second"], [6, "×6", "2 simulated hours per second"], [36, "×36", "12 simulated hours per second"], [144, "×144", "2 simulated days per second"]],
      steps: [[60, "+1h"], [1440, "+1d"]],
      step: (dt) => { /* the kit's clock drives the sim in 5-minute steps */ S.advance(dt); },
      reset: () => S.reset(),
      fmt: (d) => fmt.clock(d), dateFmt: (d) => fmt.day(d),
    },
    status: () => {
      const P = portfolio();
      if (W.today.denied > 3) return ["crit", "Access issues"];
      if (P.delinquent.length / P.occ > 0.06) return ["warn", "Collections"];
      return ["ok", "Normal"];
    },
    badges: () => {
      W.facs.forEach((F) => Kit.badge("n" + F.id, fmt.pct(F.units.filter((u) => u.tenant).length / F.units.length)));
      const P = portfolio();
      Kit.badge("nColl", P.delinquent.length || "", P.delinquent.length ? "badge" : "");
      Kit.badge("nGate", W.today.gate || "");
      const c = candidates().length; Kit.badge("nEcri", c ? c : "", c ? "warn-dot" : "");
    },
    share: { get: () => S.shareState(), set: (st) => { S.restore(st); Kit.Clock.t = W.t; } },
    tour: [
      { hash: "#/", sel: null, title: "A self-storage business, simulated", text: "Tidewater Self Storage is fictional: three facilities, 812 units, every tenant and payment simulated in five-minute steps from a seed. Ninety seconds, nine stops." },
      { hash: "#/", sel: "#clockCard", title: "The clock runs the business", text: "Play, step an hour or a day, or speed up to two simulated days a second. Rentals, move-outs, gate traffic, billing and collections all move with it.", act: () => { Kit.Clock.setSpeed(1); } },
      { hash: "#/map/MLB", sel: "#siteMap", wait: 900, title: "Every unit, live", text: "Millbrook's site plan with every unit to scale. Tenants walk from the keypad to their unit; rentals sweep in, overlocks lock. Drag, zoom and click any unit.", act: () => { Kit.Clock.play(); } },
      { hash: "#/units", sel: "#utab", title: "Where the money is", text: "Occupancy, street vs in-place rent, and how many renters each category turns away because it's full. That last number drives pricing." },
      { hash: "#/pricing/R3C/10x15c", sel: "#prCard", wait: 600, title: "Price to capacity", text: "Each size is an Erlang loss system with elastic demand. Slide the rate, jump to the best one, and apply it: the live sim's demand changes immediately." },
      { hash: "#/ecri", sel: "#ecK", title: "Raise rents, carefully", text: "Long-tenured tenants pay under street. Increases add rent but also move-outs; the model values each tenant's best increase, net of churn and re-renting." },
      { hash: "#/collections", sel: "#coLadder", title: "Collections, step by step", text: "Bills go out on the 1st. Late fee, overlock, pre-lien notice, lien sale: each step happens on schedule, and the overlock sweep locks units across the map." },
      { hash: "#/rent", sel: ".phone", wait: 700, title: "The tenant's side", text: "Pick a size, see your exact unit on the map, sign, get a gate code. It creates a real move-in in the simulation." },
      { hash: "#/about", sel: null, title: "Built on checked research", text: "The pricing and rate-increase models were built in Python first, with truth checks; the JavaScript port is tested against them. Keep playing, or read the research." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  // after boot, keep the kit's clock in step with the sim (the sim owns time; the kit displays it)
  Kit.Clock.t = W.t;
  const origAdvance = Kit.Clock.advance.bind(Kit.Clock);
  Kit.Clock.advance = function (min) { S.advance(min); this.t = W.t; this.emit(); };
})();
