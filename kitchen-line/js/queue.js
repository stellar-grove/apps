/* queue.js — port of the functions marked PORTED in tara ops/kitchen_queue/model.py (Erlang C, station loads,
   staffing recommendation). check.js compares them with Python; change both together. */
(function (root) {
  "use strict";
  const C = root.CT_DATA.consts;
  function erlangC(c, a) { if (a >= c) return 1; let b = 1; for (let k = 1; k <= c; k++) b = a * b / (k + a * b); return c * b / (c - a * (1 - b)); }
  function mmcWait(c, lam, mean) { const a = lam * mean; if (a >= c) return Infinity; return erlangC(c, a) * mean / (c - a); }
  function stationLoad(ratePerHour, menu = C.MENU) {
    const [ns, ps] = C.ITEMS; let ipt = 0; ns.forEach((n, i) => { ipt += n * ps[i]; });
    const lamItems = ratePerHour / 60 * ipt, out = {};
    C.STATIONS.forEach((s) => { let lam = 0, work = 0; Object.values(menu).forEach(([share, steps]) => steps.forEach(([st, m]) => { if (st === s) { lam += lamItems * share; work += lamItems * share * m; } })); out[s] = [lam, lam ? work / lam : 0]; });
    return out;
  }
  function recommend(ratePerHour, targetWait = 2.0, maxCooks = 5) {
    const out = {};
    Object.entries(stationLoad(ratePerHour)).forEach(([s, [lam, m]]) => { let c = 1; while (c < maxCooks && mmcWait(c * C.SLOTS[s], lam, m) > targetWait) c++; out[s] = c; });
    return out;
  }
  root.Queue = { erlangC, mmcWait, stationLoad, recommend };
})(typeof window !== "undefined" ? window : globalThis);
