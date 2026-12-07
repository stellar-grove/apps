/* plant.js — Kennebec Works (fictional), ported from tara ops/apparel_capacity/model.py.
   Functions marked PORTED mirror the Python line for line; check.js runs them on the research's reference season and
   must reproduce its metrics. Live (below the port) drives the plant floor day by day from the app's own seeded demand. */
(function (root) {
  "use strict";
  const D = root.LD_DATA, C = Object.assign({}, D.consts);
  const nF = C.FITS.length, nW = C.WASHES.length, nS = C.SIZES.length, N = nF * nW * nS;

  function skuIndex(f, w, s) { return (f * nW + w) * nS + s; } // PORTED
  function shares() { // PORTED
    const out = [];
    for (let f = 0; f < nF; f++) for (let w = 0; w < nW; w++) for (let s = 0; s < nS; s++) out.push(C.FIT_SHARE[f] * C.WASH_SHARE[w] * C.SIZE_SHARE[s]);
    let tot = 0; for (const x of out) tot += x;
    return out.map((x) => x / tot);
  }
  function working(t) { return t % 7 !== 6; } // PORTED
  function planFactor(t) { // PORTED
    let m = C.WEEKDAY[t % 7];
    for (const [a, b, x] of C.EVENTS) if (a <= t && t <= b) m *= x;
    return m;
  }
  function expCap(t) { return working(t) ? C.CAP * C.EXP_U : 0.0; } // PORTED

  function newState(prior) { // PORTED
    const n = prior.length;
    return { t: 0, stock: new Array(n).fill(0.0), fc: prior.slice(), queue: [], shipped: 0.0, wait_sum: 0.0, within7: 0.0, lost: 0.0, made: 0.0,
      stock_days: 0.0, from_stock: 0.0, queued: 0.0, broken_naive: 0.0, broken_model: 0.0, err_model: 0.0, err_naive: 0.0,
      series: { demand: [], made: [], backlog: [], stock: [], lost: [], wait: [] } };
  }
  function quote(st, t, qty) { // PORTED
    let ahead = 0.0;
    for (const c of st.queue) ahead += c[2];
    const need = ahead + qty;
    let cum = 0.0, h = 0;
    while (cum < need - 1e-9 && h < 400) { cum += expCap(t + h); h += 1; }
    return h + C.BUFFER;
  }
  function targets(st, t, cover, look) { // PORTED
    let tot = 0; for (const f of st.fc) tot += f;
    if (tot <= 0) return new Array(st.fc.length).fill(0.0);
    let coverSum = 0.0;
    for (let k = 1; k <= cover; k++) coverSum += tot * planFactor(t + k);
    let need = 0.0, run = 0.0;
    for (let k = 1; k <= look; k++) { run += tot * planFactor(t + k) - expCap(t + k); if (run > need) need = run; }
    return st.fc.map((f) => f / tot * (coverSum + need));
  }
  function step(st, demandT, outT, policy, cover = C.COVER, look = C.LOOK) { // PORTED
    const t = st.t, stock = st.stock;
    let dayLost = 0.0;
    // 1. orders: fill from stock, queue the rest with both promises
    for (let s = 0; s < demandT.length; s++) {
      const d = demandT[s];
      if (d <= 0) continue;
      const fill = Math.min(stock[s], d);
      if (fill > 0) { stock[s] -= fill; st.shipped += fill; st.wait_sum += fill; st.within7 += fill; st.from_stock += fill; }
      const rest = d - fill;
      if (rest > 1e-9) { st.queue.push([t, s, rest, quote(st, t, rest)]); st.queued += rest; }
    }
    // 2. over-patient customers cancel
    for (const c of st.queue) if (t - c[0] > C.PATIENCE) { const x = c[2] * C.CANCEL; c[2] -= x; st.lost += x; dayLost += x; }
    // 3. sew the backlog, oldest first
    let cap = outT, made = 0.0;
    const keep = [];
    for (const c of st.queue) {
      if (cap > 1e-9 && c[2] > 1e-9) {
        const take = Math.min(c[2], cap);
        cap -= take; made += take; c[2] -= take;
        const wait = t - c[0] + 1;
        st.shipped += take; st.wait_sum += take * wait;
        if (wait <= 7) st.within7 += take;
        if (wait > C.NAIVE_PROMISE) st.broken_naive += take;
        if (wait > c[3]) st.broken_model += take;
        st.err_model += take * Math.abs(wait - (c[3] - C.BUFFER));
        st.err_naive += take * Math.abs(wait - C.NAIVE_PROMISE);
      }
      if (c[2] > 1e-9) keep.push(c);
    }
    st.queue = keep;
    // 4. the plan builds stock with what is left
    if (policy === "plan" && cap > 1e-9) {
      const tgt = targets(st, t, cover, look);
      const gaps = stock.map((v, s) => Math.max(0.0, tgt[s] - v));
      let g = 0; for (const x of gaps) g += x;
      if (g > 1e-9) { const add = Math.min(cap, g); for (let s = 0; s < stock.length; s++) stock[s] += gaps[s] * add / g; made += add; }
    }
    // 5. forecast update on de-seasonalised demand
    const pf = planFactor(t);
    for (let s = 0; s < demandT.length; s++) st.fc[s] = C.ALPHA * demandT[s] / pf + (1 - C.ALPHA) * st.fc[s];
    st.made += made;
    let backlog = 0.0; for (const c of st.queue) backlog += c[2];
    let inv = 0; for (const v of stock) inv += v;
    st.stock_days += inv;
    let dsum = 0; for (const v of demandT) dsum += v;
    const sr = st.series;
    sr.demand.push(dsum); sr.made.push(made); sr.backlog.push(backlog); sr.stock.push(inv); sr.lost.push(dayLost);
    sr.wait.push(st.shipped > 0 ? st.wait_sum / st.shipped : 0.0);
    st.t = t + 1;
  }
  function metrics(st) { // PORTED
    const days = Math.max(1, st.t), sh = Math.max(1e-9, st.shipped), q = Math.max(1e-9, st.shipped - st.from_stock);
    let backlog = 0.0; for (const c of st.queue) backlog += c[2];
    const avgStock = st.stock_days / days;
    return { shipped: st.shipped, lost: st.lost, backlog_end: backlog, made: st.made, mean_wait: st.wait_sum / sh, within7: st.within7 / sh,
      from_stock: st.from_stock / sh, kept_naive: 1 - st.broken_naive / sh, kept_model: 1 - st.broken_model / sh, mae_model: st.err_model / q,
      mae_naive: st.err_naive / q, avg_stock: avgStock, peak_backlog: st.series.backlog.length ? Math.max(...st.series.backlog) : 0.0,
      lost_revenue: st.lost * C.PRICE, holding_cost: avgStock * C.UNIT_COST * C.HOLD_RATE * days / 365 };
  }
  function simulate(demand, out, policy, cover = C.COVER, look = C.LOOK) { // PORTED
    const st = newState(shares().map((x) => C.BASE * x));
    for (let t = 0; t < demand.length; t++) step(st, demand[t], out[t], policy, cover, look);
    return st;
  }
  function roi(a) { // PORTED
    const R = a.revenue, cm = a.contrib, inv = R * a.inventory_pct;
    const c1Rec = R * 0.05 * 0.20 * cm, c1Cash = inv * 0.10, c1 = c1Rec + c1Cash * a.carry;
    const c2 = R * 0.25 * 0.05 * cm;
    const c3 = R * 0.30 * 0.02 * (1 - 0.25);
    const units = 755 * 250 * 0.80;
    const c4Sec = units * 0.03 * 70 * 0.20, c4Kept = R * a.return_rate * 0.10 * 0.15;
    const c4 = c4Sec + c4Kept * cm + c4Kept / 120 * 15;
    const orders = R / a.aov;
    const c5 = orders * 0.15 * 0.40 * 0.30 * 5 + R * 0.20 * 0.05 * 0.5 * cm;
    const c6 = R * 0.08 * 0.05;
    const fitRet = R * 0.50 * a.return_rate * 0.53 * 0.10;
    const c7 = fitRet / 120 * 15 + fitRet * 0.5 * cm;
    const J = a.jf_revenue, jm = a.jf_contrib, j1Cash = J * 0.20 * 0.06;
    const j1 = J * 0.03 * jm + j1Cash * a.carry, j2 = J * 0.01 * jm + J * 0.10 * 0.05, j3 = J * 0.30 * 0.50 * 0.10 * jm;
    const apparel = [c1, c2, c3, c4, c5, c6, c7];
    let tot = 0; for (const v of apparel) tot += v;
    return { apparel, apparel_cash: c1Cash, apparel_total: tot, apparel_net: tot * (1 - a.haircut), fuel: [j1, j2, j3], fuel_cash: j1Cash, fuel_total: j1 + j2 + j3 };
  }

  /* ------------------------------------------------------------------------------------------------ live plant */
  const START = new Date(Date.UTC(2026, 5, 1, 0, 0)); // Mon 1 Jun 2026; the clock runs in minutes from here
  const SH = shares();
  const L = {};
  function reset(seed) {
    Object.assign(L, { seed: seed || D.seed, rng: root.Kit.RNG(seed || D.seed), min: 0, policy: "plan", virals: [{ day: C.VIRAL_DAY, wash: C.VIRAL_WASH, x: C.VIRAL_X }],
      st: newState(SH.map((x) => C.BASE * x)), today: null, outToday: 0, actions: [], feed: [], seq: 0, orderNo: 41001, lastDay: -1 });
    L.mto = newState(SH.map((x) => C.BASE * x)); // shadow make-to-order plant on the same demand, for the comparison tiles
    newDay();
  }
  function demandFor(t) {
    const rng = L.rng, out = new Array(N);
    for (let k = 0; k < N; k++) {
      let lam = C.BASE * planFactor(t) * SH[k];
      const w = Math.floor(k / nS) % nW;
      for (const v of L.virals) if (t >= v.day && w === v.wash) lam *= 1 + v.x * Math.exp(-(t - v.day) / C.VIRAL_DECAY);
      out[k] = rng.poisson(lam);
    }
    return out;
  }
  function newDay() {
    const t = L.st.t;
    L.today = demandFor(t);
    L.outToday = working(t) ? Math.round(C.CAP * L.rng.range(0.86, 1.0) * 10) / 10 : 0;
    L.made0 = L.st.made;
    const ev = C.EVENTS.find(([a]) => a === t);
    if (ev) log(`${ev[3]} starts`, `Planned demand ×${ev[2]} through ${root.Kit.fmt.day(dayDate(ev[1]))}`, "info");
    L.virals.filter((v) => v.day === t).forEach((v) => log(`${C.WASHES[v.wash]} wash goes viral`, `Nobody planned this: demand for the ${C.WASHES[v.wash]} wash jumps ×${1 + v.x}`, "warn"));
  }
  function endDay() {
    const t = L.st.t, before = L.st.lost;
    step(L.st, L.today, L.outToday, L.policy);
    step(L.mto, L.today, L.outToday, "mto");
    const lost = L.st.lost - before;
    if (lost > 5) log(`${root.Kit.fmt.n(lost)} pairs cancelled`, `Customers waiting over ${C.PATIENCE} days gave up`, "crit");
    const bl = L.st.series.backlog[t];
    if (bl > 4000 && (L.st.series.backlog[t - 1] || 0) <= 4000) log("Backlog passes 4,000 pairs", "That's more than a week of sewing", "warn");
    newDay();
  }
  function advance(min) {
    const target = L.min + min;
    while ((L.st.t + 1) * 1440 <= target) { L.min = (L.st.t + 1) * 1440; endDay(); } // day by day, so the feed is stamped on the right day
    L.min = target;
  }
  function act(a, replay) {
    if (!replay) L.actions.push(Object.assign({ at: L.min }, a));
    if (a.type === "policy") { L.policy = a.v; log(a.v === "plan" ? "Switched to the capacity-aware plan" : "Switched to sew-to-order", a.v === "plan" ? "Spare capacity now builds stock toward the forecast" : "Only ordered pairs are sewn", "info"); }
    if (a.type === "viral") {
      const day = L.st.t;
      L.virals.push({ day, wash: a.wash, x: 6 });
      // re-draw the rest of today's demand for the viral wash
      for (let k = 0; k < N; k++) if (Math.floor(k / nS) % nW === a.wash) L.today[k] = Math.round(L.today[k] * (1 + 6 * (1 - dayFrac())));
      log(`${C.WASHES[a.wash]} wash goes viral`, "A celebrity photo: demand for one wash jumps ×7 and decays over about a week", "warn");
    }
  }
  function dayFrac() { return (L.min - L.st.t * 1440) / 1440; }
  function dayDate(t) { return new Date(START.getTime() + t * 86400000); }
  function now() { return new Date(START.getTime() + L.min * 60000); }
  function log(title, sub, cls) { L.feed.push({ seq: ++L.seq, min: L.min, title, sub, cls }); if (L.feed.length > 200) L.feed.shift(); }
  function share() { return { seed: L.seed, min: L.min, actions: L.actions }; }
  function restore(s) {
    reset(s.seed); const acts = (s.actions || []).slice().sort((a, b) => a.at - b.at);
    for (const a of acts) { advance(a.at - L.min); act(a, true); L.actions.push(a); }
    advance(s.min - L.min); root.Kit.Clock.t = L.min;
  }

  root.Plant = { C, N, nF, nW, nS, skuIndex, shares, working, planFactor, expCap, newState, quote, targets, step, metrics, simulate, roi,
    L, START, reset, advance, act, now, dayDate, dayFrac, share, restore };
})(window);
