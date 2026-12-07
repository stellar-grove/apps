/* app.js — Touchline: a youth coach's game-day app for a fictional 7v7 team. Formation board with drag-and-drop,
   a running game clock with substitution alerts, playing-time fairness, a rotation planner and the season so far. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, toast } = Kit;
  const HALF = 25 * 60, GAME = 2 * HALF;
  const KIDS = ["Ava", "Ben", "Cami", "Dev", "Eli", "Fin", "Gia", "Hugo", "Isla", "Jude", "Kai"].map((n, i) => ({ id: i, name: n, num: [4, 7, 9, 11, 3, 14, 8, 2, 10, 6, 5][i], pref: ["GK", "DF", "MF", "FW", "DF", "MF", "FW", "DF", "MF", "FW", "MF"][i] }));
  // 7v7: keeper, 2-3-1. Positions in pitch units (0-100 wide, 0-140 long; own goal at the bottom)
  const SPOTS = [{ k: "GK", x: 50, y: 128 }, { k: "LB", x: 30, y: 102 }, { k: "RB", x: 70, y: 102 }, { k: "LM", x: 18, y: 72 }, { k: "CM", x: 50, y: 76 }, { k: "RM", x: 82, y: 72 }, { k: "ST", x: 50, y: 40 }];
  const OPP = ["Riverside Rockets", "Severn Strikers", "Crofton Comets", "Millersville Mustangs", "Odenton Owls", "Arnold Arrows"];
  const T = {};
  function reset(seed) {
    const rng = Kit.RNG(seed || 8);
    Object.assign(T, { seed: seed || 8, rng, t: 0, onField: [0, 1, 2, 3, 4, 5, 6], bench: [7, 8, 9, 10], mins: KIDS.map(() => 0), benchSince: KIDS.map(() => 0), pos: KIDS.map(() => ({})), score: [0, 0], events: [], actions: [], opp: OPP[0], alerts: new Set() });
    T.season = [];
    for (let g = 0; g < 5; g++) { const m = KIDS.map((k, i) => Math.round(GAME / 60 * 7 / 11 * (0.75 + rng.u() * 0.5) * (i === 0 ? 1.25 : 1))); T.season.push({ opp: OPP[g + 1], us: rng.int(0, 5), them: rng.int(0, 4), mins: m }); }
  }
  function step(dt) {
    if (T.t >= GAME) return;
    T.t = Math.min(GAME, T.t + dt);
    T.onField.forEach((id, s) => { T.mins[id] += dt; T.pos[id][SPOTS[s].k] = (T.pos[id][SPOTS[s].k] || 0) + dt; });
    T.bench.forEach((id) => { if (T.t - T.benchSince[id] > 8 * 60 && !T.alerts.has(id)) { T.alerts.add(id); T.events.push({ t: T.t, txt: `${KIDS[id].name} has sat out 8 minutes`, cls: "warn" }); } });
    if (T.rng.u() < dt / 600) { const us = T.rng.chance(0.55); T.score[us ? 0 : 1]++; T.events.push({ t: T.t, txt: us ? `Goal! ${KIDS[T.onField[T.rng.int(3, 6)]].name} scores` : `Goal for ${T.opp}`, cls: us ? "ok" : "crit" }); }
    if (T.t === HALF) T.events.push({ t: T.t, txt: "Half time", cls: "info" });
    if (T.t === GAME) T.events.push({ t: T.t, txt: `Full time ${T.score[0]}–${T.score[1]}`, cls: "info" });
  }
  function sub(benchId, fieldSlot) {
    const out = T.onField[fieldSlot];
    T.onField[fieldSlot] = benchId; T.bench = T.bench.filter((b) => b !== benchId).concat([out]);
    T.benchSince[out] = T.t; T.alerts.delete(benchId);
    T.events.push({ t: T.t, txt: `${KIDS[benchId].name} on for ${KIDS[out].name} (${SPOTS[fieldSlot].k})`, cls: "info" });
  }
  function swap(a, b) { [T.onField[a], T.onField[b]] = [T.onField[b], T.onField[a]]; }
  function act(a, replay) { if (!replay) { a.t = T.t; T.actions.push(a); } if (a.type === "sub") sub(a.bench, a.slot); else if (a.type === "swap") swap(a.a, a.b); }
  function advance(sec) { for (let i = 0; i < Math.round(sec); i++) step(1); }
  const clock = (s) => `${Math.floor(Math.min(s, GAME) / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  reset();

  /* ---------------------------------------------------------------------- pitch */
  const PW = 100, PH = 140;
  function pitchSvg() {
    return `<svg id="pitch" class="pitch" viewBox="-6 -6 ${PW + 12} ${PH + 12}"><rect x="0" y="0" width="${PW}" height="${PH}" rx="2" class="grass"/>${[...Array(7)].map((_, i) => `<rect x="0" y="${i * 20}" width="${PW}" height="10" class="stripe"/>`).join("")}
      <rect x="0" y="0" width="${PW}" height="${PH}" class="ln"/><line x1="0" y1="${PH / 2}" x2="${PW}" y2="${PH / 2}" class="ln"/><circle cx="50" cy="70" r="12" class="ln"/>
      <rect x="25" y="0" width="50" height="18" class="ln"/><rect x="25" y="${PH - 18}" width="50" height="18" class="ln"/><rect x="40" y="-3" width="20" height="3" class="goal"/><rect x="40" y="${PH}" width="20" height="3" class="goal"/>
      <g id="spots">${SPOTS.map((s, i) => `<text x="${s.x}" y="${s.y + 11}" class="spot-l">${s.k}</text>`).join("")}</g><g id="tokens"></g></svg>`;
  }
  const tok = (id, x, y, slot) => { const k = KIDS[id], m = T.mins[id] / 60; return `<g class="tk" data-slot="${slot}" data-id="${id}" transform="translate(${x},${y})"><circle r="6.5" class="tk-c ${k.pref === SPOTS[slot].k.replace(/L|R|C/, (c) => (SPOTS[slot].k === "ST" ? c : "")) ? "" : ""}"/><text y="1.8" class="tk-n">${k.num}</text><text y="12" class="tk-l">${esc(k.name)}</text></g>`; };

  /* ---------------------------------------------------------------------- game day */
  let selBench = null;
  function renderGame(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Bay Ridge FC · U10 Comets (fictional)</div><h1>Game day vs ${esc(T.opp)}</h1><p>Drag players to swap positions. Tap someone on the bench, then a player on the field, to sub them in. The clock tracks every kid's minutes, and nudges you when someone has sat too long.</p></div>
      <div class="score"><span>Comets</span><b id="gsScore">${T.score[0]}–${T.score[1]}</b><span>${esc(T.opp.split(" ")[0])}</span></div></div>
      <div class="grid" style="grid-template-columns:minmax(280px,420px) minmax(0,1fr);align-items:start"><div class="card"><div id="pitchBox">${pitchSvg()}</div></div>
        <div class="stack"><div class="card"><div class="card-h"><h3>Bench</h3><span class="small muted">Tap to choose who goes on</span></div><div class="bench" id="bench"></div></div>
          <div class="card"><div class="card-h"><div><h3>Playing time</h3><p>Fair share is ${fmt.n(GAME / 60 * 7 / 11, 1)} minutes each over the full game</p></div></div><div id="mins"></div></div>
          <div class="card"><h3>Game log</h3><div id="glog" class="small mt" style="max-height:180px;overflow:auto"></div></div></div></div>`;
    const svg = $("#pitch"), gT = svg.querySelector("#tokens");
    const draw = () => { gT.innerHTML = T.onField.map((id, s) => tok(id, SPOTS[s].x, SPOTS[s].y, s)).join(""); };
    draw();
    // drag to swap positions / tap to sub
    let drag = null;
    const pt = (e) => { const r = svg.getBoundingClientRect(), s = (PW + 12) / r.width; return [(e.clientX - r.left) * s - 6, (e.clientY - r.top) * s - 6]; };
    svg.addEventListener("pointerdown", (e) => { const g = e.target.closest(".tk"); if (!g) return; drag = { g, slot: Number(g.dataset.slot), moved: false }; g.classList.add("lift"); svg.setPointerCapture(e.pointerId); });
    svg.addEventListener("pointermove", (e) => { if (!drag) return; const [x, y] = pt(e); drag.moved = true; drag.g.setAttribute("transform", `translate(${x},${y}) rotate(${Math.max(-6, Math.min(6, (x - SPOTS[drag.slot].x) / 4))})`); });
    svg.addEventListener("pointerup", (e) => {
      if (!drag) return; const d = drag; drag = null; d.g.classList.remove("lift");
      if (!d.moved) { if (selBench != null) { animateSub(selBench, d.slot); } return; }
      const [x, y] = pt(e); let best = 0, bd = 1e9; SPOTS.forEach((s, i) => { const dd = (s.x - x) ** 2 + (s.y - y) ** 2; if (dd < bd) { bd = dd; best = i; } });
      if (best !== d.slot) { const a = d.slot; act({ type: "swap", a, b: best }); animateSwap(a, best); toast(`${KIDS[T.onField[best]].name} to ${SPOTS[best].k}, ${KIDS[T.onField[a]].name} to ${SPOTS[a].k}.`); }
      else draw();
    });
    const animateSwap = (a, b) => {
      draw(); const ga = gT.querySelector(`[data-slot="${a}"]`), gb = gT.querySelector(`[data-slot="${b}"]`);
      [[ga, SPOTS[b], SPOTS[a]], [gb, SPOTS[a], SPOTS[b]]].forEach(([g, from, to]) => { if (!g) return; const t0 = performance.now(), mx = (from.x + to.x) / 2 + (to.y - from.y) * 0.25, my = (from.y + to.y) / 2 - (to.x - from.x) * 0.25;
        const f = (t) => { const k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 3), x = (1 - e) ** 2 * from.x + 2 * (1 - e) * e * mx + e * e * to.x, y = (1 - e) ** 2 * from.y + 2 * (1 - e) * e * my + e * e * to.y; g.setAttribute("transform", `translate(${x},${y})`); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    };
    const animateSub = (benchId, slot) => {
      const out = T.onField[slot]; act({ type: "sub", bench: benchId, slot }); selBench = null;
      draw(); const g = gT.querySelector(`[data-slot="${slot}"]`);
      if (g && g.animate) g.animate([{ transform: `translate(${PW + 10}px, ${SPOTS[slot].y}px) scale(.6)`, opacity: 0 }, { transform: `translate(${SPOTS[slot].x}px, ${SPOTS[slot].y}px) scale(1.15)`, opacity: 1, offset: .8 }, { transform: `translate(${SPOTS[slot].x}px, ${SPOTS[slot].y}px) scale(1)` }], { duration: 600, easing: "cubic-bezier(.2,.7,.2,1)" });
      toast(`${KIDS[benchId].name} on for ${KIDS[out].name}.`); refresh();
    };
    $("#bench").addEventListener("click", (e) => { const b = e.target.closest("[data-b]"); if (!b) return; selBench = selBench === Number(b.dataset.b) ? null : Number(b.dataset.b); refresh(); if (selBench != null) toast(`Now tap the player ${KIDS[selBench].name} replaces.`); });
    const fair = GAME * 7 / 11;
    const refresh = () => {
      $("#gsScore").textContent = `${T.score[0]}–${T.score[1]}`;
      $("#bench").innerHTML = T.bench.map((id) => { const sat = (T.t - T.benchSince[id]) / 60; return `<button class="bp ${selBench === id ? "sel" : ""} ${sat > 8 ? "alert" : ""}" data-b="${id}"><b>#${KIDS[id].num}</b> ${esc(KIDS[id].name)}<span class="small">${KIDS[id].pref} · sat ${sat.toFixed(0)}m</span></button>`; }).join("");
      $("#mins").innerHTML = KIDS.map((k) => ({ k, m: T.mins[k.id] })).sort((a, b) => a.m - b.m).map(({ k, m }) => { const proj = T.t ? m / T.t * GAME : 0, r = proj / fair; return `<div class="mrow"><span>${esc(k.name)}</span>${Kit.bar(m / (GAME), r < .7 ? "var(--crit)" : r < .9 ? "var(--warn)" : "var(--ok)")}<span class="num small">${(m / 60).toFixed(1)}m</span></div>`; }).join("");
      $("#glog").innerHTML = T.events.slice().reverse().map((e) => `<div class="${e.cls}-txt">${clock(e.t)} · ${esc(e.txt)}</div>`).join("") || '<div class="muted">Press play to kick off.</div>';
      if (!drag) draw();
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- planner */
  const PL = { block: 5 };
  function renderPlanner(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Before kick-off</div><h1>Rotation planner</h1><p>Eleven kids, seven spots, fifty minutes. The planner rotates the bench in fixed blocks so everyone's minutes come out as even as the numbers allow, keeps the keeper for a half, and moves kids across positions.</p></div>${seg("plB", [[5, "5-min blocks"], [10, "10-min blocks"], [25, "Halves"]], PL.block)}</div>
      <div class="card"><div class="rot" id="rot"></div></div><div class="grid g3 mt" id="plK"></div>`;
    onSeg("plB", (v) => { PL.block = Number(v); draw(); });
    const draw = () => {
      const blocks = GAME / 60 / PL.block, minutes = KIDS.map(() => 0), grid = [], duty = KIDS.map((k) => (k.id === 0 || k.id === 7 ? GAME / 120 : 0));
      for (let b = 0; b < blocks; b++) {
        const keeper = b < blocks / 2 ? 0 : 7, pool = KIDS.map((k) => k.id).filter((i) => i !== keeper).sort((x, y) => minutes[x] + duty[x] - minutes[y] - duty[y] || ((x * 7 + b * 3) % 11) - ((y * 7 + b * 3) % 11));
        const on = [keeper].concat(pool.slice(0, 6)); on.forEach((i) => { minutes[i] += PL.block; }); duty[keeper] = Math.max(0, duty[keeper] - PL.block); grid.push(on);
      }
      // even it out: move a block from the most-played kid to the least-played where the swap is legal (not a keeper slot)
      for (let guard = 0; guard < 300; guard++) {
        const order = KIDS.map((k) => k.id).sort((a, b) => minutes[b] - minutes[a]);
        let moved = false;
        for (const hi of order) { for (const lo of order.slice().reverse()) {
          if (minutes[hi] - minutes[lo] <= PL.block) continue;
          const b = grid.findIndex((on) => on.indexOf(hi) > 0 && !on.includes(lo));
          if (b >= 0) { grid[b][grid[b].indexOf(hi)] = lo; minutes[hi] -= PL.block; minutes[lo] += PL.block; moved = true; break; }
        } if (moved) break; }
        if (!moved) break;
      }
      $("#rot").style.setProperty("--n", grid.length);
      $("#rot").innerHTML = `<div class="rot-row head"><span></span>${grid.map((_, b) => `<span>${b * PL.block}′</span>`).join("")}<span>Min</span></div>` + KIDS.map((k) => `<div class="rot-row"><span>${esc(k.name)}</span>${grid.map((on, b) => { const s = on.indexOf(k.id); return `<span class="cell ${s < 0 ? "off" : ""}" style="animation-delay:${(b + k.id) * 25}ms">${s < 0 ? "" : s === 0 ? "GK" : SPOTS[s].k}</span>`; }).join("")}<b>${minutes[k.id]}</b></div>`).join("");
      const mn = Math.min(...minutes), mx = Math.max(...minutes);
      $("#plK").innerHTML = kpi("Fewest minutes", mn + " min", "") + kpi("Most minutes", mx + " min", "") + kpi("Spread", mx - mn + " min", mx - mn <= PL.block ? "as even as the blocks allow" : "", mx - mn <= PL.block ? "good" : "");
    };
    draw();
    return null;
  }

  /* ---------------------------------------------------------------------- season */
  function renderSeason(view) {
    const tot = KIDS.map((k, i) => T.season.reduce((s, g) => s + g.mins[i], 0) + Math.round(T.mins[i] / 60)), fair = tot.reduce((a, b) => a + b, 0) / KIDS.length;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Season so far</div><h1>Minutes & results</h1><p>Five earlier games plus today's. The goal at this age is even playing time and every kid trying every position.</p></div></div>
      <div class="grid g2"><div class="card"><div class="card-h"><div><h3>Minutes vs fair share</h3><p>Amber: under 95% of an even share; red: under 85%</p></div></div>${canvasBox("ssM", "tall")}</div>
        <div class="card"><h3>Results</h3><table class="mt"><tbody>${T.season.map((g) => `<tr><td>vs ${esc(g.opp)}</td><td class="r"><b>${g.us}–${g.them}</b></td><td>${g.us > g.them ? chip("W", "ok") : g.us < g.them ? chip("L", "crit") : chip("D")}</td></tr>`).join("")}<tr><td>vs ${esc(T.opp)} (today)</td><td class="r"><b>${T.score[0]}–${T.score[1]}</b></td><td>${chip(T.t >= GAME ? "FT" : "live", "info")}</td></tr></tbody></table></div></div>`;
    chart("ssM", { type: "bar", horizontal: true, bars: { labels: KIDS.map((k) => k.name), values: tot, colors: tot.map((m) => (m < fair * 0.85 ? "var(--crit)" : m < fair * 0.95 ? "var(--warn)" : "var(--c1)")) }, yFmt: (v) => v + " min" });
    return null;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Touchline is a Stellar Grove prototype of a youth coach's game-day app. The club, players and opponents are fictional.</p></div></div>
      <div class="card"><div class="steps"><div class="step"><div><b>Formation board:</b> drag a player to another spot and the two swap along curved paths; tap a bench player then a field player to sub.</div></div><div class="step"><div><b>Game clock:</b> two 25-minute halves; every kid's minutes and positions accumulate, and the bench lights up when someone has sat 8 minutes.</div></div><div class="step"><div><b>Rotation planner:</b> a greedy equal-time rotation in 5- or 10-minute blocks, with a keeper per half.</div></div><div class="step"><div><b>Season view:</b> minutes against an even share across six games.</div></div></div>
      <p class="small mt">No research step and no data: one file (<span class="mono">js/app.js</span>) on the shared prototype kit. Share links replay the game, including subs and swaps.</p></div>`;
    return null;
  }

  Kit.boot({
    prefix: "tlcm", title: "Touchline", sub: "Bay Ridge FC · U10 Comets", synth: "Fictional team",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/></svg>',
    nav: [{ label: "Coach", items: [["#/", ICON.ball, "Game day"], ["#/planner", ICON.sliders, "Rotation planner"], ["#/season", ICON.trend, "Season"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderGame, routes: { planner: renderPlanner, season: renderSeason, about: renderAbout },
    crumbs: (s) => [{ label: { "": "Game day", planner: "Rotation planner", season: "Season", about: "About" }[s[0] || ""] }],
    foot: "A Stellar Grove prototype. Fictional club and players.",
    clock: { start: new Date(Date.UTC(2026, 11, 5, 9, 0)), perTick: 1 / 60, tickMs: 250, speeds: [[1, "×4", "4 game seconds per second"], [5, "×20", "20 game seconds per second"], [15, "×60", "1 game minute per second"]], defaultSpeed: 1, steps: [[1, "+1m"], [5, "+5m"]], reset: () => reset(), fmt: () => clock(T.t), dateFmt: () => T.t < HALF ? "1st half" : T.t < GAME ? "2nd half" : "Full time" },
    status: () => T.bench.some((id) => T.t - T.benchSince[id] > 8 * 60) ? ["warn", "Sub due"] : ["ok", T.t >= GAME ? "Full time" : "Playing"],
    share: { get: () => ({ s: T.seed, t: T.t, a: T.actions.slice() }), set: (st) => { reset(st.s); (st.a || []).forEach((a) => { advance(a.t - T.t); act(a, true); T.actions.push(a); }); advance(st.t - T.t); } },
    tour: [
      { hash: "#/", sel: "#pitchBox", title: "The formation board", text: "Drag a player onto another spot and they swap. Tap a bench player, then the player they replace.", act: () => { Kit.Clock.setSpeed(15); Kit.Clock.play(); } },
      { hash: "#/", sel: "#mins", title: "Fair minutes", text: "Every kid's minutes as the clock runs, coloured by whether they're on track for a fair share." },
      { hash: "#/planner", sel: "#rot", title: "Plan the rotation", text: "An even rotation in blocks, with a keeper each half. Thanks for the tour." },
    ],
  });
  Kit.Clock.advance = function (min) { advance(min * 60); this.emit(); };
  Kit.refresh();
})();
