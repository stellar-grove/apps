/* sim.js — the live world of Tidewater Self Storage. Units, tenants, rentals, move-outs, gate traffic, billing,
   delinquency (late fee → overlock → pre-lien → lien sale) and the money, advanced in fixed 5-minute steps from a
   seed so that a share link can replay any moment. Demand and churn come from model.js (the tara port). */
(function (root) {
  "use strict";
  const D = root.TW_DATA, Mo = root.TWModel, K = root.Kit;
  const STEP = 5;                          // minutes per sub-step (fixed: replays must step identically)
  const DAY = 1440, MONTH = 30.4375 * DAY;
  const START = new Date(D.start);
  const WARMUP_DAYS = 120;                 // history before the clock starts, simulated a day at a time
  const LATE_DAYS = 6, OVERLOCK_DAYS = 11, PRELIEN_DAYS = 31, LIEN_DAYS = 61;
  const VISITS_PER_MONTH = 2.3;
  // hour-of-day weights (mean 1 over 24 h): rentals and move-outs follow office hours, gate traffic the access hours
  const OFFICE = norm([0, 0, 0, 0, 0, 0, 0, .3, .9, 1.4, 1.7, 1.8, 1.8, 1.7, 1.6, 1.5, 1.3, 1, .6, .3, .1, 0, 0, 0]);
  const GATEH = norm([0, 0, 0, 0, 0, .1, .4, .8, 1.1, 1.4, 1.6, 1.7, 1.7, 1.6, 1.5, 1.5, 1.6, 1.5, 1.2, .9, .6, .3, 0, 0]);
  const DOW = [1.25, .9, .9, .95, 1, 1.05, 1.35]; // Sun..Sat
  function norm(a) { const m = a.reduce((s, v) => s + v, 0) / a.length; return a.map((v) => v / m); }
  const FIRST = ["Alicia", "Marcus", "Dana", "Trevor", "Priya", "Owen", "Keisha", "Luis", "Hannah", "Darnell", "Mei", "Caleb", "Rosa", "Grant", "Imani",
    "Ethan", "Sofia", "Malik", "Brooke", "Tomas", "Leah", "Andre", "Nora", "Victor", "Jade", "Colin", "Yasmin", "Reid", "Tessa", "Jamal", "Elena",
    "Wes", "Farah", "Quinn", "Lena", "Hector", "Avery", "Dmitri", "Paige", "Omar", "Celia", "Bryce", "Noelle", "Kofi", "Greta", "Ruben", "Ivy", "Silas"];
  const LAST = ["Alvarez", "Brennan", "Calloway", "Delacroix", "Easton", "Fairbanks", "Garrison", "Holloway", "Ingram", "Jessup", "Kowalski", "Lindqvist",
    "Mercer", "Nakamura", "Okafor", "Pemberton", "Quintero", "Ramsey", "Sato", "Thibodeaux", "Underwood", "Vance", "Whitlock", "Yarrow", "Zeller",
    "Ashby", "Beaumont", "Crane", "Dunmore", "Ellery", "Foss", "Gaines", "Hartwell", "Iverson", "Kingsley", "Lowery", "Marsh", "Nolan", "Osei",
    "Prescott", "Rhee", "Stroud", "Talbot", "Voss", "Winslow"];

  const W = {};
  function dateAt(t) { return new Date(START.getTime() + t * 60000); }
  function monthOfYear(t) { const d = dateAt(t); const y0 = Date.UTC(d.getUTCFullYear(), 0, 1); return (d.getTime() - y0) / (365.25 * 86400000) * 12; }
  function daysInMonth(d) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); }

  // the live app runs the research seed + 7: a start where each facility sits near its typical occupancy
  const APP_SEED = D.seed + 7;
  function reset(seed) {
    seed = seed || APP_SEED;
    const rng = K.RNG(seed);
    Object.assign(W, {
      seed, rng, t: -WARMUP_DAYS * DAY, seq: 0, feed: [], fx: [], actions: [], tenants: new Map(), units: new Map(), nextTenant: 1001,
      facs: [], hist: [], today: null, lost: {}, lienLog: [], ecriBatches: [], notes: [],
    });
    D.facilities.forEach((f) => {
      const F = { id: f.id, name: f.name, town: f.town, site: f.site, gate: f.gate, office: f.office, fixed: f.fixed_month, buildings: f.buildings, units: [], cats: {} };
      f.cats.forEach((c) => { F.cats[c.size] = { size: c.size, n: c.n, street: c.street, street0: c.street, occ0: c.occ, lam0: c.lam0, lost: 0, inq: 0 }; });
      f.units.forEach(([id, size, x, y, w, h, door]) => {
        const u = { key: f.id + ":" + id, id, fac: f.id, size, x, y, w, h, door, status: "vacant", tenant: null, until: 0, vacantSince: W.t - rng.range(0, 60) * DAY };
        F.units.push(u); W.units.set(u.key, u);
      });
      W.facs.push(F);
    });
    W.fac = Object.fromEntries(W.facs.map((F) => [F.id, F]));
    // fill each category to today's occupancy with tenants of exponential tenure
    W.facs.forEach((F) => Object.values(F.cats).forEach((c) => {
      const us = rng.shuffle(F.units.filter((u) => u.size === c.size));
      const k = Math.round(c.occ0 * us.length);
      us.slice(0, k).forEach((u) => {
        const tenureM = Math.min(72, rng.exp(1 / Mo.SIZE[c.size].stay));
        const rate = Math.round(c.street * K.clamp(1.02 - 0.011 * tenureM + rng.range(-0.04, 0.05), 0.7, 1.12));
        moveIn(F, u, { rate, moveIn: W.t - tenureM * MONTH, quiet: true });
      });
    }));
    W.dayStart = W.t - (W.t % DAY + DAY) % DAY; // midnight of the current day
    newDay();
    // warm-up: a day at a time to build history and a realistic delinquency pipeline, then 08:00 on the start day
    while (W.t < -DAY) stepRaw(DAY);
    while (W.t < 0) stepRaw(STEP);
    W.feed = W.feed.slice(-40); W.fx = [];
    W.facs.forEach((F) => Object.values(F.cats).forEach((c) => { c.lost = 0; c.inq = 0; }));
  }

  /* ---------- people and units */
  function newTenantName() { return W.rng.pick(FIRST) + " " + W.rng.pick(LAST); }
  function moveIn(F, u, o = {}) {
    const rng = W.rng, c = F.cats[u.size];
    const id = "T" + W.nextTenant++;
    const name = o.name || newTenantName();
    const T = { id, name, fac: F.id, unit: u.key, size: u.size, rate: o.rate || c.street, moveIn: o.moveIn != null ? o.moveIn : W.t,
      autopay: o.autopay != null ? o.autopay : rng.chance(0.68), balance: 0, dueAt: null, payAt: Infinity, overlock: false, prelien: false, lateFee: false,
      gate: String(rng.int(1000, 9999)), visits: [], lastVisit: null, ecri: null, phone: "(410) 555-" + String(rng.int(100, 9999)).padStart(4, "0"),
      paid: [], insured: rng.chance(0.55) };
    W.tenants.set(id, T);
    u.status = o.reserve ? "reserved" : "occupied"; u.tenant = id; u.until = o.reserve ? W.t + rng.range(1, 3) * DAY : 0;
    if (!o.quiet) {
      W.today.moveIns++;
      log("movein", F.id, `${o.reserve ? "Reservation" : "Move-in"}: ${u.id}`, `${name} · ${label(u.size)} at ${K.fmt.usd(T.rate)}/mo`, { unit: u.key, tenant: id, cls: "ok" });
    }
    return T;
  }
  function moveOut(T, why = "moveout") {
    const u = W.units.get(T.unit), F = W.fac[T.fac];
    if (why === "moveout" && T.balance > 0.5) { W.today.collected += T.balance; T.balance = 0; } // settles up on the way out
    W.tenants.delete(T.id);
    if (why === "lien") {
      u.status = "auction"; u.until = W.t + 2 * DAY; u.tenant = null;
      W.today.writeOff += T.balance; W.lienLog.push({ t: W.t, unit: u.key, name: T.name, balance: T.balance });
      log("lien", F.id, `Lien sale: ${u.id}`, `${T.name} · ${K.fmt.usd(T.balance)} written off; unit cleared for auction`, { unit: u.key, cls: "crit" });
    } else {
      u.status = "vacant"; u.tenant = null; u.vacantSince = W.t;
      W.today.moveOuts++;
      log("moveout", F.id, `Move-out: ${u.id}`, `${T.name} after ${tenureText(T)}${T.ecri && T.ecri.at <= W.t ? " (after a rate increase)" : ""}`, { unit: u.key, cls: "warn" });
    }
  }
  function tenureText(T) { const m = (W.t - T.moveIn) / MONTH; return m < 1 ? Math.max(1, Math.round(m * 30)) + " days" : m < 24 ? Math.round(m) + " months" : (m / 12).toFixed(1) + " years"; }
  function label(size) { return Mo.SIZE[size].label; }
  function log(type, fac, title, sub, extra = {}) {
    const e = Object.assign({ seq: ++W.seq, t: W.t, type, fac, title, sub }, extra);
    W.feed.push(e); if (W.feed.length > 400) W.feed.splice(0, W.feed.length - 400);
    if (W.t >= 0) { W.fx.push(e); if (W.fx.length > 200) W.fx.splice(0, W.fx.length - 200); }
    return e;
  }

  /* ---------- the day ledger */
  function newDay() {
    W.today = { day: Math.floor(W.t / DAY), moveIns: 0, moveOuts: 0, lost: 0, rent: 0, fees: 0, collected: 0, writeOff: 0, gate: 0, denied: 0,
      gateHours: new Array(24).fill(0) };
  }
  function closeDay() {
    const T = W.today, d = dateAt(W.t - 1);
    // accrue rent and costs for the day that just ended
    let rent = 0, occ = 0; const byFac = {};
    W.facs.forEach((F) => { byFac[F.id] = { occ: 0, n: F.units.length, rent: 0, potential: 0 }; });
    W.tenants.forEach((x) => { const b = byFac[x.fac]; b.occ++; b.rent += x.rate; rent += x.rate; occ++; });
    W.facs.forEach((F) => { Object.values(F.cats).forEach((c) => { byFac[F.id].potential += c.street * c.n; }); });
    const dim = daysInMonth(d);
    T.rent = rent / dim;
    T.expense = W.facs.reduce((s, F) => s + F.fixed / dim, 0) + occ * Mo.C.VAR_COST_UNIT / dim;
    T.date = d.toISOString().slice(0, 10);
    T.occ = Object.fromEntries(Object.entries(byFac).map(([k, b]) => [k, b.occ / b.n]));
    T.econ = Object.fromEntries(Object.entries(byFac).map(([k, b]) => [k, b.rent / b.potential]));
    T.units = occ; T.total = W.units.size;
    T.delinquent = [...W.tenants.values()].filter((x) => x.balance > 0.5 && W.t - x.dueAt > LATE_DAYS * DAY).length;
    W.hist.push(T); if (W.hist.length > 400) W.hist.shift();
  }
  function dailyProcess() {
    const rng = W.rng, d = dateAt(W.t);
    // billing on the 1st
    if (d.getUTCDate() === 1) {
      W.tenants.forEach((x) => {
        if (x.balance < 0.5) { x.dueAt = W.t; x.lateFee = false; } // otherwise the oldest unpaid bill keeps the clock running
        x.balance += x.rate;
        if (x.payAt !== Infinity && x.payAt > W.t) return; // already scheduled to pay an earlier bill
        x.payAt = drawPayment(x);
      });
    }
    // ECRI notices that take effect today
    W.tenants.forEach((x) => {
      if (x.ecri && !x.ecri.applied && x.ecri.at <= W.t) { x.ecri.applied = true; x.rate = x.ecri.newRate; }
    });
    // delinquency ladder
    W.tenants.forEach((x) => {
      if (x.balance < 0.5 || x.dueAt == null) return;
      const dpd = (W.t - x.dueAt) / DAY;
      if (dpd >= LATE_DAYS && !x.lateFee) { x.lateFee = true; x.balance += Mo.C.LATE_FEE; W.today.fees += Mo.C.LATE_FEE; }
      if (dpd >= OVERLOCK_DAYS && !x.overlock) { setOverlock(x, true, "auto"); }
      if (dpd >= PRELIEN_DAYS && !x.prelien) { x.prelien = true; log("notice", x.fac, `Pre-lien notice: ${W.units.get(x.unit).id}`, `${x.name} · ${K.fmt.usd(x.balance)} owed, ${Math.floor(dpd)} days past due`, { unit: x.unit, tenant: x.id, cls: "warn" }); }
      if (dpd >= LIEN_DAYS) moveOut(x, "lien");
    });
    // reservations that convert, auctions that clear
    W.units.forEach((u) => {
      if (u.status === "reserved" && u.until <= W.t) { u.status = "occupied"; }
      if (u.status === "auction" && u.until <= W.t) { u.status = "vacant"; u.vacantSince = W.t; }
    });
  }
  function drawPayment(x) {
    const rng = W.rng;
    if (x.autopay && rng.chance(0.97)) return W.t + rng.range(5, 9) * 60;
    const r = rng.u();
    if (r < 0.62) return W.t + rng.range(0, 5) * DAY;
    if (r < 0.86) return W.t + rng.range(5, 14) * DAY;
    if (r < 0.975) return W.t + rng.range(14, 45) * DAY;
    return Infinity; // will not pay this bill
  }
  function setOverlock(x, on, why) {
    x.overlock = on;
    const u = W.units.get(x.unit);
    if (u) u.status = on ? "overlock" : "occupied";
    if (on) log("overlock", x.fac, `Overlocked: ${u.id}`, `${x.name} · ${K.fmt.usd(x.balance)} past due${why === "manual" ? " (manual)" : ""}`, { unit: x.unit, tenant: x.id, cls: "crit" });
    else log("unlock", x.fac, `Overlock removed: ${u.id}`, `${x.name} paid in full`, { unit: x.unit, tenant: x.id, cls: "ok" });
  }
  function pay(x, amount) {
    const amt = amount == null ? x.balance : amount;
    if (amt <= 0) return;
    x.balance -= amt; W.today.collected += amt;
    x.paid.push({ t: W.t, amount: amt }); if (x.paid.length > 24) x.paid.shift();
    if (x.balance < 0.5) { x.balance = 0; x.prelien = false; x.payAt = Infinity; if (x.overlock) setOverlock(x, false); }
    if (W.t >= 0 && (!x.autopay || amt > x.rate)) log("payment", x.fac, `Payment: ${W.units.get(x.unit).id}`, `${x.name} · ${K.fmt.usd(amt)}`, { unit: x.unit, tenant: x.id, cls: "ok", amount: amt });
  }

  /* ---------- one step of dt minutes */
  function stepRaw(dt) {
    const rng = W.rng;
    const t0 = W.t, t1 = W.t + dt;
    // crossing midnight: close the day and run the daily process at 00:00
    const nextMidnight = Math.floor(t0 / DAY + 1) * DAY;
    if (t1 >= nextMidnight && t0 < nextMidnight) {
      // events before midnight happen in the old day; for simplicity the whole step's flows land after the boundary
      W.t = nextMidnight; closeDay(); newDay(); dailyProcess();
    }
    W.t = t1;
    const d = dateAt(t0), h = d.getUTCHours(), dow = d.getUTCDay();
    const fine = dt < DAY, mo = monthOfYear(t0), sea = Mo.season(mo);
    const officeW = fine ? OFFICE[h] * DOW[dow] : 1, gateW = fine ? GATEH[h] * DOW[dow] : 1;
    // rentals
    W.facs.forEach((F) => Object.values(F.cats).forEach((c) => {
      const s = Mo.SIZE[c.size];
      const lam = Mo.demand(c.lam0, c.street, s.p_ref, s.elasticity) * sea;
      const n = rng.poisson(lam * dt / MONTH * officeW);
      for (let i = 0; i < n; i++) {
        c.inq++;
        const free = F.units.filter((u) => u.size === c.size && u.status === "vacant");
        if (!free.length) { c.lost++; W.today.lost++; if (W.t >= 0 && rng.chance(0.35)) log("lost", F.id, `Turned away: ${label(c.size)}`, `No vacant unit at ${F.name}`, { cls: "" }); continue; }
        free.sort((a, b) => a.vacantSince - b.vacantSince);
        moveIn(F, free[Math.min(free.length - 1, Math.floor(rng.u() * Math.min(3, free.length)))], { reserve: fine && rng.chance(0.2) });
      }
    }));
    // move-outs (tenants who owe money don't leave; they go through the lien ladder)
    const leavers = [];
    W.tenants.forEach((x) => {
      if (x.balance > 0.5 && W.t - x.dueAt > LATE_DAYS * DAY) return;
      if (W.units.get(x.unit).status === "reserved") return;
      let mult = 1;
      if (x.ecri) mult = Mo.ecriHazard(x.ecri.x, (W.t - x.ecri.at) / MONTH, x.ecri.newRate, W.fac[x.fac].cats[x.size].street);
      if (rng.u() < 1 - Math.exp(-dt / (Mo.SIZE[x.size].stay * MONTH) * mult * officeW)) leavers.push(x);
    });
    leavers.forEach((x) => moveOut(x));
    // payments that arrive during this step
    W.tenants.forEach((x) => { if (x.payAt <= W.t) pay(x); });
    // gate traffic (only modelled event by event at fine steps)
    if (dt <= 30) {
      const all = [...W.tenants.values()];
      const n = rng.poisson(all.length * VISITS_PER_MONTH * dt / MONTH * gateW);
      for (let i = 0; i < n; i++) {
        const x = all[Math.floor(rng.u() * all.length)];
        const u = W.units.get(x.unit);
        W.today.gate++; W.today.gateHours[dateAt(W.t).getUTCHours()]++;
        if (x.overlock) { W.today.denied++; log("denied", x.fac, `Access denied: ${u.id}`, `${x.name} · code ${x.gate} · overlocked, ${K.fmt.usd(x.balance)} owed`, { unit: u.key, tenant: x.id, cls: "crit" }); continue; }
        x.lastVisit = W.t; x.visits.push(W.t); if (x.visits.length > 12) x.visits.shift();
        log("gate", x.fac, `Gate: ${u.id}`, `${x.name} · code ${x.gate}`, { unit: u.key, tenant: x.id });
        // a few in-person payments at the gate kiosk
        if (x.balance > 0.5 && rng.chance(0.3)) pay(x);
      }
    }
  }

  /* ---------- actions (logged so a share link can replay them) */
  function act(a, replay) {
    a.t = W.t;
    if (!replay) W.actions.push(a);
    const x = a.tenant ? W.tenants.get(a.tenant) : null;
    if (a.type === "street") { const c = W.fac[a.fac].cats[a.size]; c.street = a.price; log("price", a.fac, `Street rate: ${label(a.size)}`, `${W.fac[a.fac].name} → ${K.fmt.usd(a.price)}/mo`, { cls: "info" }); }
    else if (a.type === "ecri") {
      let n = 0, add = 0;
      a.tenants.forEach((id) => { const y = W.tenants.get(id); if (!y) return; const nr = Math.round(y.rate * (1 + a.x)); y.ecri = { x: a.x, at: W.t + 30 * DAY, sent: W.t, newRate: nr, applied: false }; n++; add += nr - y.rate; });
      W.ecriBatches.push({ t: W.t, n, x: a.x, add });
      log("ecri", "ALL", `Rate-increase notices sent`, `${n} tenants · +${(a.x * 100).toFixed(0)}% effective in 30 days (+${K.fmt.usd(add)}/mo if all stay)`, { cls: "info" });
    }
    else if (a.type === "overlock" && x) setOverlock(x, true, "manual");
    else if (a.type === "unlock" && x) { if (x.overlock) setOverlock(x, false); }
    else if (a.type === "pay" && x) pay(x);
    else if (a.type === "moveout" && x) moveOut(x);
    else if (a.type === "rent") { const u = W.units.get(a.unit); if (u && u.status === "vacant") moveIn(W.fac[u.fac], u, { name: a.name, rate: W.fac[u.fac].cats[u.size].street, autopay: true }); }
    else if (a.type === "lienrun") {
      a.tenants.forEach((id) => { const y = W.tenants.get(id); if (y && !y.overlock) setOverlock(y, true, "manual"); });
    }
  }
  function advance(min) { const n = Math.round(min / STEP); for (let i = 0; i < n; i++) stepRaw(STEP); }
  function shareState() { return { s: W.seed, t: W.t, a: W.actions.map((a) => { const o = Object.assign({}, a); return o; }) }; }
  function restore(st) {
    reset(st.s);
    (st.a || []).slice().sort((p, q) => p.t - q.t).forEach((a) => { advance(a.t - W.t); act(a, true); W.actions.push(a); });
    advance(st.t - W.t);
  }

  /* ---------- read-side helpers for the pages */
  function catStats(F, size) {
    const c = F.cats[size], us = F.units.filter((u) => u.size === size);
    const occ = us.filter((u) => u.tenant).length;
    const ts = [...W.tenants.values()].filter((x) => x.fac === F.id && x.size === size);
    const inPlace = ts.length ? ts.reduce((s, x) => s + x.rate, 0) / ts.length : NaN;
    const s = Mo.SIZE[size];
    const lam = Mo.demand(c.lam0, c.street, s.p_ref, s.elasticity) * Mo.season(monthOfYear(W.t));
    return { c, n: us.length, occ, vacant: us.filter((u) => u.status === "vacant").length, inPlace, gap: inPlace / c.street - 1,
      block: Mo.erlangB(us.length, lam * s.stay), steady: Mo.occupancyAt(us.length, c.lam0, c.street, size) };
  }
  function dpd(x) { return x.balance > 0.5 && x.dueAt != null ? (W.t - x.dueAt) / DAY : 0; }
  function stage(x) { const d = dpd(x); return d >= PRELIEN_DAYS ? "Pre-lien" : x.overlock ? "Overlocked" : d >= LATE_DAYS ? "Late" : d > 0 ? "Due" : "Current"; }
  function rentRoll(fac) { let s = 0; W.tenants.forEach((x) => { if (!fac || x.fac === fac) s += x.rate; }); return s; }

  root.TWSim = { W, reset, advance, act, shareState, restore, dateAt, monthOfYear, catStats, dpd, stage, rentRoll, label, tenureText,
    STEP, DAY, MONTH, LATE_DAYS, OVERLOCK_DAYS, PRELIEN_DAYS, LIEN_DAYS };
})(typeof window !== "undefined" ? window : globalThis);
