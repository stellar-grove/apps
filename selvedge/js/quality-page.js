/* quality-page.js — Selvedge's Quality loop page (uses js/quality.js) */
(function (root) {
  "use strict";
  const K = root.Kit, Q = root.Quality, C = Q.C, D = root.QL_DATA, R = D.reference;
  const { $, $$, esc, fmt, kpi, chip, chart, canvasBox, ICON, toast } = K;
  const RESEARCH = "https://research.stellargrove.com/ops/quality_loop/";
  const TEXT = ["Yoke seam puckered across the back", "Back pocket stitching came loose", "Seat seam split after a few wears", "Zipper fly gaps open",
    "Inseam twisted after the first wash", "Outseam stitching wandered", "Waistband rolls over at the top", "Belt loop pulled off", "Colour blotchy and shrank a full size"];
  const LAB = { spc: "Control charts at the line", joined: "Returns joined to the factory", storefront: "Storefront returns only" };
  const S = { T: 52, sel: ["line", C.DRIFT_LINE, C.DRIFT_OP], playing: false, timer: null, trace: null };
  const det = Q.detection(R), spcA = Q.spcAlarm(R), scanA = Q.scanAlarm(R), sf = Q.storefront(R), sfa = Q.storefrontAlarm(R);
  const date = (d) => fmt.day(new Date(Q.START.getTime() + d * 86400000));
  const cellName = (kind, i, k) => (kind === "washer" ? `Washer ${i + 1}` : `Line ${i + 1} · ${C.OPS[k]}`);
  const tenure = (l, o, d) => R.tenure0[l][o] + d / 6;

  function render(view) {
    sfChart = null; spcChart = null;
    const sh = det.shipped, res = D.results;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Case study 4 · factory-to-customer quality loop</div><h1>Quality loop</h1><p>Twelve weeks at the denim plant: ${fmt.n(res.made)} pairs, ${fmt.n(res.returns)} returns. On day ${C.DRIFT_DAY} a seat-seam machine on line ${C.DRIFT_LINE + 1} starts drifting out of tension, washer ${C.HOT_WASHER + 1} runs hot on days ${C.HOT_DAYS[0]}–${C.HOT_DAYS[1]}, and a new hire learns line ${C.NEW_LINE + 1}'s waistband. Move through the weeks and compare what the storefront can see with what the factory can, once returns are joined to the bundle that made them.</p></div>
        <a class="btn" href="#/case/4">The case study →</a></div>
      <div class="grid g4">${kpi(ICON.alert + LAB.spc, "Day " + det.day.spc, `${fmt.n(sh.spc)} extra defective pairs shipped`)}${kpi(ICON.route + LAB.joined, "Day " + det.day.joined, `${fmt.n(sh.joined)} shipped · names the cause`)}${kpi(ICON.cart + LAB.storefront, det.day.storefront >= 0 ? "Day " + det.day.storefront : "—", `${fmt.n(sh.storefront)} shipped · cause unknown`, "alert")}${kpi(ICON.dollar + "Earliest catch vs storefront", fmt.big(res.saved_spc), `a year, at $${C.COST_DEFECT} a pair × ${C.EVENTS_YEAR} problems`)}</div>
      <div class="card mt"><div class="row"><button class="btn primary" id="qlPlay">${ICON.play} Play the 12 weeks</button>${K.slider("qlT", "Day", 0, C.DAYS - 1, 1, S.T, (v) => `${v} · ${date(v)}`)}<span class="spacer"></span><span class="small" id="qlState"></span></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>What the storefront sees</h3><p>Share of returns coded “quality”, by week logged, plant-wide</p></div><span id="qlSfS"></span></div>${canvasBox("qlSf", "short")}<p class="small muted mt">No line, operator or washer: the storefront knows which jean came back, not who or what made it.</p></div>
        <div class="card"><div class="card-h"><div><h3>What the factory sees</h3><p>Returns joined to their bundle path: scan score by line × operation, and by washer</p></div><span id="qlScS"></span></div><div id="qlHeat"></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3 id="qlSpcT">Control chart</h3><p>EWMA of the daily in-line QC measurement, against its limit</p></div></div>${canvasBox("qlSpc", "short")}<p class="small muted mt" id="qlSpcN"></p></div>
        <div class="card"><div class="card-h"><div><h3 id="qlTrT">Trace a return</h3><p>Quality returns on this cell logged by the selected day, newest first</p></div></div><div id="qlTr"></div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Alarms so far</h3><p>Every alarm raised up to the selected day</p></div></div><div class="feed" id="qlAl" style="max-height:300px"></div></div>
        <div class="card"><div class="card-h"><div><h3>Learning curve</h3><p>Defect rate multiplier by operator tenure; the new hire on line ${C.NEW_LINE + 1}'s waistband</p></div></div>${canvasBox("qlLc", "short")}</div></div>
      <div class="callout small mt">Simulated: Kennebec Works, its operators and returns are fictional. The detection methods are ported from Stellar Grove research and checked against it. <a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></div>`;
    $("#qlPlay").onclick = () => {
      if (S.playing) { stop(); return; }
      if (S.T >= C.DAYS - 1) S.T = 0;
      S.playing = true; $("#qlPlay").innerHTML = "❚❚ Pause";
      S.timer = setInterval(() => { if (!$("#qlT")) return stop(); S.T = Math.min(C.DAYS - 1, S.T + 1); $("#qlT").value = S.T; $("#qlTV").textContent = `${S.T} · ${date(S.T)}`; draw(); if (S.T >= C.DAYS - 1) stop(); }, 260);
    };
    K.onSlider("qlT", (v) => { S.T = v; draw(); }, (v) => `${v} · ${date(v)}`);
    $("#qlHeat").addEventListener("click", (e) => { const c = e.target.closest("[data-cell]"); if (!c) return; const [kind, i, k] = c.dataset.cell.split(":"); S.sel = [kind, Number(i), Number(k)]; S.trace = null; draw(); });
    $("#qlTr").addEventListener("click", (e) => { const r = e.target.closest("[data-ret]"); if (!r) return; S.trace = Number(r.dataset.ret); draw(); });
    // learning curve
    const ts = [...Array(53).keys()];
    chart("qlLc", { type: "line", n: ts.length, xLabel: (i) => i + " wks", yFmt: (v) => v.toFixed(1) + "×", yMin: 0, series: [{ name: "Defect multiplier", y: ts.map((t) => Q.learn(t)), color: "var(--c1)", area: true }],
      vlines: [{ x: Math.min(52, Math.round(tenure(C.NEW_LINE, C.NEW_OP, S.T))), label: "New hire today", color: "var(--c5)" }] });
    draw();
    return null;
  }
  function stop() { S.playing = false; clearInterval(S.timer); const b = $("#qlPlay"); if (b) b.innerHTML = `${ICON.play} Play the 12 weeks`; }

  let sfChart = null, spcChart = null;
  function draw() {
    if (!$("#qlHeat")) return stop();
    const T = S.T, wk = Math.floor(T / 7);
    // storefront
    const vis = sf.slice(0, wk + 1), alarm = sfa[0] >= 0 && wk >= sfa[0];
    const spec = { type: "bar", bars: { labels: vis.map((_, i) => "Wk " + (i + 1)), values: vis.map((x) => x[2] * 100), colors: vis.map((_, i) => (sfa[0] === i ? "var(--crit)" : "var(--c4)")), name: "Quality share (%)" },
      xLabel: (i) => "Wk " + (i + 1), yFmt: (v) => v.toFixed(1) + "%", hlines: [{ y: sfa[1] * 100, label: "baseline", color: "var(--c1)" }] };
    if (sfChart) sfChart.update(spec); else sfChart = chart("qlSf", Object.assign({ animate: false }, spec));
    $("#qlSfS").innerHTML = alarm ? chip("Above baseline · cause unknown", "crit") : chip("Nothing unusual", "ok");
    // factory heat map at day T
    const sc = Q.scan(R, T), by = new Map(sc.map((c) => [c[0] + ":" + c[1] + ":" + c[2], c]));
    const mx = Math.max(C.SCAN_H * 1.5, ...sc.map((c) => c[5]));
    const cell = (c) => { const s = c[5], on = s > C.SCAN_H && c[3] >= C.SCAN_MIN, sel = S.sel[0] === c[0] && S.sel[1] === c[1] && S.sel[2] === c[2];
      return `<td data-cell="${c[0]}:${c[1]}:${c[2]}" class="${on ? "alarm" : ""} ${sel ? "sel" : ""}" style="background:${K.withAlpha(on ? "#e05f5f" : "#e08a5f", 0.06 + 0.8 * Math.min(1, s / mx))}" title="${esc(cellName(c[0], c[1], c[2]))}: ${c[3]} returns vs ${c[4].toFixed(1)} expected · score ${s.toFixed(1)}">${c[3] ? fmt.n(c[3]) : ""}</td>`; };
    $("#qlHeat").innerHTML = `<table class="heat ql"><thead><tr><th></th>${C.OPS.map((o) => `<th>${esc(o)}</th>`).join("")}</tr></thead><tbody>${[...Array(C.LINES).keys()].map((l) => `<tr><th>Line ${l + 1}</th>${C.OPS.map((_, k) => cell(by.get("line:" + l + ":" + k))).join("")}</tr>`).join("")}</tbody></table>
      <table class="heat ql mt"><tbody><tr><th>Washers</th>${[...Array(C.WASHERS).keys()].map((w) => cell(by.get("washer:" + w + ":" + C.WASH))).join("")}<td colspan="2"></td></tr></tbody></table>
      <div class="small muted mt">Numbers are quality returns on pairs made in the last ${C.WINDOW} days; red cells are past the alarm line. Click a cell.</div>`;
    const alarms = scanA.filter((a) => a[0] <= T);
    $("#qlScS").innerHTML = alarms.length ? chip(`${alarms.length} alarm${alarms.length > 1 ? "s" : ""} · cause named`, "crit") : chip("No alarms", "ok");
    // control chart for the selected line cell
    const [kind, i, k] = S.sel;
    if (kind === "line") {
      const days = []; for (let d = 0; d <= T; d++) if (Q.working(d)) days.push(d);
      const z = Q.ewma(days.map((d) => R.qc[d][i][k])), lim = Q.ewmaLimit();
      $("#qlSpcT").textContent = "Control chart · " + cellName(kind, i, k);
      $("#qlSpc").parentElement.style.display = "";
      const cs = { type: "line", n: days.length, xLabel: (j) => "Day " + days[j], yFmt: (v) => v.toFixed(2), series: [{ name: "EWMA", y: z, color: "var(--c1)" }], hlines: [{ y: lim, label: "limit", color: "var(--crit)" }], animate: false };
      if (spcChart) spcChart.update(cs); else spcChart = chart("qlSpc", cs);
      const a = spcA.find((x) => x[1] === i && x[2] === k);
      $("#qlSpcN").textContent = a ? (a[0] <= T ? `Crossed the limit on day ${a[0]} (${date(a[0])}).` : "Stays inside the limit so far.") : "Stays inside its limit for all 12 weeks.";
    } else {
      $("#qlSpcT").textContent = "Control chart · " + cellName(kind, i, k);
      $("#qlSpc").parentElement.style.display = "none";
      $("#qlSpcN").textContent = "No in-line measurement covers the wash house: this problem is only visible once returns are joined to the washer.";
    }
    // trace
    const rows = []; R.returns.forEach((r, idx) => { if (r[4] === 0 && r[1] <= T && (kind === "line" ? r[2] === i && r[5] === k : r[3] === i && r[5] === C.WASH)) rows.push(idx); });
    rows.sort((a, b) => R.returns[b][1] - R.returns[a][1]);
    $("#qlTrT").textContent = "Trace a return · " + cellName(kind, i, k);
    const pick = S.trace != null && rows.includes(S.trace) ? S.trace : rows[0];
    let h = rows.slice(0, 6).map((idx) => { const r = R.returns[idx]; return `<div class="feed-row ${idx === pick ? "on" : ""}" data-ret="${idx}" style="cursor:pointer"><span class="feed-dot" style="background:${r[6] ? "var(--crit)" : "var(--muted-fg)"}"></span><div><div class="feed-t">KW-${(r[0] * 1e5 + r[2] * 1e4 + idx).toString().slice(-7)} · “${esc(TEXT[r[5]])}”</div><div class="feed-s">Made ${date(r[0])} · returned ${date(r[1])}</div></div></div>`; }).join("");
    if (pick != null) {
      const r = R.returns[pick], l = r[2];
      h += `<div class="trace mt"><div class="small muted mb">Bundle path for the selected pair</div><div class="trace-row">${C.OPS.map((o, k2) => { const bad = (kind === "line" && k2 === k); return `<div class="tr-step ${bad ? "bad" : ""}"><b>${esc(o)}</b><span>${esc(R.names[l][k2])}</span><span>${tenure(l, k2, r[0]).toFixed(0)} wks</span></div>`; }).join("")}
        <div class="tr-step ${kind === "washer" ? "bad" : ""}"><b>Wash</b><span>Washer ${r[3] + 1}</span><span>${date(r[0])}</span></div><div class="tr-step"><b>Shipped</b><span>Line ${l + 1}</span><span>${date(r[0] + C.SHIP - 1)}</span></div><div class="tr-step bad"><b>Returned</b><span>${r[6] ? "defect" : "no defect found"}</span><span>${date(r[1])}</span></div></div></div>`;
    } else h += `<div class="empty small">No quality returns on this cell yet. Move the day forward.</div>`;
    $("#qlTr").innerHTML = h;
    // alarms feed + state
    const ev = [];
    spcA.filter((a) => a[0] <= T).forEach((a) => ev.push([a[0], "Control chart", cellName("line", a[1], a[2]), "warn"]));
    alarms.forEach((a) => ev.push([a[0], "Joined returns", cellName(a[1], a[2], a[3]), "crit"]));
    if (alarm) ev.push([sfa[0] * 7 + 6, "Storefront", "Quality share above baseline: cause unknown", "info"]);
    ev.sort((a, b) => b[0] - a[0]);
    $("#qlAl").innerHTML = ev.length ? ev.map(([d, who, what, cls]) => `<div class="feed-row"><span class="feed-dot" style="background:${cls === "crit" ? "var(--crit)" : cls === "warn" ? "var(--warn)" : "var(--primary)"}"></span><div><div class="feed-t">${esc(who)}: ${esc(what)}</div><div class="feed-s">Day ${d} · ${date(d)}</div></div></div>`).join("") : `<div class="empty small">No alarms yet. The drift starts on day ${C.DRIFT_DAY}.</div>`;
    const dd = T >= C.DRIFT_DAY ? `Drift running ${T - C.DRIFT_DAY + 1} days (${fmt.pct(Q.driftP(T), 1)} extra defects on line ${C.DRIFT_LINE + 1} seat seam)` : `${C.DRIFT_DAY - T} day${C.DRIFT_DAY - T > 1 ? "s" : ""} before the drift starts`;
    $("#qlState").textContent = dd;
  }

  root.QualityPage = { render };
})(window);
