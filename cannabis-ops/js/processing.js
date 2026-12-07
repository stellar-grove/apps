/* processing.js — the processor's pages: Production floor (live stations, today's work), Runs & yields (extraction,
   distillation and rosin runs with lot genealogy), Products & dosing (bill of materials, unit cost, the 10 mg / 100 mg
   rule, a dosing calculator, today's gummy QC decision) and Sales & compliance. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, chart, canvasBox, ICON, drawer, toast } = Kit;
  const C = Catalog, Pr = Proc, R = MD_RULES, TODAY = C.TODAY, LB = Pr.LB, S = Pr.S;
  const dLabel = (d) => C.dateOf(d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const clock = (t) => fmt.clock(new Date(Pr.START.getTime() + t * 60000));
  const months = History.MONTHS.slice(0, 13).map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) + (d.getUTCMonth() === 0 || d.getUTCMonth() === 10 ? " ’" + String(d.getUTCFullYear()).slice(2) : ""));
  const allSales = () => S.hist.concat(S.sales);
  const prog = (a, b) => Math.max(0, Math.min(1, (S.t - a) / (b - a)));

  /* ---------------------------------------------------------------- production floor */
  function station(id, name, body, p, alarm, extra = "") {
    return `<div class="room ${alarm ? "alarm" : ""}" style="grid-area:${id}" data-st="${id}"><div class="row"><b>${name}</b><span class="spacer"></span>${p != null && p > 0 && p < 1 ? '<span class="lamp" style="background:var(--ok);box-shadow:0 0 6px var(--ok)"></span>' : '<span class="lamp"></span>'}</div>${body}${p != null ? `<div class="rt-prog"><i style="width:${(p * 100).toFixed(1)}%"></i></div>` : ""}${extra}</div>`;
  }
  function floorHtml() {
    const hc = S.hc, ds = S.dist, rs = S.rosin, gm = S.gummy, fl = S.fill, lel = Pr.lel(S.t), alarm = S.t >= S.alarm.at && (S.alarm.clearedAt == null || lel > 10);
    const crude = hc.lb * LB * hc.yield * prog(hc.start, hc.end);
    return [
      station("INTAKE", "Intake & vault", `<div class="small muted">${S.intake.done ? `Trim received from ${S.opts.grow ? "Bayleaf Farms (affiliated)" : "Sandpiper Growers"}` : `Trim delivery due ${clock(S.intake.at)}`}</div><div class="rt-env"><span>${S.lots.filter((l) => l.left > 0.5).length} input lots open</span></div>`, null),
      station("BOOTH", "Extraction booth (C1D1)", `<div class="small muted">${hc.done ? "Run complete · loop idle" : `Hydrocarbon run · ${hc.lb} lb trim`}${S.alarm.clearedAt == null && S.t >= S.alarm.at ? " · <b class='crit-txt'>shut down</b>" : ""}</div><div class="rt-env"><span>${(crude / 1000).toFixed(2)} kg crude</span><span class="${lel > 10 ? "crit-txt" : ""}">LEL ${lel.toFixed(0)}%</span></div>`, prog(hc.start, hc.end), alarm, alarm ? `<button class="btn small danger mt" data-clear="1">Inspect & clear</button>` : ""),
      station("OVEN", "Purge ovens", `<div class="small muted">${hc.done ? "Purging today's crude under vacuum" : "Yesterday's crude purging"}</div><div class="rt-env"><span>${(98 + Math.sin(S.t / 9)).toFixed(1)}°F</span><span>−29.5 inHg</span></div>`, null),
      station("STILL", "Distillation", `<div class="small muted">${S.t < ds.start ? `Starts ${clock(ds.start)}` : ds.done ? "Run complete" : "Short-path still running"} · ${(ds.g / 1000).toFixed(1)} kg crude in</div><div class="rt-env"><span>${(ds.g * ds.yield * prog(ds.start, ds.end) / 1000).toFixed(2)} kg distillate</span><span>${S.t >= ds.start && !ds.done ? (172 + 4 * Math.sin(S.t / 5)).toFixed(0) + "°C head" : "idle"}</span></div>`, prog(ds.start, ds.end)),
      station("ROSIN", "Rosin press", `<div class="small muted">${S.t < rs.start ? `Starts ${clock(rs.start)}` : rs.done ? "Pressed" : "Pressing flower smalls"} · ${rs.lb} lb in</div><div class="rt-env"><span>${(rs.lb * LB * rs.yield * prog(rs.start, rs.end)).toFixed(0)} g rosin</span><span>${S.t >= rs.start && !rs.done ? "200°F plates" : ""}</span></div>`, prog(rs.start, rs.end)),
      station("KITCHEN", "Edibles kitchen", `<div class="small muted">${gm.packs.toLocaleString()} packs of gummies (10 × 10 mg) · edibles permit</div><div class="rt-env"><span class="${S.t >= gm.qc ? "crit-txt" : ""}">${S.t >= gm.qc ? `QC ${gm.measured} mg/serving` : "dosing"}</span><span>${gm.decision ? gm.decision : S.t >= gm.qc ? "on hold" : ""}</span></div>`, gm.decision ? 1 : prog(gm.start, gm.qc), S.t >= gm.qc && !gm.decision),
      station("FILL", "Cart filling", `<div class="small muted">${fl.done.toLocaleString()} of ${fl.carts.toLocaleString()} distillate carts filled</div><div class="rt-env"><span>0.5 g · 0.45 g distillate + 0.05 g terpenes</span></div>`, fl.done / fl.carts),
      station("PACK", "Packaging & QA", `<div class="small muted">${S.coa.done ? "Cart batch COA passed · released" : `COA due ${clock(S.coa.at)}`}</div><div class="rt-env"><span>${S.orders.length} manifests out today</span></div>`, null),
    ].join("");
  }
  function tasks() {
    const t = [["Extraction run", S.hc.done], ["Distillation", S.dist.done], ["Rosin press", S.rosin.done], ["Gummy batch QC decision", !!S.gummy.decision], ["Cart filling", S.fill.done >= S.fill.carts], ["COA for cart batch", S.coa.done], ["Trim intake", S.intake.done], ["Booth alarm cleared", S.t < S.alarm.at ? null : S.alarm.clearedAt != null]];
    return t.map(([a, ok]) => `<div class="task"><span>${a}</span><span class="spacer"></span>${ok == null ? chip("—", "") : chip(ok ? "done" : "pending", ok ? "ok" : "")}</div>`).join("");
  }
  function renderLab(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Bayleaf Labs · standard processor with an edibles permit (fictional)</div><h1>Production floor</h1><p>Trim becomes crude in the extraction booth, crude becomes distillate on the still, flower smalls become rosin on the press, and distillate becomes carts and gummies. Today's gummy batch fails its potency check at noon, and the booth's gas sensor trips at 15:10.</p></div></div>
      <div class="grid g4" id="plK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,2.2fr) minmax(300px,1fr)"><div class="card"><div class="floor lab" id="plMap"></div><div id="plGum" class="mt"></div></div>
        <div><div class="card"><h3>Today's work</h3><div class="mt" id="plTasks"></div></div><div class="card mt"><h3>Activity</h3><div class="feed mt" id="plFeed"></div></div></div></div>`;
    $("#plMap").onclick = (e) => { if (e.target.closest("[data-clear]")) { Pr.act({ type: "clear" }); toast("Booth inspected and cleared."); refresh(); } };
    const refresh = () => {
      if (!$("#plMap")) return;
      const inv = Pr.onHand(), units = inv.reduce((a, b) => a + b, 0), yr = S.runs.filter((r) => r.day >= TODAY - 365 && r.key === "hc");
      $("#plK").innerHTML = kpi(ICON.flask + "Trim extracted, 12 months", fmt.n(yr.reduce((a, r) => a + r.inLb, 0)) + " lb", `${yr.length} hydrocarbon runs`) + kpi(ICON.box + "Finished goods on hand", fmt.n(units) + " units", "released, all SKUs") + kpi(ICON.trend + "Distillate today", (S.dist.g * S.dist.yield * prog(S.dist.start, S.dist.end) / 1000).toFixed(2) + " kg", S.dist.done ? "run complete" : "still running") + kpi(ICON.alert + "Holds & alarms", String((S.t >= S.gummy.qc && !S.gummy.decision ? 1 : 0) + (S.t >= S.alarm.at && S.alarm.clearedAt == null ? 1 : 0)), "gummy QC, booth gas sensor", (S.t >= S.gummy.qc && !S.gummy.decision) || (S.t >= S.alarm.at && S.alarm.clearedAt == null) ? "alert" : "");
      $("#plMap").innerHTML = floorHtml();
      $("#plGum").innerHTML = S.t >= S.gummy.qc ? gummyCard() : "";
      wireGummy($("#plGum"), refresh);
      $("#plTasks").innerHTML = tasks();
      $("#plFeed").innerHTML = S.feed.slice(-12).reverse().map((f) => `<div class="fi ${f.cls}"><div class="row"><b>${esc(f.title)}</b><span class="spacer"></span><span class="small muted">${clock(f.t)}</span></div><div class="small muted">${esc(f.sub)}</div></div>`).join("") || '<div class="empty small">Quiet so far.</div>';
    };
    refresh();
    return refresh;
  }
  function gummyCard() {
    const g = S.gummy, pkg = g.measured * 10;
    return `<div class="callout ${g.decision ? "" : "warn"}"><b>Gummy batch QC: ${g.measured} mg THC per gummy, ${fmt.n(pkg)} mg per pack.</b> Adult-use edibles are capped at ${R.edible.perServing} mg a serving and ${R.edible.perPackage} mg a package; above either, the product is high potency and may only go to qualifying patients. ${g.decision ? `Decision: <b>${g.decision === "rework" ? "rework (re-melt and re-dose to 10 mg)" : "destroy"}</b>.` : `<div class="row mt"><button class="btn small primary" data-gum="rework">Rework: re-melt and re-dose</button><button class="btn small" data-gum="destroy">Destroy batch</button></div>`}</div>`;
  }
  function wireGummy(el, after) { if (!el) return; $$("[data-gum]", el).forEach((b) => b.onclick = () => { Pr.act({ type: "gummy", choice: b.dataset.gum }); after(); }); }

  /* ---------------------------------------------------------------- runs & yields */
  function openRun(r) {
    const made = r.key === "dist" ? Pr.SKUS.filter((s) => s.uses.dist).map((s) => s.name).join(", ") : r.key === "hc" ? `cured resin (${fmt.pct(Pr.P.resinShare)}) and crude for distillation` : "Rosin 1 g";
    drawer(`<div class="eyebrow">${esc(r.type)} · ${dLabel(r.day)}</div><h2>${r.id}</h2>`,
      `<div class="genealogy">${r.inputs.map((i) => `<div class="gn"><b>${esc(i.lot)}</b><div class="small muted">${esc(i.source)}${i.lb ? ` · ${i.lb.toFixed(1)} lb` : ` · ${fmt.n(i.g)} g`}</div></div>`).join("")}<div class="gn-arrow">→</div><div class="gn run"><b>${r.id}</b><div class="small muted">${esc(r.type)}</div></div><div class="gn-arrow">→</div><div class="gn"><b>${fmt.n(r.outG)} g</b><div class="small muted">${r.key === "hc" ? "crude" : r.key === "dist" ? "distillate" : "rosin"} · ${r.thc}% THC</div></div><div class="gn-arrow">→</div><div class="gn"><div class="small">${esc(made)}</div></div></div>
       <div class="grid g2 mt" style="gap:8px">${kpi("Yield", fmt.pct(r.yield, 1), r.key === "dist" ? "of crude mass" : "of input mass")}${kpi("Run cost", fmt.usd(r.cost), `${fmt.usd(r.costPerG, 2)} per g out`)}</div>
       <p class="small muted mt">Run cost carries the input's cost (trim or flower bought, or crude carried from extraction) plus labor, solvent, power, consumables, equipment depreciation and facility overhead for the run.</p>`, "", { width: 620 });
  }
  function renderRuns(view) {
    const yr = S.runs.filter((r) => r.day >= TODAY - 365), by = (k) => yr.filter((r) => r.key === k);
    const out = { hc: new Array(13).fill(0), dist: new Array(13).fill(0), rosin: new Array(13).fill(0) }, yl = { hc: new Array(13).fill(0), n: new Array(13).fill(0) };
    S.runs.forEach((r) => { const m = History.monthIndex(r.day); if (m < 0 || m > 12) return; out[r.key][m] += r.outG / 1000; if (r.key === "hc") { yl.hc[m] += r.yield; yl.n[m]++; } });
    const own = S.lots.filter((l) => l.affiliated && l.day >= TODAY - 365).reduce((a, l) => a + l.lb, 0), trim = S.lots.filter((l) => l.kind === "trim" && l.day >= TODAY - 365).reduce((a, l) => a + l.lb, 0);
    const avg = (xs, f) => xs.reduce((a, x) => a + f(x), 0) / xs.length;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Processor</div><h1>Runs & yields</h1><p>Every run with its inputs, outputs, yield and cost. Each run traces back to the input lots it consumed (genealogy) and forward to what it became.</p></div></div>
      <div class="grid g4">${kpi(ICON.flask + "Crude yield", fmt.pct(avg(by("hc"), (r) => r.yield), 1), `of trim mass, ${by("hc").length} runs in 12 months`)}${kpi(ICON.trend + "Distillate yield", fmt.pct(avg(by("dist"), (r) => r.yield), 1), "of crude mass")}${kpi(ICON.dollar + "Distillate cost", fmt.usd(by("dist").reduce((a, r) => a + r.cost, 0) / by("dist").reduce((a, r) => a + r.outG, 0), 2) + "/g", "fully loaded")}${kpi(ICON.leaf + "Trim from own grower", trim ? fmt.pct(own / trim) : "—", S.opts.grow ? `${fmt.n(own)} of ${fmt.n(trim)} lb, affiliated` : "no cultivator licence held")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Output by month</h3><span class="small muted">kg</span></div>${canvasBox("prO")}</div><div class="card"><div class="card-h"><h3>Crude yield by month</h3><span class="small muted">average of hydrocarbon runs</span></div>${canvasBox("prY")}</div></div>
      <div class="card mt"><div class="table-wrap"><table><thead><tr><th>Run</th><th>Type</th><th>Date</th><th>Input</th><th>From</th><th class="r">Output</th><th class="r">Yield</th><th class="r">THC</th><th class="r">Cost/g</th></tr></thead><tbody>${S.runs.slice().reverse().slice(0, 60).map((r, k) => `<tr class="click" data-r="${S.runs.length - 1 - k}"><td class="mono small nowrap">${r.id}</td><td>${esc(r.type)}</td><td>${dLabel(r.day)}</td><td>${r.inLb ? r.inLb + " lb" : fmt.n(r.inG) + " g crude"}</td><td class="small">${esc([...new Set(r.inputs.map((i) => i.source))].join(", "))}</td><td class="r">${fmt.n(r.outG)} g</td><td class="r">${fmt.pct(r.yield, 1)}</td><td class="r">${r.thc}%</td><td class="r">${fmt.usd(r.costPerG, 2)}</td></tr>`).join("")}</tbody></table></div><div class="small muted mt">Latest 60 of ${S.runs.length} runs.</div></div>`;
    chart("prO", { type: "bar", stacked: [{ name: "Crude", y: out.hc, color: "var(--c3)" }, { name: "Distillate", y: out.dist, color: "var(--c1)" }, { name: "Rosin", y: out.rosin, color: "var(--c4)" }], xLabel: (i) => months[i], yFmt: (v) => fmt.n(v, 0) });
    chart("prY", { type: "line", series: [{ name: "Crude yield", y: yl.hc.map((v, m) => yl.n[m] ? v / yl.n[m] : NaN), color: "var(--c3)", dots: true }], xLabel: (i) => months[i], yFmt: (v) => fmt.pct(v, 1) });
    $$("[data-r]", view).forEach((tr) => tr.onclick = () => openRun(S.runs[Number(tr.dataset.r)]));
    return null;
  }

  /* ---------------------------------------------------------------- products & dosing */
  function renderProducts(view) {
    const inv = Pr.onHand(), dc = S.runs.filter((r) => r.key === "dist" && r.day >= TODAY - 90), dCost = dc.reduce((a, r) => a + r.cost, 0) / dc.reduce((a, r) => a + r.outG, 0);
    const rows = Pr.SKUS.map((s, i) => { const bs = S.batches.filter((b) => b.sku === i && b.day >= TODAY - 90), uc = bs.reduce((a, b) => a + b.unitCost * b.units, 0) / bs.reduce((a, b) => a + b.units, 0), u28 = allSales().filter((x) => x.sku === i && x.day >= TODAY - 28).reduce((a, x) => a + x.units, 0);
      const pkg = s.mgServing ? s.mgServing * s.servings : null; return { s, i, uc, u28, pkg, ok: !s.mgServing || (s.mgServing <= R.edible.perServing && pkg <= R.edible.perPackage) }; });
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Processor</div><h1>Products & dosing</h1><p>What each product is made of, what it costs to make, and whether it fits the adult-use limits: edibles, tinctures and capsules at most ${R.edible.perServing} mg THC a serving and ${R.edible.perPackage} mg a package. Vape carts are infused non-edibles: no adult-use potency cap, but they count as concentrate toward the customer's daily amount.</p></div></div>
      <div class="card" id="pdGum"></div>
      <div class="card mt"><div class="table-wrap"><table><thead><tr><th>Product</th><th>Made from</th><th class="r">THC</th><th>Adult-use</th><th class="r">Unit cost</th><th class="r">Wholesale</th><th class="r">Margin</th><th class="r">Units, 4 wks</th><th class="r">On hand</th></tr></thead><tbody>${rows.map((r) => `<tr><td><i class="sw" style="background:${r.s.color}"></i> <b>${esc(r.s.name)}</b></td><td class="small">${Object.entries(r.s.uses).map(([k, g]) => `${g < 1 ? fmt.n(g * 1000) + " mg" : g + " g"} ${k === "dist" ? "distillate" : k}`).join(", ")}${r.s.terp ? ` + ${r.s.terp} g terpenes` : ""}</td><td class="r">${r.s.mgServing ? `${r.s.mgServing} mg × ${r.s.servings} = ${r.pkg} mg` : r.s.uses.dist ? "~" + fmt.n(r.s.uses.dist * 920) + " mg" : "~" + fmt.n(1000 * (r.s.uses.resin ? 0.72 : 0.70)) + " mg"}</td><td>${chip(r.ok ? "within limits" : "high potency", r.ok ? "ok" : "crit")}</td><td class="r">${fmt.usd(r.uc, 2)}</td><td class="r">${fmt.usd(Pr.price(r.s, TODAY), 2)}</td><td class="r">${fmt.pct(1 - r.uc / Pr.price(r.s, TODAY))}</td><td class="r">${fmt.n(r.u28)}</td><td class="r">${fmt.n(inv[r.i])}</td></tr>`).join("")}</tbody></table></div>
        <p class="small muted mt">Unit cost = cannabis input at its run cost (distillate about ${fmt.usd(dCost, 2)}/g over the last 90 days) + hardware, packaging and labor + lab testing spread over the batch. Edible packs are resealable and carry “${esc(R.proc.edibleWarning)}” Nicotine and added caffeine are prohibited additives.</p></div>
      <div class="grid g2 mt"><div class="card"><h3>Dosing calculator</h3><p class="small muted mt">How much distillate a batch needs, and whether the result is adult-use.</p><div class="grid g2 mt" style="gap:10px">
        <label class="small">mg THC per serving<input class="input" id="dcMg" type="number" value="10" step="0.5"></label><label class="small">Servings per package<input class="input" id="dcSv" type="number" value="10"></label>
        <label class="small">Distillate potency (% THC)<input class="input" id="dcPot" type="number" value="92" step="0.5"></label><label class="small">Packages in the batch<input class="input" id="dcN" type="number" value="2400" step="100"></label>
        <label class="small">Process loss (%)<input class="input" id="dcLoss" type="number" value="3" step="0.5"></label></div><div id="dcOut" class="mt"></div></div>
        <div class="card"><h3>Margin by product</h3>${canvasBox("pdM")}</div></div>`;
    chart("pdM", { type: "bar", horizontal: true, bars: { labels: rows.map((r) => r.s.name), values: rows.map((r) => 1 - r.uc / Pr.price(r.s, TODAY)), colors: rows.map((r) => r.s.color) }, yFmt: (v) => fmt.pct(v) });
    const calc = () => { const mg = +$("#dcMg").value, sv = +$("#dcSv").value, pot = +$("#dcPot").value / 100, n = +$("#dcN").value, loss = +$("#dcLoss").value / 100;
      const pkg = mg * sv, g = n * pkg / 1000 / pot / (1 - loss), ok = mg <= R.edible.perServing && pkg <= R.edible.perPackage;
      $("#dcOut").innerHTML = `<div class="callout ${ok ? "" : "warn"}">${n.toLocaleString()} packages × ${fmt.n(pkg)} mg = <b>${fmt.n(n * pkg / 1000, 1)} g THC</b>, so <b>${fmt.n(g, 1)} g of distillate</b> (about ${fmt.usd(g * dCost)} at recent cost). ${ok ? "Within adult-use limits." : `High potency: over ${mg > R.edible.perServing ? R.edible.perServing + " mg a serving" : R.edible.perPackage + " mg a package"}. Patients only.`}</div>`; };
    $$("#dcMg,#dcSv,#dcPot,#dcN,#dcLoss").forEach((el) => el.oninput = calc); calc();
    const refresh = () => { const el = $("#pdGum"); if (!el) return; el.innerHTML = S.t >= S.gummy.qc ? `<h3>Today's QC hold</h3><div class="mt">${gummyCard()}</div>` : `<h3>Today's QC</h3><p class="small muted mt">The gummy batch's potency sample comes back at ${clock(S.gummy.qc)}.</p>`; wireGummy(el, refresh); };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------- sales & compliance */
  function renderLabSales(view) {
    const sales = allSales(), yr = sales.filter((x) => x.day >= TODAY - 365), rev = yr.reduce((a, x) => a + x.rev, 0), cogs = yr.reduce((a, x) => a + x.cogs, 0);
    const byB = Pr.BUYERS.map(() => new Array(13).fill(0)); sales.forEach((x) => { const m = History.monthIndex(x.day); if (m >= 0 && m < 13) byB[x.buyer][m] += x.rev; });
    const trimYr = S.lots.filter((l) => l.day >= TODAY - 365).reduce((a, l) => a + l.lb, 0), lic = (window.Lic && Lic.get()) || [];
    const fails = S.batches.filter((b) => b.fail && b.day >= TODAY - 365);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Processor</div><h1>Sales & compliance</h1><p>Finished goods to dispensaries on seed-to-sale manifests, released only after an independent lab has tested them.</p></div></div>
      <div class="grid g4">${kpi(ICON.dollar + "Revenue, last 12 months", fmt.big(rev), `gross margin ${fmt.pct(1 - cogs / rev)}`)}${kpi(ICON.users + (lic.includes("disp") ? "To own dispensary" : "Largest buyer"), lic.includes("disp") ? fmt.pct(yr.filter((x) => Pr.BUYERS[x.buyer].own).reduce((a, x) => a + x.rev, 0) / rev) : Pr.BUYERS[0].name, lic.includes("disp") ? "Bayleaf Wellness, affiliated" : "")}${kpi(ICON.flask + "Input processed", fmt.n(trimYr) + " lb", `${fmt.pct(trimYr / R.grow.microProcessorLbYear)} of a micro processor's ${fmt.n(R.grow.microProcessorLbYear)} lb a year`)}${kpi(ICON.shield + "Batches failing lab tests", fmt.n(fails.length), `of ${S.batches.filter((b) => b.day >= TODAY - 365).length} in 12 months`)}</div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr)"><div class="card"><div class="card-h"><h3>Revenue by buyer, by month</h3></div>${canvasBox("psB")}</div>
        <div class="card"><h3>New order</h3><div class="form mt"><label>Buyer<select class="input" id="poB">${Pr.BUYERS.map((b) => `<option value="${b.id}">${esc(b.name)}${b.own && lic.includes("disp") ? " (affiliated)" : ""}</option>`).join("")}</select></label><label>Product<select class="input" id="poS">${Pr.SKUS.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label><label>Units<input class="input" id="poN" type="number" value="200" step="10"></label><button class="btn primary" id="poGo">Create manifest & ship</button><div id="poMsg" class="small"></div></div><h3 class="mt2">Today's manifests</h3><div id="poList" class="mt"></div></div></div>
      <div class="card mt"><h3>Compliance</h3><div class="steps mt">
        <div class="step"><div><b>Licence type:</b> ${fmt.n(trimYr)} lb of input in 12 months. A micro processor is limited to under ${fmt.n(R.grow.microProcessorLbYear)} lb a year, so this volume needs the standard licence.</div></div>
        <div class="step"><div><b>Edibles:</b> made only in a facility with an edibles permit; adult-use edibles at most ${R.edible.perServing} mg a serving and ${R.edible.perPackage} mg a package; resealable multi-serving packs with the delayed-effects warning; no nicotine or added caffeine.</div></div>
        <div class="step"><div><b>Testing:</b> finished products are tested by an independent lab before sale; failures for ${R.grow.notify24h.join("; ")} reach the MCA within 24 hours. ${fails.length} batches failed in the last 12 months (${[...new Set(fails.map((b) => b.fail))].join(", ").toLowerCase()}) and weren't sold.</div></div>
        <div class="step"><div><b>Labels:</b> ${R.proc.label.join(", ")}, plus the required warnings.</div></div>
        <div class="step"><div><b>Ownership:</b> ${["grow", "proc", "disp"].filter((k) => lic.includes(k)).length} licence${lic.length === 1 ? "" : "s"} held of the 1 grower, 1 processor and 4 dispensaries one owner may control.</div></div></div></div>`;
    chart("psB", { type: "bar", stacked: Pr.BUYERS.map((b, i) => ({ name: b.name, y: byB[i], color: ["#1f6f6b", "#d39b2a", "#3a6fb0", "#b5523b", "#6b4fa0"][i] })), xLabel: (i) => months[i], yFmt: (v) => fmt.big(v) });
    $("#poGo").onclick = () => { const r = Pr.act({ type: "order", buyer: $("#poB").value, sku: $("#poS").value, units: Math.max(1, Math.round(+$("#poN").value)) }), m = $("#poMsg");
      if (!r || r.error) { m.innerHTML = `<div class="callout warn mt">${ICON.alert} ${esc(r ? r.error : "Couldn't ship.")}</div>`; Kit.shake($("#poGo")); return; } m.innerHTML = `<div class="callout mt">${r.id}: ${r.units} × ${esc(Pr.SKUS[r.sku].name)} to ${esc(Pr.BUYERS[r.buyer].name)} · ${fmt.usd(r.rev)}</div>`; list(); };
    const list = () => { const el = $("#poList"); if (!el) return; el.innerHTML = S.orders.slice().reverse().map((o) => `<div class="inv"><div class="row"><b class="mono">${o.id}</b>&nbsp;${esc(Pr.BUYERS[o.buyer].name)}<span class="spacer"></span>${chip(o.status, o.status === "received" ? "ok" : "info")}</div><div class="small muted">${o.units} × ${esc(Pr.SKUS[o.sku].name)} · ${fmt.usd(o.rev)} · left ${clock(o.t)}</div></div>`).join("") || '<div class="empty small">None yet today.</div>'; };
    list();
    return list;
  }

  window.Processing = { renderLab, renderRuns, renderProducts, renderLabSales };
})();
