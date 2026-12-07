/* app.js — Selvedge pages: plant floor, checkout promise, planning lab, case studies & ROI, about */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast } = Kit;
  const P = Plant, C = P.C, D = LD_DATA, L = P.L;
  const RESEARCH = "https://research.stellargrove.com/ops/apparel_capacity/";
  const WASH_COL = ["#9fb6c6", "#2f5d8a", "#7d97ad", "#2b2b2b"];
  const LINES = [["Line 1", 1], ["Line 2", 1], ["Line 3", 2], ["Line 4", 2], ["Line 5", 0], ["Line 6", 3], ["Line 7", -1]]; // fit index; -1 = flex
  const SHIFT = [360, 990]; // sewing 06:00-16:30
  P.reset();

  const skuName = (k) => { const s = k % P.nS, w = Math.floor(k / P.nS) % P.nW, f = Math.floor(k / (P.nS * P.nW)); return `${C.FITS[f]} · ${C.WASHES[w]} · ${C.SIZES[s]}`; };
  const day = () => L.st.t;
  const backlogNow = () => L.st.queue.reduce((s, c) => s + c[2], 0);
  const stockNow = () => L.st.stock.reduce((s, v) => s + v, 0);
  const md = (i, tip) => (tip ? fmt.day(P.dayDate(i)) : P.dayDate(i).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }));
  const shift = () => Kit.clamp((L.min - day() * 1440 - SHIFT[0]) / (SHIFT[1] - SHIFT[0]), 0, 1);

  // what today will look like (made for orders vs built ahead), from a dry run of today's step on a copy
  let preview = { d: -1 };
  function todayPreview() {
    if (preview.d === day() && preview.pol === L.policy && preview.n === L.actions.length) return preview;
    const cp = JSON.parse(JSON.stringify(L.st));
    P.step(cp, L.today, L.outToday, L.policy);
    const made = cp.made - L.st.made, fromStock = cp.from_stock - L.st.from_stock;
    const ahead = Math.max(0, cp.series.stock[cp.t - 1] - (stockNow() - fromStock));
    preview = { d: day(), pol: L.policy, n: L.actions.length, made, ahead, forOrders: Math.max(0, made - ahead) };
    return preview;
  }

  /* ------------------------------------------------------------------------------------ season strip */
  function strip() {
    const W = 1000, x = (t) => (t / D.days * W);
    let s = `<svg viewBox="0 0 ${W} 46" class="strip" preserveAspectRatio="none"><rect x="0" y="14" width="${W}" height="14" rx="4" class="st-bg"/>`;
    C.EVENTS.forEach(([a, b, , n]) => { s += `<rect x="${x(a)}" y="14" width="${x(b + 1) - x(a)}" height="14" class="st-ev"><title>${esc(n)}</title></rect>`; });
    L.virals.forEach((v) => { s += `<line x1="${x(v.day)}" x2="${x(v.day)}" y1="10" y2="32" class="st-vi"/>`; });
    s += `<rect x="0" y="14" width="${x(day() + P.dayFrac())}" height="14" rx="4" class="st-done"/><circle cx="${x(day() + P.dayFrac())}" cy="21" r="6" class="st-now"/>`;
    ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].forEach((m, i) => { const t = [0, 30, 61, 92, 122, 153, 183][i]; s += `<text x="${x(t) + 2}" y="44" class="st-lab">${m}</text>`; });
    return s + "</svg>";
  }

  /* ------------------------------------------------------------------------------------ plant floor */
  let heatMode = "backlog";
  function renderFloor(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Kennebec Works · Lewiston denim plant (fictional)</div><h1>Plant floor</h1><p>Seven sewing lines and a six-machine wash house sew about ${fmt.n(C.CAP)} pairs a working day, ${P.N} SKUs, closed Sundays. Orders arrive all day; planned sales and anything that goes viral push demand past what the plant can sew. Choose how the plant decides what to sew.</p></div></div>
      <div class="card mb"><div class="row"><span class="small muted">Season</span><span id="flDay" class="small"></span><span class="spacer"></span><span class="small muted">shaded: planned sales · red: viral moments</span></div><div id="flStrip"></div></div>
      <div class="grid g5" id="flK"></div>
      <div class="card mt"><div class="row"><span class="small muted">What to sew</span>${seg("flPol", [["mto", "Sew to order (FIFO)"], ["plan", "Capacity-aware plan"]], L.policy)}<span class="spacer"></span><span class="small muted">Make a wash go viral</span>${seg("flVir", C.WASHES.map((w, i) => [i, w]), -1)}</div>
        <div class="callout small mt" id="flCmp"></div></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1fr) 300px"><div class="card"><div class="card-h"><div><h3>Today on the floor</h3><p id="flToday"></p></div><div class="legend"><span><i style="background:var(--c1)"></i>For waiting orders</span><span><i style="background:var(--c3)"></i>Built ahead to stock</span></div></div>
          <div id="flLines" class="lines"></div><div class="row mt"><span class="small muted">Wash house</span><div id="flWash" class="washers"></div><span class="spacer"></span><span class="small" id="flWashT"></span></div></div>
        <div class="card"><div class="card-h"><h3>Plant feed</h3></div><div class="feed" id="flFeed" style="max-height:360px"></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Backlog and stock</h3><p>Pairs, season to date. Dashed: the same orders sewn to order.</p></div></div>${canvasBox("flC", "short")}</div>
        <div class="card"><div class="card-h"><div><h3>Where the pairs are</h3><p>By fit and wash, right now</p></div>${seg("flHm", [["backlog", "Waiting orders"], ["stock", "Finished stock"]], heatMode)}</div><div id="flHeat"></div></div></div>`;
    onSeg("flPol", (v) => { P.act({ type: "policy", v }); toast(v === "plan" ? "Spare capacity now <b>builds stock</b> toward the forecast and the planned peaks ahead." : "The plant now sews <b>only what's been ordered</b>, oldest first."); Kit.refresh(); });
    onSeg("flVir", (v) => { P.act({ type: "viral", wash: Number(v) }); toast(`The <b>${C.WASHES[v]}</b> wash just went viral.`); $$("#flVir button").forEach((b) => b.classList.remove("on")); Kit.refresh(); });
    onSeg("flHm", (v) => { heatMode = v; lastD = -2; });
    $("#flLines").innerHTML = LINES.map(([n, f], i) => `<div class="line-row"><b>${n}</b><span class="small muted">${f < 0 ? "Flex" : C.FITS[f]}</span><div class="line-bar"><div class="lb-o" id="lo${i}"></div><div class="lb-a" id="la${i}"></div><span class="lb-bundle" id="lbb${i}"></span></div><span class="small num" id="ln${i}"></span></div>`).join("");
    $("#flWash").innerHTML = [...Array(6)].map((_, i) => `<span class="washer" id="w${i}" style="--wc:${WASH_COL[i % 4]}"></span>`).join("");
    let ch = null, lastD = -1, lastFeed = 0;
    const refresh = () => {
      if (!$("#flK")) return;
      const m = P.metrics(L.st), m0 = P.metrics(L.mto), bl = backlogNow(), stv = stockNow(), pv = todayPreview(), f = shift(), open = P.working(day());
      $("#flDay").textContent = `Day ${day() + 1} of ${D.days} · ${fmt.day(P.dayDate(day()))}`;
      $("#flStrip").innerHTML = strip();
      $("#flK").innerHTML = kpi(ICON.list + "Waiting orders", fmt.n(bl) + " pairs", `${(bl / (C.CAP * C.EXP_U)).toFixed(1)} days of sewing`, bl > 4000 ? "alert" : "")
        + kpi(ICON.clock + "Order to ship", L.st.shipped ? m.mean_wait.toFixed(1) + " days" : "—", `${fmt.pct(m.within7)} within a week`)
        + kpi(ICON.check + "Promises kept", L.st.shipped ? fmt.pct(m.kept_model, 1) : "—", `static "1–2 weeks": ${L.st.shipped ? fmt.pct(m.kept_naive, 1) : "—"}`)
        + kpi(ICON.x + "Cancelled", fmt.n(m.lost) + " pairs", fmt.big(m.lost_revenue) + " of sales", m.lost > 100 ? "alert" : "")
        + kpi(ICON.box + "Finished stock", fmt.n(stv) + " pairs", fmt.big(stv * C.UNIT_COST) + " at cost");
      $("#flCmp").innerHTML = L.policy === "plan"
        ? `${ICON.spark} <b>Same orders, sewn to order:</b> ${fmt.n(m0.lost)} pairs cancelled (vs ${fmt.n(m.lost)}), backlog ${fmt.n(L.mto.queue.reduce((s, c) => s + c[2], 0))} pairs (vs ${fmt.n(bl)}), ${L.mto.shipped ? m0.mean_wait.toFixed(1) : "—"} days to ship (vs ${L.st.shipped ? m.mean_wait.toFixed(1) : "—"}).`
        : `${ICON.alert} Sewing to order: spare hours before a peak go unused. Switch to the capacity-aware plan to build ahead.`;
      $("#flToday").textContent = open ? `${fmt.n(L.outToday)} pairs of capacity today (staffing ${fmt.pct(L.outToday / C.CAP)}) · ${fmt.n(pv.forOrders)} for waiting orders, ${fmt.n(pv.ahead)} built ahead · ${fmt.n(L.today.reduce((s, v) => s + v, 0))} pairs ordered today` : "Sunday: the plant is closed, orders keep coming.";
      const per = (pv.made || 0) / LINES.length, po = (pv.forOrders || 0) / LINES.length;
      LINES.forEach((_, i) => {
        const cap = L.outToday / LINES.length || 1, done = per * f;
        $("#lo" + i).style.width = (100 * Math.min(done, po) / cap).toFixed(1) + "%";
        $("#la" + i).style.width = (100 * Math.max(0, done - po) / cap).toFixed(1) + "%";
        $("#lo" + i).parentElement.classList.toggle("run", open && f > 0 && f < 1 && per > 0);
        $("#ln" + i).textContent = open ? `${fmt.n(done)} / ${fmt.n(per)}` : "closed";
      });
      const run = open && f > 0 && f < 1 && pv.made > 0;
      $$(".washer").forEach((w) => w.classList.toggle("on", run));
      $("#flWashT").textContent = run ? `${fmt.n(pv.made * f)} pairs washed today` : open ? (f >= 1 ? "Shift over" : "Shift starts 06:00") : "Closed";
      const fresh = L.feed.filter((e) => e.seq > lastFeed);
      if (fresh.length) {
        $("#flFeed").insertAdjacentHTML("afterbegin", fresh.slice(-12).reverse().map((e) => `<div class="feed-row new"><span class="feed-dot" style="background:${e.cls === "crit" ? "var(--crit)" : e.cls === "warn" ? "var(--warn)" : "var(--primary)"}"></span><div><div class="feed-t">${esc(e.title)}</div><div class="feed-s">${esc(e.sub)}</div></div><div class="small muted">${fmt.day(new Date(P.START.getTime() + e.min * 60000))}</div></div>`).join(""));
        lastFeed = L.feed[L.feed.length - 1].seq;
        while ($("#flFeed").children.length > 40) $("#flFeed").lastChild.remove();
      }
      if (day() !== lastD) {
        lastD = day();
        const s = L.st.series, s0 = L.mto.series, n = s.backlog.length;
        const spec = { type: "line", n, xLabel: md, yFmt: (v) => fmt.n(v), series: [
          { name: "Waiting orders", y: s.backlog, color: "var(--c2)", area: true }, { name: "Finished stock", y: s.stock, color: "var(--c3)" },
          { name: "Waiting orders, sewn to order", y: s0.backlog, color: "var(--c5)", dash: [4, 4] }] };
        if (n > 1) { if (ch) ch.update(spec); else ch = chart("flC", spec); }
        // heat map
        const grid = [...Array(P.nF)].map(() => new Array(P.nW).fill(0));
        if (heatMode === "backlog") L.st.queue.forEach((c) => { grid[Math.floor(c[1] / (P.nS * P.nW))][Math.floor(c[1] / P.nS) % P.nW] += c[2]; });
        else L.st.stock.forEach((v, k) => { grid[Math.floor(k / (P.nS * P.nW))][Math.floor(k / P.nS) % P.nW] += v; });
        const mx = Math.max(1, ...grid.flat());
        $("#flHeat").innerHTML = `<table class="heat"><thead><tr><th></th>${C.WASHES.map((w) => `<th>${w}</th>`).join("")}</tr></thead><tbody>${grid.map((r, fi) => `<tr><th>${C.FITS[fi]}</th>${r.map((v) => `<td style="background:${Kit.withAlpha(heatMode === "backlog" ? "#e08a5f" : "#43c27a", 0.08 + 0.85 * v / mx)}">${fmt.n(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      }
    };
    refresh();
    return refresh;
  }

  /* ------------------------------------------------------------------------------------ checkout */
  const CO = { f: 1, w: 1, s: 6, mode: "quote" };
  function renderCheckout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Customer's view</div><h1>Checkout promise</h1><p>What the product page tells a customer about shipping. In stock ships tomorrow; anything else is sewn for them, and the date comes either from a static "ships in 1–2 weeks" or from the production queue: the pairs ahead of them divided by what the plant expects to sew each day.</p></div>
      ${seg("coMode", [["quote", "Quote from the queue"], ["static", "Static 1–2 weeks"]], CO.mode)}</div>
      <div class="grid" style="grid-template-columns:360px minmax(0,1fr);align-items:start"><div class="phone"><div class="phone-screen"><div class="phone-status"><span id="coClock"></span><span>5G ● 76%</span></div><div class="phone-body" id="coBody"></div></div></div>
        <div class="stack"><div class="grid g3" id="coK"></div>
          <div class="card"><div class="card-h"><div><h3>Oldest orders waiting</h3><p>Proactive delay notes go out when the queue says an order will miss the static promise</p></div></div><div id="coQ"></div></div></div></div>`;
    onSeg("coMode", (v) => { CO.mode = v; draw(); });
    const draw = () => {
      if (!$("#coBody")) return;
      const k = P.skuIndex(CO.f, CO.w, CO.s), inStock = L.st.stock[k] >= 1, q = P.quote(L.st, day(), 1), qd = P.dayDate(day() + q - 1), nd = P.dayDate(day() + C.NAIVE_PROMISE);
      const promise = inStock ? `<div class="co-prom ok">${ICON.check}<div><b>In stock · ships tomorrow</b><div class="small">${fmt.day(P.dayDate(day() + 1))}</div></div></div>`
        : CO.mode === "quote" ? `<div class="co-prom">${ICON.clock}<div><b>Sewn for you · ships by ${fmt.day(qd)}</b><div class="small">${fmt.n(L.st.queue.reduce((s, c) => s + c[2], 0))} pairs ahead of you in the queue</div></div></div>`
          : `<div class="co-prom">${ICON.clock}<div><b>Ships in 1–2 weeks</b><div class="small">${q > C.NAIVE_PROMISE + 1 ? `<span class="crit-txt">The queue says ${fmt.day(qd)}: this promise will be broken</span>` : "Probably true right now"}</div></div></div>`;
      $("#coBody").innerHTML = `<div class="co-img"><svg viewBox="0 0 120 140" width="110"><path d="M30 10h60l8 120H66l-6-80-6 80H22z" fill="${WASH_COL[CO.w]}" stroke="rgba(0,0,0,.25)"/><path d="M30 10h60v10H30z" fill="rgba(0,0,0,.18)"/></svg></div>
        <div class="small muted">Kennebec Works</div><div class="co-title">The Workhorse Jean</div><div class="co-price">$${C.PRICE}</div>
        <div class="co-lab">Fit</div><div class="co-opts">${C.FITS.map((f, i) => `<button data-f="${i}" class="${i === CO.f ? "on" : ""}">${f}</button>`).join("")}</div>
        <div class="co-lab">Wash</div><div class="co-opts">${C.WASHES.map((w, i) => `<button data-w="${i}" class="${i === CO.w ? "on" : ""}"><i style="background:${WASH_COL[i]}"></i>${w}</button>`).join("")}</div>
        <div class="co-lab">Size (waist × inseam)</div><div class="co-opts sm">${C.SIZES.map((s, i) => `<button data-s="${i}" class="${i === CO.s ? "on" : ""}">${s}</button>`).join("")}</div>
        ${promise}<button class="btn primary rf-btn" id="coBuy">Add to cart · $${C.PRICE}</button>`;
      $$("#coBody [data-f]").forEach((b) => (b.onclick = () => { CO.f = Number(b.dataset.f); draw(); }));
      $$("#coBody [data-w]").forEach((b) => (b.onclick = () => { CO.w = Number(b.dataset.w); draw(); }));
      $$("#coBody [data-s]").forEach((b) => (b.onclick = () => { CO.s = Number(b.dataset.s); draw(); }));
      $("#coBuy").onclick = () => { Kit.pop($("#coBuy")); toast(inStock ? "Ordered: ships tomorrow." : `Ordered: ${CO.mode === "quote" ? "ships by " + fmt.day(qd) : "promised in 1–2 weeks (the queue says " + fmt.day(qd) + ")"}.`); };
    };
    let lastD = -1;
    const refresh = () => {
      if (!$("#coK")) return;
      $("#coClock").textContent = fmt.clock(P.now());
      const m = P.metrics(L.st), brokenGap = Math.max(0, (m.kept_model - m.kept_naive) * L.st.shipped);
      $("#coK").innerHTML = kpi(ICON.check + "Kept · queue quote", L.st.shipped ? fmt.pct(m.kept_model, 1) : "—", `misses by ${L.st.shipped ? m.mae_model.toFixed(1) : "—"} days on average`)
        + kpi(ICON.alert + "Kept · static promise", L.st.shipped ? fmt.pct(m.kept_naive, 1) : "—", `misses by ${L.st.shipped ? m.mae_naive.toFixed(1) : "—"} days on average`)
        + kpi(ICON.chat + "Tickets avoided (est.)", fmt.n(brokenGap / 3), "assumes 1 in 3 broken promises becomes a ticket");
      if (day() !== lastD) {
        lastD = day(); draw();
        const rows = L.st.queue.slice(0, 9).map((c) => {
          const q = c[3], late = q > C.NAIVE_PROMISE + 1, due = P.dayDate(c[0] + q - 1);
          return `<tr><td class="mono small">KDW-${c[0] * 1000 + c[1] + 10000}</td><td class="small">${esc(skuName(c[1]))} × ${fmt.n(c[2])}</td><td class="small">${fmt.day(P.dayDate(c[0]))}</td><td class="small">${fmt.day(P.dayDate(c[0] + C.NAIVE_PROMISE))}</td><td class="small"><b>${fmt.day(due)}</b></td><td>${late ? chip("delay note sent", "warn") : chip("on track", "ok")}</td></tr>`;
        });
        $("#coQ").innerHTML = rows.length ? `<table><thead><tr><th>Order</th><th>Item</th><th>Ordered</th><th>Static promise</th><th>Queue quote</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table>` : `<div class="empty small">No orders waiting: everything ships from stock right now. Press play, or make a wash go viral on the plant floor.</div>`;
      }
    };
    draw(); refresh();
    return refresh;
  }

  /* ------------------------------------------------------------------------------------ planning lab */
  const PL = { cover: C.COVER, look: C.LOOK, patience: C.PATIENCE, cancel: C.CANCEL };
  function withParams(fn) {
    const keep = [C.PATIENCE, C.CANCEL]; C.PATIENCE = PL.patience; C.CANCEL = PL.cancel;
    try { return fn(); } finally { [C.PATIENCE, C.CANCEL] = keep; }
  }
  function renderPlan(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Planning lab · the research season</div><h1>Sew to order or build ahead?</h1><p>The research's full ${D.days}-day season (${fmt.n(D.total)} pairs ordered, ${fmt.pct(D.util)} of what the plant actually sewed), replayed under both policies with the JS port of the model. At the default settings it reproduces the research page exactly.</p></div>
      <button class="btn" id="plReset">Reset to research defaults</button></div>
      <div class="card mb"><div class="grid g2 sliders">${Kit.slider("plCover", "Days of stock cover", 0, 30, 1, PL.cover)}${Kit.slider("plLook", "Pre-build look-ahead (days)", 0, 60, 5, PL.look)}${Kit.slider("plPat", "Customer patience (days)", 4, 21, 1, PL.patience)}${Kit.slider("plCan", "Cancel rate after that", 0.02, 0.2, 0.01, PL.cancel, (v) => fmt.pct(v))}</div></div>
      <div class="grid g4" id="plK"></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Waiting orders through the season</h3><p>Pairs</p></div></div>${canvasBox("plB")}</div>
        <div class="card"><div class="card-h"><div><h3>Net value by stock cover</h3><p>Recovered margin minus carrying cost vs sewing to order, $ a year</p></div></div>${canvasBox("plS")}</div></div>
      <div class="card mt"><table id="plT"></table></div>`;
    let tm = null;
    const run = () => {
      const res = withParams(() => {
        const mto = P.simulate(D.reference.demand, D.reference.out, "mto"), plan = P.simulate(D.reference.demand, D.reference.out, "plan", PL.cover, PL.look);
        const m0 = P.metrics(mto), ann = 1; // the June–December season is valued as the year (tara ops/apparel_capacity): scaling by 365/days double-counts Black Friday
        const val = (m) => (m0.lost - m.lost) * C.PRICE * C.CONTRIB * ann - (m.holding_cost - m0.holding_cost) * ann;
        const sweep = [0, 5, 10, 15, 20, 30].map((c) => ({ c, v: val(P.metrics(P.simulate(D.reference.demand, D.reference.out, "plan", c, c ? PL.look : 0))) }));
        return { mto, plan, m0, m1: P.metrics(plan), net: val(P.metrics(plan)), sweep };
      });
      const { m0, m1 } = res;
      $("#plK").innerHTML = kpi(ICON.clock + "Order to ship", `${m0.mean_wait.toFixed(1)} → ${m1.mean_wait.toFixed(1)} d`, "sew to order → plan")
        + kpi(ICON.x + "Pairs cancelled", `${fmt.n(m0.lost)} → ${fmt.n(m1.lost)}`, fmt.big(m0.lost_revenue - m1.lost_revenue) + " of sales kept")
        + kpi(ICON.box + "Average stock", fmt.n(m1.avg_stock) + " pairs", fmt.big(m1.holding_cost) + " a year to carry")
        + kpi(ICON.dollar + "Net value", fmt.signedBig(res.net), "a year, after carrying cost", res.net < 0 ? "alert" : "");
      chart("plB", { type: "line", n: D.days, xLabel: md, yFmt: (v) => fmt.n(v), series: [
        { name: "Sew to order", y: res.mto.series.backlog, color: "var(--c5)", area: true }, { name: "Capacity-aware plan", y: res.plan.series.backlog, color: "var(--c1)", area: true },
        { name: "Finished stock (plan)", y: res.plan.series.stock, color: "var(--c3)", dash: [4, 4] }] });
      const best = res.sweep.reduce((a, b) => (b.v > a.v ? b : a));
      chart("plS", { type: "bar", bars: { values: res.sweep.map((r) => r.v), colors: res.sweep.map((r) => (r === best ? "var(--c1)" : "var(--c4)")), name: "Net value" }, xLabel: (i) => res.sweep[i].c + " days", yFmt: (v) => fmt.big(v) });
      const row = (lab, a, b) => `<tr><td>${lab}</td><td class="num">${a}</td><td class="num">${b}</td></tr>`;
      $("#plT").innerHTML = `<thead><tr><th>Measure</th><th>Sew to order</th><th>Capacity-aware plan</th></tr></thead><tbody>${row("Mean days, order to ship", m0.mean_wait.toFixed(2), m1.mean_wait.toFixed(2))}${row("Shipped within 7 days", fmt.pct(m0.within7, 1), fmt.pct(m1.within7, 1))}${row("Pairs cancelled", fmt.n(m0.lost), fmt.n(m1.lost))}${row("Peak backlog (pairs)", fmt.n(m0.peak_backlog), fmt.n(m1.peak_backlog))}${row("Average finished stock (pairs)", fmt.n(m0.avg_stock), fmt.n(m1.avg_stock))}${row("Promises kept, queue quote", fmt.pct(m0.kept_model, 1), fmt.pct(m1.kept_model, 1))}${row("Promises kept, static 1–2 weeks", fmt.pct(m0.kept_naive, 1), fmt.pct(m1.kept_naive, 1))}</tbody>`;
    };
    const later = () => { clearTimeout(tm); tm = setTimeout(run, 150); };
    Kit.onSlider("plCover", (v) => { PL.cover = v; later(); });
    Kit.onSlider("plLook", (v) => { PL.look = v; later(); });
    Kit.onSlider("plPat", (v) => { PL.patience = v; later(); });
    Kit.onSlider("plCan", (v) => { PL.cancel = v; later(); }, (v) => fmt.pct(v));
    $("#plReset").onclick = () => { Object.assign(PL, { cover: C.COVER, look: C.LOOK, patience: D.consts.PATIENCE, cancel: D.consts.CANCEL }); renderPlan(view); };
    run();
    return null;
  }

  /* ------------------------------------------------------------------------------------ case studies & ROI */
  const CASES = [
    { t: "Capacity-aware demand and production planning", w: "Day 60–90", conf: "Medium", live: "#/plan", why: "Turns the demand forecast into a sewing and wash-house schedule, and builds ahead of planned peaks. What the plant floor and planning lab run.", lev: "5% of revenue lost to backorder cancellations, 20% recaptured; inventory cut 10% (one-time cash) and carried at the carrying cost" },
    { t: "Cross-category lifetime value and next-best product in email/SMS", w: "Day 45–60", conf: "Medium-high", live: "#/clv", why: "Owned propensity models (who buys boots after jeans) feed the email platform's flows, measured against a 10% holdout.", lev: "Owned channels drive 25% of revenue; +5% lift (the floor of published ranges)" },
    { t: "Promotion and markdown depth optimisation", w: "Day 60–90", conf: "Medium-low", live: "#/markdown", why: "Elasticity by SKU and inventory position instead of three blanket discount tiers.", lev: "30% of revenue sells on promotion; 2 points shallower; 25% haircut for lost volume" },
    { t: "Factory-to-customer quality loop", w: "Day 60–90", conf: "Medium", live: "#/quality", why: "Joins shop-floor operation timestamps to returns and reviews, so a defect is traced to the operation that made it.", lev: "Seconds rate cut 20% (3% of 151K pairs at $70 lost each); quality returns cut 15%" },
    { t: "Ship dates from the production queue and fewer “where is my order” tickets", w: "Day 30–45", conf: "Medium", live: "#/checkout", why: "Promise dates read from the queue, with proactive delay notes. What the checkout page shows.", lev: "15% of orders raise a ticket, 40% are order-status, 30% deflected at $5; delay cancellations on 20% made-to-order revenue halved" },
    { t: "Owned marketing mix model with incrementality tests", w: "Day 90–120", conf: "Low", why: "Separates podcast, earned and viral demand from paid media, which last-click can't.", lev: "Paid media 8% of revenue; 5% efficiency from reallocation" },
    { t: "Cross-fit size recommender", w: "Day 90+", conf: "Medium-low", live: "#/size", why: "Uses the brand's own exchange paths between fits to recommend a size in each cut.", lev: "Denim and boots 50% of revenue; 53% of returns fit-driven; 10% fewer" },
  ];
  const FUEL = [
    { t: "SKU × channel forecasting for a big-box retail launch", w: "Day 60–90", conf: "Medium", live: "#/retail", why: "New pack sizes and seasonal flavours forecast by retailer and channel.", lev: "Fill rate +3%; finished goods −6% (one-time cash)" },
    { t: "Trade-promotion and podcast-code incrementality", w: "Day 90+", conf: "Medium-low", why: "Promotion lift from retailer POS; affiliate codes as attribution keys.", lev: "Sales +1%; trade spend 10% of revenue, 5% more efficient" },
    { t: "Subscription health monitoring and churn save", w: "Day 30–60", conf: "Low", why: "Alerts on failed renewals and a churn model that triggers pause or swap offers.", lev: "30% subscription revenue, half churns a year; 10% saved" },
  ];
  const NET_CASE = { t: "Whole-line capacity and channel allocation", w: "Day 60–90", conf: "Medium (simulated)", live: "#/channels",
    why: "Decide each week which category gets each plant's hours and which channel gets scarce units, by margin and commitments, and test channels (wholesale, a second shift) before signing. Measured in the Channels simulation, not part of the seven-study total.",
    lev: "Margin-aware vs first come, first served on the same plants and demand, as a share of revenue, scaled to the revenue above" };
  const A = Object.assign({}, D.roi_defaults);
  const netAlloc = () => { const nm = NW_DATA.metrics; return (nm.base_margin.contrib - nm.base_fcfs.contrib) / nm.base_fcfs.revenue * A.revenue; };
  const caseIds = ["1", "2", "3", "4", "5", "6", "7", "8", "J1", "J2", "J3"];
  function renderRoi(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Case studies · what a data-science lead would build</div><h1>The case studies, and what they're worth</h1><p>Seven for an American-made apparel maker like this one, an eighth measured in the whole-line simulation, and three for a sister nutrition brand selling through big-box retail. Every figure is an estimate from the assumptions below, set at or under the low end of published benchmarks; move them and the estimates update. Nine of the eleven run live in this app, and every card opens the full case study.</p></div></div>
      <div class="card mb"><div class="card-h"><h3>Assumptions</h3><span class="small muted">estimates, not company data</span></div><div class="grid g2 sliders">
        ${Kit.slider("aRev", "Apparel revenue", 10e6, 150e6, 5e6, A.revenue, fmt.big)}${Kit.slider("aCm", "Contribution margin", 0.2, 0.6, 0.01, A.contrib, (v) => fmt.pct(v))}${Kit.slider("aAov", "Average order", 80, 300, 5, A.aov, (v) => "$" + v)}${Kit.slider("aRet", "Return rate", 0.08, 0.35, 0.01, A.return_rate, (v) => fmt.pct(v))}
        ${Kit.slider("aInv", "Inventory, % of revenue", 0.05, 0.4, 0.01, A.inventory_pct, (v) => fmt.pct(v))}${Kit.slider("aCar", "Carrying cost / yr", 0.1, 0.35, 0.01, A.carry, (v) => fmt.pct(v))}${Kit.slider("aHc", "Overlap haircut", 0, 0.5, 0.05, A.haircut, (v) => fmt.pct(v))}${Kit.slider("aJf", "Sister-brand revenue", 2e6, 100e6, 1e6, A.jf_revenue, fmt.big)}</div></div>
      <div class="grid g4" id="roK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)"><div class="stack" id="roCards"></div><div class="stack"><div class="card"><div class="card-h"><h3>Estimated value a year</h3></div>${canvasBox("roC", "tall")}</div>
        <div class="card"><h3>Sister brand</h3><div class="stack mt" id="roFuel"></div></div></div></div>
      <div class="callout small mt">Benchmarks behind the levers: AI forecasting cuts forecast error 20–50% and lost sales by up to 65% (McKinsey); personalisation usually lifts revenue 10–15% (McKinsey); online apparel returns run about 24% (Coresight); AI agents resolve about half of support conversations (Gorgias benchmark). Promotion, marketing-mix and churn estimates have no direct benchmark and rest on assumptions alone.</div>`;
    let first = true, ch = null;
    const card = (c, v, i, pre) => `<div class="card case link" data-case="${pre}${i + 1}" tabindex="0" role="link" aria-label="Open case study ${pre}${i + 1}"><div class="row"><span class="case-n">${pre}${i + 1}</span><b class="case-t">${esc(c.t)}</b><span class="spacer"></span><span class="case-v" id="cv${pre}${i}">${fmt.big(v)}</span></div>
      <div class="small mt">${esc(c.why)}</div><div class="row mt small muted wrap">${chip(c.w, "")} ${chip("Confidence: " + c.conf, c.conf.startsWith("Medium-high") ? "ok" : c.conf === "Low" ? "warn" : "")}${c.live ? ` <a href="${c.live}" class="chip ok live">Live in this app →</a>` : ""}<span class="spacer"></span><span>${esc(c.lev)}</span></div><div class="case-more small">Read the case study →</div></div>`;
    const draw = () => {
      const r = P.roi(A);
      $("#roK").innerHTML = kpi(ICON.dollar + "Seven case studies, gross", `<span id="rk1"></span>`, "a year, before overlap") + kpi(ICON.check + "After overlap haircut", `<span id="rk2"></span>`, `${fmt.pct(A.haircut)} haircut`)
        + kpi(ICON.box + "One-time cash freed", `<span id="rk3"></span>`, "inventory released by planning") + kpi(ICON.leaf + "Sister brand", `<span id="rk4"></span>`, `a year, + ${fmt.big(r.fuel_cash)} cash`);
      [["rk1", r.apparel_total], ["rk2", r.apparel_net], ["rk3", r.apparel_cash], ["rk4", r.fuel_total]].forEach(([id, v]) => (first ? countUp($("#" + id), v, fmt.big, 900) : ($("#" + id).textContent = fmt.big(v))));
      const alloc = netAlloc();
      if (first) { $("#roCards").innerHTML = CASES.map((c, i) => card(c, r.apparel[i], i, "")).join("") + card(NET_CASE, alloc, 7, ""); $("#roFuel").innerHTML = FUEL.map((c, i) => card(c, r.fuel[i], i, "J")).join(""); }
      else { r.apparel.forEach((v, i) => { const e = $("#cv" + i); e.textContent = fmt.big(v); Kit.flash(e, true); }); $("#cv7").textContent = fmt.big(alloc); r.fuel.forEach((v, i) => { $("#cvJ" + i).textContent = fmt.big(v); }); }
      const labels = CASES.map((c, i) => `${i + 1}. ${c.t.split(" ").slice(0, 3).join(" ")}…`).concat(FUEL.map((c, i) => `J${i + 1}. ${c.t.split(" ").slice(0, 3).join(" ")}…`));
      const spec = { type: "bar", horizontal: true, bars: { labels, values: r.apparel.concat(r.fuel), colors: labels.map((_, i) => (i < 7 ? "var(--c1)" : "var(--c3)")), name: "Value a year" }, yFmt: (v) => fmt.big(v), xFmt: (v) => fmt.big(v) };
      if (ch) ch.update(spec); else ch = chart("roC", spec);
      first = false;
    };
    [["aRev", "revenue"], ["aCm", "contrib"], ["aAov", "aov"], ["aRet", "return_rate"], ["aInv", "inventory_pct"], ["aCar", "carry"], ["aHc", "haircut"], ["aJf", "jf_revenue"]].forEach(([id, k]) => {
      const f = { aRev: fmt.big, aJf: fmt.big, aAov: (v) => "$" + v }[id] || ((v) => fmt.pct(v));
      Kit.onSlider(id, (v) => { A[k] = v; draw(); }, f);
    });
    const open = (e) => { if (e.target.closest("a")) return; const c = e.target.closest("[data-case]"); if (c && (e.type === "click" || e.key === "Enter")) location.hash = "#/case/" + c.dataset.case; };
    ["#roCards", "#roFuel"].forEach((sel) => { $(sel).addEventListener("click", open); $(sel).addEventListener("keydown", open); });
    draw();
    return null;
  }

  /* ------------------------------------------------------------------------------------ one case study */
  function renderCase(view, segs) {
    const id = segs[1] || "1", L = CaseStudies.LIST, c = L.find((x) => x.id === id);
    if (!c) { view.innerHTML = '<div class="empty">No such case study. <a href="#/roi">Back to all of them</a></div>'; return null; }
    const k = caseIds.indexOf(id), prev = caseIds[(k + caseIds.length - 1) % caseIds.length], next = caseIds[(k + 1) % caseIds.length];
    const m = CaseStudies.math(id, A, netAlloc()), tot = CaseStudies.total(id, A, netAlloc());
    const name = (x) => L.find((y) => y.id === x).short;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow"><a href="#/roi">Case studies</a> · ${c.brand ? "Sister nutrition brand" : "Apparel maker"} · ${esc(id)}</div><h1>${esc(c.title)}</h1>
        <div class="row mt">${chip("First value: " + c.w, "")}${chip("Confidence: " + c.conf, c.conf.startsWith("Medium-high") ? "ok" : c.conf === "Low" ? "warn" : "")}${c.live ? `<a href="${c.live}" class="chip ok">Live in this app: ${esc(c.liveLabel)} →</a>` : ""}</div></div>
        <div class="case-big"><span class="small muted">Estimated value a year</span><b id="csV"></b>${m.cash ? `<span class="small muted">+ ${fmt.big(m.cash)} one-time cash</span>` : ""}</div></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);align-items:start">
        <div class="stack"><div class="card"><h3>The problem</h3><p class="mt">${esc(c.problem)}</p></div>
          <div class="card"><h3>Approach</h3><div class="steps mt">${c.approach.map((a) => `<div class="step"><div>${esc(a)}</div></div>`).join("")}</div></div>
          <div class="card"><h3>30 / 60 / 90 days</h3><table class="mt"><thead><tr><th>When</th><th>Deliverable</th><th>KPI</th></tr></thead><tbody>${c.plan.map(([w, d, kk]) => `<tr><td class="small nowrap"><b>${esc(w)}</b></td><td class="small">${esc(d)}</td><td class="small muted">${esc(kk)}</td></tr>`).join("")}</tbody></table></div></div>
        <div class="stack"><div class="card"><h3>Data it uses</h3><ul class="case-list mt">${c.data.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>
          <div class="card"><div class="card-h"><h3>The arithmetic</h3><a class="small" href="#/roi">Change assumptions →</a></div><table class="mt"><tbody>${m.lines.map(([lab, how, v]) => `<tr><td><b class="small">${esc(lab)}</b><div class="small muted">${esc(how)}</div></td><td class="num nowrap"><b>${fmt.big(v)}</b></td></tr>`).join("")}
            <tr class="hl"><td><b>Total a year</b></td><td class="num"><b>${fmt.big(tot)}</b></td></tr>${m.cash ? `<tr><td><b class="small">One-time cash</b><div class="small muted">${esc(m.cashNote)}</div></td><td class="num">${fmt.big(m.cash)}</td></tr>` : ""}</tbody></table>
            <p class="small muted mt">${c.brand ? `Sister brand at ${fmt.big(A.jf_revenue)} revenue, ${fmt.pct(A.jf_contrib)} contribution.` : `Apparel maker at ${fmt.big(A.revenue)} revenue, ${fmt.pct(A.contrib)} contribution, ${fmt.pct(A.return_rate)} returns.`} Estimates, not company data.</p></div>
          <div class="card"><h3>Evidence</h3><p class="small mt">${esc(c.bench)}</p></div></div></div>
      <div class="row mt case-nav"><a class="btn" href="#/case/${prev}">← ${esc(prev)}. ${esc(name(prev))}</a><span class="spacer"></span><a class="btn" href="#/roi">All case studies</a><span class="spacer"></span><a class="btn primary" href="#/case/${next}">${esc(next)}. ${esc(name(next))} →</a></div>`;
    countUp($("#csV"), tot, fmt.big, 800);
    return null;
  }

  /* ------------------------------------------------------------------------------------ about */
  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Selvedge is a Stellar Grove prototype connecting an American apparel maker's plants to its storefront and channels: a denim plant's sewing floor day by day, and the whole line (nine categories, three plants, seven channels) week by week. The maker is fictional.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt">
        <div class="step"><div><b>A plant near capacity.</b> About ${fmt.n(C.CAP)} pairs a working day against demand that averages the same, with planned sales and a viral moment on top. Sewing only to order wastes the quiet days and builds multi-week backlogs at the peaks.</div></div>
        <div class="step"><div><b>A capacity-aware plan.</b> Sew the backlog first, then use spare capacity to build stock toward a de-seasonalised SKU forecast plus the shortfall the planned calendar will open up.</div></div>
        <div class="step"><div><b>Honest ship dates.</b> A quote from the production queue keeps nearly every promise; a static "1–2 weeks" breaks at every peak.</div></div>
        <div class="step"><div><b>The whole line.</b> Nine categories from tees to boots in three plants and seven channels; margin-aware allocation vs first come, first served, a wholesale partner and a boot-shop second shift.</div></div>
        <div class="step"><div><b>Case studies with their arithmetic,</b> on assumptions you can change.</div></div></div></div>
        <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">ops/apparel_capacity/model.py</span> defines the denim plant, both policies, the quote and the case-study arithmetic, and <span class="mono">ops/apparel_network/model.py</span> the whole line; <span class="mono">js/plant.js</span> and <span class="mono">js/network.js</span> port them and <span class="mono">check.js</span> requires the JS to reproduce the Python season and year metrics, daily series and ROI estimates. The plant floor runs the same functions day by day on demand drawn from a seed, so Share links replay.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(D.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table><p class="small mt"><a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything is simulated: Kennebec Works, its sister brand, their customers and orders are fictional. Case-study values are estimates from stated assumptions, not company data.</div>`;
    return null;
  }

  Kit.boot({
    prefix: "kdwl", title: "Selvedge", sub: "Kennebec Works", synth: "Simulated · fictional maker",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l1.5 18h-5L12 9l-1.5 12h-5z"/><path d="M7 6h10"/></svg>',
    nav: [{ label: "Denim plant", items: [["#/", ICON.grid, "Plant floor"], ["#/checkout", ICON.cart, "Checkout promise"], ["#/plan", ICON.sliders, "Planning lab"], ["#/quality", ICON.shield, "Quality loop"]] },
      { label: "Whole line", items: [["#/line", ICON.box, "Product line"], ["#/channels", ICON.route, "Channels"]] },
      { label: "Commerce demos", items: [["#/size", ICON.user, "Size recommender"], ["#/markdown", ICON.dollar, "Markdown depth"], ["#/clv", ICON.users, "Customer value"], ["#/retail", ICON.leaf, "Retail launch"]] },
      { label: "Value", items: [["#/roi", ICON.dollar, "Case studies & ROI"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderFloor, routes: { checkout: renderCheckout, plan: renderPlan, roi: renderRoi, case: renderCase, quality: QualityPage.render, size: LabPages.renderSize, markdown: LabPages.renderMarkdown, clv: LabPages.renderClv, retail: LabPages.renderRetail, about: renderAbout, line: NetPages.renderLine, channels: NetPages.renderChannels },
    crumbs: (s) => (s[0] === "case" ? [{ label: "Case studies & ROI", href: "#/roi" }, { label: "Case study " + (s[1] || "") }]
      : [{ label: { "": "Plant floor", checkout: "Checkout promise", plan: "Planning lab", line: "Product line", channels: "Channels", quality: "Quality loop", size: "Size recommender", markdown: "Markdown depth", clv: "Customer value", retail: "Retail launch", roi: "Case studies & ROI", about: "About" }[s[0] || ""] }]),
    foot: `A Stellar Grove prototype. Fictional maker · simulated orders.<br><a href="${RESEARCH}">The research behind it →</a>`,
    clock: { start: P.START, perTick: 10, tickMs: 250, speeds: [[1, "Live", "40 simulated minutes per second"], [6, "×6", "a day every 6 seconds"], [36, "×36", "a day a second"], [144, "×144", "four days a second"]],
      defaultSpeed: 1, steps: [[1440, "+1d"], [10080, "+1w"]], reset: () => { P.reset(); preview = { d: -1 }; }, fmt: (d) => fmt.clock(d), dateFmt: (d) => fmt.day(d) },
    status: () => { const b = backlogNow(); return b > 4000 ? ["crit", "Backlog"] : b > 1500 ? ["warn", "Busy"] : ["ok", "On pace"]; },
    share: { get: P.share, set: (st) => P.restore(st) },
    tour: [
      { hash: "#/", sel: null, title: "An American apparel maker, simulated", text: "Kennebec Works is fictional. We start on its denim plant: seven sewing lines, about 750 pairs a working day, 192 SKUs. Seven stops." },
      { hash: "#/", sel: "#flStrip", title: "The season", text: "Planned sales are shaded; red marks are viral moments nobody planned. Press play and watch the day marker move.", act: () => { Kit.Clock.setSpeed(36); Kit.Clock.play(); } },
      { hash: "#/", sel: "#flPol", title: "Decide what to sew", text: "Sew only what's ordered, or let spare capacity build stock toward the forecast and the peaks ahead. The callout below compares the two on the same orders." },
      { hash: "#/", sel: "#flVir", title: "Go viral", text: "Pick a wash to make it go viral and watch the backlog and cancellations respond." },
      { hash: "#/checkout", sel: ".phone", wait: 600, title: "What the customer sees", text: "Pick a size: in stock ships tomorrow; otherwise the date comes from the queue, or from a static promise that breaks at every peak." },
      { hash: "#/channels", sel: "#chS", wait: 900, title: "The whole line", text: "Three plants, nine categories, seven channels. Switch allocation or sign a wholesale partner and watch where every unit goes." },
      { hash: "#/roi", sel: "#roK", wait: 700, title: "What it's worth", text: "Ten case studies with their arithmetic. Change the assumptions and every estimate updates. Thanks for the tour." },
    ],
    tourEnd: [RESEARCH, "Read the research"],
  });
  Kit.Clock.t = 0;
  Kit.Clock.now = () => P.now();
  Kit.Clock.advance = function (min) { P.advance(min); this.t = L.min; this.emit(); };
  Kit.refresh();
})();
