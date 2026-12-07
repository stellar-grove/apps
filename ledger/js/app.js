/* app.js — Ledger: a personal finance and portfolio prototype for a fictional household. Prices are simulated
   (geometric Brownian motion on fictional tickers), so nothing here is market data or advice. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, flash, sparkSvg } = Kit;
  const START = new Date(Date.UTC(2026, 11, 7, 14, 30)); // market open, Monday
  const TICK = [ // fictional tickers: symbol, name, shares, start price, annual drift, annual vol, sector
    ["HRBR", "Harbor Rail Corp", 120, 48.2, 0.07, 0.24, "Industrials"], ["LUMN", "Lumenfield Software", 45, 212.5, 0.12, 0.38, "Technology"],
    ["BAYW", "Bay Water Utilities", 200, 31.4, 0.04, 0.14, "Utilities"], ["CRSV", "Crestview Health", 60, 88.9, 0.08, 0.27, "Health care"],
    ["NRTH", "Northgate Logistics", 80, 64.0, 0.06, 0.3, "Industrials"], ["SGIX", "Total Market Index Fund", 310, 118.6, 0.07, 0.16, "Index fund"],
    ["BNDX", "Aggregate Bond Fund", 400, 47.9, 0.035, 0.05, "Bonds"],
  ];
  const CATS = [["Housing", 2350, "var(--c1)"], ["Groceries", 900, "var(--c3)"], ["Transport", 420, "var(--c2)"], ["Dining", 380, "var(--c5)"], ["Kids & school", 520, "var(--c4)"], ["Fun", 250, "var(--c6)"]];
  const MERCH = { Groceries: ["Tidewater Market", "Farmers market", "Corner grocer"], Transport: ["Fuel stop", "Tolls", "Parking"], Dining: ["Crab shack", "Coffee", "Pizza night"], "Kids & school": ["Soccer club dues", "School lunch", "Books"], Fun: ["Movie tickets", "Bike shop", "Streaming"] };
  const L = {};
  function reset(seed) {
    const rng = Kit.RNG(seed || 77);
    Object.assign(L, { seed: seed || 77, rng, t: 0, actions: [], txns: [], seq: 0,
      hold: TICK.map(([s, n, sh, p, mu, sig, sec]) => ({ s, n, sh, p, open: p, mu, sig, sec, hist: [] })), cash: 18400, retire: 412000, house: 465000, mortgage: -318000 });
    // a year of daily history for the net-worth chart, then today's intraday ticks
    L.days = [];
    const back = 252; const paths = L.hold.map((h) => { const ps = [h.p]; for (let d = 0; d < back; d++) ps.unshift(ps[0] / Math.exp((h.mu - h.sig * h.sig / 2) / 252 + h.sig / Math.sqrt(252) * rng.normal())); return ps; });
    for (let d = 0; d < back; d++) L.days.push({ d, nw: L.hold.reduce((s, h, i) => s + paths[i][d] * h.sh, 0) + L.cash * (0.9 + 0.1 * d / back) + L.retire * (0.88 + 0.12 * d / back) + L.house + L.mortgage * (1.02 - 0.02 * d / back) });
    L.hold.forEach((h, i) => { h.hist = paths[i].slice(-30); h.open = h.p; });
    // this month's spending so far
    L.spent = Object.fromEntries(CATS.map(([c, b]) => [c, c === "Housing" ? b : b * rng.range(0.35, 0.6)]));
    for (let i = 0; i < 14; i++) newTxn(true);
  }
  function newTxn(quiet) {
    const rng = L.rng, c = rng.weighted(Object.keys(MERCH), [5, 2, 3, 2, 1.5]), amt = +(c === "Groceries" ? rng.range(18, 160) : c === "Kids & school" ? rng.range(8, 120) : rng.range(6, 70)).toFixed(2);
    L.spent[c] += amt; L.cash -= amt;
    L.txns.unshift({ id: ++L.seq, t: L.t, cat: c, who: rng.pick(MERCH[c]), amt, quiet });
    if (L.txns.length > 60) L.txns.pop();
  }
  function step(dt) { // minutes of market time
    const rng = L.rng; L.t += dt;
    const k = dt / (252 * 390);
    L.hold.forEach((h) => { const prev = h.p; h.p = h.p * Math.exp((h.mu - h.sig * h.sig / 2) * k + h.sig * Math.sqrt(k) * rng.normal()); h.chg = h.p - prev; });
    if (rng.u() < dt / 45) newTxn();
  }
  function totals() { const inv = L.hold.reduce((s, h) => s + h.p * h.sh, 0), open = L.hold.reduce((s, h) => s + h.open * h.sh, 0); return { inv, day: inv - open, nw: inv + L.cash + L.retire + L.house + L.mortgage }; }
  function advance(min) { for (let i = 0; i < Math.round(min); i++) step(1); }
  reset();

  /* ---------------------------------------------------------------------- dashboard */
  let range = 252;
  function renderHome(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">The Rivera household (fictional)</div><h1>Net worth</h1><p>Accounts, holdings and spending in one place. Prices tick through a simulated trading day; transactions arrive as cards are used.</p></div><button class="btn" id="hmRefresh">${ICON.trend} Refresh</button></div>
      <div class="card hero"><div class="row"><div><div class="small muted">Net worth</div><div class="nw" id="hmNW">—</div><div class="small" id="hmDay"></div></div><span class="spacer"></span>${seg("hmR", [[22, "1M"], [66, "3M"], [126, "6M"], [252, "1Y"]], range)}</div>${canvasBox("hmChart", "tall")}</div>
      <div class="grid g4 mt" id="hmAcc"></div>
      <div class="grid g-2-1 mt"><div class="card"><div class="card-h"><h3>Holdings</h3><span class="small muted">brokerage · prices update live</span></div><div class="table-wrap"><table><thead><tr><th>Symbol</th><th></th><th class="r">Price</th><th class="r">Today</th><th class="r">Value</th><th>30 days</th></tr></thead><tbody id="hmH"></tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Recent activity</h3></div><div class="feed" id="hmT" style="max-height:420px"></div></div></div>`;
    onSeg("hmR", (v) => { range = Number(v); drawChart(); });
    $("#hmRefresh").onclick = () => { const b = $("#hmRefresh"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Syncing accounts…'; setTimeout(() => { advance(15); b.disabled = false; b.innerHTML = ICON.trend + " Refresh"; toast("All 5 accounts synced."); Kit.refresh(); }, 900 + Math.random() * 600); };
    let ch = null;
    const drawChart = () => { const d = L.days.slice(-range).map((x) => x.nw).concat([totals().nw]); if (ch) { ch.destroy(); } ch = chart("hmChart", { type: "line", n: d.length, xLabel: (i) => { const dd = new Date(START.getTime() - (d.length - 1 - i) * 86400000 * 7 / 5); return dd.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }, yFmt: (v) => fmt.big(v), series: [{ name: "Net worth", y: d, color: "var(--c1)", area: true, width: 2.4 }], legend: false }); };
    drawChart();
    let lastTx = 0; const prevP = {};
    const refresh = () => {
      const T = totals();
      countUp($("#hmNW"), T.nw, (v) => fmt.usd(v), 500);
      $("#hmDay").innerHTML = `<span class="${T.day >= 0 ? "ok-txt" : "crit-txt"}">${T.day >= 0 ? "▲" : "▼"} ${fmt.usd(Math.abs(T.day))} today</span> <span class="muted">in the brokerage account</span>`;
      $("#hmAcc").innerHTML = [["Checking & savings", L.cash, "2 accounts"], ["Brokerage", T.inv, `${L.hold.length} holdings`], ["Retirement (401k)", L.retire, "target-date fund"], ["Home equity", L.house + L.mortgage, `${fmt.big(L.house)} home · ${fmt.big(-L.mortgage)} mortgage`]].map(([a, v, s]) => kpi(a, fmt.usd(v), s)).join("");
      $("#hmH").innerHTML = L.hold.map((h) => { const d = h.p / h.open - 1; return `<tr data-s="${h.s}"><td><b>${h.s}</b></td><td class="small muted">${esc(h.n)}</td><td class="r num pr">${fmt.usd(h.p, 2)}</td><td class="r num ${d >= 0 ? "ok-txt" : "crit-txt"}">${fmt.signedPct(d, 2)}</td><td class="r num">${fmt.usd(h.p * h.sh)}</td><td>${sparkSvg(h.hist.concat([h.p]), { w: 90, h: 22, color: d >= 0 ? "var(--ok)" : "var(--crit)" })}</td></tr>`; }).join("");
      L.hold.forEach((h) => { if (prevP[h.s] != null && Math.abs(h.p - prevP[h.s]) > 1e-9) flash($(`#hmH tr[data-s="${h.s}"] .pr`), h.p > prevP[h.s]); prevP[h.s] = h.p; });
      const fresh = L.txns.filter((t) => t.id > lastTx).reverse();
      if (!lastTx) $("#hmT").innerHTML = L.txns.map((t) => txRow(t)).join(""); else fresh.forEach((t) => $("#hmT").insertAdjacentHTML("afterbegin", txRow(t, true)));
      if (L.txns.length) lastTx = L.txns[0].id;
    };
    refresh();
    return refresh;
  }
  const txRow = (t, n) => `<div class="feed-row${n ? " new" : ""}"><span class="feed-dot" style="background:${(CATS.find((c) => c[0] === t.cat) || [0, 0, "var(--muted-fg)"])[2]}"></span><div><div class="feed-t">${esc(t.who)}</div><div class="feed-s">${t.cat}</div></div><b class="num">−${fmt.usd(t.amt, 2)}</b></div>`;

  /* ---------------------------------------------------------------------- budget */
  function renderBudget(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">December</div><h1>Budget</h1><p>Spending this month against each category's budget. Rings fill as you scroll to them; they turn amber past 85% and red past 100%.</p></div></div>
      <div class="grid g3" id="bdRings"></div><div class="card mt"><div class="card-h"><h3>Where it went</h3></div>${canvasBox("bdBar")}</div>`;
    const ring = (c, b, col) => { const v = L.spent[c], f = v / b, color = f > 1 ? "var(--crit)" : f > .85 ? "var(--warn)" : col; return `<div class="card ring-card"><svg viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="50" class="ring-bg"/><circle cx="60" cy="60" r="50" class="ring-fg" style="stroke:${color};--f:${Math.min(1, f)}"/></svg><div class="ring-t"><b>${fmt.pct(f)}</b><span>${esc(c)}</span></div><div class="small muted" style="text-align:center">${fmt.usd(v)} of ${fmt.usd(b)}</div></div>`; };
    $("#bdRings").innerHTML = CATS.map(([c, b, col]) => ring(c, b, col)).join("");
    const io = window.IntersectionObserver ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("go"); io.unobserve(e.target); } })) : null;
    $$(".ring-card").forEach((el) => (io ? io.observe(el) : el.classList.add("go")));
    chart("bdBar", { type: "bar", horizontal: true, bars: { labels: CATS.map((c) => c[0]), values: CATS.map((c) => L.spent[c[0]]), colors: CATS.map((c) => c[2]) }, yFmt: (v) => fmt.usd(v) });
    return null;
  }

  /* ---------------------------------------------------------------------- goals */
  const GL = { save: 2500, years: 22, ret: 0.06 };
  function renderGoals(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Planning</div><h1>Retirement projection</h1><p>200 simulated market paths from today's retirement and brokerage balances, with monthly saving. Illustrative only: simulated returns, not advice.</p></div></div>
      <div class="grid g-1-2"><div class="card hero">${Kit.slider("glS", "Save per month", 0, 6000, 100, GL.save, (v) => fmt.usd(v))}${Kit.slider("glY", "Years to retire", 5, 35, 1, GL.years, (v) => v)}${Kit.slider("glR", "Expected return", 0.02, 0.09, 0.005, GL.ret, (v) => fmt.pct(v, 1))}<div class="grid g2 mt" id="glK"></div></div>
        <div class="card"><div class="card-h"><div><h3>Balance at retirement</h3><p>Median and 10th–90th percentile of 200 paths, in today's dollars</p></div></div>${canvasBox("glC", "tall")}</div></div>`;
    let ch = null;
    const run = () => {
      const rng = Kit.RNG(42), N = 200, Y = GL.years, start = L.retire + totals().inv, paths = [];
      for (let p = 0; p < N; p++) { let b = start; const row = [b]; for (let y = 0; y < Y; y++) { b = b * Math.exp(GL.ret - 0.025 - 0.15 * 0.15 / 2 + 0.15 * rng.normal()) + GL.save * 12; row.push(b); } paths.push(row); }
      const q = (y, k) => Kit.quantile(paths.map((r) => r[y]).sort((a, b) => a - b), k);
      const med = [...Array(Y + 1)].map((_, y) => q(y, .5)), lo = med.map((_, y) => q(y, .1)), hi = med.map((_, y) => q(y, .9));
      $("#glK").innerHTML = kpi("Median at retirement", fmt.big(med[Y]), "today's dollars") + kpi("Bad markets (10th pct)", fmt.big(lo[Y]), "") + kpi("4% rule income", fmt.usd(med[Y] * 0.04 / 12) + "/mo", "median path") + kpi("You'll contribute", fmt.big(GL.save * 12 * Y), "");
      if (ch) ch.update({ series: [{ name: "Median", y: med, color: "var(--c1)", width: 2.4 }], bands: [{ lo, hi, color: "var(--c4)", name: "10th–90th" }], n: Y + 1 });
      else ch = chart("glC", { type: "line", n: Y + 1, xLabel: (i) => "Year " + i, yFmt: (v) => fmt.big(v), series: [{ name: "Median", y: med, color: "var(--c1)", width: 2.4 }], bands: [{ lo, hi, color: "var(--c4)", name: "10th–90th" }] });
    };
    run();
    Kit.onSlider("glS", (v) => { GL.save = v; run(); }, (v) => fmt.usd(v)); Kit.onSlider("glY", (v) => { GL.years = v; ch && ch.destroy(); ch = null; run(); }); Kit.onSlider("glR", (v) => { GL.ret = v; run(); }, (v) => fmt.pct(v, 1));
    return null;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Ledger is a Stellar Grove prototype of a personal finance app for a fictional household.</p></div></div>
      <div class="card"><div class="steps"><div class="step"><div><b>Simulated prices:</b> each fictional ticker follows geometric Brownian motion with its own drift and volatility, a minute at a time; changed prices flash green or red.</div></div><div class="step"><div><b>Accounts and net worth:</b> a year of history drawn in, a range switcher, count-up totals and a "sync" with a realistic delay.</div></div><div class="step"><div><b>Budget rings</b> that fill when scrolled into view, and a retirement projection with 200 Monte Carlo paths.</div></div></div>
      <div class="callout warn mt small">Nothing here is market data or financial advice. Tickers, companies, merchants and balances are fictional.</div></div>`;
    return null;
  }

  Kit.boot({
    prefix: "ldgr", title: "Ledger", sub: "Personal finance", synth: "Simulated prices · fictional household",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    nav: [{ label: "Money", items: [["#/", ICON.trend, "Net worth & holdings"], ["#/budget", ICON.dollar, "Budget"], ["#/goals", ICON.sliders, "Retirement projection"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderHome, routes: { budget: renderBudget, goals: renderGoals, about: renderAbout },
    crumbs: (s) => [{ label: { "": "Net worth", budget: "Budget", goals: "Retirement projection", about: "About" }[s[0] || ""] }],
    foot: "A Stellar Grove prototype. Fictional household and tickers · simulated prices. Not advice.",
    clock: { start: START, perTick: 1, tickMs: 500, speeds: [[1, "Live", "2 market minutes per second"], [5, "×5", "10 market minutes per second"], [30, "×30", "1 market hour per second"]], steps: [[30, "+30m"], [390, "+1 day"]], reset: () => reset(), fmt: (d) => fmt.clock(d) },
    status: () => { const d = totals().day; return d >= 0 ? ["ok", "Up today"] : ["warn", "Down today"]; },
    share: { get: () => ({ s: L.seed, t: L.t }), set: (st) => { reset(st.s); advance(st.t); } },
    autoplay: true,
  });
  Kit.Clock.advance = function (min) { advance(min); this.t = L.t; this.emit(); };
  Kit.refresh();
})();
