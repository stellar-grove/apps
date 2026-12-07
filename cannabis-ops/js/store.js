/* store.js — Bayleaf Wellness (fictional), the live day (Fri Dec 4, 2026) on top of 13 months of history: today's
   visitors are drawn from the same loyalty roster and traffic model as the history, served by budtenders, every
   basket checked against the daily personal use amount. Cannabis sits in tagged seed-to-sale packages (each with its own
   wholesale cost, drawn first-in, first-out); non-cannabis goods are ordinary untagged stock. Daily counts apply the
   0.5% discrepancy rule to cannabis only. Customers, staff and products are invented; the rules come from rules.js. */
(function (root) {
  "use strict";
  const K = root.Kit, R = root.MD_RULES, C = root.Catalog, Hx = root.History;
  const START = new Date(C.DAY0 + C.TODAY * 864e5 + C.HOURS.open * 3600e3); // today, 10:00 opening
  const PRODUCTS = C.PRODUCTS, CAT = C.CAT;
  const STAFF = ["Jordan", "Alexis", "Reese", "Morgan"];
  const OVER = PRODUCTS.find((p) => p.name.startsWith("Marrow Ridge shake")); // the occasional over-limit attempt
  const S = {};

  function velocity(p, days = 28) { let u = 0; for (let d = C.TODAY - days; d < C.TODAY; d++) u += S.H.D.prodUnits[d * Hx.NP + p.i]; return u / days; }
  function reset(seed) {
    seed = seed || 20261124;
    const rng = K.RNG(seed);
    S.H = Hx.generate(seed);
    Object.assign(S, { seed, rng, t: 0, seq: 0, feed: [], sales: [], blocked: 0, actions: [], nextTag: 40210, nextSale: 1, queue: [], arrivals: [],
      staff: STAFF.map((n) => ({ name: n, busyUntil: 0, cust: null })), counts: [], investigations: [], packages: [], visited: new Set() });
    S.bp = Hx.brandPops(C.TODAY);
    // opening stock: 10–20 days of each product's recent velocity, cannabis in two to four tagged packages
    PRODUCTS.forEach((p) => {
      const v = Math.max(0.3, velocity(p)), total = Math.max(8, Math.round(v * rng.range(10, 20))), n = p.cannabis ? rng.int(2, 4) : 1;
      for (let k = 0; k < n; k++) S.packages.push(newPackage(p, Math.max(2, Math.round(total / n)), -rng.range(2, 40) * 1440));
    });
    planDay();
  }
  // today's visitors: members visit with probability 1 − exp(−r × mult), new sign-ups and guests arrive Poisson; each gets
  // an arrival minute from the hourly traffic curve
  function planDay() {
    const rng = S.rng, H = S.H, mult = C.DOW[C.dow(C.TODAY)] * C.annual(C.TODAY);
    S.mult = mult;
    const arr = [];
    H.cust.forEach((c) => { if (c.joined < C.TODAY && C.TODAY < c.churn && rng.u() < 1 - Math.exp(-c.r * mult)) arr.push({ cust: c, name: c.name, age: c.age, outOfState: c.outOfState }); });
    const joins = rng.poisson(11 * C.DOW[C.dow(C.TODAY)]);
    for (let k = 0; k < joins; k++) { const c = makeMember(rng); arr.push({ cust: c, name: c.name, age: c.age, outOfState: c.outOfState, isNew: true }); }
    const g = rng.poisson(68 * mult);
    for (let k = 0; k < g; k++) arr.push({ cust: null, name: rng.pick(["Sam", "Taylor", "Chris", "Pat", "Drew", "Jamie", "Casey", "Riley", "Kai", "Robin"]) + " " + "ABCDEFGHJKLMNPRSTW"[rng.int(0, 17)] + ".", age: rng.chance(0.02) ? rng.int(18, 20) : rng.int(21, 74), outOfState: rng.chance(0.12) });
    arr.forEach((a) => { a.at = Hx.minuteOfDay(rng) + rng.u(); });
    S.arrivals = arr.sort((a, b) => a.at - b.at);
    S.expected = arr.length;
  }
  function makeMember(rng, name) { // a sign-up today (same generator as the history's roster)
    const H = S.H;
    const c = { i: H.cust.length, id: "M" + String(10000 + H.cust.length), name: name || rng.pick(["Elena", "Marcus", "Priya", "Owen", "Jada", "Leo"]) + " " + rng.pick(["Navarro", "Pierce", "Okafor", "Lindqvist", "Hayes"]),
      joined: C.TODAY, churn: C.TODAY + 9999, r: 1 / 12, age: rng.int(21, 70), outOfState: false, texts: rng.chance(0.55),
      cw: new Float32Array(C.CANNABIS_CATS.map((k) => C.CAT_DEMAND[k] * Math.exp(rng.normal(0, 0.8)))), bw: new Float32Array(C.BRANDS.map(() => Math.exp(rng.normal(0, 0.7)))) };
    H.cust.push(c); growCustomer(H);
    return c;
  }
  function growCustomer(H) { // extend the per-customer roll-up arrays by one slot
    const X = H.C, N = H.cust.length, ext = (a, n) => { const b = new a.constructor(n); b.set(a.subarray(0, Math.min(a.length, n))); return b; };
    ["spend", "visits", "v90", "maxShare"].forEach((k) => { X[k] = ext(X[k], N); });
    ["first", "last"].forEach((k) => { const b = ext(X[k], N); b[N - 1] = -1; X[k] = b; });
    X.bSpend = ext(X.bSpend, N * Hx.NB); X.cSpend = ext(X.cSpend, N * Hx.NC);
    const st = new Int32Array(N + 1); st.set(X.start); st[N] = X.start[N - 1]; X.start = st;
  }
  function newPackage(p, units, t) {
    const rng = S.rng, harvest = new Date(START.getTime() + (t - rng.range(40, 120) * 1440) * 60000);
    const base = { p, units, start: units, received: t, unitCost: Math.round(C.costAt(p, C.TODAY) * rng.range(0.96, 1.04) * 100) / 100, counted: units };
    if (!p.cannabis) return Object.assign(base, { tag: null, lot: "L" + rng.int(1000, 9999), vendor: C.BRANDS[p.brand].name });
    return Object.assign(base, { tag: "SIM-" + String(S.nextTag++).padStart(7, "0"), batch: `B${rng.int(1000, 9999)}`, harvest, tested: new Date(harvest.getTime() + rng.range(10, 25) * 86400000),
      lab: rng.pick(["Lab A (fictional)", "Lab B (fictional)"]), thc: p.pot ? +(p.pot * rng.range(0.95, 1.05)).toFixed(1) : null });
  }
  function stock(p) { let s = 0; for (const k of S.packages) if (k.p === p && !k.incoming) s += k.units; return s; }
  function log(title, sub, cls = "") { S.feed.push({ seq: ++S.seq, t: S.t, title, sub, cls }); if (S.feed.length > 300) S.feed.shift(); }
  function sell(items, who, staff, cust) {
    const sh = Hx.cartShare(items);
    if (sh.total > 1 + 1e-9) { S.blocked++; log("Sale blocked at the register", `${who}: cart would reach ${(sh.total * 100).toFixed(0)}% of the daily personal use amount`, "warn"); return null; }
    for (const { p, qty } of items) if (stock(p) < qty) return null;
    let sub = 0, cogs = 0, taxC = 0, taxG = 0, taxE = 0; const lines = [];
    for (const { p, qty } of items) {
      let left = qty, cost = 0;
      for (const k of S.packages.filter((x) => x.p === p && x.units > 0 && !x.incoming).sort((a, b) => a.received - b.received)) { const n = Math.min(left, k.units); k.units -= n; left -= n; cost += n * k.unitCost; if (!left) break; }
      const price = p.price, rv = price * qty;
      sub += rv; cogs += cost;
      if (p.taxKind === "cannabis") taxC += rv * p.tax; else if (p.taxKind === "esd") taxE += rv * p.tax; else taxG += rv * p.tax;
      lines.push({ p, qty, price, cost: cost / qty });
    }
    const sale = { id: "S" + String(S.nextSale++).padStart(5, "0"), t: S.t, who, staff, cust: cust ? cust.i : -1, lines, sub, cogs, taxC, taxG, taxE, tax: taxC + taxG + taxE, share: sh };
    S.sales.push(sale);
    if (cust) { Hx.applySale(S.H, cust.i, sale, C.TODAY); S.visited.add(cust.i); }
    return sale;
  }
  const avail = (p) => stock(p) > 0;
  function step(dt) { // minutes
    const rng = S.rng;
    S.t += dt;
    if (C.HOURS.open + S.t / 60 >= C.HOURS.close) return;
    while (S.arrivals.length && S.arrivals[0].at <= S.t) S.queue.push(Object.assign(S.arrivals.shift(), { at: S.t }));
    S.staff.forEach((st) => {
      if (st.cust && S.t >= st.busyUntil) {
        const c = st.cust; st.cust = null;
        if (c.age < R.minAge) { log("ID check: under 21, turned away", `${c.name} · age ${c.age}`, "crit"); return; }
        const items = Hx.basket(rng, c.cust, C.TODAY, S.bp, avail);
        if (rng.chance(0.04) && stock(OVER) >= 4) items.push({ p: OVER, qty: 4 });
        if (!items.length) return;
        let sale = sell(items, c.name, st.name, c.cust);
        if (!sale) { const trimmed = items.filter((x) => x.p !== OVER || x.qty < 4); sale = trimmed.length ? sell(trimmed, c.name, st.name, c.cust) : null; }
        if (sale) {
          const tag = c.cust ? (c.isNew ? " · new member" : ` · member since ${C.dateOf(c.cust.joined).getUTCFullYear()}`) : "";
          log(`Sale ${sale.id} · ${K.fmt.usd(sale.sub + sale.tax, 2)}`, `${c.name}${c.outOfState ? " (out-of-state ID)" : ""}${tag} · ${sale.lines.map((l) => l.qty + "× " + l.p.name).join(", ")} · ${st.name}`, "ok");
        }
      }
      if (!st.cust && S.queue.length) { st.cust = S.queue.shift(); st.busyUntil = S.t + rng.range(3, 7); }
    });
    // shrink: now and then a cannabis unit leaves without a sale record (damage, mis-picks), found at the count
    if (rng.u() < 0.003 * dt) { const k = rng.pick(S.packages.filter((x) => x.p.cannabis && x.units > 2 && !x.incoming)); if (k) { k.units -= 1; k.shrink = (k.shrink || 0) + 1; } }
    // reorders: under about two days of supply, order two weeks' worth; cannabis arrives on a seed-to-sale manifest
    PRODUCTS.forEach((p) => {
      const v = Math.max(0.3, velocity(p)), st = stock(p);
      if (st < Math.max(4, 2 * v) && !S.packages.some((k) => k.p === p && k.incoming)) {
        const k = newPackage(p, Math.max(6, Math.round(14 * v)), S.t + rng.range(60, 240)); k.incoming = true; S.packages.push(k);
        log(`Reorder placed: ${p.name}`, p.cannabis ? `${k.start} units on manifest ${k.batch} · ${C.BRANDS[p.brand].name}` : `${k.start} units from ${k.vendor} (no seed-to-sale tag)`, "info");
      }
    });
    S.packages.forEach((k) => { if (k.incoming && S.t >= k.received) { k.incoming = false; log(`Received into inventory: ${k.p.name}`, k.tag ? `${k.start} units · tag ${k.tag} · batch ${k.batch}` : `${k.start} units · lot ${k.lot}`, "ok"); } });
  }
  function runCount() {
    // physical count vs system for cannabis, by category; beyond the threshold an investigation opens
    const by = {};
    S.packages.filter((k) => !k.incoming && k.p.cannabis).forEach((k) => { const c = k.p.cat; by[c] = by[c] || { sys: 0, phys: 0 }; by[c].sys += k.units + (k.shrink || 0); by[c].phys += k.units; });
    const rows = Object.entries(by).map(([c, v]) => ({ cat: c, sys: v.sys, phys: v.phys, pct: v.sys ? (v.sys - v.phys) / v.sys : 0 }));
    const count = { t: S.t, rows };
    S.counts.push(count);
    rows.filter((r) => r.pct > R.discrepancy.pct).forEach((r) => { S.investigations.push({ t: S.t, cat: r.cat, pct: r.pct, due: S.t + 24 * 60, report: S.t + R.discrepancy.reportDays * 1440, status: "open" }); log(`Discrepancy over 0.5%: ${CAT[r.cat]}`, `${r.sys - r.phys} units (${(r.pct * 100).toFixed(1)}%) · investigation must begin within 1 business day`, "crit"); });
    S.packages.forEach((k) => { k.shrink = 0; });
    return count;
  }
  function act(a, replay) {
    if (!replay) { a.t = S.t; S.actions.push(a); }
    if (a.type === "count") runCount();
    else if (a.type === "sale") return sell(a.items.map((x) => ({ p: PRODUCTS.find((p) => p.id === x.id), qty: x.qty })), a.who, "You", a.cust >= 0 ? S.H.cust[a.cust] : null);
    else if (a.type === "join") { const c = makeMember(K.RNG(a.salt), a.name); log("New loyalty member", `${c.name} · ${c.id}`, "info"); return c; }
    else if (a.type === "resolve") { const i = S.investigations[a.i]; if (i) { i.status = "resolved"; i.resolved = S.t; } }
  }
  function advance(min) { const n = Math.round(min); for (let i = 0; i < n; i++) step(1); }
  const now = () => new Date(START.getTime() + S.t * 60000);
  function shareState() { return { s: S.seed, t: S.t, a: S.actions.slice() }; }
  function restore(st) { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - S.t); act(a, true); S.actions.push(a); }); advance(st.t - S.t); }
  // a member to "scan" at the register: someone active who hasn't been in today
  function randomMember(rnd) { const H = S.H; for (let k = 0; k < 200; k++) { const i = Math.floor(rnd() * H.cust.length), seg = Hx.segment(H, i, C.TODAY); if (!S.visited.has(i) && ["regular", "monthly", "occasional", "new"].includes(seg)) return H.cust[i]; } return H.cust[0]; }
  const tMin = (d) => new Date(START.getTime() + d * 60000);
  root.Store = { S, PRODUCTS, CAT, STAFF, reset, step, advance, act, now, share: shareState, restore, stock, cartShare: Hx.cartShare, sell, runCount, START, velocity, randomMember, tMin };
})(typeof window !== "undefined" ? window : globalThis);
