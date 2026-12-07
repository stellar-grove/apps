/* quality.js — Kennebec Works' quality loop (fictional), ported from tara ops/quality_loop/model.py.
   Functions marked PORTED mirror the Python line for line; check.js runs them on the research's reference data and must
   reproduce its detection days, alarms and scan scores. */
(function (root) {
  "use strict";
  const D = root.QL_DATA, C = D.consts;
  const nO = C.OPS.length;

  function working(d) { return d % 7 !== 6; } // PORTED
  function driftP(d) { if (d < C.DRIFT_DAY) return 0.0; return C.DRIFT_P * Math.min(1.0, (d - C.DRIFT_DAY + 1) / C.DRIFT_RAMP); } // PORTED
  function learn(t) { return 1.0 + C.LEARN_X * Math.exp(-t / C.LEARN_WEEKS); } // PORTED
  function lagCdf(k) { if (k < C.SHIP) return 0.0; return 1.0 - Math.pow(1.0 - 1.0 / C.LAG_MEAN, k - C.SHIP + 1); } // PORTED

  function scan(data, T) { // PORTED
    const lo = Math.max(0, T - C.WINDOW), nC = nO + 1;
    const obsL = []; for (let l = 0; l < C.LINES; l++) obsL.push(new Array(nC).fill(0.0));
    const obsW = new Array(C.WASHERS).fill(0.0), tot = new Array(nC).fill(0.0);
    for (const r of data.returns) {
      if (r[4] !== 0 || r[1] > T || r[0] < lo || r[0] > T) continue;
      obsL[r[2]][r[5]] += 1; tot[r[5]] += 1;
      if (r[5] === C.WASH) obsW[r[3]] += 1;
    }
    const expL = new Array(C.LINES).fill(0.0), expW = new Array(C.WASHERS).fill(0.0);
    for (let d = lo; d <= T; d++) {
      const f = lagCdf(T - d);
      for (let l = 0; l < C.LINES; l++) expL[l] += data.units[d][l] * f;
      for (let w = 0; w < C.WASHERS; w++) expW[w] += data.units_w[d][w] * f;
    }
    let allL = 0.0; for (const v of expL) allL += v;
    const out = [];
    const score = (o, e) => (o > e && e > 0 ? o * Math.log(o / e) - (o - e) : 0.0);
    for (let l = 0; l < C.LINES; l++) for (let k = 0; k < nO; k++) { const e = allL > 0 ? expL[l] / allL * tot[k] : 0.0, o = obsL[l][k]; out.push(["line", l, k, o, e, score(o, e)]); }
    for (let w = 0; w < C.WASHERS; w++) { const e = allL > 0 ? expW[w] / allL * tot[C.WASH] : 0.0, o = obsW[w]; out.push(["washer", w, C.WASH, o, e, score(o, e)]); }
    out.sort((a, b) => (b[5] - a[5]) || ((a[0] === "line" ? 0 : 1) - (b[0] === "line" ? 0 : 1)) || (a[1] - b[1]) || (a[2] - b[2]));
    return out;
  }
  function scanAlarm(data) { // PORTED
    const seen = new Map();
    for (let T = 0; T < C.DAYS; T++) for (const c of scan(data, T)) {
      if (c[5] > C.SCAN_H && c[3] >= C.SCAN_MIN) { const key = c[0] + ":" + c[1] + ":" + c[2]; if (!seen.has(key)) seen.set(key, [T, c[0], c[1], c[2], c[5]]); }
    }
    return [...seen.values()].sort((a, b) => (a[0] - b[0]) || (b[4] - a[4]));
  }
  function ewma(xs) { let z = 0.0; const out = []; for (const x of xs) { z = C.EWMA_L * x + (1 - C.EWMA_L) * z; out.push(z); } return out; } // PORTED
  function ewmaLimit() { return C.EWMA_K * Math.sqrt(C.EWMA_L / (2 - C.EWMA_L)) / Math.sqrt(C.QC_N); } // PORTED
  function spcAlarm(data) { // PORTED
    const lim = ewmaLimit(), out = [];
    for (let l = 0; l < C.LINES; l++) for (let o = 0; o < nO; o++) {
      const days = []; for (let d = 0; d < C.DAYS; d++) if (working(d)) days.push(d);
      const z = ewma(days.map((d) => data.qc[d][l][o]));
      for (let i = 0; i < z.length; i++) if (z[i] > lim) { out.push([days[i], l, o, z[i]]); break; }
    }
    return out.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]));
  }
  function storefront(data) { // PORTED
    const weeks = Math.floor(C.DAYS / 7), q = new Array(weeks).fill(0.0), a = new Array(weeks).fill(0.0);
    for (const r of data.returns) { const wk = Math.floor(r[1] / 7); if (wk < weeks) { a[wk] += 1; if (r[4] === 0) q[wk] += 1; } }
    return q.map((_, i) => [q[i], a[i], a[i] > 0 ? q[i] / a[i] : 0.0]);
  }
  function storefrontAlarm(data) { // PORTED
    const sf = storefront(data);
    let qb = 0.0, ab = 0.0;
    for (let i = C.BASE_WEEKS[0]; i <= C.BASE_WEEKS[1]; i++) { qb += sf[i][0]; ab += sf[i][1]; }
    const p = ab > 0 ? qb / ab : 0.0;
    let first = -1, lim = 0.0;
    for (let i = C.BASE_WEEKS[1] + 1; i < sf.length; i++) {
      const n = sf[i][1]; if (n <= 0) continue;
      lim = p + 3 * Math.sqrt(p * (1 - p) / n);
      if (sf[i][2] > lim) { first = i; break; }
    }
    // the limit the alarm week was judged against (the first monitored week's if nothing alarms)
    if (first < 0) lim = p + 3 * Math.sqrt(p * (1 - p) / Math.max(1.0, sf[C.BASE_WEEKS[1] + 1][1]));
    return [first, p, lim];
  }
  function shippedDefects(data, fixDay) { // PORTED
    let s = 0.0;
    for (let d = C.DRIFT_DAY; d < Math.min(fixDay, C.DAYS); d++) s += data.units[d][C.DRIFT_LINE] * driftP(d);
    if (fixDay > C.DAYS) for (let d = C.DAYS; d < fixDay; d++) s += (working(d) ? C.PER_LINE : 0) * C.DRIFT_P;
    return s;
  }
  function detection(data) { // PORTED
    const sp = spcAlarm(data).filter((a) => a[1] === C.DRIFT_LINE && a[2] === C.DRIFT_OP);
    const sc = scanAlarm(data).filter((a) => a[1] === "line" && a[2] === C.DRIFT_LINE && a[3] === C.DRIFT_OP);
    const sf = storefrontAlarm(data);
    const spcDay = sp.length ? sp[0][0] : -1, scanDay = sc.length ? sc[0][0] : -1, sfDay = sf[0] >= 0 ? sf[0] * 7 + 6 : -1;
    const fix = { spc: spcDay >= 0 ? spcDay + C.FIX_DAYS : C.DAYS + 28, joined: scanDay >= 0 ? scanDay + C.FIX_DAYS : C.DAYS + 28,
      storefront: sfDay >= 0 ? sfDay + C.FIX_DAYS + C.SEARCH_DAYS : C.DAYS + 28 };
    const shipped = {}; for (const k of Object.keys(fix)) shipped[k] = shippedDefects(data, fix[k]);
    return { day: { spc: spcDay, joined: scanDay, storefront: sfDay }, fix, shipped };
  }

  root.Quality = { C, working, driftP, learn, lagCdf, scan, scanAlarm, ewma, ewmaLimit, spcAlarm, storefront, storefrontAlarm, shippedDefects, detection,
    START: new Date(Date.UTC(2026, 8, 7)) };
})(window);
