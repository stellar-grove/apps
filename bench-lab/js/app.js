/* app.js — boots Bench Lab */
(function () {
  "use strict";
  const { ICON, fmt } = Kit;
  const L = Lab.L;
  Lab.reset();
  const mark = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/></svg>';
  const crumb = { freezers: (s) => [{ label: "Freezers", href: "#/freezers" }].concat(s[1] ? [{ label: L.fz[s[1]] ? L.fz[s[1]].name : s[1], href: "#/freezers/" + s[1] }] : []).concat(s[2] ? [{ label: "Box" }] : []),
    plate: () => [{ label: "Plate designer" }], run: () => [{ label: "Run monitor" }], results: () => [{ label: "Results" }], design: () => [{ label: "Design calculator" }], plasmid: () => [{ label: "Plasmid map" }], about: () => [{ label: "About" }] };
  Kit.boot({
    prefix: "hbbl", title: "Bench Lab", sub: "Halyard Bio · assay core", mark, synth: "Simulated · fictional lab",
    nav: [
      { label: "Lab", items: [["#/", ICON.grid, "Overview"], ["#/freezers", ICON.snow, "Freezers & samples", "nFz"]] },
      { label: "Assays", items: [["#/plate", ICON.plate, "Plate designer"], ["#/run", ICON.play, "Run monitor", "nRun"], ["#/results", ICON.trend, "Results"], ["#/design", ICON.sliders, "Design calculator"]] },
      { label: "Sequences", items: [["#/plasmid", ICON.dna, "Plasmid map"]] },
      { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] },
    ],
    home: (v) => renderOverview(v),
    routes: { freezers: renderFreezers, plate: renderPlate, run: renderRun, results: renderResults, design: renderDesign, plasmid: renderPlasmid, about: renderAbout },
    crumbs: (s) => !s.length ? [{ label: "Overview" }] : (crumb[s[0]] || (() => [{ label: s[0] }]))(s),
    foot: `A Stellar Grove prototype. Fictional lab · simulated samples, instruments and data.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: { start: Lab.START, perTick: 0.25, tickMs: 250,
      speeds: [[1, "Live", "1 simulated minute per second"], [10, "×10", "10 simulated minutes per second"], [60, "×60", "1 simulated hour per second"], [240, "×240", "4 simulated hours per second"]],
      steps: [[10, "+10m"], [60, "+1h"]], reset: () => Lab.reset(), fmt: (d) => fmt.clock(d) },
    status: () => L.freezers.some((f) => f.alarm) ? ["crit", "Freezer alarm"] : L.runs.some((r) => !r.done) ? ["warn", "Run in progress"] : ["ok", "Normal"],
    badges: () => { const a = L.freezers.filter((f) => f.alarm).length; Kit.badge("nFz", a ? "alarm" : "", a ? "badge" : ""); const r = L.runs.find((x) => !x.done); Kit.badge("nRun", r ? Math.round(Lab.progress(r) * 100) + "%" : "", r ? "warn-dot" : ""); },
    share: { get: () => Lab.shareState(), set: (st) => { Lab.restore(st); } },
    tour: [
      { hash: "#/", sel: null, title: "A lab, simulated", text: "Halyard Bio's assay core is fictional: four freezers, two instruments, thousands of samples, and analysis code checked against the research. Eight stops." },
      { hash: "#/", sel: "#ovFz", title: "Freezers that behave like freezers", text: "Temperatures drift and recover; ultra-lows alarm above −70 °C. Lab members check samples in and out as the clock runs." },
      { hash: "#/freezers/ULT-A", sel: "#fzInside", wait: 600, title: "Drill down to the tube", text: "Freezer, shelf, rack, box, position. Click a box to zoom in; click a tube for its history. Or try the door-open demo and watch the alarm." },
      { hash: "#/plate", sel: "#pdPlate", title: "Design the plate", text: "Eight compounds, ten doses, controls in the edge columns. Paint wells, lay dilution series, or switch on edge evaporation to see QC catch it." },
      { hash: "#/run", sel: "#rnPlate", wait: 600, title: "Watch the reader", text: "The tour has started a run. The read head sweeps row by row; wells fill with colour and points appear on the dose-response chart.", act: () => { if (!L.runs.some((r) => !r.done && r.type === "dose")) Lab.act({ type: "run", run: "dose", name: "Tour screen" }); Kit.Clock.setSpeed(1); Kit.Clock.play(); } },
      { hash: "#/results", sel: "#rsCurves", wait: 900, title: "Curves that fit themselves", text: "Levenberg-Marquardt 4PL fits, EC50s with 95% intervals, Z′ plate QC and an edge-effect check, all with the research's code.", act: () => { Kit.Clock.advance(12); } },
      { hash: "#/design", sel: "#dcK", title: "Plan the next plate", text: "From 300 simulated plates per design: how doses, replicates and placement change EC50 precision. Simulate 40 plates live to see it." },
      { hash: "#/plasmid", sel: "#pmSvg", title: "And the DNA", text: "A plasmid map you can rotate to any feature and read. Thanks for the tour." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  Kit.Clock.t = L.t;
  Kit.Clock.advance = function (min) { Lab.advance(min); this.t = L.t; this.emit(); };
})();
