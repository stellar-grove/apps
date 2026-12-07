/* assay.js — a line-for-line port of the functions marked PORTED in tara biosci/assay_fitting/model.py: the 4PL,
   growth and qPCR curves, the Levenberg-Marquardt 4PL fit, Z', max-slope growth rate, Ct and the standard curve.
   check.js fits the research's datasets with this file and compares against the Python numbers; change both together. */
(function (root) {
  "use strict";
  const LN10 = Math.log(10);
  function fourPL(x, b, t, logEc50, h) { return b + (t - b) / (1 + Math.pow(10, h * (Math.log10(x) - logEc50))); }
  function growth(tH, n0, k, r, lag) { if (tH <= lag) return n0; const e = Math.exp(-r * (tH - lag)); return k / (1 + (k - n0) / n0 * e); }
  function qpcr(cycle, n0, eff, fmax = 1, base = 0.02, k50 = 2.2e10) { const c = n0 * Math.pow(1 + eff, cycle); return base + fmax * c / (c + k50); }

  function solve(a, v) {
    const n = v.length, m = a.map((row, i) => row.slice().concat([v[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      if (Math.abs(m[p][c]) < 1e-300) return null;
      [m[c], m[p]] = [m[p], m[c]];
      for (let r = c + 1; r < n; r++) { const f = m[r][c] / m[c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]; }
    }
    const out = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = 0; for (let k = r + 1; k < n; k++) s += m[r][k] * out[k]; out[r] = (m[r][n] - s) / m[r][r]; }
    return out;
  }
  function invert(a) {
    const n = a.length, cols = [];
    for (let i = 0; i < n; i++) { const e = a.map((_, j) => (j === i ? 1 : 0)); const c = solve(a, e); if (!c) return null; cols.push(c); }
    return a.map((_, i) => a.map((__, j) => cols[j][i]));
  }
  function fit4pl(x, y) {
    const n = x.length, lx = x.map((v) => Math.log10(v));
    const ymin = Math.min(...y), ymax = Math.max(...y), mid = (ymin + ymax) / 2;
    let iMid = 0; for (let i = 1; i < n; i++) if (Math.abs(y[i] - mid) < Math.abs(y[iMid] - mid)) iMid = i;
    let p = [ymin, ymax, lx[iMid], 1.0];
    const resid = (q) => y.map((yi, i) => yi - (q[0] + (q[1] - q[0]) / (1 + Math.pow(10, q[3] * (lx[i] - q[2])))));
    const jac = (q) => lx.map((l) => { const u = Math.pow(10, q[3] * (l - q[2])), d = 1 + u; return [u / d, 1 / d, (q[1] - q[0]) * u * LN10 * q[3] / d / d, -(q[1] - q[0]) * u * LN10 * (l - q[2]) / d / d]; });
    const sq = (r) => r.reduce((s, v) => s + v * v, 0);
    let lam = 1e-3, r = resid(p), sse = sq(r), converged = false, small = 0, it = 0;
    const normal = (J) => [[0, 1, 2, 3].map((b) => 0), 0, 0, 0].map((_, a) => [0, 1, 2, 3].map((b) => { let s = 0; for (let k = 0; k < n; k++) s += J[k][a] * J[k][b]; return s; }));
    for (it = 1; it <= 200; it++) {
      const J = jac(p), jtj = normal(J), jtr = [0, 1, 2, 3].map((a) => { let s = 0; for (let k = 0; k < n; k++) s += J[k][a] * r[k]; return s; });
      let improved = false;
      for (let tries = 0; tries < 40; tries++) {
        const A = jtj.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lam) : v)));
        const step = solve(A, jtr);
        if (!step) { lam *= 10; continue; }
        const q = p.map((v, k) => v + step[k]);
        q[3] = Math.max(0.05, Math.min(q[3], 8.0));
        const r2 = resid(q), s2 = sq(r2);
        if (s2 <= sse) {
          const rel = (sse - s2) / Math.max(sse, 1e-300);
          p = q; r = r2; sse = s2; lam = Math.max(lam / 10, 1e-12); improved = true;
          small = rel < 1e-10 ? small + 1 : 0;
          break;
        }
        lam *= 10;
      }
      if (!improved) { converged = true; break; }
      if (small >= 2) { converged = true; break; }
    }
    if (it > 200) it = 200;
    const J = jac(p), jtj = normal(J), cov = invert(jtj), s2 = sse / Math.max(1, n - 4);
    const se = [0, 1, 2, 3].map((i) => (cov ? Math.sqrt(Math.max(0, cov[i][i] * s2)) : NaN));
    const ybar = y.reduce((a, b) => a + b, 0) / n, sst = y.reduce((a, v) => a + (v - ybar) * (v - ybar), 0);
    const inRange = p[2] >= Math.min(...lx) && p[2] <= Math.max(...lx);
    const p10 = (v) => (v > 300 ? Infinity : v < -300 ? 0 : Math.pow(10, v));
    return { bottom: p[0], top: p[1], log_ec50: p[2], hill: p[3], ec50: p10(p[2]), se, ci: [p10(p[2] - 1.96 * se[2]), p10(p[2] + 1.96 * se[2])],
      r2: sst > 0 ? 1 - sse / sst : 0, iterations: it, ok: !!(converged && inRange && isFinite(se[2]) && se[2] < 1.0) };
  }
  function zPrime(pos, neg) {
    const ms = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return [m, Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - 1))]; };
    const [mp, sp] = ms(pos), [mn, sn] = ms(neg);
    return 1 - 3 * (sp + sn) / Math.abs(mp - mn);
  }
  function growthRate(times, od, window = 5) {
    const lo = Math.log(od[0]); let best = null;
    for (let i = 0; i + window <= od.length; i++) {
      const xs = times.slice(i, i + window), ys = od.slice(i, i + window).map(Math.log);
      const mx = xs.reduce((a, b) => a + b, 0) / window, my = ys.reduce((a, b) => a + b, 0) / window;
      let sxx = 0, sxy = 0; for (let k = 0; k < window; k++) { sxx += (xs[k] - mx) * (xs[k] - mx); sxy += (xs[k] - mx) * (ys[k] - my); }
      const slope = sxy / sxx;
      if (!best || slope > best[0]) best = [slope, mx, my];
    }
    const [slope, mx, my] = best;
    return { mu: slope, lag: slope > 0 ? mx - (my - lo) / slope : NaN, doubling: slope > 0 ? Math.log(2) / slope : NaN };
  }
  function ctValue(fl, thr) {
    for (let i = 1; i < fl.length; i++) if (fl[i - 1] < thr && thr <= fl[i]) return i + (thr - fl[i - 1]) / (fl[i] - fl[i - 1]);
    return NaN;
  }
  function standardCurve(logN0, ct) {
    const n = ct.length, mx = logN0.reduce((a, b) => a + b, 0) / n, my = ct.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0, ssr = 0, sst = 0;
    for (let i = 0; i < n; i++) { sxx += (logN0[i] - mx) ** 2; sxy += (logN0[i] - mx) * (ct[i] - my); }
    const slope = sxy / sxx, icpt = my - slope * mx;
    for (let i = 0; i < n; i++) { ssr += (ct[i] - (icpt + slope * logN0[i])) ** 2; sst += (ct[i] - my) ** 2; }
    return { slope, intercept: icpt, eff: Math.pow(10, -1 / slope) - 1, r2: 1 - ssr / sst };
  }
  root.Assay = { fourPL, growth, qpcr, fit4pl, zPrime, growthRate, ctValue, standardCurve, solve, invert };
})(typeof window !== "undefined" ? window : globalThis);
