/* history.js — 13 months of simulated store history (Nov 1, 2025 → Dec 3, 2026) behind the live day: a loyalty roster
   whose members join, visit at their own rates and drift away, guests without accounts, every basket built from the
   member's tastes and the brands on the shelf that day, at that day's shelf price and wholesale cost. Transactions are
   kept in typed arrays (about 110k of them) with daily, brand, category and customer roll-ups. All people are invented. */
(function (root) {
  "use strict";
  const K = root.Kit, C = root.Catalog, R = root.MD_RULES;
  const P = C.PRODUCTS, NB = C.BRANDS.length, NP = P.length, ND = C.TODAY;
  const CI = Object.fromEntries(C.CAT_KEYS.map((c, i) => [c, i])), NC = C.CAT_KEYS.length, NCC = C.CANNABIS_CATS.length;
  const BY_CAT = C.CANNABIS_CATS.map((c) => P.filter((p) => p.cat === c));
  const ACCESSORIES = P.filter((p) => p.cat === "accessory"), APPAREL = P.filter((p) => p.cat === "apparel"), BATTERY = P.find((p) => p.cat === "battery");
  const GLOBAL_CW = C.CANNABIS_CATS.map((c) => C.CAT_DEMAND[c]);
  const FIRST = ["Sam", "Taylor", "Chris", "Pat", "Drew", "Jamie", "Casey", "Riley", "Kai", "Robin", "Avery", "Quinn", "Devon", "Shawn", "Harper", "Rowan", "Maya", "Luis", "Grace", "Andre",
    "Nina", "Omar", "Tessa", "Marcus", "Priya", "Elena", "Jonah", "Keisha", "Victor", "Lena", "Malik", "Hannah", "Diego", "Aisha", "Colin", "Renee", "Tomas", "Bianca", "Gavin", "Jada",
    "Felix", "Imani", "Wes", "Carmen", "Owen", "Dana", "Rafael", "Simone", "Ian", "Monique", "Leo", "Paige", "Darius", "Noelle", "Hector", "Joy", "Brendan", "Talia", "Curtis", "Mei"];
  const LAST = ["Rivera", "Okafor", "Brennan", "Castillo", "Nguyen", "Holloway", "Patel", "Whitaker", "Mensah", "Larkin", "Delgado", "Foster", "Kowalski", "Ambrose", "Hayes", "Moreno", "Sutton", "Ibarra",
    "Coleman", "Danvers", "Quintero", "Reyes", "Fairchild", "Osei", "Bishop", "Lindqvist", "Marsh", "Tran", "Gallagher", "Pruitt", "Abernathy", "Yoon", "Calloway", "Dubois", "Everett", "Haddad",
    "Kimura", "Laurent", "Mbeki", "Navarro", "Ogden", "Pierce", "Rasmussen", "Salazar", "Thorne", "Underwood", "Vance", "Winslow", "Zeller", "Barlow", "Crane", "Ellison", "Grady", "Hollis"];
  const ACQ_PER_DAY = 11, CHURN_DAYS = 300, START_MEMBERS = 2050, GUESTS_PER_DAY = 68, MEAN_RATE = 1 / 12;

  // ---- the daily personal use amount, as shares of each category's limit (shared with the register)
  function shareOf(p, qty) { if (!p.bucket) return 0; return p.bucket === "flower" ? p.g * qty / R.limits.flower : p.bucket === "concentrate" ? p.g * qty / R.limits.concentrate : p.mg * qty / R.limits.thc_mg; }
  function cartShare(items) { const b = { flower: 0, concentrate: 0, thc: 0 }; items.forEach(({ p, qty }) => { if (p.bucket) b[p.bucket] += shareOf(p, qty); }); return Object.assign(b, { total: b.flower + b.concentrate + b.thc }); }

  function makeCustomer(rng, id, joined) {
    const lnSig = 0.9, mu = Math.log(MEAN_RATE) - lnSig * lnSig / 2;
    const cw = new Float32Array(NCC), bw = new Float32Array(NB);
    C.CANNABIS_CATS.forEach((c, k) => { cw[k] = C.CAT_DEMAND[c] * Math.exp(rng.normal(0, 0.8)); });
    for (let b = 0; b < NB; b++) bw[b] = Math.exp(rng.normal(0, 0.7));
    return { i: id, id: "M" + String(10000 + id), name: rng.pick(FIRST) + " " + rng.pick(LAST), joined, churn: joined + Math.ceil(-Math.log(1 - rng.u()) * CHURN_DAYS) + (joined < 0 ? -joined : 0),
      r: Math.min(0.6, Math.exp(rng.normal(mu, lnSig))), age: rng.int(21, 76), outOfState: rng.chance(0.06), texts: rng.chance(0.55), cw, bw };
  }

  // A basket for one visit on day d: categories from the customer's tastes, products weighted by brand momentum and the
  // customer's brand affinity; items that would push the cart past the daily personal use amount are left out.
  function basket(rng, cust, d, bp, avail) {
    const cw = cust ? cust.cw : GLOBAL_CW, items = [], day = bp.cands || dayCands(bp);
    const n = rng.weighted(SIZES, SIZE_W);
    for (let k = 0; k < n; k++) {
      const ci = rng.weighted(CAT_IDX, cw);
      let cands = day[ci].p, w = day[ci].w;
      if (avail) { const keep = cands.map(avail); cands = cands.filter((_, j) => keep[j]); w = w.filter((_, j) => keep[j]); }
      if (!cands.length) continue;
      const p = rng.weighted(cands, cust ? w.map((x, j) => x * cust.bw[cands[j].brand]) : w);
      const qty = rng.chance(0.15) ? 2 : 1, ex = items.find((x) => x.p === p), trial = items.map((x) => ({ p: x.p, qty: x.qty + (x.p === p ? qty : 0) }));
      if (!ex) trial.push({ p, qty });
      if (cartShare(trial).total > 1 + 1e-9) continue;
      if (ex) ex.qty += qty; else items.push({ p, qty });
    }
    const vape = items.some((x) => x.p.cat === "vape"), dec = bp.dec != null ? bp.dec : C.dateOf(d).getUTCMonth() === 11;
    const add = (p) => { if (p && bp[p.brand] > 0 && (!avail || avail(p))) items.push({ p, qty: 1 }); };
    if (vape && rng.chance(0.06)) add(BATTERY);
    if (rng.chance(0.11)) add(rng.weighted(ACCESSORIES, ACCESSORIES.map((p) => p.pop)));
    if (rng.chance(dec ? 0.05 : 0.012)) add(rng.pick(APPAREL));
    return items;
  }
  const SIZES = [1, 2, 3, 4], SIZE_W = [46, 34, 15, 5], CAT_IDX = [0, 1, 2, 3, 4, 5, 6];
  function dayCands(bp) { // products on the shelf by category for one day, with their base weights
    bp.cands = BY_CAT.map((ps) => { const p = ps.filter((q) => bp[q.brand] > 0); return { p, w: p.map((q) => q.pop * bp[q.brand]) }; });
    return bp.cands;
  }
  function brandPops(d) { const bp = new Float32Array(NB); for (let b = 0; b < NB; b++) bp[b] = C.brandPop(b, d); return bp; }
  function minuteOfDay(rng) { // minutes after opening, following the hourly traffic curve
    let x = rng.u() * C.WEIGHT_MIN;
    for (let h = C.HOURS.open; h < C.HOURS.close; h++) { const w = C.hourWeight(h) * 60; if (x < w) return (h - C.HOURS.open) * 60 + Math.floor(x / C.hourWeight(h)); x -= w; }
    return (C.HOURS.close - C.HOURS.open) * 60 - 1;
  }
  const monthIndex = (d) => { const x = C.dateOf(d); return (x.getUTCFullYear() - 2025) * 12 + x.getUTCMonth() - 10; }; // Nov 2025 = 0
  const MONTHS = [...Array(14)].map((_, m) => new Date(Date.UTC(2025, 10 + m, 1)));

  function generate(seed) {
    const rng = K.RNG((seed || 20261124) ^ 0x5eed);
    const H = { seed, days: ND, cust: [], closed: new Uint8Array(ND), mult: new Float32Array(ND) };
    // transactions (typed arrays, grown as needed)
    let cap = 150000, lcap = 360000, nT = 0, nL = 0;
    let tDay = new Uint16Array(cap), tMin = new Uint16Array(cap), tCust = new Int32Array(cap), tStaff = new Uint8Array(cap), tL0 = new Uint32Array(cap), tN = new Uint8Array(cap), tShare = new Float32Array(cap);
    let lProd = new Uint16Array(lcap), lQty = new Uint8Array(lcap), lPrice = new Float32Array(lcap), lCost = new Float32Array(lcap);
    const grow = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };
    // daily roll-ups
    const D = {
      rev: new Float64Array(ND), cogs: new Float64Array(ND), revC: new Float64Array(ND), revG: new Float64Array(ND), cogsC: new Float64Array(ND), cogsG: new Float64Array(ND),
      taxC: new Float64Array(ND), taxG: new Float64Array(ND), taxE: new Float64Array(ND), memRev: new Float64Array(ND), tx: new Uint16Array(ND), memTx: new Uint16Array(ND), newMem: new Uint16Array(ND),
      catRev: new Float32Array(ND * NC), catCogs: new Float32Array(ND * NC), brandRev: new Float32Array(ND * NB), brandCogs: new Float32Array(ND * NB), brandUnits: new Float32Array(ND * NB),
      prodUnits: new Uint16Array(ND * NP),
    };
    H.D = D;
    // 1) the calendar: each day's traffic multiplier (day of week × season × holiday × noise) and new sign-ups
    let MMAX = 0;
    const joinsOn = new Uint16Array(ND);
    for (let d = 0; d < ND; d++) {
      const hol = C.holidayOn(d);
      joinsOn[d] = d === 0 ? 0 : rng.poisson(ACQ_PER_DAY * C.DOW[C.dow(d)]);
      if (hol && hol.closed) { H.closed[d] = 1; joinsOn[d] = 0; continue; }
      H.mult[d] = C.DOW[C.dow(d)] * C.annual(d) * (hol ? hol.mult : 1) * Math.exp(rng.normal(0, 0.06));
      MMAX = Math.max(MMAX, H.mult[d]);
    }
    // 2) the roster: members on file at the start, then each day's sign-ups (their first purchase is that day)
    for (let k = 0; k < START_MEMBERS; k++) H.cust.push(makeCustomer(rng, H.cust.length, -rng.int(1, 900)));
    const joiners = [...Array(ND)].map(() => []);
    for (let d = 0; d < ND; d++) for (let k = 0; k < joinsOn[d]; k++) { const c = makeCustomer(rng, H.cust.length, d); H.cust.push(c); joiners[d].push(c); }
    // 3) visit days per member: candidate visits at rate r × MMAX, kept with probability mult[d] / MMAX, at most one per
    //    day, so a member visits on day d with probability 1 − exp(−r × mult[d])
    const visitors = [...Array(ND)].map(() => []);
    for (const c of H.cust) {
      let t = Math.max(0, c.joined + 1), lastDay = -1;
      const end = Math.min(ND, c.churn), rate = c.r * MMAX;
      while (true) {
        t += -Math.log(1 - rng.u()) / rate; const d = Math.floor(t);
        if (d >= end) break;
        if (d !== lastDay && rng.u() < H.mult[d] / MMAX) { visitors[d].push(c); lastDay = d; }
      }
    }
    const record = (d, c, items) => {
      if (nT >= cap) { cap *= 1.5; cap |= 0; tDay = grow(tDay, cap); tMin = grow(tMin, cap); tCust = grow(tCust, cap); tStaff = grow(tStaff, cap); tL0 = grow(tL0, cap); tN = grow(tN, cap); tShare = grow(tShare, cap); }
      if (nL + items.length >= lcap) { lcap *= 1.5; lcap |= 0; lProd = grow(lProd, lcap); lQty = grow(lQty, lcap); lPrice = grow(lPrice, lcap); lCost = grow(lCost, lcap); }
      tDay[nT] = d; tMin[nT] = minuteOfDay(rng); tCust[nT] = c ? c.i : -1; tStaff[nT] = rng.int(0, 3); tL0[nT] = nL; tN[nT] = items.length; tShare[nT] = cartShare(items).total;
      for (const { p, qty } of items) {
        const pr = C.priceAt(p, d), co = C.costAt(p, d), rv = pr * qty, cg = co * qty;
        lProd[nL] = p.i; lQty[nL] = qty; lPrice[nL] = pr; lCost[nL] = co; nL++;
        D.rev[d] += rv; D.cogs[d] += cg; if (c) D.memRev[d] += rv;
        if (p.cannabis) { D.revC[d] += rv; D.cogsC[d] += cg; } else { D.revG[d] += rv; D.cogsG[d] += cg; }
        if (p.taxKind === "cannabis") D.taxC[d] += rv * p.tax; else if (p.taxKind === "esd") D.taxE[d] += rv * p.tax; else D.taxG[d] += rv * p.tax;
        const ci = d * NC + CI[p.cat], bi = d * NB + p.brand; D.catRev[ci] += rv; D.catCogs[ci] += cg; D.brandRev[bi] += rv; D.brandCogs[bi] += cg; D.brandUnits[bi] += qty; D.prodUnits[d * NP + p.i] += qty;
      }
      D.tx[d]++; if (c) D.memTx[d]++;
      nT++;
    };
    // 4) the days themselves, in order
    for (let d = 0; d < ND; d++) {
      if (H.closed[d]) continue;
      const bp = brandPops(d); bp.dec = C.dateOf(d).getUTCMonth() === 11;
      for (const c of visitors[d]) { const it = basket(rng, c, d, bp); if (it.length) record(d, c, it); }
      for (const c of joiners[d]) { let it = basket(rng, c, d, bp); if (!it.length) it = basket(rng, c, d, bp); if (it.length) record(d, c, it); D.newMem[d]++; }
      const g = rng.poisson(GUESTS_PER_DAY * H.mult[d]);
      for (let k = 0; k < g; k++) { const it = basket(rng, null, d, bp); if (it.length) record(d, null, it); }
    }
    H.MMAX = MMAX;
    H.T = { n: nT, day: tDay, min: tMin, cust: tCust, staff: tStaff, l0: tL0, nl: tN, share: tShare, dayStart: new Int32Array(ND + 1) };
    for (let t = 0; t < nT; t++) H.T.dayStart[tDay[t] + 1]++;            // transactions are stored in day order
    for (let d = 0; d < ND; d++) H.T.dayStart[d + 1] += H.T.dayStart[d];
    H.L = { n: nL, prod: lProd, qty: lQty, price: lPrice, cost: lCost };
    indexCustomers(H);
    return H;
  }

  // per-customer roll-ups and a transaction index (CSR)
  function indexCustomers(H) {
    const N = H.cust.length, T = H.T, L = H.L;
    const spend = new Float64Array(N), visits = new Uint16Array(N), first = new Int16Array(N).fill(-1), last = new Int16Array(N).fill(-1), v90 = new Uint16Array(N), maxShare = new Float32Array(N);
    const bSpend = new Float32Array(N * NB), cSpend = new Float32Array(N * NC), start = new Int32Array(N + 1);
    for (let t = 0; t < T.n; t++) { const c = T.cust[t]; if (c >= 0) start[c + 1]++; }
    for (let c = 0; c < N; c++) start[c + 1] += start[c];
    const fill = start.slice(0, N), list = new Int32Array(start[N]);
    for (let t = 0; t < T.n; t++) {
      const c = T.cust[t]; if (c < 0) continue;
      list[fill[c]++] = t; const d = T.day[t];
      visits[c]++; if (first[c] < 0) first[c] = d; last[c] = d; if (d >= ND - 90) v90[c]++; if (T.share[t] > maxShare[c]) maxShare[c] = T.share[t];
      for (let l = T.l0[t], e = l + T.nl[t]; l < e; l++) { const p = P[L.prod[l]], v = L.price[l] * L.qty[l]; spend[c] += v; bSpend[c * NB + p.brand] += v; cSpend[c * NC + CI[p.cat]] += v; }
    }
    H.C = { spend, visits, first, last, v90, maxShare, bSpend, cSpend, start, list, today: new Map() };
  }

  // a live-day sale by a member updates their roll-ups
  function applySale(H, ci, sale, day) {
    const X = H.C; X.spend[ci] += sale.sub; X.visits[ci]++; if (X.first[ci] < 0) X.first[ci] = day; X.last[ci] = day; X.v90[ci]++; X.maxShare[ci] = Math.max(X.maxShare[ci], sale.share.total);
    sale.lines.forEach((l) => { const v = l.price * l.qty; X.bSpend[ci * NB + l.p.brand] += v; X.cSpend[ci * NC + CI[l.p.cat]] += v; });
    if (!X.today.has(ci)) X.today.set(ci, []); X.today.get(ci).push(sale);
  }

  function txn(H, t) {
    const T = H.T, L = H.L, lines = [];
    let sub = 0, cogs = 0;
    for (let l = T.l0[t], e = l + T.nl[t]; l < e; l++) { const p = P[L.prod[l]]; lines.push({ p, qty: L.qty[l], price: L.price[l], cost: L.cost[l] }); sub += L.price[l] * L.qty[l]; cogs += L.cost[l] * L.qty[l]; }
    return { day: T.day[t], min: T.min[t], staff: T.staff[t], lines, sub, cogs, share: T.share[t] };
  }
  function custTxns(H, ci) { const X = H.C, out = []; for (let k = X.start[ci]; k < X.start[ci + 1]; k++) out.push(txn(H, X.list[k])); return out; }
  function segment(H, ci, today) {
    const X = H.C, c = H.cust[ci], since = today - X.last[ci];
    if (X.visits[ci] === 0) return "none";
    if (c.joined >= today - 30) return "new";
    if (since > 90) return "lapsed";
    if (since > 45) return "lapsing";
    return X.v90[ci] >= 9 ? "regular" : X.v90[ci] >= 3 ? "monthly" : "occasional";
  }
  const SEGMENTS = { new: ["New (joined in the last 30 days)", "var(--c4)"], regular: ["Regulars (9+ visits in 90 days)", "var(--c1)"], monthly: ["Monthly (3–8 visits in 90 days)", "var(--c3)"],
    occasional: ["Occasional (1–2 visits in 90 days)", "var(--c2)"], lapsing: ["Lapsing (last visit 46–90 days ago)", "var(--warn)"], lapsed: ["Lapsed (no visit in 90+ days)", "var(--crit)"] };
  function cohorts(H) { // monthly join cohorts × months since joining: share with at least one visit
    const N = H.cust.length, X = H.C, T = H.T, rows = [];
    const seen = new Map();
    for (let c = 0; c < N; c++) { const j = H.cust[c].joined; if (j < 0) continue; const m0 = monthIndex(j); if (m0 > 12) continue; const set = new Set(); for (let k = X.start[c]; k < X.start[c + 1]; k++) set.add(monthIndex(T.day[X.list[k]]) - m0); if (!seen.has(m0)) seen.set(m0, []); seen.get(m0).push(set); }
    for (let m0 = 0; m0 <= 12; m0++) { const g = seen.get(m0) || []; const ret = []; for (let k = 0; k <= 12 - m0; k++) ret.push(g.length ? g.filter((s) => s.has(k)).length / g.length : NaN); rows.push({ month: MONTHS[m0], size: g.length, ret }); }
    return rows;
  }
  // monthly sums of a per-day array (full months Nov 2025 – Nov 2026)
  function monthly(arr, stride = 1, off = 0) { const out = new Float64Array(13); for (let d = 0; d < ND; d++) { const m = monthIndex(d); if (m < 13) out[m] += arr[d * stride + off]; } return Array.from(out); }

  // the house brand the store sold each week (Bayleaf Select flower & pre-rolls, and the gummies), at the store's recorded
  // wholesale cost: when the group grows and processes its own, these are the intercompany shipments that supplied it
  function houseDemand(H) {
    const house = C.BI.bayleaf, fl = P.filter((p) => p.brand === house && (p.cat === "flower" || p.cat === "preroll")), gm = P.filter((p) => p.brand === house && p.cat === "edible");
    const out = { flower: [], gummy: [] };
    for (let w = 0; w * 7 < ND; w++) {
      let g = 0, fv = 0, u = 0, gv = 0;
      for (let d = w * 7; d < Math.min(ND, w * 7 + 7); d++) {
        fl.forEach((p) => { const n = H.D.prodUnits[d * NP + p.i]; g += n * p.g; fv += n * C.costAt(p, d); });
        gm.forEach((p) => { const n = H.D.prodUnits[d * NP + p.i]; u += n; gv += n * C.costAt(p, d); });
      }
      if (g) out.flower.push({ day: w * 7, lb: g / 453.592, value: fv });
      if (u) out.gummy.push({ day: w * 7, units: u, value: gv });
    }
    return out;
  }

  root.History = { generate, houseDemand, applySale, basket, brandPops, shareOf, cartShare, txn, custTxns, segment, SEGMENTS, cohorts, monthly, monthIndex, MONTHS, CI, NC, NB, NP, ND, minuteOfDay };
})(typeof window !== "undefined" ? window : globalThis);
