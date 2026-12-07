/* assign.js — port of the functions marked PORTED in tara ops/dispatch_assign/model.py: driving time, the Hungarian
   algorithm and the lateness cost. check.js compares them with Python; change both together. */
(function (root) {
  "use strict";
  const C = root.DB_DATA.consts;
  function travel(a, b) { return (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])) * C.MIN_PER_KM + C.SETUP_MIN; }
  function hungarian(cost) {
    const n = cost.length, m = n ? cost[0].length : 0, size = Math.max(n, m);
    const a = []; for (let i = 0; i < size; i++) { const r = []; for (let j = 0; j < size; j++) r.push(i < n && j < m ? cost[i][j] : 0); a.push(r); }
    const u = new Array(size + 1).fill(0), v = new Array(size + 1).fill(0), p = new Array(size + 1).fill(0), way = new Array(size + 1).fill(0);
    for (let i = 1; i <= size; i++) {
      p[0] = i; let j0 = 0; const minv = new Array(size + 1).fill(Infinity), used = new Array(size + 1).fill(false);
      while (true) {
        used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
        for (let j = 1; j <= size; j++) if (!used[j]) { const cur = a[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
        for (let j = 0; j <= size; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
        j0 = j1; if (p[j0] === 0) break;
      }
      while (true) { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; if (j0 === 0) break; }
    }
    const out = new Array(n).fill(-1);
    for (let j = 1; j <= size; j++) if (p[j] && p[j] <= n && j <= m) out[p[j] - 1] = j - 1;
    return out;
  }
  function jobCost(arrive, job) { const late = Math.max(0, arrive - job.deadline), w = job.prio === "emergency" ? 2 : 1; return late * C.LATE_PENALTY * w - (job.prio === "emergency" ? 15 : 0); }
  root.Assign = { travel, hungarian, jobCost };
})(typeof window !== "undefined" ? window : globalThis);
