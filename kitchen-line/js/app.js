/* app.js — Kitchen Line pages: the ticket rail, stations, service report, staffing planner, about */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast } = Kit;
  const K = Kitchen.K, Q = Queue, D = CT_DATA, C = D.consts;
  const RESEARCH = "https://research.stellargrove.com/ops/kitchen_queue/";
  const ST_COLOR = { Grill: "var(--c2)", Fry: "var(--c4)", "Sauté": "var(--c5)", Cold: "var(--c3)" };
  Kitchen.reset();
  Kitchen.advance(42 * 60); // open the app at 5:12 pm with tickets already on the rail
  let sound = false;
  function ding() { if (!sound) return; try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [880, 1320].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.05, ac.currentTime + i * 0.12); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.12 + 0.25); o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + i * 0.12); o.stop(ac.currentTime + i * 0.12 + 0.3); }); } catch (e) {} }
  const age = (tk) => ((tk.bumped || K.t) - tk.fired) / 60;
  const ageColor = (m) => { const k = Kit.clamp(m / C.LATE, 0, 1.25); const h = k < 0.5 ? 140 - k * 2 * 95 : k < 1 ? 45 - (k - 0.5) * 2 * 40 : 5; return `hsl(${h} 70% ${k > 1 ? 50 : 46}%)`; };

  /* ---------------------------------------------------------------------- the rail */
  const RAIL = { station: "All" };
  function cardHtml(tk) {
    const items = tk.items.filter((i) => RAIL.station === "All" || i.station === RAIL.station);
    return `<div class="tk ${tk.status}" id="tk${tk.id}" style="--age:${ageColor(age(tk))}"><div class="tk-h"><b>#${tk.id}</b><span>T${tk.table} · ${esc(tk.server)}</span><span class="tk-t num">${fmt.mmss(age(tk) * 60)}</span></div>
      <div class="tk-items">${items.map((i) => `<div class="tk-i ${i.status}"><span class="tk-st" style="background:${ST_COLOR[i.station]}">${i.station.slice(0, 2).toUpperCase()}</span><span class="tk-d">${esc(i.dish)}</span><span class="tk-s">${i.status === "done" ? "✓" : i.status === "cooking" ? `<i class="tk-p" style="--p:${Kit.clamp((K.t - i.start) / (i.end - i.start), 0, 1)}"></i>` : "○"}</span></div>`).join("")}</div>
      ${tk.status === "ready" ? `<button class="btn primary small tk-bump" data-bump="${tk.id}">Bump</button>` : tk.status === "plating" ? '<div class="tk-plate small">Plating at expo…</div>' : ""}</div>`;
  }
  function renderLine(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Copper & Tide Kitchen · Saturday dinner</div><h1>The pass</h1><p>Every ticket on the rail, fired to its stations the moment it's ordered. Borders run green to amber to red as tickets age; finished tickets plate at expo and fly off the rail.</p></div>
      <div class="row"><label class="row small"><input type="checkbox" id="lnSound"> Sound</label><label class="row small"><input type="checkbox" id="lnExpo" ${K.autoExpo ? "" : "checked"}> I'm expo (bump by hand)</label><button class="btn ${K.scale > 1 ? "danger" : ""}" id="lnRush">${ICON.fire} ${K.scale > 1 ? "End the rush" : "Rush mode"}</button></div></div>
      <div class="grid g6" id="lnK"></div>
      <div class="row mt mb">${seg("lnSt", ["All"].concat(C.STATIONS).map((s) => [s, s === "All" ? "All stations" : s]), RAIL.station)}<span class="spacer"></span><span class="small muted" id="lnCount"></span></div>
      <div class="rail" id="rail"></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Station load</h3><p>Items cooking and waiting, live</p></div></div><div id="lnLoad"></div></div>
        <div class="card"><div class="card-h"><div><h3>Ticket times tonight</h3><p>Minutes from fire to pass, each bumped ticket</p></div></div>${canvasBox("lnT", "short")}</div></div>`;
    $("#lnSound").onchange = (e) => { sound = e.target.checked; if (sound) ding(); };
    $("#lnExpo").onchange = (e) => Kitchen.act({ type: "expo", on: !e.target.checked });
    $("#lnRush").onclick = () => { Kitchen.act({ type: "rush", on: K.scale === 1 }); toast(K.scale > 1 ? "Rush mode: 50% more tickets. Watch the cold station." : "Back to a normal Saturday."); Kit.route(); };
    onSeg("lnSt", (v) => { RAIL.station = v; rail.innerHTML = ""; shown.clear(); refresh(); });
    const rail = $("#rail"), shown = new Map();
    rail.addEventListener("click", (e) => { const b = e.target.closest("[data-bump]"); if (b) Kitchen.act({ type: "bump", id: Number(b.dataset.bump) }); refresh(); });
    let tchart = null, nBumped = -1;
    const refresh = () => {
      const open = K.tickets.filter((tk) => tk.status !== "bumped" && (RAIL.station === "All" || tk.items.some((i) => i.station === RAIL.station))).sort((a, b) => a.fired - b.fired);
      const first = new Map(); shown.forEach((el, id) => first.set(id, el.getBoundingClientRect().left));
      // remove bumped cards with a flick
      shown.forEach((el, id) => { if (!open.find((tk) => tk.id === id)) { shown.delete(id); el.classList.add("flick"); setTimeout(() => el.remove(), 420); } });
      open.forEach((tk) => {
        let el = shown.get(tk.id);
        const html = cardHtml(tk);
        if (!el) { const w = document.createElement("div"); w.innerHTML = html; el = w.firstChild; el.classList.add("enter"); rail.appendChild(el); shown.set(tk.id, el); ding(); }
        else { const w = document.createElement("div"); w.innerHTML = html; el.className = w.firstChild.className; el.style.cssText = w.firstChild.style.cssText; el.innerHTML = w.firstChild.innerHTML; }
      });
      open.forEach((tk) => { const el = shown.get(tk.id); rail.appendChild(el); });
      shown.forEach((el, id) => { if (first.has(id)) { const d = first.get(id) - el.getBoundingClientRect().left; if (Math.abs(d) > 2 && el.animate) el.animate([{ transform: `translateX(${d}px)` }, { transform: "none" }], { duration: 350, easing: "cubic-bezier(.2,.7,.2,1)" }); } });
      const bumped = K.tickets.filter((tk) => tk.status === "bumped"), times = bumped.map((tk) => (tk.bumped - tk.fired) / 60).sort((a, b) => a - b);
      const lastHr = bumped.filter((tk) => K.t - tk.bumped < 3600);
      $("#lnK").innerHTML = kpi(ICON.list + "On the rail", fmt.n(K.tickets.filter((tk) => tk.status !== "bumped").length), `${K.tickets.filter((tk) => tk.status === "ready").length} ready for expo`) + kpi(ICON.check + "Bumped tonight", fmt.n(bumped.length), `${lastHr.length} in the last hour`) +
        kpi(ICON.clock + "Median ticket", times.length ? Kit.quantile(times, .5).toFixed(1) + " min" : "—", "fire to pass") + kpi(ICON.alert + "90th percentile", times.length ? Kit.quantile(times, .9).toFixed(1) + " min" : "—", `late after ${C.LATE} min`, times.length && Kit.quantile(times, .9) > C.LATE ? "alert" : "") +
        kpi(ICON.fire + "Late tickets", fmt.n(times.filter((x) => x > C.LATE).length), times.length ? fmt.pct(times.filter((x) => x > C.LATE).length / times.length) + " of tonight's" : "") + kpi(ICON.trend + "Ordering now", fmt.n(Kitchen.rate(K.t)) + "/h", K.scale > 1 ? "rush mode" : "tickets per hour");
      $("#lnCount").textContent = `${open.length} ticket${open.length === 1 ? "" : "s"}${RAIL.station !== "All" ? " with " + RAIL.station.toLowerCase() + " items" : ""}`;
      $("#lnLoad").innerHTML = C.STATIONS.map((s) => { const cap = K.staff[s] * C.SLOTS[s], ck = K.cooking[s].length, q = K.queue[s].length; return `<div class="ld-row"><b>${s}</b><span class="small muted">${K.staff[s]} cook${K.staff[s] > 1 ? "s" : ""} · ${cap} slots</span><div class="ld-slots">${[...Array(cap)].map((_, i) => `<i class="${i < ck ? "on" : ""}" style="--c:${ST_COLOR[s]}"></i>`).join("")}</div><span class="ld-q ${q > cap ? "crit-txt" : q ? "warn-txt" : "muted"}">${q} waiting</span></div>`; }).join("");
      if (bumped.length !== nBumped) {
        nBumped = bumped.length; const pts = bumped.slice(-160).map((tk) => ({ x: (tk.fired / 3600) + 16.5, y: (tk.bumped - tk.fired) / 60, color: (tk.bumped - tk.fired) / 60 > C.LATE ? "var(--crit)" : "var(--c1)", r: 3, label: `#${tk.id}: ${((tk.bumped - tk.fired) / 60).toFixed(1)} min` }));
        if (tchart) tchart.update({ points: pts }); else tchart = chart("lnT", { type: "scatter", points: pts, xMin: 16.5, xMax: 22.5, yMin: 0, xFmt: (v) => fmt.clock(new Date(Date.UTC(2026, 0, 1, Math.floor(v), Math.round((v % 1) * 60)))), yFmt: (v) => v.toFixed(0), hlines: [{ y: C.LATE, label: "late", color: "var(--crit)" }], animate: false });
      }
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- stations */
  function renderStations(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">The line</div><h1>Stations & staffing</h1><p>Each station has cooks, and each cook a few items going at once. Change the staffing live and the queues respond; the queueing formula's prediction sits beside what's actually happening.</p></div>
      <div class="row"><label class="row small"><input type="checkbox" id="stSp" ${K.menu["Hanger steak frites"][0] > 0.2 ? "checked" : ""}> Push the steak special</label></div></div>
      <div class="grid g4" id="stCards"></div>
      <div class="card mt"><div class="card-h"><div><h3>Queue at each station</h3><p>Items waiting for a free slot, last 2 hours</p></div></div>${canvasBox("stQ")}</div>`;
    $("#stSp").onchange = (e) => Kitchen.act({ type: "special", on: e.target.checked });
    const hist = (K.qHist = K.qHist || []);
    let ch = null;
    const refresh = () => {
      const r = Kitchen.rate(K.t), load = Q.stationLoad(r, K.menu);
      $("#stCards").innerHTML = C.STATIONS.map((s) => {
        const cap = K.staff[s] * C.SLOTS[s], [lam, m] = load[s], u = lam * m / cap, w = Q.mmcWait(cap, lam, m);
        return `<div class="card st-card"><div class="row" style="justify-content:space-between"><h3><i class="sw" style="background:${ST_COLOR[s]}"></i> ${s}</h3>${u > 0.9 ? chip("bottleneck", "crit") : u > 0.75 ? chip("busy", "warn") : chip("ok", "ok")}</div>
          <div class="gauge" style="--u:${Math.min(1, u)};--c:${u > .9 ? "var(--crit)" : u > .75 ? "var(--warn)" : "var(--ok)"}"><span>${fmt.pct(u)}</span></div>
          <div class="small muted" style="text-align:center">utilisation at the current order rate</div>
          <div class="row mt" style="justify-content:center"><button class="btn small" data-s="${s}" data-d="-1" ${K.staff[s] <= 1 ? "disabled" : ""}>−</button><b class="num">${K.staff[s]} cook${K.staff[s] > 1 ? "s" : ""} · ${cap} slots</b><button class="btn small" data-s="${s}" data-d="1" ${K.staff[s] >= 4 ? "disabled" : ""}>+</button></div>
          <div class="facts mt"><div><span>Formula wait</span>${isFinite(w) ? w.toFixed(1) + " min" : "overloaded"}</div><div><span>Waiting now</span>${K.queue[s].length} items</div><div><span>Cooking</span>${K.cooking[s].length}</div></div></div>`;
      }).join("");
      $$("[data-s]").forEach((b) => b.onclick = () => { Kitchen.act({ type: "staff", s: b.dataset.s, n: K.staff[b.dataset.s] + Number(b.dataset.d) }); toast(`${b.dataset.s}: ${K.staff[b.dataset.s]} cook${K.staff[b.dataset.s] > 1 ? "s" : ""}.`); refresh(); });
      if (!hist.length || K.t - hist[hist.length - 1].t >= 60) { hist.push({ t: K.t, q: Object.fromEntries(C.STATIONS.map((s) => [s, K.queue[s].length])) }); if (hist.length > 120) hist.shift(); }
      const series = C.STATIONS.map((s) => ({ name: s, y: hist.map((h) => h.q[s]), color: ST_COLOR[s] }));
      if (ch) ch.update({ series, n: hist.length }); else if (hist.length > 1) ch = chart("stQ", { type: "line", n: hist.length, xLabel: (i) => fmt.clock(new Date(Kitchen.START.getTime() + hist[i].t * 1000)), series, zero: true, animate: false });
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- report */
  function renderReport(view) {
    const b = K.tickets.filter((tk) => tk.status === "bumped"), t = b.map((tk) => (tk.bumped - tk.fired) / 60);
    const bins = [...Array(16)].map((_, i) => t.filter((x) => x >= i * 2 && x < (i + 1) * 2).length);
    const dish = {}; b.forEach((tk) => tk.items.forEach((i) => { dish[i.dish] = (dish[i.dish] || 0) + 1; }));
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Tonight so far</div><h1>Service report</h1><p>${b.length} tickets bumped since 4:30 pm. Compare with the research: across 200 simulated Saturdays the median ticket took ${D.p50.toFixed(1)} minutes and the 90th percentile ${D.p90.toFixed(1)}.</p></div></div>
      <div class="grid g4">${kpi("Median", t.length ? Kit.quantile(t.slice().sort((a, c) => a - c), .5).toFixed(1) + " min" : "—", `research: ${D.p50.toFixed(1)}`)}${kpi("90th percentile", t.length ? Kit.quantile(t.slice().sort((a, c) => a - c), .9).toFixed(1) + " min" : "—", `research: ${D.p90.toFixed(1)}`)}${kpi("Late", t.length ? fmt.pct(t.filter((x) => x > C.LATE).length / t.length) : "—", `research: ${fmt.pct(D.late)}`)}${kpi("Items", fmt.n(b.reduce((s, tk) => s + tk.items.length, 0)), "cooked and plated")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Ticket times</h3></div>${canvasBox("rpH")}</div><div class="card"><div class="card-h"><h3>Dishes sold</h3></div>${canvasBox("rpD")}</div></div>`;
    chart("rpH", { type: "bar", bars: { values: bins, colors: bins.map((_, i) => (i * 2 >= C.LATE ? "var(--crit)" : "var(--c1)")), name: "Tickets" }, xLabel: (i) => i * 2 + "–" + (i * 2 + 2) });
    const ds = Object.entries(dish).sort((a, c) => c[1] - a[1]);
    chart("rpD", { type: "bar", horizontal: true, bars: { labels: ds.map((d) => d[0]), values: ds.map((d) => d[1]), color: "var(--c2)" } });
    return null;
  }

  /* ---------------------------------------------------------------------- planner */
  const PL = { rate: 40, target: 2 };
  function renderPlanner(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Plan next Saturday</div><h1>Staffing planner</h1><p>Each station as a queue (M/M/c): for a ticket rate, the fewest cooks that keep the average wait for a slot under a target. The research checks this against 200 simulated services.</p></div></div>
      <div class="grid g-1-2"><div class="card hero">${Kit.slider("plR", "Tickets per hour", 10, 60, 1, PL.rate, (v) => v)}${Kit.slider("plW", "Target wait (min)", 0.5, 5, 0.5, PL.target, (v) => v)}<div class="mt" id="plRec"></div></div>
        <div class="card"><div class="card-h"><div><h3>Wait for a slot vs cooks</h3><p>Formula, at the chosen rate</p></div></div>${canvasBox("plC")}</div></div>
      <div class="card mt"><div class="card-h"><h3>From the research: one more cook at the peak</h3></div><div class="grid g5">${kpi("Tonight's line", D.p90.toFixed(1) + " min", "90th percentile")}${C.STATIONS.map((s) => kpi("+1 " + s, D.adds[s].p90.toFixed(1) + " min", fmt.pct(D.adds[s].late) + " late", s === D.best_add ? "good" : "")).join("")}</div></div>`;
    let ch = null;
    const upd = () => {
      const rec = Q.recommend(PL.rate, PL.target), load = Q.stationLoad(PL.rate);
      $("#plRec").innerHTML = `<table><thead><tr><th>Station</th><th class="r">Recommended</th><th class="r">Tonight</th><th class="r">Utilisation</th></tr></thead><tbody>${C.STATIONS.map((s) => { const [lam, m] = load[s]; return `<tr><td><i class="sw" style="background:${ST_COLOR[s]}"></i> ${s}</td><td class="r"><b>${rec[s]}</b></td><td class="r">${C.STAFF[s]}</td><td class="r">${fmt.pct(lam * m / (rec[s] * C.SLOTS[s]))}</td></tr>`; }).join("")}</tbody></table>`;
      const series = C.STATIONS.map((s) => { const [lam, m] = load[s]; return { name: s, y: [1, 2, 3, 4].map((c) => { const w = Q.mmcWait(c * C.SLOTS[s], lam, m); return isFinite(w) ? Math.min(w, 20) : NaN; }), color: ST_COLOR[s], dots: true }; });
      if (ch) ch.update({ series }); else ch = chart("plC", { type: "line", n: 4, xLabel: (i) => i + 1 + " cook" + (i ? "s" : ""), yMin: 0, yFmt: (v) => v.toFixed(0) + " min", series, hlines: [{ y: PL.target, label: "target", color: "var(--muted-fg)" }] });
      ch.update({ hlines: [{ y: PL.target, label: "target", color: "var(--muted-fg)" }] });
    };
    upd();
    Kit.onSlider("plR", (v) => { PL.rate = v; upd(); }); Kit.onSlider("plW", (v) => { PL.target = v; upd(); });
    return null;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Kitchen Line is a Stellar Grove prototype of a kitchen display system for a fictional restaurant.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt"><div class="step"><div><b>A live ticket rail:</b> tickets slide in, age from green to red, show each item's station and progress, plate at expo and flick off the rail.</div></div><div class="step"><div><b>Stations as queues:</b> change staffing live; utilisation and the formula's wait sit beside the real queue.</div></div><div class="step"><div><b>A planner</b> built on Erlang C, checked against a full simulation in the research.</div></div></div></div>
        <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">ops/kitchen_queue/model.py</span> holds the menu, slots, evening profile, Erlang C and a discrete-event simulation. <span class="mono">js/queue.js</span> ports the formulas; <span class="mono">js/kitchen.js</span> runs the live line a second at a time; <span class="mono">check.js</span> compares the formulas with Python and the live line's utilisation with the formula.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(D.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table><p class="small mt"><a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything is simulated: Copper & Tide Kitchen, its staff, tables and dishes are fictional.</div>`;
    return null;
  }

  Kit.boot({
    prefix: "ctkl", title: "Kitchen Line", sub: "Copper & Tide Kitchen", synth: "Simulated · fictional restaurant",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 11h16a8 8 0 0 1-16 0zM12 3v3M8 4v2M16 4v2"/></svg>',
    nav: [{ label: "Service", items: [["#/", ICON.list, "The pass (ticket rail)", "nRail"], ["#/stations", ICON.fire, "Stations & staffing"], ["#/report", ICON.trend, "Service report"]] },
      { label: "Plan", items: [["#/planner", ICON.sliders, "Staffing planner"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderLine, routes: { stations: renderStations, report: renderReport, planner: renderPlanner, about: renderAbout },
    crumbs: (s) => [{ label: { "": "The pass", stations: "Stations", report: "Service report", planner: "Staffing planner", about: "About" }[s[0] || ""] }],
    foot: `A Stellar Grove prototype. Fictional restaurant · simulated tickets and cooks.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: { start: Kitchen.START, perTick: 5 / 60, tickMs: 250, speeds: [[1, "Live", "20 simulated seconds per second"], [3, "×3", "1 simulated minute per second"], [15, "×15", "5 simulated minutes per second"]],
      steps: [[5, "+5m"], [30, "+30m"]], reset: () => { Kitchen.reset(); Kitchen.advance(42 * 60); }, fmt: (d) => fmt.clockS(d) },
    status: () => { const late = K.tickets.filter((tk) => tk.status !== "bumped" && age(tk) > C.LATE).length; return late > 2 ? ["crit", late + " late"] : K.scale > 1 ? ["warn", "Rush"] : ["ok", "Service"]; },
    badges: () => Kit.badge("nRail", K.tickets.filter((tk) => tk.status !== "bumped").length),
    share: { get: Kitchen.share, set: (st) => Kitchen.restore(st) },
    tour: [
      { hash: "#/", sel: null, title: "A Saturday dinner, simulated", text: "Copper & Tide Kitchen is fictional: four stations, an expo, and tickets that follow a real evening's shape. Five stops." },
      { hash: "#/", sel: "#rail", title: "The rail", text: "Tickets slide in as they're ordered; each item shows its station and progress. Borders go green, amber, red with age.", act: () => { Kit.Clock.setSpeed(3); Kit.Clock.play(); } },
      { hash: "#/", sel: "#lnRush", title: "Make it a rush", text: "Rush mode adds 50% more tickets. The cold station, with two slots, backs up first, just as the research predicts." },
      { hash: "#/stations", sel: "#stCards", title: "Fix it live", text: "Add a cook where the queue is and watch it drain. The formula's predicted wait sits beside the real queue." },
      { hash: "#/planner", sel: "#plRec", title: "Plan next Saturday", text: "Erlang C sizes each station for a ticket rate and target wait; the research checks it against 200 simulated nights." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  Kit.Clock.now = () => Kitchen.now();
  Kit.Clock.advance = function (min) { Kitchen.advance(min * 60); this.emit(); };
  Kit.refresh();
})();
