/* pages.js — overview, freezers, plate designer, run monitor */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, drawer, closeDrawer, sparkSvg } = Kit;
  const L = Lab.L, A = Assay, C = HB_DATA.constants, ROWS = Lab.ROWS;
  const VIR = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
  function viridis(t) { t = Kit.clamp(t, 0, 1) * (VIR.length - 1); const i = Math.min(VIR.length - 2, Math.floor(t)), f = t - i; const c = VIR[i].map((v, k) => Math.round(v + (VIR[i + 1][k] - v) * f)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
  const ROLE = { sample: ["Sample", "var(--c1)"], pos: ["Positive control", "var(--c3)"], neg: ["Negative control", "var(--crit)"], blank: ["Blank", "var(--muted-fg)"], std: ["Standard", "var(--c2)"], unknown: ["Unknown", "var(--c1)"], ntc: ["No template", "var(--muted-fg)"], empty: ["Empty", "transparent"] };
  const CMP_COLOR = Object.fromEntries(C.compounds.map((c, i) => [c[0], ["#1D5B92", "#A97E2C", "#1F6F3D", "#439CCC", "#9E366F", "#6A55B8", "#A54A28", "#A5679F"][i]]));
  window.viridis = viridis; window.CMP_COLOR = CMP_COLOR; window.ROLE = ROLE;
  const conc = (v) => v >= 1 ? fmt.n(v, v < 10 ? 2 : 1) + " µM" : fmt.n(v * 1000, v * 1000 < 10 ? 2 : 0) + " nM";
  window.conc = conc;

  /* ---------------------------------------------------------------------- plate SVG */
  function plateSvg(id, opts = {}) {
    const W = 12 * 34 + 40, H = 8 * 34 + 34;
    let s = `<svg id="${id}" class="plate" viewBox="0 0 ${W} ${H}" role="img" aria-label="96-well plate"><rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="16" class="plate-body"/>`;
    for (let c = 0; c < 12; c++) s += `<text x="${40 + c * 34 + 15}" y="20" class="plate-lab">${c + 1}</text>`;
    for (let r = 0; r < 8; r++) {
      s += `<text x="16" y="${34 + r * 34 + 19}" class="plate-lab">${ROWS[r]}</text>`;
      for (let c = 0; c < 12; c++) s += `<circle cx="${40 + c * 34 + 15}" cy="${34 + r * 34 + 15}" r="13" class="well" data-w="${ROWS[r]}${c + 1}"/>`;
    }
    s += `<rect class="read-head" x="30" y="28" width="${12 * 34 + 4}" height="28" rx="6" style="display:none"/></svg>`;
    return s;
  }
  function wellEl(svg, id) { return svg.querySelector(`[data-w="${id}"]`); }
  window.plateSvg = plateSvg; window.wellEl = wellEl;

  /* ---------------------------------------------------------------------- overview */
  function renderOverview(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Halyard Bio · Assay core</div><h1>Lab overview</h1><p>Four freezers, two instruments and every sample in them, live. Start a run from the plate designer, then watch the reader sweep the plate and the curves fit themselves.</p></div>
      <div class="row"><a class="btn primary" href="#/plate">${ICON.plate} Design a plate</a><a class="btn" href="#/run">${ICON.play} Run monitor</a></div></div>
      <div class="grid g5" id="ovK"></div>
      <div class="grid g-2-1 mt"><div class="stack"><div class="grid g4" id="ovFz"></div>
        <div class="card" id="ovRun"></div></div>
        <div class="card feed-card"><div class="card-h"><div><h3>Lab activity</h3><p>Check-ins, check-outs, runs and alarms</p></div></div><div class="feed" id="ovFeed" style="max-height:640px"></div></div></div>`;
    let last = 0;
    const feed = () => {
      const evs = L.feed, fresh = evs.filter((e) => e.seq > last);
      const row = (e, n) => `<div class="feed-row${n ? " new" : ""}"><span class="feed-dot" style="background:${{ ok: "var(--ok)", crit: "var(--crit)", warn: "var(--warn)", info: "var(--primary)" }[e.cls] || "var(--muted-fg)"}"></span><div><div class="feed-t">${esc(e.title)}</div><div class="feed-s">${esc(e.sub)}</div></div><div class="small muted nowrap">${fmt.clock(new Date(Lab.START.getTime() + e.t * 60000))}</div></div>`;
      if (!last) $("#ovFeed").innerHTML = evs.slice(-40).reverse().map((e) => row(e)).join("");
      else if (fresh.length) $("#ovFeed").insertAdjacentHTML("afterbegin", fresh.reverse().map((e) => row(e, true)).join(""));
      if (evs.length) last = evs[evs.length - 1].seq;
    };
    const refresh = () => {
      const out = [...L.samples.values()].filter((s) => s.out).length, active = L.runs.filter((r) => !r.done), alarms = L.freezers.filter((f) => f.alarm);
      const today = L.runs.filter((r) => r.start >= -8.5 * 60);
      $("#ovK").innerHTML = kpi(ICON.box + "Samples tracked", fmt.n(L.samples.size), `${out} checked out now`) + kpi(ICON.play + "Runs today", fmt.n(today.length), active.length ? `${active.length} running` : "instruments idle") +
        kpi(ICON.plate + "Plate reader", L.runs.some((r) => !r.done && Lab.RUN_TYPES[r.type].instrument === "Plate reader") ? "Running" : "Idle", "absorbance & kinetic") +
        kpi(ICON.dna + "qPCR cycler", L.runs.some((r) => !r.done && r.type === "qpcr") ? "Running" : "Idle", "40-cycle program") +
        kpi(ICON.snow + "Freezer alarms", alarms.length ? alarms.map((f) => f.name).join(", ") : "None", alarms.length ? "temperature above limit" : "all within limits", alarms.length ? "alert" : "");
      $("#ovFz").innerHTML = L.freezers.map((F) => `<a class="card fz-card ${F.alarm ? "alarm" : ""} ${F.set <= -70 ? "frost" : ""}" href="#/freezers/${F.id}" style="color:inherit;text-decoration:none">
        <div class="row" style="justify-content:space-between"><b>${esc(F.name)}</b>${F.alarm ? chip("ALARM", "crit") : chip(`${F.set} °C`, "info")}</div>
        <div class="fz-temp num">${F.temp.toFixed(1)}<small> °C</small></div>${sparkSvg(F.hist.slice(-120), { w: 180, h: 34, color: F.alarm ? "var(--crit)" : "var(--c4)" })}
        <div class="small muted">${F.boxes.length} boxes · ${F.boxes.reduce((s, b) => s + b.slots.filter(Boolean).length, 0)} samples</div></a>`).join("");
      const r = L.runs.slice().reverse().find((x) => !x.done) || L.runs[L.runs.length - 1];
      if (r) {
        const p = Lab.progress(r);
        $("#ovRun").innerHTML = `<div class="card-h"><div><h3>${r.done ? "Last run" : "Running now"}: ${esc(r.name)}</h3><p>${esc(Lab.RUN_TYPES[r.type].label)} · ${r.plateId}</p></div><a class="btn small" href="#/${r.done ? "results/" + r.id : "run"}">${r.done ? "See results" : "Watch"} →</a></div>
          <div class="row" style="flex-wrap:nowrap">${Kit.bar(p, r.done ? "var(--ok)" : "var(--brand)")}<span class="small num">${Math.round(p * 100)}%</span></div>
          <div class="small muted mt">${r.done ? "Finished " + fmt.clock(new Date(Lab.START.getTime() + (r.start + r.minutes) * 60000)) : "About " + fmt.dur(Math.max(0, r.start + r.minutes - L.t)) + " left"}${r.type === "dose" && r.done ? ` · Z′ ${r.qc.z.toFixed(2)}` : ""}</div>`;
      }
      feed();
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- freezers: freezer → rack → box, with zooms */
  let lastClickRect = null;
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-zoom]"); if (a) lastClickRect = a.getBoundingClientRect(); }, true);
  function zoomIn(el) {
    if (!lastClickRect || !el.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect(), from = lastClickRect;
    el.animate([{ transform: `translate(${from.left - r.left}px, ${from.top - r.top}px) scale(${from.width / r.width}, ${from.height / r.height})`, opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2,.7,.2,1)" });
    el.style.transformOrigin = "0 0";
    lastClickRect = null;
  }
  function renderFreezers(view, seg2) {
    const F = L.fz[seg2[1]], boxKey = seg2.slice(2).join("/");
    if (!F) {
      view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Sample storage</div><h1>Freezers</h1><p>Every sample has a place: freezer, shelf, rack, box and position. Click in to drill down. Ultra-low freezers alarm if they warm past −70 °C.</p></div></div>
        <div class="grid g4">${L.freezers.map((G) => `<a class="card fz-big ${G.set <= -70 ? "frost" : ""} ${G.alarm ? "alarm" : ""}" href="#/freezers/${G.id}" data-zoom style="color:inherit;text-decoration:none"><div class="row" style="justify-content:space-between"><h3>${esc(G.name)}</h3>${chip(G.set + " °C", "info")}</div>
          <div class="fz-door">${[...Array(G.shelves)].map((_, s) => `<div class="fz-shelf">${G.boxes.filter((b) => b.shelf === s + 1).map((b) => `<i style="background:${Lab.TYPES.find((t) => t.key === b.type).color};opacity:${.25 + .75 * b.slots.filter(Boolean).length / 81}"></i>`).join("")}</div>`).join("")}</div>
          <div class="fz-temp num">${G.temp.toFixed(1)}<small> °C</small></div><div class="small muted">${G.boxes.length} boxes · ${G.boxes.reduce((s, b) => s + b.slots.filter(Boolean).length, 0)} samples</div></a>`).join("")}</div>
        <div class="card mt"><div class="card-h"><h3>Find a sample</h3></div><input class="input" id="fzQ" placeholder="Name or ID, e.g. HB-123 or HEK293" style="width:100%;max-width:420px"><div id="fzR" class="mt"></div></div>`;
      $("#fzQ").oninput = (e) => {
        const q = e.target.value.trim().toLowerCase();
        const hits = q.length < 2 ? [] : [...L.samples.values()].filter((s) => s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)).slice(0, 12);
        $("#fzR").innerHTML = hits.map((s) => { const b = Lab.boxOf(s); return `<a class="row" style="padding:6px 0;border-bottom:1px solid var(--border);color:inherit" href="#/freezers/${s.freezer}/${b.key.split("/").slice(1).join("/")}?s=${s.id}"><span class="mono">${s.id}</span><b>${esc(s.name)}</b><span class="spacer"></span><span class="small muted">${esc(L.fz[s.freezer].name)} · box ${b.label} · ${pos(s.slot)}</span></a>`; }).join("") || (q.length > 1 ? '<div class="muted small">No match.</div>' : "");
      };
      return () => {};
    }
    if (!boxKey) {
      view.innerHTML = `<div class="page-head"><div><div class="eyebrow"><a href="#/freezers">Freezers</a></div><h1>${esc(F.name)}</h1><p>${F.shelves} shelves × ${F.racks} racks × ${F.boxes.length / F.shelves / F.racks} boxes. Set point ${F.set} °C.</p></div>
        <div class="row">${F.set <= -70 ? `<button class="btn ${L.doorOpen === F.id ? "danger" : ""}" id="fzDoor">${L.doorOpen === F.id ? "Close the door" : "Demo: leave the door open"}</button>` : ""}</div></div>
        <div class="grid g-2-1"><div class="card ${F.set <= -70 ? "frost" : ""}" id="fzInside"><div class="fz-grid" style="grid-template-columns:repeat(${F.racks},1fr)">${[...Array(F.shelves)].map((_, s) => [...Array(F.racks)].map((__, r) => `<div class="fz-rack"><div class="small muted">Shelf ${s + 1} · rack ${r + 1}</div><div class="fz-boxes">${F.boxes.filter((b) => b.shelf === s + 1 && b.rack === r + 1).map((b) => {
          const n = b.slots.filter(Boolean).length, t = Lab.TYPES.find((x) => x.key === b.type);
          return `<a class="fz-box" data-zoom href="#/freezers/${F.id}/${b.shelf}/${b.rack}/${b.box}" title="${esc(t.label)} · ${n}/81"><span style="background:${t.color}"></span><b>${b.label}</b><small>${n}/81</small></a>`; }).join("")}</div></div>`).join("")).join("")}</div></div>
          <div class="stack"><div class="card"><div class="card-h"><h3>Temperature</h3><span class="fz-temp num" id="fzT" style="font-size:22px"></span></div>${canvasBox("fzChart", "short")}</div>
          <div class="card"><h3>Contents</h3><div class="mt">${Lab.TYPES.map((t) => { const n = F.boxes.filter((b) => b.type === t.key).reduce((s, b) => s + b.slots.filter(Boolean).length, 0); return n ? `<div class="row" style="justify-content:space-between;padding:3px 0"><span><i class="sw" style="background:${t.color}"></i> ${t.label}</span><b>${n}</b></div>` : ""; }).join("")}</div></div></div></div>`;
      zoomIn($("#fzInside"));
      const btn = $("#fzDoor"); if (btn) btn.onclick = () => { Lab.act({ type: "door", fz: F.id, on: L.doorOpen !== F.id }); if (L.doorOpen) { toast(`${esc(F.name)}'s door is open. Press play and watch the temperature climb.`); if (!Kit.Clock.playing) Kit.Clock.play(); } Kit.route(); };
      const ch = chart("fzChart", { type: "line", n: F.hist.length, noX: true, animate: false, yFmt: (v) => v.toFixed(0) + "°", series: [{ name: "°C", y: F.hist.slice(), color: "var(--c4)" }], hlines: [{ y: F.set + 10, label: "alarm", color: "var(--crit)" }] });
      return () => { $("#fzT").textContent = F.temp.toFixed(1) + " °C"; $("#fzT").className = "fz-temp num " + (F.alarm ? "crit-txt" : ""); ch.update({ n: F.hist.length, series: [{ name: "°C", y: F.hist.slice(), color: F.alarm ? "var(--crit)" : "var(--c4)" }] }); };
    }
    const b = F.boxes.find((x) => x.key === `${F.id}/${boxKey}`);
    if (!b) { view.innerHTML = '<div class="empty">Box not found.</div>'; return; }
    const focus = (location.hash.match(/[?&]s=([^&]+)/) || [])[1];
    const t = Lab.TYPES.find((x) => x.key === b.type);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow"><a href="#/freezers">Freezers</a> / <a href="#/freezers/${F.id}">${esc(F.name)}</a></div><h1>Box ${b.label}</h1><p>Shelf ${b.shelf}, rack ${b.rack}, position ${b.box} · ${esc(t.label)} box · ${b.slots.filter(Boolean).length} of 81 positions filled.</p></div></div>
      <div class="grid g-1-2"><div class="card ${F.set <= -70 ? "frost" : ""}" id="boxCard"><div class="box-grid">${b.slots.map((id, i) => { const s = id && L.samples.get(id); return `<button class="tube ${s ? "" : "empty"} ${s && s.out ? "out" : ""} ${id === focus ? "focus" : ""}" ${s ? `data-s="${id}" style="--tc:${t.color}"` : ""} title="${s ? esc(s.name) + " · " + pos(i) : pos(i) + " empty"}"></button>`; }).join("")}</div>
        <div class="small muted mt">Rows A–I, columns 1–9. Hollow tubes are checked out.</div></div>
        <div class="card"><div class="card-h"><h3>In this box</h3></div><div class="table-wrap scroll"><table><thead><tr><th>Pos</th><th>ID</th><th>Name</th><th>Conc.</th><th>Owner</th><th class="r">Thaws</th></tr></thead><tbody>
          ${b.slots.map((id, i) => id ? L.samples.get(id) : null).map((s, i) => s ? `<tr class="click ${s.id === focus ? "flash-up" : ""}" data-s="${s.id}"><td>${pos(i)}</td><td class="mono">${s.id}</td><td>${esc(s.name)}</td><td class="small">${esc(s.conc)}</td><td class="small">${esc(s.owner)}</td><td class="r">${s.thaws}</td></tr>` : "").join("")}</tbody></table></div></div></div>`;
    zoomIn($("#boxCard"));
    $$("[data-s]").forEach((el) => el.onclick = () => openSample(L.samples.get(el.dataset.s)));
    if (focus && L.samples.get(focus)) setTimeout(() => openSample(L.samples.get(focus)), 400);
    return null;
  }
  function pos(i) { return "ABCDEFGHI"[Math.floor(i / 9)] + (i % 9 + 1); }
  function openSample(s) {
    const b = Lab.boxOf(s), t = Lab.TYPES.find((x) => x.key === s.type);
    const d = drawer(`<div class="eyebrow">${esc(t.label)}</div><h2>${esc(s.name)}</h2><div class="row mt">${chip(s.id, "info")}${s.out ? chip("Checked out", "warn") : chip("In storage", "ok")}</div>`,
      `<div class="grid g2">${kpi("Location", esc(L.fz[s.freezer].name), `box ${b.label} · ${pos(s.slot)}`)}${kpi("Concentration", esc(s.conc), "")}${kpi("Owner", esc(s.owner), "fictional")}${kpi("Freeze–thaw cycles", s.thaws, s.thaws >= 5 ? "consider a fresh aliquot" : "")}</div>
       <h3 class="mt2">History</h3><div class="steps mt"><div class="step"><div><b>Created</b><div class="small muted">${fmt.date(s.created)}</div></div></div><div class="step"><div><b>Stored</b><div class="small muted">${esc(L.fz[s.freezer].name)} ${b.label}</div></div></div>${s.thaws ? `<div class="step"><div><b>Thawed ${s.thaws}×</b><div class="small muted">for assays</div></div></div>` : ""}</div>
       ${s.type === "compound" ? `<div class="callout mt small">This compound is on today's dose-response plate. <a href="#/plate">Open the plate designer →</a></div>` : ""}`,
      `<button class="btn primary" id="smpOut">${s.out ? "Return to storage" : "Check out"}</button>`);
    d.querySelector("#smpOut").onclick = () => { Lab.act({ type: "checkout", id: s.id }); toast(`${esc(s.name)} ${s.out ? "checked out" : "returned to " + esc(L.fz[s.freezer].name)}.`); closeDrawer(); Kit.route(); };
  }

  /* ---------------------------------------------------------------------- plate designer */
  const PD = { tool: "sample", cmp: C.compounds[0][0], dose: 1 };
  function renderPlate(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Experiment setup</div><h1>Plate designer</h1><p>The dose-response layout from the research: eight compounds down the rows, ten 3-fold doses across, controls in columns 1 and 12. Paint wells by clicking or dragging, or lay a dilution series across a row. Then send it to the reader.</p></div>
      <div class="row"><button class="btn" id="pdReset">Reset layout</button><button class="btn primary" id="pdRun">${ICON.play} Run on plate reader</button></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr)"><div class="card"><div class="row mb">${seg("pdTool", [["sample", "Compound"], ["pos", "Positive ctrl"], ["neg", "Negative ctrl"], ["blank", "Blank"], ["empty", "Empty"]], PD.tool)}
          <select class="input" id="pdCmp">${C.compounds.map((c) => `<option ${c[0] === PD.cmp ? "selected" : ""}>${c[0]}</option>`).join("")}</select></div>
        <div id="pdPlate">${plateSvg("pdSvg")}</div><div class="legend mt" id="pdLeg"></div></div>
        <div class="stack"><div class="card"><h3>Dilution series</h3><p class="small muted">Fill a row's columns 2–11 with a serial dilution of one compound.</p>
          <div class="row mt"><select class="input" id="dsRow">${[...ROWS].map((r) => `<option>${r}</option>`).join("")}</select><select class="input" id="dsCmp">${C.compounds.map((c) => `<option>${c[0]}</option>`).join("")}</select></div>
          ${Kit.slider("dsTop", "Top dose (µM)", 1, 300, 1, 100, (v) => v)}${Kit.slider("dsFold", "Fold step", 2, 5, 0.5, 3, (v) => v + "×")}
          <button class="btn mt" id="dsGo">Lay the series</button></div>
          <div class="card"><h3>Hover a well</h3><div id="pdInfo" class="small muted mt">Point at a well to see what's in it.</div></div>
          <div class="card"><h3>Demo conditions</h3><label class="row small mt"><input type="checkbox" id="pdEdge" ${L.edge ? "checked" : ""}> Edge evaporation (plate sat uncovered)</label><label class="row small"><input type="checkbox" id="pdFail" ${L.failCtrl ? "checked" : ""}> Degraded positive control</label></div></div></div>`;
    const svg = $("#pdSvg");
    const paintAll = () => Object.entries(L.plate).forEach(([id, w]) => paintWell(wellEl(svg, id), w));
    paintAll();
    $("#pdLeg").innerHTML = C.compounds.map((c) => `<span><i style="background:${CMP_COLOR[c[0]]}"></i>${c[0]}</span>`).join("") + ["pos", "neg", "blank"].map((k) => `<span><i style="background:${ROLE[k][1]}"></i>${ROLE[k][0]}</span>`).join("");
    onSeg("pdTool", (v) => { PD.tool = v; });
    $("#pdCmp").onchange = (e) => { PD.cmp = e.target.value; };
    let painting = false, batch = [];
    const spec = () => PD.tool === "sample" ? { role: "sample", compound: PD.cmp, dose: null } : { role: PD.tool };
    const paintOne = (el) => {
      const id = el.dataset.w; if (batch.includes(id)) return; batch.push(id);
      const sp = spec(); if (sp.role === "sample") sp.dose = (L.plate[id] && L.plate[id].dose) || 100 / Math.pow(3, Math.max(0, Number(id.slice(1)) - 2));
      L.plate[id] = sp; paintWell(el, sp); Kit.pop(el);
    };
    svg.addEventListener("pointerdown", (e) => { const el = e.target.closest(".well"); if (!el) return; painting = true; batch = []; paintOne(el); });
    svg.addEventListener("pointerover", (e) => { const el = e.target.closest(".well"); if (!el) return; const w = L.plate[el.dataset.w]; $("#pdInfo").innerHTML = `<b>${el.dataset.w}</b> · ${ROLE[w.role][0]}${w.role === "sample" ? ` · ${w.compound} at ${conc(w.dose)}` : ""}`; if (painting) paintOne(el); });
    window.addEventListener("pointerup", () => { if (painting && batch.length) Lab.L.actions.push({ type: "paint", t: L.t, wells: batch.slice(), spec: Object.assign({}, L.plate[batch[0]]) }); painting = false; }, { once: false });
    $("#dsGo").onclick = () => {
      const r = $("#dsRow").value, cmp = $("#dsCmp").value, top = Number($("#dsTop").value), fold = Number($("#dsFold").value);
      for (let c = 2; c <= 11; c++) setTimeout(() => { const id = r + c, sp = { role: "sample", compound: cmp, dose: top / Math.pow(fold, c - 2) }; Lab.act({ type: "paint", wells: [id], spec: sp }); paintWell(wellEl(svg, id), sp); Kit.pop(wellEl(svg, id)); }, (c - 2) * 60);
      toast(`Row ${r}: ${esc(cmp)} from ${top} µM in ${fold}-fold steps.`);
    };
    Kit.onSlider("dsTop", () => {}); Kit.onSlider("dsFold", () => {}, (v) => v + "×");
    $("#pdReset").onclick = () => { Lab.act({ type: "layout" }); paintAll(); toast("Back to the standard layout."); };
    $("#pdEdge").onchange = (e) => Lab.act({ type: "toggle", key: "edge", on: e.target.checked });
    $("#pdFail").onchange = (e) => Lab.act({ type: "toggle", key: "failCtrl", on: e.target.checked });
    $("#pdRun").onclick = () => {
      const r = Lab.L.runs.find((x) => !x.done && Lab.RUN_TYPES[x.type].instrument === "Plate reader");
      if (r) { toast(`The plate reader is busy with ${esc(r.name)}.`); return; }
      Lab.act({ type: "run", run: "dose", name: "Dose-response screen" }); location.hash = "#/run"; if (!Kit.Clock.playing) Kit.Clock.play();
    };
    return null;
  }
  function paintWell(el, w) {
    if (!el) return;
    el.style.fill = w.role === "sample" ? CMP_COLOR[w.compound] : ROLE[w.role][1];
    el.style.fillOpacity = w.role === "sample" ? String(0.25 + 0.75 * Kit.clamp((Math.log10(w.dose) + 2.5) / 4.5, 0, 1)) : w.role === "empty" ? "0" : "0.9";
  }
  window.paintWell = paintWell;

  Object.assign(window, { renderOverview, renderFreezers, renderPlate, openSample });
})();
