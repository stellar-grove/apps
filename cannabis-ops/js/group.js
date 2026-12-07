/* group.js — the combined view across the licences the group holds: intercompany transfers (Bayleaf Farms → Bayleaf
   Wellness for house-brand flower, Farms → Bayleaf Labs for trim, Labs → Wellness for house-brand gummies), a combined
   P&L with those intercompany sales and purchases eliminated, the value chain per gram and per pack, and a transfer-price
   lever that moves profit between entities while the group's total stays put. Simplifications are stated on the page. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, chart, canvasBox, ICON, slider, onSlider } = Kit;
  const C = Catalog, Hx = History, TODAY = C.TODAY, LB = 453.592;
  const FROM = TODAY - 365;
  const months = Hx.MONTHS.slice(0, 13).map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) + (d.getUTCMonth() === 0 || d.getUTCMonth() === 10 ? " ’" + String(d.getUTCFullYear()).slice(2) : ""));
  const ENT = { disp: ["Bayleaf Wellness", "dispensary", "var(--c1)"], grow: ["Bayleaf Farms", "cultivator", "var(--c2)"], proc: ["Bayleaf Labs", "processor", "var(--c4)"] };
  const lic = () => (window.Lic ? Lic.get() : ["disp", "grow", "proc"]);
  const inWin = (d) => d >= FROM && d < TODAY;

  // every intercompany shipment in the history (and today's, live)
  function flows(L = lic()) {
    const out = [];
    if (L.includes("grow")) Grow.S.hist.forEach((x) => { if (!x.ic) return; const toLabs = Grow.BUYERS[x.buyer].id === "labs"; if ((toLabs && L.includes("proc")) || (!toLabs && L.includes("disp"))) out.push({ day: x.day, from: "grow", to: toLabs ? "proc" : "disp", what: `${Grow.S.batches[x.batch].strain.name} ${x.kind}`, qty: `${x.lb.toFixed(1)} lb`, value: x.rev, cost: x.cogs, ref: Grow.S.batches[x.batch].id }); });
    if (L.includes("proc") && L.includes("disp")) Proc.S.hist.forEach((x) => { if (x.ic) out.push({ day: x.day, from: "proc", to: "disp", what: Proc.SKUS[x.sku].name, qty: `${x.units} units`, value: x.rev, cost: x.cogs, ref: Proc.S.batches[x.batch].id }); });
    return out.sort((a, b) => a.day - b.day);
  }
  function today(L = lic()) {
    const out = [];
    if (L.includes("grow")) Grow.S.manifests.forEach((m) => { if (m.ic) out.push({ t: m.t, from: "grow", to: Grow.BUYERS[m.buyer].id === "labs" ? "proc" : "disp", what: `${Grow.S.batches[m.batch].strain.name} ${m.kind}`, qty: `${m.lb.toFixed(1)} lb`, value: m.rev, ref: m.id, status: m.status }); });
    if (L.includes("proc")) Proc.S.orders.forEach((o) => { if (o.ic) out.push({ t: o.t, from: "proc", to: "disp", what: Proc.SKUS[o.sku].name, qty: `${o.units} units`, value: o.rev, ref: o.id, status: o.status }); });
    return out.sort((a, b) => a.t - b.t);
  }

  // entity P&Ls over the 12 months to yesterday, with transfer prices scaled by m (1 = as booked)
  function compute(m = 1, L = lic()) {
    const E = {}, mon = (k) => new Array(13).fill(0);
    const add = (e, key, d, v) => { E[e][key] += v; const mi = Hx.monthIndex(d); if (mi >= 0 && mi < 13) E[e][key + "M"][mi] += v; };
    L.forEach((k) => { E[k] = { rev: 0, cogs: 0, revM: mon(), cogsM: mon() }; });
    if (E.disp) { const D = Store.S.H.D; for (let d = 0; d < TODAY; d++) { if (inWin(d)) { E.disp.rev += D.rev[d]; E.disp.cogs += D.cogs[d]; } const mi = Hx.monthIndex(d); if (mi < 13) { E.disp.revM[mi] += D.rev[d]; E.disp.cogsM[mi] += D.cogs[d]; } } }
    const tally = (k, hist) => hist.forEach((x) => { const mi = Hx.monthIndex(x.day); if (inWin(x.day)) { E[k].rev += x.rev; E[k].cogs += x.cogs; } if (x.day >= 0 && mi < 13) { E[k].revM[mi] += x.rev; E[k].cogsM[mi] += x.cogs; } });
    if (E.grow) tally("grow", Grow.S.hist); if (E.proc) tally("proc", Proc.S.hist);
    const F = flows(L), ic = { fw: 0, fl: 0, lw: 0 }, icM = mon();
    F.forEach((f) => { const key = f.from === "grow" ? (f.to === "disp" ? "fw" : "fl") : "lw"; if (inWin(f.day)) ic[key] += f.value; const mi = Hx.monthIndex(f.day); if (f.day >= 0 && mi < 13) icM[mi] += f.value; });
    // the transfer-price lever: sellers book m × the transfer, buyers carry m × it in cost (assumed sold within the period)
    const dm = m - 1;
    if (E.grow) E.grow.rev += dm * (ic.fw + ic.fl);
    if (E.disp) E.disp.cogs += dm * (ic.fw + ic.lw);
    if (E.proc) { E.proc.rev += dm * ic.lw; E.proc.cogs += dm * ic.fl; }
    const icTot = (ic.fw + ic.fl + ic.lw) * m;
    const sum = (key) => L.reduce((a, k) => a + E[k][key], 0);
    const cons = { rev: sum("rev") - icTot, cogs: sum("cogs") - icTot };
    cons.gp = cons.rev - cons.cogs;
    const consM = { rev: mon(), gp: mon() };
    for (let i = 0; i < 13; i++) { consM.rev[i] = L.reduce((a, k) => a + E[k].revM[i], 0) - icM[i]; consM.gp[i] = L.reduce((a, k) => a + E[k].revM[i] - E[k].cogsM[i], 0); }
    L.forEach((k) => { E[k].gp = E[k].rev - E[k].cogs; });
    return { E, ic, icTot, cons, consM, icM, L, m };
  }

  // value chain for the house brand over the last 90 days: what it cost to grow/make, the transfer price, the shelf price
  function valueChain(L = lic()) {
    const H = Store.S.H, D = H.D, P = C.PRODUCTS, house = C.BI.bayleaf, from = TODAY - 90, out = [];
    const retail = (pred) => { let rev = 0, g = 0, u = 0; P.filter((p) => p.brand === house && pred(p)).forEach((p) => { for (let d = from; d < TODAY; d++) { const n = D.prodUnits[d * Hx.NP + p.i]; rev += n * C.priceAt(p, d); g += n * p.g; u += n; } }); return { rev, g, u }; };
    if (L.includes("disp") && L.includes("grow")) {
      const r = retail((p) => p.cat === "flower" || p.cat === "preroll"), ic = Grow.S.hist.filter((x) => x.ic && Grow.BUYERS[x.buyer].id === "own" && x.day >= from);
      const g = ic.reduce((a, x) => a + x.lb, 0) * LB, cost = ic.reduce((a, x) => a + x.cogs, 0) / g, tp = ic.reduce((a, x) => a + x.rev, 0) / g, shelf = r.rev / r.g;
      out.push({ key: "flower", title: "Bayleaf Select flower & pre-rolls, per gram", unit: "g", steps: [["Cost to grow (Farms)", cost, "var(--c2)"], ["Farms margin", tp - cost, "color-mix(in srgb, var(--c2) 55%, transparent)"], ["Wellness margin", shelf - tp, "var(--c1)"]], shelf, tp, cost });
    }
    if (L.includes("disp") && L.includes("proc")) {
      const r = retail((p) => p.cat === "edible"), ic = Proc.S.hist.filter((x) => x.ic && x.day >= from), u = ic.reduce((a, x) => a + x.units, 0);
      const cost = ic.reduce((a, x) => a + x.cogs, 0) / u, tp = ic.reduce((a, x) => a + x.rev, 0) / u, shelf = r.rev / r.u;
      out.push({ key: "gummy", title: "Bayleaf gummies 10 × 10 mg, per pack", unit: "pack", steps: [["Cost to make (Labs)", cost, "var(--c4)"], ["Labs margin", tp - cost, "color-mix(in srgb, var(--c4) 55%, transparent)"], ["Wellness margin", shelf - tp, "var(--c1)"]], shelf, tp, cost });
    }
    return out;
  }

  // share of the store's house-brand cost (12 months) supplied by the group's own grower/processor rather than a contract supplier
  function inHouse(L = lic()) {
    let own = 0, all = 0;
    const tally = (hist, contract, pred) => { hist.forEach((x) => { if (x.ic && pred(x) && inWin(x.day)) { own += x.rev; all += x.rev; } }); contract.forEach((w) => { if (inWin(w.day)) all += w.value; }); };
    if (L.includes("disp") && L.includes("grow")) tally(Grow.S.hist, Grow.S.contract || [], (x) => Grow.BUYERS[x.buyer].id === "own");
    if (L.includes("disp") && L.includes("proc")) tally(Proc.S.hist, Proc.S.contract || [], () => true);
    return all ? own / all : NaN;
  }

  /* ---------------------------------------------------------------- combined P&L */
  const G = { m: 1 };
  function renderGroup(view) {
    const L = lic();
    if (L.length < 2) { view.innerHTML = `<div class="card mt"><h3>Combined view needs two licences</h3><p class="small mt">Hold at least two licences on the <a href="#/">Overview</a> to see transfers between them and a combined P&L.</p></div>`; return null; }
    const base = compute(1, L), vc = valueChain(L), F = flows(L).filter((f) => inWin(f.day));
    const houseIn = L.includes("disp") && (L.includes("grow") || L.includes("proc"));
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Business · ${L.map((k) => ENT[k][0]).join(" + ")}</div><h1>Combined P&L</h1><p>Each licence keeps its own books; the group's books take out what the entities sold to each other. Twelve months to Dec 3, 2026, before tax. Intercompany sales are booked at transfer prices close to market; the lever below shows that moving them shifts profit between entities but not for the group.</p></div></div>
      <div class="grid g4">${kpi(ICON.dollar + "Combined revenue", fmt.big(base.cons.rev), `after ${fmt.big(base.icTot)} of intercompany sales eliminated`)}${kpi(ICON.trend + "Combined gross profit", fmt.big(base.cons.gp), `${fmt.pct(base.cons.gp / base.cons.rev)} gross margin`)}${kpi(ICON.truck + "Intercompany shipments", fmt.n(F.length), `${fmt.big(base.icTot)} in 12 months`)}${kpi(ICON.leaf + "House brand made in-house", houseIn ? fmt.pct(inHouse(L)) : "—", houseIn ? `${L.includes("grow") ? "flower from Farms" : ""}${L.includes("grow") && L.includes("proc") ? ", " : ""}${L.includes("proc") ? "gummies from Labs" : ""}` : "needs the dispensary plus a supplier licence")}</div>
      <div class="card mt"><div class="card-h"><h3>Profit and loss, 12 months</h3><span class="small muted">gross profit; operating costs and tax not modelled</span></div><div class="table-wrap" id="gpT"></div></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr)"><div class="card"><div class="card-h"><h3>Gross profit by entity, by month</h3><span class="small muted">at booked transfer prices · line: combined revenue</span></div>${canvasBox("gpM")}</div>
        <div class="card"><h3>Transfer prices</h3><p class="small muted mt">Scale every intercompany price. Entity profits move; the group's doesn't.</p><div class="mt">${slider("gpTP", "Transfer price vs booked", 60, 140, 5, G.m * 100, (v) => v + "%")}</div>${canvasBox("gpL", "short")}<p class="small muted mt" id="gpLtxt"></p></div></div>
      ${vc.length ? `<div class="grid g${vc.length} mt">${vc.map((v) => `<div class="card"><div class="card-h"><h3>${esc(v.title)}</h3><span class="small muted">last 90 days</span></div><div class="vchain">${v.steps.map(([l, x, col]) => `<div class="vc-seg" style="flex:${Math.max(0.02, x)};background:${col}" title="${esc(l)}: ${fmt.usd(x, 2)}"></div>`).join("")}</div>
        <div class="grid g3 mt" style="gap:6px">${v.steps.map(([l, x, col]) => `<div><div class="small muted"><i class="sw" style="background:${col}"></i> ${esc(l)}</div><b>${fmt.usd(x, 2)}</b> <span class="small muted">${fmt.pct(x / v.shelf)}</span></div>`).join("")}</div>
        <p class="small mt">Shelf price ${fmt.usd(v.shelf, 2)} a ${v.unit}; transfer price ${fmt.usd(v.tp, 2)}. The group keeps ${fmt.usd(v.shelf - v.cost, 2)} a ${v.unit} (${fmt.pct(1 - v.cost / v.shelf)}) where a stand-alone store would keep ${fmt.usd(v.shelf - v.tp, 2)} (${fmt.pct(1 - v.tp / v.shelf)}).</p></div>`).join("")}</div>` : ""}
      <div class="callout small mt">How this is simplified: intercompany shipments match what the store sold that week at the store's recorded cost, so the buyer's purchases equal the seller's sales and eliminate cleanly; profit on intercompany goods still in the buyer's inventory at period end isn't deferred; the lab's trim from Farms is treated as consumed in the period. Taxes, including the federal limit on deducting cannabis business expenses, aren't modelled. Not accounting or tax advice.</div>`;
    const table = (r) => {
      const cols = r.L.map((k) => ENT[k][0]), cell = (v) => `<td class="r">${fmt.usd(v)}</td>`;
      const row = (label, f, elim, cons, bold) => `<tr${bold ? ' class="tot"' : ""}><td>${label}</td>${r.L.map((k) => cell(f(r.E[k]))).join("")}<td class="r neg">${elim == null ? "" : fmt.usd(elim)}</td><td class="r"><b>${fmt.usd(cons)}</b></td></tr>`;
      $("#gpT").innerHTML = `<table class="pl"><thead><tr><th></th>${cols.map((c) => `<th class="r">${c}</th>`).join("")}<th class="r">Eliminations</th><th class="r">Combined</th></tr></thead><tbody>
        ${row("Revenue", (e) => e.rev, -r.icTot, r.cons.rev)}${row("Cost of goods", (e) => e.cogs, -r.icTot, r.cons.cogs)}${row("Gross profit", (e) => e.gp, 0, r.cons.gp, true)}
        <tr><td class="small muted">Gross margin</td>${r.L.map((k) => `<td class="r small muted">${fmt.pct(r.E[k].gp / r.E[k].rev)}</td>`).join("")}<td></td><td class="r small muted">${fmt.pct(r.cons.gp / r.cons.rev)}</td></tr></tbody></table>
        <div class="small muted mt">Eliminated: ${[["fw", "Farms → Wellness (house flower)"], ["fl", "Farms → Labs (trim)"], ["lw", "Labs → Wellness (house gummies)"]].filter(([k]) => r.ic[k]).map(([k, l]) => `${l} ${fmt.usd(r.ic[k] * r.m)}`).join(" · ") || "none"}.</div>`;
    };
    table(base);
    chart("gpM", { type: "bar", stacked: base.L.map((k) => ({ name: ENT[k][0], y: base.E[k].revM.map((v, i) => v - base.E[k].cogsM[i]), color: ENT[k][2] })), series: [{ name: "Combined revenue", y: base.consM.rev, color: "var(--fg)", dash: true, width: 1.4 }], xLabel: (i) => months[i], yFmt: (v) => fmt.big(v) });
    let lch = null;
    const lever = () => {
      const r = compute(G.m, L); table(r);
      const spec = { type: "bar", horizontal: true, bars: { labels: L.map((k) => ENT[k][0]).concat(["Combined"]), values: L.map((k) => r.E[k].gp).concat([r.cons.gp]), colors: L.map((k) => ENT[k][2]).concat(["var(--fg)"]) }, yFmt: (v) => fmt.big(v), animate: false };
      if (lch) lch.update(spec); else lch = chart("gpL", spec);
      const moved = L.map((k) => [k, r.E[k].gp - base.E[k].gp]).filter((x) => Math.abs(x[1]) > 1);
      $("#gpLtxt").innerHTML = G.m === 1 ? "At booked prices." : `${moved.map(([k, v]) => `${ENT[k][0]} ${fmt.signedBig(v)}`).join(", ")}; combined ${fmt.signedBig(r.cons.gp - base.cons.gp)}.`;
    };
    onSlider("gpTP", (v) => { G.m = v / 100; lever(); }, (v) => v + "%");
    lever();
    return null;
  }

  /* ---------------------------------------------------------------- transfers */
  function renderTransfers(view) {
    const L = lic();
    if (L.length < 2) { view.innerHTML = `<div class="card mt"><h3>No intercompany transfers</h3><p class="small mt">Hold at least two licences on the <a href="#/">Overview</a>.</p></div>`; return null; }
    const F = flows(L), byM = { fw: new Array(13).fill(0), fl: new Array(13).fill(0), lw: new Array(13).fill(0) };
    F.forEach((f) => { const mi = Hx.monthIndex(f.day), k = f.from === "grow" ? (f.to === "disp" ? "fw" : "fl") : "lw"; if (f.day >= 0 && mi < 13) byM[k][mi] += f.value; });
    const lanes = [["fw", "Farms → Wellness", "var(--c2)"], ["fl", "Farms → Labs", "var(--c3)"], ["lw", "Labs → Wellness", "var(--c4)"]].filter(([k]) => byM[k].some((v) => v));
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Business</div><h1>Intercompany transfers</h1><p>Everything the group's licences shipped to each other, each on its own seed-to-sale manifest like any other transfer. These are real sales in each entity's books and are eliminated in the combined P&L.</p></div></div>
      <div class="card" id="trToday"></div>
      <div class="card mt"><div class="card-h"><h3>Intercompany value by month</h3></div>${canvasBox("trM")}</div>
      <div class="card mt"><div class="card-h"><h3>Ledger</h3><span class="small muted">most recent first · ${fmt.n(F.length)} shipments since Nov 2025</span></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>From</th><th>To</th><th>Product</th><th class="r">Quantity</th><th class="r">Transfer value</th><th class="r">Seller's cost</th><th class="r">Seller's margin</th><th>Lot</th></tr></thead><tbody>${F.slice().reverse().slice(0, 80).map((f) => `<tr><td>${C.dateOf(f.day).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })}</td><td>${ENT[f.from][0]}</td><td>${ENT[f.to][0]}</td><td>${esc(f.what)}</td><td class="r">${f.qty}</td><td class="r">${fmt.usd(f.value)}</td><td class="r">${fmt.usd(f.cost)}</td><td class="r">${fmt.pct(1 - f.cost / f.value)}</td><td class="mono small nowrap">${f.ref}</td></tr>`).join("")}</tbody></table></div></div>`;
    chart("trM", { type: "bar", stacked: lanes.map(([k, l, c]) => ({ name: l, y: byM[k], color: c })), xLabel: (i) => months[i], yFmt: (v) => fmt.big(v) });
    const refresh = () => { const el = $("#trToday"); if (!el) return; const T = today(L);
      el.innerHTML = `<div class="card-h"><h3>Today</h3><span class="small muted">live</span></div>${T.map((x) => `<div class="inv"><div class="row"><b class="mono">${x.ref}</b>&nbsp;${ENT[x.from][0]} → ${ENT[x.to][0]}<span class="spacer"></span>${chip(x.status, x.status === "received" ? "ok" : "info")}</div><div class="small muted">${x.qty} ${esc(x.what)} · ${fmt.usd(x.value)} · left ${fmt.clock(new Date(Grow.START.getTime() + x.t * 60000))}</div></div>`).join("") || `<div class="empty small">None yet today. ${L.includes("grow") && L.includes("disp") ? "Farms ships house flower to Wellness at 14:30" : ""}${L.includes("grow") && L.includes("proc") ? "; trim to Labs at 16:00" : ""}${L.includes("proc") && L.includes("disp") ? "; Labs ships gummies to Wellness at 15:30" : ""}.</div>`}`; };
    refresh();
    return refresh;
  }

  window.Group = { flows, today, compute, valueChain, inHouse, renderGroup, renderTransfers };
})();
