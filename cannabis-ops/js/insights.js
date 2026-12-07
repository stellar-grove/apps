/* insights.js — Cannabis Ops, dispensary insights: Customers (loyalty history, segments, cohorts, a drawer per member), Brands (13 months of
   revenue, margin, price per gram and share by brand) and Forecast (revenue and COGS with ranges, backtest, scenarios). */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, drawer, slider, onSlider } = Kit;
  const C = Catalog, Hx = History, NB = Hx.NB, NC = Hx.NC;
  const S = () => Store.S;
  const MONTH_LABELS = Hx.MONTHS.slice(0, 13).map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) + (d.getUTCMonth() === 0 || d.getUTCMonth() === 10 ? " ’" + String(d.getUTCFullYear()).slice(2) : ""));
  const mLabel = (i) => MONTH_LABELS[i];
  const sumRange = (a, s, e) => { let x = 0; for (let i = s; i < e; i++) x += a[i]; return x; };
  const dayLabel = (d) => d === C.TODAY ? "today" : fmt.date(C.dateOf(d));

  /* ====================================================================== customers */
  const CU = { q: "", seg: "all", sort: "spend", page: 0 };
  function custRows() {
    const H = S().H, X = H.C, rows = [];
    for (let i = 0; i < H.cust.length; i++) { if (!X.visits[i]) continue; const sg = Hx.segment(H, i, C.TODAY); rows.push({ i, c: H.cust[i], seg: sg, spend: X.spend[i], visits: X.visits[i], last: X.last[i] }); }
    return rows;
  }
  function favBrand(i) { const X = S().H.C; let b = 0; for (let k = 1; k < NB; k++) if (X.bSpend[i * NB + k] > X.bSpend[i * NB + b]) b = k; return b; }
  function renderCustomers(view, segs) {
    const H = S().H, X = H.C, D = H.D, rows = custRows();
    const counts = {}; rows.forEach((r) => { counts[r.seg] = (counts[r.seg] || 0) + 1; });
    const active = rows.filter((r) => ["new", "regular", "monthly", "occasional"].includes(r.seg)).length;
    const memShare = sumRange(D.memRev, C.TODAY - 28, C.TODAY) / sumRange(D.rev, C.TODAY - 28, C.TODAY);
    const newMem = sumRange(D.newMem, C.TODAY - 30, C.TODAY);
    const co = Hx.cohorts(H), m1 = co.filter((r) => r.size && isFinite(r.ret[1])).map((r) => r.ret[1]), ret1 = m1.reduce((a, b) => a + b, 0) / m1.length;
    const actRows = rows.filter((r) => r.last >= C.TODAY - 90), visitsPerMo = actRows.reduce((s, r) => s + X.v90[r.i], 0) / actRows.length / 3;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Insights · loyalty program</div><h1>Customers</h1><p>Every loyalty member's purchase history since November 2025: visits, spend, brands, and how close they come to the daily limit. Guests without an account aren't tracked. All customers are fictional.</p></div></div>
      <div class="grid g4">${kpi(ICON.users + "Active members", fmt.n(active), "visited in the last 90 days")}${kpi(ICON.user + "New members", fmt.n(newMem), "signed up in the last 30 days")}${kpi(ICON.dollar + "Member share of revenue", fmt.pct(memShare), "last 4 weeks; the rest is guests")}${kpi(ICON.trend + "Came back next month", fmt.pct(ret1), `of new members, on average · ${fmt.n(visitsPerMo, 1)} visits a month per active member`)}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Segments</h3><span class="small muted">by visits in the last 90 days</span></div>${canvasBox("cuSeg")}</div>
        <div class="card"><div class="card-h"><h3>Retention by signup month</h3><span class="small muted">share of each month's new members who bought again N months later</span></div><div class="table-wrap" id="cuCo"></div></div></div>
      <div class="card mt" id="cuTable"><div class="row mb" style="flex-wrap:wrap;gap:8px"><input class="input" id="cuQ" placeholder="Search name or member ID" value="${esc(CU.q)}" style="min-width:220px">${seg("cuSeg2", [["all", "All"]].concat(Object.keys(Hx.SEGMENTS).map((k) => [k, Hx.SEGMENTS[k][0].split(" (")[0]])), CU.seg)}<span class="spacer"></span>${seg("cuSort", [["spend", "Top spend"], ["visits", "Most visits"], ["last", "Most recent"]], CU.sort)}</div>
        <div class="table-wrap"><table><thead><tr><th>Member</th><th>Segment</th><th class="r">Member since</th><th class="r">Visits</th><th class="r">Spend</th><th class="r">Avg basket</th><th>Favorite brand</th><th class="r">Last visit</th></tr></thead><tbody id="cuRows"></tbody></table></div><div class="row mt small muted" id="cuMore"></div></div>`;
    const sk = Object.keys(Hx.SEGMENTS);
    chart("cuSeg", { type: "bar", horizontal: true, bars: { labels: sk.map((k) => Hx.SEGMENTS[k][0].split(" (")[0]), values: sk.map((k) => counts[k] || 0), colors: sk.map((k) => Hx.SEGMENTS[k][1]) }, yFmt: (v) => fmt.n(v) });
    const heat = (v) => isFinite(v) ? `background:color-mix(in srgb, var(--brand) ${Math.round(v * 85)}%, transparent);color:${v > 0.55 ? "#fff" : "inherit"}` : "";
    $("#cuCo").innerHTML = `<table class="heat"><thead><tr><th>Joined</th><th class="r">Members</th>${[...Array(7)].map((_, k) => `<th class="r">${k === 0 ? "M0" : "+" + k}</th>`).join("")}</tr></thead><tbody>${co.filter((r) => r.size).map((r) => `<tr><td>${r.month.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", year: "2-digit" })}</td><td class="r">${r.size}</td>${[...Array(7)].map((_, k) => `<td class="r" style="${heat(r.ret[k])}">${isFinite(r.ret[k]) ? fmt.pct(r.ret[k]) : ""}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="small muted mt">M0 is the signup month, so it's always 100%. The most recent cohorts have fewer months to show.</p>`;
    const table = () => {
      const q = CU.q.trim().toLowerCase();
      let r = rows.filter((x) => (CU.seg === "all" || x.seg === CU.seg) && (!q || x.c.name.toLowerCase().includes(q) || x.c.id.toLowerCase().includes(q)));
      r.sort((a, b) => b[CU.sort] - a[CU.sort]);
      const shown = r.slice(0, 40 * (CU.page + 1));
      $("#cuRows").innerHTML = shown.map((x) => { const fb = favBrand(x.i); return `<tr class="click" data-c="${x.i}"><td><b>${esc(x.c.name)}</b> <span class="small muted mono">${x.c.id}</span></td><td>${chip(Hx.SEGMENTS[x.seg][0].split(" (")[0], x.seg === "lapsed" ? "crit" : x.seg === "lapsing" ? "warn" : x.seg === "regular" ? "ok" : "")}</td><td class="r small">${fmt.date(C.dateOf(Math.max(x.c.joined, -900)))}</td><td class="r">${x.visits}</td><td class="r">${fmt.usd(x.spend)}</td><td class="r">${fmt.usd(x.spend / x.visits, 2)}</td><td class="small"><i class="sw" style="background:${C.BRANDS[fb].color}"></i> ${esc(C.BRANDS[fb].name)}</td><td class="r small">${x.last === C.TODAY ? "today" : fmt.ago((C.TODAY - x.last) * 1440)}</td></tr>`; }).join("") || '<tr><td colspan="8" class="empty small">No members match.</td></tr>';
      $("#cuMore").innerHTML = `Showing ${fmt.n(shown.length)} of ${fmt.n(r.length)} members${shown.length < r.length ? ' · <a href="#" id="cuNext">show 40 more</a>' : ""}`;
      $$("#cuRows [data-c]").forEach((tr) => tr.onclick = () => openCustomer(Number(tr.dataset.c)));
      const nx = $("#cuNext"); if (nx) nx.onclick = (e) => { e.preventDefault(); CU.page++; table(); };
    };
    let tm = null;
    $("#cuQ").oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { CU.q = e.target.value; CU.page = 0; table(); }, 120); };
    onSeg("cuSeg2", (v) => { CU.seg = v; CU.page = 0; table(); }); onSeg("cuSort", (v) => { CU.sort = v; CU.page = 0; table(); });
    table();
    if (segs && segs[1] != null && H.cust[Number(segs[1])]) setTimeout(() => openCustomer(Number(segs[1])), 50);
    return null;
  }
  function openCustomer(i) {
    const H = S().H, X = H.C, c = H.cust[i], sg = Hx.segment(H, i, C.TODAY);
    const hist = Hx.custTxns(H, i).concat((X.today.get(i) || []).map((s) => ({ day: C.TODAY, min: s.t, lines: s.lines, sub: s.sub, cogs: s.cogs, share: s.share.total, today: true })));
    const byMonth = new Array(14).fill(0); hist.forEach((t) => { byMonth[Hx.monthIndex(t.day)] += t.sub; });
    const cats = C.CAT_KEYS.map((k, ci) => [k, X.cSpend[i * NC + ci]]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const brands = [...Array(NB).keys()].map((b) => [b, X.bSpend[i * NB + b]]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const tot = X.spend[i], favCat = cats.find((x) => C.CANNABIS_CATS.includes(x[0]));
    const tried = new Set(hist.flatMap((t) => t.lines.map((l) => l.p.brand)));
    const suggest = favCat ? C.PRODUCTS.filter((p) => p.cat === favCat[0] && !tried.has(p.brand) && Store.stock(p) > 0 && C.brandPop(p.brand, C.TODAY) > 0)[0] : null;
    const head = `<div class="eyebrow">Loyalty member · ${c.id}</div><h2>${esc(c.name)}</h2><div class="row mt" style="gap:6px;flex-wrap:wrap">${chip(Hx.SEGMENTS[sg] ? Hx.SEGMENTS[sg][0].split(" (")[0] : sg, sg === "lapsed" ? "crit" : sg === "lapsing" ? "warn" : "ok")}${c.outOfState ? chip("out-of-state ID", "info") : ""}${chip(c.texts ? "texts: opted in" : "texts: opted out", "")}${chip("age " + c.age, "")}</div>`;
    const body = `<div class="grid g2" style="gap:8px">${kpi("Spend", fmt.usd(tot), "since Nov 2025")}${kpi("Visits", fmt.n(X.visits[i]), `${fmt.n(X.v90[i])} in the last 90 days`)}${kpi("Avg basket", fmt.usd(tot / Math.max(1, X.visits[i]), 2), "")}${kpi("Last visit", X.last[i] === C.TODAY ? "today" : fmt.ago((C.TODAY - X.last[i]) * 1440), fmt.date(C.dateOf(X.last[i])))}</div>
      <div class="card mt"><div class="card-h"><h3>Spend by month</h3></div>${canvasBox("cdM", "short")}</div>
      <div class="grid g2 mt"><div class="card"><h3>Categories</h3>${cats.map(([k, v]) => `<div class="row small mt" style="flex-wrap:nowrap"><span style="width:130px;flex:none">${C.CAT[k]}</span>${Kit.bar(v / cats[0][1], C.CANNABIS_CATS.includes(k) ? "var(--c1)" : "var(--c5)")}<span class="num" style="width:44px;text-align:right">${fmt.pct(v / tot)}</span></div>`).join("")}</div>
        <div class="card"><h3>Brands</h3>${brands.slice(0, 6).map(([b, v]) => `<div class="row small mt" style="flex-wrap:nowrap"><span style="width:130px;flex:none"><i class="sw" style="background:${C.BRANDS[b].color}"></i> ${esc(C.BRANDS[b].name)}</span>${Kit.bar(v / brands[0][1], C.BRANDS[b].color)}<span class="num" style="width:44px;text-align:right">${fmt.pct(v / tot)}</span></div>`).join("")}</div></div>
      <div class="callout small mt">${ICON.shield} Largest single-day purchase: <b>${fmt.pct(X.maxShare[i])}</b> of the daily personal use amount.${suggest ? ` Hasn't tried <b>${esc(C.BRANDS[suggest.brand].name)}</b> in ${C.CAT[favCat[0]].toLowerCase()}, their top category: ${esc(suggest.name)} is in stock.` : ""}</div>
      <div class="card mt"><div class="card-h"><h3>Purchases</h3><span class="small muted">most recent first</span></div>${hist.slice().reverse().slice(0, 25).map((t) => `<div class="txn"><div class="row"><b>${dayLabel(t.day)}</b><span class="small muted">&nbsp;${fmt.clock(new Date(Date.UTC(2000, 0, 1, C.HOURS.open, 0) + t.min * 60000))}</span>${t.today ? " " + chip("today", "info") : ""}<span class="spacer"></span><b>${fmt.usd(t.sub, 2)}</b></div><div class="small muted">${t.lines.map((l) => `${l.qty}× ${esc(l.p.name)} <span class="muted">(${esc(C.BRANDS[l.p.brand].name)})</span>`).join(", ")} · ${fmt.pct(t.share)} of limit</div></div>`).join("")}${hist.length > 25 ? `<div class="small muted mt">${hist.length - 25} earlier purchases not shown.</div>` : ""}</div>`;
    drawer(head, body, "", { width: 620 });
    chart("cdM", { type: "bar", bars: { values: byMonth, color: "var(--c1)", name: "Spend" }, xLabel: (k) => k === 13 ? "Dec" : mLabel(k), yFmt: (v) => fmt.big(v) });
  }

  /* ====================================================================== brands */
  const BR = { metric: "rev" };
  function brandMonthly(H, key, b) { return Hx.monthly(H.D[key], NB, b); }
  function brandTable(H) {
    const D = H.D, T = H.T, L = H.L, out = [];
    const buyers = [...Array(NB)].map(() => new Map());
    for (let t = T.dayStart[C.TODAY - 90]; t < T.n; t++) { const c = T.cust[t]; if (c < 0) continue; const seen = new Set(); for (let l = T.l0[t], e = l + T.nl[t]; l < e; l++) { const b = C.PRODUCTS[L.prod[l]].brand; if (seen.has(b)) continue; seen.add(b); buyers[b].set(c, (buyers[b].get(c) || 0) + 1); } }
    const win = (s, e, key, b) => { let x = 0; for (let d = s; d < e; d++) x += D[key][d * NB + b]; return x; };
    const totLast = sumRange(D.rev, C.TODAY - 91, C.TODAY), totPrev = sumRange(D.rev, C.TODAY - 182, C.TODAY - 91);
    for (let b = 0; b < NB; b++) {
      const br = C.BRANDS[b], rev13 = win(0, C.TODAY, "brandRev", b), last = win(C.TODAY - 91, C.TODAY, "brandRev", b), prev = win(C.TODAY - 182, C.TODAY - 91, "brandRev", b);
      const cogs13 = win(C.TODAY - 91, C.TODAY, "brandCogs", b), units28 = win(C.TODAY - 28, C.TODAY, "brandUnits", b);
      const prods = C.PRODUCTS.filter((p) => p.brand === b), stockVal = prods.reduce((s, p) => s + Store.stock(p), 0), vel = prods.reduce((s, p) => s + Store.velocity(p), 0);
      const bm = buyers[b], rep = bm.size ? [...bm.values()].filter((n) => n >= 2).length / bm.size : NaN;
      out.push({ b, br, rev13, last, share: last / totLast, dShare: last / totLast - (prev ? prev / totPrev : 0), gm: last ? 1 - cogs13 / last : NaN, units28, dos: vel ? stockVal / vel : NaN, buyers: bm.size, repeat: rep, prods, isNew: br.launch != null && br.launch > C.TODAY - 365 });
    }
    return out;
  }
  function pricePerGram(H, b) { // monthly average shelf price per gram for a brand's flower/vape lines
    const D = H.D, out = new Array(13).fill(0), g = new Array(13).fill(0);
    C.PRODUCTS.filter((p) => p.brand === b && p.g > 0).forEach((p) => { for (let d = 0; d < C.TODAY; d++) { const m = Hx.monthIndex(d); if (m > 12) continue; const u = D.prodUnits[d * Hx.NP + p.i]; if (!u) continue; out[m] += u * C.priceAt(p, d); g[m] += u * p.g; } });
    return out.map((v, m) => g[m] ? v / g[m] : NaN);
  }
  function renderBrands(view) {
    const H = S().H, rows = brandTable(H), cann = rows.filter((r) => r.br.kind === "cannabis");
    const house = rows.find((r) => r.br.house && r.br.kind === "cannabis"), flowerShare = (m) => { const D = H.D; let hr = 0, fr = 0; for (let d = 0; d < C.TODAY; d++) if (Hx.monthIndex(d) === m) { hr += D.brandRev[d * NB + house.b]; fr += D.catRev[d * NC + Hx.CI.flower] + D.catRev[d * NC + Hx.CI.preroll]; } return hr / fr; };
    const top = cann.slice().sort((a, b) => b.last - a.last)[0], gainer = cann.slice().sort((a, b) => b.dShare - a.dShare)[0], loser = cann.slice().sort((a, b) => a.dShare - b.dShare)[0];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Insights · ${rows.length} brands</div><h1>Brands</h1><p>Thirteen months of sales by brand: revenue, gross margin at each month's wholesale cost, price per gram, share and how it's moving. Brands and their stories are fictional.</p></div>${seg("brMetric", [["rev", "Revenue"], ["gp", "Gross profit"], ["units", "Units"]], BR.metric)}</div>
      <div class="grid g4">${kpi(ICON.leaf + "Top brand, last 3 months", esc(top.br.name), `${fmt.pct(top.share)} of store revenue`)}${kpi(ICON.trend + "Biggest gainer", esc(gainer.br.name), `${fmt.signedPct(gainer.dShare)} share vs the 3 months before`)}${kpi(ICON.alert + "Biggest decline", esc(loser.br.name), `${fmt.signedPct(loser.dShare)} share`)}${kpi(ICON.box + "House brand, flower share", fmt.pct(flowerShare(12)), `up from ${fmt.pct(flowerShare(0))} in Nov 2025 · ${fmt.pct(house.gm)} margin`)}</div>
      <div class="card mt" id="brChart"><div class="card-h"><h3 id="brTitle">Revenue by brand, by month</h3><span class="small muted">Nov 2025 – Nov 2026</span></div>${canvasBox("brM", "tall")}</div>
      <div class="card mt"><div class="table-wrap"><table><thead><tr><th>Brand</th><th class="r">13-month revenue</th><th class="r">Share, last 3 mo</th><th class="r">Share change</th><th class="r">Gross margin</th><th class="r">Units, 4 wks</th><th class="r">Members buying (90 d)</th><th class="r">Repeat buyers</th><th class="r">Days of supply</th><th>Trend</th></tr></thead><tbody id="brRows"></tbody></table></div></div>`;
    let brChart = null;
    const draw = () => {
      const key = BR.metric === "units" ? "brandUnits" : "brandRev";
      const series = rows.map((r) => { const rev = brandMonthly(H, key, r.b); if (BR.metric !== "gp") return rev; const cg = brandMonthly(H, "brandCogs", r.b); return rev.map((v, m) => v - cg[m]); });
      $("#brTitle").textContent = { rev: "Revenue", gp: "Gross profit", units: "Units sold" }[BR.metric] + " by brand, by month";
      if (brChart) brChart.destroy();
      brChart = chart("brM", { type: "bar", stacked: rows.map((r, k) => ({ name: r.br.name, y: series[k], color: r.br.color })), xLabel: mLabel, yFmt: (v) => BR.metric === "units" ? fmt.n(v) : fmt.big(v) });
    };
    onSeg("brMetric", (v) => { BR.metric = v; draw(); });
    draw();
    $("#brRows").innerHTML = rows.map((r) => { const m = brandMonthly(H, "brandRev", r.b); return `<tr class="click" data-b="${r.b}"><td><i class="sw" style="background:${r.br.color}"></i> <b>${esc(r.br.name)}</b>${r.br.house ? " " + chip("house", "info") : ""}${r.br.kind === "goods" ? " " + chip("non-cannabis", "") : ""}${r.isNew ? " " + chip("new", "ok") : ""}</td><td class="r">${fmt.usd(r.rev13)}</td><td class="r">${fmt.pct(r.share, 1)}</td><td class="r ${r.dShare > 0.003 ? "ok-txt" : r.dShare < -0.003 ? "crit-txt" : ""}">${fmt.signedPct(r.dShare)}</td><td class="r">${fmt.pct(r.gm, 1)}</td><td class="r">${fmt.n(r.units28)}</td><td class="r">${fmt.n(r.buyers)}</td><td class="r">${fmt.pct(r.repeat)}</td><td class="r">${fmt.n(r.dos, 1)}</td><td>${Kit.sparkSvg(m, { color: r.br.color })}</td></tr>`; }).join("");
    $$("#brRows [data-b]").forEach((tr) => tr.onclick = () => openBrand(Number(tr.dataset.b), rows));
    return null;
  }
  function openBrand(b, rows) {
    const H = S().H, r = rows.find((x) => x.b === b), br = r.br, rev = brandMonthly(H, "brandRev", b), cg = brandMonthly(H, "brandCogs", b), gm = rev.map((v, m) => v ? 1 - cg[m] / v : NaN), ppg = pricePerGram(H, b);
    const head = `<div class="eyebrow">${br.kind === "goods" ? "Non-cannabis vendor" : "Cannabis brand"}${br.house ? " · house brand" : ""}</div><h2><i class="sw" style="background:${br.color}"></i> ${esc(br.name)}</h2><p class="small muted">${esc(br.story)} (simulated)</p>`;
    const sku = r.prods.map((p) => { const v = Store.velocity(p), st = Store.stock(p); let u28 = 0; for (let d = C.TODAY - 28; d < C.TODAY; d++) u28 += H.D.prodUnits[d * Hx.NP + p.i]; return `<tr class="click" data-p="${p.id}"><td>${esc(p.name)}</td><td class="r">${fmt.usd(p.price)}</td><td class="r">${fmt.usd(C.costAt(p, C.TODAY), 2)}</td><td class="r">${fmt.pct(1 - C.costAt(p, C.TODAY) / p.price)}</td><td class="r">${fmt.n(u28)}</td><td class="r">${st}</td><td class="r">${fmt.n(st / Math.max(0.1, v), 1)}</td></tr>`; }).join("");
    const body = `<div class="grid g2" style="gap:8px">${kpi("13-month revenue", fmt.big(r.rev13), "Nov 2025 – Dec 3, 2026")}${kpi("Share, last 3 mo", fmt.pct(r.share, 1), fmt.signedPct(r.dShare) + " vs prior 3")}${kpi("Gross margin", fmt.pct(r.gm, 1), "last 3 months")}${kpi("Repeat buyers", fmt.pct(r.repeat), `${fmt.n(r.buyers)} members in 90 days`)}</div>
      <div class="card mt"><div class="card-h"><h3>Revenue and gross margin by month</h3></div>${canvasBox("bdM", "short")}${canvasBox("bdG", "short")}</div>
      ${ppg.some((v) => isFinite(v)) ? `<div class="card mt"><div class="card-h"><h3>Average shelf price per gram</h3><span class="small muted">what customers paid, by month</span></div>${canvasBox("bdP", "short")}</div>` : ""}
      <div class="card mt"><div class="card-h"><h3>Products</h3></div><div class="table-wrap"><table><thead><tr><th>Product</th><th class="r">Price</th><th class="r">Cost</th><th class="r">Margin</th><th class="r">Units, 4 wks</th><th class="r">Stock</th><th class="r">Days</th></tr></thead><tbody>${sku}</tbody></table></div></div>`;
    const d = drawer(head, body, "", { width: 640 });
    chart("bdM", { type: "bar", bars: { values: rev, color: br.color, name: "Revenue" }, xLabel: mLabel, yFmt: (v) => fmt.big(v) });
    chart("bdG", { type: "line", series: [{ name: "Gross margin", y: gm, color: "var(--c2)", dots: true }], xLabel: mLabel, yFmt: (v) => fmt.pct(v) });
    if (ppg.some((v) => isFinite(v))) chart("bdP", { type: "line", series: [{ name: "$ per gram", y: ppg, color: br.color, dots: true }], xLabel: mLabel, yFmt: (v) => fmt.usd(v, 2), vlines: br.id === "halcyon" ? [{ x: Hx.monthIndex(C.PRICE_CUT), label: "price cut", color: "var(--warn)" }] : br.launch ? [{ x: Hx.monthIndex(br.launch), label: "launch", color: "var(--ok)" }] : [] });
    $$("[data-p]", d).forEach((tr) => tr.onclick = () => App.openProduct(C.PRODUCTS.find((p) => p.id === tr.dataset.p)));
  }

  /* ====================================================================== forecast */
  const FC = { months: 3, cost: 0, price: 0, house: 0, elasticity: -1.2 };
  let BT = null;
  function renderForecast(view) {
    const H = S().H;
    if (!BT || BT.H !== H) BT = { H, r: Forecast.backtest(H) };
    const bt = BT.r, m = S().model;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Insights · fit in your browser</div><h1>Forecast: revenue and cost of goods</h1><p>A model of daily revenue fit to the store's 13 months of history (trend, day of week, an annual cycle, and named retail days like 4/20 and Green Wednesday), with ranges from simulation and a backtest against the last 8 weeks. Cost of goods follows the recent category mix and cost ratios; the levers test wholesale, price and house-brand changes. Revenue is before tax.</p></div>${seg("fcH", [["0", "Rest of Dec"], ["3", "+3 months"], ["6", "+6 months"], ["12", "+12 months"]], String(FC.months))}</div>
      <div class="grid g4" id="fcK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,2fr) minmax(280px,1fr)"><div class="card" id="fcChart"><div class="card-h"><h3>Daily revenue</h3><span class="small muted">last 120 days actual · forecast with 80% range</span></div>${canvasBox("fcD", "tall")}</div>
        <div class="card"><h3>Scenario</h3><div class="mt">${slider("fcCost", "Wholesale cost change (cannabis)", -20, 20, 1, FC.cost * 100, (v) => (v > 0 ? "+" : "") + v + "%")}${slider("fcPrice", "Shelf price change (cannabis)", -15, 15, 1, FC.price * 100, (v) => (v > 0 ? "+" : "") + v + "%")}
          <div class="small muted mt">Price elasticity of units (assumed)</div><div class="mt">${seg("fcEl", [["-0.8", "−0.8"], ["-1.2", "−1.2"], ["-1.6", "−1.6"]], String(FC.elasticity))}</div>
          ${slider("fcHouse", "House brand share of flower", 0, 20, 1, FC.house * 100, (v) => "+" + v + " pts")}</div><div class="small mt" id="fcScen"></div><button class="btn small mt" id="fcResetSc">Reset levers</button></div></div>
      <div class="card mt"><div class="card-h"><h3>By month</h3><span class="small muted">revenue range is the 10th–90th percentile of simulated totals</span></div><div class="table-wrap" id="fcMonths"></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>How good is it? Backtest</h3><span class="small muted">refit without the last 8 weeks, forecast them</span></div>${canvasBox("fcBT")}<div class="small mt" id="fcBTtxt"></div></div>
        <div class="card"><div class="card-h"><h3>What the model learned</h3></div><div id="fcCoef"></div></div></div>
      <div class="card mt"><div class="card-h"><h3>Cost of goods: mix and cost ratios</h3><span class="small muted">last 8 weeks; the forecast holds these unless a lever changes them</span></div><div class="table-wrap" id="fcMix"></div></div>`;
    let dch = null;
    const draw = () => {
      const r = Forecast.run(H, { months: FC.months, scenario: { cost: FC.cost, price: FC.price, house: FC.house, elasticity: FC.elasticity } });
      const back = 120, n = back + r.horizon, act = [], fm = [], lo = [], hi = [];
      for (let k = 0; k < n; k++) { const d = C.TODAY - back + k; if (d < C.TODAY) { act.push(H.closed[d] ? NaN : H.D.rev[d]); fm.push(NaN); lo.push(NaN); hi.push(NaN); } else { const j = d - C.TODAY; act.push(NaN); fm.push(r.mean[j]); lo.push(r.lo[j]); hi.push(r.hi[j]); } }
      fm[back - 1] = act[back - 1]; lo[back - 1] = act[back - 1]; hi[back - 1] = act[back - 1];
      const hv = C.HOLIDAYS.filter((h) => h.day >= C.TODAY && h.day < C.TODAY + r.horizon && !h.closed && h.mult >= 1.25).map((h) => ({ x: back + h.day - C.TODAY, label: h.label, color: "var(--muted-fg)" }));
      const spec = { type: "line", series: [{ name: "Actual", y: act, color: "var(--c1)", width: 1.4 }, { name: "Forecast", y: fm, color: "var(--c3)", width: 1.6, dash: true }], bands: [{ name: "80% range", lo, hi, color: "var(--c3)", alpha: 0.18 }],
        vlines: [{ x: back, label: "today", color: "var(--fg)" }].concat(hv), xLabel: (k, full) => { const d = C.TODAY - back + k; return full ? fmt.day(C.dateOf(d)) : C.dateOf(d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }); }, yFmt: (v) => fmt.big(v) };
      if (dch) dch.destroy(); dch = chart("fcD", spec);
      const base = FC.cost || FC.price || FC.house ? Forecast.run(H, { months: FC.months, paths: 50 }) : r;
      $("#fcK").innerHTML = kpi(ICON.dollar + "Revenue", fmt.big(r.total.rev), `80% range ${fmt.big(r.total.lo)}–${fmt.big(r.total.hi)} · ${r.horizon} days`) + kpi(ICON.box + "Cost of goods", fmt.big(r.total.cogs), `${fmt.pct(r.cogsRatio, 1)} of revenue`) + kpi(ICON.trend + "Gross profit", fmt.big(r.total.gp), r === base ? "at today's mix and costs" : `${fmt.signedBig(r.total.gp - base.total.gp)} vs no change`) + kpi(ICON.spark + "Gross margin", fmt.pct(1 - r.cogsRatio, 1), r === base ? "recent mix and cost ratios" : `${fmt.signed(((1 - r.cogsRatio) - (1 - base.cogsRatio)) * 100, 1)} pts vs no change`);
      $("#fcMonths").innerHTML = `<table><thead><tr><th>Month</th><th class="r">Revenue</th><th class="r">80% range</th><th class="r">vs same month last year</th><th class="r">Cost of goods</th><th class="r">Gross profit</th><th class="r">Margin</th><th></th></tr></thead><tbody>${r.months.map((mo) => `<tr><td><b>${mo.label}</b></td><td class="r">${fmt.usd(mo.rev)}</td><td class="r small">${fmt.big(mo.lo)}–${fmt.big(mo.hi)}</td><td class="r">${mo.lastYear && !mo.partial ? `<span class="${mo.rev >= mo.lastYear ? "ok-txt" : "crit-txt"}">${fmt.signedPct(mo.rev / mo.lastYear - 1)}</span> <span class="small muted">(${fmt.big(mo.lastYear)})</span>` : '<span class="small muted">—</span>'}</td><td class="r">${fmt.usd(mo.cogs)}</td><td class="r">${fmt.usd(mo.gp)}</td><td class="r">${fmt.pct(mo.gm, 1)}</td><td class="small muted">${mo.actualDays ? `includes ${mo.actualDays} days of actuals` : ""}${mo.partial ? " partial month" : ""}</td></tr>`).join("")}</tbody></table>`;
      const sc = [];
      if (FC.cost) sc.push(`wholesale ${FC.cost > 0 ? "up" : "down"} ${fmt.pct(Math.abs(FC.cost))}`); if (FC.price) sc.push(`shelf prices ${FC.price > 0 ? "up" : "down"} ${fmt.pct(Math.abs(FC.price))}, which at an elasticity of ${FC.elasticity} moves cannabis units ${fmt.signedPct(Math.pow(1 + FC.price, FC.elasticity) - 1)} and cannabis revenue ${fmt.signedPct(Math.pow(1 + FC.price, 1 + FC.elasticity) - 1)}`); if (FC.house) sc.push(`house brand ${fmt.pct(FC.house)} points more of flower (it costs ${fmt.pct(r.mix.rHouse)} of its price vs ${fmt.pct(r.mix.rOther)} for other flower)`);
      $("#fcScen").innerHTML = sc.length ? `Scenario: ${sc.join("; ")}.` : "No levers moved: the forecast holds the last 8 weeks' mix and cost ratios.";
      $("#fcMix").innerHTML = `<table><thead><tr><th>Category</th><th class="r">Share of revenue</th><th class="r">Cost ratio</th><th class="r">Margin</th><th class="r">Share of COGS</th></tr></thead><tbody>${C.CAT_KEYS.map((k) => `<tr><td>${C.CAT[k]}${C.CANNABIS_CATS.includes(k) ? "" : ' <span class="small muted">(non-cannabis)</span>'}</td><td class="r">${fmt.pct(r.mix.share[k], 1)}</td><td class="r">${fmt.pct(r.mix.ratio[k], 1)}</td><td class="r">${fmt.pct(1 - r.mix.ratio[k], 1)}</td><td class="r">${fmt.pct(r.mix.share[k] * r.mix.ratio[k] / r.baseRatio, 1)}</td></tr>`).join("")}</tbody></table>`;
    };
    onSeg("fcH", (v) => { FC.months = Number(v); draw(); });
    onSlider("fcCost", (v) => { FC.cost = v / 100; draw(); }, (v) => (v > 0 ? "+" : "") + v + "%");
    onSlider("fcPrice", (v) => { FC.price = v / 100; draw(); }, (v) => (v > 0 ? "+" : "") + v + "%");
    onSlider("fcHouse", (v) => { FC.house = v / 100; draw(); }, (v) => "+" + v + " pts");
    onSeg("fcEl", (v) => { FC.elasticity = Number(v); draw(); });
    $("#fcResetSc").onclick = () => { Object.assign(FC, { cost: 0, price: 0, house: 0, elasticity: -1.2 }); Kit.route(); };
    draw();
    // backtest chart and words generated from its numbers
    const rows = bt.rows;
    chart("fcBT", { type: "line", series: [{ name: "Actual", y: rows.map((x) => x.a || NaN), color: "var(--c1)", width: 1.4 }, { name: "Forecast", y: rows.map((x) => x.f || NaN), color: "var(--c3)", dash: true }], bands: [{ name: "80% range", lo: rows.map((x) => x.f ? x.lo : NaN), hi: rows.map((x) => x.f ? x.hi : NaN), color: "var(--c3)", alpha: 0.16 }], xLabel: (k) => C.dateOf(rows[k].d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }), yFmt: (v) => fmt.big(v) });
    const dir = bt.totalErr > 0 ? "high" : "low", tr = m.beta[1];
    $("#fcBTtxt").innerHTML = `Over the 8 weeks it didn't see, the forecast was off by ${fmt.pct(bt.mape, 1)} on a typical day and ran ${fmt.pct(Math.abs(bt.totalErr), 1)} ${dir} in total. Its 80% range held ${fmt.pct(bt.coverage)} of the days${bt.coverage < 0.75 ? ", so treat the ranges as somewhat too narrow" : bt.coverage > 0.88 ? ", so the ranges are, if anything, cautious" : ", about as advertised"}. ${Math.abs(bt.totalErr) > 0.02 ? (bt.totalErr > 0 ? `The trend term extends the past year's growth (${fmt.signedPct(Math.exp(tr) - 1)} a year in the full fit); when growth is slowing, as it is here while membership levels off, the forecast runs ahead of reality. Read the later months as an upper-middle case.` : "The store grew faster than the trend term expected over those weeks.") : "The total landed close."} Cost of goods, at the mix and cost ratios before the holdout, was off by ${fmt.pct(Math.abs(bt.cogsErr), 1)} in total.`;
    // coefficients as plain-language lifts
    const B = m.beta, se = m.se, lift = (b) => fmt.signedPct(Math.exp(b) - 1, 0), names = Forecast.NAMES;
    $("#fcCoef").innerHTML = `<table><tbody><tr><td>Growth trend</td><td class="r"><b>${fmt.signedPct(Math.exp(B[1]) - 1)}</b> a year</td><td class="r small muted">± ${fmt.pct(1.96 * se[1], 1)}</td></tr>
      ${[["Fri", 6], ["Sat", 7], ["Thu", 5], ["Wed", 4], ["Tue", 3], ["Mon", 2]].map(([l, k]) => `<tr><td>${l} vs Sunday</td><td class="r"><b>${lift(B[k])}</b></td><td class="r small muted">± ${fmt.pct(1.96 * se[k], 0)}</td></tr>`).join("")}
      ${names.slice(10).map((nm, j) => `<tr><td>${esc(nm)}</td><td class="r"><b>${lift(B[10 + j])}</b></td><td class="r small muted">± ${fmt.pct(1.96 * se[10 + j], 0)}</td></tr>`).join("")}
      <tr><td>Annual cycle</td><td class="r"><b>±${fmt.pct(Math.sqrt(B[8] ** 2 + B[9] ** 2), 1)}</b></td><td class="r small muted">peak ${C.dateOf(Math.round(((Math.atan2(B[9], B[8]) / (2 * Math.PI) + 1) % 1) * 365.25)).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" })}</td></tr></tbody></table>
      <p class="small muted mt">Fit on ${m.n} open days; R² ${m.r2.toFixed(2)} on log revenue; daily noise about ${fmt.pct(m.sigma, 1)}. 4/20, July 3–4, Dec 23 and New Year's Eve each appear once in the history, so their lifts rest on a single day (hence the wide ± ranges). Thanksgiving and Christmas are closed days. The annual cycle rests on 13 months, so it's only roughly pinned down.</p>`;
    return null;
  }

  window.Insights = { renderCustomers, renderBrands, renderForecast, openCustomer };
})();
