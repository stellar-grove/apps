/* app.js — Rent Roll: a property-management prototype for a fictional landlord. Units across three buildings, rent
   collection through the month, a maintenance board, tenant chat and the tenant's own portal. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, countUp, toast, drawer, closeDrawer } = Kit;
  const START = new Date(Date.UTC(2026, 11, 1, 8, 0));
  const BLDG = [["Harborview Flats", 3, 6, 1650], ["Mill Street Lofts", 4, 4, 1890], ["Cedar Court", 2, 8, 1420]]; // name, floors, units/floor, base rent
  const FIRST = ["Maya", "Jon", "Priya", "Luis", "Tess", "Omar", "Ivy", "Grant", "Nina", "Theo", "Rosa", "Kofi", "Lena", "Wes", "Mei", "Dana", "Caleb", "Farah", "Owen", "Sofia"];
  const LAST = ["Holloway", "Okafor", "Lindqvist", "Brennan", "Sato", "Delacroix", "Vance", "Mercer", "Quintero", "Ashby", "Rhee", "Talbot", "Crane", "Winslow"];
  const ISSUES = [["Leaking kitchen faucet", "Plumbing"], ["Bedroom outlet dead", "Electrical"], ["Heat not reaching back bedroom", "HVAC"], ["Dishwasher won't drain", "Appliance"], ["Front door lock sticking", "General"], ["Bathroom fan noisy", "General"], ["Water stain on ceiling", "Plumbing"], ["Fridge not cooling", "Appliance"]];
  const COLS = [["new", "New"], ["scheduled", "Scheduled"], ["progress", "In progress"], ["done", "Done"]];
  const P = {};
  function reset(seed) {
    const rng = Kit.RNG(seed || 31);
    Object.assign(P, { seed: seed || 31, rng, t: 0, units: [], tickets: [], chats: {}, feed: [], seq: 0, nextTk: 301, actions: [] });
    BLDG.forEach(([name, floors, per, base], bi) => {
      for (let f = 1; f <= floors; f++) for (let u = 1; u <= per; u++) {
        const occ = rng.chance(0.93), rent = Math.round(base * rng.range(0.9, 1.15) / 5) * 5;
        P.units.push({ id: `${"HMC"[bi]}${f}${String(u).padStart(2, "0")}`, b: bi, floor: f, n: u, beds: rng.weighted([0, 1, 2, 3], [10, 45, 35, 10]), rent, tenant: occ ? `${rng.pick(FIRST)} ${rng.pick(LAST)}` : null, autopay: rng.chance(0.62),
          payDay: occ ? (rng.chance(0.62) ? 1 : rng.chance(0.85) ? rng.int(1, 5) : rng.chance(0.7) ? rng.int(6, 15) : 99) : null, paid: 0, lease: occ ? new Date(Date.UTC(2027, rng.int(0, 11), 1)) : null });
      }
    });
    for (let i = 0; i < 7; i++) newTicket(true);
  }
  function log(t, s, cls = "") { P.feed.push({ seq: ++P.seq, t: P.t, title: t, sub: s, cls }); if (P.feed.length > 200) P.feed.shift(); }
  function newTicket(quiet) {
    const rng = P.rng, u = rng.pick(P.units.filter((x) => x.tenant)), [issue, trade] = rng.pick(ISSUES);
    const tk = { id: "M-" + P.nextTk++, unit: u.id, issue, trade, status: quiet ? rng.pick(["new", "scheduled", "progress"]) : "new", at: P.t, urgent: rng.chance(0.15) };
    P.tickets.push(tk);
    if (!quiet) log(`New request ${tk.id}`, `${u.id} · ${issue}`, tk.urgent ? "crit" : "");
  }
  function step(dt) { // minutes
    const rng = P.rng; P.t += dt;
    const day = 1 + Math.floor(P.t / 1440), hour = (8 + P.t / 60) % 24;
    P.units.forEach((u) => { if (u.tenant && !u.paid && u.payDay <= day && hour >= 9 && rng.u() < dt / 300) { u.paid = P.t; log(`Rent received: ${u.id}`, `${u.tenant} · ${fmt.usd(u.rent)}${u.autopay ? " (autopay)" : ""}`, "ok"); } });
    if (rng.u() < dt / 900) newTicket();
    P.tickets.forEach((tk) => { if (tk.status !== "done" && rng.u() < dt / (tk.urgent ? 600 : 2400)) { const i = COLS.findIndex((c) => c[0] === tk.status); tk.status = COLS[i + 1][0]; tk.moved = P.t; if (tk.status === "done") log(`Closed ${tk.id}`, `${tk.unit} · ${tk.issue}`, "ok"); } });
  }
  function advance(min) { for (let i = 0; i < Math.round(min); i++) step(1); }
  const now = () => new Date(START.getTime() + P.t * 60000);
  reset();
  advance(2 * 1440 + 90); // open on the 3rd of the month, mid-morning

  /* ---------------------------------------------------------------------- portfolio */
  const VIEW = { metric: "status" };
  function rentStats() { const occ = P.units.filter((u) => u.tenant), due = occ.reduce((s, u) => s + u.rent, 0), got = occ.filter((u) => u.paid).reduce((s, u) => s + u.rent, 0); return { occ, due, got, late: occ.filter((u) => !u.paid && 1 + Math.floor(P.t / 1440) > 5) }; }
  function renderHome(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Harborview Property Co. (fictional)</div><h1>Portfolio</h1><p>${P.units.length} units in three buildings. Rent is due on the 1st and late after the 5th; payments arrive through the month.</p></div>${seg("hmM", [["status", "Rent status"], ["rent", "Rent level"], ["lease", "Lease end"]], VIEW.metric)}</div>
      <div class="card hero"><div class="row"><div><div class="small muted">December rent collected</div><div class="big-num"><span id="rcGot">$0</span> <span class="muted small">of <span id="rcDue"></span></span></div></div><span class="spacer"></span><div class="small" id="rcLate"></div></div><div class="collect"><div class="collect-fill" id="rcFill"></div></div></div>
      <div class="grid g3 mt" id="hmB"></div>
      <div class="grid g-2-1 mt"><div class="card"><div class="card-h"><h3>Rent roll</h3><span class="small muted">click a unit</span></div><div class="table-wrap scroll" style="max-height:380px"><table><thead><tr><th>Unit</th><th>Tenant</th><th class="r">Rent</th><th>Status</th><th>Lease ends</th></tr></thead><tbody id="hmRows"></tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Activity</h3></div><div class="feed" id="hmF" style="max-height:380px"></div></div></div>`;
    onSeg("hmM", (v) => { VIEW.metric = v; $$(".cell").forEach((c, i) => c.style.transitionDelay = (i % 12) * 18 + "ms"); refresh(); });
    let lastF = 0;
    const color = (u) => {
      if (!u.tenant) return "var(--muted)";
      if (VIEW.metric === "status") return u.paid ? "var(--ok)" : 1 + Math.floor(P.t / 1440) > 5 ? "var(--crit)" : "var(--warn)";
      if (VIEW.metric === "rent") return Kit.withAlpha("#1d5b92", 0.25 + 0.75 * Kit.clamp((u.rent - 1300) / 900, 0, 1));
      const m = (u.lease - now()) / (30 * 86400000); return m < 2 ? "var(--crit)" : m < 5 ? "var(--warn)" : "var(--c4)";
    };
    const refresh = () => {
      const R = rentStats();
      countUp($("#rcGot"), R.got, (v) => fmt.usd(v)); $("#rcDue").textContent = fmt.usd(R.due);
      $("#rcFill").style.width = (R.got / R.due * 100).toFixed(1) + "%";
      $("#rcLate").innerHTML = R.late.length ? `<span class="crit-txt">${R.late.length} late · ${fmt.usd(R.late.reduce((s, u) => s + u.rent, 0))}</span>` : `<span class="muted">Late fees start on the 6th</span>`;
      $("#hmB").innerHTML = BLDG.map(([name, floors, per], bi) => { const us = P.units.filter((u) => u.b === bi); return `<div class="card"><div class="row" style="justify-content:space-between"><h3>${esc(name)}</h3><span class="small muted">${us.filter((u) => u.tenant).length}/${us.length} leased</span></div><div class="bld mt">${[...Array(floors)].map((_, f) => `<div class="fl"><span>${floors - f}</span>${us.filter((u) => u.floor === floors - f).map((u) => `<button class="cell" data-u="${u.id}" title="${u.id}${u.tenant ? " · " + esc(u.tenant) : " · vacant"}" style="background:${color(u)}"></button>`).join("")}</div>`).join("")}</div></div>`; }).join("");
      $$("[data-u]").forEach((b) => b.onclick = () => openUnit(b.dataset.u));
      $("#hmRows").innerHTML = P.units.filter((u) => u.tenant).sort((a, b) => (a.paid ? 1 : 0) - (b.paid ? 1 : 0)).map((u) => `<tr class="click" data-u="${u.id}"><td><b>${u.id}</b></td><td>${esc(u.tenant)}</td><td class="r">${fmt.usd(u.rent)}</td><td>${u.paid ? chip("Paid", "ok") : 1 + Math.floor(P.t / 1440) > 5 ? chip("Late", "crit") : chip("Due", "warn")}</td><td class="small">${fmt.date(u.lease)}</td></tr>`).join("");
      $$("#hmRows [data-u]").forEach((r) => r.onclick = () => openUnit(r.dataset.u));
      const fresh = P.feed.filter((e) => e.seq > lastF);
      fresh.slice(-10).forEach((e) => $("#hmF").insertAdjacentHTML("afterbegin", `<div class="feed-row new"><span class="feed-dot" style="background:${e.cls === "ok" ? "var(--ok)" : e.cls === "crit" ? "var(--crit)" : "var(--muted-fg)"}"></span><div><div class="feed-t">${esc(e.title)}</div><div class="feed-s">${esc(e.sub)}</div></div><div class="small muted">${fmt.day(new Date(START.getTime() + e.t * 60000)).split(",")[1] || ""}</div></div>`));
      if (P.feed.length) lastF = P.feed[P.feed.length - 1].seq;
    };
    refresh();
    return refresh;
  }
  function openUnit(id) {
    const u = P.units.find((x) => x.id === id); if (!u) return;
    drawer(`<div class="eyebrow">${esc(BLDG[u.b][0])} · floor ${u.floor}</div><h2>Unit ${u.id}</h2>`, u.tenant ? `<div class="grid g2">${kpi("Tenant", esc(u.tenant), u.autopay ? "autopay" : "pays manually")}${kpi("Rent", fmt.usd(u.rent) + "/mo", u.beds ? u.beds + " bed" : "studio")}${kpi("December", u.paid ? "Paid" : "Unpaid", u.paid ? fmt.time(new Date(START.getTime() + u.paid * 60000)) : "")}${kpi("Lease ends", fmt.date(u.lease), "")}</div>
      <h3 class="mt2">Open requests</h3>${P.tickets.filter((t) => t.unit === u.id && t.status !== "done").map((t) => `<div class="small" style="padding:4px 0">${t.id} · ${esc(t.issue)} · ${COLS.find((c) => c[0] === t.status)[1]}</div>`).join("") || '<div class="small muted">None.</div>'}<a class="btn mt" href="#/chat?u=${u.id}">${ICON.chat} Message ${esc(u.tenant.split(" ")[0])}</a>` : `<div class="callout">Vacant. Listed at ${fmt.usd(u.rent)}/mo.</div>`);
  }

  /* ---------------------------------------------------------------------- maintenance board */
  function renderMaint(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Maintenance</div><h1>Work orders</h1><p>Drag a card to move it along. New requests arrive from tenants; vendors move them as they work.</p></div><button class="btn primary" id="mtNew">${ICON.wrench} Log a request</button></div><div class="kanban" id="kb"></div>`;
    $("#mtNew").onclick = () => { newTicket(); toast("Request logged."); refresh(); };
    let drag = null;
    const kb = $("#kb");
    kb.addEventListener("dragstart", (e) => { const c = e.target.closest(".kc"); if (!c) return; drag = c.dataset.t; c.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
    kb.addEventListener("dragend", (e) => { const c = e.target.closest(".kc"); if (c) c.classList.remove("dragging"); });
    kb.addEventListener("dragover", (e) => { const col = e.target.closest(".kcol"); if (col) { e.preventDefault(); $$(".kcol").forEach((x) => x.classList.toggle("over", x === col)); } });
    kb.addEventListener("drop", (e) => { const col = e.target.closest(".kcol"); if (!col || !drag) return; e.preventDefault(); const tk = P.tickets.find((t) => t.id === drag); tk.status = col.dataset.c; tk.moved = P.t; P.actions.push({ t: P.t, type: "move", id: tk.id, c: tk.status }); drag = null; $$(".kcol").forEach((x) => x.classList.remove("over")); refresh(true); });
    const refresh = (flip) => {
      const first = {}; $$(".kc", kb).forEach((c) => { first[c.dataset.t] = c.getBoundingClientRect(); });
      kb.innerHTML = COLS.map(([k, l]) => { const ts = P.tickets.filter((t) => t.status === k).slice(-12).reverse(); return `<div class="kcol" data-c="${k}"><div class="kh"><b>${l}</b><span class="chip">${P.tickets.filter((t) => t.status === k).length}</span></div>${ts.map((t) => `<div class="kc ${t.urgent ? "urgent" : ""}" draggable="true" data-t="${t.id}"><div class="row"><b>${t.id}</b>${t.urgent ? chip("urgent", "crit") : ""}<span class="spacer"></span><span class="small muted">${t.unit}</span></div><div class="small">${esc(t.issue)}</div><div class="tiny muted">${t.trade}</div></div>`).join("")}</div>`; }).join("");
      $$(".kc", kb).forEach((c) => { const f = first[c.dataset.t]; if (!f) { c.classList.add("pop"); return; } const r = c.getBoundingClientRect(), dx = f.left - r.left, dy = f.top - r.top; if ((dx || dy) && c.animate) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.7,.2,1)" }); });
    };
    refresh();
    return () => refresh();
  }

  /* ---------------------------------------------------------------------- chat */
  const REPLIES = ["Thanks! That works for me.", "Sounds good, I'll be home after 5.", "Great, appreciate the quick reply.", "Could you send someone tomorrow morning instead?", "Yes, the leak is still there.", "Perfect, thank you!"];
  function renderChat(view) {
    const want = (location.hash.match(/[?&]u=([^&]+)/) || [])[1];
    const people = P.units.filter((u) => u.tenant).slice(0, 12), sel = people.find((u) => u.id === want) || people[0];
    P.chats[sel.id] = P.chats[sel.id] || [{ me: false, txt: "Hi! Quick question about my unit.", t: P.t - 120 }];
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Messages</div><h1>Tenant chat</h1></div></div>
      <div class="grid" style="grid-template-columns:260px minmax(0,1fr)"><div class="card" style="padding:6px">${people.map((u) => `<a class="chat-p ${u === sel ? "on" : ""}" href="#/chat?u=${u.id}"><b>${esc(u.tenant)}</b><span class="small muted">${u.id}</span></a>`).join("")}</div>
        <div class="card chat"><div class="card-h"><h3>${esc(sel.tenant)} · ${sel.id}</h3></div><div class="msgs" id="msgs"></div><div class="row mt"><input class="input" id="msgIn" placeholder="Write a message…" style="flex:1"><button class="btn primary" id="msgGo">Send</button></div></div></div>`;
    const render = () => { $("#msgs").innerHTML = P.chats[sel.id].map((m) => `<div class="msg ${m.me ? "me" : ""}">${esc(m.txt)}</div>`).join(""); $("#msgs").scrollTop = 1e9; };
    render();
    const send = () => {
      const v = $("#msgIn").value.trim(); if (!v) return; $("#msgIn").value = "";
      P.chats[sel.id].push({ me: true, txt: v, t: P.t }); render();
      setTimeout(() => { if (!$("#msgs")) return; $("#msgs").insertAdjacentHTML("beforeend", '<div class="msg typing"><i></i><i></i><i></i></div>'); $("#msgs").scrollTop = 1e9; }, 500);
      setTimeout(() => { if (!$("#msgs")) return; P.chats[sel.id].push({ me: false, txt: REPLIES[Math.floor(Math.random() * REPLIES.length)], t: P.t }); render(); }, 1700 + Math.random() * 900);
    };
    $("#msgGo").onclick = send; $("#msgIn").onkeydown = (e) => { if (e.key === "Enter") send(); };
    return null;
  }

  /* ---------------------------------------------------------------------- tenant portal (phone) */
  function renderPortal(view) {
    const u = P.units.find((x) => x.tenant && !x.paid) || P.units.find((x) => x.tenant);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Tenant side</div><h1>Tenant portal</h1><p>${esc(u.tenant)}'s view of unit ${u.id}: pay rent, request a repair, see their lease. Paying here shows up on the landlord's portfolio straight away.</p></div></div>
      <div class="phone"><div class="phone-screen"><div class="phone-status"><span>${fmt.clock(now())}</span><span>●●● 5G</span></div><div class="phone-body" id="tp"></div></div></div>`;
    const home = () => {
      $("#tp").innerHTML = `<div class="slide-in-r"><div class="small muted">Hi ${esc(u.tenant.split(" ")[0])}</div><div class="tp-card"><span class="small">December rent</span><b>${fmt.usd(u.rent)}</b><span class="small">${u.paid ? "Paid · thank you" : "Due Dec 1 · late after the 5th"}</span>${u.paid ? "" : '<button class="btn primary tp-btn" id="tpPay">Pay now</button>'}</div>
        <button class="tp-row" id="tpFix">${ICON.wrench} Request a repair</button><button class="tp-row">${ICON.book} My lease · ends ${fmt.date(u.lease)}</button><button class="tp-row" onclick="location.hash='#/chat?u=${u.id}'">${ICON.chat} Message management</button></div>`;
      const p = $("#tpPay"); if (p) p.onclick = pay;
      $("#tpFix").onclick = () => { $("#tp").innerHTML = `<div class="slide-in-r"><div class="tp-h">What needs fixing?</div>${ISSUES.slice(0, 5).map(([i], k) => `<button class="tp-row" data-i="${k}">${esc(i)}</button>`).join("")}</div>`; $$("[data-i]").forEach((b) => b.onclick = () => { const [issue, trade] = ISSUES[Number(b.dataset.i)]; P.tickets.push({ id: "M-" + P.nextTk++, unit: u.id, issue, trade, status: "new", at: P.t }); log(`New request from ${u.id}`, issue); toast("Request sent. It's on the maintenance board."); home(); }); };
    };
    const pay = () => {
      $("#tp").innerHTML = `<div class="slide-in-r"><div class="tp-h">Pay ${fmt.usd(u.rent)}</div><div class="tp-card"><span class="small">From</span><b style="font-size:16px">Checking ••4417</b><span class="small">fictional account</span></div><button class="btn primary tp-btn" id="tpGo">Confirm payment</button></div>`;
      $("#tpGo").onclick = () => { const b = $("#tpGo"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Processing…'; setTimeout(() => { u.paid = P.t; log(`Rent received: ${u.id}`, `${u.tenant} · ${fmt.usd(u.rent)} (portal)`, "ok"); $("#tp").innerHTML = `<div class="slide-in-r" style="text-align:center"><div class="check-draw"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="10" opacity=".25"/><path d="M7 12.5l3.2 3.2L17 9"/></svg></div><div class="tp-h">Paid</div><div class="small muted">Confirmation RR-${Math.floor(100000 + Math.random() * 900000)}</div><a class="btn tp-btn" href="#/">See it on the portfolio</a></div>`; }, 1300); };
    };
    home();
    return null;
  }

  function renderAbout(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>About this prototype</h1><p>Rent Roll is a Stellar Grove prototype of a property-management app for a fictional landlord.</p></div></div>
      <div class="card"><div class="steps"><div class="step"><div><b>Rent collection</b> through the month: a progress bar that fills as payments arrive, late status after the 5th, a rent roll and a building heat grid you can recolour by status, rent or lease end.</div></div><div class="step"><div><b>Maintenance board:</b> drag cards between columns (FLIP animation); vendors move them on their own as time passes.</div></div><div class="step"><div><b>Tenant chat</b> with a typing indicator and canned replies, and the <b>tenant portal</b> in a phone frame: pay rent or request a repair and watch it land on the landlord's side.</div></div></div>
      <p class="small mt">No research step: one file (<span class="mono">js/app.js</span>) on the shared prototype kit. Everything is fictional.</p></div>`;
    return null;
  }

  Kit.boot({
    prefix: "hprr", title: "Rent Roll", sub: "Harborview Property Co.", synth: "Simulated · fictional landlord",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
    nav: [{ label: "Landlord", items: [["#/", ICON.home, "Portfolio & rent"], ["#/maintenance", ICON.wrench, "Maintenance", "nMt"], ["#/chat", ICON.chat, "Tenant chat"]] }, { label: "Tenant", items: [["#/portal", ICON.user, "Tenant portal"]] }, { label: "Reference", items: [["#/about", ICON.book, "About this prototype"]] }],
    home: renderHome, routes: { maintenance: renderMaint, chat: renderChat, portal: renderPortal, about: renderAbout },
    crumbs: (s) => [{ label: { "": "Portfolio", maintenance: "Maintenance", chat: "Tenant chat", portal: "Tenant portal", about: "About" }[s[0] || ""] }],
    foot: "A Stellar Grove prototype. Fictional landlord, buildings and tenants.",
    clock: { start: START, perTick: 5, tickMs: 250, speeds: [[1, "×20m", "20 simulated minutes per second"], [6, "×2h", "2 simulated hours per second"], [36, "×12h", "12 simulated hours per second"]], steps: [[60, "+1h"], [1440, "+1d"]], reset: () => { reset(); advance(2 * 1440 + 90); }, fmt: (d) => fmt.clock(d) },
    status: () => rentStats().late.length ? ["warn", rentStats().late.length + " late"] : ["ok", "On track"],
    badges: () => { const n = P.tickets.filter((t) => t.status === "new").length; Kit.badge("nMt", n || "", n ? "warn-dot" : ""); },
    share: { get: () => ({ s: P.seed, t: P.t }), set: (st) => { reset(st.s); advance(st.t); } },
  });
  Kit.Clock.now = now;
  Kit.Clock.advance = function (min) { advance(min); this.emit(); };
  Kit.refresh();
})();
