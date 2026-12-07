/* dispatch.js — Brightline Home Services' day in Harlow Point, simulated minute by minute: calls come in, the chosen
   policy (or you) assigns them, trucks drive Manhattan routes, technicians work on site. Same rules as the research. */
(function (root) {
  "use strict";
  const K = root.Kit, A = root.Assign, D = root.DB_DATA, C = D.consts;
  const START = new Date(Date.UTC(2026, 11, 2, 0, 0)); // t is minutes since midnight
  const STREETS = ["Alder", "Birch", "Cedar", "Dock", "Elm", "Ferry", "Grove", "Harbor", "Iris", "Juniper", "Kettle", "Laurel", "Mill", "North", "Orchard", "Pine", "Quarry", "Ridge", "Shore", "Tide"];
  const LAST = ["Okafor", "Brennan", "Delacroix", "Nakamura", "Whitlock", "Quintero", "Holloway", "Pemberton", "Sato", "Ingram", "Vance", "Marsh", "Ellery", "Kowalski"];
  const ISSUE = { HVAC: ["No heat", "Furnace short-cycling", "Heat pump iced over", "Thermostat dead", "AC not cooling"], Plumbing: ["Burst pipe", "Water heater leaking", "Sewer backup", "Clogged main", "Toilet running"], Electrical: ["Breaker keeps tripping", "Outlets dead in kitchen", "Panel buzzing", "Lights flickering", "EV charger install"] };
  const S = {};
  function reset(seed) {
    const rng = K.RNG(seed || D.seed);
    Object.assign(S, { seed: seed || D.seed, rng, t: C.DAY[0] - 5, policy: "batch", jobs: [], seq: 0, feed: [], actions: [], next: 501,
      techs: C.TECHS.map(([name, skills, home], i) => ({ id: i, name, skills, home, loc: home.slice(), pos: home.slice(), freeAt: C.DAY[0], queue: [], cur: null, phase: "idle", drive: 0, work: 0, done: 0 })) });
    S.calls = planDay(rng);
  }
  function planDay(rng) {
    const out = [], sig = Math.sqrt(Math.log(1 + C.DUR_CV * C.DUR_CV));
    for (let i = 0; i < C.CALLS_PER_DAY; i++) out.push(C.DAY[0] + rng.u() * (C.DAY[1] - 30 - C.DAY[0]));
    out.sort((a, b) => a - b);
    return out.map((call) => {
      const skill = rng.weighted(C.SKILLS, C.SKILL_MIX), prio = rng.chance(C.EMERGENCY_SHARE) ? "emergency" : "standard";
      const loc = [rng.range(0.4, C.TOWN[0] - 0.4), rng.range(0.4, C.TOWN[1] - 0.4)];
      return { id: 0, call, skill, prio, loc, dur: C.DURATION[skill] * Math.exp(rng.normal(-sig * sig / 2, sig)), deadline: call + C.SLA[prio],
        customer: rng.pick(LAST), addr: `${rng.int(10, 990)} ${rng.pick(STREETS)} ${rng.pick(["St", "Ave", "Rd", "Ln", "Ct"])}`, issue: rng.pick(ISSUE[skill]), status: "new", tech: null };
    });
  }
  function log(title, sub, cls = "", job) { S.feed.push({ seq: ++S.seq, t: S.t, title, sub, cls, job }); if (S.feed.length > 300) S.feed.shift(); }
  function eta(tk, job) {
    let t = Math.max(tk.freeAt, S.t), loc = tk.loc;
    if (tk.cur) { t = tk.cur.end; loc = tk.cur.job.loc; }
    tk.queue.forEach((q) => { t += A.travel(loc, q.loc) + q.dur; loc = q.loc; });
    return t + A.travel(loc, job.loc);
  }
  function assign(tk, job, why) {
    tk.queue.push(job); job.status = "assigned"; job.tech = tk.id; job.assignedAt = S.t;
    log(`${job.ref} → ${tk.name}`, `${job.skill} · ${job.prio === "emergency" ? "EMERGENCY · " : ""}ETA ${clock(eta(tk, job) - 0)}${why ? " · " + why : ""}`, job.prio === "emergency" ? "warn" : "info", job.ref);
  }
  function clock(m) { m = Math.round(m); return String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function batchRound() {
    const pending = S.jobs.filter((j) => j.status === "new");
    const free = S.techs.filter((tk) => !tk.queue.length && !tk.cur && tk.freeAt <= S.t + C.BATCH_MIN || !tk.queue.length && tk.cur && tk.cur.end <= S.t + C.BATCH_MIN);
    if (!pending.length || !free.length) return;
    const cost = free.map((tk) => pending.map((job) => { if (!tk.skills.includes(job.skill)) return C.BIG; const a = eta(tk, job); return a - S.t + A.jobCost(a, job); }));
    let pairs = [];
    if (free.length <= pending.length) { const asg = A.hungarian(cost); asg.forEach((j, i) => { if (j >= 0 && cost[i][j] < C.BIG) pairs.push([free[i], pending[j]]); }); }
    else { const tr = pending.map((_, j) => free.map((__, i) => cost[i][j])), asg = A.hungarian(tr); asg.forEach((i, j) => { if (i >= 0 && tr[j][i] < C.BIG) pairs.push([free[i], pending[j]]); }); }
    pairs.forEach(([tk, job]) => assign(tk, job, "optimal match"));
  }
  function step() {
    S.t += 1;
    // calls
    while (S.calls.length && S.calls[0].call <= S.t) {
      const job = S.calls.shift(); job.ref = "W-" + S.next++; S.jobs.push(job);
      log(`New call ${job.ref}: ${job.issue}`, `${job.addr} · ${job.skill}${job.prio === "emergency" ? " · EMERGENCY" : ""}`, job.prio === "emergency" ? "crit" : "", job.ref);
      if (S.policy === "greedy") { const ok = S.techs.filter((tk) => tk.skills.includes(job.skill)); const best = ok.reduce((a, b) => (eta(b, job) < eta(a, job) ? b : a)); assign(best, job, "soonest arrival"); }
    }
    if (S.policy === "batch" && (S.t - C.DAY[0]) % C.BATCH_MIN === 0) batchRound();
    // technicians
    S.techs.forEach((tk) => {
      if (tk.cur) {
        const c = tk.cur;
        if (tk.phase === "driving") {
          const k = K.clamp((S.t - c.start) / Math.max(1, c.arrive - C.SETUP_MIN - c.start), 0, 1), dx = c.job.loc[0] - c.from[0], dy = c.job.loc[1] - c.from[1], L = Math.abs(dx) + Math.abs(dy), d = k * L;
          tk.pos = d <= Math.abs(dx) ? [c.from[0] + Math.sign(dx) * d, c.from[1]] : [c.job.loc[0], c.from[1] + Math.sign(dy) * (d - Math.abs(dx))];
          if (S.t >= c.arrive) { tk.phase = "onsite"; tk.pos = c.job.loc.slice(); c.job.status = "onsite"; c.job.arrived = S.t; const late = S.t > c.job.deadline; log(`${tk.name} arrived at ${c.job.ref}`, `${c.job.addr}${late ? ` · ${Math.round(S.t - c.job.deadline)} min past SLA` : " · on time"}`, late ? "crit" : "ok", c.job.ref); }
        } else if (tk.phase === "onsite" && S.t >= c.end) {
          c.job.status = "done"; c.job.doneAt = S.t; tk.done++; tk.work += c.job.dur; tk.loc = c.job.loc.slice(); tk.freeAt = c.end; tk.cur = null; tk.phase = "idle";
          log(`${tk.name} finished ${c.job.ref}`, `${c.job.issue} · ${Math.round(c.job.dur)} min on site`, "ok", c.job.ref);
        }
      }
      if (!tk.cur && tk.queue.length && tk.freeAt <= S.t) {
        // leave when free or when the job was assigned, whichever is later, not at the minute tick (as tara's model)
        const job = tk.queue.shift(), d = A.travel(tk.loc, job.loc), t0 = Math.max(tk.freeAt, job.assignedAt);
        tk.cur = { job, start: t0, from: tk.loc.slice(), arrive: t0 + d, end: t0 + d + job.dur }; tk.phase = "driving"; tk.drive += d; job.status = "enroute"; job.eta = t0 + d;
      }
    });
  }
  function act(a, replay) {
    if (!replay) { a.t = S.t; S.actions.push(a); }
    if (a.type === "policy") { S.policy = a.v; log("Dispatch mode", { batch: "Batch-optimal every 10 minutes", greedy: "Greedy: soonest arrival", manual: "Manual: you assign, with suggestions" }[a.v], "info"); }
    else if (a.type === "assign") { const job = S.jobs.find((j) => j.ref === a.job), tk = S.techs[a.tech]; if (job && tk && job.status === "new") assign(tk, job, "by dispatcher"); }
  }
  function advance(min) { const n = Math.round(min); for (let i = 0; i < n; i++) step(); }
  const now = () => new Date(START.getTime() + S.t * 60000);
  function share() { return { s: S.seed, t: S.t, a: S.actions.slice() }; }
  function restore(st) { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - S.t); act(a, true); S.actions.push(a); }); advance(st.t - S.t); }
  function suggest(job) { return S.techs.filter((tk) => tk.skills.includes(job.skill)).map((tk) => ({ tk, eta: eta(tk, job) })).sort((a, b) => a.eta - b.eta); }
  root.Dispatch = { S, reset, step, advance, act, now, share, restore, suggest, eta, clock, START };
})(typeof window !== "undefined" ? window : globalThis);
