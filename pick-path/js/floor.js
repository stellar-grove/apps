/* floor.js — Northgate Fulfillment's pick floor, simulated: orders arrive, are batched onto carts, routed with the
   chosen policy and walked by six pickers at cart speed, with scan time (and the odd mis-scan) at every pick. */
(function (root) {
  "use strict";
  const K = root.Kit, R = root.Route, D = root.PP_DATA, C = D.consts;
  const START = new Date(Date.UTC(2026, 11, 3, 13, 0));
  const NAMES = ["Ana", "Ben", "Chloe", "Dev", "Eli", "Femi"];
  const COLORS = ["#f2d15c", "#79b1e0", "#43c27a", "#e08a5f", "#c46a9e", "#9fb6c6"];
  const ITEMS = ["Cotton tee M", "USB-C cable 2 m", "Travel mug 16 oz", "Phone case", "Yoga mat", "LED bulb 4-pack", "Notebook A5", "Hand cream", "Socks 3-pack", "Desk lamp",
    "Water bottle", "Screwdriver set", "Dog leash", "Tea sampler", "Bike light", "Kids puzzle", "Spatula", "Throw pillow", "Earbuds", "Candle"];
  const F = {};
  function reset(seed) {
    const rng = K.RNG(seed || D.seed);
    Object.assign(F, { seed: seed || D.seed, rng, t: 0, policy: "Optimised", batchSize: 4, slotting: "abc", orders: [], done: [], seq: 0, feed: [], actions: [], nextOrder: 7001,
      pickers: NAMES.map((n, i) => ({ id: i, name: n, color: COLORS[i], x: 0, y: -2, state: "idle", path: [], seg: 0, stops: [], wait: 0, lines: 0, metres: 0, batch: null, history: [], manual: false })),
      heat: {}, hist: [], scanFail: 0 });
    // popularity (Zipf) and the two slottings, same shape as the research
    const n = C.SKUS, w = []; let s = 0; for (let i = 1; i <= n; i++) { w.push(1 / Math.pow(i, 0.9)); s += 1 / Math.pow(i, 0.9); }
    F.cum = []; let c = 0; w.forEach((v) => { c += v / s; F.cum.push(c); });
    const locs = []; for (let a = 0; a < C.AISLES; a++) for (let b = 0; b < C.BAYS; b++) for (let k = 0; k < 8; k++) locs.push([a, (b + 0.5) * C.AISLE_LEN / C.BAYS, b, k]);
    F.slotsAbc = locs.slice().sort((p, q) => R.dist([0, 0], [R.ax(p[0]), p[1]]) - R.dist([0, 0], [R.ax(q[0]), q[1]]));
    F.slotsRand = rng.shuffle(locs);
    for (let i = 0; i < 36; i++) newOrder();
  }
  function sku() { const u = F.rng.u(); let lo = 0, hi = F.cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (F.cum[m] < u) lo = m + 1; else hi = m; } return lo; }
  function newOrder() {
    const rng = F.rng, n = rng.weighted([1, 2, 3, 4, 5, 6], [18, 24, 22, 16, 12, 8]);
    const lines = []; const seen = new Set();
    while (lines.length < n) { const k = sku(); if (seen.has(k)) continue; seen.add(k); const loc = (F.slotting === "abc" ? F.slotsAbc : F.slotsRand)[k]; lines.push({ sku: "SKU-" + String(10000 + k), item: ITEMS[k % ITEMS.length], qty: rng.weighted([1, 2, 3], [70, 22, 8]), a: loc[0], y: loc[1], bay: loc[2], level: "ABCD"[loc[3] % 4], side: loc[3] < 4 ? "L" : "R" }); }
    F.orders.push({ id: "SO-" + F.nextOrder++, lines, arrived: F.t, rush: rng.chance(0.12) });
  }
  function log(title, sub, cls = "", picker) { F.feed.push({ seq: ++F.seq, t: F.t, title, sub, cls, picker }); if (F.feed.length > 300) F.feed.shift(); }
  function assign(p) {
    if (!F.orders.length) return;
    // wait for a full cart unless the oldest order has waited five minutes
    if (F.orders.length < F.batchSize && F.t - Math.min(...F.orders.map((o) => o.arrived)) < 300) return;
    F.orders.sort((a, b) => (b.rush - a.rush) || (a.arrived - b.arrived));
    const batch = F.orders.splice(0, F.batchSize);
    const lines = batch.flatMap((o) => o.lines.map((l) => Object.assign({ order: o.id }, l)));
    const pl = R.plan(F.policy, lines.map((l) => [l.a, l.y]));
    p.batch = { orders: batch, lines, started: F.t, policy: F.policy, planned: R.pathLength(pl.path) };
    p.path = pl.path.map((q) => q.slice()); p.seg = 0; p.x = 0; p.y = 0;
    p.stops = pl.order.map((i) => lines[i]); p.nextStop = 0; p.state = "walking";
    log(`${p.name} started a cart`, `${batch.length} orders · ${lines.length} lines · ${F.policy} · ${Math.round(p.batch.planned)} m planned`, "info", p.id);
  }
  function step(dt) { // dt in seconds
    const rng = F.rng;
    F.t += dt;
    if (rng.u() < dt / 12) newOrder(); // about 300 orders (930 lines) an hour: close to what six pickers can do
    F.pickers.forEach((p) => {
      if (p.state === "idle") { assign(p); return; }
      if (p.state === "picking") {
        if (p.manual && !p.scanned) return;
        p.wait -= dt;
        if (p.wait <= 0) { const l = p.stops[p.nextStop]; p.lines++; F.heat[l.a + ":" + l.bay] = (F.heat[l.a + ":" + l.bay] || 0) + 1; p.history.push(F.t); p.nextStop++; p.state = "walking"; p.scanned = false; }
        return;
      }
      // walking along the polyline
      let left = C.WALK * dt;
      while (left > 0 && p.seg < p.path.length - 1) {
        const a = p.path[p.seg], b = p.path[p.seg + 1];
        const segLen = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
        const done = Math.abs(p.x - a[0]) + Math.abs(p.y - a[1]);
        const rem = segLen - done;
        if (rem <= left) { p.x = b[0]; p.y = b[1]; p.seg++; left -= rem; p.metres += rem;
          const l = p.stops[p.nextStop];
          if (l && Math.abs(R.ax(l.a) - p.x) < 1e-6 && Math.abs(l.y - p.y) < 1e-6) {
            p.state = "picking"; p.wait = C.PICK_SECONDS + rng.range(-2, 4) + (l.qty - 1) * 2;
            if (rng.chance(0.015)) { p.wait += 7; F.scanFail++; log(`Mis-scan: ${p.name}`, `${l.sku} at aisle ${l.a + 1} bay ${l.bay + 1}: re-scanned`, "warn", p.id); }
            return;
          }
        } else { const k = (done + left) / segLen; p.x = a[0] + (b[0] - a[0]) * k; p.y = a[1] + (b[1] - a[1]) * k; p.metres += left; left = 0; }
      }
      if (p.seg >= p.path.length - 1) {
        const b = p.batch, mins = (F.t - b.started) / 60;
        b.orders.forEach((o) => F.done.push({ id: o.id, lines: o.lines.length, arrived: o.arrived, done: F.t, picker: p.id, rush: o.rush }));
        log(`${p.name} packed out ${b.orders.length} orders`, `${b.lines.length} lines in ${mins.toFixed(1)} min · ${Math.round(b.planned)} m`, "ok", p.id);
        p.batch = null; p.state = "idle"; p.path = []; p.x = 0; p.y = -2;
      }
    });
    if (Math.floor(F.t / 900) !== Math.floor((F.t - dt) / 900)) F.hist.push({ t: F.t, done: F.done.length, lines: F.pickers.reduce((s, p) => s + p.lines, 0), metres: F.pickers.reduce((s, p) => s + p.metres, 0), backlog: F.orders.length });
  }
  function act(a, replay) {
    if (!replay) { a.t = F.t; F.actions.push(a); }
    if (a.type === "policy") { F.policy = a.v; log("Routing changed", `New carts use ${a.v}`, "info"); }
    else if (a.type === "batch") { F.batchSize = a.v; log("Batch size changed", `${a.v} orders per cart`, "info"); }
    else if (a.type === "slotting") { F.slotting = a.v; log("Slotting changed", a.v === "abc" ? "Fast movers near pack-out (new orders)" : "Random slotting (new orders)", "info"); }
    else if (a.type === "manual") F.pickers[0].manual = a.on;
    else if (a.type === "scan") { const p = F.pickers[0]; if (p.state === "picking") p.scanned = true; }
  }
  function advance(sec) { const n = Math.round(sec); for (let i = 0; i < n; i++) step(1); }
  const now = () => new Date(START.getTime() + F.t * 1000);
  function share() { return { s: F.seed, t: F.t, a: F.actions.slice() }; }
  function restore(st) { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - F.t); act(a, true); F.actions.push(a); }); advance(st.t - F.t); }
  root.Floor = { F, reset, step, advance, act, now, share, restore, START, NAMES };
})(typeof window !== "undefined" ? window : globalThis);
