/* app.js — Cannabis Ops: licences (dispensary, cultivator, processor in any combination), the overview, the dispensary's
   register, today, inventory, compliance, rules & about, and the shell (Kit.boot). Customers, Brands and Forecast live
   in insights.js; the cultivator's pages in cultivation.js. */
(function () {
  "use strict";
  const { $, $$, esc, fmt, kpi, chip, seg, onSeg, chart, canvasBox, ICON, toast, drawer } = Kit;
  const S = Store.S, R = MD_RULES, C = Catalog, Hx = History, P = Store.PRODUCTS, CAT = Store.CAT;
  const BK = { flower: ["Flower & pre-rolls", "var(--c3)", "g", R.limits.flower], concentrate: ["Vapes & concentrates", "var(--c4)", "g", R.limits.concentrate], thc: ["Edibles, tinctures, capsules, topicals", "var(--c2)", "mg THC", R.limits.thc_mg] };
  const brand = (p) => C.BRANDS[p.brand].name;
  const tAt = (m) => Store.tMin(m);
  // licences held: ?lic=disp,grow,proc in the URL, else the last choice, else all three
  const LIC_ALL = [["disp", "Dispensary", "Bayleaf Wellness", "Sell to adults 21+ under the daily limit"], ["grow", "Cultivator", "Bayleaf Farms", "Grow, harvest and wholesale flower and trim"], ["proc", "Processor", "Bayleaf Labs", "Extract, formulate and package vapes, concentrates and edibles"]];
  const Lic = window.Lic = {
    get() { const q = new URLSearchParams(location.search).get("lic"); let v = q ? q.split(",") : null; if (!v) { try { v = JSON.parse(localStorage.getItem("bwco-lic")); } catch (e) { v = null; } } v = (v || ["disp", "grow", "proc"]).filter((x) => x === "disp" || x === "grow" || x === "proc"); return v.length ? v : ["disp"]; },
    set(v) { try { localStorage.setItem("bwco-lic", JSON.stringify(v)); } catch (e) {} const u = new URL(location.href); u.searchParams.set("lic", v.join(",")); u.hash = "#/"; location.href = u.toString(); },
  };
  const LIC = Lic.get(), HAS = (k) => LIC.includes(k);
  // the store's weekly house-brand sales drive the intercompany shipments from the group's own grower and processor
  const procOpts = () => ({ grow: HAS("grow"), disp: HAS("disp"), proc: true, house: History.houseDemand(S.H) });
  const growOpts = () => ({ proc: HAS("proc"), disp: HAS("disp"), house: History.houseDemand(S.H) });
  function boot() { Store.reset(); Grow.reset(undefined, growOpts()); Proc.reset(undefined, procOpts()); Store.advance(150); Grow.advance(150); Proc.advance(150); S.model = Forecast.fit(S.H, C.TODAY); } // open at 12:30 with the morning done
  boot();
  const App = window.App = { brand, openProduct: null };

  /* ---------------------------------------------------------------------- register */
  const POS = { cart: [], cust: null, member: null, cat: "flower", isGuest: false };
  function meterHtml(sh) {
    return `<div class="meter">${Object.entries(BK).map(([k, [, col]]) => `<i style="width:${Math.min(100, sh[k] * 100)}%;background:${col}"></i>`).join("")}</div>
      <div class="row small mt" style="justify-content:space-between"><span>${Object.entries(BK).filter(([k]) => sh[k] > 0).map(([k, [lab, col]]) => `<span class="row" style="gap:4px"><i class="sw" style="background:${col}"></i>${lab} ${fmt.pct(sh[k])}</span>`).join(" ") || "Nothing counted yet"}</span><b class="${sh.total > 0.9 ? "warn-txt" : ""}">${fmt.pct(sh.total)} of today's limit</b></div>`;
  }
  function taxes(lines) { const t = { c: 0, g: 0, e: 0 }; lines.forEach(({ p, qty }) => { const v = p.price * qty * p.tax; if (p.taxKind === "cannabis") t.c += v; else if (p.taxKind === "esd") t.e += v; else t.g += v; }); return t; }
  function taxRows(t) {
    return `<div class="row"><span>Cannabis sales tax (12%)</span><span class="spacer"></span>${fmt.usd(t.c, 2)}</div>${t.g ? `<div class="row"><span>Sales tax on non-cannabis items (6%)</span><span class="spacer"></span>${fmt.usd(t.g, 2)}</div>` : ""}${t.e ? `<div class="row"><span>Electronic smoking device tax (12%)</span><span class="spacer"></span>${fmt.usd(t.e, 2)}</div>` : ""}`;
  }
  function usual(ci) { // the member's most-bought cannabis product in the history
    const n = new Map(); Hx.custTxns(S.H, ci).forEach((t) => t.lines.forEach((l) => { if (l.p.cannabis) n.set(l.p, (n.get(l.p) || 0) + l.qty); }));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  function memberCard(c) {
    const X = S.H.C, i = c.i, seg = Hx.segment(S.H, i, C.TODAY), fav = [...Array(Hx.NB).keys()].sort((a, b) => X.bSpend[i * Hx.NB + b] - X.bSpend[i * Hx.NB + a])[0];
    return `<div class="member slide-in-r"><div class="row"><b>${esc(c.name)}</b><span class="spacer"></span>${chip(c.id, "")}</div>
      <div class="small muted mt">Member since ${fmt.date(C.dateOf(Math.max(c.joined, -900)))}${c.joined < 0 ? "" : ""} · ${Hx.SEGMENTS[seg] ? Hx.SEGMENTS[seg][0].split(" (")[0] : "New"}</div>
      <div class="grid g3 mt" style="gap:6px"><div><div class="small muted">Visits</div><b>${fmt.n(X.visits[i])}</b></div><div><div class="small muted">Spend, 13 mo</div><b>${fmt.usd(X.spend[i])}</b></div><div><div class="small muted">Last visit</div><b>${X.last[i] < 0 ? "—" : X.last[i] === C.TODAY ? "today" : fmt.ago((C.TODAY - X.last[i]) * 1440)}</b></div></div>
      ${X.visits[i] ? `<div class="small mt">Usually buys <b>${esc(C.BRANDS[fav].name)}</b> · <a href="#/customers/${i}" class="small">Full history →</a></div>` : ""}</div>`;
  }
  function renderPOS(view) {
    const cannTabs = C.CANNABIS_CATS.map((k) => [k, CAT[k]]), goodsTabs = C.GOODS_CATS.map((k) => [k, CAT[k]]);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Bayleaf Wellness · Annapolis Rd (fictional)</div><h1>Register</h1><p>Scan an ID to pull up the customer's loyalty history, build the order and watch Maryland's purchase limit fill. Flower, concentrates and THC products share one daily personal use amount; papers, glass, apparel and batteries don't count toward it and carry ordinary sales tax.</p></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(320px,1fr)"><div class="card"><div class="small muted">Cannabis (seed-to-sale)</div><div class="row mb mt">${seg("posCat", cannTabs, POS.cat)}</div>
        <div class="small muted">Non-cannabis</div><div class="row mb mt">${seg("posGoods", goodsTabs, POS.cat)}</div><div class="prod-grid" id="posGrid"></div></div>
        <div class="card pos-side" id="posSide"></div></div>`;
    const pick = (v, other) => { POS.cat = v; $$(`#${other} button`).forEach((b) => b.classList.remove("on")); grid(); };
    onSeg("posCat", (v) => pick(v, "posGoods")); onSeg("posGoods", (v) => pick(v, "posCat"));
    const grid = () => {
      const el = $("#posGrid"); if (!el) return;
      el.innerHTML = P.filter((p) => p.cat === POS.cat).map((p) => { const st = Store.stock(p); return `<button class="prod ${st ? "" : "out"}" data-p="${p.id}" ${st ? "" : "disabled"}><div class="small muted">${esc(brand(p))}</div><div class="prod-n">${esc(p.name)}</div><div class="small muted">${p.bucket === "thc" ? p.mg + " mg THC" : p.bucket ? p.g + " g · " + p.pot + "% THC" : p.taxKind === "esd" ? "no limit · 12% device tax" : "no limit · 6% sales tax"}</div><div class="row" style="justify-content:space-between"><b>${fmt.usd(p.price)}</b><span class="small ${st < 6 ? "warn-txt" : "muted"}">${st} in stock</span></div></button>`; }).join("");
      $$("#posGrid [data-p]").forEach((b) => b.onclick = () => add(P.find((p) => p.id === b.dataset.p), b));
    };
    const add = (p, btn) => {
      if (!POS.cust) { Kit.shake($("#posSide")); toast("Check the customer's ID first."); return; }
      const next = POS.cart.map((x) => ({ ...x })), ex = next.find((x) => x.p === p);
      if (ex) ex.qty++; else next.push({ p, qty: 1 });
      const sh = Store.cartShare(next);
      if (sh.total > 1 + 1e-9) { Kit.shake(btn); const w = $("#posWarn"); w.innerHTML = `<div class="callout warn small slide-in-r">${ICON.alert} Adding ${esc(p.name)} would take this customer to ${fmt.pct(sh.total)} of the daily personal use amount (1.5 oz flower, 12 g concentrate or 750 mg THC, combined). Maryland dispensaries may not sell past it.</div>`; return; }
      if (Store.stock(p) < (ex ? ex.qty + 1 : 1)) { toast("Not enough in stock."); return; }
      POS.cart = next; side(); Kit.pop(btn);
    };
    const side = () => {
      const el = $("#posSide"); if (!el) return;
      if (!POS.cust) {
        el.innerHTML = `<h3>Customer</h3><div class="id-card" id="idCard"><div class="id-photo"></div><div><div class="skel" style="width:120px;height:12px"></div><div class="skel mt" style="width:80px;height:10px"></div></div><div class="id-scan"></div></div>
          <div class="row mt" style="flex-wrap:wrap"><button class="btn primary" id="idScan">${ICON.scan} Scan a member's ID</button><button class="btn" id="idGuest">Scan a guest</button><button class="btn" id="idMinor">Scan an under-21 ID</button></div><p class="small muted mt">Adults 21+ with a government ID, including out-of-state IDs, can buy adult-use cannabis. Members' purchase history comes up with the scan.</p>`;
        const scan = (kind) => { const c = $("#idCard"); c.classList.add("scanning"); setTimeout(() => { if (!c.isConnected) return; c.classList.remove("scanning");
          if (kind === "minor") { c.classList.add("denied"); Kit.shake(c); toast(`Under ${R.minAge}: sale not allowed.`); setTimeout(() => c.classList.remove("denied"), 1200); return; }
          if (kind === "member") { const m = Store.randomMember(Math.random); POS.cust = { name: m.name, age: m.age }; POS.member = m; }
          else { POS.cust = { name: ["Sam R.", "Taylor M.", "Jamie K.", "Avery P."][Math.floor(Math.random() * 4)], age: 34 }; POS.member = null; POS.isGuest = true; }
          POS.cart = []; side(); }, 1100); };
        $("#idScan").onclick = () => scan("member"); $("#idGuest").onclick = () => scan("guest"); $("#idMinor").onclick = () => scan("minor");
        return;
      }
      const sh = Store.cartShare(POS.cart), sub = POS.cart.reduce((s, x) => s + x.p.price * x.qty, 0), tx = taxes(POS.cart), m = POS.member;
      const fav = m ? usual(m.i).filter((p) => Store.stock(p) > 0).slice(0, 2) : [];
      el.innerHTML = `<div class="row" style="justify-content:space-between"><h3>${esc(POS.cust.name)}</h3>${chip("ID verified · " + POS.cust.age, "ok")}</div>
        ${m ? memberCard(m) + (fav.length ? `<div class="row mt" style="flex-wrap:wrap;gap:6px">${fav.map((p) => `<button class="btn small" data-usual="${p.id}">+ ${esc(p.name)}</button>`).join("")}</div>` : "") : `<div class="row mt small muted">No loyalty account.<span class="spacer"></span><button class="btn small" id="posJoin">Sign up</button></div>`}
        <div class="mt"><div class="small muted">Daily personal use amount</div>${meterHtml(sh)}</div><div id="posWarn" class="mt"></div>
        <div class="cart mt">${POS.cart.map((x, i) => `<div class="cart-row slide-in-r"><span>${x.qty}× ${esc(x.p.name)}${x.p.cannabis ? "" : ' <span class="small muted">(non-cannabis)</span>'}</span><span class="spacer"></span><b>${fmt.usd(x.p.price * x.qty)}</b><button class="icon-btn" data-rm="${i}" style="width:24px;height:24px">×</button></div>`).join("") || '<div class="empty small">Tap products to add them.</div>'}</div>
        <div class="tot mt"><div class="row"><span>Subtotal</span><span class="spacer"></span>${fmt.usd(sub, 2)}</div>${taxRows(tx)}<div class="row big"><span>Total</span><span class="spacer"></span><b>${fmt.usd(sub + tx.c + tx.g + tx.e, 2)}</b></div></div>
        <div class="row mt"><button class="btn" id="posCancel">Cancel</button><span class="spacer"></span><button class="btn primary" id="posPay" ${POS.cart.length ? "" : "disabled"}>Complete sale</button></div>`;
      $$("[data-usual]", el).forEach((b) => b.onclick = () => add(P.find((p) => p.id === b.dataset.usual), b));
      const j = $("#posJoin"); if (j) j.onclick = () => { const c = Store.act({ type: "join", name: POS.cust.name.replace(/ \w\.$/, " " + ["Navarro", "Pierce", "Okafor", "Hayes"][Math.floor(Math.random() * 4)]), salt: Math.floor(Math.random() * 1e9) }); POS.member = c; POS.cust.name = c.name; toast(`${c.name} joined the loyalty program.`); side(); };
      $$("[data-rm]", el).forEach((b) => b.onclick = () => { POS.cart.splice(Number(b.dataset.rm), 1); side(); });
      $("#posCancel").onclick = () => { POS.cust = null; POS.member = null; POS.cart = []; side(); };
      $("#posPay").onclick = () => {
        const b = $("#posPay"); b.disabled = true; b.innerHTML = '<span class="spin"></span> Verifying ID…';
        setTimeout(() => { b.innerHTML = '<span class="spin"></span> Recording in seed-to-sale…'; }, 600);
        setTimeout(() => {
          if (!el.isConnected) return;
          const sale = Store.act({ type: "sale", items: POS.cart.map((x) => ({ id: x.p.id, qty: x.qty })), who: POS.cust.name, cust: POS.member ? POS.member.i : -1 });
          if (!sale) { toast("Sale couldn't be completed (stock changed)."); side(); return; }
          const tagged = S.packages.filter((k) => k.tag && sale.lines.some((l) => l.p === k.p)).slice(0, 3).map((k) => k.tag);
          el.innerHTML = `<div class="check-draw" style="text-align:center"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="10" opacity=".25"/><path d="M7 12.5l3.2 3.2L17 9"/></svg></div><h3 style="text-align:center">Sale ${sale.id} complete</h3>
            <div class="receipt mt">${sale.lines.map((l) => `<div class="row"><span>${l.qty}× ${esc(l.p.name)}</span><span class="spacer"></span>${fmt.usd(l.price * l.qty, 2)}</div>`).join("")}${taxRows({ c: sale.taxC, g: sale.taxG, e: sale.taxE })}<div class="row big"><span>Total</span><span class="spacer"></span><b>${fmt.usd(sale.sub + sale.tax, 2)}</b></div>
            <div class="small muted mt">${tagged.length ? `Cannabis recorded against packages ${tagged.join(", ")}${tagged.length > 2 ? "…" : ""}` : ""}${sale.lines.some((l) => !l.p.cannabis) ? `${tagged.length ? " · " : ""}non-cannabis items carry no seed-to-sale tag` : ""}${POS.member ? ` · added to ${esc(POS.member.name)}'s history` : ""}</div></div>
            <button class="btn primary mt" id="posNext" style="width:100%;justify-content:center">Next customer</button>`;
          confetti(el);
          $("#posNext").onclick = () => { POS.cust = null; POS.member = null; POS.cart = []; side(); grid(); };
        }, 1300);
      };
    };
    grid(); side();
    return null;
  }
  function confetti(el) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = el.getBoundingClientRect(), cols = ["#f2d15c", "#43c27a", "#79b1e0", "#e08a5f", "#c46a9e"];
    for (let i = 0; i < 40; i++) { const d = document.createElement("i"); d.className = "confetti"; d.style.left = box.left + box.width / 2 + "px"; d.style.top = box.top + 60 + "px"; d.style.background = cols[i % 5]; document.body.appendChild(d);
      d.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 360}px, ${Math.random() * 260 + 60}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 600, easing: "cubic-bezier(.2,.7,.2,1)" }).onfinish = () => d.remove(); }
  }

  /* ---------------------------------------------------------------------- today */
  function todayStats() {
    const s = { rev: 0, cogs: 0, taxC: 0, taxG: 0, taxE: 0, revC: 0, revG: 0, mem: 0, memRev: 0, n: S.sales.length, byHour: new Array(13).fill(0), byCat: {}, byBrand: new Array(Hx.NB).fill(0) };
    S.sales.forEach((x) => {
      s.rev += x.sub; s.cogs += x.cogs; s.taxC += x.taxC; s.taxG += x.taxG; s.taxE += x.taxE; if (x.cust >= 0) { s.mem++; s.memRev += x.sub; }
      s.byHour[Math.min(12, Math.floor(x.t / 60))] += x.sub;
      x.lines.forEach((l) => { const v = l.price * l.qty; if (l.p.cannabis) s.revC += v; else s.revG += v; s.byCat[l.p.cat] = (s.byCat[l.p.cat] || 0) + v; s.byBrand[l.p.brand] += v; });
    });
    return s;
  }
  // share of a normal day's revenue done by minute m after opening (from the traffic curve)
  function dayFrac(m) { let s = 0; for (let h = C.HOURS.open; h < C.HOURS.close; h++) { const lo = (h - C.HOURS.open) * 60; s += C.hourWeight(h) * Math.max(0, Math.min(60, m - lo)); } return s / C.WEIGHT_MIN; }
  function typicalHours(dowN, weeks = 8) { // average revenue by hour on the same weekday over recent weeks
    const H = S.H, T = H.T, L = H.L, out = new Array(13).fill(0); let n = 0;
    for (let d = C.TODAY - 1; d >= 0 && n < weeks; d--) {
      if (C.dow(d) !== dowN || H.closed[d] || C.holidayOn(d)) continue; n++;
      for (let t = T.dayStart[d]; t < T.dayStart[d + 1]; t++) { let v = 0; for (let l = T.l0[t], e = l + T.nl[t]; l < e; l++) v += L.price[l] * L.qty[l]; out[Math.min(12, Math.floor(T.min[t] / 60))] += v; }
    }
    return out.map((v) => v / n);
  }
  function renderToday(view) {
    const typ = typicalHours(C.dow(C.TODAY)), fcDay = Forecast.predict(S.model, C.TODAY);
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">${fmt.day(C.dateOf(C.TODAY))}</div><h1>Today</h1><p>Revenue before tax, cost of goods at each package's own wholesale cost (first in, first out), the three taxes collected for the state, and how the day is tracking against the forecast.</p></div></div>
      <div class="grid g4" id="tdK"></div>
      <div class="card mt" id="tdTrack"></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Revenue by hour</h3><span class="small muted">bars: today · dashed: average of the last 8 ${fmt.day(C.dateOf(C.TODAY)).split(",")[0]}s</span></div>${canvasBox("tdH")}</div>
        <div class="card"><div class="card-h"><h3>By category</h3><span class="small muted">cannabis and non-cannabis</span></div>${canvasBox("tdC")}</div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>By brand</h3></div>${canvasBox("tdB")}</div><div class="card"><div class="card-h"><h3>Taxes collected</h3></div><div id="tdTax"></div></div></div>`;
    let ch = null, cc = null, cb = null;
    const refresh = () => {
      if (!$("#tdK")) return;
      const s = todayStats(), gm = s.rev ? 1 - s.cogs / s.rev : NaN, exp = fcDay * dayFrac(S.t), hoursLabel = (i) => { const h = 10 + i; return (h > 12 ? h - 12 : h) + (h >= 12 ? "pm" : "am"); };
      $("#tdK").innerHTML = kpi(ICON.dollar + "Revenue", fmt.usd(s.rev), `${fmt.usd(s.revG)} of it non-cannabis`) + kpi(ICON.trend + "Gross margin", fmt.pct(gm, 1), `${fmt.usd(s.rev - s.cogs)} gross profit · COGS ${fmt.usd(s.cogs)}`) + kpi(ICON.cart + "Transactions", fmt.n(s.n), `${fmt.pct(s.n ? s.mem / s.n : NaN)} by loyalty members · avg ${s.n ? fmt.usd(s.rev / s.n, 2) : "—"}`) + kpi(ICON.shield + "Tax collected", fmt.usd(s.taxC + s.taxG + s.taxE, 2), "cannabis 12%, goods 6%, devices 12%");
      const ratio = exp ? s.rev / exp : NaN;
      $("#tdTrack").innerHTML = `<div class="row" style="flex-wrap:wrap;gap:18px"><div><div class="small muted">Forecast for today</div><b class="big-num">${fmt.usd(fcDay)}</b></div><div><div class="small muted">Expected by ${fmt.clock(Store.now())}</div><b class="big-num">${fmt.usd(exp)}</b></div><div><div class="small muted">Actual</div><b class="big-num">${fmt.usd(s.rev)}</b></div>
        <div style="flex:1;min-width:220px"><div class="small muted">Pace</div>${Kit.bar(Math.min(1, s.rev / (fcDay || 1)), ratio >= 1 ? "var(--ok)" : ratio > 0.9 ? "var(--warn)" : "var(--crit)")}<div class="small mt">${isFinite(ratio) ? (ratio >= 1 ? `Running ${fmt.pct(ratio - 1)} ahead of the forecast pace.` : `Running ${fmt.pct(1 - ratio)} behind the forecast pace.`) : "Opening soon."} The forecast comes from the <a href="#/forecast">Forecast</a> model; the pace uses the store's usual hourly traffic.</div></div></div>`;
      const cs = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]), bs = s.byBrand.map((v, b) => [b, v]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      const specH = { type: "bar", bars: { values: s.byHour, color: "var(--c3)", name: "Today" }, series: [{ name: `Typical ${fmt.day(C.dateOf(C.TODAY)).split(",")[0]}`, y: typ, color: "var(--muted-fg)", dash: true, width: 1.5 }], xLabel: hoursLabel, yFmt: (v) => fmt.big(v), animate: false };
      const specC = { type: "bar", horizontal: true, bars: { labels: cs.map((c) => CAT[c[0]]), values: cs.map((c) => c[1]), colors: cs.map((c) => C.CANNABIS_CATS.includes(c[0]) ? "var(--c1)" : "var(--c5)") }, yFmt: (v) => fmt.big(v), animate: false };
      const specB = { type: "bar", horizontal: true, bars: { labels: bs.map((b) => C.BRANDS[b[0]].name), values: bs.map((b) => b[1]), colors: bs.map((b) => C.BRANDS[b[0]].color) }, yFmt: (v) => fmt.big(v), animate: false };
      if (!ch) { ch = chart("tdH", Object.assign({}, specH, { animate: true })); cc = chart("tdC", Object.assign({}, specC, { animate: true })); cb = chart("tdB", Object.assign({}, specB, { animate: true })); } else { ch.update(specH); cc.update(specC); cb.update(specB); }
      $("#tdTax").innerHTML = `<table><thead><tr><th>Tax</th><th class="r">Rate</th><th class="r">Taxable sales</th><th class="r">Collected</th></tr></thead><tbody>
        <tr><td>Cannabis sales and use tax</td><td class="r">12%</td><td class="r">${fmt.usd(s.revC)}</td><td class="r">${fmt.usd(s.taxC, 2)}</td></tr>
        <tr><td>Sales tax, non-cannabis goods</td><td class="r">6%</td><td class="r">${fmt.usd(s.revG - s.taxE / R.taxESD)}</td><td class="r">${fmt.usd(s.taxG, 2)}</td></tr>
        <tr><td>Electronic smoking devices</td><td class="r">12%</td><td class="r">${fmt.usd(s.taxE / R.taxESD)}</td><td class="r">${fmt.usd(s.taxE, 2)}</td></tr></tbody></table>
        <p class="small muted mt">Cannabis tax is reported on its own line of the Maryland sales and use tax return; rates and sources on the <a href="#/rules">Rules</a> page.</p>`;
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- inventory */
  const INV = { kind: "cannabis" };
  function renderInventory(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Stock</div><h1>Inventory</h1><p>Cannabis lives in tagged packages in the state's seed-to-sale system (Metrc in Maryland; tags here are fictional), each with its own wholesale cost, sold first in, first out. Non-cannabis goods are ordinary stock by lot, with no tag. Low stock reorders two weeks of supply.</p></div>${seg("ivKind", [["cannabis", "Cannabis (seed-to-sale)"], ["goods", "Non-cannabis"]], INV.kind)}</div>
      <div class="grid g4" id="ivK"></div>
      <div class="card mt"><div class="table-wrap"><table><thead><tr><th>Product</th><th>Brand</th><th>Category</th><th class="r">Price</th><th class="r">Unit cost</th><th class="r">Margin</th><th>Stock</th><th class="r">Days of supply</th><th class="r">${INV.kind === "cannabis" ? "Packages" : "Lots"}</th></tr></thead><tbody id="ivRows"></tbody></table></div></div>`;
    onSeg("ivKind", (v) => { INV.kind = v; Kit.route(); });
    const refresh = () => {
      if (!$("#ivK")) return;
      const ps = P.filter((p) => (INV.kind === "cannabis") === p.cannabis), ks = S.packages.filter((k) => (INV.kind === "cannabis") === k.p.cannabis);
      const atCost = ks.filter((k) => !k.incoming).reduce((s, k) => s + k.units * k.unitCost, 0), retail = ks.filter((k) => !k.incoming).reduce((s, k) => s + k.units * k.p.price, 0);
      const dos = (p) => Store.stock(p) / Math.max(0.1, Store.velocity(p)), low = ps.filter((p) => dos(p) < 3);
      $("#ivK").innerHTML = kpi(ICON.box + (INV.kind === "cannabis" ? "Tagged packages" : "Lots"), fmt.n(ks.filter((k) => k.units > 0 && !k.incoming).length), `${ks.filter((k) => k.incoming).length} inbound`) + kpi(ICON.dollar + "Inventory at cost", fmt.usd(atCost), `${fmt.usd(retail)} at shelf price`) + kpi(ICON.alert + "Under 3 days of supply", fmt.n(low.length), low.slice(0, 2).map((p) => p.name).join(", ") || "none", low.length ? "alert" : "") + kpi(ICON.trend + "Median days of supply", fmt.n(Kit.quantile(ps.map(dos).sort((a, b) => a - b), 0.5), 1), "at the last 4 weeks' sales pace");
      $("#ivRows").innerHTML = ps.map((p) => { const st = Store.stock(p), d = dos(p), mine = ks.filter((k) => k.p === p && (k.units > 0 || k.incoming)), uc = mine.filter((k) => !k.incoming && k.units).reduce((a, k) => [a[0] + k.units * k.unitCost, a[1] + k.units], [0, 0]);
        const cost = uc[1] ? uc[0] / uc[1] : C.costAt(p, C.TODAY);
        return `<tr class="click" data-p="${p.id}"><td>${esc(p.name)}</td><td class="small">${esc(brand(p))}</td><td>${CAT[p.cat]}</td><td class="r">${fmt.usd(p.price)}</td><td class="r">${fmt.usd(cost, 2)}</td><td class="r">${fmt.pct(1 - cost / p.price)}</td><td style="min-width:140px"><div class="row" style="flex-wrap:nowrap">${Kit.bar(Math.min(1, d / 20), d < 3 ? "var(--crit)" : d < 6 ? "var(--warn)" : "var(--ok)")}<span class="small num">${st}</span></div></td><td class="r">${fmt.n(d, 1)}</td><td class="r">${mine.length}${mine.some((k) => k.incoming) ? " " + chip("inbound", "info") : ""}</td></tr>`; }).join("");
      $$("#ivRows [data-p]").forEach((r) => r.onclick = () => openProduct(P.find((p) => p.id === r.dataset.p)));
    };
    refresh();
    return refresh;
  }
  function openProduct(p) {
    const ks = S.packages.filter((k) => k.p === p), weeks = [];
    for (let w = 12; w >= 0; w--) { let u = 0; for (let d = C.TODAY - 7 * (w + 1); d < C.TODAY - 7 * w; d++) u += S.H.D.prodUnits[d * Hx.NP + p.i]; weeks.push(u); }
    const head = `<div class="eyebrow">${esc(brand(p))} · ${CAT[p.cat]}</div><h2>${esc(p.name)}</h2><div class="small muted">${fmt.usd(p.price)} shelf · ${fmt.usd(C.costAt(p, C.TODAY), 2)} wholesale today · ${p.cannabis ? "12% cannabis tax, counts toward the daily limit" : p.taxKind === "esd" ? "12% electronic smoking device tax · no limit" : "6% sales tax · no limit"}</div>`;
    const body = `<div class="card"><div class="card-h"><h3>Units sold per week</h3><span class="small muted">last 13 weeks</span></div>${canvasBox("pdW", "short")}</div>` + ks.map((k) => k.tag ? `<div class="card mt"><div class="row"><b class="mono">${k.tag}</b><span class="spacer"></span>${k.incoming ? chip("Inbound", "info") : chip(k.units + " of " + k.start + " left", k.units ? "ok" : "")}</div>
      <div class="timeline">${[["Harvested", k.harvest], ["Lab tested", k.tested], ["Received", tAt(k.received)], ["On sale", k.incoming ? null : tAt(k.received)]].map(([l, d], i) => `<div class="tl ${d && d <= Store.now() ? "on" : ""}" style="animation-delay:${i * 120}ms"><span></span><b>${l}</b><small>${d ? fmt.date(d) : "pending"}</small></div>`).join("")}</div>
      <div class="small muted">Batch ${k.batch}${k.thc != null ? ` · ${k.thc}% THC` : ""} · ${esc(k.lab)} · unit cost ${fmt.usd(k.unitCost, 2)}</div></div>`
      : `<div class="card mt"><div class="row"><b class="mono">Lot ${k.lot}</b><span class="spacer"></span>${k.incoming ? chip("Inbound", "info") : chip(k.units + " of " + k.start + " left", k.units ? "ok" : "")}</div><div class="small muted mt">From ${esc(k.vendor)} · received ${fmt.date(tAt(k.received))} · unit cost ${fmt.usd(k.unitCost, 2)} · no seed-to-sale tag</div></div>`).join("");
    drawer(head, body, "", { width: 560 });
    chart("pdW", { type: "bar", bars: { values: weeks, color: C.BRANDS[p.brand].color, name: "Units" }, xLabel: (i) => (i === 12 ? "this wk" : (12 - i) + "w ago"), yFmt: (v) => fmt.n(v) });
  }
  App.openProduct = openProduct;

  /* ---------------------------------------------------------------------- compliance */
  function renderCompliance(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Compliance</div><h1>Counts & discrepancies</h1><p>Count the cannabis on the floor against the seed-to-sale system. A category off by more than 0.5% needs an investigation started within one business day, and a report to the Maryland Cannabis Administration if it isn't resolved within 30 days. Non-cannabis goods aren't part of the count.</p></div><button class="btn primary" id="cpCount">${ICON.list} Run a count now</button></div>
      <div class="grid g4" id="cpK"></div>
      <div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Latest count</h3><span class="small muted" id="cpWhen"></span></div><div id="cpRows"></div></div>
        <div class="card"><div class="card-h"><h3>Investigations</h3></div><div id="cpInv"></div></div></div>
      <div class="card mt"><div class="card-h"><h3>Purchase-limit enforcement today</h3></div><div class="small" id="cpLim"></div></div>`;
    $("#cpCount").onclick = () => { Store.act({ type: "count" }); toast("Count recorded and reconciled with the system."); refresh(); };
    const refresh = () => {
      if (!$("#cpK")) return;
      const c = S.counts[S.counts.length - 1];
      $("#cpK").innerHTML = kpi(ICON.shield + "Open investigations", fmt.n(S.investigations.filter((i) => i.status === "open").length), "discrepancies over 0.5%", S.investigations.some((i) => i.status === "open") ? "alert" : "") + kpi(ICON.alert + "Sales blocked", fmt.n(S.blocked), "would have exceeded the limit") + kpi(ICON.user + "Sales today", fmt.n(S.sales.length), "all recorded in seed-to-sale") + kpi(ICON.clock + "Counts today", fmt.n(S.counts.length), c ? "last at " + fmt.clock(tAt(c.t)) : "none yet");
      $("#cpWhen").textContent = c ? fmt.clock(tAt(c.t)) : "";
      $("#cpRows").innerHTML = c ? `<table><thead><tr><th>Category</th><th class="r">System</th><th class="r">Counted</th><th class="r">Gap</th><th></th></tr></thead><tbody>${c.rows.map((r) => `<tr class="${r.pct > R.discrepancy.pct ? "flash-down" : ""}"><td>${CAT[r.cat]}</td><td class="r">${r.sys}</td><td class="r">${r.phys}</td><td class="r ${r.pct > R.discrepancy.pct ? "crit-txt" : ""}">${fmt.pct(r.pct, 1)}</td><td>${r.pct > R.discrepancy.pct ? chip("over 0.5%", "crit") : chip("ok", "ok")}</td></tr>`).join("")}</tbody></table>` : '<div class="empty small">No count yet today. Run one.</div>';
      $("#cpInv").innerHTML = S.investigations.length ? S.investigations.slice().reverse().map((i, k) => { const idx = S.investigations.length - 1 - k, left = i.due - S.t; return `<div class="inv"><div class="row"><b>${CAT[i.cat]} · ${fmt.pct(i.pct, 1)}</b><span class="spacer"></span>${i.status === "open" ? chip(left > 0 ? `start within ${fmt.dur(left)}` : "overdue", left > 0 ? "warn" : "crit") : chip("resolved", "ok")}</div><div class="small muted">Opened ${fmt.clock(tAt(i.t))} · report to the MCA by ${fmt.date(tAt(i.report))} if unresolved</div>${i.status === "open" ? `<button class="btn small mt" data-res="${idx}">Mark resolved (cause found)</button>` : ""}</div>`; }).join("") : '<div class="empty small">None open.</div>';
      $$("[data-res]").forEach((b) => b.onclick = () => { Store.act({ type: "resolve", i: Number(b.dataset.res) }); refresh(); });
      const near = S.sales.filter((s) => s.share.total > 0.8);
      $("#cpLim").innerHTML = `${S.blocked} sale${S.blocked === 1 ? "" : "s"} blocked at the register for exceeding the personal use amount; ${near.length} completed sale${near.length === 1 ? "" : "s"} used more than 80% of it. Largest today: ${S.sales.length ? fmt.pct(Math.max(...S.sales.map((s) => s.share.total))) : "—"}.`;
    };
    refresh();
    return refresh;
  }

  /* ---------------------------------------------------------------------- rules & about */
  function renderRules(view) {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Reference</div><h1>Maryland rules & about this prototype</h1><p>Cannabis Ops is a Stellar Grove prototype for a fictional Maryland cannabis business holding any mix of dispensary, cultivator and processor licences. The stores, farms, staff, customers, buyers, brands, strains, products, prices and tags are invented; the rules below are Maryland's, as of November 2026. This isn't legal or tax advice.</p></div></div>
      <div class="grid g2"><div class="card"><h3>What the app enforces</h3><div class="steps mt">
        <div class="step"><div><b>Daily personal use amount:</b> 1.5 oz (42.5 g) of usable cannabis, 12 g of concentrated cannabis (vape devices are weighed as concentrate), or 750 mg THC in edibles, tinctures, capsules and infused topicals. These are alternatives, so a cart is counted as shares of each and capped at 100% combined, per the MCA's examples. Topicals are counted by their THC here, the conservative reading.</div></div>
        <div class="step"><div><b>Potency:</b> adult-use edibles, tinctures and capsules carry at most ${R.edible.perServing} mg THC per serving and ${R.edible.perPackage} mg per package; above either they are high potency and for qualifying patients only. Infused non-edibles (topicals, vape cartridges) have no adult-use potency limit; concentrates over 1 g are patients only, with vapes exempt from that weight limit.</div></div>
        <div class="step"><div><b>Age:</b> ${R.minAge}+ with a government ID, including out-of-state IDs.</div></div>
        <div class="step"><div><b>Tax:</b> 12% cannabis sales and use tax since July 1, 2025 (it was 9%). Non-cannabis goods (papers, wraps, grinders, glass pipes, apparel) carry the regular 6% sales tax, and electronic smoking devices such as a 510 battery are taxed at 12%.</div></div>
        <div class="step"><div><b>Inventory:</b> every cannabis package tracked in the seed-to-sale system from receipt to sale; a discrepancy over 0.5% in a category starts an investigation within one business day, reported to the MCA if unresolved in 30 days. Non-cannabis stock isn't in the state system.</div></div>
        <div class="step"><div><b>Canopy (cultivator):</b> the space used to produce flowering plants, every tier of a rack counted; up to ${fmt.n(R.grow.canopyStandard)} sq ft indoor (or ${fmt.n(R.grow.canopyStandard * R.grow.outdoorFactor)} outdoor) for a standard grower, ${fmt.n(R.grow.canopyMicro)} sq ft for a micro grower.</div></div>
        <div class="step"><div><b>Plants and waste (cultivator):</b> each plant gets a unique identifier and a batch in seed-to-sale; green waste is weighed, documented and destroyed under the grower's SOPs.</div></div>
        <div class="step"><div><b>Testing (cultivator):</b> results go into Metrc; the lab notifies the MCA within 24 hours of a failure for ${R.grow.notify24h.join("; ")}. Yeast & mold and moisture failures can be remediated and retested.</div></div>
        <div class="step"><div><b>Processing:</b> edibles only in a facility with an edibles permit; multi-serving edible packs resealable with “${esc(R.proc.edibleWarning)}”; no ${R.proc.prohibitedAdditives.join(" or ")}; labels show the ${R.proc.label.join(", ")}; finished products tested by an independent lab before sale; a micro processor handles under ${fmt.n(R.grow.microProcessorLbYear)} lb a year.</div></div>
        <div class="step"><div><b>Transfers and ownership:</b> at most ${R.grow.maxTransferLbToDispensary} lb of usable cannabis in a single transfer to a dispensary; growers must send a share to unaffiliated licensees; one owner may hold at most ${R.grow.ownership.grower} grower, ${R.grow.ownership.processor} processor and ${R.grow.ownership.dispensary} dispensary licences.</div></div></div></div>
        <div class="card"><h3>Sources</h3><ul class="small mt">${R.sources.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul>
        <h3 class="mt2">How it's built</h3><p class="small">No research step. <span class="mono">js/rules.js</span> holds the rules with their sources; <span class="mono">js/catalog.js</span> the invented brands, products, wholesale costs and calendar; <span class="mono">js/history.js</span> simulates 13 months of loyalty members and baskets (about 110,000 transactions) from a seed; <span class="mono">js/store.js</span> runs today minute by minute from the same roster; <span class="mono">js/forecast.js</span> fits the revenue model in the browser; <span class="mono">js/grow.js</span> simulates the cultivator (eight flowering rooms, about 90 batches with yields, lab results and costs, and wholesale transfers) and <span class="mono">js/cultivation.js</span> draws its pages; <span class="mono">js/proc.js</span> simulates the processor (extraction, distillation and rosin runs, finished-goods batches, sales) and <span class="mono">js/processing.js</span> draws its pages. The register enforces the same limit check the simulated budtenders do.</p>
        <h3 class="mt2">What's simulated</h3><p class="small">${C.BRANDS.map((b) => `<b>${esc(b.name)}</b>: ${esc(b.story)}`).join(" ")} Shelf prices drift down about 7% a year and wholesale costs about 9%.</p></div></div>
      <div class="callout warn mt small">Rules change. Check the Maryland Cannabis Administration's current guidance and the Comptroller's tax alerts before relying on any number here; medical patients' limits are set by their certification and are not modelled.</div>`;
    return null;
  }

  /* ---------------------------------------------------------------------- overview & licences */
  function renderOverview(view) {
    const G = Grow.S;
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Bayleaf Cannabis Co. (fictional) · ${fmt.day(C.dateOf(C.TODAY))}</div><h1>Overview</h1><p>One owner, any mix of Maryland licences: a dispensary, a cultivator and a processor. Pick the licences this business holds; each one adds its own pages. A person or entity may own or control at most ${R.grow.ownership.grower} grower, ${R.grow.ownership.processor} processor and ${R.grow.ownership.dispensary} dispensary licences.</p></div></div>
      <div class="grid g3">${LIC_ALL.map(([k, l, n, d]) => `<button class="lic ${HAS(k) ? "on" : ""}" data-lic="${k}"><div class="row"><b>${l}</b><span class="spacer"></span>${chip(HAS(k) ? "held" : "not held", HAS(k) ? "ok" : "")}</div><div class="small muted mt">${n} (fictional) · ${d}</div></button>`).join("")}</div>
      <div class="grid g2 mt" id="ovK"></div>
      <div class="card mt"><h3>How the licences connect</h3><p class="small mt">The cultivator ships flower to its own dispensary and to unaffiliated buyers on seed-to-sale manifests. With the processor held, all of the grower's trim goes to Bayleaf Labs (and the lab buys the rest of what it needs from third-party growers); the lab sells carts, concentrates and edibles to dispensaries, and supplies its own store's house-brand gummies. With the dispensary held, Farms and Labs supply all of the store's Bayleaf Select. ${LIC.length > 1 ? `See the <a href="#/group">combined P&L</a> and the <a href="#/transfers">intercompany transfers</a>.` : "Hold two or more licences to see them combined."}</p></div>`;
    $$("[data-lic]").forEach((b) => b.onclick = () => { const k = b.dataset.lic, next = HAS(k) ? LIC.filter((x) => x !== k) : LIC.concat([k]); if (!next.length) { toast("Hold at least one licence."); return; } Lic.set(next); });
    const refresh = () => {
      const el = $("#ovK"); if (!el) return;
      let h = "";
      if (HAS("disp")) { const rev = S.sales.reduce((a, x) => a + x.sub, 0), cg = S.sales.reduce((a, x) => a + x.cogs, 0); h += `<div class="card"><div class="card-h"><h3>Dispensary · Bayleaf Wellness</h3><a href="#/register" class="small">Register →</a></div><div class="grid g3 mt" style="gap:8px">${kpi("Revenue today", fmt.usd(rev), `${S.sales.length} sales`)}${kpi("Gross margin", fmt.pct(rev ? 1 - cg / rev : NaN), "")}${kpi("Forecast today", fmt.usd(Forecast.predict(S.model, C.TODAY)), "")}</div></div>`; }
      if (HAS("grow")) { const rev = G.sales.reduce((a, x) => a + x.rev, 0), inF = Grow.FLOWER.map((r) => Grow.currentBatch(r)).filter(Boolean); h += `<div class="card"><div class="card-h"><h3>Cultivator · Bayleaf Farms</h3><a href="#/grow" class="small">Grow floor →</a></div><div class="grid g3 mt" style="gap:8px">${kpi("Wholesale today", fmt.usd(rev), `${G.manifests.length} manifests`)}${kpi("Plants in flower", fmt.n(inF.reduce((a, b) => a + b.plants, 0)), `${fmt.n(Grow.CANOPY)} sq ft canopy`)}${kpi("Alarms", G.fault.fixedAt == null && G.t >= G.fault.start ? "1" : "0", G.fault.fixedAt == null && G.t >= G.fault.start ? "Flower 5 humidity" : "none", G.fault.fixedAt == null && G.t >= G.fault.start ? "alert" : "")}</div></div>`; }
      if (HAS("proc")) { const P2 = Proc.S, rev = P2.sales.reduce((a, x) => a + x.rev, 0), holds = (P2.t >= P2.gummy.qc && !P2.gummy.decision ? 1 : 0) + (P2.t >= P2.alarm.at && P2.alarm.clearedAt == null ? 1 : 0); h += `<div class="card"><div class="card-h"><h3>Processor · Bayleaf Labs</h3><a href="#/lab" class="small">Production floor →</a></div><div class="grid g3 mt" style="gap:8px">${kpi("Wholesale today", fmt.usd(rev), `${P2.orders.length} manifests`)}${kpi("Distillate today", (P2.dist.g * P2.dist.yield * Math.max(0, Math.min(1, (P2.t - P2.dist.start) / (P2.dist.end - P2.dist.start))) / 1000).toFixed(2) + " kg", "")}${kpi("Holds & alarms", String(holds), holds ? "needs a decision" : "none", holds ? "alert" : "")}</div></div>`; }
      el.innerHTML = h;
    };
    refresh();
    return refresh;
  }
  const notHeld = (name) => (view) => { view.innerHTML = `<div class="card mt"><h3>${name} licence not held</h3><p class="small mt">Turn it on from the <a href="#/">Overview</a>.</p></div>`; return null; };
  const guard = (k, name, fn) => (HAS(k) ? fn : notHeld(name));

  const I = window.Insights;
  const CU = window.Cultivation, PRP = window.Processing, DN = "Dispensary", GN = "Cultivator", PN = "Processor";
  const nav = [{ label: "Business", items: [["#/", ICON.home, "Overview"], ["#/pnl", ICON.trend, "P&L & taxes"]].concat(LIC.length > 1 ? [["#/group", ICON.dollar, "Combined P&L"], ["#/transfers", ICON.truck, "Intercompany transfers"]] : []) }];
  if (HAS("disp")) nav.push({ label: "Dispensary", items: [["#/register", ICON.cart, "Register"], ["#/today", ICON.trend, "Today"], ["#/inventory", ICON.box, "Inventory", "nLow"], ["#/customers", ICON.users, "Customers"], ["#/brands", ICON.leaf, "Brands"], ["#/forecast", ICON.spark, "Forecast"], ["#/compliance", ICON.shield, "Counts & discrepancies", "nInv"]] });
  if (HAS("grow")) nav.push({ label: "Cultivator", items: [["#/grow", ICON.home, "Grow floor", "nGrow"], ["#/schedule", ICON.clock, "Schedule"], ["#/harvests", ICON.flask, "Harvests & testing"], ["#/wholesale", ICON.truck, "Wholesale & costs"], ["#/canopy", ICON.grid, "Canopy & compliance"]] });
  if (HAS("proc")) nav.push({ label: "Processor", items: [["#/lab", ICON.flask, "Production floor", "nLab"], ["#/runs", ICON.trend, "Runs & yields"], ["#/products", ICON.box, "Products & dosing"], ["#/labsales", ICON.truck, "Sales & compliance"]] });
  nav.push({ label: "Reference", items: [["#/rules", ICON.book, "Maryland rules & about"]] });
  const tour = [{ hash: "#/", sel: null, title: "A Maryland cannabis business, simulated", text: "Bayleaf Cannabis Co. is fictional, with 13 months of simulated history; Maryland's rules are real and cited. Choose which licences it holds here." }];
  if (HAS("disp")) tour.push({ hash: "#/register", sel: "#posSide", title: "Ring up a sale", text: "Scan a member's ID to see their history, add items, and watch the daily limit fill. Non-cannabis items don't count toward it and carry 6% sales tax." },
    { hash: "#/customers", sel: "#cuTable", title: "Customer history", text: "Every loyalty member's visits, spend, favorite brands and purchase-limit use." },
    { hash: "#/forecast", sel: "#fcChart", title: "Forecast revenue and COGS", text: "A model fit to the store's own history, with ranges, a backtest that reports its own misses, and levers for wholesale cost, price and mix." });
  if (HAS("grow")) tour.push({ hash: "#/grow", sel: "#gfMap", title: "The grow floor, live", text: "Every room's batch, lights and climate. Today Flower 3 comes down and Veg 2 flips into Flower 6; after 14:20, Flower 5's dehumidifier fails." },
    { hash: "#/schedule", sel: ".gantt", title: "Perpetual harvest", text: "Eight rooms staggered so one comes down about every week, with projected pounds and value." },
    { hash: "#/wholesale", sel: "#mfGo", title: "Wholesale", text: "Ship released flower or trim on a manifest; a single transfer to a dispensary is capped at 50 lb." });
  if (HAS("proc")) tour.push({ hash: "#/lab", sel: "#plMap", title: "The processor, live", text: "Trim to crude to distillate to carts and gummies. At noon the gummy batch tests over 10 mg a serving: rework it or destroy it." },
    { hash: "#/products", sel: "#dcOut", title: "Products & dosing", text: "Unit costs, margins and the 10 mg / 100 mg adult-use rule, with a dosing calculator." });
  tour.push({ hash: "#/pnl", sel: "#pnlT", title: "P&L and taxes", text: "Operating expenses, EBITDA and income tax, with and without Section 280E. Adult-use cannabis is still Schedule I, so the federal return deducts only cost of goods." });
  if (LIC.length > 1) tour.push({ hash: "#/group", sel: "#gpT", title: "The combined P&L", text: "Each entity's books, the intercompany sales taken out, and a transfer-price lever that shifts profit between entities but not for the group." });
  tour[tour.length - 1].text += " Thanks for the tour.";
  Kit.boot({
    prefix: "bwdo", title: "Cannabis Ops", sub: "Bayleaf Cannabis Co. (fictional)", synth: "Simulated business · Maryland rules",
    mark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/></svg>',
    nav, home: renderOverview,
    routes: { register: guard("disp", DN, renderPOS), today: guard("disp", DN, renderToday), sales: guard("disp", DN, renderToday), inventory: guard("disp", DN, renderInventory), customers: guard("disp", DN, I.renderCustomers), brands: guard("disp", DN, I.renderBrands), forecast: guard("disp", DN, I.renderForecast), compliance: guard("disp", DN, renderCompliance),
      pnl: Pnl.renderPnl, group: Group.renderGroup, transfers: Group.renderTransfers, lab: guard("proc", PN, PRP.renderLab), runs: guard("proc", PN, PRP.renderRuns), products: guard("proc", PN, PRP.renderProducts), labsales: guard("proc", PN, PRP.renderLabSales),
      grow: guard("grow", GN, CU.renderFloor), schedule: guard("grow", GN, CU.renderSchedule), harvests: guard("grow", GN, CU.renderHarvests), wholesale: guard("grow", GN, CU.renderWholesale), canopy: guard("grow", GN, CU.renderCanopy), rules: renderRules },
    crumbs: (s) => [{ label: { "": "Overview", register: "Register", today: "Today", sales: "Today", inventory: "Inventory", customers: "Customers", brands: "Brands", forecast: "Forecast", compliance: "Compliance", grow: "Grow floor", schedule: "Schedule", harvests: "Harvests & testing", wholesale: "Wholesale & costs", canopy: "Canopy & compliance", lab: "Production floor", runs: "Runs & yields", products: "Products & dosing", labsales: "Sales & compliance", pnl: "P&L & taxes", group: "Combined P&L", transfers: "Intercompany transfers", rules: "Maryland rules" }[s[0] || ""] }],
    foot: `A Stellar Grove prototype. Fictional business, brands, buyers and customers · Maryland's cannabis rules, cited on the Rules page. Not legal or tax advice.`,
    clock: { start: Store.START, perTick: 1, tickMs: 250, speeds: [[1, "Live", "4 simulated minutes per second"], [4, "×4", "16 simulated minutes per second"], [15, "×15", "1 simulated hour per second"]], steps: [[30, "+30m"], [60, "+1h"]], reset: () => { boot(); }, fmt: (d) => fmt.clock(d) },
    status: () => (HAS("grow") && Grow.S.fault.fixedAt == null && Grow.S.t >= Grow.S.fault.start) ? ["crit", "Grow alarm"] : (HAS("proc") && Proc.S.alarm.clearedAt == null && Proc.S.t >= Proc.S.alarm.at) ? ["crit", "Lab alarm"] : S.investigations.some((i) => i.status === "open") ? ["crit", "Investigation"] : ["ok", "Open"],
    badges: () => { const n = P.filter((p) => Store.stock(p) / Math.max(0.1, Store.velocity(p)) < 3).length; Kit.badge("nLow", n ? n + " low" : "", n ? "warn-dot" : ""); const o = S.investigations.filter((i) => i.status === "open").length; Kit.badge("nInv", o || "", o ? "badge" : ""); const g = Grow.S.fault.fixedAt == null && Grow.S.t >= Grow.S.fault.start; Kit.badge("nGrow", g ? "1" : "", g ? "badge" : ""); const PS = Proc.S, l = (PS.t >= PS.gummy.qc && !PS.gummy.decision ? 1 : 0) + (PS.t >= PS.alarm.at && PS.alarm.clearedAt == null ? 1 : 0); Kit.badge("nLab", l || "", l ? "badge" : ""); },
    share: { get: () => Object.assign(Store.share(), { g: Grow.share(), p: Proc.share(), lic: LIC }), set: (st) => { Store.restore(st); Grow.restore(st.g || { t: st.t, a: [] }, st.s, growOpts()); Proc.restore(st.p || { t: st.t, a: [] }, st.s, procOpts()); S.model = Forecast.fit(S.H, C.TODAY); } },
    tour,
  });
  Kit.Clock.now = () => Store.now();
  Kit.Clock.advance = function (min) { Store.advance(min); Grow.advance(min); Proc.advance(min); this.emit(); };
  Kit.refresh();
})();
