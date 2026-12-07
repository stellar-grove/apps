/* route.js — port of the functions marked PORTED in tara ops/pick_routing/model.py (tour lengths), plus the
   polylines the app draws for each policy. check.js compares lengths with Python; change both together. */
(function (root) {
  "use strict";
  const C = root.PP_DATA.consts, L = C.AISLE_LEN, DEPOT = [0, 0];
  const ax = (a) => (a + 1) * C.AISLE_GAP;
  function byAisle(picks) { const out = {}; picks.forEach(([a, y]) => { (out[a] = out[a] || []).push(y); }); Object.values(out).forEach((v) => v.sort((p, q) => p - q)); return out; }
  const sortedAisles = (g) => Object.keys(g).map(Number).sort((a, b) => a - b);
  function sShape(picks) {
    const g = byAisle(picks), as = sortedAisles(g), k = as.length; if (!k) return 0;
    let v = 0; as.forEach((a, i) => { v += i === k - 1 && k % 2 === 1 ? 2 * g[a][g[a].length - 1] : L; });
    return v + 2 * (ax(as[k - 1]) - DEPOT[0]);
  }
  function returnPolicy(picks) { const g = byAisle(picks), as = sortedAisles(g); if (!as.length) return 0; return as.reduce((s, a) => s + 2 * g[a][g[a].length - 1], 0) + 2 * (ax(as[as.length - 1]) - DEPOT[0]); }
  function largestGap(picks) {
    const g = byAisle(picks), as = sortedAisles(g); if (!as.length) return 0;
    if (as.length === 1) return 2 * g[as[0]][g[as[0]].length - 1] + 2 * (ax(as[0]) - DEPOT[0]);
    let v = 2 * L;
    as.slice(1, -1).forEach((a) => { const ys = [0].concat(g[a], [L]); let gap = 0; for (let i = 0; i < ys.length - 1; i++) gap = Math.max(gap, ys[i + 1] - ys[i]); v += 2 * (L - gap); });
    return v + 2 * (ax(as[as.length - 1]) - DEPOT[0]);
  }
  function dist(p, q) { if (Math.abs(p[0] - q[0]) < 1e-9) return Math.abs(p[1] - q[1]); return Math.abs(p[0] - q[0]) + Math.min(p[1] + q[1], 2 * L - p[1] - q[1]); }
  function twoOpt(tour, d) {
    tour = tour.slice(); let improved = true;
    while (improved) {
      improved = false;
      for (let i = 1; i < tour.length - 2; i++) for (let j = i + 1; j < tour.length - 1; j++) {
        const a = tour[i - 1], b = tour[i], c = tour[j], e = tour[j + 1];
        if (d[a][c] + d[b][e] - d[a][b] - d[c][e] < -1e-9) { const seg = tour.slice(i, j + 1).reverse(); tour.splice(i, j - i + 1, ...seg); improved = true; }
      }
    }
    return tour;
  }
  function optimised(picks) {
    const pts = [DEPOT].concat(picks.map(([a, y]) => [ax(a), y])), n = pts.length;
    if (n === 1) return [0, [0]];
    const d = pts.map((p) => pts.map((q) => dist(p, q)));
    const nn = [0], left = []; for (let k = 1; k < n; k++) left.push(k);
    while (left.length) { const last = nn[nn.length - 1]; let bi = 0; for (let i = 1; i < left.length; i++) { const k = left[i], b = left[bi]; if (d[last][k] < d[last][b] || (d[last][k] === d[last][b] && k < b)) bi = i; } nn.push(left[bi]); left.splice(bi, 1); }
    nn.push(0);
    const as = [...new Set(picks.map((p) => p[0]))].sort((a, b) => a - b), ss = [0];
    as.forEach((a, i) => { const idx = []; for (let k = 1; k < n; k++) if (picks[k - 1][0] === a) idx.push(k); idx.sort((p, q) => (pts[p][1] - pts[q][1]) || (p - q)); if (i % 2 === 1) idx.reverse(); ss.push(...idx); });
    ss.push(0);
    let best = null;
    [nn, ss].forEach((start) => { const t = twoOpt(start, d); let len = 0; for (let i = 0; i < t.length - 1; i++) len += d[t[i]][t[i + 1]]; if (!best || len < best[0] - 1e-9) best = [len, t]; });
    return best;
  }

  /* ---------- polylines for drawing (x, y in metres; y = 0 front cross-aisle, y = L back) */
  function legPath(p, q) {
    if (Math.abs(p[0] - q[0]) < 1e-9) return [q];
    const yc = p[1] + q[1] <= 2 * L - p[1] - q[1] ? 0 : L;
    return [[p[0], yc], [q[0], yc], q];
  }
  function tourPath(pts) { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) out.push(...legPath(pts[i - 1], pts[i])); return out; }
  /* visiting order (indices into picks) and polyline for each policy */
  function plan(policy, picks) {
    const P = picks.map(([a, y]) => [ax(a), y]);
    if (policy === "Optimised") { const [, t] = optimised(picks); const order = t.slice(1, -1).map((k) => k - 1); return { order, path: tourPath([DEPOT].concat(order.map((i) => P[i]), [DEPOT])) }; }
    const g = byAisle(picks), as = sortedAisles(g), idxIn = (a) => picks.map((p, i) => [p, i]).filter(([p]) => p[0] === a).sort((u, v) => u[0][1] - v[0][1]).map(([, i]) => i);
    const order = [], path = [DEPOT];
    if (policy === "S-shape") {
      as.forEach((a, k) => {
        const x = ax(a), ids = idxIn(a), up = k % 2 === 0, last = k === as.length - 1 && as.length % 2 === 1;
        if (last) { path.push([x, 0]); ids.forEach((i) => { order.push(i); path.push(P[i]); }); path.push([x, 0]); }
        else if (up) { path.push([x, 0]); ids.forEach((i) => { order.push(i); path.push(P[i]); }); path.push([x, L]); }
        else { path.push([x, L]); ids.slice().reverse().forEach((i) => { order.push(i); path.push(P[i]); }); path.push([x, 0]); }
      });
    } else if (policy === "Return") {
      as.forEach((a) => { const x = ax(a), ids = idxIn(a); path.push([x, 0]); ids.forEach((i) => { order.push(i); path.push(P[i]); }); path.push([x, 0]); });
    } else {
      if (as.length === 1) { const x = ax(as[0]); path.push([x, 0]); idxIn(as[0]).forEach((i) => { order.push(i); path.push(P[i]); }); path.push([x, 0]); }
      else {
        const gaps = {};
        as.slice(1, -1).forEach((a) => { const ids = idxIn(a), ys = [0].concat(ids.map((i) => picks[i][1]), [L]); let gi = 0, gv = -1; for (let i = 0; i < ys.length - 1; i++) if (ys[i + 1] - ys[i] > gv) { gv = ys[i + 1] - ys[i]; gi = i; } gaps[a] = { front: ids.slice(0, gi), back: ids.slice(gi) }; });
        const first = as[0], lastA = as[as.length - 1];
        // out along the front: front-side picks of middle aisles... the picker goes up the first aisle, along the back
        path.push([ax(first), 0]); idxIn(first).forEach((i) => { order.push(i); path.push(P[i]); }); path.push([ax(first), L]);
        as.slice(1, -1).forEach((a) => { const b = gaps[a].back; if (b.length) { path.push([ax(a), L]); b.slice().reverse().forEach((i) => { order.push(i); path.push(P[i]); }); path.push([ax(a), L]); } });
        path.push([ax(lastA), L]); idxIn(lastA).slice().reverse().forEach((i) => { order.push(i); path.push(P[i]); }); path.push([ax(lastA), 0]);
        as.slice(1, -1).reverse().forEach((a) => { const f = gaps[a].front; if (f.length) { path.push([ax(a), 0]); f.forEach((i) => { order.push(i); path.push(P[i]); }); path.push([ax(a), 0]); } });
      }
    }
    path.push(DEPOT);
    return { order, path };
  }
  function pathLength(path) { let s = 0; for (let i = 1; i < path.length; i++) s += Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]); return s; }
  const LENGTH = { "S-shape": sShape, Return: returnPolicy, "Largest gap": largestGap, Optimised: (p) => optimised(p)[0] };
  root.Route = { ax, byAisle, sShape, returnPolicy, largestGap, dist, twoOpt, optimised, plan, pathLength, LENGTH, POLICIES: Object.keys(LENGTH) };
})(typeof window !== "undefined" ? window : globalThis);
