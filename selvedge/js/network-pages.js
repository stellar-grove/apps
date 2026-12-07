/* network-pages.js — Selvedge's whole-line pages: Product line and Channels (uses js/network.js) */
(function (root) {
  "use strict";
  const K = root.Kit, N = root.Network, C = N.C, D = root.NW_DATA;
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON } = K;
  const RESEARCH = "https://research.stellargrove.com/ops/apparel_network/";
  const PCOL = ["var(--c1)", "var(--c3)", "var(--c5)"];
  const HCOL = ["#2f5d8a", "#5b8fc7", "#43a06b", "#c8960c", "#7e57c2", "#e08a5f", "#9e9e9e"];
  const MON = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const ITEMS = [
    ["Flex stretch jean, 4 fits × 4 washes", "Heavyweight work jean", "100% cotton heritage jean", "Women's boot-cut jean", "Seconds (flawed) jean"],
    ["Stretch canvas work pant", "Double-knee pant", "Performance chino", "Travel pant", "Training short 7\" / 9\""],
    ["Everyday tee", "Long-sleeve tee", "Graphic tee", "Performance polo", "Cooling performance tee"],
    ["Everyday fleece hoodie", "Midweight hoodie", "Heavyweight hoodie", "Half-zip", "Fleece jogger"],
    ["Wool hooded jacket", "Wind-shell jacket", "Canvas trucker", "Denim jacket", "Camo hunt layers"],
    ["Pearl-weave gi", "Competition gi", "Ripstop gi pants", "Youth gi", "Camp edition gi"],
    ["Compression rashguard", "Comfort-fit rashguard", "No-gi short", "Compression short", "Team custom rashguard"],
    ["6\" work boot", "Steel-toe work boot", "Moc-toe boot", "Chelsea boot", "Canvas & leather sneaker"],
    ["Raw-edge belt", "Bifold wallet", "Carry wallet", "Leather journal", "Boot balm"],
  ];

  /* ---------------------------------------------------------------------------------------------- product line */
  function renderLine(view) {
    const hm = D.hour_margin;
    const load = C.PLANTS.map((_, p) => { let h = 0; C.CATS.forEach((c) => { if (c[1] === p) h += c[5] * c[2]; }); return h; });
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Kennebec Works · the whole line (fictional)</div><h1>Product line</h1><p>Nine categories from $40 tees to $330 boots, made in three plants. Each category takes a different number of plant-hours a unit and earns a different margin, so when a plant is short the question is not just how much to make but what.</p></div></div>
      <div class="grid g3" id="plPlants">${C.PLANTS.map((p, i) => `<div class="card"><div class="row"><span class="dot" style="background:${PCOL[i]}"></span><b>${esc(p[0])}</b></div>
        <div class="small muted mt">${fmt.n(p[1])} plant-hours a week · ${fmt.pct(p[2], 1)} seconds</div>
        <div class="row mt"><span class="small">Average load</span><span class="spacer"></span><b>${fmt.pct(load[i] / p[1])}</b></div>${K.bar(load[i] / p[1], PCOL[i])}
        <div class="small muted mt">${C.CATS.filter((c) => c[1] === i).map((c) => esc(c[0])).join(" · ")}</div></div>`).join("")}</div>
      <div class="cat-grid mt">${C.CATS.map((c, i) => `<div class="card cat" data-c="${i}"><div class="row"><span class="dot" style="background:${PCOL[c[1]]}"></span><b>${esc(c[0])}</b><span class="spacer"></span><span class="case-v">$${c[3]}</span></div>
        <div class="small muted">${esc(C.PLANTS[c[1]][0])}</div>
        <div class="grid g3 mt cat-stats"><div><span>Plant-hours</span><b>${c[2].toFixed(2)}</b></div><div><span>Units / week</span><b>${fmt.n(c[5])}</b></div><div><span>$ / plant-hour</span><b>$${fmt.n(hm[i])}</b></div></div>
        <div class="mt">${K.sparkSvg(C.MONTH[i], { w: 260, h: 34, color: PCOL[c[1]] })}<div class="mon">${MON.map((m) => `<span>${m}</span>`).join("")}</div></div>
        <div class="small mt">${ITEMS[i].map((t) => chip(esc(t), "")).join(" ")}</div></div>`).join("")}</div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>What a plant-hour earns</h3><p>Contribution per plant-hour at the blended channel mix</p></div></div>${canvasBox("plHm")}</div>
        <div class="card"><div class="card-h"><div><h3>Channel economics</h3><p>What one unit earns in each channel, by category ($)</p></div></div><div id="plEc" style="overflow:auto"></div></div></div>`;
    const order = C.CATS.map((_, i) => i).sort((a, b) => hm[b] - hm[a]);
    chart("plHm", { type: "bar", horizontal: true, bars: { labels: order.map((i) => C.CATS[i][0]), values: order.map((i) => hm[i]), colors: order.map((i) => PCOL[C.CATS[i][1]]), name: "$ / plant-hour" }, yFmt: (v) => "$" + fmt.n(v), xFmt: (v) => "$" + fmt.n(v) });
    const um = C.CATS.map((_, c) => C.CHANNELS.map((_, h) => N.unitMargin(c, h)));
    const mx = Math.max(...um.flat());
    $("#plEc").innerHTML = `<table class="heat sm"><thead><tr><th></th>${C.CHANNELS.map((h) => `<th>${esc(h[0])}</th>`).join("")}</tr></thead><tbody>${um.map((r, c) => `<tr><th>${esc(C.CATS[c][0])}</th>${r.map((v) => `<td style="background:${K.withAlpha(v >= 0 ? "#43c27a" : "#e05f5f", 0.08 + 0.7 * Math.abs(v) / mx)}">${fmt.n(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    return null;
  }

  /* ---------------------------------------------------------------------------------------------- channels */
  const S = { policy: "margin", wholesale: false, overtime: false, week: -1 };
  let cache = {};
  function run(policy = S.policy, wholesale = S.wholesale, overtime = S.overtime) {
    const key = `${policy}|${wholesale}|${overtime}`;
    if (cache[key]) return cache[key];
    const st = N.newState(), weeks = [];
    D.reference.demand.forEach((dw) => weeks.push(N.step(st, dw, policy, wholesale, overtime)));
    return (cache[key] = { st, weeks, m: N.metrics(st, overtime) });
  }
  function flows(r) {
    // made by category and served [c][h] for the selected week or the whole year
    if (S.week < 0) return { made: r.st.made, served: r.st.served };
    const w = r.weeks[S.week];
    return { made: w.units, served: w.served };
  }
  function sankey(r) {
    const W = 980, H = 460, f = flows(r), nC = N.nC, nH = N.nH - (S.wholesale ? 0 : 1);
    const cTot = f.made.slice(), hTot = new Array(N.nH).fill(0);
    f.served.forEach((row) => row.forEach((v, h) => { hTot[h] += v; }));
    const pTot = C.PLANTS.map((_, p) => { let s = 0; C.CATS.forEach((c, i) => { if (c[1] === p) s += cTot[i]; }); return s; });
    const total = Math.max(1, pTot.reduce((a, b) => a + b, 0), hTot.reduce((a, b) => a + b, 0));
    const gap = 10, x0 = 150, x1 = 470, x2 = 800, bw = 14, sc = (H - 40 - gap * nC) / total;
    const col = (vals, n) => { let y = 20; return vals.slice(0, n).map((v) => { const o = { y, h: Math.max(2, v * sc) }; y += o.h + gap * (nC / n); return o; }); };
    const P = col(pTot, 3), Cc = col(cTot, nC), Hh = col(hTot, nH);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="sankey">`;
    const link = (xa, ya, xb, yb, h, color, cls = "") => `<path class="sk-l ${cls}" d="M${xa},${ya + h / 2} C${(xa + xb) / 2},${ya + h / 2} ${(xa + xb) / 2},${yb + h / 2} ${xb},${yb + h / 2}" stroke="${color}" stroke-width="${Math.max(1, h)}"/>`;
    // plant -> category
    const pOff = P.map((p) => p.y);
    C.CATS.forEach((c, i) => { const h = cTot[i] * sc; s += link(x0 + bw, pOff[c[1]], x1, Cc[i].y, h, PCOL[c[1]]); pOff[c[1]] += h; });
    // category -> channel
    const cOff = Cc.map((c) => c.y), hOff = Hh.map((h) => h.y);
    for (let c = 0; c < nC; c++) for (let h = 0; h < nH; h++) { const v = f.served[c][h] * sc; if (v < 0.4) continue; s += link(x1 + bw, cOff[c], x2, hOff[h], v, HCOL[h], "flow"); cOff[c] += v; hOff[h] += v; }
    P.forEach((p, i) => { s += `<rect x="${x0}" y="${p.y}" width="${bw}" height="${p.h}" rx="3" fill="${PCOL[i]}"/><text x="${x0 - 8}" y="${p.y + p.h / 2}" class="sk-t end">${esc(C.PLANTS[i][0].replace("Farmington ", ""))}</text><text x="${x0 - 8}" y="${p.y + p.h / 2 + 13}" class="sk-s end">${fmt.n(pTot[i])} made</text>`; });
    Cc.forEach((c, i) => { s += `<rect x="${x1}" y="${c.y}" width="${bw}" height="${c.h}" rx="3" fill="var(--fg-2)"/><text x="${x1 + bw + 6}" y="${c.y + Math.min(c.h, 22) / 2 + 4}" class="sk-t">${esc(C.CATS[i][0])}</text>`; });
    Hh.forEach((h, i) => { s += `<rect x="${x2}" y="${h.y}" width="${bw}" height="${h.h}" rx="3" fill="${HCOL[i]}"/><text x="${x2 + bw + 8}" y="${h.y + h.h / 2}" class="sk-t">${esc(C.CHANNELS[i][0])}</text><text x="${x2 + bw + 8}" y="${h.y + h.h / 2 + 13}" class="sk-s">${fmt.n(hTot[i])} units</text>`; });
    return s + "</svg>";
  }
  function renderChannels(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Channels · a year of the whole line</div><h1>Which product, which plant, which channel?</h1><p>The research year replayed with the JS port: three plants make nine categories and sell through seven channels. Switch how units are allocated, sign a wholesale partner or add a second shift at the boot shop, and see where every unit goes. Defaults reproduce the research page.</p></div></div>
      <div class="card mb"><div class="row"><span class="small muted">Allocation</span>${seg("chPol", [["fcfs", "First come, first served"], ["margin", "Margin-aware"]], S.policy)}<span class="spacer"></span>
        <label class="row small"><input type="checkbox" id="chWs" ${S.wholesale ? "checked" : ""}> Wholesale partner</label><label class="row small"><input type="checkbox" id="chOt" ${S.overtime ? "checked" : ""}> Boot-shop second shift</label></div>
        <div class="row mt">${K.slider("chWk", "Week (0 = whole year)", 0, D.weeks, 1, S.week + 1, (v) => (v ? "Wk " + v : "Year"))}</div></div>
      <div class="grid g5" id="chK"></div>
      <div class="card mt"><div class="card-h"><div><h3>Where the units go</h3><p id="chSub"></p></div></div><div id="chS"></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><div><h3>Demand filled by channel</h3><p>Share of each channel's demand served this year, at this setting</p></div></div>${canvasBox("chF")}</div>
        <div class="card"><div class="card-h"><div><h3>Plant hours used</h3><p>Share of each plant's hours, by week</p></div></div>${canvasBox("chU")}</div></div>
      <div class="card mt"><div class="card-h"><div><h3>All eight runs</h3><p>Contribution a year (research numbers); the highlighted row is what's selected</p></div><a class="small" href="${RESEARCH}" target="_blank" rel="noopener">Read the research →</a></div><table id="chT"></table></div>`;
    const draw = () => {
      const r = run(), m = r.m, other = run(S.policy === "fcfs" ? "margin" : "fcfs"), base = run(S.policy, false, false);
      const dTeam = m.team_units, fillAll = (() => { let d = 0, s = 0; r.st.demand.forEach((row, c) => row.forEach((v, h) => { if (h !== C.TEAM) { d += v; s += r.st.served[c][h]; } })); return d ? s / d : 1; })();
      $("#chK").innerHTML = kpi(ICON.dollar + "Contribution", fmt.big(m.contrib), `${fmt.signedBig(m.contrib - other.m.contrib)} vs ${S.policy === "fcfs" ? "margin-aware" : "first come"}`)
        + kpi(ICON.trend + "Revenue", fmt.big(m.revenue), `${fmt.big(m.off_revenue)} of it off-price`)
        + kpi(ICON.check + "Demand filled", fmt.pct(fillAll, 1), "all channels except team")
        + kpi(ICON.users + "Team orders late", fmt.n(m.team_late) + " unit-wks", `of ${fmt.n(dTeam)} team units`, m.team_late > 1000 ? "alert" : "")
        + kpi(ICON.box + "Off-price units", fmt.n(m.off_units), "seconds + aged stock");
      $("#chSub").textContent = (S.week < 0 ? "The whole year" : `Week ${S.week + 1} (${fmt.date(new Date(N.START.getTime() + S.week * 7 * 86400000))})`) + " · plants → categories → channels, widths in units"
        + (S.wholesale || S.overtime ? ` · vs today's channels: ${fmt.signedBig(m.contrib - base.m.contrib)} a year` : "");
      $("#chS").innerHTML = sankey(r);
      const labs = C.CHANNELS.map((h) => h[0]).slice(0, S.wholesale ? N.nH : N.nH - 1);
      chart("chF", { type: "bar", bars: { labels: labs, values: labs.map((_, h) => m.fill_channel[h] * 100), colors: labs.map((_, h) => HCOL[h]), name: "Filled (%)" }, xLabel: (i) => labs[i].split(/[ ,]/)[0], yFmt: (v) => v.toFixed(0) + "%" });
      chart("chU", { type: "line", n: D.weeks, xLabel: (i) => "Wk " + (i + 1), yFmt: (v) => v.toFixed(0) + "%", yMin: 0, yMax: 105, series: C.PLANTS.map((p, i) => ({ name: p[0], y: r.st.series.util.map((u) => u[i] * 100), color: PCOL[i] })),
        vlines: S.week >= 0 ? [{ x: S.week, label: "Wk " + (S.week + 1) }] : undefined });
      const key = `${S.wholesale && S.overtime ? "both" : S.wholesale ? "wholesale" : S.overtime ? "overtime" : "base"}_${S.policy}`;
      const nm = { base: "Today's channels", wholesale: "Add a wholesale partner", overtime: "Second boot-shop shift", both: "Both" };
      $("#chT").innerHTML = `<thead><tr><th>What-if</th><th>Policy</th><th class="num">Revenue</th><th class="num">Contribution</th><th class="num">Team late (unit-wks)</th><th class="num">Off-price units</th></tr></thead><tbody>${Object.entries(D.metrics).map(([k, v]) => { const [s, p] = k.split("_"); return `<tr class="${k === key ? "hl" : ""}"><td>${nm[s]}</td><td>${p === "fcfs" ? "First come, first served" : "Margin-aware"}</td><td class="num">${fmt.big(v.revenue)}</td><td class="num"><b>${fmt.big(v.contrib)}</b></td><td class="num">${fmt.n(v.team_late)}</td><td class="num">${fmt.n(v.off_units)}</td></tr>`; }).join("")}</tbody>`;
    };
    onSeg("chPol", (v) => { S.policy = v; draw(); });
    $("#chWs").onchange = (e) => { S.wholesale = e.target.checked; draw(); };
    $("#chOt").onchange = (e) => { S.overtime = e.target.checked; draw(); };
    K.onSlider("chWk", (v) => { S.week = v - 1; draw(); }, (v) => (v ? "Wk " + v : "Year"));
    draw();
    return null;
  }

  root.NetPages = { renderLine, renderChannels };
})(window);
