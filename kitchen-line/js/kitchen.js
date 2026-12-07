/* kitchen.js — Copper & Tide's line, simulated a second at a time: tickets fire to stations, cooks work their slots
   first come first served, expo plates complete tickets. Same menu, slots and evening profile as the research. */
(function (root) {
  "use strict";
  const Kt = root.Kit, C = root.CT_DATA.consts;
  const START = new Date(Date.UTC(2026, 11, 5, 16, 30));
  const SERVERS = ["Maya", "Jonah", "Priya", "Luis", "Tess"];
  const K = {};
  function reset(seed) {
    Object.assign(K, { seed: seed || root.CT_DATA.seed, rng: Kt.RNG(seed || root.CT_DATA.seed), t: 0, next: 101, tickets: [], staff: Object.assign({}, C.STAFF), scale: 1, constant: null,
      autoExpo: true, expoBusyUntil: 0, busy: Object.fromEntries(C.STATIONS.map((s) => [s, 0])), feed: [], seq: 0, actions: [], menu: JSON.parse(JSON.stringify(C.MENU)) });
    K.queue = Object.fromEntries(C.STATIONS.map((s) => [s, []]));
    K.cooking = Object.fromEntries(C.STATIONS.map((s) => [s, []]));
    K.dishes = Object.keys(K.menu);
  }
  const sig = Math.sqrt(Math.log(1 + C.SERVICE_CV * C.SERVICE_CV));
  function rate(tSec) { if (K.constant) return K.constant; const i = Math.floor(tSec / 1800); return (C.PROFILE[i] || 0) * K.scale; }
  function log(title, sub, cls = "") { K.feed.push({ seq: ++K.seq, t: K.t, title, sub, cls }); if (K.feed.length > 200) K.feed.shift(); }
  function fire() {
    const rng = K.rng, [ns, ps] = C.ITEMS, n = rng.weighted(ns, ps);
    const shares = K.dishes.map((d) => K.menu[d][0]);
    const tk = { id: K.next++, table: rng.int(1, 34), server: rng.pick(SERVERS), fired: K.t, items: [], status: "open", seats: n };
    for (let i = 0; i < n; i++) {
      const dish = rng.weighted(K.dishes, shares);
      K.menu[dish][1].forEach(([st, m]) => { const it = { dish, station: st, mean: m, status: "queued", ticket: tk }; tk.items.push(it); K.queue[st].push(it); });
    }
    K.tickets.push(tk);
    if (K.onFire) K.onFire(tk);
  }
  function step(dt) {
    const rng = K.rng;
    K.t += dt;
    if (rng.u() < rate(K.t) / 3600 * dt) fire();
    C.STATIONS.forEach((s) => {
      const cap = K.staff[s] * C.SLOTS[s];
      K.busy[s] += K.cooking[s].length * dt / 60;
      K.cooking[s] = K.cooking[s].filter((it) => { if (it.end <= K.t) { it.status = "done"; return false; } return true; });
      while (K.cooking[s].length < cap && K.queue[s].length) {
        const it = K.queue[s].shift();
        it.status = "cooking"; it.start = K.t; it.end = K.t + it.mean * 60 * Math.exp(rng.normal(-sig * sig / 2, sig));
        K.cooking[s].push(it);
      }
    });
    K.tickets.forEach((tk) => {
      if (tk.status === "open" && tk.items.every((i) => i.status === "done")) { tk.status = "ready"; tk.ready = K.t; }
      if (tk.status === "ready" && K.autoExpo && K.t >= K.expoBusyUntil) { K.expoBusyUntil = K.t + rng.exp(1 / (C.EXPO_MEAN * 60)); tk.status = "plating"; tk.plateEnd = K.expoBusyUntil; }
      if (tk.status === "plating" && K.t >= tk.plateEnd) bump(tk, true);
    });
    if (K.tickets.length > 400) K.tickets = K.tickets.filter((tk) => tk.status !== "bumped" || K.t - tk.bumped < 3600 * 3);
  }
  function bump(tk, auto) {
    tk.status = "bumped"; tk.bumped = K.t;
    const mins = (tk.bumped - tk.fired) / 60;
    if (mins > C.LATE) log(`Late ticket #${tk.id}`, `Table ${tk.table} · ${mins.toFixed(1)} min`, "crit");
    if (K.onBump) K.onBump(tk, auto);
  }
  function act(a, replay) {
    if (!replay) { a.t = K.t; K.actions.push(a); }
    if (a.type === "staff") { K.staff[a.s] = a.n; log(`${a.s}: ${a.n} cook${a.n > 1 ? "s" : ""}`, `${a.n * C.SLOTS[a.s]} slots`, "info"); }
    else if (a.type === "rush") { K.scale = a.on ? 1.5 : 1; log(a.on ? "Rush mode: +50% tickets" : "Rush mode off", "", a.on ? "warn" : ""); }
    else if (a.type === "expo") K.autoExpo = a.on;
    else if (a.type === "bump") { const tk = K.tickets.find((x) => x.id === a.id); if (tk && tk.status === "ready") bump(tk, false); }
    else if (a.type === "special") { K.menu["Hanger steak frites"][0] = a.on ? 0.24 : C.MENU["Hanger steak frites"][0]; log(a.on ? "Steak special pushed" : "Special off", a.on ? "Servers are selling the steak frites" : "", "info"); }
  }
  function advance(sec) { const n = Math.round(sec); for (let i = 0; i < n; i++) step(1); }
  const now = () => new Date(START.getTime() + K.t * 1000);
  function share() { return { s: K.seed, t: K.t, a: K.actions.slice() }; }
  function restore(st) { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - K.t); act(a, true); K.actions.push(a); }); advance(st.t - K.t); }
  root.Kitchen = { K, reset, step, advance, act, now, share, restore, START, rate };
})(typeof window !== "undefined" ? window : globalThis);
