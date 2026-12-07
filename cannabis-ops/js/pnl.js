/* pnl.js — the full P&L: gross profit (from the entity books and the combined view in group.js) less operating expenses,
   EBITDA, depreciation, operating income, then income tax two ways — with Section 280E (adult-use cannabis is still
   Schedule I, so the federal return may deduct only cost of goods) and without it (if adult-use is rescheduled).
   Maryland lets cannabis businesses subtract the expenses 280E disallows, so state tax is on operating income.
   Assumptions: the group files one consolidated federal return as a C corporation group at 21%; Maryland corporate
   income tax at 8.25%; state tax is deductible federally only when 280E doesn't apply; no debt, so no interest; no
   medical sales (the store is adult-use only). Operating expenses are simulated. Not tax or accounting advice. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON } = Kit;
  const C = Catalog, Hx = History;
  const FED = 0.21, MD = 0.0825;
  const months = Hx.MONTHS.slice(0, 13).map((d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }) + (d.getUTCMonth() === 0 || d.getUTCMonth() === 10 ? " ’" + String(d.getUTCFullYear()).slice(2) : ""));
  const ENT = { disp: ["Bayleaf Wellness", "var(--c1)"], grow: ["Bayleaf Farms", "var(--c2)"], proc: ["Bayleaf Labs", "var(--c4)"], corp: ["Group overhead", "var(--muted-fg)"] };
  // operating expenses, per year: [fixed $, share of the entity's revenue]; production costs already sit in cost of goods
  const LINES = [["payroll", "Payroll (non-production)"], ["occupancy", "Rent & occupancy"], ["security", "Security"], ["marketing", "Marketing"], ["software", "Software & seed-to-sale compliance"],
    ["payments", "Payment & cash handling"], ["insurance", "Insurance"], ["professional", "Professional fees"], ["licence", "Licence & regulatory fees"], ["distribution", "Distribution & transport"], ["other", "Other G&A"]];
  const OPEX = {
    disp: { payroll: [420000, 0.10], occupancy: [264000, 0], security: [180000, 0], marketing: [60000, 0.008], software: [54000, 0], payments: [0, 0.011], insurance: [72000, 0], professional: [60000, 0], licence: [50000, 0], distribution: [0, 0], other: [48000, 0.004] },
    grow: { payroll: [780000, 0.02], occupancy: [0, 0], security: [0, 0], marketing: [24000, 0], software: [60000, 0], payments: [0, 0], insurance: [180000, 0], professional: [120000, 0], licence: [100000, 0], distribution: [0, 0.008], other: [60000, 0.004] },
    proc: { payroll: [620000, 0.02], occupancy: [0, 0], security: [0, 0], marketing: [48000, 0.004], software: [50000, 0], payments: [0, 0], insurance: [150000, 0], professional: [100000, 0], licence: [80000, 0], distribution: [0, 0.008], other: [50000, 0.004] },
    corp: { payroll: [520000, 0], occupancy: [60000, 0], security: [0, 0], marketing: [0, 0], software: [40000, 0], payments: [0, 0], insurance: [60000, 0], professional: [180000, 0], licence: [0, 0], distribution: [0, 0], other: [30000, 0] },
  };
  // depreciation outside cost of goods (store build-out, offices, vehicles); grow and lab equipment is already in their run and batch costs
  const DA = { disp: 150000, grow: 90000, proc: 70000, corp: 20000 };
  const P = { mode: "280e" };

  function compute(L = Lic.get()) {
    const g = Group.compute(1, L), ents = L.concat(L.length > 1 ? ["corp"] : []), rng = Kit.RNG(4242);
    const E = {};
    ents.forEach((k) => {
      const rev = k === "corp" ? 0 : g.E[k].rev, cogs = k === "corp" ? 0 : g.E[k].cogs, lines = {};
      let opex = 0; LINES.forEach(([key]) => { const [fix, pct] = OPEX[k][key]; lines[key] = fix * (1 + 0.03 * rng.normal()) + pct * rev; opex += lines[key]; });
      const gp = rev - cogs, ebitda = gp - opex, ebit = ebitda - DA[k];
      const m = { rev: new Array(13).fill(0), ebitda: new Array(13).fill(0) };
      if (k !== "corp") for (let i = 0; i < 13; i++) { const r = g.E[k].revM[i], gpm = r - g.E[k].cogsM[i], om = LINES.reduce((a, [key]) => a + OPEX[k][key][0] / 12 + OPEX[k][key][1] * r, 0); m.rev[i] = r; m.ebitda[i] = gpm - om; }
      else for (let i = 0; i < 13; i++) m.ebitda[i] = -LINES.reduce((a, [key]) => a + OPEX[k][key][0] / 12, 0);
      E[k] = { rev, cogs, gp, lines, opex, ebitda, da: DA[k], ebit, m };
    });
    const sum = (f) => ents.reduce((a, k) => a + f(E[k]), 0);
    const T = { rev: g.cons.rev, cogs: g.cons.cogs, gp: g.cons.gp, opex: sum((e) => e.opex), da: sum((e) => e.da), lines: Object.fromEntries(LINES.map(([key]) => [key, sum((e) => e.lines[key])])) };
    T.ebitda = T.gp - T.opex; T.ebit = T.ebitda - T.da;
    const tax = (mode) => { // one consolidated federal return; Maryland on operating income (decoupled from 280E)
      const md = Math.max(0, T.ebit) * MD;
      const fedBase = mode === "280e" ? Math.max(0, T.gp) : Math.max(0, T.ebit - md);
      const fed = fedBase * FED, net = T.ebit - md - fed;
      return { md, fedBase, fed, total: md + fed, net, etr: T.ebit > 0 ? (md + fed) / T.ebit : NaN };
    };
    return { L, ents, E, T, ic: g.icTot, with280e: tax("280e"), without: tax("none") };
  }

  function renderPnl(view) {
    const r = compute(), X = P.mode === "280e" ? r.with280e : r.without, multi = r.L.length > 1;
    const cost280e = r.with280e.total - r.without.total;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Business · 12 months to Dec 3, 2026</div><h1>P&L & taxes</h1><p>Gross profit less operating expenses, depreciation and income tax${multi ? ", with intercompany sales eliminated" : ""}. Adult-use cannabis is still Schedule I, so Section 280E lets the federal return deduct only cost of goods; Maryland lets cannabis businesses deduct their ordinary expenses for state tax. Switch the scenario to see the group if adult-use were rescheduled.</p></div>${seg("pnlMode", [["280e", "280E applies (today)"], ["none", "No 280E (if rescheduled)"]], P.mode)}</div>
      <div class="grid g4">${kpi(ICON.trend + "EBITDA", fmt.big(r.T.ebitda), `${fmt.pct(r.T.ebitda / r.T.rev)} of revenue`)}${kpi(ICON.dollar + "Net income", fmt.big(X.net), `${fmt.pct(X.net / r.T.rev)} net margin`)}${kpi(ICON.shield + "Effective tax rate", fmt.pct(X.etr), `on operating income of ${fmt.big(r.T.ebit)}`)}${kpi(ICON.alert + "What 280E costs", fmt.big(cost280e), `a year in extra federal tax · ${fmt.pct(cost280e / r.T.ebit)} of operating income`, P.mode === "280e" ? "alert" : "")}</div>
      <div class="card mt"><div class="table-wrap" id="pnlT"></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>EBITDA by entity, by month</h3><span class="small muted">${multi ? "bars: licences · line: combined after group overhead" : ""}</span></div>${canvasBox("pnlM")}</div>
        <div class="card"><div class="card-h"><h3>Where operating income goes</h3><span class="small muted">both scenarios</span></div>${canvasBox("pnlW")}<p class="small mt" id="pnlTxt"></p></div></div>
      <div class="callout small mt">Assumptions: one consolidated federal return at 21% for a C-corporation group; Maryland corporate income tax at 8.25% on operating income (cannabis businesses may subtract the expenses 280E disallows); under 280E, state tax isn't deductible federally either; no debt; the store sells adult-use only, so no medical apportionment (medical cannabis under a state licence moved to Schedule III in April 2026, and IRS guidance on splitting mixed businesses is pending); operating expenses are simulated. Not tax or accounting advice.</div>`;
    onSeg("pnlMode", (v) => { P.mode = v; Kit.route(); });
    const cols = r.ents, money = (v) => `<td class="r">${v === 0 ? '<span class="muted">—</span>' : fmt.usd(v)}</td>`;
    const row = (label, f, total, cls = "", elim = null) => `<tr class="${cls}"><td>${label}</td>${cols.map((k) => money(f(r.E[k]))).join("")}${multi ? `<td class="r neg">${elim == null ? "" : fmt.usd(elim)}</td>` : ""}<td class="r"><b>${fmt.usd(total)}</b></td></tr>`;
    const pct = (label, f, total) => `<tr><td class="small muted">${label}</td>${cols.map((k) => `<td class="r small muted">${r.E[k].rev ? fmt.pct(f(r.E[k]) / r.E[k].rev) : ""}</td>`).join("")}${multi ? "<td></td>" : ""}<td class="r small muted">${fmt.pct(total / r.T.rev)}</td></tr>`;
    const blank = () => cols.map(() => "<td></td>").join("") + (multi ? "<td></td>" : "");
    $("#pnlT").innerHTML = `<table class="pl"><thead><tr><th></th>${cols.map((k) => `<th class="r">${ENT[k][0]}</th>`).join("")}${multi ? '<th class="r">Eliminations</th>' : ""}<th class="r">${multi ? "Combined" : "Total"}</th></tr></thead><tbody>
      ${row("Revenue", (e) => e.rev, r.T.rev, "", multi ? -r.ic : null)}${row("Cost of goods", (e) => e.cogs, r.T.cogs, "", multi ? -r.ic : null)}${row("Gross profit", (e) => e.gp, r.T.gp, "tot", multi ? 0 : null)}${pct("Gross margin", (e) => e.gp, r.T.gp)}
      ${LINES.map(([key, label]) => row(`<span class="small">${label}</span>`, (e) => e.lines[key], r.T.lines[key], "sub")).join("")}
      ${row("Operating expenses", (e) => e.opex, r.T.opex, "tot")}${row("EBITDA", (e) => e.ebitda, r.T.ebitda, "tot")}${pct("EBITDA margin", (e) => e.ebitda, r.T.ebitda)}
      ${row("Depreciation & amortization", (e) => e.da, r.T.da, "sub")}${row("Operating income (EBIT)", (e) => e.ebit, r.T.ebit, "tot")}
      <tr class="sub"><td>Maryland income tax (8.25% of operating income)</td>${blank()}<td class="r">${fmt.usd(X.md)}</td></tr>
      <tr class="sub"><td>Federal income tax (21% of ${P.mode === "280e" ? "gross profit, under 280E" : "operating income less state tax"})</td>${blank()}<td class="r">${fmt.usd(X.fed)}</td></tr>
      <tr class="tot"><td>Net income</td>${blank()}<td class="r"><b>${fmt.usd(X.net)}</b></td></tr>
      <tr><td class="small muted">Effective tax rate on operating income</td>${blank()}<td class="r small muted">${fmt.pct(X.etr)}</td></tr></tbody></table>
      <p class="small muted mt">Taxes are computed for the group as one consolidated return, so they appear only in the ${multi ? "combined" : "total"} column.</p>`;
    const ops = cols.filter((k) => k !== "corp"), comb = r.E[cols[0]].m.ebitda.map((_, i) => cols.reduce((t, k) => t + r.E[k].m.ebitda[i], 0));
    chart("pnlM", { type: "bar", stacked: ops.map((k) => ({ name: ENT[k][0], y: r.E[k].m.ebitda, color: ENT[k][1] })), series: multi ? [{ name: "Combined, after group overhead", y: comb, color: "var(--fg)", dash: true, width: 1.4 }] : [], xLabel: (i) => months[i], yFmt: (v) => fmt.big(v) });
    const W = [r.with280e, r.without];
    chart("pnlW", { type: "bar", stacked: [{ name: "Federal tax", y: W.map((x) => x.fed), color: "var(--crit)" }, { name: "Maryland tax", y: W.map((x) => x.md), color: "var(--warn)" }, { name: "Net income", y: W.map((x) => x.net), color: "var(--ok)" }], xLabel: (i) => ["280E applies", "No 280E"][i], yFmt: (v) => fmt.big(v) });
    $("#pnlTxt").innerHTML = `Under 280E the federal tax base is the full ${fmt.big(r.T.gp)} of gross profit, not the ${fmt.big(r.T.ebit - r.without.md)} left after expenses, so the group pays ${fmt.big(r.with280e.total)} in income tax (${fmt.pct(r.with280e.etr)} of operating income) instead of ${fmt.big(r.without.total)} (${fmt.pct(r.without.etr)}). Net income would rise ${fmt.pct(r.without.net / r.with280e.net - 1)} if adult-use were rescheduled.`;
    return null;
  }

  window.Pnl = { compute, renderPnl, OPEX, LINES, DA, FED, MD };
})();
