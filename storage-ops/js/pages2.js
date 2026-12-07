/* pages2.js — rate increases, collections, gate & access, rent a unit, finance, about, and the tenant/unit drawers */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, drawer, closeDrawer } = Kit;
  const S = TWSim, W = S.W, Mo = TWModel;
  const RESEARCH = "https://research.stellargrove.com/ops/storage_pricing/";

  /* ---------------------------------------------------------------------- drawers */
  function stageChip(x) {
    const s = S.stage(x);
    return chip(s, { Current: "ok", Due: "", Late: "warn", Overlocked: "crit", "Pre-lien": "crit" }[s]);
  }
  function openTenant(x) {
    const u = W.units.get(x.unit), F = W.fac[x.fac], c = F.cats[x.size], d = S.dpd(x);
    if (window.CURRENT_MAP && CURRENT_MAP.F === F) CURRENT_MAP.focus(u);
    const gap = x.rate / c.street - 1;
    const e = x.ecri;
    const dr = drawer(`<div class="eyebrow">${esc(F.name)} · ${esc(u.id)} · ${esc(S.label(x.size))}</div><h2>${esc(x.name)}</h2><div class="row mt" style="gap:6px">${stageChip(x)}${x.autopay ? chip("Autopay", "info") : ""}${x.insured ? chip("Insured") : ""}</div>`,
      `<div class="grid g2">${kpi("Rent", fmt.usd(x.rate) + "/mo", `street ${fmt.usd(c.street)} (${fmt.signedPct(gap, 0)})`)}${kpi("Balance", fmt.usd(x.balance), d > 0 ? `${Math.floor(d)} days past due` : "paid up", x.balance > 0.5 && d >= S.LATE_DAYS ? "alert" : "")}
        ${kpi("Tenant for", S.tenureText(x), "since " + fmt.date(S.dateAt(x.moveIn)))}${kpi("Gate code", `<span class="mono" style="font-size:22px">${x.overlock ? "<s>" + x.gate + "</s>" : x.gate}</span>`, x.overlock ? "blocked by overlock" : x.lastVisit != null ? "last in " + fmt.ago((W.t - x.lastVisit)) : "no visits yet this run")}</div>
        ${e ? `<div class="callout mt">${e.applied ? "Rate increased" : "Rate-increase notice sent"}: +${(e.x * 100).toFixed(0)}% to ${fmt.usd(e.newRate)}/mo${e.applied ? "" : ", effective " + fmt.date(S.dateAt(e.at))}. Move-out risk is ${Mo.ecriHazard(e.x, (W.t - e.at) / S.MONTH, e.newRate, c.street).toFixed(1)}× normal ${e.applied ? "for now" : "once it takes effect"}.</div>` : ""}
        <h3 class="mt2">Recent payments</h3><div class="small">${x.paid.length ? x.paid.slice().reverse().slice(0, 8).map((p) => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--border);padding:5px 0"><span>${fmt.time(S.dateAt(p.t))}</span><b>${fmt.usd(p.amount)}</b></div>`).join("") : '<div class="muted">None during this run yet.</div>'}</div>
        <h3 class="mt2">Gate visits</h3><div class="small">${x.visits.length ? x.visits.slice().reverse().map((t) => `<div style="padding:3px 0">${fmt.time(S.dateAt(t))}</div>`).join("") : '<div class="muted">None during this run yet.</div>'}</div>
        <div class="small muted mt">${esc(x.phone)} · fictional tenant</div>`,
      `${x.balance > 0.5 ? `<button class="btn primary" id="tdPay">${ICON.dollar} Take payment ${fmt.usd(x.balance)}</button>` : ""}
       ${x.overlock ? `<button class="btn" id="tdUnlock">${ICON.key} Remove overlock</button>` : `<button class="btn" id="tdLock">${ICON.lock} Overlock</button>`}
       ${!e && gap < -0.03 ? `<button class="btn" id="tdEcri">${ICON.trend} Send +${Math.round(Math.min(0.4, -gap + 0.02) * 100)}% increase</button>` : ""}
       <button class="btn" id="tdOut">Move out</button>`);
    const done = (msg, undo) => { toast(msg, undo ? { undo } : {}); closeDrawer(); Kit.refresh(); };
    const b = (id, fn) => { const el = dr.querySelector(id); if (el) el.onclick = fn; };
    b("#tdPay", () => { const amt = x.balance; S.act({ type: "pay", tenant: x.id }); done(`Payment of <b>${fmt.usd(amt)}</b> taken from ${esc(x.name)}${x.overlock ? "" : ". Overlock removed, gate code active"}.`); });
    b("#tdLock", () => { S.act({ type: "overlock", tenant: x.id }); done(`${esc(u.id)} overlocked. ${esc(x.name)}'s gate code is blocked.`, () => S.act({ type: "unlock", tenant: x.id })); });
    b("#tdUnlock", () => { S.act({ type: "unlock", tenant: x.id }); done(`Overlock removed from ${esc(u.id)}.`); });
    b("#tdEcri", () => { const pct = Math.round(Math.min(0.4, -gap + 0.02) * 100) / 100; S.act({ type: "ecri", tenants: [x.id], x: pct }); done(`Notice sent to ${esc(x.name)}: +${Math.round(pct * 100)}% in 30 days.`); });
    b("#tdOut", () => { S.act({ type: "moveout", tenant: x.id }); done(`${esc(x.name)} moved out of ${esc(u.id)}. The unit is vacant and rentable.`); });
  }
  function openUnit(u) {
    if (u.tenant && W.tenants.get(u.tenant)) return openTenant(W.tenants.get(u.tenant));
    const F = W.fac[u.fac], c = F.cats[u.size];
    if (window.CURRENT_MAP && CURRENT_MAP.F === F) CURRENT_MAP.focus(u);
    drawer(`<div class="eyebrow">${esc(F.name)} · Building ${esc(u.id.split("-")[0])}</div><h2>${esc(u.id)}</h2><div class="row mt">${chip(STATUS_LABEL[unitClass(u)], u.status === "vacant" ? "ok" : "")}</div>`,
      `<div class="grid g2">${kpi("Size", esc(S.label(u.size)), `${u.w * u.h} sq ft`)}${kpi("Street rate", fmt.usd(c.street) + "/mo", `market ${fmt.usd(Mo.SIZE[u.size].p_ref)}`)}
       ${kpi("Vacant for", u.status === "vacant" ? fmt.ago(W.t - u.vacantSince).replace(" ago", "") : "—", "")}${kpi("Same size here", `${F.units.filter((v) => v.size === u.size && v.status === "vacant").length} vacant`, `of ${c.n}`)}</div>
       ${u.status === "auction" ? '<div class="callout warn mt">Contents are being cleared after a lien sale; the unit returns to inventory shortly.</div>' : ""}`,
      u.status === "vacant" ? `<a class="btn primary" href="#/rent?unit=${encodeURIComponent(u.key)}">${ICON.key} Rent this unit</a><a class="btn" href="#/pricing/${F.id}/${u.size}">Price this size</a>` : "");
  }
  window.openTenant = openTenant; window.openUnit = openUnit;

  /* ---------------------------------------------------------------------- rate increases */
  const EC = { x: null, minTenure: 12 };
  function candidates() {
    return [...W.tenants.values()].filter((x) => {
      if (x.balance > 0.5 || x.ecri && W.t - x.ecri.sent < 365 * S.DAY) return false;
      const c = W.fac[x.fac].cats[x.size];
      return (W.t - x.moveIn) / S.MONTH >= EC.minTenure && x.rate < c.street * 0.97;
    });
  }
  function ecriPlan(cs, xOverride) {
    let add = 0, value = 0, extraOut = 0, bestSum = 0;
    cs.forEach((x) => {
      const F = W.fac[x.fac], c = F.cats[x.size], s = Mo.SIZE[x.size];
      const vac = Mo.vacancyMonths(c.n, Mo.demand(c.lam0, c.street, s.p_ref, s.elasticity), s.stay);
      const b = Mo.bestEcri(x.rate, c.street, s.stay, vac);
      const xx = xOverride != null ? xOverride : b.x;
      add += x.rate * xx;
      value += Mo.ecriValue(xx, x.rate, c.street, s.stay, vac) - Mo.ecriValue(0, x.rate, c.street, s.stay, vac);
      bestSum += b.x;
      const m = 1 + Mo.C.ECRI_BETA * xx + Mo.C.ECRI_KAPPA * xx * xx;
      extraOut += (1 - Math.exp(-Mo.C.ECRI_MONTHS * m / s.stay)) - (1 - Math.exp(-Mo.C.ECRI_MONTHS / s.stay));
    });
    return { add, value, extraOut, avgBest: cs.length ? bestSum / cs.length : 0 };
  }
  function renderEcri(view) {
    const cs = candidates();
    const auto = ecriPlan(cs);
    if (EC.x == null) EC.x = Math.round(auto.avgBest * 100) / 100;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Revenue management</div><h1>Existing-customer rate increases</h1>
      <p>Long-tenured tenants often pay well under today's street rate. A rate increase raises their rent but also the chance they leave, at a planted response (move-out risk ×${(1 + Mo.C.ECRI_BETA * .1 + Mo.C.ECRI_KAPPA * .01).toFixed(1)} for three months after a 10% notice). A vacated unit re-rents at street after a wait and a free first month.</p></div></div>
      <div class="grid g4" id="ecK"></div>
      <div class="grid g-1-2 mt"><div class="card hero"><h3>Send a batch</h3><p class="small muted">Candidates: at least ${EC.minTenure} months in, paying 3%+ under street, no increase in the last year, nothing past due.</p>
        ${Kit.slider("ecX", "Increase", 0, Mo.C.ECRI_GRID[Mo.C.ECRI_GRID.length - 1], 0.01, EC.x, (v) => "+" + Math.round(v * 100) + "%")}
        ${Kit.slider("ecT", "Minimum tenure", 6, 36, 1, EC.minTenure, (v) => v + " mo")}
        <div class="row mt"><button class="btn" id="ecAuto">${ICON.spark} Each tenant's best increase</button><button class="btn primary" id="ecSend">Send ${cs.length} notices</button></div>
        <div class="callout mt small" id="ecNote"></div></div>
        <div class="card"><div class="card-h"><div><h3>Value of an increase, across all candidates</h3><p>Expected revenue over 24 months vs sending nothing, by increase size</p></div></div>${canvasBox("ecCurve")}</div></div>
      <div class="grid g-2-1 mt"><div class="card"><div class="card-h"><h3>Candidates</h3><span class="small muted">${cs.length} tenants · sorted by gap to street</span></div><div class="table-wrap scroll"><table><thead><tr><th>Tenant</th><th>Unit</th><th class="r">Tenure</th><th class="r">Pays</th><th class="r">Street</th><th>Gap</th><th class="r">Best increase</th></tr></thead><tbody>
        ${cs.map((x) => ({ x, c: W.fac[x.fac].cats[x.size] })).sort((a, b) => a.x.rate / a.c.street - b.x.rate / b.c.street).slice(0, 120).map(({ x, c }) => {
          const s = Mo.SIZE[x.size], vac = Mo.vacancyMonths(c.n, Mo.demand(c.lam0, c.street, s.p_ref, s.elasticity), s.stay), b = Mo.bestEcri(x.rate, c.street, s.stay, vac), g = 1 - x.rate / c.street;
          return `<tr class="click" data-tenant="${x.id}"><td>${esc(x.name)}</td><td>${esc(W.fac[x.fac].name.split(" ")[0])} ${esc(W.units.get(x.unit).id)}</td><td class="r">${S.tenureText(x)}</td><td class="r">${fmt.usd(x.rate)}</td><td class="r">${fmt.usd(c.street)}</td><td><span class="cand-bar" style="width:${Math.round(g * 200)}px"></span> <span class="small">${fmt.pct(g)}</span></td><td class="r">+${Math.round(b.x * 100)}%</td></tr>`;
        }).join("")}</tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Batches sent this run</h3></div><div id="ecB"></div></div></div>`;
    const curveX = Mo.C.ECRI_GRID, curveV = curveX.map((x) => ecriPlan(cs, x).value);
    const ch = chart("ecCurve", { type: "line", n: curveX.length, xLabel: (i) => "+" + Math.round(curveX[i] * 100) + "%", yFmt: (v) => fmt.big(v), series: [{ name: "Value vs no increase", y: curveV, color: "var(--c1)", area: true }], vlines: [] });
    const upd = () => {
      const p = ecriPlan(cs, EC.x);
      $("#ecK").innerHTML = kpi(ICON.users + "Candidates", fmt.n(cs.length), `of ${W.tenants.size} tenants`) + kpi(ICON.dollar + "Added rent if all stay", fmt.usd(p.add) + "/mo", `+${Math.round(EC.x * 100)}% on ${fmt.usd(cs.reduce((s, x) => s + x.rate, 0))}`) +
        kpi(ICON.alert + "Extra move-outs expected", fmt.n(p.extraOut, 1), "in the three months after notice") + kpi(ICON.trend + "Net value, 24 months", fmt.big(p.value), "after churn and re-renting", p.value > 0 ? "good" : "alert");
      $("#ecNote").innerHTML = p.value < ecriPlan(cs).value - 1 ? `Sending each tenant their own best increase would be worth ${fmt.big(ecriPlan(cs).value)} instead.` : `${ICON.check} Close to the best this batch can do.`;
      ch.update({ vlines: [{ x: Math.round(EC.x * 100), label: "+" + Math.round(EC.x * 100) + "%", color: "var(--c5)" }] });
    };
    upd();
    Kit.onSlider("ecX", (v) => { EC.x = v; upd(); }, (v) => "+" + Math.round(v * 100) + "%");
    Kit.onSlider("ecT", (v) => { EC.minTenure = v; clearTimeout(EC.tm); EC.tm = setTimeout(() => Kit.route(), 250); }, (v) => v + " mo");
    $("#ecAuto").onclick = () => { EC.x = Math.round(auto.avgBest * 100) / 100; $("#ecX").value = EC.x; $("#ecXV").textContent = "+" + Math.round(EC.x * 100) + "%"; upd(); };
    $("#ecSend").onclick = () => { if (!cs.length) return; S.act({ type: "ecri", tenants: cs.map((x) => x.id), x: EC.x }); toast(`${cs.length} notices sent: +${Math.round(EC.x * 100)}%, effective in 30 days. Watch the batch below as tenants react.`); Kit.route(); };
    const batches = () => {
      $("#ecB").innerHTML = W.ecriBatches.length ? W.ecriBatches.slice().reverse().map((b) => {
        const ts = [...W.tenants.values()].filter((x) => x.ecri && x.ecri.sent === b.t);
        const gone = b.n - ts.length;
        return `<div style="border-bottom:1px solid var(--border);padding:8px 0"><div class="row"><b>+${Math.round(b.x * 100)}% · ${b.n} tenants</b><span class="spacer"></span><span class="small muted">${fmt.day(S.dateAt(b.t))}</span></div>
          <div class="small">${ts.filter((x) => x.ecri.applied).length ? "In effect" : "Effective " + fmt.day(S.dateAt(b.t + 30 * S.DAY))} · ${gone} moved out so far · ${fmt.usd(ts.reduce((s, x) => s + x.ecri.newRate - x.rate / (x.ecri.applied ? 1 + x.ecri.x : 1), 0))}/mo added among those who stayed</div></div>`;
      }).join("") : '<div class="empty small">No batches yet. Send one and fast-forward a month.</div>';
    };
    batches();
    return batches;
  }

  /* ---------------------------------------------------------------------- collections */
  function renderCollections(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Collections</div><h1>Delinquency & liens</h1><p>Rent bills on the 1st. Tenants who haven't paid move down a ladder: a late fee on day ${S.LATE_DAYS}, an overlock on day ${S.OVERLOCK_DAYS} (their gate code stops working), a pre-lien notice on day ${S.PRELIEN_DAYS} and a lien sale on day ${S.LIEN_DAYS}. These timings are a fictional policy; real lien timelines are set by state law.</p></div>
      <button class="btn primary" id="coSweep">${ICON.lock} Run overlock sweep</button></div>
      <div class="ladder" id="coLadder"></div>
      <div class="grid g-2-1 mt"><div class="card"><div class="card-h"><h3>Past-due tenants</h3><span class="small muted" id="coCount"></span></div><div class="table-wrap scroll"><table><thead><tr><th>Tenant</th><th>Unit</th><th class="r">Owed</th><th class="r">Days</th><th>Stage</th><th></th></tr></thead><tbody id="coRows"></tbody></table></div></div>
        <div class="stack"><div class="card"><div class="card-h"><h3>Collected per day</h3></div>${canvasBox("coChart", "short")}</div><div class="card"><div class="card-h"><h3>Lien sales this run</h3></div><div id="coLiens" class="small"></div></div></div></div>`;
    chart("coChart", { type: "bar", bars: { values: W.hist.slice(-45).map((h) => h.collected), color: "var(--c3)", name: "Collected" }, xLabel: (i) => dayLabel(W.hist.slice(-45)[i]), yFmt: (v) => fmt.big(v) });
    $("#coSweep").onclick = () => {
      const due = [...W.tenants.values()].filter((x) => !x.overlock && S.dpd(x) >= S.OVERLOCK_DAYS);
      if (!due.length) { toast("Nobody is past the overlock threshold right now. Fast-forward past the 11th of the month."); return; }
      S.act({ type: "lienrun", tenants: due.map((x) => x.id) });
      const fac = W.tenants.get(due[0].id).fac;
      toast(`${due.length} unit${due.length > 1 ? "s" : ""} overlocked. Showing ${esc(W.fac[fac].name)}.`);
      location.hash = "#/map/" + fac + "?f=overlock";
    };
    const refresh = () => {
      const ts = [...W.tenants.values()].filter((x) => x.balance > 0.5 && S.dpd(x) > 0).sort((a, b) => S.dpd(b) - S.dpd(a));
      const st = (k) => ts.filter((x) => S.stage(x) === k);
      $("#coLadder").innerHTML = [["Due", "Billed, within grace", "Due"], ["Late", `day ${S.LATE_DAYS}+ · late fee`, "Late"], ["Overlocked", `day ${S.OVERLOCK_DAYS}+ · gate blocked`, "Overlocked"], ["Pre-lien", `day ${S.PRELIEN_DAYS}+ · notice sent`, "Pre-lien"]]
        .map(([k, d]) => { const a = st(k); return `<div><div class="d">${k}</div><b>${a.length}</b><div class="small muted">${d} · ${fmt.usd(a.reduce((s, x) => s + x.balance, 0))}</div></div>`; }).join("") +
        `<div><div class="d">Lien sales</div><b>${W.lienLog.filter((l) => l.t >= 0).length}</b><div class="small muted">day ${S.LIEN_DAYS} · this run</div></div>`;
      $("#coCount").textContent = `${ts.length} tenants · ${fmt.usd(ts.reduce((s, x) => s + x.balance, 0))} owed`;
      $("#coRows").innerHTML = ts.slice(0, 150).map((x) => `<tr><td><a href="#" data-tenant="${x.id}">${esc(x.name)}</a></td><td>${esc(W.fac[x.fac].name.split(" ")[0])} ${esc(W.units.get(x.unit).id)}</td><td class="r">${fmt.usd(x.balance)}</td><td class="r">${Math.floor(S.dpd(x))}</td><td>${stageChip(x)}</td>
        <td class="r"><button class="btn small" data-pay="${x.id}">Take payment</button></td></tr>`).join("") || '<tr><td colspan="6" class="empty">Everyone is paid up.</td></tr>';
      $$("[data-pay]").forEach((b) => b.onclick = () => { const x = W.tenants.get(b.dataset.pay); const amt = x.balance; S.act({ type: "pay", tenant: x.id }); Kit.flash(b.closest("tr"), true); toast(`Took ${fmt.usd(amt)} from ${esc(x.name)}.`); setTimeout(refresh, 500); });
      $("#coLiens").innerHTML = W.lienLog.slice().reverse().slice(0, 8).map((l) => `<div style="padding:4px 0;border-bottom:1px solid var(--border)">${fmt.day(S.dateAt(l.t))} · ${esc(W.units.get(l.unit).id)} · ${esc(l.name)} · ${fmt.usd(l.balance)} written off</div>`).join("") || '<div class="muted">None yet.</div>';
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- gate & access */
  function renderAccess(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Security</div><h1>Gate & access</h1><p>Every tenant has a keypad code. Visits follow access hours and the day of the week; an overlocked tenant's code is refused at the gate.</p></div></div>
      <div class="grid g4" id="acK"></div>
      <div class="grid g-2-1 mt"><div class="stack"><div class="card"><div class="card-h"><div><h3>Entries by hour</h3><p>Today vs the average day this run</p></div></div>${canvasBox("acHour", "short")}</div>
        <div class="card"><div class="card-h"><div><h3>Last 7 days, hour by hour</h3></div></div><div class="heat" id="acHeat"></div></div></div>
        <div class="card"><div class="card-h"><h3>Gate log</h3><span class="live-dot ${Kit.Clock.playing ? "on" : ""}"></span></div><div class="feed" id="acFeed" style="max-height:640px"></div></div></div>`;
    const feed = liveFeed($("#acFeed"), (e) => e.type === "gate" || e.type === "denied", 60);
    let hourChart = null, lastDay = -1;
    const refresh = () => {
      const T = W.today, days = W.hist.filter((h) => h.day >= 0);
      const avg = new Array(24).fill(0).map((_, h) => days.length ? days.reduce((s, d) => s + d.gateHours[h], 0) / days.length : 0);
      const peak = avg.indexOf(Math.max(...avg));
      $("#acK").innerHTML = kpi(ICON.key + "Entries today", fmt.n(T.gate), `${days.length ? fmt.n(Kit.mean(days.map((d) => d.gate)), 0) : "—"} on an average day`) + kpi(ICON.lock + "Denied today", fmt.n(T.denied), "overlocked codes", T.denied ? "alert" : "") +
        kpi(ICON.clock + "Busiest hour", days.length ? `${peak}:00` : "—", "average day") + kpi(ICON.users + "Active codes", fmt.n([...W.tenants.values()].filter((x) => !x.overlock).length), `${[...W.tenants.values()].filter((x) => x.overlock).length} blocked`);
      if (!hourChart) hourChart = chart("acHour", { type: "bar", n: 24, xLabel: (i) => i + ":00", bars: { values: T.gateHours.slice(), color: "var(--c1)", name: "Today" }, series: [], yFmt: (v) => fmt.n(v) });
      else hourChart.update({ bars: { values: T.gateHours.slice(), color: "var(--c1)", name: "Today" } });
      if (W.hist.length && W.hist[W.hist.length - 1].day !== lastDay) {
        lastDay = W.hist[W.hist.length - 1].day;
        const last7 = days.slice(-7), mx = Math.max(1, ...last7.flatMap((d) => d.gateHours));
        $("#acHeat").innerHTML = `<div></div>${Array.from({ length: 24 }, (_, h) => `<div style="text-align:center">${h % 3 === 0 ? h : ""}</div>`).join("")}` + (last7.length ? last7.map((d) => `<div>${dayLabel(d)}</div>${d.gateHours.map((v) => `<div class="c" title="${v} entries" style="background:${Kit.withAlpha("var(--c1)", 0.08 + 0.92 * v / mx)}"></div>`).join("")}`).join("") : '<div style="grid-column:1/-1" class="empty small">Run the clock for a day to fill this in.</div>');
      }
      feed();
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- rent a unit (customer flow in a phone) */
  const RF = { step: 0, fac: "MLB", size: null, unit: null, name: "", code: null };
  function renderRent(view) {
    const pre = (location.hash.match(/[?&]unit=([^&]+)/) || [])[1];
    if (pre) { const u = W.units.get(decodeURIComponent(pre)); if (u && u.status === "vacant") Object.assign(RF, { step: 2, fac: u.fac, size: u.size, unit: u.key }); history.replaceState(null, "", "#/rent"); }
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Customer experience</div><h1>Rent a unit online</h1><p>The tenant's side: pick a facility and size, see the exact unit on the map, sign, and get a gate code. Completing it creates a real move-in in the live simulation.</p></div><button class="btn small" id="rfReset">Start over</button></div>
      <div class="grid" style="grid-template-columns:360px minmax(0,1fr);align-items:start"><div class="phone"><div class="phone-screen"><div class="phone-status"><span>${fmt.clock(Kit.Clock.now())}</span><span>●●● 5G</span></div><div class="phone-body" id="rfBody"></div></div></div>
        <div class="card"><div class="card-h"><h3 id="rfMapT"></h3><span class="small muted">Vacant units are white</span></div><div id="rfMap"></div></div></div>`;
    $("#rfReset").onclick = () => { Object.assign(RF, { step: 0, size: null, unit: null, code: null }); Kit.route(); };
    let map = null;
    const drawMap = () => { $("#rfMapT").textContent = W.fac[RF.fac].name; $("#rfMap").innerHTML = ""; map = new SiteMap($("#rfMap"), RF.fac, { onPick: (u) => { if (RF.step >= 1 && u.status === "vacant" && (!RF.size || u.size === RF.size)) { RF.size = u.size; RF.unit = u.key; RF.step = 2; body(); } } }); window.CURRENT_MAP = map; hilite(); };
    const hilite = () => { if (!map) return; map.applyFilter(RF.size ? (u) => u.size === RF.size : null); if (RF.unit) map.focus(W.units.get(RF.unit)); };
    const steps = () => `<div class="rf-steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= RF.step ? "on" : ""}"></i>`).join("")}</div>`;
    const body = () => {
      const el = $("#rfBody"); if (!el) return;
      const F = W.fac[RF.fac];
      let h = steps();
      if (RF.step === 0) {
        h += `<div class="small muted">Tidewater Self Storage</div><div class="rf-title">Where do you need space?</div>` + W.facs.map((G) => { const v = G.units.filter((u) => u.status === "vacant").length; return `<div class="rf-card ${G.id === RF.fac ? "on" : ""}" data-f="${G.id}"><div class="sz">${ICON.home}</div><div><b>${esc(G.name)}</b><div class="small muted">${esc(G.town)} · ${v} units available</div></div></div>`; }).join("");
      } else if (RF.step === 1) {
        h += `<div class="small muted">${esc(F.name)}</div><div class="rf-title">Pick a size</div>` + Object.values(F.cats).map((c) => { const v = F.units.filter((u) => u.size === c.size && u.status === "vacant"); const s = Mo.SIZE[c.size]; return `<div class="rf-card ${v.length ? "" : "dis"}" data-s="${c.size}" style="${v.length ? "" : "opacity:.45;pointer-events:none"}"><div class="sz">${s.w}×${s.d}</div><div style="flex:1"><b>${s.climate ? "Climate-controlled" : "Drive-up"}</b><div class="small muted">${v.length ? v.length + " left" : "Sold out"} · ${s.w * s.d} sq ft</div></div><b>${fmt.usd(c.street)}</b></div>`; }).join("");
      } else if (RF.step === 2) {
        const u = W.units.get(RF.unit), c = F.cats[u.size];
        h += `<div class="small muted">${esc(F.name)} · ${esc(S.label(u.size))}</div><div class="rf-title">Unit ${esc(u.id)}</div><div class="small">Tap another white unit on the map to switch.</div>
          <div class="card mt" style="padding:12px"><div class="row" style="justify-content:space-between"><span>Monthly rent</span><b>${fmt.usd(c.street)}</b></div><div class="row" style="justify-content:space-between"><span>First month</span><b class="ok-txt">Free</b></div><div class="row" style="justify-content:space-between"><span>Admin fee</span><b>$25</b></div></div>
          <input class="input mt" id="rfName" placeholder="Your name" value="${esc(RF.name)}" style="width:100%"><div class="small muted mt">Sign below</div><div class="sig" id="rfSig"><canvas></canvas></div>
          <button class="btn primary rf-btn mt" id="rfSign">Sign & rent</button><div class="small muted mt">A fictional lease. No payment is taken.</div>`;
      } else {
        const u = W.units.get(RF.unit);
        h += `<div class="check-draw" style="text-align:center;margin-top:10px"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="10" opacity=".25"/><path d="M7 12.5l3.2 3.2L17 9"/></svg></div>
          <div class="rf-title" style="text-align:center">You're all set, ${esc(RF.name.split(" ")[0] || "neighbor")}</div><div class="small" style="text-align:center">Unit ${esc(u.id)} at ${esc(F.name)}</div>
          <div class="small muted" style="text-align:center;margin-top:12px">Your gate code</div><div class="code-reveal" id="rfCode">${"0000".split("").map(() => "<span>0</span>").join("")}</div>
          <a class="btn rf-btn" href="#/map/${F.id}?u=${encodeURIComponent(u.key)}">See it on the site map</a>`;
      }
      el.innerHTML = `<div class="slide-in-r">${h}</div>`;
      $$("[data-f]", el).forEach((b) => b.onclick = () => { RF.fac = b.dataset.f; RF.step = 1; RF.size = null; RF.unit = null; drawMap(); body(); });
      $$("[data-s]", el).forEach((b) => b.onclick = () => { RF.size = b.dataset.s; const free = F.units.filter((u) => u.size === RF.size && u.status === "vacant"); RF.unit = free[0].key; RF.step = 2; hilite(); body(); });
      if (RF.step === 2) {
        const cv = $("#rfSig canvas"), ctx = cv.getContext("2d"); let down = false, inked = 0;
        const fit = () => { const r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = Kit.cssVar("--fg"); };
        fit();
        const p = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        cv.onpointerdown = (e) => { down = true; ctx.beginPath(); ctx.moveTo(...p(e)); };
        cv.onpointermove = (e) => { if (!down) return; ctx.lineTo(...p(e)); ctx.stroke(); inked++; };
        cv.onpointerup = () => { down = false; };
        $("#rfName").oninput = (e) => { RF.name = e.target.value; };
        $("#rfSign").onclick = () => {
          if (!RF.name.trim()) { Kit.shake($("#rfName")); $("#rfName").focus(); return; }
          if (inked < 5) { ctx.beginPath(); ctx.moveTo(20, 60); for (let i = 0; i < 40; i++) ctx.lineTo(20 + i * 6, 60 - Math.sin(i / 3) * 14 - i * .4); ctx.stroke(); }
          const btn = $("#rfSign"); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Signing…';
          setTimeout(() => { btn.innerHTML = '<span class="spin"></span> Assigning your gate code…'; }, 700);
          setTimeout(() => {
            S.act({ type: "rent", unit: RF.unit, name: RF.name.trim() });
            const x = W.tenants.get(W.units.get(RF.unit).tenant); RF.code = x ? x.gate : "0000"; RF.step = 3; body(); if (map) map.update();
            const spans = $$("#rfCode span");
            spans.forEach((sp, i) => { let k = 0; const iv = setInterval(() => { sp.textContent = Math.floor(Math.random() * 10); if (++k > 10 + i * 6) { clearInterval(iv); sp.textContent = RF.code[i]; Kit.pop(sp); } }, 55); });
          }, 1500);
        };
      }
    };
    drawMap(); body();
    return () => { if (map) map.update(); };
  }

  /* ---------------------------------------------------------------------- finance */
  function renderFinance(view) {
    const H = W.hist.slice(-90);
    const d = S.dateAt(W.t), mStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    const mtd = W.hist.filter((h) => new Date(h.date + "T00:00:00Z").getTime() >= mStart);
    const sum = (k) => mtd.reduce((s, h) => s + (h[k] || 0), 0);
    const rent = sum("rent"), fees = sum("fees"), exp = sum("expense"), coll = sum("collected");
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Finance</div><h1>Revenue & NOI</h1><p>Rent accrues daily from the rent roll; costs are each facility's fixed operating cost plus a variable cost per occupied unit. Month to date covers ${mtd.length} closed day${mtd.length === 1 ? "" : "s"}.</p></div></div>
      <div class="grid g5">${kpi(ICON.dollar + "Rent, month to date", fmt.usd(rent), "accrued")}${kpi(ICON.alert + "Late fees", fmt.usd(fees), "month to date")}${kpi(ICON.check + "Collected", fmt.usd(coll), "cash in, month to date")}${kpi(ICON.box + "Operating costs", fmt.usd(exp), "month to date")}${kpi(ICON.trend + "NOI margin", fmt.pct((rent + fees - exp) / Math.max(1, rent + fees), 1), fmt.usd(rent + fees - exp) + " month to date", "accent")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Daily revenue vs cost</h3><p>Last 90 days</p></div></div>${canvasBox("fiDaily")}</div>
        <div class="card"><div class="card-h"><div><h3>Economic occupancy by facility</h3><p>Rent roll as a share of every unit at street</p></div></div>${canvasBox("fiEcon")}</div></div>
      <div class="card mt"><div class="card-h"><h3>By facility</h3></div><div class="table-wrap"><table><thead><tr><th>Facility</th><th class="r">Units</th><th class="r">Sq ft</th><th class="r">Occupied</th><th class="r">Rent roll / mo</th><th class="r">At street / mo</th><th class="r">Rent per sq ft / yr</th><th class="r">Fixed cost / mo</th><th class="r">NOI / mo</th></tr></thead><tbody>
        ${W.facs.map((F) => { const sq = F.units.reduce((s, u) => s + u.w * u.h, 0), occ = F.units.filter((u) => u.tenant).length, rr = S.rentRoll(F.id), pot = Object.values(F.cats).reduce((s, c) => s + c.street * c.n, 0), noi = rr - F.fixed - occ * Mo.C.VAR_COST_UNIT;
          return `<tr><td>${esc(F.name)}</td><td class="r">${F.units.length}</td><td class="r">${fmt.n(sq)}</td><td class="r">${fmt.pct(occ / F.units.length)}</td><td class="r">${fmt.usd(rr)}</td><td class="r">${fmt.usd(pot)}</td><td class="r">${fmt.usd(rr * 12 / sq, 2)}</td><td class="r">${fmt.usd(F.fixed)}</td><td class="r"><b>${fmt.usd(noi)}</b></td></tr>`; }).join("")}</tbody></table></div></div>`;
    chart("fiDaily", { type: "line", n: H.length, xLabel: (i) => dayLabel(H[i]), yFmt: (v) => fmt.big(v), series: [{ name: "Rent + fees", y: H.map((h) => h.rent + h.fees), color: "var(--c1)", area: true }, { name: "Operating cost", y: H.map((h) => h.expense), color: "var(--c2)", dash: true }, { name: "Collected", y: H.map((h) => h.collected), color: "var(--c3)", width: 1.2 }] });
    chart("fiEcon", { type: "line", n: H.length, xLabel: (i) => dayLabel(H[i]), yFmt: (v) => fmt.pct(v), series: W.facs.map((F) => ({ name: F.name, y: H.map((h) => h.econ[F.id]), color: FAC_COLOR[F.id] })) });
    return null;
  }

  /* ---------------------------------------------------------------------- about */
  function renderAbout(view) {
    const R = TW_DATA.reference;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Storage Ops is a Stellar Grove prototype: a fictional three-facility self-storage operator, simulated in the browser in five-minute steps, on a revenue model built and checked in Python first.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What it shows</h3><div class="steps mt">
        <div class="step"><div><b>A living site map.</b> ${R.units} units drawn to scale on three site plans; every gate entry, rental, overlock and lien sale animates where it happens.</div></div>
        <div class="step"><div><b>Pricing as a capacity problem.</b> Each size category is an Erlang loss system: demand falls with price, and a full category turns renters away. The pricing page finds the revenue-maximising street rate and feeds it back into the live demand.</div></div>
        <div class="step"><div><b>Rate increases with churn.</b> Notices raise move-out risk on a planted response; the app values each tenant's best increase and tracks batches as tenants react.</div></div>
        <div class="step"><div><b>The operating loop.</b> Billing on the 1st, autopay, a late fee, overlock, pre-lien and lien ladder, a gate that refuses overlocked codes, daily accruals and NOI.</div></div></div></div>
      <div class="card"><h3>How it's built</h3><p class="small">tara's <span class="mono">ops/storage_pricing/model.py</span> defines the facilities, unit layouts, demand, Erlang occupancy, pricing optimiser and rate-increase model. <span class="mono">build_data.py</span> exports them; <span class="mono">js/model.js</span> is a line-for-line port, and <span class="mono">check.js</span> fails the build if it drifts from Python. The live simulation (<span class="mono">js/sim.js</span>) uses the same demand and churn, from a seed, so a Share link replays the exact moment, including your actions. No framework, no CDN.</p>
        <h3 class="mt2">Research checks</h3><table class="mt"><tbody>${Object.entries(R.checks).map(([k, v]) => `<tr><td class="small">${esc(k)}</td><td>${chip(v ? "pass" : "fail", v ? "ok" : "crit")}</td></tr>`).join("")}</tbody></table>
        <p class="small mt">Headline from the research: re-pricing to the best street rates adds about <b>${fmt.usd(R.lift_year)}</b> a year (${fmt.pct(R.lift_pct, 1)}) at steady state. <a href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></p></div></div>
      <div class="callout mt small">Everything here is simulated: facilities, tenants, names, phone numbers, rates and policies are fictional. Nothing is collected and no payment is taken.</div>`;
    return null;
  }

  Object.assign(window, { renderEcri, renderCollections, renderAccess, renderRent, renderFinance, renderAbout, candidates, RESEARCH });
})();
