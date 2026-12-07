/* app.js — Dispatch Board pages: the board (map, calls, roster), technician view, day report, about */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, drawer, closeDrawer } = Kit;
  const S = Dispatch.S, D = DB_DATA, C = D.consts;
  const RESEARCH = "https://research.stellargrove.com/ops/dispatch_assign/";
  const PX = 70, W = C.TOWN[0] * PX, H = C.TOWN[1] * PX;
  const X = (x) => x * PX, Y = (y) => H - y * PX;
  const TCOL = ["#f2d15c", "#79b1e0", "#43c27a", "#e08a5f", "#c46a9e", "#9fb6c6", "#d4a24c", "#4d92ca"];
  const SK = { HVAC: "var(--c2)", Plumbing: "var(--c4)", Electrical: "var(--c5)" };
  Dispatch.reset();
  Dispatch.advance(150); // open at 10:25 with the morning under way
  const clk = Dispatch.clock;

  function townSvg(id) {
    let s = `<svg id="${id}" class="town" viewBox="-10 -10 ${W + 20} ${H + 20}"><rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" class="land"/>`;
    s += `<path d="M ${X(0)} ${Y(5.2)} C ${X(3)} ${Y(5.8)}, ${X(5)} ${Y(4.4)}, ${X(7)} ${Y(4.9)} S ${X(10)} ${Y(6.1)}, ${X(12)} ${Y(5.6)}" class="river"/>`;
    [[1.2, 0.8, 1.6, 1.0], [8.2, 6.6, 1.4, 1.0], [4.6, 1.2, 1.0, 0.8]].forEach(([x, y, w, h]) => { s += `<rect x="${X(x)}" y="${Y(y + h)}" width="${w * PX}" height="${h * PX}" rx="10" class="park"/>`; });
    for (let x = 0; x <= C.TOWN[0]; x += 0.5) s += `<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${H}" class="${x % 4 === 0 ? "art" : "st"}"/>`;
    for (let y = 0; y <= C.TOWN[1]; y += 0.5) s += `<line x1="0" y1="${Y(y)}" x2="${W}" y2="${Y(y)}" class="${y % 4 === 0 ? "art" : "st"}"/>`;
    [["Old Harbor", 1.5, 6.9], ["Millrace", 6, 7.4], ["Eastshore", 10.2, 7.6], ["Downtown", 5.6, 3.3], ["Kettle Hill", 9.8, 2.1], ["Westgate", 1.4, 3.2]].forEach(([n, x, y]) => { s += `<text x="${X(x)}" y="${Y(y)}" class="hood">${n}</text>`; });
    s += `<g class="lines"></g><g class="jobs"></g><g class="trucks"></g></svg>`;
    return s;
  }
  function drawTown(svg, opts = {}) {
    const gl = svg.querySelector(".lines"), gj = svg.querySelector(".jobs"), gt = svg.querySelector(".trucks");
    gl.innerHTML = S.techs.map((tk) => {
      const pts = []; let p = tk.pos;
      if (tk.cur && tk.phase === "driving") { const q = tk.cur.job.loc; pts.push(`M${X(p[0])} ${Y(p[1])}`, `L${X(q[0])} ${Y(p[1])}`, `L${X(q[0])} ${Y(q[1])}`); p = q; }
      else if (tk.cur) p = tk.cur.job.loc;
      const route = tk.queue.map((j) => { const seg = `M${X(p[0])} ${Y(p[1])} L${X(j.loc[0])} ${Y(p[1])} L${X(j.loc[0])} ${Y(j.loc[1])}`; p = j.loc; return seg; }).join(" ");
      return `<path d="${pts.join(" ")}" class="drv" style="stroke:${TCOL[tk.id]}"/><path d="${route}" class="plan" style="stroke:${TCOL[tk.id]}"/>`;
    }).join("");
    gj.innerHTML = S.jobs.filter((j) => j.status !== "done" || S.t - j.doneAt < 20).map((j) => `<g transform="translate(${X(j.loc[0])},${Y(j.loc[1])})" class="job ${j.status} ${j.prio}" data-job="${j.ref}"><circle r="${j.prio === "emergency" ? 9 : 7}" style="fill:${SK[j.skill]}"/>${j.status === "new" ? `<circle r="14" class="job-ring"/>` : ""}${j.status === "done" ? '<path d="M-4 0l3 3 5-6" class="tick"/>' : ""}</g>`).join("");
    gt.innerHTML = S.techs.map((tk) => `<g transform="translate(${X(tk.pos[0])},${Y(tk.pos[1])})" class="truck ${tk.phase}" data-tech="${tk.id}"><rect x="-11" y="-8" width="22" height="16" rx="4" style="fill:${TCOL[tk.id]}"/><text y="4" class="truck-l">${tk.name[0]}</text>${tk.phase === "onsite" ? '<circle r="16" class="onsite"/>' : ""}</g>`).join("");
  }
  const jobChip = (j) => ({ new: chip("Unassigned", "crit"), assigned: chip("Assigned", "info"), enroute: chip("En route", "warn"), onsite: chip("On site", "ok"), done: chip("Done", "") }[j.status]);

  /* ---------------------------------------------------------------------- board */
  function renderBoard(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Brightline Home Services · Harlow Point</div><h1>Dispatch board</h1><p>Calls come in through the day; trucks drive the streets to them. Choose how calls are assigned, or take over and dispatch by hand with ranked suggestions.</p></div>
      ${seg("bdPol", [["batch", "Batch-optimal"], ["greedy", "Greedy"], ["manual", "Manual"]], S.policy)}</div>
      <div class="grid g5" id="bdK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1fr) 340px"><div class="card"><div id="bdMap">${townSvg("bdSvg")}</div><div class="legend mt">${Object.entries(SK).map(([k, v]) => `<span><i style="background:${v};border-radius:50%"></i>${k}</span>`).join("")}<span><i style="border:2px solid var(--crit);border-radius:50%;background:none"></i>Unassigned</span><span class="small muted">Solid line: driving now · dashed: planned</span></div></div>
        <div class="stack"><div class="card"><div class="card-h"><h3>Calls</h3><span class="small muted" id="bdN"></span></div><div class="jl" id="bdJobs"></div></div></div></div>
      <div class="card mt"><div class="card-h"><h3>Technicians</h3></div><div class="roster" id="bdRoster"></div></div>`;
    onSeg("bdPol", (v) => { Dispatch.act({ type: "policy", v }); toast({ batch: "Batch-optimal: waiting calls are matched every 10 minutes.", greedy: "Greedy: each call goes straight to the soonest arrival.", manual: "Manual: click an unassigned call to dispatch it." }[v]); });
    const svg = $("#bdSvg");
    svg.addEventListener("click", (e) => { const j = e.target.closest("[data-job]"); if (j) openJob(j.dataset.job); });
    $("#bdJobs").addEventListener("click", (e) => { const r = e.target.closest("[data-job]"); if (r) openJob(r.dataset.job); });
    const refresh = () => {
      drawTown(svg);
      const done = S.jobs.filter((j) => j.arrived != null), em = done.filter((j) => j.prio === "emergency");
      $("#bdK").innerHTML = kpi(ICON.alert + "Unassigned", fmt.n(S.jobs.filter((j) => j.status === "new").length), `${S.jobs.filter((j) => j.status === "new" && j.prio === "emergency").length} emergencies`, S.jobs.some((j) => j.status === "new" && j.prio === "emergency") ? "alert" : "") +
        kpi(ICON.truck + "On the road", `${S.techs.filter((t) => t.phase === "driving").length} / ${S.techs.length}`, `${S.techs.filter((t) => t.phase === "onsite").length} on site`) +
        kpi(ICON.check + "On time", done.length ? fmt.pct(done.filter((j) => j.arrived <= j.deadline).length / done.length) : "—", `${done.length} arrivals today`) +
        kpi(ICON.fire + "Emergencies on time", em.length ? fmt.pct(em.filter((j) => j.arrived <= j.deadline).length / em.length) : "—", `within ${C.SLA.emergency} min · ${em.length} so far`) +
        kpi(ICON.route + "Driving per job", done.length ? (S.techs.reduce((s, t) => s + t.drive, 0) / done.length).toFixed(0) + " min" : "—", "all technicians");
      const list = S.jobs.filter((j) => j.status !== "done").sort((a, b) => (a.status === "new" ? 0 : 1) - (b.status === "new" ? 0 : 1) || (a.prio === "emergency" ? -1 : 1) - (b.prio === "emergency" ? -1 : 1) || a.deadline - b.deadline);
      $("#bdN").textContent = `${list.length} open · ${S.jobs.filter((j) => j.status === "done").length} done`;
      $("#bdJobs").innerHTML = list.slice(0, 30).map((j) => { const left = j.deadline - S.t; return `<div class="jl-row ${j.prio}" data-job="${j.ref}"><div><b>${j.ref}</b> ${j.prio === "emergency" ? '<span class="em">EMERGENCY</span>' : ""}<div class="small">${esc(j.issue)} · ${esc(j.addr)}</div><div class="small muted">${j.skill}${j.tech != null ? " · " + S.techs[j.tech].name : ""}${j.status === "enroute" ? ` · ETA ${clk(j.eta)}` : ""}</div></div><div style="text-align:right">${jobChip(j)}<div class="small num ${left < 0 ? "crit-txt" : left < 30 ? "warn-txt" : "muted"}">${j.arrived != null ? "arrived" : left < 0 ? Math.round(-left) + "m late" : Math.round(left) + "m to SLA"}</div></div></div>`; }).join("") || '<div class="empty small">All caught up.</div>';
      $("#bdRoster").innerHTML = S.techs.map((tk) => `<div class="rs" data-t="${tk.id}"><span class="rs-dot" style="background:${TCOL[tk.id]}">${tk.name[0]}</span><div><b>${tk.name}</b><div class="small muted">${tk.skills.join(" · ")}</div></div><div class="small">${tk.phase === "driving" ? `Driving to ${tk.cur.job.ref} · ETA ${clk(tk.cur.arrive)}` : tk.phase === "onsite" ? `On site at ${tk.cur.job.ref} until ~${clk(tk.cur.end)}` : "Available"}</div><div class="small muted">${tk.queue.length ? tk.queue.length + " queued" : ""} · ${tk.done} done · ${Math.round(tk.drive)} min driven</div></div>`).join("");
    };
    refresh();
    return refresh;
  }
  function openJob(ref) {
    const j = S.jobs.find((x) => x.ref === ref); if (!j) return;
    const sug = Dispatch.suggest(j);
    const d = drawer(`<div class="eyebrow">${j.skill}${j.prio === "emergency" ? " · emergency" : ""}</div><h2>${esc(j.ref)}: ${esc(j.issue)}</h2><div class="row mt">${jobChip(j)}</div>`,
      `<div class="grid g2">${kpi("Customer", esc(j.customer), esc(j.addr))}${kpi("Called", clk(j.call), `SLA by ${clk(j.deadline)}`)}${kpi("Estimated work", Math.round(j.dur) + " min", "")}${kpi("Status", j.arrived != null ? "Arrived " + clk(j.arrived) : j.tech != null ? S.techs[j.tech].name : "Waiting", "")}</div>
       ${j.status === "new" ? `<h3 class="mt2">Suggested technicians</h3><p class="small muted">Qualified technicians ranked by when they could arrive, counting the work already in their queue.</p>${sug.map((s, i) => `<div class="sug ${i === 0 ? "best" : ""}"><span class="rs-dot" style="background:${TCOL[s.tk.id]}">${s.tk.name[0]}</span><div><b>${s.tk.name}</b><div class="small muted">${s.tk.queue.length + (s.tk.cur ? 1 : 0)} job(s) ahead</div></div><div class="small ${s.eta > j.deadline ? "crit-txt" : "ok-txt"}">ETA ${clk(s.eta)}${s.eta > j.deadline ? " · late" : ""}</div><button class="btn small ${i === 0 ? "primary" : ""}" data-asg="${s.tk.id}">Assign</button></div>`).join("")}` : ""}`);
    $$("[data-asg]", d).forEach((b) => b.onclick = () => { Dispatch.act({ type: "assign", job: j.ref, tech: Number(b.dataset.asg) }); toast(`${esc(j.ref)} assigned to ${esc(S.techs[Number(b.dataset.asg)].name)}.`); closeDrawer(); Kit.refresh(); });
  }

  /* ---------------------------------------------------------------------- technician view */
  const TV = { tech: 0, photo: 0 };
  function renderTech(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">In the truck</div><h1>Technician app</h1><p>What a technician sees: their current job, the next ones, and a checklist with photos. Pick a technician.</p></div>${seg("tvT", S.techs.map((t) => [t.id, t.name]), TV.tech)}</div>
      <div class="grid" style="grid-template-columns:360px minmax(0,1fr);align-items:start"><div class="phone"><div class="phone-screen"><div class="phone-status"><span id="tvClock"></span><span>LTE ● 64%</span></div><div class="phone-body" id="tvBody"></div></div></div>
        <div class="card"><div class="card-h"><h3 id="tvName"></h3></div>${townSvg("tvSvg")}</div></div>`;
    onSeg("tvT", (v) => { TV.tech = Number(v); TV.photo = 0; last = ""; refresh(); });
    let last = "";
    const refresh = () => {
      const tk = S.techs[TV.tech];
      $("#tvClock").textContent = clk(S.t); $("#tvName").textContent = `${tk.name}'s day`;
      drawTown($("#tvSvg"));
      $$("#tvSvg .truck").forEach((g) => g.style.opacity = Number(g.dataset.tech) === tk.id ? 1 : 0.2);
      const key = `${tk.id}|${tk.phase}|${tk.cur ? tk.cur.job.ref : ""}|${tk.queue.length}|${TV.photo}`;
      if (key === last) { const e = $("#tvEta"); if (e && tk.cur) e.textContent = Math.max(0, Math.round(tk.cur.arrive - S.t)) + " min"; return; }
      last = key;
      const j = tk.cur && tk.cur.job;
      let h = `<div class="small muted">${tk.name} · ${tk.skills.join(", ")}</div>`;
      if (!j) h += `<div class="tv-big">${tk.queue.length ? "Next job coming up" : "No job right now"}</div><div class="small muted" style="text-align:center">${tk.done} done today</div>`;
      else {
        h += `<div class="tv-card ${j.prio}"><div class="row"><b>${j.ref}</b>${j.prio === "emergency" ? '<span class="em">EMERGENCY</span>' : ""}</div><div class="tv-issue">${esc(j.issue)}</div><div class="small">${esc(j.customer)} · ${esc(j.addr)}</div></div>`;
        if (tk.phase === "driving") h += `<div class="tv-eta"><span>Arriving in</span><b id="tvEta">${Math.max(0, Math.round(tk.cur.arrive - S.t))} min</b><span class="small">${clk(tk.cur.arrive)} · SLA ${clk(j.deadline)}</span></div><button class="btn rf-btn">${ICON.route} Navigate</button>`;
        else h += `<div class="tv-check">${["Introduce yourself, confirm the issue", "Diagnose and quote", "Repair", "Test and clean up", "Customer signature"].map((c, i) => `<label class="row"><input type="checkbox" ${i < Math.floor(Kit.clamp((S.t - tk.cur.arrive) / j.dur, 0, 1) * 5) ? "checked" : ""}> ${c}</label>`).join("")}</div>
          <div class="tv-photo">${TV.photo ? `<div class="row small"><span>before.jpg</span><span class="spacer"></span><span>${TV.photo >= 100 ? "✓ uploaded" : TV.photo + "%"}</span></div>${Kit.bar(TV.photo / 100, "var(--brand)")}` : ""}</div><button class="btn rf-btn" id="tvPh" ${TV.photo ? "disabled" : ""}>Add a photo</button>`;
      }
      if (tk.queue.length) h += `<div class="small muted mt">Up next</div>${tk.queue.map((q) => `<div class="tv-next"><b>${q.ref}</b> ${esc(q.issue)}<div class="small muted">${esc(q.addr)}</div></div>`).join("")}`;
      $("#tvBody").innerHTML = `<div class="slide-in-r">${h}</div>`;
      const ph = $("#tvPh"); if (ph) ph.onclick = () => { TV.photo = 1; const iv = setInterval(() => { TV.photo = Math.min(100, TV.photo + 7 + Math.random() * 12); last = ""; refresh(); if (TV.photo >= 100) clearInterval(iv); }, 120); };
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- report */
  function renderReport(view) {
    const B = D.by_load, loads = Object.keys(B).map(Number);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Today and the research</div><h1>Day report</h1><p>Today's numbers so far, next to the research: ${D.consts.CALLS_PER_DAY} calls a day over 120 simulated days, greedy vs batch-optimal.</p></div></div>
      <div class="grid g4">${kpi("Batch-optimal: emergencies on time", fmt.pct(D.base.batch.sla_em), "research, typical day", "good")}${kpi("Greedy: emergencies on time", fmt.pct(D.base.greedy.sla_em), "research, typical day")}${kpi("Driving per job", D.base.batch.drive.toFixed(0) + " vs " + D.base.greedy.drive.toFixed(0) + " min", "batch vs greedy")}${kpi("Today (" + S.policy + ")", (() => { const em = S.jobs.filter((j) => j.prio === "emergency" && j.arrived != null); return em.length ? fmt.pct(em.filter((j) => j.arrived <= j.deadline).length / em.length) : "—"; })(), "emergencies on time so far")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Emergencies on time by load</h3><p>Research: 120 days per load</p></div></div>${canvasBox("rpS")}</div>
        <div class="card"><div class="card-h"><div><h3>Today: call to arrival</h3><p>Minutes, each job so far</p></div></div>${canvasBox("rpW")}</div></div>`;
    chart("rpS", { type: "line", n: loads.length, xLabel: (i) => loads[i] + " calls", yFmt: (v) => fmt.pct(v), yMax: 1, series: [{ name: "Batch-optimal", y: loads.map((l) => B[l].batch.sla_em), color: "var(--c1)", dots: true }, { name: "Greedy", y: loads.map((l) => B[l].greedy.sla_em), color: "var(--c2)", dots: true }] });
    const arr = S.jobs.filter((j) => j.arrived != null);
    chart("rpW", { type: "scatter", points: arr.map((j) => ({ x: j.call / 60, y: j.arrived - j.call, color: j.arrived > j.deadline ? "var(--crit)" : j.prio === "emergency" ? "var(--c5)" : "var(--c1)", label: `${j.ref}: ${Math.round(j.arrived - j.call)} min` })), xMin: 8, xMax: 18, yMin: 0, xFmt: (v) => Math.round(v) + ":00", yFmt: (v) => v.toFixed(0), hlines: [{ y: C.SLA.emergency, label: "emergency SLA", color: "var(--c5)" }, { y: C.SLA.standard, label: "standard SLA", color: "var(--muted-fg)" }] });
    return null;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Dispatch Board is a Stellar Grove prototype of a field-service dispatch system for a fictional company in a fictional town.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt"><div class="step"><div><b>A live map:</b> trucks drive the street grid, planned routes dashed, unassigned calls pulsing.</div></div><div class="step"><div><b>Three ways to dispatch:</b> batch-optimal (Hungarian every 10 minutes), greedy (soonest arrival) or manual with ranked suggestions.</div></div><div class="step"><div><b>The technician's app</b> with ETA countdown, checklist and photo upload.</div></div></div></div>
        <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">ops/dispatch_assign/model.py</span> defines the town, technicians, calls and both policies; <span class="mono">js/assign.js</span> ports driving time, the Hungarian algorithm and the lateness cost; <span class="mono">js/dispatch.js</span> runs the live day. <span class="mono">check.js</span> compares assignments with Python and checks the live dispatcher reproduces the research's main result.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(D.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table><p class="small mt"><a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything is simulated: Brightline Home Services, Harlow Point, its technicians, customers and addresses are fictional.</div>`;
    return null;
  }

  Kit.boot({
    prefix: "bhdb", title: "Dispatch Board", sub: "Brightline Home Services", synth: "Simulated · fictional company",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
    nav: [{ label: "Dispatch", items: [["#/", ICON.map, "Dispatch board", "nNew"], ["#/tech", ICON.user, "Technician app"], ["#/report", ICON.trend, "Day report"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderBoard, routes: { tech: renderTech, report: renderReport, about: renderAbout },
    crumbs: (s) => [{ label: { "": "Dispatch board", tech: "Technician app", report: "Day report", about: "About" }[s[0] || ""] }],
    foot: `A Stellar Grove prototype. Fictional company and town · simulated calls and trucks.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: { start: Dispatch.START, perTick: 1, tickMs: 500, speeds: [[1, "Live", "2 simulated minutes per second"], [4, "×4", "8 simulated minutes per second"], [15, "×15", "30 simulated minutes per second"]],
      steps: [[15, "+15m"], [60, "+1h"]], reset: () => { Dispatch.reset(); Dispatch.advance(150); }, fmt: (d) => fmt.clock(d) },
    status: () => { const n = S.jobs.filter((j) => j.status === "new" && j.prio === "emergency").length; return n ? ["crit", n + " emergency"] : S.jobs.filter((j) => j.status === "new").length > 4 ? ["warn", "Backlog"] : ["ok", "Normal"]; },
    badges: () => { const n = S.jobs.filter((j) => j.status === "new").length; Kit.badge("nNew", n || "", n ? "badge" : ""); },
    share: { get: Dispatch.share, set: (st) => Dispatch.restore(st) },
    tour: [
      { hash: "#/", sel: null, title: "A dispatch day, simulated", text: "Brightline Home Services and Harlow Point are fictional: eight technicians, about 62 calls a day, a fifth of them emergencies. Five stops." },
      { hash: "#/", sel: "#bdMap", title: "Trucks on the map", text: "Each truck drives the street grid to its job; solid lines are driving now, dashed are planned. Unassigned calls pulse.", act: () => { Kit.Clock.setSpeed(4); Kit.Clock.play(); } },
      { hash: "#/", sel: "#bdPol", title: "How calls get assigned", text: "Batch-optimal holds calls for up to 10 minutes and matches them all at once. Greedy sends each call to the soonest arrival. Or dispatch by hand." },
      { hash: "#/tech", sel: ".phone", title: "In the truck", text: "The technician's view: ETA counting down, a checklist on site and a photo upload." },
      { hash: "#/report", sel: "#rpS", title: "Why batch wins", text: "Over 120 simulated days, batch-optimal gets far more emergencies there on time and drives less. Thanks for the tour." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  Kit.Clock.now = () => Dispatch.now();
  Kit.Clock.advance = function (min) { Dispatch.advance(min); this.emit(); };
  Kit.refresh();
})();
