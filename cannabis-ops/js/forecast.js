/* forecast.js — revenue and cost-of-goods forecast for the store, fit to its own history in the browser.
   Revenue: log(daily revenue) = trend + day of week + an annual cycle + named retail days, by least squares on every
   open day; closed days are zero. Ranges come from simulating the residuals with their day-to-day correlation (AR(1)),
   so monthly totals get honest, wider bands. COGS: forecast revenue × the recent category mix × each category's recent
   cost ratio, with scenario levers for wholesale cost, shelf price (with a stated elasticity) and house-brand share.
   A backtest refits without the last 8 weeks and scores the forecast against what happened. */
(function (root) {
  "use strict";
  const K = root.Kit, C = root.Catalog, Hx = root.History;
  const KEYS = C.HOLIDAY_KEYS;
  const NAMES = ["Intercept", "Trend (per year)", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Annual cos", "Annual sin"].concat(KEYS.map((k) => C.HOLIDAYS.find((h) => h.key === k).label));
  function row(d) {
    const w = C.dow(d), h = C.holidayOn(d), a = 2 * Math.PI * d / 365.25;
    const x = [1, d / 365, w === 1 ? 1 : 0, w === 2 ? 1 : 0, w === 3 ? 1 : 0, w === 4 ? 1 : 0, w === 5 ? 1 : 0, w === 6 ? 1 : 0, Math.cos(a), Math.sin(a)];
    KEYS.forEach((k) => x.push(h && h.key === k ? 1 : 0));
    return x;
  }
  function solve(A, b) { // Gaussian elimination with partial pivoting (A is small and symmetric positive definite)
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      [M[c], M[piv]] = [M[piv], M[c]];
      for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
    return x;
  }
  function fit(H, end) { // least squares on days [0, end) that were open
    const p = NAMES.length, XtX = [...Array(p)].map(() => new Array(p).fill(0)), Xty = new Array(p).fill(0), rows = [];
    for (let d = 0; d < end; d++) {
      if (H.closed[d] || !(H.D.rev[d] > 0)) continue;
      const x = row(d), y = Math.log(H.D.rev[d]); rows.push([d, x, y]);
      for (let i = 0; i < p; i++) { Xty[i] += x[i] * y; for (let j = 0; j < p; j++) XtX[i][j] += x[i] * x[j]; }
    }
    // holidays that never occur in the window can't be estimated: pin them at zero
    for (let i = 0; i < p; i++) { XtX[i][i] += 1e-9; if (XtX[i][i] < 1e-6) { XtX[i][i] = 1; Xty[i] = 0; } }
    const beta = solve(XtX, Xty);
    const inv = [...Array(p)].map((_, j) => solve(XtX, [...Array(p)].map((__, i) => (i === j ? 1 : 0)))); // (X'X)^-1
    const res = rows.map(([d, x, y]) => [d, y - x.reduce((s, v, i) => s + v * beta[i], 0)]);
    const n = res.length, sigma = Math.sqrt(res.reduce((s, [, e]) => s + e * e, 0) / (n - p));
    let num = 0, den = 0; for (let k = 1; k < n; k++) { num += res[k][1] * res[k - 1][1]; den += res[k - 1][1] ** 2; }
    const rho = Math.max(0, Math.min(0.95, num / den));
    const ss = rows.reduce((s, r) => s + r[2], 0) / n, tss = rows.reduce((s, r) => s + (r[2] - ss) ** 2, 0), r2 = 1 - res.reduce((s, [, e]) => s + e * e, 0) / tss;
    // Cholesky factor of sigma^2 (X'X)^-1, to draw coefficient vectors for the ranges
    const Lc = [...Array(p)].map(() => new Array(p).fill(0));
    for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
      let v = sigma * sigma * inv[i][j]; for (let k = 0; k < j; k++) v -= Lc[i][k] * Lc[j][k];
      Lc[i][j] = i === j ? Math.sqrt(Math.max(v, 1e-14)) : v / Lc[j][j];
    }
    const se = inv.map((r, i) => sigma * Math.sqrt(r[i]));
    return { beta, sigma, rho, n, r2, end, res, se, chol: Lc };
  }
  function predict(m, d) { if (C.holidayOn(d) && C.holidayOn(d).closed) return 0; const x = row(d); return Math.exp(x.reduce((s, v, i) => s + v * m.beta[i], 0) + m.sigma * m.sigma / 2); }
  function simulate(m, from, h, nPaths, seed) { // revenue paths: coefficients drawn from their sampling distribution, plus AR(1) log residuals
    const rng = K.RNG(seed || 7), paths = [], P = m.beta.length, X = [];
    for (let k = 0; k < h; k++) { const d = from + k; X.push(C.holidayOn(d) && C.holidayOn(d).closed ? null : row(d)); }
    const innov = m.sigma * Math.sqrt(1 - m.rho * m.rho), e0 = from === m.end && m.res.length ? m.res[m.res.length - 1][1] : 0;
    for (let p = 0; p < nPaths; p++) {
      const z = [...Array(P)].map(() => rng.normal()), b = m.beta.map((v, i) => { let s = v; for (let j = 0; j <= i; j++) s += m.chol[i][j] * z[j]; return s; });
      const y = new Float64Array(h); let e = e0;
      for (let k = 0; k < h; k++) { e = m.rho * e + innov * rng.normal(); if (X[k]) { let s = 0; for (let i = 0; i < P; i++) s += X[k][i] * b[i]; y[k] = Math.exp(s + e); } }
      paths.push(y);
    }
    return paths;
  }
  const q = (arr, p) => K.quantile(Array.from(arr).sort((a, b) => a - b), p);

  // recent mix and cost ratios (trailing window ending at `end`)
  function mix(H, end, window = 56) {
    const D = H.D, NC = Hx.NC, CK = C.CAT_KEYS, rev = new Float64Array(NC), cogs = new Float64Array(NC);
    for (let d = end - window; d < end; d++) for (let c = 0; c < NC; c++) { rev[c] += D.catRev[d * NC + c]; cogs[c] += D.catCogs[d * NC + c]; }
    const tot = rev.reduce((a, b) => a + b, 0);
    const share = Object.fromEntries(CK.map((k, c) => [k, rev[c] / tot])), ratio = Object.fromEntries(CK.map((k, c) => [k, rev[c] ? cogs[c] / rev[c] : 0]));
    // house brand inside flower + pre-rolls
    const house = C.BI.bayleaf; let hr = 0, hc = 0, fr = 0, fc = 0;
    for (let d = end - window; d < end; d++) {
      hr += D.brandRev[d * Hx.NB + house]; hc += D.brandCogs[d * Hx.NB + house];
      fr += D.catRev[d * NC + Hx.CI.flower] + D.catRev[d * NC + Hx.CI.preroll]; fc += D.catCogs[d * NC + Hx.CI.flower] + D.catCogs[d * NC + Hx.CI.preroll];
    }
    // the house brand's gummies sit in edibles; its flower share is close enough for the lever
    return { share, ratio, houseShare: hr / fr, rHouse: hc / hr, rOther: (fc - hc) / (fr - hr), rFlower: fc / fr };
  }
  // cost ratio of the whole basket under a scenario
  function cogsRatio(mx, sc) {
    let r = 0;
    C.CAT_KEYS.forEach((k) => {
      let ratio = mx.ratio[k];
      if (k === "flower" || k === "preroll") { const h = Math.min(0.95, Math.max(0, mx.houseShare + sc.house)); ratio = ratio * ((h * mx.rHouse + (1 - h) * mx.rOther) / mx.rFlower); }
      if (C.CANNABIS_CATS.includes(k)) ratio = ratio * (1 + sc.cost) / (1 + sc.price); // per dollar of revenue at the new shelf price
      r += mx.share[k] * ratio;
    });
    return r;
  }
  // cannabis revenue response to a shelf-price change: units scale by (1+p)^e, revenue by (1+p)^(1+e)
  function revFactor(mx, sc) { const cann = C.CANNABIS_CATS.reduce((s, k) => s + mx.share[k], 0); return cann * Math.pow(1 + sc.price, 1 + sc.elasticity) + (1 - cann); }

  function run(H, opts = {}) {
    const endMonth = new Date(Date.UTC(C.dateOf(C.TODAY).getUTCFullYear(), C.dateOf(C.TODAY).getUTCMonth() + 1 + (opts.months == null ? 3 : opts.months), 0));
    const h = opts.horizon || Math.round((endMonth.getTime() - C.DAY0) / 864e5) - C.TODAY + 1, sc = Object.assign({ cost: 0, price: 0, house: 0, elasticity: -1.2 }, opts.scenario || {});
    const m = fit(H, C.TODAY), mx = mix(H, C.TODAY), fRev = revFactor(mx, sc), fCogs = cogsRatio(mx, sc);
    const baseRatio = cogsRatio(mx, { cost: 0, price: 0, house: 0 });
    const paths = simulate(m, C.TODAY, h, opts.paths || 400, opts.seed);
    const days = [...Array(h)].map((_, k) => C.TODAY + k);
    const mean = days.map((d) => predict(m, d) * fRev);
    const lo = days.map((_, k) => q(paths.map((p) => p[k]), 0.1) * fRev), hi = days.map((_, k) => q(paths.map((p) => p[k]), 0.9) * fRev);
    // monthly totals (calendar months touched by the horizon)
    const months = [];
    days.forEach((d, k) => { const dt = C.dateOf(d), key = dt.getUTCFullYear() * 12 + dt.getUTCMonth(); let mo = months.find((x) => x.key === key); if (!mo) { mo = { key, label: dt.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "numeric" }), ks: [], days: 0 }; months.push(mo); } mo.ks.push(k); });
    months.forEach((mo) => {
      const tot = paths.map((p) => mo.ks.reduce((s, k) => s + p[k], 0) * fRev);
      // days of this month already in the books (before today) count as actuals
      let act = 0, actC = 0; for (let d = 0; d < C.TODAY; d++) { const x = C.dateOf(d); if (x.getUTCFullYear() * 12 + x.getUTCMonth() === mo.key) { act += H.D.rev[d]; actC += H.D.cogs[d]; } }
      mo.actual = act; mo.fc = mo.ks.reduce((s, k) => s + mean[k], 0);
      mo.rev = act + mo.fc; mo.lo = act + q(tot, 0.1); mo.hi = act + q(tot, 0.9);
      mo.cogs = actC + mo.fc * fCogs; mo.gp = mo.rev - mo.cogs; mo.gm = mo.gp / mo.rev;
      const dim = new Date(Date.UTC(Math.floor(mo.key / 12), mo.key % 12 + 1, 0)).getUTCDate(); mo.actualDays = 0; for (let d = 0; d < C.TODAY; d++) { const x = C.dateOf(d); if (x.getUTCFullYear() * 12 + x.getUTCMonth() === mo.key) mo.actualDays++; } mo.partial = mo.ks.length + mo.actualDays < dim; mo.dim = dim;
      // the same month a year earlier, if it's in the history
      const ly = mo.key - 12; let lyRev = 0, lyDays = 0;
      for (let d = 0; d < C.TODAY; d++) { const x = C.dateOf(d); if (x.getUTCFullYear() * 12 + x.getUTCMonth() === ly) { lyRev += H.D.rev[d]; lyDays++; } }
      mo.lastYear = lyDays === dim ? lyRev : null;
    });
    const totals = paths.map((p) => p.reduce((a, b) => a + b, 0) * fRev);
    const total = { rev: mean.reduce((a, b) => a + b, 0), lo: q(totals, 0.1), hi: q(totals, 0.9) };
    total.cogs = total.rev * fCogs; total.gp = total.rev - total.cogs;
    return { model: m, mix: mx, scenario: sc, days, mean, lo, hi, months, total, cogsRatio: fCogs, baseRatio, revFactor: fRev, horizon: h };
  }

  // backtest: fit on everything but the last `hold` days, forecast those, score
  function backtest(H, hold = 56) {
    const end = C.TODAY - hold, m = fit(H, end), paths = simulate(m, end, hold, 400, 11);
    let ape = 0, n = 0, act = 0, fc = 0, inside = 0; const rows = [];
    for (let k = 0; k < hold; k++) {
      const d = end + k, a = H.D.rev[d], f = predict(m, d);
      const lo = q(paths.map((p) => p[k]), 0.1), hi = q(paths.map((p) => p[k]), 0.9);
      rows.push({ d, a, f, lo, hi });
      act += a; fc += f;
      if (a > 0) { ape += Math.abs(f - a) / a; n++; if (a >= lo && a <= hi) inside++; }
    }
    const mx = mix(H, end), ratio = cogsRatio(mx, { cost: 0, price: 0, house: 0 });
    let cAct = 0; for (let d = end; d < C.TODAY; d++) cAct += H.D.cogs[d];
    return { end, hold, rows, mape: ape / n, totalErr: fc / act - 1, coverage: inside / n, cogsErr: (fc * ratio) / cAct - 1, cogsRatioErr: ratio - cAct / act, model: m };
  }

  root.Forecast = { fit, predict, simulate, run, backtest, mix, cogsRatio, revFactor, NAMES, row };
})(typeof window !== "undefined" ? window : globalThis);
