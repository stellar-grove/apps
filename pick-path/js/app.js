/* app.js — Pick Path pages: floor, handheld, routing lab, team board, about */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, sparkSvg } = Kit;
  const F = Floor.F, R = Route, C = PP_DATA.consts, D = PP_DATA;
  const RESEARCH = "https://research.stellargrove.com/ops/pick_routing/";
  const S = 13, PADX = 70, PADY = 46; // px per metre, margins
  const X = (x) => PADX + x * S, Y = (y) => PADY + (C.AISLE_LEN - y) * S; // back cross-aisle at the top, pack-out bottom-left
  const W = PADX + (C.AISLES + 1) * C.AISLE_GAP * S + 30, H = PADY * 2 + C.AISLE_LEN * S;
  Floor.reset();

  /* ---------------------------------------------------------------------- floor SVG */
  function floorSvg(id, opts = {}) {
    let s = `<svg id="${id}" class="floor" viewBox="0 0 ${W} ${H}"><rect x="${X(0) - 8}" y="${PADY - 22}" width="${W - X(0) + 4}" height="${C.AISLE_LEN * S + 44}" rx="8" class="fl-bg"/>`;
    for (let a = 0; a < C.AISLES; a++) {
      const x = X(R.ax(a));
      [-1, 1].forEach((side) => { for (let b = 0; b < C.BAYS; b++) { const y0 = Y((b + 1) * C.AISLE_LEN / C.BAYS); s += `<rect class="bay" data-b="${a}:${b}" x="${x + side * 0.55 * S - (side < 0 ? 1.1 * S : 0)}" y="${y0 + 1}" width="${1.1 * S}" height="${C.AISLE_LEN / C.BAYS * S - 2}" rx="1.5"/>`; } });
      s += `<text x="${x}" y="${H - PADY + 30}" class="fl-lab">${a + 1}</text>`;
    }
    s += `<text x="${X(0) + 4}" y="${PADY - 28}" class="fl-cap">Back cross-aisle</text><text x="${X(0) + 4}" y="${H - PADY + 18}" class="fl-cap">Front cross-aisle</text>`;
    s += `<rect x="${PADX - 62}" y="${Y(0) - 18}" width="56" height="36" rx="6" class="packout"/><text x="${PADX - 34}" y="${Y(0) + 4}" class="fl-po">Pack-out</text>`;
    s += `<g class="routes"></g><g class="picks"></g><g class="pickers"></g></svg>`;
    return s;
  }
  const poly = (path) => path.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");

  /* ---------------------------------------------------------------------- floor (home) */
  let showHeat = false;
  function renderFloor(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Northgate Fulfillment · Building 2</div><h1>Pick floor</h1><p>Six pickers, ${C.AISLES} aisles, ${fmt.n(C.SKUS)} pick faces. Orders are batched onto carts and routed with the policy you choose; each dot walks its route at cart speed and stops to scan every pick.</p></div></div>
      <div class="grid g5" id="flK"></div>
      <div class="card mt"><div class="row mb"><span class="small muted">Routing</span>${seg("flPol", R.POLICIES.map((p) => [p, p]), F.policy)}<span class="small muted">Orders per cart</span>${seg("flB", [[1, "1"], [2, "2"], [4, "4"], [6, "6"]], F.batchSize)}<span class="small muted">Slotting</span>${seg("flS", [["abc", "Fast movers near pack-out"], ["random", "Random"]], F.slotting)}<span class="spacer"></span><label class="small row"><input type="checkbox" id="flHeat" ${showHeat ? "checked" : ""}> Pick heat map</label></div>
        <div class="grid" style="grid-template-columns:minmax(0,1fr) 280px"><div>${floorSvg("flSvg")}<div class="legend mt">${F.pickers.map((p) => `<span><i style="background:${p.color};border-radius:50%"></i>${p.name}</span>`).join("")}</div></div>
        <div class="feed" id="flFeed" style="max-height:470px"></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Throughput</h3><p>Orders packed out per 15 minutes</p></div></div>${canvasBox("flT", "short")}</div>
        <div class="card"><div class="card-h"><div><h3>What the research says</h3><p>Metres walked per line, by routing rule and list size (400 orders each)</p></div></div>${canvasBox("flR", "short")}</div></div>`;
    onSeg("flPol", (v) => { Floor.act({ type: "policy", v }); toast(`New carts will be routed with <b>${esc(v)}</b>.`); });
    onSeg("flB", (v) => Floor.act({ type: "batch", v: Number(v) }));
    onSeg("flS", (v) => Floor.act({ type: "slotting", v }));
    $("#flHeat").onchange = (e) => { showHeat = e.target.checked; draw(); };
    const svg = $("#flSvg"), gR = svg.querySelector(".routes"), gP = svg.querySelector(".picks"), gK = svg.querySelector(".pickers");
    const sizes = D.sizes;
    chart("flR", { type: "line", n: sizes.length, xLabel: (i) => sizes[i] + " lines", yFmt: (v) => v.toFixed(0) + " m", series: R.POLICIES.map((p, i) => ({ name: p, y: D.res[p].map((v, k) => v / sizes[k]), color: ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c5)"][i], dots: true })) });
    let tchart = null, lastH = -1, lastFeed = 0;
    const draw = () => {
      // heat
      const mx = Math.max(1, ...Object.values(F.heat));
      $$(".bay", svg).forEach((b) => { const v = F.heat[b.dataset.b] || 0; b.style.fill = showHeat && v ? Kit.withAlpha("#e08a5f", 0.15 + 0.85 * v / mx) : ""; });
      gR.innerHTML = F.pickers.filter((p) => p.batch).map((p) => `<polyline points="${poly(p.path.slice(p.seg).concat([]).length ? [[p.x, p.y]].concat(p.path.slice(p.seg + 1)) : [])}" class="rt" style="stroke:${p.color}"/>`).join("");
      gP.innerHTML = F.pickers.filter((p) => p.batch).map((p) => p.stops.slice(p.nextStop).map((l) => `<circle cx="${X(R.ax(l.a)) + (l.side === "L" ? -0.55 : 0.55) * S}" cy="${Y(l.y)}" r="3.4" style="fill:${p.color}" class="pk"/>`).join("")).join("");
      gK.innerHTML = F.pickers.map((p) => `<g transform="translate(${X(p.x) + (p.state === "idle" ? -40 + p.id * 0 : 0)},${p.state === "idle" ? Y(0) - 10 + p.id * 0 : Y(p.y)})" class="pkr ${p.state}"><circle r="7.5" style="fill:${p.color}"/>${p.state === "picking" ? `<circle r="12" class="pk-ring" style="stroke:${p.color}"/>` : ""}<text y="3.5" class="pkr-l">${p.name[0]}</text></g>`).join("");
    };
    const refresh = () => {
      draw();
      const lph = (() => { const sec = Math.min(F.t, 3600); const cut = F.t - sec; return sec > 60 ? F.pickers.reduce((s, p) => s + p.history.filter((t) => t > cut).length, 0) / sec * 3600 : 0; })();
      const cyc = F.done.slice(-40), avgCyc = cyc.length ? Kit.mean(cyc.map((o) => o.done - o.arrived)) / 60 : NaN;
      const metres = F.pickers.reduce((s, p) => s + p.metres, 0), lines = F.pickers.reduce((s, p) => s + p.lines, 0);
      $("#flK").innerHTML = kpi(ICON.list + "Orders waiting", fmt.n(F.orders.length), `${F.orders.filter((o) => o.rush).length} rush`, F.orders.length > 30 ? "alert" : "") + kpi(ICON.check + "Packed out", fmt.n(F.done.length), "orders this shift") +
        kpi(ICON.trend + "Lines per hour", fmt.n(lph), "all pickers, last hour") + kpi(ICON.route + "Metres per line", lines ? (metres / lines).toFixed(1) : "—", `${fmt.n(metres / 1000, 1)} km walked`) + kpi(ICON.clock + "Order cycle", isFinite(avgCyc) ? avgCyc.toFixed(1) + " min" : "—", "arrival → pack-out, last 40");
      const fresh = F.feed.filter((e) => e.seq > lastFeed);
      if (fresh.length) { $("#flFeed").insertAdjacentHTML("afterbegin", fresh.slice(-10).reverse().map((e) => `<div class="feed-row new"><span class="feed-dot" style="background:${e.picker != null ? F.pickers[e.picker].color : e.cls === "warn" ? "var(--warn)" : "var(--primary)"}"></span><div><div class="feed-t">${esc(e.title)}</div><div class="feed-s">${esc(e.sub)}</div></div><div class="small muted">${fmt.clock(new Date(Floor.START.getTime() + e.t * 1000))}</div></div>`).join("")); lastFeed = F.feed[F.feed.length - 1].seq; while ($("#flFeed").children.length > 40) $("#flFeed").lastChild.remove(); }
      if (F.hist.length !== lastH) {
        lastH = F.hist.length;
        const h = F.hist, v = h.map((x, i) => x.done - (i ? h[i - 1].done : 0));
        if (tchart) tchart.update({ bars: { values: v, color: "var(--c3)", name: "Orders" }, n: v.length }); else if (v.length) tchart = chart("flT", { type: "bar", bars: { values: v, color: "var(--c3)", name: "Orders" }, xLabel: (i) => fmt.clock(new Date(Floor.START.getTime() + h[i].t * 1000)) });
      }
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- handheld */
  function beep(ok) {
    try { const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1320 : 220; o.type = ok ? "sine" : "square"; g.gain.value = 0.06; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (ok ? 0.09 : 0.25)); } catch (e) {}
  }
  function renderHandheld(view) {
    const p = F.pickers[0];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Picker's view</div><h1>Handheld scanner</h1><p>${p.name}'s handheld. Switch on manual scanning and ${p.name} stops at each pick until you scan; otherwise the handheld follows along on its own.</p></div>
      <label class="row"><input type="checkbox" id="hhMan" ${p.manual ? "checked" : ""}> Manual scanning (you scan each pick)</label></div>
      <div class="grid" style="grid-template-columns:360px minmax(0,1fr);align-items:start"><div class="phone"><div class="phone-screen"><div class="phone-status"><span id="hhClock"></span><span>Wi-Fi ● 82%</span></div><div class="phone-body" id="hhBody"></div></div></div>
        <div class="card"><div class="card-h"><h3>${p.name}'s route</h3><span class="small muted" id="hhRoute"></span></div>${floorSvg("hhSvg")}</div></div>`;
    $("#hhMan").onchange = (e) => { Floor.act({ type: "manual", on: e.target.checked }); toast(e.target.checked ? `${p.name} will wait for your scan at each pick.` : "Back to automatic."); };
    const svg = $("#hhSvg");
    let lastKey = "";
    const refresh = () => {
      $("#hhClock").textContent = fmt.clock(Floor.now());
      const l = p.stops[p.nextStop];
      svg.querySelector(".routes").innerHTML = p.batch ? `<polyline points="${poly(p.path)}" class="rt faint" style="stroke:${p.color}"/><polyline points="${poly([[p.x, p.y]].concat(p.path.slice(p.seg + 1)))}" class="rt" style="stroke:${p.color}"/>` : "";
      svg.querySelector(".picks").innerHTML = p.batch ? p.stops.map((s, i) => `<circle cx="${X(R.ax(s.a)) + (s.side === "L" ? -0.55 : 0.55) * S}" cy="${Y(s.y)}" r="${i === p.nextStop ? 6 : 3.4}" class="pk ${i < p.nextStop ? "done" : i === p.nextStop ? "next" : ""}" style="fill:${p.color}"/>`).join("") : "";
      svg.querySelector(".pickers").innerHTML = `<g transform="translate(${X(p.x)},${Y(Math.max(0, p.y))})" class="pkr"><circle r="8" style="fill:${p.color}"/><text y="3.5" class="pkr-l">${p.name[0]}</text></g>`;
      $("#hhRoute").textContent = p.batch ? `${p.batch.policy} · ${Math.round(p.batch.planned)} m planned · ${p.nextStop}/${p.stops.length} picked` : "waiting for a cart";
      const key = `${p.state}|${p.nextStop}|${p.batch ? p.batch.started : ""}|${p.scanned}`;
      if (key === lastKey) { const d = $("#hhDist"); if (d && l) d.textContent = Math.round(R.dist([p.x, p.y], [R.ax(l.a), l.y])) + " m"; return; }
      lastKey = key;
      let h;
      if (!p.batch) h = `<div class="hh-big">Waiting for the next cart…</div><div class="skel" style="height:80px;margin-top:12px"></div>`;
      else if (!l) h = `<div class="hh-big">Head to pack-out</div><div class="small muted">${p.batch.orders.length} orders · ${p.batch.lines.length} lines complete</div>`;
      else h = `<div class="small muted">Pick ${p.nextStop + 1} of ${p.stops.length} · order ${esc(l.order)}</div>
        <div class="hh-loc"><div><span>Aisle</span><b>${l.a + 1}</b></div><div><span>Bay</span><b>${l.bay + 1}</b></div><div><span>Level</span><b>${l.level}</b></div><div><span>Side</span><b>${l.side}</b></div></div>
        <div class="hh-item"><b>${esc(l.item)}</b><div class="mono small">${l.sku}</div><div class="hh-qty">× ${l.qty}</div></div>
        <div class="hh-scan" id="hhScan"><div class="laser"></div><div class="small">${p.state === "picking" ? (p.manual && !p.scanned ? "Point at the bin label" : "Scanning…") : "Walking · <span id='hhDist'></span>"}</div></div>
        <button class="btn primary rf-btn" id="hhBtn" ${p.state === "picking" && p.manual && !p.scanned ? "" : "disabled"}>${ICON.scan} Scan</button>
        <button class="btn rf-btn mt" id="hhBad" ${p.state === "picking" && p.manual && !p.scanned ? "" : "disabled"}>Scan the wrong bin</button>`;
      $("#hhBody").innerHTML = `<div class="slide-in-r">${h}</div>`;
      const b = $("#hhBtn");
      if (b) b.onclick = () => { const sc = $("#hhScan"); sc.classList.add("go"); beep(true); setTimeout(() => { sc.classList.add("ok"); Floor.act({ type: "scan" }); }, 380); };
      const bad = $("#hhBad");
      if (bad) bad.onclick = () => { const sc = $("#hhScan"); sc.classList.add("go", "bad"); beep(false); Kit.shake($("#hhBody")); setTimeout(() => sc.classList.remove("go", "bad"), 700); toast("Wrong bin: the handheld refuses the scan."); };
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- routing lab */
  const RL = { n: 12, slot: "random", seed: 1 };
  function renderRoutes(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Routing lab</div><h1>Four ways to walk the same list</h1><p>One pick list, four routing policies, drawn as the picker would walk them. Change the list size and slotting to see when each rule wins.</p></div></div>
      <div class="card mb"><div class="row">${Kit.slider("rlN", "Lines on the list", 2, 60, 1, RL.n, (v) => v)}${seg("rlS", [["random", "Random slotting"], ["abc", "Fast movers near pack-out"]], RL.slot)}<button class="btn primary" id="rlGo">${ICON.spark} New list</button></div></div>
      <div class="grid g2" id="rlGrid"></div>`;
    const draw = () => {
      const rng = Kit.RNG(RL.seed * 7919 + RL.n), pool = RL.slot === "abc" ? F.slotsAbc : F.slotsRand, seen = new Set(), picks = [];
      while (picks.length < RL.n) { const u = rng.u(); let lo = 0, hi = F.cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (F.cum[m] < u) lo = m + 1; else hi = m; } if (seen.has(lo)) continue; seen.add(lo); const l = pool[lo]; picks.push([l[0], l[1], l[3] < 4 ? -1 : 1]); }
      const lens = Object.fromEntries(R.POLICIES.map((p) => [p, R.LENGTH[p](picks.map((q) => [q[0], q[1]]))]));
      const best = Math.min(...Object.values(lens));
      $("#rlGrid").innerHTML = R.POLICIES.map((p, i) => `<div class="card"><div class="card-h"><h3>${p}</h3><span class="rl-len ${lens[p] === best ? "ok-txt" : ""}"><b id="rlL${i}">0</b> m${lens[p] === best ? " · shortest" : ` · +${fmt.pct(lens[p] / best - 1)}`}</span></div>${floorSvg("rl" + i)}</div>`).join("");
      R.POLICIES.forEach((p, i) => {
        const svg = $("#rl" + i), pl = R.plan(p, picks.map((q) => [q[0], q[1]]));
        svg.querySelector(".picks").innerHTML = picks.map((q) => `<circle cx="${X(R.ax(q[0])) + q[2] * 0.55 * S}" cy="${Y(q[1])}" r="4" class="pk next" style="fill:var(--c5)"/>`).join("");
        const el = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
        el.setAttribute("points", poly(pl.path)); el.setAttribute("class", "rt draw"); el.style.stroke = "var(--c1)";
        svg.querySelector(".routes").appendChild(el);
        const len = el.getTotalLength ? el.getTotalLength() : 3000; el.style.strokeDasharray = len; el.style.strokeDashoffset = len;
        el.animate ? el.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1800, easing: "ease-in-out", fill: "forwards" }) : (el.style.strokeDashoffset = 0);
        countUp($("#rlL" + i), lens[p], (v) => fmt.n(v), 1800);
      });
    };
    draw();
    Kit.onSlider("rlN", (v) => { RL.n = v; clearTimeout(RL.tm); RL.tm = setTimeout(draw, 200); });
    onSeg("rlS", (v) => { RL.slot = v; draw(); });
    $("#rlGo").onclick = () => { RL.seed++; draw(); };
    return null;
  }

  /* ---------------------------------------------------------------------- team board */
  function renderTeam(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Supervisor</div><h1>Team board</h1><p>Lines per hour by picker over the last hour, re-ranked live. Everyone walks the same policy, so the spread comes from which carts they drew.</p></div></div>
      <div class="grid g-3-2"><div class="card"><div class="card-h"><h3>Leaderboard</h3><span class="small muted">last 60 minutes</span></div><div id="tbList" class="lb"></div></div>
        <div class="stack"><div class="card"><div class="card-h"><h3>Backlog</h3></div>${canvasBox("tbB", "short")}</div><div class="card"><h3>Order mix</h3><div class="small mt" id="tbMix"></div></div></div></div>`;
    const rows = {};
    $("#tbList").innerHTML = F.pickers.map((p) => `<div class="lb-row" id="lb${p.id}"><span class="lb-rank"></span><span class="lb-dot" style="background:${p.color}"></span><b>${p.name}</b><span class="lb-state small muted"></span><span class="lb-spark"></span><span class="lb-v num"></span></div>`).join("");
    let bchart = null, lastH = -1;
    const refresh = () => {
      const cut = F.t - 3600, span = Math.max(60, Math.min(3600, F.t));
      const stats = F.pickers.map((p) => ({ p, lph: p.history.filter((t) => t > cut).length / span * 3600, spark: [...Array(12)].map((_, k) => p.history.filter((t) => t > F.t - 3600 + k * 300 && t <= F.t - 3600 + (k + 1) * 300).length) })).sort((a, b) => b.lph - a.lph);
      const list = $("#tbList"); if (!list) return;
      const first = {}; stats.forEach(({ p }) => { first[p.id] = $("#lb" + p.id).getBoundingClientRect().top; });
      stats.forEach(({ p, lph, spark }, i) => { const el = $("#lb" + p.id); list.appendChild(el); el.querySelector(".lb-rank").textContent = i + 1; el.querySelector(".lb-v").textContent = fmt.n(lph) + " /h"; el.querySelector(".lb-state").textContent = p.state === "picking" ? "picking" : p.state === "walking" ? "walking" : "at pack-out"; el.querySelector(".lb-spark").innerHTML = sparkSvg(spark, { w: 110, h: 24, color: p.color }); });
      stats.forEach(({ p }) => { const el = $("#lb" + p.id), d = first[p.id] - el.getBoundingClientRect().top; if (Math.abs(d) > 2 && el.animate) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 400, easing: "cubic-bezier(.2,.7,.2,1)" }); });
      if (F.hist.length !== lastH) { lastH = F.hist.length; const v = F.hist.map((h) => h.backlog); if (v.length) { if (bchart) bchart.update({ series: [{ name: "Orders waiting", y: v, color: "var(--c2)", area: true }], n: v.length }); else bchart = chart("tbB", { type: "line", n: v.length, xLabel: (i) => fmt.clock(new Date(Floor.START.getTime() + F.hist[i].t * 1000)), series: [{ name: "Orders waiting", y: v, color: "var(--c2)", area: true }] }); } }
      const lines = F.done.reduce((s, o) => s + o.lines, 0);
      $("#tbMix").innerHTML = `${F.done.length} orders packed · ${lines} lines · ${F.done.filter((o) => o.rush).length} rush · ${F.scanFail} mis-scans caught`;
    };
    refresh();
    return refresh;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Pick Path is a Stellar Grove prototype of a warehouse picking system for a fictional fulfillment center.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt"><div class="step"><div><b>A live floor:</b> orders arrive, are batched onto carts and walked by six pickers at cart speed, with scan time and occasional mis-scans.</div></div>
        <div class="step"><div><b>Routing that matters:</b> S-shape, return, largest gap or an optimised (2-opt) route, switchable live; the routing lab draws all four on the same list.</div></div>
        <div class="step"><div><b>Slotting and batching:</b> put fast movers near pack-out and put several orders on each cart, and watch metres per line fall.</div></div>
        <div class="step"><div><b>The picker's handheld</b> with a laser scan, a beep and a refused wrong-bin scan.</div></div></div></div>
        <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">ops/pick_routing/model.py</span> defines the warehouse and the four routing policies; <span class="mono">js/route.js</span> ports them and <span class="mono">check.js</span> compares tour lengths with Python and checks that every drawn route is as long as its policy claims. <span class="mono">js/floor.js</span> is the live floor, seeded so Share links replay.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(D.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table><p class="small mt"><a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything is simulated: Northgate Fulfillment, its pickers, SKUs and orders are fictional.</div>`;
    return null;
  }

  Kit.boot({
    prefix: "ngpp", title: "Pick Path", sub: "Northgate Fulfillment", synth: "Simulated · fictional warehouse",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20V8l8-4 8 4v12"/><path d="M8 20v-8h8v8M8 16h8"/></svg>',
    nav: [{ label: "Floor", items: [["#/", ICON.map, "Pick floor"], ["#/handheld", ICON.scan, "Handheld (picker view)"], ["#/team", ICON.users, "Team board"]] },
      { label: "Plan", items: [["#/routes", ICON.route, "Routing lab"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderFloor, routes: { handheld: renderHandheld, routes: renderRoutes, team: renderTeam, about: renderAbout },
    crumbs: (s) => [{ label: { "": "Pick floor", handheld: "Handheld", routes: "Routing lab", team: "Team board", about: "About" }[s[0] || ""] }],
    foot: `A Stellar Grove prototype. Fictional warehouse · simulated orders and pickers.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: { start: Floor.START, perTick: 5 / 60, tickMs: 250, speeds: [[1, "Live", "20 simulated seconds per second"], [3, "×3", "1 simulated minute per second"], [15, "×15", "5 simulated minutes per second"], [60, "×60", "20 simulated minutes per second"]],
      steps: [[5, "+5m"], [60, "+1h"]], reset: () => Floor.reset(), fmt: (d) => fmt.clockS(d) },
    status: () => F.orders.length > 30 ? ["crit", "Backlog"] : F.orders.length > 15 ? ["warn", "Busy"] : ["ok", "Normal"],
    share: { get: Floor.share, set: (st) => Floor.restore(st) },
    tour: [
      { hash: "#/", sel: null, title: "A pick floor, simulated", text: "Northgate Fulfillment is fictional: six pickers, twelve aisles, about 7,700 pick faces. Six stops." },
      { hash: "#/", sel: "#flSvg", title: "Watch the carts", text: "Each dot is a picker walking a computed route; the dots ahead of them are their remaining picks. They stop to scan every one.", act: () => { Kit.Clock.setSpeed(3); Kit.Clock.play(); } },
      { hash: "#/", sel: "#flPol", title: "Change the rules", text: "Switch routing, batch size or slotting and new carts follow. The research says slotting fast movers near pack-out saves more than any route." },
      { hash: "#/routes", sel: "#rlGrid", wait: 900, title: "Four ways to walk", text: "The same list routed four ways, drawn as walked. Largest gap wins on short lists, S-shape on long ones, and the optimised route beats both." },
      { hash: "#/handheld", sel: ".phone", title: "The picker's handheld", text: "Turn on manual scanning and scan each pick yourself, with a laser, a beep and a refused wrong-bin scan." },
      { hash: "#/team", sel: "#tbList", title: "The supervisor's board", text: "Lines per hour by picker, re-ranked live, with the backlog. Thanks for the tour." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  Kit.Clock.t = 0;
  Kit.Clock.now = () => Floor.now();
  Kit.Clock.advance = function (min) { Floor.advance(min * 60); this.emit(); };
  Kit.refresh();
})();
