/* network.js — Kennebec Works' whole line (fictional), ported from tara ops/apparel_network/model.py.
   Functions marked PORTED mirror the Python line for line; check.js runs them on the research's reference year and must
   reproduce its metrics. */
(function (root) {
  "use strict";
  const D = root.NW_DATA, C = D.consts;
  const nC = C.CATS.length, nH = C.CHANNELS.length, nP = C.PLANTS.length;
  const TILT = new Map(C.CHANNEL_TILT.map(([h, c, v]) => [h + ":" + c, v]));

  function monthOf(w) { return Math.min(11, Math.floor((w * 7 + 3) / 30)); } // PORTED
  function season(c, w) { // PORTED
    let m = C.MONTH[c][monthOf(w % 52)];
    for (const [a, b, x] of C.EVENTS) if (a <= w % 52 && w % 52 <= b) m *= x;
    return m;
  }
  function channelMix(c, wholesale) { // PORTED
    const raw = [];
    for (let h = 0; h < nH; h++) raw.push(C.CHANNELS[h][3] * (TILT.has(h + ":" + c) ? TILT.get(h + ":" + c) : 1.0));
    let tot = 0; for (const x of raw) tot += x;
    const out = raw.map((x) => x / tot);
    if (wholesale) out[C.WHOLESALE] = C.WHOLESALE_SHARE[c];
    return out;
  }
  function unitMargin(c, h) { return C.CATS[c][3] * C.CHANNELS[h][1] - C.CATS[c][4] - C.CHANNELS[h][2]; } // PORTED
  function hourMargin(c) { // PORTED
    const mix = channelMix(c, false);
    let v = 0.0;
    for (let h = 0; h < nH; h++) v += mix[h] * unitMargin(c, h);
    return v / C.CATS[c][2];
  }
  function capacity(p, overtime) { return C.PLANTS[p][1] * (overtime && p === 2 ? C.OT_X : 1.0); } // PORTED

  function newState() { // PORTED
    return { w: 0, stock: C.CATS.map(() => []), team: C.CATS.map(() => []), level: C.CATS.map((c) => c[5]),
      hist: C.CATS.map((c, i) => [0, 1, 2, 3].map(() => c[5] * season(i, -1 + 52))),
      demand: C.CATS.map(() => new Array(nH).fill(0.0)), served: C.CATS.map(() => new Array(nH).fill(0.0)),
      revenue: 0.0, contrib: 0.0, made: new Array(nC).fill(0.0), hours: new Array(nP).fill(0.0), off_units: 0.0, off_revenue: 0.0,
      hold: 0.0, overtime: 0.0, team_late: 0.0, team_units: 0.0, lost: new Array(nC).fill(0.0), series: { contrib: [], util: [], stock: [], fill: [] } };
  }
  function stockOf(st, c) { let s = 0.0; for (const k of st.stock[c]) s += k[1]; return s; } // PORTED
  function take(st, c, q) { // PORTED
    const keep = [];
    for (const k of st.stock[c]) {
      if (q > 1e-9) { const x = Math.min(k[1], q); k[1] -= x; q -= x; }
      if (k[1] > 1e-9) keep.push(k);
    }
    st.stock[c] = keep;
  }
  function plan(st, policy, overtime, wholesale = false) { // PORTED
    const w = st.w, units = new Array(nC).fill(0.0);
    for (let p = 0; p < nP; p++) {
      const cats = []; for (let c = 0; c < nC; c++) if (C.CATS[c][1] === p) cats.push(c);
      const cap = capacity(p, overtime);
      if (policy === "fcfs") {
        const want = {};
        for (const c of cats) { let h = 0.0; for (const v of st.hist[c]) h += v; want[c] = Math.max(0.0, h / st.hist[c].length * (1 + C.COVER) - stockOf(st, c)); }
        let need = 0.0; for (const c of cats) need += want[c] * C.CATS[c][2];
        const k = need > 0 ? Math.min(1.0, cap / need) : 0.0;
        for (const c of cats) units[c] = want[c] * k;
      } else {
        let left = cap;
        for (const c of cats) {
          let q = 0.0; for (const o of st.team[c]) q += o[1];
          q = Math.max(0.0, q - stockOf(st, c));
          const x = Math.min(q, left / C.CATS[c][2]);
          units[c] += x; left -= x * C.CATS[c][2];
        }
        const order = cats.slice().sort((a, b) => (hourMargin(b) - hourMargin(a)) || (a - b));
        for (let rnd = 0; rnd < 2; rnd++) for (const c of order) {
          const ws = wholesale ? C.WHOLESALE_SHARE[c] / (1 + C.WHOLESALE_SHARE[c]) : 0.0;
          const lv = rnd === 0 ? st.level[c] * (1 - ws) : st.level[c];
          const fc = lv * season(c, w);
          let ahead = 0.0, run = 0.0;
          for (let k = 1; k <= C.LOOK; k++) { run += lv * season(c, w + k) - lv * season(c, w); if (run > ahead) ahead = run; }
          const need = fc * (1 + C.COVER) + ahead - stockOf(st, c) - units[c];
          const x = Math.max(0.0, Math.min(need, left / C.CATS[c][2]));
          units[c] += x; left -= x * C.CATS[c][2];
        }
      }
    }
    return units;
  }
  function step(st, demandW, policy, wholesale = false, overtime = false) { // PORTED
    const w = st.w, units = plan(st, policy, overtime, wholesale), used = new Array(nP).fill(0.0);
    let wkContrib = 0.0, wkDem = 0.0, wkSrv = 0.0;
    const out = { units, served: [] };
    for (let c = 0; c < nC; c++) {
      const p = C.CATS[c][1], u = units[c];
      used[p] += u * C.CATS[c][2];
      st.made[c] += u;
      const sec = u * C.PLANTS[p][2];
      st.off_units += sec;
      let r = sec * C.CATS[c][3] * C.OFF_FACTOR;
      st.off_revenue += r; st.revenue += r;
      wkContrib += r - sec * (C.CATS[c][4] + C.OFF_SERVE);
      if (u - sec > 1e-9) st.stock[c].push([w, u - sec]);
      const d = new Array(nH).fill(0.0);
      for (let h = 0; h < nH; h++) {
        const q = (wholesale || h !== C.WHOLESALE) ? demandW[c][h] : 0;
        if (h === C.TEAM) {
          if (q > 0) { st.team[c].push([w + C.TEAM_LEAD, q]); st.team_units += q; }
          st.demand[c][h] += q;
        } else { d[h] = q; st.demand[c][h] += q; wkDem += q; }
      }
      const avail = stockOf(st, c);
      let tq = 0.0; for (const o of st.team[c]) tq += o[1];
      const served = new Array(nH).fill(0.0);
      if (policy === "fcfs") {
        let tot = tq; for (let h = 0; h < nH; h++) tot += d[h];
        const k = tot > 0 ? Math.min(1.0, avail / tot) : 0.0;
        for (let h = 0; h < nH; h++) served[h] = d[h] * k;
        served[C.TEAM] = tq * k;
      } else {
        served[C.TEAM] = Math.min(tq, avail);
        let left = avail - served[C.TEAM];
        const order = []; for (let h = 0; h < nH; h++) if (h !== C.TEAM) order.push(h);
        order.sort((a, b) => (unitMargin(c, b) - unitMargin(c, a)) || (a - b));
        for (const h of order) { const x = Math.min(d[h], left); served[h] = x; left -= x; }
      }
      let x = served[C.TEAM];
      const keep = [];
      for (const o of st.team[c].slice().sort((a, b) => a[0] - b[0])) {
        if (x > 1e-9) { const y = Math.min(o[1], x); o[1] -= y; x -= y; }
        if (o[1] > 1e-9) keep.push(o);
      }
      st.team[c] = keep;
      let late = 0.0; for (const o of keep) if (o[0] <= w) late += o[1];
      st.team_late += late;
      let totServed = 0.0;
      for (let h = 0; h < nH; h++) {
        totServed += served[h]; st.served[c][h] += served[h];
        if (h !== C.TEAM) st.lost[c] += d[h] - served[h];
        r = served[h] * C.CATS[c][3] * C.CHANNELS[h][1];
        st.revenue += r;
        wkContrib += served[h] * unitMargin(c, h);
      }
      take(st, c, totServed);
      wkSrv += totServed - served[C.TEAM];
      const keep2 = [];
      for (const k of st.stock[c]) {
        if (w - k[0] >= C.AGE_OUT) {
          st.off_units += k[1];
          r = k[1] * C.CATS[c][3] * C.OFF_FACTOR;
          st.off_revenue += r; st.revenue += r;
          wkContrib += r - k[1] * (C.CATS[c][4] + C.OFF_SERVE);
        } else keep2.push(k);
      }
      st.stock[c] = keep2;
      const hold = stockOf(st, c) * C.CATS[c][4] * C.HOLD_RATE / 52;
      st.hold += hold; wkContrib -= hold;
      let totD = 0.0; for (let h = 0; h < nH; h++) totD += (wholesale || h !== C.WHOLESALE) ? demandW[c][h] : 0;
      st.level[c] = C.ALPHA * totD / season(c, w) + (1 - C.ALPHA) * st.level[c];
      st.hist[c] = st.hist[c].slice(1).concat([totD]);
      out.served.push(served);
    }
    const ot = overtime ? Math.max(0.0, used[2] - C.PLANTS[2][1]) * C.OT_PREMIUM : 0.0;
    st.overtime += ot; wkContrib -= ot;
    for (let p = 0; p < nP; p++) st.hours[p] += used[p];
    st.contrib += wkContrib;
    const sr = st.series;
    sr.contrib.push(wkContrib);
    sr.util.push(used.map((u, p) => u / capacity(p, overtime)));
    let totStock = 0.0; for (let c = 0; c < nC; c++) totStock += stockOf(st, c);
    sr.stock.push(totStock);
    sr.fill.push(wkDem > 0 ? wkSrv / wkDem : 1.0);
    st.w = w + 1;
    return out;
  }
  function metrics(st, overtime = false) { // PORTED
    const fillCh = [], fillCat = [];
    for (let h = 0; h < nH; h++) { let d = 0.0, s = 0.0; for (let c = 0; c < nC; c++) { d += st.demand[c][h]; s += st.served[c][h]; } fillCh.push(d > 0 ? s / d : 1.0); }
    for (let c = 0; c < nC; c++) { let d = 0.0, s = 0.0; for (let h = 0; h < nH; h++) { d += st.demand[c][h]; s += st.served[c][h]; } fillCat.push(d > 0 ? s / d : 1.0); }
    const weeks = Math.max(1, st.w);
    let lost = 0.0; for (let c = 0; c < nC; c++) lost += st.lost[c];
    let made = 0; for (const v of st.made) made += v;
    return { revenue: st.revenue, contrib: st.contrib, fill_channel: fillCh, fill_category: fillCat, util: st.hours.map((h, p) => h / (capacity(p, overtime) * weeks)),
      off_units: st.off_units, off_revenue: st.off_revenue, hold: st.hold, overtime: st.overtime, team_late: st.team_late, team_units: st.team_units, lost, made };
  }
  function simulate(demand, policy, wholesale = false, overtime = false) { // PORTED
    const st = newState();
    for (let w = 0; w < demand.length; w++) step(st, demand[w], policy, wholesale, overtime);
    return st;
  }

  root.Network = { C, nC, nH, nP, season, channelMix, unitMargin, hourMargin, capacity, newState, stockOf, plan, step, metrics, simulate,
    START: new Date(Date.UTC(2026, 0, 5)) };
})(window);
