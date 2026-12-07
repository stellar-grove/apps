/* proc.js — Bayleaf Labs (fictional), a standard processor with an edibles permit: trim goes through hydrocarbon
   extraction to crude, crude is either sold as cured resin or distilled; flower smalls are pressed to rosin; distillate
   becomes vape carts, gummies and tinctures. 13 months of runs, finished-goods batches and wholesale sales, then a live
   day (Fri Dec 4, 2026): an extraction run, a distillation run, a rosin press, a gummy batch whose QC sample comes back
   over 10 mg a serving, a cart filling line, a COA, intake, shipments and a gas-sensor alarm in the extraction booth.
   When the group also holds the cultivator licence, all of the grower's trim comes here (affiliated) and the rest is
   bought from fictional third-party growers. Everything is invented except the rules in rules.js. */
(function (root) {
  "use strict";
  const K = root.Kit, R = root.MD_RULES, C = root.Catalog;
  const TODAY = C.TODAY, START = new Date(C.DAY0 + TODAY * 864e5 + C.HOURS.open * 3600e3), LB = 453.592;
  const TRIM_COST = (d) => 210 * (1 + 0.09 * (TODAY - d) / 365), SMALLS_COST = (d) => 900 * (1 + 0.09 * (TODAY - d) / 365);
  const P = {
    hcRunLb: 60, crudeYield: [0.16, 0.20], crudeThc: 72, distYield: [0.65, 0.75], distThc: 92, resinShare: 0.3,
    rosinRunLb: 20, rosinYield: [0.17, 0.22], rosinThc: 70,
    hcRunCost: 5200, distRunCost: 4200, rosinRunCost: 1600, testPerBatch: 500,   // labor, solvent loss, power, consumables, equipment depreciation and facility overhead per run
  };
  // SKUs: grams of each intermediate per unit, mg THC per serving and servings, packaging + hardware + labor, wholesale price today
  const SKUS = [
    { id: "cart05", name: "Distillate cart 0.5 g", kind: "vape", uses: { dist: 0.45 }, terp: 0.05, servings: null, other: 3.60, price: 11.5, color: "#3a6fb0" },
    { id: "cart1", name: "Distillate cart 1 g", kind: "vape", uses: { dist: 0.9 }, terp: 0.1, servings: null, other: 4.20, price: 18, color: "#1f6f6b" },
    { id: "resin", name: "Cured resin 1 g", kind: "concentrate", uses: { resin: 1 }, servings: null, other: 1.80, price: 14, color: "#d39b2a" },
    { id: "rosin", name: "Rosin 1 g", kind: "concentrate", uses: { rosin: 1 }, servings: null, other: 1.80, price: 24, color: "#b5523b" },
    { id: "gummy", name: "Bayleaf gummies 10 × 10 mg", kind: "edible", uses: { dist: 100 / 1000 / 0.92 }, mgServing: 10, servings: 10, other: 2.20, price: 6.5, color: "#6b4fa0" },
    { id: "tinct", name: "Tincture 100 mg (10 × 10 mg)", kind: "edible", uses: { dist: 100 / 1000 / 0.92 }, mgServing: 10, servings: 10, other: 2.60, price: 10, color: "#3c9bb0" },
  ];
  const SK = Object.fromEntries(SKUS.map((s, i) => [s.id, i]));
  const MIX = { cart05: 0.34, cart1: 0.40, gummy: 0.16, tinct: 0.10 }; // share of distillate by SKU
  const BUYERS = [{ id: "own", name: "Bayleaf Wellness", own: true, share: 0.12 }, { id: "lantern", name: "Lantern Row Dispensary", share: 0.24 }, { id: "gull", name: "Gull Point Cannabis", share: 0.22 },
    { id: "northfork", name: "Northfork Wellness", share: 0.22 }, { id: "marsh", name: "Marsh Hen Provisions", share: 0.20 }];
  const GROWERS = ["Sandpiper Growers", "Harrow Hill Cultivation"];
  const S = {};
  const price = (sku, d) => sku.price * (1 + 0.08 * (TODAY - d) / 365);

  function reset(seed, opts = {}) {
    seed = seed || 20261124;
    const rng = K.RNG(seed ^ 0x9e37);
    Object.assign(S, { seed, opts, contract: [], runs: [], lots: [], batches: [], hist: [], inv: { crude: 0, resin: 0, rosin: 0, dist: 0 }, cost: { crude: 0, resin: 0, rosin: 0, dist: 0 } });
    // input lots: the group's own grower's trim (when held), then third-party trim and flower smalls to fill each week's need
    const own = opts.grow && root.Grow ? root.Grow.S.hist.filter((x) => x.kind === "trim" && root.Grow.BUYERS[x.buyer].id === "labs") : [];
    own.forEach((x) => S.lots.push({ ic: true, id: "IN-" + (7000 + S.lots.length), day: x.day, kind: "trim", lb: x.lb, cost: x.rev, source: "Bayleaf Farms", affiliated: true, batch: root.Grow.S.batches[x.batch].id, left: x.lb }));
    // weekly: two hydrocarbon runs, one distillation, one rosin press; finished goods made from what was produced
    let fgSeq = 1;
    const make = (d, skuId, units, unitCannCost) => {
      const s = SKUS[SK[skuId]], fail = rng.chance(0.04) ? rng.pick(["Residual solvents", "Potency outside label range", "Total yeast & mold"]) : null;
      const b = { id: "FG-" + String(3000 + fgSeq++), day: d, sku: SK[skuId], units, unitCost: unitCannCost + s.other + P.testPerBatch / units, fail, lab: d + 4, released: fail ? null : d + 4, sold: 0 };
      S.batches.push(b); return b;
    };
    for (let d = 3; d < TODAY; d += 7) {
      for (let k = 0; k < 2; k++) hcRun(rng, d + k * 2);
      distRun(rng, d + 4); rosinRun(rng, d + 5);
      // finished goods this week from the inventory of intermediates
      const dist = S.inv.dist * 0.92, dCost = S.cost.dist / Math.max(1, S.inv.dist);
      Object.entries(MIX).forEach(([id, sh]) => { const s = SKUS[SK[id]], g = dist * sh, units = Math.floor(g / s.uses.dist); if (units > 0) { make(d + 6, id, units, s.uses.dist * dCost); S.inv.dist -= units * s.uses.dist; S.cost.dist -= units * s.uses.dist * dCost; } });
      [["resin", "resin"], ["rosin", "rosin"]].forEach(([id, m]) => { const units = Math.floor(S.inv[m] * 0.95), c = S.cost[m] / Math.max(1, S.inv[m]); if (units > 0) { make(d + 6, id, units, c); S.inv[m] -= units; S.cost[m] -= units * c; } });
    }
    // with the dispensary held, the store's weekly house-brand gummies ship first (intercompany, at the store's cost)
    if (opts.disp && opts.house) opts.house.gummy.forEach((w) => {
      const b = S.batches.filter((x) => x.sku === SK.gummy && x.released != null && x.released <= w.day && x.units - x.sold >= w.units).sort((x, y) => y.released - x.released)[0];
      if (!b) { S.contract.push(w); return; } // before the lab's first release: bought from a contract processor
      b.sold += w.units;
      S.hist.push({ day: w.day, buyer: 0, batch: S.batches.indexOf(b), sku: b.sku, units: w.units, price: w.value / w.units, rev: w.value, cogs: w.units * b.unitCost, ic: true });
    });
    // wholesale history: released batches sell to dispensaries over the following weeks
    const shares = BUYERS.map((x) => (x.own && opts.disp ? 0 : x.share));
    S.batches.filter((b) => b.released != null && b.released < TODAY).forEach((b) => {
      let left = b.units - b.sold, d = b.released; const s = SKUS[b.sku];
      while (left > 0 && d < TODAY) {
        const bu = rng.weighted(BUYERS, shares), n = Math.min(left, Math.max(20, Math.round(b.units * rng.range(0.08, 0.25))));
        const pr = price(s, d) * rng.range(0.96, 1.04);
        S.hist.push({ day: d, buyer: BUYERS.indexOf(bu), batch: S.batches.indexOf(b), sku: b.sku, units: n, price: pr, rev: n * pr, cogs: n * b.unitCost });
        left -= n; b.sold += n; d += rng.int(1, 5);
      }
    });
    S.hist.sort((a, b) => a.day - b.day);
    live(rng);
  }
  function takeTrim(rng, d, lb) { // draw input from lots on hand (oldest first), buying third-party trim when short
    let need = lb, cost = 0; const used = [];
    for (const l of S.lots.filter((x) => x.kind === "trim" && x.left > 0.01 && x.day <= d).sort((a, b) => a.day - b.day)) { const n = Math.min(need, l.left); l.left -= n; need -= n; cost += n * l.cost / l.lb; used.push([l, n]); if (need <= 0) break; }
    if (need > 0.01) { const l = { id: "IN-" + (7000 + S.lots.length), day: d, kind: "trim", lb: need, cost: need * TRIM_COST(d) * rng.range(0.95, 1.05), source: rng.pick(GROWERS), left: 0 }; S.lots.push(l); cost += l.cost; used.push([l, need]); }
    return { cost, used };
  }
  function hcRun(rng, d) {
    const t = takeTrim(rng, d, P.hcRunLb), y = rng.range(...P.crudeYield), out = P.hcRunLb * LB * y, total = t.cost + P.hcRunCost;
    const r = { id: "HC-" + (500 + S.runs.length), type: "Hydrocarbon extraction", key: "hc", day: d, inLb: P.hcRunLb, inputs: t.used.map(([l, n]) => ({ lot: l.id, source: l.source, lb: n })), outG: out, yield: y, thc: +(P.crudeThc * rng.range(0.96, 1.04)).toFixed(1), cost: total, costPerG: total / out };
    S.runs.push(r);
    const resin = out * P.resinShare; S.inv.resin += resin; S.cost.resin += total * P.resinShare; S.inv.crude += out - resin; S.cost.crude += total * (1 - P.resinShare);
    return r;
  }
  function distRun(rng, d) {
    const inG = S.inv.crude; if (inG < 100) return null;
    const y = rng.range(...P.distYield), out = inG * y, total = S.cost.crude + P.distRunCost;
    const r = { id: "DS-" + (500 + S.runs.length), type: "Distillation", key: "dist", day: d, inG, inputs: [{ lot: "crude on hand", source: "Hydrocarbon runs", g: inG }], outG: out, yield: y, thc: +(P.distThc * rng.range(0.98, 1.02)).toFixed(1), cost: total, costPerG: total / out };
    S.runs.push(r); S.inv.crude = 0; S.cost.crude = 0; S.inv.dist += out; S.cost.dist += total;
    return r;
  }
  function rosinRun(rng, d) {
    const cost = P.rosinRunLb * SMALLS_COST(d) * rng.range(0.95, 1.05), l = { id: "IN-" + (7000 + S.lots.length), day: d, kind: "flower smalls", lb: P.rosinRunLb, cost, source: rng.pick(GROWERS), left: 0 }; S.lots.push(l);
    const y = rng.range(...P.rosinYield), out = P.rosinRunLb * LB * y, total = cost + P.rosinRunCost;
    const r = { id: "RS-" + (500 + S.runs.length), type: "Rosin press", key: "rosin", day: d, inLb: P.rosinRunLb, inputs: [{ lot: l.id, source: l.source, lb: P.rosinRunLb }], outG: out, yield: y, thc: +(P.rosinThc * rng.range(0.95, 1.05)).toFixed(1), cost: total, costPerG: total / out };
    S.runs.push(r); S.inv.rosin += out; S.cost.rosin += total;
    return r;
  }

  // ---- the live day: stations with run progress, a gummy QC decision, a COA, intake, shipments and a gas alarm
  function live(rng) {
    Object.assign(S, { rng: K.RNG(S.seed ^ 0x51), t: 0, seq: 0, feed: [], actions: [], sales: [], orders: [], nextOrder: 1, alarm: { at: 310, clearedAt: null },
      hc: { start: 0, end: 150, lb: P.hcRunLb, yield: 0.183, done: false }, dist: { start: 60, end: 360, g: 0, yield: 0.71, done: false }, rosin: { start: 180, end: 300, lb: 20, yield: 0.195, done: false },
      gummy: { packs: 2400, start: 30, qc: 120, measured: 11.6, decision: null, done: false }, fill: { start: 0, end: 480, carts: 1800, done: 0 }, intake: { at: 450, done: false }, coa: { at: 240, done: false } });
    S.dist.g = S.inv.crude > 100 ? S.inv.crude : 5600;
    S.fgToday = S.batches.filter((b) => b.released != null && b.released <= TODAY);
  }
  function log(title, sub, cls = "") { S.feed.push({ seq: ++S.seq, t: S.t, title, sub, cls }); if (S.feed.length > 200) S.feed.shift(); }
  function onHand() { // finished goods released and unsold, by SKU (units), after history and today's orders
    const out = SKUS.map(() => 0);
    S.batches.forEach((b) => { if (b.released != null && b.released <= TODAY) out[b.sku] += b.units - b.sold; });
    S.sales.forEach((x) => { out[x.sku] -= x.units; });
    return out;
  }
  function order(buyerId, skuId, units) {
    const bi = BUYERS.findIndex((b) => b.id === buyerId), sk = SK[skuId], have = onHand()[sk];
    if (bi < 0 || sk == null) return { error: "Unknown buyer or product." };
    if (units > have) return { error: `Only ${have} units of ${SKUS[sk].name} released and on hand.` };
    const b = S.batches.filter((x) => x.sku === sk && x.released != null && x.released <= TODAY && x.units > x.sold).sort((a, c) => a.day - c.day)[0];
    const pr = price(SKUS[sk], TODAY), o = { ic: !!(BUYERS[bi].own && S.opts.disp), id: "PM-" + (8200 + S.nextOrder++), t: S.t, day: TODAY, buyer: bi, sku: sk, batch: S.batches.indexOf(b), units, price: pr, rev: units * pr, cogs: units * b.unitCost, status: "in transit", arrive: S.t + 75 };
    S.sales.push(o); S.orders.push(o);
    log(`Manifest ${o.id} → ${BUYERS[bi].name}`, `${units} × ${SKUS[sk].name} · ${K.fmt.usd(o.rev)}`, "info");
    return o;
  }
  function step(dt) {
    for (let k = 0; k < dt; k++) {
      S.t += 1; const t = S.t;
      if (t === 1) log("Extraction run started", `${S.hc.lb} lb of trim on the closed-loop system`, "info");
      if (t === S.hc.end) { S.hc.done = true; log("Extraction run complete", `${(S.hc.lb * LB * S.hc.yield / 1000).toFixed(2)} kg crude (${(S.hc.yield * 100).toFixed(1)}% yield) into the purge ovens`, "ok"); }
      if (t === S.dist.start) log("Distillation started", `${(S.dist.g / 1000).toFixed(2)} kg crude on the short-path still`, "info");
      if (t === S.dist.end) { S.dist.done = true; log("Distillation complete", `${(S.dist.g * S.dist.yield / 1000).toFixed(2)} kg distillate at ~92% THC`, "ok"); }
      if (t === S.rosin.start) log("Rosin press started", `${S.rosin.lb} lb flower smalls`, "info");
      if (t === S.rosin.end) { S.rosin.done = true; log("Rosin press complete", `${(S.rosin.lb * LB * S.rosin.yield).toFixed(0)} g rosin (${(S.rosin.yield * 100).toFixed(1)}%)`, "ok"); }
      if (t === S.gummy.start) log("Gummy batch started", `${S.gummy.packs.toLocaleString()} packs of 10 × 10 mg in the edibles kitchen`, "info");
      if (t === S.gummy.qc) log("QC: gummies over 10 mg a serving", `Sample averages ${S.gummy.measured} mg THC per gummy. Over 10 mg a serving is high potency: it can't be sold to adult-use customers.`, "crit");
      if (t >= S.fill.start && t <= S.fill.end) S.fill.done = Math.round(S.fill.carts * (t - S.fill.start) / (S.fill.end - S.fill.start));
      if (t === S.coa.at) { S.coa.done = true; log("COA passed: cart batch", "Potency, residual solvents, heavy metals, pesticides; vitamin E acetate not detected · released for sale", "ok"); }
      if (t === S.alarm.at) log("Alarm: gas sensor in the extraction booth", "LEL reading 22% in Booth 1; ventilation boosted and the loop shut down automatically.", "crit");
      if (t === S.intake.at) { S.intake.done = true; log(S.opts.grow ? "Trim received from Bayleaf Farms" : "Trim received from Sandpiper Growers", (() => { const m = S.opts.grow && root.Grow ? root.Grow.S.manifests.find((x) => root.Grow.BUYERS[x.buyer].id === "labs") : null; return m ? `${m.lb.toFixed(1)} lb on manifest ${m.id} (affiliated) · weighed and accepted` : "90 lb on a third-party manifest · weighed and accepted"; })(), "ok"); }
      if (t === 330 && S.opts.disp) order("own", "gummy", 300);
      if (t === 360) order("gull", "cart1", 240);
      S.orders.forEach((o) => { if (o.status === "in transit" && t >= o.arrive) { o.status = "received"; log(`Received by ${BUYERS[o.buyer].name}`, `${o.id} accepted into their inventory`, "ok"); } });
    }
  }
  function lel(t) { const a = S.alarm; if (t < a.at) return 2 + Math.sin(t / 7); const end = a.clearedAt != null ? a.clearedAt : Infinity; return t < end ? Math.min(24, 2 + (t - a.at) * 2.5) : Math.max(2, 24 - (t - end) * 3); }
  function act(a, replay) {
    if (!replay) { a.t = S.t; S.actions.push(a); }
    if (a.type === "gummy" && !S.gummy.decision && S.t >= S.gummy.qc) { S.gummy.decision = a.choice; log(a.choice === "rework" ? "Gummy batch to rework" : "Gummy batch destroyed", a.choice === "rework" ? "Re-melt and re-dose to 10 mg; new homogeneity samples to the lab" : "Recorded in seed-to-sale and destroyed under SOP", a.choice === "rework" ? "info" : "warn"); }
    else if (a.type === "clear" && S.t >= S.alarm.at && S.alarm.clearedAt == null) { S.alarm.clearedAt = S.t; log("Booth 1 inspected and cleared", "Leak traced to a fitting; replaced and pressure-tested. Loop back in service.", "ok"); }
    else if (a.type === "order") return order(a.buyer, a.sku, a.units);
  }
  function advance(min) { step(Math.round(min)); }
  function share() { return { t: S.t, a: S.actions.slice() }; }
  function restore(st, seed, opts) { reset(seed, opts); (st.a || []).forEach((a) => { advance(a.t - S.t); act(a, true); S.actions.push(a); }); advance(st.t - S.t); }
  root.Proc = { S, P, SKUS, SK, MIX, BUYERS, LB, START, reset, step, advance, act, share, restore, onHand, price, lel, TRIM_COST };
})(typeof window !== "undefined" ? window : globalThis);
