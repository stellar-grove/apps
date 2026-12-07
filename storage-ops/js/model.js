/* model.js — a line-for-line port of the functions marked PORTED in tara ops/storage_pricing/model.py.
   check.js runs this file in Node against the Python reference numbers; change both together. */
(function (root) {
  "use strict";
  const D = root.TW_DATA;
  const C = D.consts;
  const SIZE = Object.fromEntries(D.sizes.map((s) => [s.key, s]));

  function season(month) { return 1 + C.SEASON_AMP * Math.cos(2 * Math.PI * (month - C.SEASON_PEAK) / 12); }
  function erlangB(n, a) { let b = 1; for (let k = 1; k <= n; k++) b = a * b / (k + a * b); return b; }
  function carried(n, a) { return a * (1 - erlangB(n, a)); }
  function demand(lam0, p, pRef, eps) { return lam0 * Math.pow(p / pRef, -eps); }
  function occupancyAt(n, lam0, p, size) { const s = SIZE[size]; return carried(n, demand(lam0, p, s.p_ref, s.elasticity) * s.stay) / n; }
  function calibrate(n, size, p, target) {
    let lo = 1e-6, hi = 10 * n;
    for (let i = 0; i < 200; i++) { const mid = 0.5 * (lo + hi); if (occupancyAt(n, mid, p, size) < target) lo = mid; else hi = mid; }
    return 0.5 * (lo + hi);
  }
  function bestPrice(n, lam0, size) {
    const s = SIZE[size]; let best = null;
    for (const m of C.PRICE_GRID) {
      const p = m * s.p_ref, occ = occupancyAt(n, lam0, p, size), value = (p - C.VAR_COST_UNIT) * occ * n;
      if (!best || value > best.value + 1e-9) best = { mult: m, price: p, occ, value };
    }
    return best;
  }
  function ecriValue(x, rate, street, stay, vacancyMonths, horizon = C.ECRI_HORIZON) {
    const h0 = 1 / stay, mult = 1 + C.ECRI_BETA * x + C.ECRI_KAPPA * x * x;
    const after = 1 + C.ECRI_GAMMA * Math.max(0, rate * (1 + x) / street - 1);
    const surv = [1];
    for (let t = 1; t <= horizon; t++) { const h = h0 * (t >= 1 && t <= C.ECRI_MONTHS ? mult : t > C.ECRI_MONTHS ? after : 1); surv.push(surv[t - 1] * Math.exp(-h)); }
    let total = 0;
    for (let t = 0; t < horizon; t++) {
      const paying = surv[t] * rate * (t >= 1 ? 1 + x : 1);
      const tv = t - vacancyMonths - C.MOVEIN_FREE_MONTHS;
      let gone = 0;
      if (tv > 0) { const k = Math.floor(tv), f = tv - k; gone = 1 - (surv[k] * (1 - f) + surv[Math.min(k + 1, horizon)] * f); }
      total += paying + gone * street;
    }
    return total - (1 - surv[horizon]) * C.TURNOVER_COST;
  }
  function bestEcri(rate, street, stay, vacancyMonths) {
    const base = ecriValue(0, rate, street, stay, vacancyMonths);
    let best = { x: 0, value: base, lift: 0 };
    for (const x of C.ECRI_GRID) { const v = ecriValue(x, rate, street, stay, vacancyMonths); if (v > best.value + 1e-9) best = { x, value: v, lift: v - base }; }
    return best;
  }
  function vacancyMonths(n, lam, stay) {
    const a = lam * stay, occ = carried(n, a), accepted = occ / stay;
    return accepted > 0 ? Math.max(0, (n - occ) / accepted) : 99;
  }
  /* churn multiplier a tenant carries after a rate-increase notice (same planted response as ecriValue) */
  function ecriHazard(x, monthsSince, newRate, street) {
    if (monthsSince < 0) return 1;
    if (monthsSince <= C.ECRI_MONTHS) return 1 + C.ECRI_BETA * x + C.ECRI_KAPPA * x * x;
    return 1 + C.ECRI_GAMMA * Math.max(0, newRate / street - 1);
  }
  root.TWModel = { SIZE, C, season, erlangB, carried, demand, occupancyAt, calibrate, bestPrice, ecriValue, bestEcri, vacancyMonths, ecriHazard };
})(typeof window !== "undefined" ? window : globalThis);
