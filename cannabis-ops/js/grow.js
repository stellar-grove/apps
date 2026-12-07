/* grow.js — Bayleaf Farms (fictional), an indoor standard grower: rooms and canopy, a perpetual-harvest schedule across
   eight flowering rooms, 13 months of batches (plants, wet and dry weight, flower and trim, THC, lab results, cost per
   gram), wholesale sales to the group's own dispensary and to unaffiliated buyers, and a live day (Fri Dec 4, 2026):
   a harvest in F3, a flip into F6, clones cut, certificates of analysis arriving, manifests leaving, green waste weighed
   and destroyed, and a dehumidifier fault in F5. Strains, buyers, prices and costs are invented; rules come from rules.js. */
(function (root) {
  "use strict";
  const K = root.Kit, R = root.MD_RULES, C = root.Catalog;
  const G = R.grow, TODAY = C.TODAY, START = new Date(C.DAY0 + TODAY * 864e5 + C.HOURS.open * 3600e3);
  const LB = 453.592;
  // strain: flowering days, dry yield (g per sq ft of canopy per harvest), THC %, test-failure chance, base wholesale $/lb today
  const STRAINS = [
    { id: "breeze", name: "Bay Breeze", days: 63, yield: 47, thc: 23.0, fail: 0.06, price: 1700, color: "#1f6f6b" },
    { id: "severn", name: "Severn Glow", days: 60, yield: 44, thc: 24.5, fail: 0.05, price: 1850, color: "#d39b2a" },
    { id: "oyster", name: "Oyster Kush", days: 66, yield: 42, thc: 26.8, fail: 0.08, price: 2150, color: "#6b4fa0" },
    { id: "skipjack", name: "Skipjack Haze", days: 70, yield: 50, thc: 21.4, fail: 0.05, price: 1550, color: "#3a6fb0" },
    { id: "tidal", name: "Tidal Crumble", days: 58, yield: 45, thc: 25.6, fail: 0.07, price: 1950, color: "#b5523b" },
  ];
  const SI = Object.fromEntries(STRAINS.map((s, i) => [s.id, i]));
  // rooms: flowering rooms count toward canopy (each tier of a vertical rack counts); the rest don't
  const ROOMS = [
    { id: "MOM", name: "Mothers", kind: "mother", sqft: 600 }, { id: "CLN", name: "Clones", kind: "clone", sqft: 400 },
    { id: "VEG1", name: "Veg 1", kind: "veg", sqft: 2400 }, { id: "VEG2", name: "Veg 2", kind: "veg", sqft: 2400 },
    ...[1, 2, 3, 4, 5, 6].map((k) => ({ id: "F" + k, name: "Flower " + k, kind: "flower", sqft: 2800, tiers: 1 })),
    { id: "F7", name: "Flower 7", kind: "flower", sqft: 1400, tiers: 2 }, { id: "F8", name: "Flower 8", kind: "flower", sqft: 1400, tiers: 2 },
    { id: "DRY1", name: "Dry 1", kind: "dry", sqft: 900 }, { id: "DRY2", name: "Dry 2", kind: "dry", sqft: 900 },
    { id: "TRIM", name: "Trim & cure", kind: "trim", sqft: 1200 }, { id: "VAULT", name: "Vault", kind: "vault", sqft: 500 },
  ];
  const FLOWER = ROOMS.filter((r) => r.kind === "flower");
  FLOWER.forEach((r) => { r.canopy = r.sqft * r.tiers; });
  const CANOPY = FLOWER.reduce((s, r) => s + r.canopy, 0);
  const VEG_DAYS = 24, CLONE_DAYS = 14, TURN = 4, DRY_DAYS = 12, CURE_DAYS = 6, LAB_DAYS = 5;
  // buyers (fictional); the group's own dispensary is affiliated (common ownership)
  const BUYERS = [
    { id: "own", name: "Bayleaf Wellness", kind: "dispensary", share: 0.10 },
    { id: "lantern", name: "Lantern Row Dispensary", kind: "dispensary", share: 0.22 },
    { id: "gull", name: "Gull Point Cannabis", kind: "dispensary", share: 0.20 },
    { id: "northfork", name: "Northfork Wellness", kind: "dispensary", share: 0.18 },
    { id: "marsh", name: "Marsh Hen Provisions", kind: "dispensary", share: 0.15 },
    { id: "halcyon", name: "Halcyon Extracts", kind: "processor", share: 0.15 },
    { id: "patuxent", name: "Patuxent Process Co.", kind: "processor", trim: true },
    { id: "labs", name: "Bayleaf Labs", kind: "processor", affiliated: true, trim: true }, // the group's own processor, when held
  ];
  const BI = Object.fromEntries(BUYERS.map((b, i) => [b.id, i]));
  const COST = { kwhPerSqftDay: 1.0, kwhPrice: 0.15, laborPerPlant: 20, harvestPerLb: 150, mediaPerPlant: 2.5, overheadPerSqftDay: 0.6, testPerBatch: 450 };
  const PANELS = ["Potency", "Moisture & water activity", "Total yeast & mold", "Total aerobic count", "Pathogens", "Mycotoxins", "Pesticides", "Heavy metals", "Residual solvents"];
  const priceAt = (s, d) => s.price * (1 + 0.09 * (TODAY - d) / 365);
  const TRIM_PRICE = (d) => 210 * (1 + 0.09 * (TODAY - d) / 365);
  const S = {};

  // ---- the schedule: each flowering room runs back-to-back batches; anchors put F3's harvest and F6's flip on today
  // harvest-date anchors per room (days from today): F3 harvests today, F6 flips today, F5 is in late flower
  const ANCHOR = { F1: -26, F2: 43, F3: 0, F4: 26, F5: 9, F6: -TURN, F7: 52, F8: 17 };
  function buildBatches(rng) {
    const batches = [];
    FLOWER.forEach((room) => {
      const anchor = TODAY + ANCHOR[room.id], seq = [];
      let h = anchor;
      while (h > -140) { const st = rng.pick(STRAINS); seq.unshift({ strain: st, harvest: h }); h -= st.days + TURN; }
      let f = anchor + TURN;
      while (f < TODAY + 170) { const st = room.id === "F6" && f === TODAY ? STRAINS[SI.oyster] : rng.pick(STRAINS); seq.push({ strain: st, harvest: f + st.days }); f += st.days + TURN; }
      seq.forEach((x) => { x.room = room; x.flower = x.harvest - x.strain.days; });
      batches.push(...seq);
    });
    batches.sort((x, y) => x.flower - y.flower);
    batches.forEach((x, i) => fillBatch(rng, x, i));
    // today's certificates of analysis: the batch whose lab date is nearest today passes; the next fails total yeast & mold
    const near = batches.filter((x) => x.harvest < TODAY - 10 && x.harvest > TODAY - 40).sort((x, y) => Math.abs(x.lab - TODAY) - Math.abs(y.lab - TODAY));
    const setLab = (x, fail) => { x.lab = TODAY; x.fail = fail; x.remediable = !!fail; x.notify24h = false; x.destroyed = false; x.released = fail ? TODAY + 10 : TODAY; if (fail) { x.cost.testing = COST.testPerBatch * 2; x.costTotal = Object.values(x.cost).reduce((a, c) => a + c, 0); alloc(x); } };
    if (near[0]) setLab(near[0], null); if (near[1]) setLab(near[1], "Total yeast & mold");
    return batches;
  }
  function fillBatch(rng, b, i) {
    const s = b.strain, room = b.room;
    Object.assign(b, { i, id: "GB-" + (2400 + i), veg: b.flower - VEG_DAYS, clone: b.flower - VEG_DAYS - CLONE_DAYS, dry: b.harvest + DRY_DAYS, cure: b.harvest + DRY_DAYS + CURE_DAYS,
      plants: Math.round(room.canopy / 4 * rng.range(0.95, 1)), tagFrom: 104000 + i * 900 });
    b.lab = b.cure + LAB_DAYS;
    const gpsf = s.yield * Math.exp(rng.normal(0, 0.08)) * (room.tiers > 1 ? 0.93 : 1);
    b.dryG = gpsf * room.canopy; b.flowerG = b.dryG * rng.range(0.72, 0.78); b.trimG = b.dryG - b.flowerG; b.wetG = b.dryG / rng.range(0.21, 0.25); b.wasteG = b.wetG * rng.range(0.4, 0.6);
    b.gpsf = gpsf; b.thc = +(s.thc * Math.exp(rng.normal(0, 0.05))).toFixed(1);
    // lab: one panel can fail; yeast & mold and moisture failures can be remediated and retested, the rest are destroyed
    b.fail = rng.chance(s.fail) ? rng.weighted(["Total yeast & mold", "Moisture & water activity", "Pesticides", "Heavy metals", "Mycotoxins"], [60, 22, 7, 5, 6]) : null;
    b.remediable = b.fail === "Total yeast & mold" || b.fail === "Moisture & water activity";
    b.notify24h = b.fail === "Pesticides";
    b.released = b.fail ? (b.remediable ? b.lab + 10 : null) : b.lab;
    b.destroyed = b.fail && !b.remediable;
    // cost: power and overhead for the canopy-days in flower (plus a veg share), labor per plant and per dry lb, media, testing
    const canDays = room.canopy * s.days, vegDays = room.canopy * 0.6 * VEG_DAYS;
    b.cost = { power: (canDays + vegDays * 0.7) * COST.kwhPerSqftDay * COST.kwhPrice, labor: b.plants * COST.laborPerPlant + b.dryG / LB * COST.harvestPerLb, media: b.plants * COST.mediaPerPlant,
      overhead: (canDays + vegDays) * COST.overheadPerSqftDay, testing: COST.testPerBatch * (b.fail && b.remediable ? 2 : 1) };
    b.costTotal = Object.values(b.cost).reduce((a, c) => a + c, 0);
    alloc(b);
  }
  // joint cost split by relative sales value: flower and trim share the batch cost in proportion to what they sell for
  function alloc(b) {
    const fl = b.flowerG / LB, tr = b.trimG / LB, vf = fl * b.strain.price, vt = tr * 210;
    b.costPerG = b.costTotal / b.dryG; b.costLbFlower = b.costTotal * vf / (vf + vt) / fl; b.costLbTrim = b.costTotal * vt / (vf + vt) / tr;
  }
  // ---- wholesale history: each released batch sells over the following weeks; trim goes to processors
  function sellHistory(rng, batches) {
    const sales = [], o = S.opts || {}, reserved = new Map();
    S.contract = [];
    // with the dispensary held, the store's weekly house-brand flower is shipped first (intercompany, at the store's cost)
    if (o.disp && o.house) o.house.flower.forEach((w) => {
      const b = batches.filter((x) => x.released != null && x.released <= w.day && x.flowerG / LB - (reserved.get(x) || 0) >= w.lb).sort((x, y) => y.released - x.released)[0];
      if (!b) { S.contract.push(w); return; } // no released stock yet: bought from a contract grower
      reserved.set(b, (reserved.get(b) || 0) + w.lb);
      sales.push({ day: w.day, buyer: BI.own, batch: b.i, kind: "flower", lb: w.lb, price: w.value / w.lb, rev: w.value, cogs: w.lb * b.costLbFlower, ic: true });
    });
    batches.filter((b) => b.released != null && b.released < TODAY).forEach((b) => {
      let left = b.flowerG / LB - (reserved.get(b) || 0);
      const buyers = BUYERS.filter((x) => x.share && !(x.id === "own" && o.disp));
      let d = b.released;
      while (left > 0.5 && d < TODAY) {
        const buyer = rng.weighted(buyers, buyers.map((x) => x.share));
        const cap = buyer.kind === "dispensary" ? G.maxTransferLbToDispensary : 120;
        const lb = Math.min(left, Math.round(rng.range(0.25, 0.8) * cap));
        const price = priceAt(b.strain, d) * (buyer.kind === "processor" ? 0.55 : 1) * rng.range(0.95, 1.05);
        sales.push({ day: d, buyer: BI[buyer.id], batch: b.i, kind: "flower", lb, price, rev: lb * price, cogs: lb * b.costLbFlower });
        left -= lb; d += rng.int(2, 6);
      }
      b.soldLb = b.flowerG / LB - Math.max(0, left);
      const tl = b.trimG / LB, td = b.released + rng.int(5, 30);
      if (td < TODAY) { const tp = TRIM_PRICE(td); const third = rng.chance(0.5) ? "patuxent" : "halcyon"; sales.push({ day: td, buyer: BI[o.proc ? "labs" : third], batch: b.i, kind: "trim", lb: tl, price: tp, rev: tl * tp, cogs: tl * b.costLbTrim, ic: !!o.proc }); b.trimSold = true; }
    });
    return sales.sort((a, b) => a.day - b.day);
  }

  // ---- environment: targets by phase and light schedule, with deterministic noise; F5's dehumidifier fault today
  function lightsOn(room, hour) {
    const k = room.kind; if (k === "flower") return hour >= 8 && hour < 20; if (k === "veg" || k === "mother") return hour >= 5 && hour < 23; if (k === "clone") return true; return false;
  }
  function phaseOf(room, day) {
    if (room.kind !== "flower") return room.kind;
    const b = S.batches.find((x) => x.room === room && x.flower <= day && day <= x.harvest);
    return b ? "flower" : "turnover";
  }
  const hash = (a, b) => { let x = Math.imul(a * 374761393 + b * 668265263, 1274126177); x ^= x >>> 13; x = Math.imul(x, 1103515245); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  function env(room, t) { // t = minutes after 10:00 today
    const hour = C.HOURS.open + t / 60, on = lightsOn(room, Math.floor(((hour % 24) + 24) % 24)), ri = ROOMS.indexOf(room);
    const n = (k) => (hash(ri * 7 + k, Math.floor(t / 5)) - 0.5);
    let temp = on ? 78 : 70, rh = 50, co2 = 450;
    if (room.kind === "flower") { const b = currentBatch(room); const late = b && (TODAY - b.flower) > b.strain.days - 14; rh = late ? 45 : 52; co2 = on ? 1100 : 500; if (!b) { temp = 68; rh = 40; co2 = 420; } }
    if (room.kind === "veg" || room.kind === "mother") { rh = 62; co2 = on ? 900 : 480; }
    if (room.kind === "clone") { rh = 76; temp = 76; }
    if (room.kind === "dry") { temp = 60; rh = 60; }
    if (room.kind === "trim" || room.kind === "vault") { temp = 64; rh = 58; }
    temp += n(1) * 1.2; rh += n(2) * 2.2; co2 += n(3) * 60;
    const f = S.fault;
    if (f && room.id === f.room && t >= f.start) { const end = f.fixedAt != null ? f.fixedAt : Infinity, rise = Math.min(t, end) - f.start, fall = t > end ? t - end : 0; rh += Math.max(0, Math.min(18, rise * 0.45) - fall * 0.6); }
    const vpd = vpdOf(temp, rh);
    return { temp, rh, co2, vpd, on };
  }
  function vpdOf(tf, rh) { const tc = (tf - 32) * 5 / 9, svp = 0.6108 * Math.exp(17.27 * tc / (tc + 237.3)); return svp * (1 - rh / 100); } // kPa, leaf ≈ air
  function currentBatch(room, day = TODAY) { return S.batches.find((x) => x.room === room && x.flower <= day && day <= x.harvest) || null; }

  // ---- the live day
  function reset(seed, opts = {}) {
    seed = seed || 20261124;
    S.opts = opts;
    BUYERS[BI.own].affiliated = !!opts.disp; // Bayleaf Wellness is ours only when the dispensary licence is held
    const rng = K.RNG(seed ^ 0x6a09);
    S.batches = buildBatches(rng);
    S.hist = sellHistory(rng, S.batches);
    const rl = K.RNG(seed ^ 0x77);
    Object.assign(S, { seed, rng: rl, t: 0, seq: 0, feed: [], actions: [], sales: [], manifests: [], coas: [], wasteLog: [], cut: 0, moved: 0, clones: 0, tags: 0, nextManifest: 1, fault: { room: "F5", start: 260, fixedAt: null } });
    S.harvest = S.batches.find((b) => b.room.id === "F3" && b.harvest === TODAY);
    S.flip = S.batches.find((b) => b.room.id === "F6" && b.flower === TODAY);
    // COAs due today: the batches whose lab date is today
    S.coaDue = S.batches.filter((b) => b.lab === TODAY).map((b, k) => ({ b, at: 210 + k * 150 }));
    S.scheduled = [
      { at: 270, buyer: "own", lb: opts.disp ? 4 : 12 }, { at: 300, buyer: "lantern", lb: 50 }, { at: 330, buyer: "lantern", lb: 18 }, { at: 360, buyer: opts.proc ? "labs" : "halcyon", lb: 90, trim: true },
    ];
    S.wasteDestroyAt = 420;
  }
  function log(title, sub, cls = "") { S.feed.push({ seq: ++S.seq, t: S.t, title, sub, cls }); if (S.feed.length > 200) S.feed.shift(); }
  function inventory() { // released flower and trim on hand, by batch (lb), after history and today's sales
    const out = [];
    S.batches.filter((b) => b.released != null && b.released <= TODAY).forEach((b) => {
      const sold = S.hist.filter((x) => x.batch === b.i && x.kind === "flower").reduce((s, x) => s + x.lb, 0) + S.sales.filter((x) => x.batch === b.i && x.kind === "flower").reduce((s, x) => s + x.lb, 0);
      const trimSold = S.hist.some((x) => x.batch === b.i && x.kind === "trim") || S.sales.some((x) => x.batch === b.i && x.kind === "trim");
      const fl = b.flowerG / LB - sold, tr = trimSold ? 0 : b.trimG / LB;
      if (fl > 0.5 || tr > 0.5) out.push({ b, flowerLb: Math.max(0, fl), trimLb: tr });
    });
    return out;
  }
  // a wholesale transfer: released stock only; a single transfer to a dispensary is capped at 50 lb
  function ship(buyerId, lb, opts = {}) {
    const buyer = BUYERS[BI[buyerId]], inv = inventory().filter((x) => (opts.trim ? x.trimLb : x.flowerLb) > 0.5 && (!opts.batch || x.b.id === opts.batch));
    if (!buyer || !inv.length) return { error: "No released stock to ship." };
    if (!opts.trim && buyer.kind === "dispensary" && lb > G.maxTransferLbToDispensary + 1e-9) return { error: `A single transfer to a dispensary is capped at ${G.maxTransferLbToDispensary} lb.` };
    const src = opts.batch ? inv[0] : inv.sort((a, b) => a.b.released - b.b.released)[0];
    const have = opts.trim ? src.trimLb : src.flowerLb; lb = Math.min(lb, have);
    const price = opts.trim ? TRIM_PRICE(TODAY) : priceAt(src.b.strain, TODAY) * (buyer.kind === "processor" ? 0.55 : 1);
    const m = { ic: !!buyer.affiliated, id: "MF-" + String(5100 + S.nextManifest++), t: S.t, buyer: BI[buyerId], batch: src.b.i, kind: opts.trim ? "trim" : "flower", lb, price, rev: lb * price, cogs: lb * (opts.trim ? src.b.costLbTrim : src.b.costLbFlower), status: "in transit", arrive: S.t + 90 };
    S.sales.push(Object.assign({ day: TODAY }, m)); S.manifests.push(m);
    log(`Manifest ${m.id} → ${buyer.name}${buyer.affiliated ? " (affiliated)" : ""}`, `${m.lb.toFixed(1)} lb ${src.b.strain.name} ${m.kind} from ${src.b.id} · ${K.fmt.usd(m.rev)}`, "info");
    return m;
  }
  function step(dt) {
    for (let k = 0; k < dt; k++) {
      S.t += 1; const t = S.t;
      // F3 harvest: a crew cuts 10:00–16:00, plants weighed wet into Dry 1
      if (S.harvest && S.cut < S.harvest.plants && t <= 360) { const target = Math.round(S.harvest.plants * Math.min(1, t / 360)); if (target > S.cut) { S.cut = target; if (S.cut === S.harvest.plants) log(`Harvest complete: ${S.harvest.room.name}`, `${S.harvest.plants} plants of ${S.harvest.strain.name} · ${(S.harvest.wetG / LB).toFixed(0)} lb wet into Dry 1 · green waste ${(S.harvest.wasteG / LB).toFixed(0)} lb weighed`, "ok"); } }
      if (t === 1 && S.harvest) log(`Harvest started: ${S.harvest.room.name}`, `${S.harvest.id} · ${S.harvest.plants} tagged plants of ${S.harvest.strain.name}`, "info");
      // F6 flip: plants move from Veg 2 into flower 11:00–13:00 (12/12 lights)
      if (S.flip && t >= 60 && t <= 180) { const target = Math.round(S.flip.plants * (t - 60) / 120); if (target > S.moved) { S.tags += target - S.moved; S.moved = target; } if (t === 180) log(`Flipped to flower: ${S.flip.room.name}`, `${S.flip.plants} plants of ${S.flip.strain.name} moved from Veg 2 · lights to 12/12`, "ok"); }
      // clones cut at 14:00 in the clone room
      if (t >= 240 && t <= 300 && S.clones < 760) { S.clones = Math.min(760, Math.round(760 * (t - 240) / 60)); if (S.clones === 760) log("Clones cut", "760 cuttings from Mothers into Clones · new batch for the January flip", "info"); }
      // certificates of analysis
      S.coaDue.forEach((c) => { if (t === c.at) { const fail = c.b.fail; const coa = { t, b: c.b, fail, decision: null }; S.coas.push(coa);
        log(fail ? `COA failed: ${c.b.id}` : `COA passed: ${c.b.id}`, `${c.b.strain.name} · ${c.b.thc}% THC${fail ? ` · failed ${fail}${fail === "Pesticides" ? " (the lab notifies the MCA within 24 h)" : " (remediable; no 24-hour notice for yeast & mold)"}` : " · released for sale"}`, fail ? "crit" : "ok"); } });
      // scheduled manifests
      S.scheduled.forEach((m) => { if (t === m.at) ship(m.buyer, m.lb, { trim: m.trim }); });
      S.manifests.forEach((m) => { if (m.status === "in transit" && t >= m.arrive) { m.status = "received"; log(`Received by ${BUYERS[m.buyer].name}`, `${m.id} · ${m.lb.toFixed(1)} lb accepted into their inventory`, "ok"); } });
      // HVAC fault
      if (t === S.fault.start) log("Alarm: humidity rising in Flower 5", "Dehumidifier 5B stopped. Late-flower buds are at risk of bud rot above 60% RH.", "crit");
      if (S.fault.fixedAt == null && t === S.fault.start + 120) log("Flower 5 still above target humidity", "Two hours unresolved; the batch is flagged for a closer look at harvest.", "warn");
      // green waste destruction at 17:00
      if (t === S.wasteDestroyAt && S.harvest) destroyWaste();
    }
  }
  function destroyWaste() {
    if (S.wasteLog.some((w) => w.b === S.harvest)) return;
    const w = { t: S.t, b: S.harvest, lb: S.harvest.wasteG / LB * Math.min(1, S.cut / S.harvest.plants) };
    S.wasteLog.push(w); log("Green waste destroyed", `${w.lb.toFixed(0)} lb from ${S.harvest.id} weighed, recorded and rendered unusable per SOP`, "info");
  }
  function act(a, replay) {
    if (!replay) { a.t = S.t; S.actions.push(a); }
    if (a.type === "fix") { if (S.fault.fixedAt == null && S.t >= S.fault.start) { S.fault.fixedAt = S.t; log("Dehumidifier 5B restarted", "Technician on site; humidity falling back to target.", "ok"); } }
    else if (a.type === "ship") return ship(a.buyer, a.lb, { trim: a.trim, batch: a.batch });
    else if (a.type === "coa") { const c = S.coas[a.i]; if (c && !c.decision) { c.decision = a.choice; log(a.choice === "remediate" ? `Remediation planned: ${c.b.id}` : `Batch to be destroyed: ${c.b.id}`, a.choice === "remediate" ? "Remediate per the MCA's Appendix J and resample for retest" : "Recorded in seed-to-sale; destruction witnessed and logged", a.choice === "remediate" ? "info" : "warn"); } }
    else if (a.type === "waste") destroyWaste();
  }
  function advance(min) { step(Math.round(min)); }
  function share() { return { t: S.t, a: S.actions.slice() }; }
  function restore(st, seed, opts) { reset(seed, opts); (st.a || []).forEach((a) => { advance(a.t - S.t); act(a, true); S.actions.push(a); }); advance(st.t - S.t); }
  function phaseAt(b, day) { // where a batch is on a given day
    if (day < b.clone) return null; if (day < b.veg) return "clone"; if (day < b.flower) return "veg"; if (day < b.harvest) return "flower"; if (day < b.dry) return "dry"; if (day < b.cure) return "cure"; if (day < b.lab) return "testing";
    if (b.destroyed) return "destroyed"; if (b.released == null || day < b.released) return "remediation"; return "released";
  }
  root.Grow = { S, STRAINS, ROOMS, FLOWER, CANOPY, BUYERS, BI, PANELS, COST, LB, START, VEG_DAYS, CLONE_DAYS, TURN, DRY_DAYS, CURE_DAYS, LAB_DAYS, reset, step, advance, act, share, restore, env, vpdOf, currentBatch, phaseAt, phaseOf, inventory, priceAt, TRIM_PRICE, lightsOn, ship };
})(typeof window !== "undefined" ? window : globalThis);
