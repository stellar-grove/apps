/* pages2.js — run monitor, results, plate design calculator, plasmid map, about */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, sparkSvg } = Kit;
  const L = Lab.L, A = Assay, C = HB_DATA.constants, ROWS = Lab.ROWS;
  const RESEARCH = "https://research.stellargrove.com/biosci/assay_fitting/";

  /* ---------------------------------------------------------------------- run monitor */
  function renderRun(view) {
    const running = L.runs.filter((r) => !r.done), want = (location.hash.match(/[?&]r=([^&]+)/) || [])[1];
    const r = L.runs.find((x) => x.id === want) || running[running.length - 1] || L.runs[L.runs.length - 1];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Instruments</div><h1>Run monitor</h1><p>Start a run and watch it happen: the reader sweeps the plate row by row, the kinetic read draws every well's growth curve, and the cycler builds amplification curves cycle by cycle.</p></div>
      <div class="row"><a class="btn" href="#/plate">${ICON.plate} Dose-response (designer)</a><button class="btn" id="rnGrowth">${ICON.leaf} Growth curve (18 h)</button><button class="btn" id="rnQpcr">${ICON.dna} qPCR (40 cycles)</button></div></div>
      <div class="tabs">${L.runs.slice(-5).map((x) => `<a href="#/run?r=${x.id}" class="${x === r ? "on" : ""}">${x.id} · ${esc(x.name)} ${x.done ? "✓" : "●"}</a>`).join("")}</div>
      <div class="grid g-3-2"><div class="card"><div class="card-h"><div><h3 id="rnT"></h3><p id="rnS"></p></div><span class="chip" id="rnChip"></span></div>
        <div class="row" style="flex-wrap:nowrap;margin-bottom:10px">${Kit.bar(0, "var(--brand)", "rn-bar")}<span class="small num" id="rnPct"></span></div>
        <div id="rnPlate">${plateSvg("rnSvg")}</div><div class="row small muted mt" id="rnScale"></div></div>
        <div class="stack"><div class="card"><div class="card-h"><h3 id="rnCt">Live readout</h3></div>${canvasBox("rnChart", "tall")}</div>
          <div class="card"><h3>Instrument log</h3><div id="rnLog" class="mono mt" style="max-height:180px;overflow:auto;font-size:11px"></div></div></div></div>`;
    const svg = $("#rnSvg");
    const startT = (type, name) => { const busy = L.runs.find((x) => !x.done && Lab.RUN_TYPES[x.type].instrument === Lab.RUN_TYPES[type].instrument); if (busy) { toast(`${Lab.RUN_TYPES[type].instrument} is busy with ${esc(busy.name)}.`); return; } Lab.act({ type: "run", run: type, name }); location.hash = "#/run?r=" + L.runs[L.runs.length - 1].id; if (type === "growth") Kit.Clock.setSpeed(60); if (type === "qpcr") Kit.Clock.setSpeed(10); if (!Kit.Clock.playing) Kit.Clock.play(); };
    $("#rnGrowth").onclick = () => startT("growth", "Strain growth panel");
    $("#rnQpcr").onclick = () => startT("qpcr", "Expression qPCR");
    if (!r) return null;
    $("#rnT").textContent = r.name; $("#rnS").textContent = `${Lab.RUN_TYPES[r.type].label} · ${r.plateId} · ${Lab.RUN_TYPES[r.type].instrument}`;
    let ch = null, lastN = -1;
    const head = svg.querySelector(".read-head");
    const refresh = () => {
      const p = Lab.progress(r), el = (L.t - r.start);
      $(".rn-bar .bar-fill").style.width = (p * 100).toFixed(1) + "%"; $("#rnPct").textContent = Math.round(p * 100) + "%";
      $("#rnChip").textContent = r.done ? "Complete" : "Running"; $("#rnChip").className = "chip " + (r.done ? "ok" : "info");
      const lines = [`${fmt.clock(new Date(Lab.START.getTime() + r.start * 60000))} START ${r.id} ${r.type.toUpperCase()} ${r.plateId}`];
      if (r.type === "dose") {
        const vals = Object.values(r.wells).map((w) => w.value), lo = Math.min(...vals), hi = Math.max(...vals);
        Object.entries(r.wells).forEach(([id, w]) => { const e = wellEl(svg, id); const shown = el >= w.at || r.done; if (shown && !e.dataset.on) { e.dataset.on = 1; e.style.fill = viridis((w.value - lo) / (hi - lo)); e.style.fillOpacity = 1; Kit.pop(e); } if (!shown) { e.style.fill = "var(--muted)"; } });
        const row = Math.min(7, Math.floor(p * 8));
        head.style.display = r.done ? "none" : "block"; head.setAttribute("y", 28 + row * 34);
        $("#rnScale").innerHTML = `<span>${lo.toFixed(2)}</span><span class="vir-bar"></span><span>${hi.toFixed(2)} A450</span>`;
        const n = Object.values(r.wells).filter((w) => el >= w.at || r.done).length;
        if (n !== lastN) {
          lastN = n;
          const cmps = Object.keys(r.fits).slice(0, 8);
          const pts = []; Object.values(r.wells).forEach((w) => { if (w.role === "sample" && (el >= w.at || r.done)) pts.push({ x: w.dose, y: w.value, color: CMP_COLOR[w.compound], r: 3.5 }); });
          if (!ch) ch = chart("rnChart", { type: "scatter", points: pts, xLog: true, xMin: 0.003, xMax: 200, yMin: 0, yMax: 2.8, xFmt: (v) => v >= 1 ? v + " µM" : v * 1000 + " nM", yFmt: (v) => v.toFixed(1), animate: false });
          else ch.update({ points: pts });
          $("#rnCt").textContent = `Readings so far: ${n} of 96 wells`;
        }
        for (let k = 0; k < Math.min(8, Math.floor(p * 8) + 1); k++) lines.push(`READ row ${ROWS[k]} ${k < Math.floor(p * 8) || r.done ? "OK" : "…"}`);
        if (r.done) lines.push(`QC Z'=${r.qc.z.toFixed(3)} ${r.qc.z > 0.5 ? "PASS" : "FAIL"}`, `FIT 4PL ${Object.values(r.fits).filter((f) => f.ok).length}/${Object.keys(r.fits).length} converged`);
      } else if (r.type === "growth") {
        const k = Math.min(r.times.length, Math.floor(el / 30) + 1);
        Object.entries(r.wells).forEach(([id, w]) => { const e = wellEl(svg, id); const v = w.od[Math.max(0, k - 1)]; e.style.fill = viridis(v / 1.6); e.style.fillOpacity = 1; });
        $("#rnScale").innerHTML = `<span>0</span><span class="vir-bar"></span><span>1.6 OD600</span>`;
        if (k !== lastN) {
          lastN = k;
          const ids = ["A1", "A4", "A7", "A10", "D7"].filter((id) => r.wells[id]);
          const series = ids.map((id, i) => ({ name: (r.wells[id].contam ? "⚠ " : "") + r.wells[id].strain.split(" ").slice(-1)[0] + " " + id, y: r.wells[id].od.map((v, j) => (j < k ? v : NaN)), color: ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"][i] }));
          if (!ch) ch = chart("rnChart", { type: "line", n: r.times.length, xLabel: (i) => r.times[i] + " h", yMin: 0, yFmt: (v) => v.toFixed(1), series, animate: false });
          else ch.update({ series });
          $("#rnCt").textContent = `OD600 at ${r.times[k - 1]} h`;
        }
        lines.push(`KINETIC read ${k}/${r.times.length} every 30 min · 37 °C · shaking`);
      } else {
        const cyc = Math.min(40, Math.floor(el / (r.minutes / 40)));
        Object.entries(r.wells).forEach(([id, w]) => { const e = wellEl(svg, id); e.style.fill = viridis((w.fl[cyc] - 0.02) / 0.9); e.style.fillOpacity = 1; });
        $("#rnScale").innerHTML = `<span>baseline</span><span class="vir-bar"></span><span>plateau fluorescence</span>`;
        if (cyc !== lastN) {
          lastN = cyc;
          const ids = ["A1", "B1", "C1", "D1", "E1", "F1", "G1", "H1", "B6", "D9", "F11"];
          const series = ids.map((id, i) => ({ name: i < 7 && i % 3 === 0 ? r.wells[id].sample : i === 8 ? "Unknowns" : "", y: r.wells[id].fl.map((v, j) => (j <= cyc ? v : NaN)), color: i < 7 ? "var(--c2)" : i === 7 ? "var(--muted-fg)" : "var(--c1)", width: 1.5 }));
          if (!ch) ch = chart("rnChart", { type: "line", n: 41, xLabel: (i) => "" + i, yMin: 0, yMax: 1.05, yFmt: (v) => v.toFixed(1), series, hlines: [{ y: 0.1, label: "threshold", color: "var(--crit)" }], animate: false, legend: false });
          else ch.update({ series });
          $("#rnCt").textContent = `Amplification · cycle ${cyc} of 40`;
        }
        lines.push(`CYCLE ${cyc}/40 · 95 °C 15 s · 60 °C 60 s`);
      }
      if (r.done) lines.push(`${fmt.clock(new Date(Lab.START.getTime() + (r.start + r.minutes) * 60000))} END ${r.id} → results`);
      $("#rnLog").innerHTML = lines.map(esc).join("<br>");
      if (r.done && !r._shownDone && L.t - (r.start + r.minutes) < 2) { r._shownDone = true; toast(`${esc(r.name)} complete. <a href="#/results/${r.id}">See the results →</a>`); }
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- results */
  function renderResults(view, seg2) {
    const done = L.runs.filter((r) => r.done);
    const r = done.find((x) => x.id === seg2[1]) || done[done.length - 1];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Analysis</div><h1>Results</h1><p>Every run is analysed the moment it finishes, with the same fitting code as the research (checked against Python on every build).</p></div>
      <div class="tabs" style="margin:0">${done.map((x) => `<a href="#/results/${x.id}" class="${x === r ? "on" : ""}">${x.id} · ${esc(x.name)}</a>`).join("")}</div></div><div id="rsBody"></div>`;
    if (!r) { $("#rsBody").innerHTML = '<div class="card empty">No finished runs yet.</div>'; return null; }
    if (r.type === "dose") doseResults(r); else if (r.type === "growth") growthResults(r); else qpcrResults(r);
    return null;
  }
  function doseResults(r) {
    const fits = r.fits, names = Object.keys(fits);
    const zOk = r.qc.z > 0.5;
    const rows = r.layout ? Object.values(r.wells) : [];
    const edgeRes = [], midRes = [];
    names.forEach((n) => { const f = fits[n]; rows.filter((w) => w.compound === n && w.role === "sample").forEach((w) => { const res = Math.log(w.value / A.fourPL(w.dose, f.bottom, f.top, f.log_ec50, f.hill)); const id = Object.keys(r.wells).find((k) => r.wells[k] === w); const rr = ROWS.indexOf(id[0]), cc = Number(id.slice(1)) - 1; (rr === 0 || rr === 7 || cc === 1 || cc === 10 ? edgeRes : midRes).push(Math.abs(res)); }); });
    const edgeFlag = edgeRes.length && Kit.mean(edgeRes) > 1.6 * Kit.mean(midRes);
    $("#rsBody").innerHTML = `<div class="grid g4">${kpi(ICON.shield + "Plate QC (Z′)", `<span id="rsZ">0</span>`, zOk ? "excellent (> 0.5)" : "fails: controls overlap", zOk ? "good" : "alert")}${kpi("Curves fitted", `${names.filter((n) => fits[n].ok).length} / ${names.length}`, "4PL, Levenberg-Marquardt")}
        ${kpi("Control CV", `${fmt.pct(r.qc.cvPos, 1)} / ${fmt.pct(r.qc.cvNeg, 1)}`, "positive / negative")}${kpi("Edge check", edgeFlag ? "Edge effect" : "Clean", edgeFlag ? "edge wells deviate from the fits: evaporation?" : "edge residuals in line with inner wells", edgeFlag ? "alert" : "")}</div>
      ${!zOk ? `<div class="callout warn mt">Z′ of ${r.qc.z.toFixed(2)} means the positive and negative controls aren't separated enough to trust this plate. Check the positive control's reagent and repeat.</div>` : ""}
      <div class="grid g4 mt" id="rsCurves">${names.map((n, i) => `<div class="card curve-card"><div class="row" style="justify-content:space-between"><b><i class="sw" style="background:${CMP_COLOR[n]}"></i> ${esc(n)}</b>${fits[n].ok ? chip("fit", "ok") : chip("no fit", "crit")}</div>
        <div class="chart-box mini"><canvas id="rc${i}"></canvas></div><div class="ec50"><span class="small muted">EC50</span> <b id="re${i}">—</b></div>
        <div class="small muted">${fits[n].ok ? `95% CI ${conc(fits[n].ci[0])}–${conc(fits[n].ci[1])} · Hill ${fits[n].hill.toFixed(2)} · R² ${fits[n].r2.toFixed(3)}` : "No sigmoid in the tested range"}</div></div>`).join("")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Raw plate</h3><p>Absorbance at 450 nm</p></div></div>${plateSvg("rsSvg")}</div>
        <div class="card"><div class="card-h"><h3>All compounds</h3></div><table><thead><tr><th>Compound</th><th class="r">EC50</th><th class="r">95% CI</th><th class="r">Hill</th><th class="r">R²</th></tr></thead><tbody>
        ${names.map((n) => { const f = fits[n]; return `<tr><td><i class="sw" style="background:${CMP_COLOR[n]}"></i> ${esc(n)}</td><td class="r">${f.ok ? conc(f.ec50) : "—"}</td><td class="r small">${f.ok ? conc(f.ci[0]) + "–" + conc(f.ci[1]) : ""}</td><td class="r">${f.hill.toFixed(2)}</td><td class="r">${f.r2.toFixed(3)}</td></tr>`; }).join("")}</tbody></table>
        <p class="small muted mt">Planted EC50s for comparison: ${C.compounds.map((c) => `${c[0]} ${conc(c[1])}`).join(" · ")}.</p></div></div>`;
    countUp($("#rsZ"), r.qc.z, (v) => v.toFixed(2), 900);
    names.forEach((n, i) => {
      const f = fits[n], xs = [];
      for (let k = 0; k <= 60; k++) xs.push(Math.pow(10, -2.6 + k * (4.9 / 60)));
      setTimeout(() => {
        chart("rc" + i, { type: "scatter", xLog: true, xMin: 0.002, xMax: 200, yMin: 0, yMax: 2.9, hoverPoint: true, xFmt: (v) => v >= 1 ? v + "µM" : (v * 1000) + "nM",
          points: f.x.map((x, k) => ({ x, y: f.y[k], color: CMP_COLOR[n], r: 3.2, label: `${conc(x)}: ${f.y[k].toFixed(3)}` })),
          curves: f.ok ? [{ x: xs, y: xs.map((x) => A.fourPL(x, f.bottom, f.top, f.log_ec50, f.hill)), color: CMP_COLOR[n], width: 2 }] : [],
          vlines: f.ok ? [{ x: f.ec50, color: "var(--muted-fg)" }] : [] });
        if (f.ok) countUp($("#re" + i), f.ec50, (v) => conc(v), 800); else $("#re" + i).textContent = "—";
      }, i * 120);
    });
    const svg = $("#rsSvg"), vals = Object.values(r.wells).map((w) => w.value), lo = Math.min(...vals), hi = Math.max(...vals);
    Object.entries(r.wells).forEach(([id, w]) => { const e = wellEl(svg, id); e.style.fill = viridis((w.value - lo) / (hi - lo)); e.style.fillOpacity = 1; e.innerHTML = `<title>${id}: ${w.value.toFixed(3)}${w.role === "sample" ? " · " + w.compound + " " + conc(w.dose) : " · " + ROLE[w.role][0]}</title>`; });
  }
  function growthResults(r) {
    const ids = Object.keys(r.wells).filter((id) => r.wells[id].role === "sample");
    const res = Object.fromEntries(ids.map((id) => [id, A.growthRate(r.times, r.wells[id].od)]));
    const strains = [...new Set(ids.map((id) => r.wells[id].strain))];
    const outlier = ids.filter((id) => res[id].mu > 1.35 * Kit.mean(ids.filter((j) => r.wells[j].strain === r.wells[id].strain).map((j) => res[j].mu)));
    $("#rsBody").innerHTML = `<div class="grid g4">${strains.map((s) => { const m = ids.filter((id) => r.wells[id].strain === s).map((id) => res[id].mu); return kpi(esc(s), `${Kit.mean(m).toFixed(2)} /h`, `doubling ${fmt.n(Math.log(2) / Kit.mean(m) * 60, 0)} min · ${m.length} wells`); }).join("")}</div>
      ${outlier.length ? `<div class="callout warn mt">${outlier.length} well${outlier.length > 1 ? "s" : ""} (${outlier.join(", ")}) grew far faster than ${outlier.length > 1 ? "their" : "its"} replicates: likely contamination. Flagged for review; still included in the strain means above.</div>` : ""}
      <div class="card mt"><div class="card-h"><div><h3>Every well</h3><p>OD600 over 18 h; colour shows max growth rate</p></div></div><div class="spark-grid">${[...Array(8)].map((_, rr) => [...Array(12)].map((__, cc) => { const id = ROWS[rr] + (cc + 1), w = r.wells[id], g = res[id]; return `<div class="sg-cell ${outlier.includes(id) ? "flag" : ""}" title="${id} · ${esc(w.strain)}${g ? ` · μ ${g.mu.toFixed(2)}/h · lag ${g.lag.toFixed(1)} h` : " · blank"}"><span>${id}</span>${sparkSvg(w.od, { w: 74, h: 30, color: g ? viridis(g.mu / 1.4) : "var(--muted-fg)" })}</div>`; }).join("")).join("")}</div></div>`;
  }
  function qpcrResults(r) {
    const thr = 0.1, ws = Object.entries(r.wells);
    const ct = Object.fromEntries(ws.map(([id, w]) => [id, A.ctValue(w.fl, thr)]));
    const std = ws.filter(([id, w]) => w.role === "std" && isFinite(ct[id]));
    const sc = A.standardCurve(std.map(([, w]) => Math.log10(w.n0)), std.map(([id]) => ct[id]));
    const unk = ws.filter(([, w]) => w.role === "unknown");
    $("#rsBody").innerHTML = `<div class="grid g4">${kpi("Efficiency", fmt.pct(sc.eff, 1), "from the standard curve", sc.eff > 0.9 && sc.eff < 1.1 ? "good" : "alert")}${kpi("Slope", sc.slope.toFixed(2) + " cycles/log", "ideal −3.32")}${kpi("R²", sc.r2.toFixed(4), "7 standards × 3")}${kpi("No-template controls", ws.filter(([, w]) => w.role === "ntc").every(([id]) => !isFinite(ct[id])) ? "Clean" : "Amplified!", "no signal expected")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Standard curve</h3></div>${canvasBox("qsc")}</div>
        <div class="card"><div class="card-h"><h3>Unknowns</h3></div><div class="table-wrap scroll" style="max-height:300px"><table><thead><tr><th>Well</th><th>Sample</th><th class="r">Ct</th><th class="r">Copies (estimated)</th><th class="r">Copies (planted)</th></tr></thead><tbody>
        ${unk.map(([id, w]) => `<tr><td>${id}</td><td>${esc(w.sample)}</td><td class="r">${ct[id].toFixed(2)}</td><td class="r">${fmt.n(Math.pow(10, (ct[id] - sc.intercept) / sc.slope), 0)}</td><td class="r muted">${fmt.n(w.n0, 0)}</td></tr>`).join("")}</tbody></table></div></div></div>`;
    chart("qsc", { type: "scatter", points: std.map(([id, w]) => ({ x: Math.log10(w.n0), y: ct[id], color: "var(--c2)", label: `${w.sample}: Ct ${ct[id].toFixed(2)}` })).concat(unk.map(([id, w]) => ({ x: (ct[id] - sc.intercept) / sc.slope, y: ct[id], color: "var(--c1)", r: 2.5, alpha: .5, label: `${id}: Ct ${ct[id].toFixed(2)}` }))),
      curves: [{ x: [1, 7.5], y: [sc.intercept + sc.slope, sc.intercept + 7.5 * sc.slope], color: "var(--c5)", name: `Fit: ${fmt.pct(sc.eff, 1)} efficiency` }], xMin: 1, xMax: 7.5, xFmt: (v) => "10^" + v.toFixed(0), yFmt: (v) => v.toFixed(0) });
  }

  /* ---------------------------------------------------------------------- design calculator */
  const DC = { doses: 10, reps: 1, place: "centred" };
  function renderDesign(view) {
    const T = HB_DATA.design;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Plan the experiment</div><h1>Plate design calculator</h1><p>How precisely will a design pin down EC50? From ${300} simulated plates per design in the research, and checkable here: run 40 fits live with the same code.</p></div></div>
      <div class="grid g2"><div class="card hero"><h3>Your design</h3><div class="row mt">${seg("dcD", [[6, "6 doses"], [8, "8"], [10, "10"], [12, "12"]], DC.doses)}</div><div class="row mt">${seg("dcR", [[1, "1 replicate"], [2, "2"], [3, "3"]], DC.reps)}</div><div class="row mt">${seg("dcP", [["centred", "Range centred on EC50"], ["off-centre", "EC50 near top dose"]], DC.place)}</div>
        <div class="grid g3 mt" id="dcK"></div><button class="btn primary mt" id="dcSim">${ICON.play} Simulate 40 plates</button><div class="small muted mt" id="dcNote"></div></div>
        <div class="card"><div class="card-h"><div><h3>40 simulated fits</h3><p>Each bar is one plate's 95% interval for EC50; the dashed line is the planted 900 nM</p></div><span class="chip" id="dcCov"></span></div><div id="dcBars" class="ci-bars"></div></div></div>
      <div class="card mt"><div class="card-h"><h3>Every design in the study</h3></div><table><thead><tr><th>Design</th><th class="r">Wells</th><th class="r">Centred: width</th><th class="r">Coverage</th><th class="r">Failed</th><th class="r">Near top dose: width</th><th class="r">Failed</th></tr></thead><tbody>
        ${T.filter((d) => d.placement === "centred").map((c) => { const o = T.find((d) => d.placement !== "centred" && d.doses === c.doses && d.reps === c.reps); return `<tr><td>${c.doses} × ${c.reps}</td><td class="r">${c.wells}</td><td class="r">${c.width.toFixed(2)}×</td><td class="r">${fmt.pct(c.cover)}</td><td class="r">${fmt.pct(c.fail)}</td><td class="r">${o.width.toFixed(2)}×</td><td class="r">${fmt.pct(o.fail)}</td></tr>`; }).join("")}</tbody></table></div>`;
    const upd = () => {
      const d = T.find((x) => x.doses === DC.doses && x.reps === DC.reps && x.placement === DC.place);
      $("#dcK").innerHTML = d ? kpi("Median CI width", d.width.toFixed(2) + "×", "upper ÷ lower bound") + kpi("Coverage", fmt.pct(d.cover), "nominal 95%", d.cover < .9 ? "alert" : "") + kpi("Failed fits", fmt.pct(d.fail), "", d.fail > .05 ? "alert" : "") : `<div class="small muted" style="grid-column:1/-1">That combination wasn't in the study; simulate it live.</div>`;
    };
    upd();
    onSeg("dcD", (v) => { DC.doses = Number(v); upd(); }); onSeg("dcR", (v) => { DC.reps = Number(v); upd(); }); onSeg("dcP", (v) => { DC.place = v; upd(); });
    $("#dcSim").onclick = () => {
      const rng = Kit.RNG(Date.now() % 100000), ec = 0.9, out = [];
      const top = DC.place === "centred" ? 0.9 * Math.pow(3, (DC.doses - 1) / 2) : 0.9 * 3;
      for (let k = 0; k < 40; k++) {
        const x = [], y = [];
        for (let i = 0; i < DC.doses; i++) for (let j = 0; j < DC.reps; j++) { const d = top / Math.pow(3, i); x.push(d); y.push(A.fourPL(d, C.BOTTOM, C.TOP, Math.log10(ec), 1) * Math.exp(rng.normal(0, C.NOISE_CV))); }
        out.push(A.fit4pl(x, y));
      }
      const lo = -1.3, hi = 0.9, X = (v) => Kit.clamp((Math.log10(v) - lo) / (hi - lo), 0, 1) * 100;
      $("#dcBars").innerHTML = `<div class="ci-truth" style="left:${X(ec)}%"></div>` + out.map((f, k) => `<div class="ci-row" style="animation-delay:${k * 30}ms">${f.ok ? `<i style="left:${X(f.ci[0])}%;width:${Math.max(.6, X(f.ci[1]) - X(f.ci[0]))}%;background:${f.ci[0] <= ec && ec <= f.ci[1] ? "var(--c1)" : "var(--crit)"}"></i><b style="left:${X(f.ec50)}%"></b>` : `<span class="small crit-txt">fit failed</span>`}</div>`).join("") +
        `<div class="ci-axis"><span>50 nM</span><span>500 nM</span><span>5 µM</span></div>`;
      const ok = out.filter((f) => f.ok), cov = ok.filter((f) => f.ci[0] <= ec && ec <= f.ci[1]).length;
      $("#dcCov").textContent = `${cov}/${ok.length} cover the truth · ${40 - ok.length} failed`;
      $("#dcNote").textContent = `Median width this batch: ${ok.length ? Kit.quantile(ok.map((f) => f.ci[1] / f.ci[0]).sort((a, b) => a - b), .5).toFixed(2) : "—"}×`;
    };
    return null;
  }

  /* ---------------------------------------------------------------------- plasmid map */
  const PLASMID = { name: "pHB-GFP-12", bp: 4731, features: [
    { name: "CMV promoter", start: 235, end: 823, color: "var(--c3)", kind: "promoter" }, { name: "MCS", start: 880, end: 960, color: "var(--muted-fg)", kind: "site" },
    { name: "EGFP", start: 990, end: 1709, color: "var(--c4)", kind: "gene" }, { name: "SV40 poly(A)", start: 1860, end: 1981, color: "var(--c6)", kind: "terminator" },
    { name: "f1 ori", start: 2040, end: 2468, color: "var(--c2)", kind: "origin" }, { name: "AmpR", start: 2900, end: 3760, color: "var(--c5)", kind: "gene", rev: true },
    { name: "pUC ori", start: 3930, end: 4518, color: "var(--c1)", kind: "origin" }],
    sites: [["NheI", 870], ["EcoRI", 912], ["BamHI", 931], ["XhoI", 948], ["NotI", 1716], ["ScaI", 3315], ["PvuI", 3205]] };
  function renderPlasmid(view) {
    let rot = 0;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Sequences</div><h1>Plasmid map: ${PLASMID.name}</h1><p>A reporter plasmid from the DNA freezer, ${fmt.n(PLASMID.bp)} bp. Hover a feature to lift it; click to rotate it to the top and read its sequence.</p></div></div>
      <div class="grid g-1-2"><div class="card" style="display:grid;place-items:center"><svg id="pmSvg" viewBox="-230 -230 460 460" style="width:100%;max-width:520px"></svg></div>
        <div class="stack"><div class="card" id="pmInfo"><h3>Features</h3><div class="mt">${PLASMID.features.map((f, i) => `<a href="#" class="row pm-row" data-f="${i}" style="padding:6px 0;border-bottom:1px solid var(--border);color:inherit"><i class="sw" style="background:${f.color}"></i><b>${f.name}</b><span class="spacer"></span><span class="small muted">${f.start}–${f.end} · ${f.end - f.start + 1} bp${f.rev ? " · reverse" : ""}</span></a>`).join("")}</div></div>
        <div class="card"><h3 id="pmSeqT">Sequence</h3><div class="mono seq mt" id="pmSeq"></div></div></div></div>`;
    const rng = Kit.RNG(4731), seq = [...Array(PLASMID.bp)].map(() => "ACGT"[Math.floor(rng.u() * 4)]).join("");
    const svg = $("#pmSvg"), R = 160, ang = (bp) => (bp / PLASMID.bp) * 360 - 90;
    const arc = (r0, r1, a0, a1) => { const p = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]; const large = a1 - a0 > 180 ? 1 : 0; const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0); return `M${x0} ${y0}A${r1} ${r1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${large} 0 ${x3} ${y3}Z`; };
    let s = `<g id="pmRot" style="transition:transform .7s cubic-bezier(.2,.7,.2,1)"><circle r="${R}" fill="none" stroke="var(--border)" stroke-width="3"/>`;
    for (let k = 0; k < PLASMID.bp; k += 500) { const a = ang(k) * Math.PI / 180; s += `<line x1="${(R - 6) * Math.cos(a)}" y1="${(R - 6) * Math.sin(a)}" x2="${(R + 6) * Math.cos(a)}" y2="${(R + 6) * Math.sin(a)}" stroke="var(--muted-fg)"/><text x="${(R - 22) * Math.cos(a)}" y="${(R - 22) * Math.sin(a)}" class="pm-tick" text-anchor="middle" dominant-baseline="middle">${k}</text>`; }
    PLASMID.features.forEach((f, i) => { s += `<path class="pm-feat" data-f="${i}" d="${arc(R - 12, R + 12, ang(f.start), ang(f.end))}" fill="${f.color}"><title>${f.name}</title></path>`; const m = ang((f.start + f.end) / 2) * Math.PI / 180; s += `<text x="${(R + 34) * Math.cos(m)}" y="${(R + 34) * Math.sin(m)}" class="pm-lab" text-anchor="middle" dominant-baseline="middle">${f.name}</text>`; });
    PLASMID.sites.forEach(([n, bp]) => { const a = ang(bp) * Math.PI / 180; s += `<line x1="${(R + 12) * Math.cos(a)}" y1="${(R + 12) * Math.sin(a)}" x2="${(R + 22) * Math.cos(a)}" y2="${(R + 22) * Math.sin(a)}" stroke="var(--fg)"/>`; });
    s += `</g><text y="-6" text-anchor="middle" class="pm-name">${PLASMID.name}</text><text y="16" text-anchor="middle" class="pm-tick">${fmt.n(PLASMID.bp)} bp</text>`;
    svg.innerHTML = s;
    const pick = (i) => {
      const f = PLASMID.features[i], mid = (f.start + f.end) / 2; rot = -((mid / PLASMID.bp) * 360);
      $("#pmRot").style.transform = `rotate(${rot}deg)`; $("#pmRot").querySelectorAll(".pm-lab").forEach((t) => { t.style.transform = ""; });
      $$(".pm-feat").forEach((p) => p.classList.toggle("on", p.dataset.f == i));
      $("#pmSeqT").textContent = `${f.name} · ${f.start}–${f.end}`;
      const sub = seq.slice(f.start - 1, Math.min(f.end, f.start + 359));
      $("#pmSeq").innerHTML = sub.match(/.{1,60}/g).map((l, k) => `<div><span class="muted">${String(f.start + k * 60).padStart(5, " ")}</span> ${l.match(/.{1,10}/g).join(" ")}</div>`).join("") + (f.end - f.start > 360 ? '<div class="muted">…</div>' : "");
    };
    $$("[data-f]").forEach((el) => el.addEventListener("click", (e) => { e.preventDefault(); pick(Number(el.dataset.f)); }));
    pick(2);
    return null;
  }

  /* ---------------------------------------------------------------------- about */
  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Bench Lab is a Stellar Grove prototype of a small lab's information system (a LIMS) for a fictional assay core, Halyard Bio.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt">
        <div class="step"><div><b>Sample storage you can drill into:</b> freezer → rack → box → tube, ${fmt.n(L.samples.size)} samples, with temperatures that drift, alarm and recover.</div></div>
        <div class="step"><div><b>A plate designer</b> with painting and dilution series, sent to a simulated reader that sweeps the plate row by row.</div></div>
        <div class="step"><div><b>Real analysis:</b> 4PL dose-response by Levenberg-Marquardt, Z′ plate QC, an edge-effect check, max-slope growth rates and qPCR standard curves.</div></div>
        <div class="step"><div><b>Design guidance from the research:</b> how doses, replicates and placement change EC50 precision, with a live simulator.</div></div></div></div>
        <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">biosci/assay_fitting/model.py</span> defines the curves and a hand-written Levenberg-Marquardt fitter; <span class="mono">js/assay.js</span> ports it line for line and <span class="mono">check.js</span> refits the research's own plate in Node and fails if any parameter drifts. The lab itself (<span class="mono">js/lab.js</span>) runs from a seed, so Share links replay the exact moment.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(HB_DATA.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table>
        <p class="small mt"><a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything is simulated: Halyard Bio, its people, compounds, samples and results are fictional. Generic biology (EGFP, AmpR, E. coli K-12) is used only as familiar labels.</div>`;
    return null;
  }

  Object.assign(window, { renderRun, renderResults, renderDesign, renderPlasmid, renderAbout, RESEARCH });
})();
