/* labs-pages.js — Selvedge's four commerce demos: size recommender, markdown depth, customer value, retail launch */
(function (root) {
  "use strict";
  const K = root.Kit, LB = root.Labs, D = root.LB_DATA;
  const { $, $$, esc, fmt, kpi, chip, chart, canvasBox, ICON } = K;
  const RS = "https://research.stellargrove.com/ops/";
  const head = (n, eyebrow, title, text, slug) => `<div class="page-head"><div><div class="eyebrow">Case study ${n} · ${eyebrow}</div><h1>${title}</h1><p>${text}</p></div>
    <div class="row"><a class="btn" href="#/case/${n}">The case study →</a><a class="btn" href="${RS}${slug}/" target="_blank" rel="noopener">Research</a></div></div>`;
  const foot = (who) => `<div class="callout small mt">Simulated: ${who} fictional. The model is ported from Stellar Grove research and checked against it.</div>`;

  /* ---------------------------------------------------------------------------------------------- size recommender (#7) */
  const SZS = { n: D.size.reference.pairs.length, fit: 1, size: 34 };
  function renderSize(view) {
    const S = LB.Size, C = S.C, R = D.size.reference;
    view.innerHTML = head("7", "size recommender", "Which size in the other fit?", `Four jean fits are cut differently. Customers trying a new fit usually order the size they wear in another one, and a lot of those come back. The recommender learns how each fit runs from customers who kept pairs in two fits, then turns “you wear 34 in Straight” into a size in every other cut.`, "size_fit")
      + `<div class="grid g4" id="szK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(300px,1fr) minmax(0,1.4fr);align-items:start">
        <div class="card"><div class="card-h"><h3>Try it</h3><span class="small muted">what a product page would say</span></div>
          <div class="co-lab">I wear</div><div class="co-opts sm" id="szSizes">${[...Array(C.SIZES[1] - C.SIZES[0] + 1).keys()].map((k) => `<button data-s="${C.SIZES[0] + k}">${C.SIZES[0] + k}</button>`).join("")}</div>
          <div class="co-lab">in</div><div class="co-opts" id="szFits">${C.FITS.map((f, i) => `<button data-f="${i}">${f}</button>`).join("")}</div>
          <div id="szRec" class="mt"></div></div>
        <div class="stack"><div class="card"><div class="card-h"><div><h3>How each fit runs</h3><p>Inches over (+) or under (−) the label, relative to Straight</p></div></div>${canvasBox("szO", "short")}</div>
          <div class="card">${K.slider("szN", "Kept pairs of history", 0, R.pairs.length, 10, SZS.n, (v) => fmt.n(v))}<p class="small muted">Fewer pairs, less learned: with none, the recommender just repeats the label.</p></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>First pair kept, by target fit</h3><p>Same label vs recommended size, ${fmt.n(R.test.length)} new-fit orders</p></div></div>${canvasBox("szB", "short")}</div>
        <div class="card"><div class="card-h"><div><h3>How much history it needs</h3><p>Keep rate vs kept pairs used</p></div></div>${canvasBox("szL", "short")}</div></div>` + foot("Kennebec Works and its customers are");
    const curve = D.size.results.curve;
    chart("szL", { type: "line", n: curve.length, xLabel: (i) => fmt.n(curve[i][0]), yFmt: (v) => v.toFixed(0) + "%", yMin: 0, yMax: 100, series: [{ name: "Recommended", y: curve.map((c) => c[1] * 100), color: "var(--c1)", dots: true }],
      hlines: [{ y: D.size.results.eval.same * 100, label: "same label", color: "var(--c5)" }, { y: D.size.results.eval.best * 100, label: "best possible", color: "var(--muted-fg)" }] });
    let cO = null, cB = null;
    const draw = () => {
      const off = S.estimate(R.pairs, SZS.n), ev = S.evaluate(R.test, off), cut = ev.same < 1 ? 1 - (1 - ev.rec) / (1 - ev.same) : 0;
      $("#szK").innerHTML = kpi(ICON.x + "Same label kept", fmt.pct(ev.same), "ordering the usual size") + kpi(ICON.check + "Recommended size kept", fmt.pct(ev.rec), `best possible ${fmt.pct(ev.best)}`)
        + kpi(ICON.trend + "Fit returns cut", fmt.pct(cut), "on cross-fit orders") + kpi(ICON.dollar + "Per 1,000 orders", fmt.n((ev.rec - ev.same) * 1000) + " returns", `$${fmt.n((ev.rec - ev.same) * 1000 * C.RET_COST)} handling saved`);
      const so = { type: "bar", bars: { labels: C.FITS, values: off, colors: C.FITS.map(() => "var(--c1)"), name: "Learned" }, xLabel: (i) => C.FITS[i], yFmt: (v) => (v > 0 ? "+" : "") + v.toFixed(1) + " in", animate: false };
      if (cO) cO.update(so); else cO = chart("szO", so);
      const sb = { type: "bar", stacked: [{ name: "Same label", y: ev.by_fit.map((b) => b[1] * 100), color: "var(--c5)" }, { name: "Recommended (extra)", y: ev.by_fit.map((b) => Math.max(0, b[2] - b[1]) * 100), color: "var(--c1)" }],
        n: C.FITS.length, xLabel: (i) => C.FITS[i], yFmt: (v) => v.toFixed(0) + "%", animate: false };
      if (cB) cB.update(sb); else cB = chart("szB", sb);
      $$("#szSizes button").forEach((b) => b.classList.toggle("on", Number(b.dataset.s) === SZS.size));
      $$("#szFits button").forEach((b) => b.classList.toggle("on", Number(b.dataset.f) === SZS.fit));
      $("#szRec").innerHTML = `<table><tbody>${C.FITS.map((f, i) => { if (i === SZS.fit) return ""; const r = S.recommend(off, SZS.fit, SZS.size, i);
        return `<tr><td><b>${f}</b></td><td class="num"><span class="case-v">${r}</span></td><td class="small muted">${r === SZS.size ? "same as your " + C.FITS[SZS.fit] : r < SZS.size ? `size down: ${f} runs ${Math.abs(off[i] - off[SZS.fit]).toFixed(1)} in bigger` : `size up: ${f} runs ${Math.abs(off[i] - off[SZS.fit]).toFixed(1)} in smaller`}</td></tr>`; }).join("")}</tbody></table>`;
    };
    $("#szSizes").onclick = (e) => { const b = e.target.closest("button"); if (b) { SZS.size = Number(b.dataset.s); draw(); } };
    $("#szFits").onclick = (e) => { const b = e.target.closest("button"); if (b) { SZS.fit = Number(b.dataset.f); draw(); } };
    K.onSlider("szN", (v) => { SZS.n = v; draw(); }, (v) => fmt.n(v));
    draw();
    return null;
  }

  /* ---------------------------------------------------------------------------------------------- markdown depth (#3) */
  const MDS = { sel: 0, k: null };
  function renderMarkdown(view) {
    const M = LB.Markdown, C = M.C, R = D.markdown.reference;
    if (MDS.k == null) MDS.k = C.SHRINK_K;
    view.innerHTML = head("3", "markdown depth", "How deep to discount?", `Forty aged styles have ${C.H} weeks to clear before what's left is liquidated at ${fmt.pct(C.SALVAGE)} of price. Today each gets a 15%, 40% or 50% tag by how much stock it holds. The optimiser estimates each style's price sensitivity from its own past promotions and picks the depth that recovers the most.`, "markdown_depth")
      + `<div class="grid g4" id="mdK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:start"><div class="card"><div class="card-h"><div><h3>Styles</h3><p>Click a style to see its curve</p></div></div><div style="max-height:520px;overflow:auto"><table id="mdT"></table></div></div>
        <div class="stack"><div class="card"><div class="card-h"><div><h3 id="mdST">Revenue by discount</h3><p>Expected revenue plus salvage, estimated vs true</p></div></div>${canvasBox("mdC")}</div>
          <div class="card">${K.slider("mdK2", "Shrinkage toward the pooled slope (pseudo-weeks)", 0, 30, 1, MDS.k, (v) => v)}<p class="small muted">More shrinkage trusts the pooled elasticity over each style's own eight weeks.</p></div></div></div>` + foot("Kennebec Works and its styles are");
    let cc = null;
    const draw = () => {
      const keep = C.SHRINK_K; C.SHRINK_K = MDS.k; const ev = M.evaluate(R.skus, R.hist); C.SHRINK_K = keep;
      const t = ev.tot, gain = t.model - t.tag;
      $("#mdK").innerHTML = kpi(ICON.dollar + "Recovered, tag tiers", fmt.big(t.tag), `${fmt.n(t.units_tag)} of ${fmt.n(t.stock)} units sold`) + kpi(ICON.check + "Recovered, optimiser", fmt.big(t.model), `${fmt.n(t.units_model)} units sold`)
        + kpi(ICON.trend + "Gain", fmt.signedBig(gain), fmt.pct(gain / t.tag, 1) + " more") + kpi(ICON.spark + "Of the gap to perfect knowledge", fmt.pct(t.oracle > t.tag ? gain / (t.oracle - t.tag) : 1), `oracle ${fmt.big(t.oracle)}`);
      $("#mdT").innerHTML = `<thead><tr><th>Style</th><th class="num">Price</th><th class="num">Stock</th><th class="num">Tag</th><th class="num">Optimiser</th><th class="num">Best</th><th class="num">Gain</th></tr></thead><tbody>${ev.rows.map((r) => { const s = R.skus[r[0]];
        return `<tr data-i="${r[0]}" class="${r[0] === MDS.sel ? "hl" : ""}" style="cursor:pointer"><td>${esc(C.CATS[s[0]][0])} #${r[0] + 1}</td><td class="num">$${s[1]}</td><td class="num">${fmt.n(s[2])}</td><td class="num">${fmt.pct(r[1])}</td><td class="num"><b>${fmt.pct(r[2])}</b></td><td class="num muted">${fmt.pct(r[3])}</td><td class="num">${fmt.signedBig(r[5] - r[4])}</td></tr>`; }).join("")}</tbody>`;
      const i = MDS.sel, s = R.skus[i], r = ev.rows[i];
      $("#mdST").textContent = `${C.CATS[s[0]][0]} #${i + 1} · elasticity ${r[7].toFixed(2)} estimated, ${s[4].toFixed(2)} true`;
      const g = C.GRID, est = g.map((d) => M.outcome(s[1], s[2], Math.exp(ev.a[i]) * Math.pow(1 - d, ev.b[i]), d)[0]), tru = g.map((d) => M.outcome(s[1], s[2], M.trueQ(s, d), d)[0]);
      const spec = { type: "line", n: g.length, xLabel: (k) => fmt.pct(g[k]), yFmt: (v) => fmt.big(v), series: [{ name: "Estimated", y: est, color: "var(--c1)", dots: true }, { name: "True", y: tru, color: "var(--muted-fg)", dash: [4, 4] }],
        vlines: [{ x: g.findIndex((d) => Math.abs(d - r[1]) < 1e-9), label: "tag", color: "var(--c5)" }, { x: g.findIndex((d) => Math.abs(d - r[2]) < 1e-9), label: "optimiser", color: "var(--c1)" }], animate: false };
      if (cc) cc.update(spec); else cc = chart("mdC", spec);
    };
    $("#mdT").onclick = (e) => { const tr = e.target.closest("tr[data-i]"); if (tr) { MDS.sel = Number(tr.dataset.i); draw(); } };
    K.onSlider("mdK2", (v) => { MDS.k = v; draw(); });
    draw();
    return null;
  }

  /* ---------------------------------------------------------------------------------------------- customer value (#2) */
  const CVS = { row: 0, cust: 0 };
  function renderClv(view) {
    const V = LB.Clv, C = V.C, R = D.clv.reference, P = V.transitions(R.cust), camp = V.campaign(R.cust, P), pr = V.predict(R.cust, P);
    const per = (k) => [pr.by[k][2] / pr.by[k][4], pr.by[k][3] / pr.by[k][4]];
    view.innerHTML = head("2", "lifetime value & next product", "Who buys what next?", `${fmt.n(R.cust.length)} customers entering through six categories, ${fmt.pct(R.cust.filter((c) => c[0] === 1).length / R.cust.length)} of them from a viral moment. From year-one histories the model learns which category each customer is likely to buy next and what they're worth, then checks itself against year two.`, "clv_next")
      + `<div class="grid g4">${kpi(ICON.spark + "Targeted email", "$" + fmt.n(camp.target_rev - camp.holdout_rev), "incremental revenue per 1,000 vs holdout")}${kpi(ICON.list + "Best-seller blast", "$" + fmt.n(camp.blanket_rev - camp.holdout_rev), `everyone gets ${C.CATS[camp.best]}`)}${kpi(ICON.users + "Core customer", "$" + fmt.n(per("core")[0]), `predicted year two · actual $${fmt.n(per("core")[1])}`)}${kpi(ICON.fire + "Viral-moment customer", "$" + fmt.n(per("viral")[0]), `predicted · actual $${fmt.n(per("viral")[1])}`, "alert")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>What they buy next</h3><p>Estimated chance of the next category (%), by last purchase. Click a row.</p></div></div><div id="cvM"></div><p class="small mt" id="cvN"></p></div>
        <div class="card"><div class="card-h"><div><h3>One customer</h3><p>Year-one history, the model's read, and what happened</p></div><button class="btn small" id="cvNext">Another customer</button></div><div id="cvC"></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Value by how they arrived</h3><p>Year-two value per customer, predicted vs actual</p></div></div>${canvasBox("cvV", "short")}</div>
        <div class="card"><div class="card-h"><div><h3>Campaign per 1,000 customers</h3><p>Expected revenue the month of the email</p></div></div>${canvasBox("cvR", "short")}</div></div>` + foot("Kennebec Works and its customers are");
    chart("cvV", { type: "bar", bars: { labels: ["Core · predicted", "Core · actual", "Viral · predicted", "Viral · actual"], values: [per("core")[0], per("core")[1], per("viral")[0], per("viral")[1]], colors: ["var(--c1)", "var(--c4)", "var(--c5)", "var(--c4)"], name: "$" }, xLabel: (i) => ["Core · predicted", "Core · actual", "Viral · predicted", "Viral · actual"][i], yFmt: (v) => "$" + fmt.n(v) });
    chart("cvR", { type: "bar", bars: { labels: ["Holdout", "Best-seller", "Targeted"], values: [camp.holdout_rev, camp.blanket_rev, camp.target_rev], colors: ["var(--c4)", "var(--c5)", "var(--c1)"], name: "$" }, xLabel: (i) => ["Holdout (no email)", "Best-seller email", "Targeted email"][i], yFmt: (v) => "$" + fmt.n(v) });
    const draw = () => {
      const mx = 0.45;
      $("#cvM").innerHTML = `<table class="heat sm"><thead><tr><th></th>${C.CATS.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${P.map((row, i) => `<tr data-r="${i}" style="cursor:pointer" class="${i === CVS.row ? "hl" : ""}"><th>${C.CATS[i]}</th>${row.map((v, j) => `<td style="background:${K.withAlpha("#2f5d8a", 0.06 + 0.85 * Math.min(1, v / mx))};${v / mx > 0.55 ? "color:#fff" : ""};${j === V.argmax(row) ? "outline:2px solid var(--gold)" : ""}">${(v * 100).toFixed(0)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      const row = P[CVS.row], nb = V.argmax(row);
      $("#cvN").innerHTML = `After <b>${C.CATS[CVS.row]}</b>, the next-best offer is <b>${C.CATS[nb]}</b> (${fmt.pct(row[nb])}); the best-seller email would send <b>${C.CATS[camp.best]}</b> (${fmt.pct(row[camp.best])}).`;
      const cu = R.cust[CVS.cust], last = cu[2][cu[2].length - 1], off = V.argmax(P[last]);
      $("#cvC").innerHTML = `<div class="row">${chip(cu[0] ? "Viral-moment cohort" : "Core community", cu[0] ? "warn" : "ok")}<span class="small muted">${cu[1]} months of history</span></div>
        <div class="trace-row mt">${cu[2].map((k, i) => `<div class="tr-step"><b>${C.CATS[k]}</b><span>${i ? "repeat " + i : "first order"}</span><span>$${C.PRICE[k]}</span></div>`).join("")}</div>
        <table class="mt"><tbody><tr><td>Next-best offer</td><td class="num"><b>${C.CATS[off]}</b></td></tr><tr><td>Predicted purchases, year two</td><td class="num">${(pr.lam[CVS.cust] * 12).toFixed(1)}</td></tr><tr><td>Actual purchases, year two</td><td class="num">${cu[3]}</td></tr><tr><td>Actual revenue, year two</td><td class="num">$${fmt.n(cu[4])}</td></tr></tbody></table>`;
    };
    $("#cvM").onclick = (e) => { const tr = e.target.closest("tr[data-r]"); if (tr) { CVS.row = Number(tr.dataset.r); draw(); } };
    $("#cvNext").onclick = () => { CVS.cust = (CVS.cust * 7919 + 17) % R.cust.length; draw(); };
    draw();
    return null;
  }

  /* ---------------------------------------------------------------------------------------------- retail launch (J1) */
  const RTS = { item: 4, safety: null };
  function renderRetail(view) {
    const T = LB.Retail, C = T.C, R = D.retail.reference;
    if (RTS.safety == null) RTS.safety = C.SAFETY;
    view.innerHTML = head("J1", "sister brand · retail launch", "Forecasting a big-box launch", `The sister nutrition brand launches ${C.ITEMS.length} items in ${fmt.n(C.STORES)} stores: shakes it already sells elsewhere, two retail-only pack sizes with no history, and a ten-week seasonal flavour. The co-packer takes orders every ${C.REVIEW} weeks with ${C.LEAD} weeks' lead time. Run-rate ordering against analogue-plus-update forecasting.`, "retail_forecast")
      + `<div class="grid g4" id="rtK"></div>
      <div class="card mt"><div class="row"><span class="small muted">Item</span><div class="co-opts" id="rtI">${C.ITEMS.map((it, i) => `<button data-i="${i}">${esc(it[0])}</button>`).join("")}</div></div>
        <div class="row mt">${K.slider("rtS", "Safety stock on top of forecast", 0, 1, 0.05, RTS.safety, (v) => fmt.pct(v))}</div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3 id="rtT">Demand and forecasts</h3><p>Units a week</p></div></div>${canvasBox("rtC")}</div>
        <div class="card"><div class="card-h"><div><h3>By item</h3><p>Forecast error and fill rate</p></div></div><table id="rtTab"></table></div></div>` + foot("the sister brand and its retailer are");
    let cc = null;
    const draw = () => {
      const keep = C.SAFETY; C.SAFETY = RTS.safety; const ev = T.evaluate(R.demand), r0 = T.run(RTS.item, "run", R.demand[RTS.item]), r1 = T.run(RTS.item, "model", R.demand[RTS.item]); C.SAFETY = keep;
      const a = ev.run, b = ev.model;
      $("#rtK").innerHTML = kpi(ICON.trend + "Forecast error", `${fmt.pct(a.wape)} → ${fmt.pct(b.wape)}`, "run-rate → model") + kpi(ICON.check + "Fill rate", `${fmt.pct(a.fill, 1)} → ${fmt.pct(b.fill, 1)}`, "share of demand served")
        + kpi(ICON.box + "Seasonal write-off", `${fmt.big(a.writeoff)} → ${fmt.big(b.writeoff)}`, "left when it leaves the shelf") + kpi(ICON.dollar + "Cost of misses", `${fmt.big(a.cost)} → ${fmt.big(b.cost)}`, "lost margin + carrying + write-off, 26 weeks");
      $$("#rtI button").forEach((x) => x.classList.toggle("on", Number(x.dataset.i) === RTS.item));
      const kinds = ["existing", "new pack, no history", "seasonal"];
      $("#rtT").textContent = `${C.ITEMS[RTS.item][0]} · ${kinds[C.ITEMS[RTS.item][1]]}`;
      const spec = { type: "line", n: C.WEEKS, xLabel: (i) => "Wk " + (i + 1), yFmt: (v) => fmt.n(v), series: [{ name: "Demand", y: R.demand[RTS.item], color: "var(--muted-fg)", area: true },
        { name: "Run-rate", y: r0.fc, color: "var(--c5)", dash: [4, 4] }, { name: "Model", y: r1.fc, color: "var(--c1)" }, { name: "Sold (model)", y: r1.sales, color: "var(--c3)" }], animate: false };
      if (cc) cc.update(spec); else cc = chart("rtC", spec);
      $("#rtTab").innerHTML = `<thead><tr><th>Item</th><th class="num">Error, run-rate</th><th class="num">Error, model</th><th class="num">Fill, run-rate</th><th class="num">Fill, model</th></tr></thead><tbody>${C.ITEMS.map((it, i) => `<tr class="${i === RTS.item ? "hl" : ""}"><td class="small">${esc(it[0])}</td><td class="num">${fmt.pct(a.items[i][1])}</td><td class="num"><b>${fmt.pct(b.items[i][1])}</b></td><td class="num">${fmt.pct(a.items[i][0])}</td><td class="num"><b>${fmt.pct(b.items[i][0])}</b></td></tr>`).join("")}</tbody>`;
    };
    $("#rtI").onclick = (e) => { const x = e.target.closest("button"); if (x) { RTS.item = Number(x.dataset.i); draw(); } };
    K.onSlider("rtS", (v) => { RTS.safety = v; draw(); }, (v) => fmt.pct(v));
    draw();
    return null;
  }

  root.LabPages = { renderSize, renderMarkdown, renderClv, renderRetail };
})(window);
