/* lab.js — Halyard Bio's assay core, simulated: freezers full of samples, temperatures, people checking samples in and
   out, the plate layout, and the plate reader / qPCR runs whose readings are revealed as simulated time passes. */
(function (root) {
  "use strict";
  const K = root.Kit, A = root.Assay, D = root.HB_DATA, C = D.constants;
  const START = new Date(Date.UTC(2026, 11, 1, 8, 30));
  const ROWS = "ABCDEFGH";
  const PEOPLE = ["R. Okafor", "M. Lindqvist", "S. Delacroix", "J. Nakamura", "A. Pemberton", "T. Quintero", "L. Hartwell"];
  const TYPES = [
    { key: "cell", label: "Cell line", color: "var(--c1)", names: ["HEK293-hb", "A549-luc", "HeLa-S3x", "MCF7-gfp", "Jurkat-E6", "U2OS-rfp", "CHO-K1z"] },
    { key: "protein", label: "Protein", color: "var(--c3)", names: ["rhIL-6", "Anti-HB2 mAb", "BSA std", "TNF-α", "GST-HB9", "His-KX4", "Fc-fusion 3"] },
    { key: "dna", label: "DNA / plasmid", color: "var(--c2)", names: ["pHB-12", "pHB-GFP", "pHB-Luc2", "gBlock-17", "pHB-Cas", "Amplicon 4B"] },
    { key: "compound", label: "Compound", color: "var(--c5)", names: C.compounds.map((c) => c[0]) },
    { key: "serum", label: "Serum / plasma", color: "var(--c4)", names: ["Donor pool A", "Donor pool B", "QC serum H", "QC serum L"] },
  ];
  const FREEZERS = [
    { id: "ULT-A", name: "Ultra-low A", set: -80, shelves: 4, racks: 3, boxes: 4, fill: 0.68 },
    { id: "ULT-B", name: "Ultra-low B", set: -80, shelves: 4, racks: 3, boxes: 4, fill: 0.55 },
    { id: "FRZ-C", name: "Freezer C", set: -20, shelves: 3, racks: 3, boxes: 4, fill: 0.6 },
    { id: "LN2-1", name: "LN₂ dewar 1", set: -190, shelves: 2, racks: 3, boxes: 4, fill: 0.5 },
  ];
  const L = {};

  function reset(seed) {
    const rng = K.RNG(seed || D.seed);
    Object.assign(L, { seed: seed || D.seed, rng, t: 0, seq: 0, feed: [], samples: new Map(), freezers: [], runs: [], queue: [], doorOpen: null, edge: false, failCtrl: false, contam: false, actions: [] });
    let sid = 4200;
    FREEZERS.forEach((f) => {
      const F = Object.assign({}, f, { temp: f.set + rng.normal(0, 0.4), hist: [], alarm: false, boxes: [] });
      for (let s = 0; s < f.shelves; s++) for (let r = 0; r < f.racks; r++) for (let b = 0; b < f.boxes; b++) {
        const box = { key: `${f.id}/${s + 1}/${r + 1}/${b + 1}`, shelf: s + 1, rack: r + 1, box: b + 1, label: `${String.fromCharCode(65 + s)}${r + 1}-${b + 1}`, slots: new Array(81).fill(null) };
        const typ = f.id === "FRZ-C" ? rng.pick([TYPES[1], TYPES[3], TYPES[2]]) : f.id === "LN2-1" ? TYPES[0] : rng.pick(TYPES);
        box.type = typ.key;
        const n = Math.round(81 * K.clamp(f.fill + rng.normal(0, 0.15), 0.1, 1));
        for (let i = 0; i < n; i++) {
          const name = rng.pick(typ.names), id = "HB-" + String(sid++).padStart(6, "0");
          const smp = { id, name, type: typ.key, conc: typ.key === "compound" ? "10 mM in DMSO" : typ.key === "protein" ? K.fmt.n(rng.range(0.2, 5), 1) + " mg/mL" : typ.key === "dna" ? K.fmt.n(rng.range(80, 900), 0) + " ng/µL" : typ.key === "cell" ? K.fmt.n(rng.range(1, 9), 1) + "×10⁶ cells/mL" : "neat",
            owner: rng.pick(PEOPLE), created: new Date(START.getTime() - rng.range(5, 900) * 86400000), thaws: rng.int(0, 6), freezer: f.id, box: box.key, slot: i, out: false };
          box.slots[i] = id; L.samples.set(id, smp);
        }
        F.boxes.push(box);
      }
      for (let i = 0; i < 180; i++) F.hist.push(f.set + rng.normal(0, f.set < -100 ? 0.8 : 0.35));
      L.freezers.push(F);
    });
    L.fz = Object.fromEntries(L.freezers.map((f) => [f.id, f]));
    L.plate = defaultLayout();
    L.nextRun = 1;
    // one completed dose-response run from earlier this morning, so Results has something to show
    const r = makeRun("dose", "Morning screen (HB-1xx series)", -95);
    r.done = true; r.revealed = 96;
    L.runs.push(r);
    log("run", `Run complete: ${r.name}`, `Plate ${r.plateId} · Z′ ${r.qc.z.toFixed(2)}`, "ok", -80);
  }

  /* the standard layout from the research: 8 compounds x 10 doses, controls in columns 1 and 12 */
  function defaultLayout() {
    const doses = [...Array(10)].map((_, i) => 100 / Math.pow(3, i));
    const w = {};
    for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) {
      const id = ROWS[r] + (c + 1);
      w[id] = c === 0 ? { role: "pos" } : c === 11 ? { role: "neg" } : { role: "sample", compound: C.compounds[r][0], dose: doses[c - 1] };
    }
    return w;
  }

  function log(type, title, sub, cls = "", tOverride) {
    const e = { seq: ++L.seq, t: tOverride != null ? tOverride : L.t, type, title, sub, cls };
    L.feed.push(e); if (L.feed.length > 300) L.feed.shift();
    return e;
  }

  /* ---------------------------------------------------------------------- runs */
  const RUN_TYPES = {
    dose: { label: "Dose-response (absorbance 450 nm)", minutes: 9, instrument: "Plate reader" },
    growth: { label: "Bacterial growth (OD600, kinetic)", minutes: 18 * 60, instrument: "Plate reader", reads: 37, every: 30 },
    qpcr: { label: "qPCR (40 cycles)", minutes: 64, instrument: "qPCR cycler", cycles: 40 },
  };
  function wellOrder() { const o = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) o.push(ROWS[r] + (c + 1)); return o; }
  function makeRun(type, name, startOffset = 0) {
    const rng = L.rng, T = RUN_TYPES[type];
    const run = { id: "R" + String(L.nextRun++).padStart(3, "0"), plateId: "P-" + (2600 + L.nextRun * 7), type, name, start: L.t + startOffset, minutes: T.minutes, wells: {}, done: false, edge: L.edge, failCtrl: L.failCtrl, contam: L.contam };
    if (type === "dose") {
      const layout = JSON.parse(JSON.stringify(L.plate));
      const comp = Object.fromEntries(C.compounds.map((c) => [c[0], c]));
      wellOrder().forEach((id, i) => {
        const w = layout[id], r = ROWS.indexOf(id[0]), c = Number(id.slice(1)) - 1, edge = run.edge && (r === 0 || r === 7 || c === 0 || c === 11);
        let mean;
        if (w.role === "pos") mean = run.failCtrl ? C.TOP * 0.55 : C.TOP;
        else if (w.role === "neg") mean = C.BOTTOM;
        else if (w.role === "blank") mean = 0.05;
        else { const cc = comp[w.compound]; const dose = edge ? w.dose * (1 + 2 * C.EDGE_EVAP) : w.dose; mean = A.fourPL(dose, C.BOTTOM, C.TOP, Math.log10(cc[1]), cc[2]); }
        let v = mean * Math.exp(rng.normal(0, run.failCtrl && w.role === "pos" ? 0.25 : C.NOISE_CV));
        if (edge) v *= 1 + C.EDGE_EVAP * rng.range(0, 2);
        run.wells[id] = Object.assign({}, w, { value: v, at: (i + 0.5) / 96 * T.minutes });
      });
      run.layout = layout;
      analyse(run);
    } else if (type === "growth") {
      const strains = [["E. coli HB-K12", 0.95], ["E. coli HB-K12 Δtrp", 0.62], ["B. subtilis HB-168", 0.78], ["P. putida HB-2440", 0.55]];
      const times = [...Array(T.reads)].map((_, i) => i * T.every / 60);
      wellOrder().forEach((id) => {
        const r = ROWS.indexOf(id[0]), c = Number(id.slice(1)) - 1, s = strains[Math.floor(c / 3)];
        const blank = r === 7 && c % 3 === 2;
        const rate = s[1] * Math.exp(rng.normal(0, 0.06)), lag = rng.range(1.5, 3.2), k = rng.range(1.0, 1.35);
        const contam = run.contam && id === "D7";
        const od = times.map((t) => blank ? 0.04 + rng.normal(0, 0.002) : contam ? A.growth(t, 0.02, 1.9, 1.6, 0.4) * Math.exp(rng.normal(0, 0.02)) : A.growth(t, 0.02, k, rate, lag) * Math.exp(rng.normal(0, 0.02)));
        run.wells[id] = { role: blank ? "blank" : "sample", strain: s[0], od, times, rate, lag, contam };
      });
      run.times = times;
    } else if (type === "qpcr") {
      const eff = 0.93 + rng.normal(0, 0.01);
      wellOrder().forEach((id) => {
        const r = ROWS.indexOf(id[0]), c = Number(id.slice(1)) - 1;
        let role, n0;
        if (c < 3 && r < 7) { role = "std"; n0 = Math.pow(10, 7 - r); }
        else if (c < 3) { role = "ntc"; n0 = 0; }
        else { role = "unknown"; n0 = Math.pow(10, rng.range(2.2, 6.4)); }
        const fl = [...Array(T.cycles + 1)].map((_, cyc) => (n0 ? A.qpcr(cyc, n0, eff) : 0.02 + 0.0004 * cyc) * (1 + rng.normal(0, 0.004)));
        run.wells[id] = { role, n0, fl, sample: role === "unknown" ? "Sample " + (r * 9 + (c - 2)) : role === "std" ? `Std 10^${7 - r}` : "No template" };
      });
      run.eff = eff;
    }
    return run;
  }
  function analyse(run) {
    const ws = Object.values(run.wells);
    const pos = ws.filter((w) => w.role === "pos").map((w) => w.value), neg = ws.filter((w) => w.role === "neg").map((w) => w.value);
    const fits = {};
    [...new Set(ws.filter((w) => w.role === "sample").map((w) => w.compound))].forEach((cmp) => {
      const pts = ws.filter((w) => w.role === "sample" && w.compound === cmp).sort((a, b) => a.dose - b.dose);
      if (pts.length >= 5) fits[cmp] = Object.assign(A.fit4pl(pts.map((p) => p.dose), pts.map((p) => p.value)), { x: pts.map((p) => p.dose), y: pts.map((p) => p.value) });
    });
    const cv = (a) => { const m = K.mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)) / m; };
    run.qc = { z: pos.length > 1 && neg.length > 1 ? A.zPrime(pos, neg) : NaN, cvPos: cv(pos), cvNeg: cv(neg) };
    run.fits = fits;
  }
  function progress(run) { return K.clamp((L.t - run.start) / run.minutes, 0, 1); }
  function startRun(type, name) {
    const busy = L.runs.find((r) => !r.done && RUN_TYPES[r.type].instrument === RUN_TYPES[type].instrument);
    if (busy) return null;
    const run = makeRun(type, name);
    L.runs.push(run);
    log("run", `Run started: ${name}`, `${RUN_TYPES[type].label} · ${run.plateId} · ${RUN_TYPES[type].instrument}`, "info");
    return run;
  }

  /* ---------------------------------------------------------------------- the clock */
  function step(dt) {
    const rng = L.rng;
    L.t += dt;
    // freezer temperatures: noise, compressor cycling, and the door-open demo
    L.freezers.forEach((F) => {
      const open = L.doorOpen === F.id;
      const target = open ? F.set + 26 : F.set;
      F.temp += (target - F.temp) * (open ? 0.025 : 0.06) * dt + rng.normal(0, F.set < -100 ? 0.12 : 0.05) * Math.sqrt(dt);
      F.hist.push(F.temp); if (F.hist.length > 240) F.hist.shift();
      const was = F.alarm;
      F.alarm = F.temp > F.set + 10;
      if (F.alarm && !was) log("alarm", `Temperature alarm: ${F.name}`, `${F.temp.toFixed(1)} °C (set ${F.set} °C)${open ? " · door open" : ""}`, "crit");
      if (!F.alarm && was) log("alarm", `Recovered: ${F.name}`, `${F.temp.toFixed(1)} °C`, "ok");
    });
    // lab members checking samples out and back in
    const h = new Date(START.getTime() + L.t * 60000).getUTCHours();
    if (h >= 8 && h < 19 && rng.chance(0.045 * dt)) {
      const out = [...L.samples.values()].filter((s) => s.out);
      if (out.length && rng.chance(0.5)) { const s = rng.pick(out); s.out = false; s.thaws++; log("in", `Returned: ${s.name}`, `${s.id} · ${s.owner} → ${L.fz[s.freezer].name} ${boxOf(s).label}`, "ok"); }
      else { const all = [...L.samples.values()]; const s = all[Math.floor(rng.u() * all.length)]; if (!s.out) { s.out = true; log("out", `Checked out: ${s.name}`, `${s.id} · ${rng.pick(PEOPLE)} from ${L.fz[s.freezer].name} ${boxOf(s).label}`, ""); } }
    }
    // runs
    L.runs.forEach((r) => {
      if (!r.done && L.t >= r.start + r.minutes) {
        r.done = true;
        if (r.type === "dose") log("run", `Run complete: ${r.name}`, `${r.plateId} · Z′ ${r.qc.z.toFixed(2)} · ${Object.values(r.fits).filter((f) => f.ok).length} of ${Object.keys(r.fits).length} curves fit`, r.qc.z > 0.5 ? "ok" : "crit");
        else log("run", `Run complete: ${r.name}`, `${r.plateId} · ${RUN_TYPES[r.type].label}`, "ok");
      }
    });
  }
  function boxOf(s) { const F = L.fz[s.freezer]; return F.boxes.find((b) => b.key === s.box); }
  function now() { return new Date(START.getTime() + L.t * 60000); }
  function act(a, replay) {
    if (!replay) { a.t = L.t; L.actions.push(a); }
    if (a.type === "run") startRun(a.run, a.name);
    else if (a.type === "door") { L.doorOpen = a.on ? a.fz : null; log("door", a.on ? `Door opened: ${L.fz[a.fz].name}` : `Door closed: ${L.fz[a.fz].name}`, a.on ? "Left ajar after a sample pull" : "", a.on ? "warn" : "ok"); }
    else if (a.type === "toggle") L[a.key] = a.on;
    else if (a.type === "paint") { a.wells.forEach((id) => { L.plate[id] = Object.assign({}, a.spec); }); }
    else if (a.type === "layout") { L.plate = defaultLayout(); }
    else if (a.type === "checkout") { const s = L.samples.get(a.id); if (s) { s.out = !s.out; if (!s.out) s.thaws++; log(s.out ? "out" : "in", `${s.out ? "Checked out" : "Returned"}: ${s.name}`, `${s.id} · you`, s.out ? "" : "ok"); } }
  }
  function advance(min) { const n = Math.round(min / 0.25); for (let i = 0; i < n; i++) step(0.25); }
  function shareState() { return { s: L.seed, t: L.t, a: L.actions.slice() }; }
  function restore(st) { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - L.t); act(a, true); L.actions.push(a); }); advance(st.t - L.t); }

  root.Lab = { L, reset, step, advance, act, shareState, restore, startRun, progress, now, boxOf, analyse, RUN_TYPES, TYPES, ROWS, START, PEOPLE, wellOrder, defaultLayout };
})(typeof window !== "undefined" ? window : globalThis);
