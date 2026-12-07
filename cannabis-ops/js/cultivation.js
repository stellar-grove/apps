/* cultivation.js — the cultivator's pages: Grow floor (live rooms, environment, today's work), Schedule (perpetual-harvest
   Gantt and projected harvests), Harvests & testing (yields, certificates of analysis, batch drawer), Wholesale & costs
   (buyers, prices vs cost per pound, manifests with the 50 lb rule) and Canopy & compliance. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, drawer, toast } = Kit;
  const C = Catalog, Gr = Grow, R = MD_RULES, TODAY = C.TODAY, LB = Gr.LB;
  const S = Gr.S;
  const PH = { clone: ["Clone", "var(--c4)"], veg: ["Veg", "var(--c2)"], flower: ["Flower", "var(--c1)"], dry: ["Drying", "var(--c3)"], cure: ["Trim & cure", "var(--c3)"], testing: ["At the lab", "var(--warn)"], remediation: ["Remediation", "var(--warn)"], released: ["Released", "var(--ok)"], destroyed: ["Destroyed", "var(--crit)"] };
  const dLabel = (d) => C.dateOf(d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const lb = (g) => g / LB;
  const months = History.MONTHS.slice(0, 13).map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) + (d.getUTCMonth() === 0 || d.getUTCMonth() === 10 ? " ’" + String(d.getUTCFullYear()).slice(2) : ""));
  const allSales = () => S.hist.concat(S.sales);
  // a batch's lab result is known once its date has passed, or once today's certificate has actually arrived
  const labIn = (b) => b.lab < TODAY || (b.lab === TODAY && S.coas.some((c) => c.b === b));
  const phaseNow = (b) => { const ph = Gr.phaseAt(b, TODAY); return b.lab === TODAY && !labIn(b) ? "testing" : ph; };

  /* ---------------------------------------------------------------- grow floor */
  function tile(room) {
    const e = Gr.env(room, S.t), b = room.kind === "flower" ? Gr.currentBatch(room) : null, alarm = S.fault.room === room.id && S.t >= S.fault.start && (S.fault.fixedAt == null || e.rh > 56);
    let body = "", prog = null;
    if (room.kind === "flower") {
      if (b) { const day = TODAY - b.flower; prog = day / b.strain.days; body = `<div class="rt-strain"><i class="sw" style="background:${b.strain.color}"></i> ${esc(b.strain.name)}</div><div class="small muted">${b.id} · ${fmt.n(b.plants)} plants · day ${day} of ${b.strain.days}</div>`; }
      if (room.id === "F3" && S.harvest) { const p = S.cut / S.harvest.plants; prog = p; body = `<div class="rt-strain"><i class="sw" style="background:${S.harvest.strain.color}"></i> Harvesting ${esc(S.harvest.strain.name)}</div><div class="small muted">${fmt.n(S.cut)} of ${fmt.n(S.harvest.plants)} plants cut · ${fmt.n(lb(S.harvest.wetG) * p)} lb wet</div>`; }
      if (room.id === "F6" && S.flip) { const p = S.moved / S.flip.plants; body = `<div class="rt-strain"><i class="sw" style="background:${S.flip.strain.color}"></i> ${p < 1 ? "Flipping in" : "Day 0"}: ${esc(S.flip.strain.name)}</div><div class="small muted">${fmt.n(S.moved)} of ${fmt.n(S.flip.plants)} plants moved & tagged</div>`; prog = p < 1 ? p : 0; }
      if (!b && !(room.id === "F3" && S.harvest)) body = `<div class="small muted">Turnover: cleaning between batches</div>`;
    } else if (room.kind === "clone") body = `<div class="small muted">${S.clones ? fmt.n(S.clones) + " cuttings taken today" : "Rooting cuttings · 24 h light"}</div>`;
    else if (room.kind === "veg") { const vb = S.batches.filter((x) => x.veg <= TODAY && TODAY < x.flower); const n = vb.reduce((s, x) => s + x.plants, 0) / 2; body = `<div class="small muted">${room.id === "VEG2" && S.flip ? `${fmt.n(S.flip.plants - S.moved)} plants left for Flower 6` : `${fmt.n(Math.round(n))} plants · 18/6 light`}</div>`; }
    else if (room.kind === "dry") body = `<div class="small muted">${room.id === "DRY1" && S.cut ? `${S.harvest.id} hanging · ${fmt.n(lb(S.harvest.wetG) * S.cut / S.harvest.plants)} lb wet` : (S.batches.find((x) => x.harvest < TODAY && TODAY < x.dry) ? S.batches.find((x) => x.harvest < TODAY && TODAY < x.dry).id + " drying" : "Empty")}</div>`;
    else if (room.kind === "trim") { const tb = S.batches.filter((x) => x.dry <= TODAY && TODAY < x.cure); body = `<div class="small muted">${tb.length ? tb.map((x) => x.id).join(", ") + " trimming & curing" : "Idle"}</div>`; }
    else if (room.kind === "vault") { const inv = Gr.inventory(); body = `<div class="small muted">${fmt.n(inv.reduce((s, x) => s + x.flowerLb, 0))} lb flower · ${fmt.n(inv.reduce((s, x) => s + x.trimLb, 0))} lb trim released</div>`; }
    else body = `<div class="small muted">Mother plants · 18/6 light</div>`;
    return `<div class="room ${room.kind} ${alarm ? "alarm" : ""} ${e.on ? "on" : ""}" data-room="${room.id}" style="grid-area:${room.id}">
      <div class="row"><b>${room.name}</b><span class="spacer"></span><span class="lamp" title="${e.on ? "lights on" : "lights off"}"></span></div>${body}
      ${prog != null ? `<div class="rt-prog"><i style="width:${Math.min(100, prog * 100)}%"></i></div>` : ""}
      <div class="rt-env"><span>${e.temp.toFixed(1)}°F</span><span class="${e.rh > 58 && room.kind === "flower" ? "crit-txt" : ""}">${e.rh.toFixed(0)}% RH</span><span>${e.vpd.toFixed(2)} kPa</span>${room.kind === "flower" || room.kind === "veg" ? `<span>${Math.round(e.co2)} ppm</span>` : ""}</div>
      ${alarm ? `<button class="btn small danger mt" data-fix="1">Dispatch technician</button>` : ""}</div>`;
  }
  function tasks() {
    const h = S.harvest, fl = S.flip, done = (x) => x ? chip("done", "ok") : chip("pending", "");
    const fail = S.coas.find((c) => c.fail);
    return [
      ["Harvest Flower 3", h ? `${fmt.n(S.cut)} / ${fmt.n(h.plants)} plants` : "", h && S.cut === h.plants],
      ["Flip Veg 2 → Flower 6", fl ? `${fmt.n(S.moved)} / ${fmt.n(fl.plants)} plants tagged` : "", fl && S.moved === fl.plants],
      ["Cut clones", `${fmt.n(S.clones)} / 760`, S.clones >= 760],
      ["Certificates of analysis", `${S.coas.length} of ${S.coaDue.length} received`, S.coas.length === S.coaDue.length],
      ["Decide on failed batch", fail ? (fail.decision ? fail.decision : "waiting on you") : "—", fail && fail.decision],
      ["Manifests out", `${S.manifests.length} shipped`, S.manifests.length >= S.scheduled.length],
      ["Destroy green waste", S.wasteLog.length ? `${fmt.n(S.wasteLog[0].lb)} lb` : "17:00", S.wasteLog.length > 0],
    ].map(([a, b, ok]) => `<div class="task"><span>${a}</span><span class="spacer"></span><span class="small muted">${b}</span>${done(ok)}</div>`).join("");
  }
  function renderFloor(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Bayleaf Farms · indoor standard grower (fictional)</div><h1>Grow floor</h1><p>Every room live: what's growing, day of cycle, lights, temperature, humidity, vapour-pressure deficit and CO₂. Today Flower 3 is harvested, Veg 2 flips into Flower 6, clones are cut, two lab results come back and three manifests go out. Watch Flower 5 after 14:20.</p></div></div>
      <div class="grid g4" id="gfK"></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,2.2fr) minmax(300px,1fr)"><div class="card"><div class="floor" id="gfMap"></div></div>
        <div><div class="card"><h3>Today's work</h3><div id="gfTasks" class="mt"></div></div><div class="card mt"><h3>Activity</h3><div class="feed mt" id="gfFeed"></div></div></div></div>`;
    $("#gfMap").onclick = (e) => { if (e.target.closest("[data-fix]")) { Gr.act({ type: "fix" }); toast("Technician dispatched to Flower 5."); refresh(); return; } const r = e.target.closest("[data-room]"); if (r) openRoom(Gr.ROOMS.find((x) => x.id === r.dataset.room)); };
    const refresh = () => {
      if (!$("#gfMap")) return;
      const inFlower = Gr.FLOWER.map((r) => Gr.currentBatch(r)).filter(Boolean), plants = inFlower.reduce((s, b) => s + b.plants, 0);
      const next = S.batches.filter((b) => b.harvest > TODAY).sort((a, b) => a.harvest - b.harvest)[0];
      $("#gfK").innerHTML = kpi(ICON.leaf + "Plants in flower", fmt.n(plants), `${inFlower.length} of 8 rooms`) + kpi(ICON.grid + "Canopy", fmt.n(Gr.CANOPY) + " sq ft", `${fmt.pct(Gr.CANOPY / R.grow.canopyStandard, 1)} of the 300,000 sq ft cap`) + kpi(ICON.clock + "Next harvest", next ? dLabel(next.harvest) : "—", next ? `${next.room.name} · ${next.strain.name}` : "") + kpi(ICON.alert + "Alarms", S.fault.fixedAt == null && S.t >= S.fault.start ? "1" : "0", S.fault.fixedAt == null && S.t >= S.fault.start ? "Flower 5 humidity" : "all rooms in range", S.fault.fixedAt == null && S.t >= S.fault.start ? "alert" : "");
      $("#gfMap").innerHTML = Gr.ROOMS.map(tile).join("");
      $("#gfTasks").innerHTML = tasks();
      $("#gfFeed").innerHTML = S.feed.slice(-12).reverse().map((f) => `<div class="fi ${f.cls}"><div class="row"><b>${esc(f.title)}</b><span class="spacer"></span><span class="small muted">${fmt.clock(new Date(Gr.START.getTime() + f.t * 60000))}</span></div><div class="small muted">${esc(f.sub)}</div></div>`).join("") || '<div class="empty small">Quiet so far.</div>';
    };
    refresh();
    return refresh;
  }
  function openRoom(room) {
    const b = room.kind === "flower" ? (room.id === "F3" && S.harvest ? S.harvest : Gr.currentBatch(room)) : null, n = Math.max(2, S.t);
    const ts = [...Array(n)].map((_, k) => Gr.env(room, k));
    drawer(`<div class="eyebrow">${esc(room.kind === "flower" ? `Flowering room · ${fmt.n(room.sqft)} sq ft${room.tiers > 1 ? ` × ${room.tiers} tiers` : ""} = ${fmt.n(room.canopy)} sq ft canopy` : room.kind)}</div><h2>${esc(room.name)}</h2>`,
      `${b ? `<div class="card"><div class="row"><b>${b.id}</b> · ${esc(b.strain.name)}<span class="spacer"></span><a href="#" data-batch="${b.i}">Batch details →</a></div><div class="small muted mt">${fmt.n(b.plants)} plants, tags SIM-P${b.tagFrom}–SIM-P${b.tagFrom + b.plants - 1} · flowered ${dLabel(b.flower)} · harvest ${dLabel(b.harvest)}</div></div>` : ""}
       <div class="card mt"><div class="card-h"><h3>Temperature & humidity today</h3></div>${canvasBox("rmE", "short")}</div><div class="card mt"><div class="card-h"><h3>Vapour-pressure deficit</h3><span class="small muted">kPa; flower target about 1.0–1.5</span></div>${canvasBox("rmV", "short")}</div>`, "", { width: 560 });
    const xl = (k) => fmt.clock(new Date(Gr.START.getTime() + k * 60000));
    chart("rmE", { type: "line", series: [{ name: "°F", y: ts.map((e) => e.temp), color: "var(--c3)" }, { name: "% RH", y: ts.map((e) => e.rh), color: "var(--c1)" }], xLabel: xl, yFmt: (v) => fmt.n(v) });
    chart("rmV", { type: "line", series: [{ name: "VPD", y: ts.map((e) => e.vpd), color: "var(--c2)" }], xLabel: xl, yFmt: (v) => v.toFixed(2), hlines: room.kind === "flower" ? [{ y: 1.0, label: "1.0" }] : [] });
    $$("[data-batch]").forEach((a) => a.onclick = (e) => { e.preventDefault(); openBatch(S.batches[Number(a.dataset.batch)]); });
  }

  /* ---------------------------------------------------------------- batch drawer */
  function openBatch(b) {
    const ph = phaseNow(b), steps = [["Clones cut", b.clone], ["Veg", b.veg], ["Flower", b.flower], ["Harvest", b.harvest], ["Dried", b.dry], ["Cured", b.cure], ["COA", b.lab], [b.destroyed ? "Destroyed" : "Released", b.destroyed ? b.lab + 2 : b.released]];
    const sold = allSales().filter((x) => x.batch === b.i), done = b.harvest <= TODAY;
    const costRows = Object.entries(b.cost).map(([k, v]) => [{ power: "Power & HVAC", labor: "Labor (cultivation & harvest)", media: "Media & nutrients", overhead: "Rent, depreciation, security, overhead", testing: "Lab testing" }[k], v]);
    drawer(`<div class="eyebrow">${b.room.name} · ${PH[ph] ? PH[ph][0] : "Planned"}</div><h2><i class="sw" style="background:${b.strain.color}"></i> ${b.id} · ${esc(b.strain.name)}</h2>`,
      `<div class="timeline" style="grid-template-columns:repeat(8,1fr)">${steps.map(([l, d], i) => `<div class="tl ${d != null && d <= TODAY ? "on" : ""}" style="animation-delay:${i * 80}ms"><span></span><b>${l}</b><small>${d != null ? dLabel(d) : "—"}</small></div>`).join("")}</div>
      <div class="grid g2 mt" style="gap:8px">${kpi("Plants", fmt.n(b.plants), `tags SIM-P${b.tagFrom}…`)}${kpi(done ? "Dry weight" : "Projected dry", fmt.n(lb(b.dryG)) + " lb", `${b.gpsf.toFixed(1)} g per sq ft of canopy`)}${kpi("Flower / trim", `${fmt.n(lb(b.flowerG))} / ${fmt.n(lb(b.trimG))} lb`, `wet ${fmt.n(lb(b.wetG))} lb · green waste ${fmt.n(lb(b.wasteG))} lb`)}${kpi("Cost to produce", fmt.usd(b.costPerG, 2) + "/g", `${fmt.usd(b.costLbFlower)}/lb flower · ${fmt.usd(b.costLbTrim)}/lb trim`)}</div>
      ${labIn(b) ? `<div class="card mt"><div class="card-h"><h3>Certificate of analysis</h3><span class="small muted">${dLabel(b.lab)} · Lab A (fictional)</span></div><table><tbody>${Gr.PANELS.map((p) => `<tr><td>${p}</td><td class="r">${p === "Potency" ? `<b>${b.thc}% THC</b>` : p === b.fail ? chip("fail", "crit") : chip("pass", "ok")}</td></tr>`).join("")}</tbody></table>${b.fail ? `<p class="small mt">${b.remediable ? `Remediable: remediated per the MCA's Appendix J and retested${b.released ? `, released ${dLabel(b.released)}` : ""}.` : `Not remediable: destroyed and recorded.${b.notify24h ? " The lab notified the MCA within 24 hours." : ""}`}</p>` : ""}</div>` : ""}
      <div class="card mt"><div class="card-h"><h3>Cost build-up</h3><span class="small muted">split between flower and trim by sales value</span></div>${costRows.map(([l, v]) => `<div class="row small mt" style="flex-wrap:nowrap"><span style="width:240px;flex:none">${l}</span>${Kit.bar(v / Math.max(...costRows.map((x) => x[1])), "var(--c1)")}<span class="num" style="width:70px;text-align:right">${fmt.usd(v)}</span></div>`).join("")}<div class="row mt"><b>Total</b><span class="spacer"></span><b>${fmt.usd(b.costTotal)}</b></div></div>
      ${sold.length ? `<div class="card mt"><div class="card-h"><h3>Where it went</h3></div><table><thead><tr><th>Date</th><th>Buyer</th><th>Product</th><th class="r">lb</th><th class="r">$/lb</th><th class="r">Revenue</th></tr></thead><tbody>${sold.map((x) => `<tr><td>${dLabel(x.day)}</td><td>${esc(Gr.BUYERS[x.buyer].name)}${Gr.BUYERS[x.buyer].affiliated ? " " + chip("affiliated", "info") : ""}</td><td>${x.kind}</td><td class="r">${x.lb.toFixed(1)}</td><td class="r">${fmt.usd(x.price)}</td><td class="r">${fmt.usd(x.rev)}</td></tr>`).join("")}</tbody></table></div>` : ""}`, "", { width: 640 });
  }

  /* ---------------------------------------------------------------- schedule */
  function renderSchedule(view) {
    const from = TODAY - 75, to = TODAY + 120, span = to - from, X = (d) => ((d - from) / span * 100).toFixed(2) + "%";
    const up = S.batches.filter((b) => b.harvest >= TODAY && b.harvest <= TODAY + 120).sort((a, b) => a.harvest - b.harvest);
    const proj = (b) => b.strain.yield * b.room.canopy * (b.room.tiers > 1 ? 0.93 : 1);
    const p90 = up.filter((b) => b.harvest <= TODAY + 90), lb90 = p90.reduce((s, b) => s + lb(proj(b)) * 0.75, 0), val90 = p90.reduce((s, b) => s + lb(proj(b)) * 0.75 * Gr.priceAt(b.strain, TODAY), 0);
    const ticks = []; for (let d = from; d <= to; d++) if (C.dateOf(d).getUTCDate() === 1) ticks.push(d);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Cultivation · perpetual harvest</div><h1>Schedule</h1><p>Eight flowering rooms run back to back, staggered so a room comes down roughly every week. Each bar is a batch in flower; the thin bar under it is drying, curing and testing after harvest. Click any batch.</p></div></div>
      <div class="grid g4">${kpi(ICON.leaf + "Harvests next 90 days", fmt.n(p90.length), "")}${kpi(ICON.box + "Projected flower", fmt.n(lb90) + " lb", "at each strain's typical yield")}${kpi(ICON.dollar + "Projected wholesale value", fmt.big(val90), "at today's prices per lb")}${kpi(ICON.clock + "Average cycle", fmt.n(Kit.mean(S.batches.map((b) => b.strain.days + Gr.TURN)), 0) + " days", "flower plus 4 days turnover")}</div>
      <div class="card mt"><div class="gantt"><div class="g-over">${ticks.map((d) => `<div class="g-tick" style="left:${X(d)}">${Math.abs(d - TODAY) > 8 ? `<span>${C.dateOf(d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" })}</span>` : ""}</div>`).join("")}<div class="g-today" style="left:${X(TODAY)}"><span>today</span></div></div>
        ${Gr.FLOWER.map((r) => `<div class="g-row"><div class="g-lab">${r.name}<div class="small muted">${fmt.n(r.canopy)} sq ft</div></div><div class="g-track">${S.batches.filter((b) => b.room === r && b.harvest > from && b.flower < to).map((b) => `<div class="g-bar" data-b="${b.i}" title="${b.id} ${esc(b.strain.name)} · flower ${dLabel(b.flower)} → harvest ${dLabel(b.harvest)}" style="left:${X(Math.max(from, b.flower))};width:calc(${X(Math.min(to, b.harvest))} - ${X(Math.max(from, b.flower))});background:${b.strain.color}">${esc(b.strain.name)}</div><div class="g-post" style="left:${X(Math.min(to, b.harvest))};width:calc(${X(Math.min(to, b.lab))} - ${X(Math.min(to, b.harvest))});background:${b.strain.color}"></div>`).join("")}</div></div>`).join("")}</div>
        <div class="row small muted mt" style="gap:12px;flex-wrap:wrap">${Gr.STRAINS.map((s) => `<span><i class="sw" style="background:${s.color}"></i> ${esc(s.name)} · ${s.days} days</span>`).join("")}</div></div>
      <div class="card mt"><div class="card-h"><h3>Coming harvests</h3><span class="small muted">next 120 days</span></div><div class="table-wrap"><table><thead><tr><th>Harvest</th><th>Room</th><th>Batch</th><th>Strain</th><th class="r">Plants</th><th class="r">Projected dry lb</th><th class="r">Projected flower value</th></tr></thead><tbody>${up.map((b) => `<tr class="click" data-b="${b.i}"><td>${b.harvest === TODAY ? "<b>today</b>" : fmt.day(C.dateOf(b.harvest))}</td><td>${b.room.name}</td><td class="mono small">${b.id}</td><td><i class="sw" style="background:${b.strain.color}"></i> ${esc(b.strain.name)}</td><td class="r">${fmt.n(b.plants)}</td><td class="r">${fmt.n(lb(proj(b)))}</td><td class="r">${fmt.usd(lb(proj(b)) * 0.75 * Gr.priceAt(b.strain, TODAY))}</td></tr>`).join("")}</tbody></table></div></div>`;
    $$("[data-b]", view).forEach((el) => el.onclick = () => openBatch(S.batches[Number(el.dataset.b)]));
    return null;
  }

  /* ---------------------------------------------------------------- harvests & testing */
  function renderHarvests(view) {
    const past = S.batches.filter((b) => b.harvest < TODAY && b.harvest >= TODAY - 365), tested = past.filter((b) => b.lab < TODAY);
    const byM = Gr.STRAINS.map(() => new Array(13).fill(0));
    S.batches.filter((b) => b.harvest < TODAY).forEach((b) => { const m = History.monthIndex(b.harvest); if (m >= 0 && m < 13) byM[Gr.STRAINS.indexOf(b.strain)][m] += lb(b.dryG); });
    const gpsfS = Gr.STRAINS.map((s) => { const xs = past.filter((b) => b.strain === s); return xs.length ? Kit.mean(xs.map((b) => b.gpsf)) : 0; });
    const costG = past.reduce((s, b) => s + b.costTotal, 0) / past.reduce((s, b) => s + b.dryG, 0);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Cultivation</div><h1>Harvests & testing</h1><p>Every batch from cuttings to release: weights, yield per square foot of canopy, potency, the lab's certificate of analysis, and what it cost to grow. Failed yeast & mold or moisture can be remediated and retested; pesticides, heavy metals and mycotoxins mean destruction.</p></div></div>
      <div class="grid g4">${kpi(ICON.leaf + "Dry weight, last 12 months", fmt.n(past.reduce((s, b) => s + lb(b.dryG), 0)) + " lb", `${past.length} harvests`)}${kpi(ICON.grid + "Yield", Kit.mean(past.map((b) => b.gpsf)).toFixed(1) + " g/sq ft", "dry, per harvest")}${kpi(ICON.shield + "Passed first test", fmt.pct(tested.filter((b) => !b.fail).length / tested.length), `${tested.filter((b) => b.fail).length} failed of ${tested.length}`)}${kpi(ICON.dollar + "Cost to produce", fmt.usd(costG, 2) + "/g", fmt.usd(costG * LB) + " per lb dry")}</div>
      <div class="card mt" id="ghCoa"></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Dry weight harvested by month</h3><span class="small muted">lb, by strain</span></div>${canvasBox("ghM")}</div><div class="card"><div class="card-h"><h3>Yield by strain</h3><span class="small muted">g of dry flower and trim per sq ft of canopy</span></div>${canvasBox("ghY")}</div></div>
      <div class="card mt"><div class="table-wrap"><table><thead><tr><th>Batch</th><th>Room</th><th>Strain</th><th>Harvested</th><th class="r">Plants</th><th class="r">Wet lb</th><th class="r">Dry lb</th><th class="r">g/sq ft</th><th class="r">THC</th><th>Status</th><th class="r">Cost/g</th></tr></thead><tbody>${S.batches.filter((b) => b.harvest <= TODAY && b.harvest >= TODAY - 400).reverse().map((b) => { const ph = phaseNow(b); return `<tr class="click" data-b="${b.i}"><td class="mono small">${b.id}</td><td>${b.room.name}</td><td><i class="sw" style="background:${b.strain.color}"></i> ${esc(b.strain.name)}</td><td>${b.harvest === TODAY ? "today" : dLabel(b.harvest)}</td><td class="r">${fmt.n(b.plants)}</td><td class="r">${fmt.n(lb(b.wetG))}</td><td class="r">${b.harvest < TODAY ? fmt.n(lb(b.dryG)) : "drying"}</td><td class="r">${b.harvest < TODAY ? b.gpsf.toFixed(1) : ""}</td><td class="r">${labIn(b) ? b.thc + "%" : ""}</td><td>${chip(PH[ph] ? PH[ph][0] : ph, ph === "released" ? "ok" : ph === "destroyed" ? "crit" : ph === "remediation" || ph === "testing" ? "warn" : "")}${b.fail && labIn(b) ? " " + chip(b.fail, "crit") : ""}</td><td class="r">${fmt.usd(b.costPerG, 2)}</td></tr>`; }).join("")}</tbody></table></div></div>`;
    chart("ghM", { type: "bar", stacked: Gr.STRAINS.map((s, k) => ({ name: s.name, y: byM[k], color: s.color })), xLabel: (i) => months[i], yFmt: (v) => fmt.n(v) });
    chart("ghY", { type: "bar", horizontal: true, bars: { labels: Gr.STRAINS.map((s) => s.name), values: gpsfS, colors: Gr.STRAINS.map((s) => s.color) }, yFmt: (v) => v.toFixed(1) });
    $$("[data-b]", view).forEach((el) => el.onclick = () => openBatch(S.batches[Number(el.dataset.b)]));
    const refresh = () => {
      const el = $("#ghCoa"); if (!el) return;
      el.innerHTML = `<div class="card-h"><h3>Today's certificates of analysis</h3><span class="small muted">${S.coaDue.length} due</span></div>${S.coaDue.map((c) => { const got = S.coas.find((x) => x.b === c.b), idx = S.coas.indexOf(got); return `<div class="inv"><div class="row"><b class="mono">${c.b.id}</b>&nbsp;${esc(c.b.strain.name)}<span class="spacer"></span>${!got ? chip("expected " + fmt.clock(new Date(Gr.START.getTime() + c.at * 60000)), "") : got.fail ? chip("failed: " + got.fail, "crit") : chip(`passed · ${c.b.thc}% THC`, "ok")}</div>${got && got.fail ? (got.decision ? `<div class="small mt">Decision: <b>${got.decision === "remediate" ? "remediate and retest" : "destroy"}</b>.</div>` : `<div class="small mt">Yeast & mold can be remediated per the MCA's Appendix J and resampled; it doesn't trigger the lab's 24-hour notice to the MCA. <div class="row mt"><button class="btn small primary" data-coa="${idx}" data-c="remediate">Remediate & retest</button><button class="btn small" data-coa="${idx}" data-c="destroy">Destroy batch</button></div></div>`) : ""}</div>`; }).join("")}`;
      $$("[data-coa]", el).forEach((bt) => bt.onclick = () => { Gr.act({ type: "coa", i: Number(bt.dataset.coa), choice: bt.dataset.c }); refresh(); });
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------- wholesale & costs */
  function renderWholesale(view) {
    const sales = allSales(), last = sales.filter((x) => x.day >= TODAY - 365);
    const rev = last.reduce((s, x) => s + x.rev, 0), cogs = last.reduce((s, x) => s + x.cogs, 0);
    const fl = (a, b) => { const xs = sales.filter((x) => x.kind === "flower" && x.day >= a && x.day < b); return xs.reduce((s, x) => s + x.rev, 0) / xs.reduce((s, x) => s + x.lb, 0); };
    const p90 = fl(TODAY - 90, TODAY + 1), pYr = fl(TODAY - 455, TODAY - 365);
    const byB = Gr.BUYERS.map(() => new Array(13).fill(0)), price = new Array(13).fill(0), plb = new Array(13).fill(0), cost = new Array(13).fill(0);
    sales.forEach((x) => { const m = History.monthIndex(x.day); if (m < 0 || m > 12) return; byB[x.buyer][m] += x.rev; if (x.kind === "flower") { price[m] += x.rev; plb[m] += x.lb; cost[m] += x.cogs; } });
    const tot = last.reduce((s, x) => s + x.lb, 0), aff = last.filter((x) => Gr.BUYERS[x.buyer].affiliated).reduce((s, x) => s + x.lb, 0);
    const inv = Gr.inventory(), invLb = inv.reduce((s, x) => s + x.flowerLb, 0), invCost = inv.reduce((s, x) => s + x.flowerLb * x.b.costLbFlower + x.trimLb * x.b.costLbTrim, 0);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Cultivation</div><h1>Wholesale & costs</h1><p>Flower to dispensaries and processors, trim to processors. Every transfer travels on a seed-to-sale manifest; a single transfer of usable cannabis to a dispensary is capped at ${R.grow.maxTransferLbToDispensary} lb. Batch costs are split between flower and trim by sales value.</p></div></div>
      <div class="grid g4">${kpi(ICON.dollar + "Revenue, last 12 months", fmt.big(rev), `gross margin ${fmt.pct(1 - cogs / rev)}`)}${kpi(ICON.trend + "Flower price", fmt.usd(p90) + "/lb", `last 90 days · ${fmt.signedPct(p90 / pYr - 1)} vs a year earlier`)}${kpi(ICON.box + "Released inventory", fmt.n(invLb) + " lb flower", `${fmt.usd(invCost)} at cost, with trim`)}${kpi(ICON.users + "Unaffiliated share", fmt.pct(1 - aff / tot), "of pounds shipped, last 12 months")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Revenue by buyer, by month</h3></div>${canvasBox("gwB")}</div><div class="card"><div class="card-h"><h3>Flower: price vs cost per pound</h3><span class="small muted">the margin squeeze</span></div>${canvasBox("gwP")}</div></div>
      <div class="grid mt" style="grid-template-columns:minmax(0,1.4fr) minmax(300px,1fr)"><div class="card"><div class="card-h"><h3>Buyers, last 12 months</h3></div><table><thead><tr><th>Buyer</th><th>Type</th><th class="r">lb</th><th class="r">Revenue</th><th class="r">Share of lb</th></tr></thead><tbody>${Gr.BUYERS.map((bu, i) => { const xs = last.filter((x) => x.buyer === i), l = xs.reduce((s, x) => s + x.lb, 0); return `<tr><td>${esc(bu.name)}${bu.affiliated ? " " + chip("affiliated", "info") : ""}</td><td>${bu.kind}</td><td class="r">${fmt.n(l)}</td><td class="r">${fmt.usd(xs.reduce((s, x) => s + x.rev, 0))}</td><td class="r">${fmt.pct(l / tot, 1)}</td></tr>`; }).join("")}</tbody></table>
        <p class="small muted mt">Maryland requires growers to send a share of what they grow to processors and dispensaries with no common ownership. This prototype shows the share; check the MCA's current percentage before relying on it.</p></div>
        <div class="card"><h3>New manifest</h3><div class="form mt"><label>Buyer<select id="mfBuyer" class="input">${Gr.BUYERS.map((bu) => `<option value="${bu.id}">${esc(bu.name)}${bu.affiliated ? " (affiliated)" : ""}</option>`).join("")}</select></label>
          <label>Product<select id="mfKind" class="input"><option value="flower">Flower</option><option value="trim">Trim</option></select></label><label>Batch<select id="mfBatch" class="input"></select></label><label>Pounds<input id="mfLb" class="input" type="number" min="1" step="1" value="40"></label>
          <button class="btn primary" id="mfGo">Create manifest & ship</button><div id="mfMsg" class="small"></div></div><h3 class="mt2">Today's manifests</h3><div id="mfList" class="mt"></div></div></div>`;
    chart("gwB", { type: "bar", stacked: Gr.BUYERS.map((bu, i) => ({ name: bu.name, y: byB[i], color: ["#1f6f6b", "#d39b2a", "#3a6fb0", "#b5523b", "#7a7f87", "#6b4fa0", "#9a8f6a"][i] })), xLabel: (i) => months[i], yFmt: (v) => fmt.big(v) });
    chart("gwP", { type: "line", series: [{ name: "Price per lb", y: price.map((v, m) => plb[m] ? v / plb[m] : NaN), color: "var(--c1)", dots: true }, { name: "Cost per lb", y: cost.map((v, m) => plb[m] ? v / plb[m] : NaN), color: "var(--c3)", dots: true }], xLabel: (i) => months[i], yFmt: (v) => fmt.usd(v) });
    const fillBatches = () => { const k = $("#mfKind").value; $("#mfBatch").innerHTML = Gr.inventory().filter((x) => (k === "trim" ? x.trimLb : x.flowerLb) > 0.5).map((x) => `<option value="${x.b.id}">${x.b.id} · ${esc(x.b.strain.name)} · ${fmt.n(k === "trim" ? x.trimLb : x.flowerLb)} lb</option>`).join("") || "<option value=''>none released</option>"; };
    $("#mfKind").onchange = fillBatches; fillBatches();
    $("#mfGo").onclick = () => { const r = Gr.act({ type: "ship", buyer: $("#mfBuyer").value, lb: Number($("#mfLb").value), trim: $("#mfKind").value === "trim", batch: $("#mfBatch").value || undefined }); const msg = $("#mfMsg");
      if (!r || r.error) { msg.innerHTML = `<div class="callout warn mt">${ICON.alert} ${esc(r ? r.error : "Couldn't ship.")}</div>`; Kit.shake($("#mfGo")); return; } msg.innerHTML = `<div class="callout mt">${r.id} created: ${r.lb.toFixed(1)} lb to ${esc(Gr.BUYERS[r.buyer].name)} · ${fmt.usd(r.rev)}</div>`; fillBatches(); list(); };
    const list = () => { const el = $("#mfList"); if (!el) return; el.innerHTML = S.manifests.slice().reverse().map((m) => `<div class="inv"><div class="row"><b class="mono">${m.id}</b>&nbsp;${esc(Gr.BUYERS[m.buyer].name)}<span class="spacer"></span>${chip(m.status, m.status === "received" ? "ok" : "info")}</div><div class="small muted">${m.lb.toFixed(1)} lb ${m.kind} · ${S.batches[m.batch].id} · ${fmt.usd(m.rev)} · left ${fmt.clock(new Date(Gr.START.getTime() + m.t * 60000))}</div></div>`).join("") || '<div class="empty small">None yet today.</div>'; };
    list();
    return list;
  }

  /* ---------------------------------------------------------------- canopy & compliance */
  function renderCanopy(view) {
    const at = (b, ph) => Gr.phaseAt(b, TODAY) === ph, sumP = (ph) => S.batches.filter((b) => at(b, ph)).reduce((s, b) => s + b.plants, 0);
    // today's flip moves plants veg → flower over the morning; today's harvest takes F3's plants out of flower
    const plantCounts = () => { const unmoved = S.flip ? S.flip.plants - S.moved : 0, uncut = S.harvest ? S.harvest.plants - S.cut : 0;
      return { clone: sumP("clone") + S.clones, veg: sumP("veg") + unmoved, flower: sumP("flower") - unmoved + uncut }; };
    const waste = S.batches.filter((b) => b.harvest < TODAY && b.harvest >= TODAY - 60).sort((a, b) => b.harvest - a.harvest);
    const fails = S.batches.filter((b) => b.fail && labIn(b) && b.lab >= TODAY - 365);
    const lic = (window.Lic && Lic.get()) || ["disp", "grow"];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Cultivation · compliance</div><h1>Canopy & compliance</h1><p>Canopy is the space used to produce flowering plants, and every tier of a vertical rack counts. Plants carry unique identifiers in seed-to-sale; green waste is weighed, documented and destroyed; certain failed lab results reach the MCA within 24 hours.</p></div></div>
      <div class="grid g2"><div class="card"><div class="card-h"><h3>Canopy</h3><span class="small muted">flowering rooms only</span></div><table><thead><tr><th>Room</th><th class="r">Floor sq ft</th><th class="r">Tiers</th><th class="r">Canopy sq ft</th></tr></thead><tbody>${Gr.FLOWER.map((r) => `<tr><td>${r.name}</td><td class="r">${fmt.n(r.sqft)}</td><td class="r">${r.tiers}</td><td class="r">${fmt.n(r.canopy)}</td></tr>`).join("")}<tr><td><b>Total</b></td><td></td><td></td><td class="r"><b>${fmt.n(Gr.CANOPY)}</b></td></tr></tbody></table>
        <div class="mt"><div class="small muted">Standard licence cap: ${fmt.n(R.grow.canopyStandard)} sq ft indoor (or ${fmt.n(R.grow.canopyStandard * R.grow.outdoorFactor)} outdoor)</div>${Kit.bar(Gr.CANOPY / R.grow.canopyStandard, "var(--ok)")}<div class="small mt">${fmt.pct(Gr.CANOPY / R.grow.canopyStandard, 1)} used. A micro licence would cap canopy at ${fmt.n(R.grow.canopyMicro)} sq ft; this facility is ${fmt.n(Gr.CANOPY - R.grow.canopyMicro)} sq ft over that, so it needs the standard licence.</div></div></div>
        <div class="card"><div class="card-h"><h3>Plants today</h3><span class="small muted">live</span></div><div class="grid g3" style="gap:8px" id="gcPl"></div><p class="small muted mt">Each plant gets a unique identifier and is assigned to a batch as soon as practical. Today ${fmt.n(S.tags)} plants were tagged into Flower 6 (tags here are fictional, SIM-P…).</p>
          <h3 class="mt2">Ownership limits</h3><table><tbody>${[["Grower", "grower", "grow"], ["Processor", "processor", "proc"], ["Dispensary", "dispensary", "disp"]].map(([l, k, id]) => `<tr><td>${l}</td><td class="r">${lic.includes(id) ? 1 : 0} held</td><td class="r small muted">limit ${R.grow.ownership[k]}</td></tr>`).join("")}</tbody></table><p class="small muted mt">One person or entity may own or control at most 1 grower, 1 processor and 4 dispensary licences (passive investors under 5% excepted).</p></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Green waste</h3><span class="small muted">weighed, documented, destroyed</span></div><table><thead><tr><th>Batch</th><th>Harvested</th><th class="r">lb</th><th>Destroyed</th></tr></thead><tbody id="gcW"></tbody></table></div>
        <div class="card"><div class="card-h"><h3>Failed lab results, last 12 months</h3></div><table><thead><tr><th>Batch</th><th>Panel</th><th>Outcome</th><th>24-hour notice</th></tr></thead><tbody>${fails.map((b) => `<tr><td class="mono small nowrap">${b.id}</td><td>${b.fail}</td><td>${b.remediable ? (b.lab === TODAY ? "decision today" : "remediated, passed retest") : "destroyed"}</td><td>${b.notify24h ? chip("lab notified MCA", "warn") : chip("not required", "")}</td></tr>`).join("") || '<tr><td colspan="4" class="empty small">None.</td></tr>'}</tbody></table><p class="small muted mt">The lab must tell the MCA within 24 hours of a failure for ${R.grow.notify24h.join("; ")}.</p></div></div>`;
    const refresh = () => {
      if (!$("#gcPl")) return;
      const c = plantCounts();
      $("#gcPl").innerHTML = kpi("Clones", fmt.n(c.clone), S.clones ? `${fmt.n(S.clones)} cut today` : "") + kpi("Veg", fmt.n(c.veg), S.flip ? `${fmt.n(S.flip.plants - S.moved)} still to move` : "") + kpi("Flower", fmt.n(c.flower), S.harvest ? `${fmt.n(S.cut)} cut in Flower 3 today` : "");
      $("#gcW").innerHTML = (S.harvest ? `<tr><td class="mono small">${S.harvest.id}</td><td>today</td><td class="r">${fmt.n(lb(S.harvest.wasteG) * S.cut / S.harvest.plants)}</td><td>${S.wasteLog.length ? chip(fmt.clock(new Date(Gr.START.getTime() + S.wasteLog[0].t * 60000)), "ok") : `<button class="btn small" id="gcDes">Record destruction</button>`}</td></tr>` : "") + waste.map((b) => `<tr><td class="mono small nowrap">${b.id}</td><td>${dLabel(b.harvest)}</td><td class="r">${fmt.n(lb(b.wasteG))}</td><td>${chip(dLabel(b.harvest + 1), "ok")}</td></tr>`).join("");
      const d = $("#gcDes"); if (d) d.onclick = () => { Gr.act({ type: "waste" }); refresh(); };
    };
    refresh();
    return refresh;
  }

  window.Cultivation = { renderFloor, renderSchedule, renderHarvests, renderWholesale, renderCanopy, openBatch };
})();
