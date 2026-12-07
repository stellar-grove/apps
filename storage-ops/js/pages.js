/* pages.js — overview, site map, units & rates, pricing */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, sparkSvg, toast } = Kit;
  const S = TWSim, W = S.W, Mo = TWModel;
  const SHORT = { MLB: "Millbrook", RVP: "Riverside", R3C: "Route 3" };
  const FAC_COLOR = { MLB: "var(--c1)", RVP: "var(--c2)", R3C: "var(--c3)" };
  const dayLabel = (h) => { const d = new Date(h.date + "T00:00:00Z"); return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }); };

  function portfolio() {
    let units = 0, occ = 0, rent = 0, potential = 0, sqft = 0, sqftOcc = 0;
    W.facs.forEach((F) => F.units.forEach((u) => { units++; const a = u.w * u.h; sqft += a; potential += F.cats[u.size].street; if (u.tenant) { occ++; sqftOcc += a; } }));
    W.tenants.forEach((x) => { rent += x.rate; });
    const delinquent = [...W.tenants.values()].filter((x) => S.dpd(x) >= S.LATE_DAYS);
    return { units, occ, rent, potential, sqft, sqftOcc, delinquent, owed: delinquent.reduce((s, x) => s + x.balance, 0), overlocks: [...W.tenants.values()].filter((x) => x.overlock).length };
  }
  window.portfolio = portfolio;

  function feedRow(e, isNew) {
    const dot = { ok: "var(--ok)", warn: "var(--warn)", crit: "var(--crit)", info: "var(--primary)" }[e.cls] || "var(--muted-fg)";
    const link = e.tenant ? `href="#" data-tenant="${e.tenant}"` : e.unit ? `href="#" data-unit="${e.unit}"` : "";
    return `<div class="feed-row${isNew ? " new" : ""}"><span class="feed-dot" style="background:${dot}"></span><div><div class="feed-t">${link ? `<a ${link}>${esc(e.title)}</a>` : esc(e.title)}</div><div class="feed-s">${esc(e.sub)}</div></div><div class="small muted nowrap">${e.fac !== "ALL" && W.fac[e.fac] ? esc(SHORT[e.fac]) + " · " : ""}${fmt.clock(S.dateAt(e.t))}</div></div>`;
  }
  window.feedRow = feedRow;
  /* incremental live feed: prepend only new events so each one animates in */
  function liveFeed(el, filter, max = 40) {
    let last = 0;
    const render = () => {
      const evs = W.feed.filter(filter || (() => true)).filter((e) => e.type !== "gate" || Kit.Clock.speed <= 6);
      const fresh = evs.filter((e) => e.seq > last);
      if (!last) el.innerHTML = evs.slice(-max).reverse().map((e) => feedRow(e)).join("") || '<div class="empty">Waiting for activity…</div>';
      else if (fresh.length) { if (el.querySelector(".empty")) el.innerHTML = ""; el.insertAdjacentHTML("afterbegin", fresh.slice(-12).reverse().map((e) => feedRow(e, true)).join("")); while (el.children.length > max) el.lastChild.remove(); }
      if (evs.length) last = evs[evs.length - 1].seq;
    };
    render();
    return render;
  }
  window.liveFeed = liveFeed;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-tenant],[data-unit]"); if (!a || a.closest(".map-wrap")) return;
    e.preventDefault();
    if (a.dataset.tenant && W.tenants.get(a.dataset.tenant)) openTenant(W.tenants.get(a.dataset.tenant));
    else if (a.dataset.unit) openUnit(W.units.get(a.dataset.unit));
  });

  /* ---------------------------------------------------------------------- overview */
  function renderOverview(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Tidewater Self Storage · three facilities</div><h1>Portfolio overview</h1>
      <p>Every unit, rental, gate code and payment across Millbrook, Riverside Pike and Route 3 Commons, live. Press play (or Space) and watch tenants come and go.</p></div></div>
      <div class="grid g6" id="ovKpis"></div>
      <div class="grid g-2-1 mt"><div class="stack"><div class="grid g3" id="ovFacs"></div>
        <div class="card"><div class="card-h"><div><h3>Occupancy by facility</h3><p>Share of units rented, daily, last 120 days</p></div></div>${canvasBox("ovOcc")}</div>
        <div class="card"><div class="card-h"><div><h3>Move-ins, move-outs and renters turned away</h3><p>Per day, all facilities</p></div></div>${canvasBox("ovFlow", "short")}</div></div>
      <div class="card feed-card"><div class="card-h"><div><h3>Live activity</h3><p>Gate entries, rentals, payments and collections</p></div><span class="live-dot ${Kit.Clock.playing ? "on" : ""}" id="ovDot"></span></div><div class="feed" id="ovFeed" style="max-height:900px"></div></div></div>`;
    const maps = W.facs.map((F) => {
      const card = document.createElement("div"); card.className = "card fac-mini";
      card.innerHTML = `<div class="head"><h3><a href="#/map/${F.id}" style="color:inherit">${esc(F.name)}</a></h3><span class="small muted">${F.units.length} units</span></div><div class="mm"></div><div class="mini-stats"><div><span class="muted">Occupied</span><b class="o">—</b></div><div><span class="muted">Past due</span><b class="d">—</b></div><div><span class="muted">Gate today</span><b class="g">—</b></div></div>`;
      $("#ovFacs").appendChild(card);
      return { F, card, map: new SiteMap(card.querySelector(".mm"), F.id, { mini: true }) };
    });
    const feed = liveFeed($("#ovFeed"));
    let lastDay = -1, cOcc, cFlow;
    const drawCharts = () => {
      const H = W.hist.slice(-120);
      cOcc = chart("ovOcc", { type: "line", n: H.length, xLabel: (i) => dayLabel(H[i]), yFmt: (v) => fmt.pct(v), series: W.facs.map((F) => ({ name: F.name, y: H.map((h) => h.occ[F.id]), color: FAC_COLOR[F.id] })) });
      cFlow = chart("ovFlow", { type: "line", n: H.length, xLabel: (i) => dayLabel(H[i]), zero: true, series: [
        { name: "Move-ins", y: H.map((h) => h.moveIns), color: "var(--c3)", step: true },
        { name: "Move-outs", y: H.map((h) => h.moveOuts), color: "var(--c2)", step: true },
        { name: "Turned away", y: H.map((h) => h.lost), color: "var(--crit)", step: true, width: 1.2, dash: true }] });
    };
    drawCharts();
    const refresh = () => {
      const P = portfolio(), T = W.today;
      if (!$("#ovKpis").children.length) {
        $("#ovKpis").innerHTML = [
          kpi(ICON.box + "Occupancy", `<span id="k1"></span>`, `<span id="k1s"></span>`, "accent"),
          kpi(ICON.dollar + "Rent roll", `<span id="k2"></span>`, `<span id="k2s"></span>`),
          kpi(ICON.trend + "Economic occupancy", `<span id="k3"></span>`, "rent roll vs all units at street"),
          kpi(ICON.users + "Move-ins / outs today", `<span id="k4"></span>`, `<span id="k4s"></span>`),
          kpi(ICON.alert + "Past due", `<span id="k5"></span>`, `<span id="k5s"></span>`, "", "k5c"),
          kpi(ICON.key + "Gate entries today", `<span id="k6"></span>`, `<span id="k6s"></span>`)].join("");
      }
      countUp($("#k1"), P.occ / P.units, (v) => fmt.pct(v, 1)); $("#k1s").textContent = `${fmt.n(P.occ)} of ${fmt.n(P.units)} units · ${fmt.pct(P.sqftOcc / P.sqft)} of sq ft`;
      countUp($("#k2"), P.rent, (v) => fmt.usd(v)); $("#k2s").textContent = `per month · ${fmt.usd(P.rent / P.occ, 0)} average unit`;
      countUp($("#k3"), P.rent / P.potential, (v) => fmt.pct(v, 1));
      $("#k4").textContent = `${T.moveIns} / ${T.moveOuts}`; $("#k4s").textContent = `${T.lost} renter${T.lost === 1 ? "" : "s"} turned away (full)`;
      countUp($("#k5"), P.delinquent.length, (v) => fmt.n(v)); $("#k5s").textContent = `${fmt.usd(P.owed)} owed · ${P.overlocks} overlocked`;
      $("#k5c").classList.toggle("alert", P.delinquent.length / P.occ > 0.05);
      countUp($("#k6"), T.gate, (v) => fmt.n(v)); $("#k6s").textContent = T.denied ? `${T.denied} denied (overlocked)` : "no denied entries";
      maps.forEach(({ F, card, map }) => {
        map.update();
        const occ = F.units.filter((u) => u.tenant).length, due = [...W.tenants.values()].filter((x) => x.fac === F.id && S.dpd(x) >= S.LATE_DAYS).length;
        const gate = W.feed.filter((e) => e.fac === F.id && e.type === "gate" && e.t >= Math.floor(W.t / S.DAY) * S.DAY).length;
        card.querySelector(".o").textContent = fmt.pct(occ / F.units.length); card.querySelector(".d").textContent = due; card.querySelector(".g").textContent = gate;
      });
      feed(); $("#ovDot").classList.toggle("on", Kit.Clock.playing);
      if (W.hist.length && W.hist[W.hist.length - 1].day !== lastDay) { if (lastDay !== -1) { Kit.destroyCharts(); drawCharts(); } lastDay = W.hist[W.hist.length - 1].day; }
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- site map */
  const MAPF = { status: "all", size: "all", q: "" };
  function renderMap(view, seg2) {
    const F = W.fac[seg2[1]] || W.facs[0];
    const fq = (location.hash.match(/[?&]f=([a-z]+)/) || [])[1]; if (fq) MAPF.status = fq;
    const sizes = Object.keys(F.cats);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Site map</div><h1>${esc(F.name)}</h1><p>${F.units.length} units in ${new Set(F.buildings.map((b) => b.name)).size} buildings. Drag to pan, scroll to zoom, click a unit. Gate entries walk from the keypad to the unit; rentals sweep in green, overlocks lock in red.</p></div>
      <div class="tabs" style="margin:0">${W.facs.map((x) => `<a href="#/map/${x.id}" class="${x === F ? "on" : ""}">${esc(x.name)}</a>`).join("")}</div></div>
      <div class="row mb" id="mapBar">${seg("mfStatus", [["all", "All"], ["vacant", "Vacant"], ["occupied", "Occupied"], ["due", "Past due"], ["overlock", "Overlocked"], ["reserved", "Reserved"]], MAPF.status)}
        <select class="input" id="mfSize"><option value="all">All sizes</option>${sizes.map((s) => `<option value="${s}" ${MAPF.size === s ? "selected" : ""}>${esc(S.label(s))}</option>`).join("")}</select>
        <input class="input" id="mfQ" placeholder="Find a unit or tenant" value="${esc(MAPF.q)}" style="width:200px"><span class="spacer"></span>
        <span class="legend" style="margin:0">${Object.entries({ vacant: "--u-vac", occupied: "--u-occ", reserved: "--u-res", due: "--u-due", overlock: "--u-lock", auction: "--u-auc" }).map(([k, v]) => `<span><i class="sw" style="background:var(${v})"></i>${STATUS_LABEL[k]}</span>`).join("")}</span></div>
      <div class="grid g-3-2" style="grid-template-columns:minmax(0,3fr) minmax(280px,1fr)"><div id="siteMap"></div>
        <div class="stack"><div class="card" id="mapStats"></div><div class="card feed-card"><div class="card-h"><h3>At ${esc(F.name)}</h3></div><div class="feed" id="mapFeed" style="max-height:380px"></div></div></div></div>`;
    const map = new SiteMap($("#siteMap"), F.id, { onPick: (u) => { map.select(u.key); openUnit(u); } });
    const filt = () => {
      const q = MAPF.q.trim().toLowerCase();
      const any = MAPF.status !== "all" || MAPF.size !== "all" || q;
      map.applyFilter(any ? (u) => (MAPF.status === "all" || unitClass(u) === MAPF.status) && (MAPF.size === "all" || u.size === MAPF.size) &&
        (!q || u.id.toLowerCase().includes(q) || (u.tenant && W.tenants.get(u.tenant).name.toLowerCase().includes(q))) : null);
    };
    filt();
    onSeg("mfStatus", (v) => { MAPF.status = v; filt(); });
    $("#mfSize").onchange = (e) => { MAPF.size = e.target.value; filt(); };
    $("#mfQ").oninput = (e) => { MAPF.q = e.target.value; filt(); const q = MAPF.q.trim().toLowerCase(); const hit = q.length > 1 && F.units.find((u) => u.id.toLowerCase() === q || (u.tenant && W.tenants.get(u.tenant).name.toLowerCase().includes(q))); if (hit) map.focus(hit); };
    const feed = liveFeed($("#mapFeed"), (e) => e.fac === F.id, 30);
    const focusKey = (location.hash.match(/[?&]u=([^&]+)/) || [])[1];
    if (focusKey && W.units.get(decodeURIComponent(focusKey))) setTimeout(() => map.focus(W.units.get(decodeURIComponent(focusKey))), 150);
    window.CURRENT_MAP = map;
    const refresh = () => {
      map.update(); feed();
      const cnt = {}; F.units.forEach((u) => { const c = unitClass(u); cnt[c] = (cnt[c] || 0) + 1; });
      const occ = F.units.filter((u) => u.tenant).length;
      $("#mapStats").innerHTML = `<div class="card-h"><h3>${esc(F.name)} now</h3><span class="chip info">${fmt.pct(occ / F.units.length, 1)} occupied</span></div>
        <div class="mini-stats">${["vacant", "occupied", "due", "overlock", "reserved", "auction"].map((k) => `<div><span class="muted"><i class="sw" style="background:var(--u-${{ vacant: "vac", occupied: "occ", reserved: "res", due: "due", overlock: "lock", auction: "auc" }[k]})"></i> ${STATUS_LABEL[k]}</span><b>${cnt[k] || 0}</b></div>`).join("")}</div>
        <div class="mt small muted">Rent roll ${fmt.usd(S.rentRoll(F.id))}/mo · fixed costs ${fmt.usd(F.fixed)}/mo</div>`;
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- units & rates */
  function renderUnits(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Inventory</div><h1>Units & rates</h1><p>Each size category at each facility: how full it is, what new renters pay (street) against what existing tenants pay (in place), and how many would-be renters it turns away because it's full (Erlang B, from the research).</p></div></div>
      <div class="card"><div class="table-wrap"><table id="utab"><thead><tr><th>Facility</th><th>Size</th><th class="r">Units</th><th class="r">Occupied</th><th>Occupancy</th><th class="r">Vacant</th><th class="r">Street</th><th class="r">In place</th><th class="r">Gap</th><th class="r">Turned away</th><th class="r">Lost this run</th><th></th></tr></thead><tbody></tbody></table></div></div>
      <p class="small muted mt">Turned away is the share of renters who'd find the category full at today's demand and street rate. Gap is in-place rent vs street: negative means existing tenants pay less than new ones (rate-increase candidates).</p>`;
    const refresh = () => {
      $("#utab tbody").innerHTML = W.facs.flatMap((F) => Object.keys(F.cats).map((size) => {
        const st = S.catStats(F, size), o = st.occ / st.n;
        return `<tr class="click" onclick="location.hash='#/pricing/${F.id}/${size}'"><td>${esc(F.name)}</td><td>${esc(S.label(size))}</td><td class="r">${st.n}</td><td class="r">${st.occ}</td>
          <td style="min-width:120px"><div class="row" style="gap:6px;flex-wrap:nowrap">${Kit.bar(o, o > .93 ? "var(--warn)" : "var(--primary)")}<span class="small num">${fmt.pct(o)}</span></div></td>
          <td class="r">${st.vacant}</td><td class="r">${fmt.usd(st.c.street)}</td><td class="r">${fmt.usd(st.inPlace)}</td>
          <td class="r ${st.gap < -0.08 ? "warn-txt" : ""}">${fmt.signedPct(st.gap, 0)}</td><td class="r ${st.block > .25 ? "crit-txt" : ""}">${fmt.pct(st.block)}</td><td class="r">${st.c.lost}</td><td class="small"><a href="#/pricing/${F.id}/${size}">Price →</a></td></tr>`;
      })).join("");
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- pricing */
  const PR = { fac: "R3C", size: "10x15c", price: null };
  function renderPricing(view, seg2) {
    if (seg2[1] && W.fac[seg2[1]]) { PR.fac = seg2[1]; PR.size = seg2[2] && W.fac[seg2[1]].cats[seg2[2]] ? seg2[2] : Object.keys(W.fac[seg2[1]].cats)[0]; PR.price = null; }
    const F = W.fac[PR.fac], c = F.cats[PR.size], s = Mo.SIZE[PR.size], n = c.n;
    const best = Mo.bestPrice(n, c.lam0, PR.size);
    if (PR.price == null) PR.price = c.street;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Revenue management</div><h1>Street-rate pricing</h1><p>Move the street rate and see the steady state: demand falls with price (planted elasticity ${s.elasticity}), and a category that's full turns renters away. The best rate maximises rent minus variable cost. Apply it and the live simulation's demand responds.</p></div></div>
      <div class="row mb"><select class="input" id="prFac">${W.facs.map((x) => `<option value="${x.id}" ${x === F ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
        <select class="input" id="prSize">${Object.keys(F.cats).map((k) => `<option value="${k}" ${k === PR.size ? "selected" : ""}>${esc(S.label(k))} (${F.cats[k].n} units)</option>`).join("")}</select></div>
      <div class="grid g-1-2"><div class="card hero" id="prCard">
          <div class="small muted">Test street rate</div><div class="price-big" id="prBig">${fmt.usd(PR.price)}</div><div class="small muted">today ${fmt.usd(c.street)} · market reference ${fmt.usd(s.p_ref)}</div>
          <input type="range" id="prSl" min="${Math.round(s.p_ref * .6)}" max="${Math.round(s.p_ref * 1.6)}" step="1" value="${PR.price}" style="width:100%;margin:14px 0;accent-color:var(--brand)">
          <div class="grid g2" id="prK"></div>
          <div class="row mt"><button class="btn" id="prBest">${ICON.spark} Jump to best (${fmt.usd(best.price)})</button><button class="btn primary" id="prApply">Apply to live site</button></div>
          <div class="callout mt small" id="prNote"></div></div>
        <div class="card"><div class="card-h"><div><h3>Rent margin by street rate</h3><p>Steady state, average season · ${esc(F.name)} ${esc(S.label(PR.size))}</p></div></div>${canvasBox("prCurve")}
          <div class="card-h mt"><div><h3>Occupancy and renters turned away</h3></div></div>${canvasBox("prOcc", "short")}</div></div>
      <div class="card mt"><div class="card-h"><div><h3>Recommendations for every category</h3><p>From the same model; the research behind it is on the Stellar Grove research site</p></div><button class="btn primary small" id="prAll">Apply all recommendations</button></div>
        <div class="table-wrap"><table id="prTab"><thead><tr><th>Facility</th><th>Size</th><th class="r">Units</th><th class="r">Street</th><th class="r">Best</th><th class="r">Change</th><th class="r">Occupancy now → best</th><th class="r">Margin change / mo</th></tr></thead><tbody></tbody></table></div></div>`;
    const grid = Mo.C.PRICE_GRID.map((m) => m * s.p_ref);
    const occ = grid.map((p) => Mo.occupancyAt(n, c.lam0, p, PR.size)), rev = grid.map((p, i) => (p - Mo.C.VAR_COST_UNIT) * occ[i] * n);
    const ix = (p) => (p / s.p_ref - 0.6) / 0.005;
    const curve = chart("prCurve", { type: "line", n: grid.length, xLabel: (i) => fmt.usd(grid[i]), yFmt: (v, h) => fmt.usd(v),
      series: [{ name: "Rent margin / month", y: rev, color: "var(--c1)", width: 2.4, area: true }],
      vlines: [], hoverExtra: (i) => [`Occupancy: ${fmt.pct(occ[i], 1)}`] });
    const blkC = grid.map((p) => Mo.erlangB(n, Mo.demand(c.lam0, p, s.p_ref, s.elasticity) * s.stay));
    const occChart = chart("prOcc", { type: "line", n: grid.length, xLabel: (i) => fmt.usd(grid[i]), yMin: 0, yMax: 1, yFmt: (v) => fmt.pct(v),
      series: [{ name: "Occupancy", y: occ, color: "var(--c2)" }, { name: "Turned away", y: blkC, color: "var(--crit)", dash: true }], vlines: [] });
    const upd = () => {
      const p = PR.price, o = Mo.occupancyAt(n, c.lam0, p, PR.size), v = (p - Mo.C.VAR_COST_UNIT) * o * n;
      const o0 = Mo.occupancyAt(n, c.lam0, c.street, PR.size), v0 = (c.street - Mo.C.VAR_COST_UNIT) * o0 * n;
      const blk = Mo.erlangB(n, Mo.demand(c.lam0, p, s.p_ref, s.elasticity) * s.stay);
      $("#prBig").textContent = fmt.usd(p);
      $("#prK").innerHTML = kpi("Occupancy", fmt.pct(o, 1), `${fmt.signed((o - o0) * 100, 1)} pts vs today`) + kpi("Rent margin / mo", fmt.usd(v), `${fmt.signed(v - v0)} vs today`, v > v0 + 1 ? "good" : v < v0 - 1 ? "alert" : "") +
        kpi("Renters turned away", fmt.pct(blk), "category full when they ask") + kpi("Per year", fmt.signedBig((v - v0) * 12), "vs today's rate");
      $("#prNote").innerHTML = Math.abs(p - best.price) < 1 ? `${ICON.check} This is the revenue-maximising rate on the model's grid.` : p < best.price ? `Raising toward ${fmt.usd(best.price)} gives up a little occupancy for more rent per unit.` : `Above ${fmt.usd(best.price)} the lost renters cost more than the higher rate brings in.`;
      const vl = [{ x: ix(c.street), label: "today", color: "var(--muted-fg)" }, { x: ix(best.price), label: "best", color: "var(--ok)" }, { x: ix(p), label: "test", color: "var(--c5)" }];
      curve.update({ vlines: vl }); occChart.update({ vlines: vl });
    };
    upd();
    $("#prSl").oninput = (e) => { PR.price = Number(e.target.value); upd(); };
    $("#prBest").onclick = () => { const from = PR.price, to = Math.round(best.price), t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / 500); PR.price = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); $("#prSl").value = PR.price; upd(); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    $("#prApply").onclick = () => { const old = c.street; S.act({ type: "street", fac: F.id, size: PR.size, price: PR.price }); Kit.pop($("#prCard")); toast(`${esc(F.name)} ${esc(S.label(PR.size))} street rate ${fmt.usd(old)} → <b>${fmt.usd(PR.price)}</b>. Demand in the live sim responds now.`, { undo: () => { S.act({ type: "street", fac: F.id, size: PR.size, price: old }); Kit.route(); } }); Kit.route(); };
    $("#prFac").onchange = (e) => { location.hash = `#/pricing/${e.target.value}`; };
    $("#prSize").onchange = (e) => { location.hash = `#/pricing/${PR.fac}/${e.target.value}`; };
    const recs = () => W.facs.flatMap((G) => Object.values(G.cats).map((d) => {
      const b = Mo.bestPrice(d.n, d.lam0, d.size), o0 = Mo.occupancyAt(d.n, d.lam0, d.street, d.size), v0 = (d.street - Mo.C.VAR_COST_UNIT) * o0 * d.n;
      return { G, d, b: Object.assign({}, b, { price: Math.round(b.price) }), o0, lift: b.value - v0 };
    }));
    const table = () => {
      $("#prTab tbody").innerHTML = recs().map((r, i) => `<tr class="rec-row click" data-i="${i}" onclick="location.hash='#/pricing/${r.G.id}/${r.d.size}'"><td>${esc(r.G.name)}</td><td>${esc(S.label(r.d.size))}</td><td class="r">${r.d.n}</td><td class="r">${fmt.usd(r.d.street)}</td><td class="r"><b>${fmt.usd(r.b.price)}</b></td>
        <td class="r ${r.b.price > r.d.street ? "ok-txt" : r.b.price < r.d.street ? "crit-txt" : ""}">${fmt.signedPct(r.b.price / r.d.street - 1, 1)}</td><td class="r">${fmt.pct(r.o0)} → ${fmt.pct(r.b.occ)}</td><td class="r">${fmt.usd(r.lift)}</td></tr>`).join("");
    };
    table();
    $("#prAll").onclick = () => {
      const rs = recs().filter((r) => Math.abs(r.b.price - r.d.street) >= 1); let total = 0;
      rs.forEach((r, k) => setTimeout(() => { S.act({ type: "street", fac: r.G.id, size: r.d.size, price: r.b.price }); total += r.lift; const row = $$("#prTab tr.rec-row")[recs().findIndex((q) => q.G === r.G && q.d.size === r.d.size)]; if (row) { row.classList.add("applying"); row.cells[3].textContent = fmt.usd(r.b.price); } if (k === rs.length - 1) { toast(`Applied ${rs.length} new street rates · about <b>${fmt.usd(total * 12)}</b> a year of added rent margin at steady state.`); setTimeout(() => Kit.route(), 900); } }, k * 90));
    };
    return null;
  }

  Object.assign(window, { SHORT, renderOverview, renderMap, renderUnits, renderPricing, FAC_COLOR, dayLabel });
})();
