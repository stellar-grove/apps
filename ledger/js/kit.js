/* kit.js — Stellar Grove prototype kit (shared by the newer apps; copy identically, see memories/prototype-kit.md).
   Shell (sidebar, clock card, top bar, hash router, light/dark), a seeded RNG, formatting, components (KPI, chip,
   segmented control, drawer, modal, toast with undo), a theme-aware canvas chart engine (from the Command Center,
   plus draw-in animation and scatter points), count-ups, a simulation clock, share links and a guided tour.
   No framework, no CDN: every app works from file:// and from GitHub Pages. */
(function () {
  "use strict";
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sum = (a) => a.reduce((s, v) => s + v, 0);
  const mean = (a) => (a.length ? sum(a) / a.length : NaN);
  let PREFIX = "sgk-";
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, v); } catch (e) {} },
    json(k, d) { try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    put(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(PREFIX + k); } catch (e) {} },
  };
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  /* ---------- seeded random numbers (mulberry32), shared by sims so share links and checks reproduce */
  function RNG(seed) {
    let a = seed >>> 0;
    const r = {
      seed,
      u() { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; },
      range(lo, hi) { return lo + (hi - lo) * r.u(); },
      int(lo, hi) { return Math.floor(lo + (hi - lo + 1) * r.u()); },
      pick(arr) { return arr[Math.floor(r.u() * arr.length)]; },
      chance(p) { return r.u() < p; },
      normal(m = 0, s = 1) { let u = 0, v = 0; while (u === 0) u = r.u(); while (v === 0) v = r.u(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      exp(rate) { return -Math.log(1 - r.u()) / rate; },
      poisson(l) { if (l <= 0) return 0; if (l > 40) return Math.max(0, Math.round(r.normal(l, Math.sqrt(l)))); const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r.u(); } while (p > L); return k - 1; },
      weighted(items, w) { const t = sum(w); let x = r.u() * t; for (let i = 0; i < items.length; i++) { x -= w[i]; if (x <= 0) return items[i]; } return items[items.length - 1]; },
      shuffle(arr) { const a2 = arr.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(r.u() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; },
      state() { return a; }, restore(s) { a = s; },
    };
    return r;
  }

  /* ---------- formatting */
  const fmt = {
    n: (v, d = 0) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }),
    pct: (v, d = 0) => v == null || isNaN(v) ? "—" : (v * 100).toFixed(d) + "%",
    usd: (v, d = 0) => v == null || isNaN(v) ? "—" : (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }),
    big: (v) => {
      if (v == null || isNaN(v)) return "—";
      const a = Math.abs(v), s = v < 0 ? "−$" : "$";
      if (a >= 1e9) return s + (a / 1e9).toFixed(2) + "B";
      if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M";
      if (a >= 1e3) return s + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + "K";
      return s + a.toFixed(0);
    },
    signed: (v, d = 0) => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt.n(Math.abs(v), d),
    signedPct: (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + (Math.abs(v) * 100).toFixed(d) + "%",
    signedBig: (v) => (v > 0 ? "+" : "") + fmt.big(v),
    dur: (min) => min < 1 ? Math.round(min * 60) + "s" : min < 60 ? Math.floor(min) + "m " + String(Math.round((min % 1) * 60)).padStart(2, "0") + "s" : Math.floor(min / 60) + "h " + Math.round(min % 60) + "m",
    mmss: (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); },
    clock: (d) => d.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hour12: false }),
    clockS: (d) => d.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
    day: (d) => d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }),
    date: (d) => d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }),
    time: (d) => d.toLocaleString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }),
    ago: (min) => min < 1 ? "now" : min < 60 ? Math.round(min) + "m ago" : min < 2880 ? Math.round(min / 60) + "h ago" : Math.round(min / 1440) + "d ago",
  };

  /* ---------- icons (24px stroke) */
  const P = (d, extra = "") => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const ICON = {
    grid: P('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    map: P('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>'),
    dollar: P('<path d="M12 3v18M16.5 7.5c-.8-1.3-2.4-2-4.5-2-2.5 0-4 1.2-4 3s1.6 2.6 4 3.2 4.2 1.4 4.2 3.3-1.7 3.2-4.2 3.2c-2.2 0-3.9-.8-4.7-2.3"/>'),
    trend: P('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
    users: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3.3 3.9 2 4.5 4.5"/>'),
    user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
    book: P('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
    flask: P('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/>'),
    spark: P('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
    lock: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    key: P('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>'),
    box: P('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    alert: P('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
    clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    check: P('<path d="M5 12l5 5 9-10"/>'),
    x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
    gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    truck: P('<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
    fire: P('<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>'),
    ball: P('<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>'),
    home: P('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    wrench: P('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    chat: P('<path d="M4 5h16v11H8l-4 4z"/>'),
    leaf: P('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/>'),
    scan: P('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 12h10"/>'),
    route: P('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>'),
    snow: P('<path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1 19.1 4.9"/>'),
    dna: P('<path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12"/><path d="M8 7h8M8 17h8M9.5 12h5"/>'),
    plate: P('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="10" r="1.2"/><circle cx="16" cy="10" r="1.2"/><circle cx="8" cy="14" r="1.2"/><circle cx="12" cy="14" r="1.2"/><circle cx="16" cy="14" r="1.2"/>'),
    cart: P('<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.5 11h11l2-8H6.5"/>'),
    shield: P('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    play: P('<path d="M7 5v14l11-7z"/>'),
    sliders: P('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
  };

  /* ---------- components */
  function kpi(label, value, sub = "", cls = "", id = "") {
    return `<div class="card kpi ${cls}"${id ? ` id="${id}"` : ""}><div class="lab">${label}</div><div class="val">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`;
  }
  function bar(frac, color, extra = "") {
    const w = clamp(frac, 0, 1) * 100;
    return `<div class="bar-track ${extra}"><div class="bar-fill" style="width:${w.toFixed(1)}%;background:${color}"></div></div>`;
  }
  function chip(text, cls = "") { return `<span class="chip ${cls}">${text}</span>`; }
  function seg(id, options, value) {
    return `<div class="seg" id="${id}">${options.map(([v, l]) => `<button data-v="${esc(v)}" class="${String(v) === String(value) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  }
  function onSeg(id, fn) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $$("button", el).forEach((x) => x.classList.toggle("on", x === b));
      fn(b.dataset.v);
    });
  }
  function slider(id, label, min, max, step, value, f = (v) => v) {
    return `<label class="sl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"><b id="${id}V">${f(Number(value))}</b></label>`;
  }
  function onSlider(id, fn, f = (v) => v) {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", () => { const v = Number(el.value); const o = document.getElementById(id + "V"); if (o) o.textContent = f(v); fn(v); });
  }
  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const p = (sorted.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
  }
  function sparkSvg(values, { w = 110, h = 28, color = "var(--c1)", fill = true } = {}) {
    const v = values.filter((x) => isFinite(x)); if (v.length < 2) return "";
    const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
    const pts = values.map((y, i) => [(i / (values.length - 1)) * w, h - 2 - ((y - lo) / span) * (h - 4)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="spark">${fill ? `<path d="${d}L${w} ${h}L0 ${h}Z" fill="${color}" opacity=".12"/>` : ""}<path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`;
  }

  /* count-up: animate the number inside an element from its previous value */
  function countUp(el, to, f = (v) => fmt.n(v), ms = 650) {
    if (!el) return;
    const from = el._cv != null ? el._cv : 0;
    el._cv = to;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) { el.textContent = f(to); return; }
    const t0 = performance.now();
    cancelAnimationFrame(el._raf);
    const stepF = (t) => {
      const k = clamp((t - t0) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = f(from + (to - from) * e);
      if (k < 1) el._raf = requestAnimationFrame(stepF);
    };
    el._raf = requestAnimationFrame(stepF);
  }
  function flash(el, up) { if (!el) return; el.classList.remove("flash-up", "flash-down"); void el.offsetWidth; el.classList.add(up ? "flash-up" : "flash-down"); }
  function shake(el) { if (!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
  function pop(el) { if (!el) return; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }

  /* toast, optionally with an Undo button */
  let toastTimer = null;
  function toast(html, opts = {}) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.innerHTML = `<span>${html}</span>${opts.undo ? '<button class="undo">Undo</button>' : ""}`;
    if (opts.undo) t.querySelector(".undo").onclick = () => { opts.undo(); t.classList.remove("show"); };
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), opts.ms || (opts.undo ? 5000 : 3600));
  }

  /* drawer: slides in from the right; returns {el, close} */
  function drawer(head, body, foot = "", opts = {}) {
    closeDrawer(true);
    const back = document.createElement("div"); back.className = "drawer-back"; back.id = "drawerBack";
    const d = document.createElement("aside"); d.className = "drawer"; d.id = "drawer";
    if (opts.width) d.style.width = `min(${opts.width}px, 96vw)`;
    d.innerHTML = `<div class="drawer-h"><div style="flex:1;min-width:0">${head}</div><button class="icon-btn" id="drawerX" aria-label="Close">${ICON.x}</button></div><div class="drawer-b" id="drawerB">${body}</div>${foot ? `<div class="drawer-f" id="drawerF">${foot}</div>` : ""}`;
    document.body.append(back, d);
    requestAnimationFrame(() => { back.classList.add("show"); d.classList.add("show"); });
    back.onclick = () => closeDrawer(); d.querySelector("#drawerX").onclick = () => closeDrawer();
    if (opts.onClose) d._onClose = opts.onClose;
    return d;
  }
  function closeDrawer(instant) {
    const d = $("#drawer"), b = $("#drawerBack"); if (!d) return;
    if (d._onClose) d._onClose();
    if (instant) { d.remove(); b && b.remove(); return; }
    d.classList.remove("show"); b && b.classList.remove("show");
    setTimeout(() => { d.remove(); b && b.remove(); }, 280);
  }
  function modal(head, body, foot = "") {
    closeModal();
    const back = document.createElement("div"); back.className = "modal-back"; back.id = "modalBack";
    const m = document.createElement("div"); m.className = "modal"; m.id = "modal";
    m.innerHTML = `<div class="modal-h"><div style="flex:1">${head}</div><button class="icon-btn" id="modalX" aria-label="Close">${ICON.x}</button></div><div class="modal-b" id="modalB">${body}</div>${foot ? `<div class="modal-f" id="modalF">${foot}</div>` : ""}`;
    document.body.append(back, m);
    back.onclick = closeModal; m.querySelector("#modalX").onclick = closeModal;
    return m;
  }
  function closeModal() { ["modal", "modalBack"].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); }); }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); closeDrawer(); } });

  /* ---------- charts: the Command Center canvas engine + draw-in animation + scatter points */
  const charts = new Set();
  function destroyCharts() { charts.forEach((c) => c.destroy()); charts.clear(); }
  function chartTheme() {
    return { text: cssVar("--muted-fg"), fg: cssVar("--fg"), grid: cssVar("--grid"), border: cssVar("--border"), card: cssVar("--card"), font: getComputedStyle(document.body).fontFamily };
  }
  function col(c) { return c && c.startsWith("var(") ? cssVar(c.slice(4, -1)) : c; }
  function withAlpha(c, a) {
    c = col(c) || "#888";
    const h = c.replace("#", "");
    if (h.length !== 6 && h.length !== 3) return c;
    const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function niceTicks(min, max, n) {
    const span = max - min;
    if (!(span > 0) || !isFinite(span)) return [min];
    const raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / mag;
    const st = (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1) * mag;
    const out = [];
    for (let v = Math.ceil(min / st - 1e-9) * st; v <= max + st * 1e-9; v += st) out.push(+v.toPrecision(12));
    return out;
  }
  /* spec: { type: "line"|"bar"|"scatter", n, xLabel(i), xTicks, series:[{name,y,color,width,dash,area,step,dots}],
     points:[{x,y,color,r}] (scatter, numeric x with xMin/xMax), xFmt, xLog, bands, hlines, vlines, yMin, yMax, yFmt,
     bars:{labels,values,colors}, horizontal, stacked:[{name,y,color}] (stacked bars), legend, animate (default true) } */
  class CanvasChart {
    constructor(canvas, spec) {
      this.c = canvas; this.spec = spec; this.hover = null; this.prog = spec.animate === false || matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0;
      this.onMove = (e) => { const r = this.c.getBoundingClientRect(); this.hover = { x: e.clientX - r.left, y: e.clientY - r.top }; this.draw(); };
      this.onLeave = () => { this.hover = null; this.draw(); };
      this.onClick = () => { if (this.spec.onClick && this.hi != null) this.spec.onClick(this.hi); };
      canvas.addEventListener("mousemove", this.onMove); canvas.addEventListener("mouseleave", this.onLeave); canvas.addEventListener("click", this.onClick);
      this.ro = window.ResizeObserver ? new ResizeObserver(() => this.draw()) : null;
      if (this.ro) this.ro.observe(canvas.parentElement || canvas);
      charts.add(this);
      if (this.prog < 1) { const t0 = performance.now(); const tick = (t) => { this.prog = clamp((t - t0) / 700, 0, 1); this.draw(); if (this.prog < 1 && !this.dead) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
      this.draw();
    }
    update(spec) { this.spec = Object.assign(this.spec, spec); this.draw(); }
    destroy() { this.dead = true; this.c.removeEventListener("mousemove", this.onMove); this.c.removeEventListener("mouseleave", this.onLeave); this.c.removeEventListener("click", this.onClick); if (this.ro) this.ro.disconnect(); }
    draw() {
      const s = this.spec, c = this.c; if (!c.parentElement) return;
      const box = c.parentElement.getBoundingClientRect();
      const W = Math.max(50, box.width), H = Math.max(50, box.height), dpr = window.devicePixelRatio || 1;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + "px"; c.style.height = H + "px"; }
      const ctx = c.getContext("2d"), T = chartTheme(), ease = 1 - Math.pow(1 - this.prog, 3);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.font = `11px ${T.font}`;
      if (s.type === "bar" && s.horizontal) return this.drawHBar(ctx, W, H, T, ease);
      if (s.type === "scatter") return this.drawScatter(ctx, W, H, T, ease);
      const n = s.n || (s.bars ? s.bars.values.length : s.stacked ? s.stacked[0].y.length : (s.series && s.series[0] ? s.series[0].y.length : 0));
      if (!n) return;
      let lo = s.yMin, hi = s.yMax;
      if (lo == null || hi == null) {
        let a = Infinity, b = -Infinity;
        const scan = (arr) => { for (const v of arr) if (isFinite(v)) { if (v < a) a = v; if (v > b) b = v; } };
        (s.series || []).forEach((x) => scan(x.y)); (s.bands || []).forEach((x) => { scan(x.lo); scan(x.hi); });
        (s.hlines || []).forEach((x) => scan([x.y])); if (s.bars) scan(s.bars.values.concat([0]));
        if (s.stacked) { const tot = s.stacked[0].y.map((_, i) => sum(s.stacked.map((q) => q.y[i] || 0))); scan(tot.concat([0])); }
        if (!isFinite(a)) { a = 0; b = 1; } if (a === b) { a -= 1; b += 1; }
        const pad = (b - a) * 0.08;
        if (lo == null) lo = s.zero || s.bars || s.stacked ? Math.min(0, a) : a - pad;
        if (hi == null) hi = b + pad;
      }
      const ticks = niceTicks(lo, hi, s.yTicks || 4), yFmt = s.yFmt || ((v) => fmt.n(v, Math.abs(hi - lo) < 5 ? 1 : 0));
      let lw = 0; ticks.forEach((t) => { lw = Math.max(lw, ctx.measureText(yFmt(t)).width); });
      const named = (s.series || []).concat(s.stacked || []).filter((x) => x.name);
      const legendH = s.legend !== false && named.length ? 18 : 0;
      const L = { l: lw + 12, r: W - 10, t: 8 + legendH, b: H - (s.noX ? 6 : 22) }; this.L = L;
      const isBar = s.type === "bar";
      const X = isBar ? (i) => L.l + (i + 0.5) * (L.r - L.l) / n : (i) => L.l + (n <= 1 ? 0 : i * (L.r - L.l) / (n - 1));
      const Y = (v) => L.b - (v - lo) / (hi - lo) * (L.b - L.t);
      ctx.strokeStyle = T.grid; ctx.fillStyle = T.text; ctx.lineWidth = 1; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ticks.forEach((t) => { if (t < lo - 1e-9 || t > hi + 1e-9) return; const y = Math.round(Y(t)) + .5; ctx.beginPath(); ctx.moveTo(L.l, y); ctx.lineTo(L.r, y); ctx.stroke(); ctx.fillText(yFmt(t), L.l - 6, y); });
      if (!s.noX && s.xLabel) {
        ctx.textAlign = "center"; ctx.textBaseline = "top";
        const xt = s.xTicks || niceTicks(0, n - 1, Math.min(8, Math.floor((L.r - L.l) / 70))).filter((v) => Number.isInteger(v));
        xt.forEach((i) => { if (i >= 0 && i < n) ctx.fillText(s.xLabel(i), X(i), L.b + 6); });
      }
      (s.xbands || []).forEach((b) => { ctx.fillStyle = withAlpha(b.color || "var(--muted-fg)", b.alpha || .08); ctx.fillRect(X(b.from), L.t, X(b.to) - X(b.from), L.b - L.t); });
      // clip the data layer for the draw-in wipe
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, L.l + (L.r - L.l) * ease + 2, H); ctx.clip();
      (s.vlines || []).forEach((v) => {
        ctx.strokeStyle = col(v.color) || T.text; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(v.x), L.t); ctx.lineTo(X(v.x), L.b); ctx.stroke(); ctx.setLineDash([]);
        if (v.label) { ctx.fillStyle = col(v.color) || T.text; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(v.label, X(v.x) + 4, L.t); }
      });
      (s.bands || []).forEach((b) => {
        ctx.fillStyle = withAlpha(b.color, b.alpha || .16); ctx.beginPath();
        for (let i = 0; i < n; i++) ctx.lineTo(X(i), Y(b.hi[i]));
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y(b.lo[i]));
        ctx.closePath(); ctx.fill();
      });
      const bw = Math.max(2, (L.r - L.l) / n * .66);
      if (isBar && s.bars) s.bars.values.forEach((v, i) => {
        ctx.fillStyle = col((s.bars.colors && s.bars.colors[i]) || s.bars.color || "var(--c1)");
        const y0 = Y(Math.max(lo, 0)), y1 = Y(v * (s.animate === false ? 1 : ease) + 0);
        ctx.fillRect(X(i) - bw / 2, Math.min(y0, y1), bw, Math.abs(y1 - y0));
      });
      if (isBar && s.stacked) for (let i = 0; i < n; i++) {
        let acc = 0;
        s.stacked.forEach((q) => { const v = (q.y[i] || 0) * ease; ctx.fillStyle = col(q.color); ctx.fillRect(X(i) - bw / 2, Y(acc + v), bw, Y(acc) - Y(acc + v)); acc += v; });
      }
      (s.hlines || []).forEach((h) => {
        ctx.strokeStyle = col(h.color) || T.text; ctx.setLineDash(h.solid ? [] : [5, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(L.l, Y(h.y)); ctx.lineTo(L.r, Y(h.y)); ctx.stroke(); ctx.setLineDash([]);
        if (h.label) { ctx.fillStyle = col(h.color) || T.text; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(h.label, L.r, Y(h.y) - 2); }
      });
      (s.series || []).forEach((sr) => {
        const color = col(sr.color || "var(--c1)");
        if (sr.area) { ctx.fillStyle = withAlpha(color, .14); ctx.beginPath(); ctx.moveTo(X(0), Y(Math.max(lo, 0))); sr.y.forEach((v, i) => ctx.lineTo(X(i), Y(isFinite(v) ? v : 0))); ctx.lineTo(X(sr.y.length - 1), Y(Math.max(lo, 0))); ctx.fill(); }
        if (sr.width !== 0) {
          ctx.strokeStyle = color; ctx.lineWidth = sr.width || 2; ctx.setLineDash(sr.dash ? [5, 4] : []); ctx.lineJoin = "round";
          ctx.beginPath(); let pen = false;
          sr.y.forEach((v, i) => { if (!isFinite(v)) { pen = false; return; } if (sr.step && pen) ctx.lineTo(X(i), Y(sr.y[i - 1])); pen ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); pen = true; });
          ctx.stroke(); ctx.setLineDash([]);
        }
        if (sr.dots) { ctx.fillStyle = color; sr.y.forEach((v, i) => { if (isFinite(v) && (sr.dots === true || sr.dots[i])) { ctx.beginPath(); ctx.arc(X(i), Y(v), 3, 0, 7); ctx.fill(); } }); }
      });
      ctx.restore();
      if (legendH) {
        let x = L.l; ctx.textAlign = "left"; ctx.textBaseline = "middle";
        named.forEach((sr) => { ctx.fillStyle = col(sr.color || "var(--c1)"); ctx.fillRect(x, 7, 12, sr.stackLegend || s.stacked ? 8 : 3); ctx.fillStyle = T.text; ctx.fillText(sr.name, x + 16, 9); x += 26 + ctx.measureText(sr.name).width; });
      }
      this.hi = null;
      if (this.hover && this.hover.x >= L.l && this.hover.x <= L.r && this.hover.y >= L.t - 4 && this.hover.y <= L.b + 4) {
        let i = isBar ? Math.floor((this.hover.x - L.l) / ((L.r - L.l) / n)) : Math.round((this.hover.x - L.l) / ((L.r - L.l) / Math.max(n - 1, 1)));
        i = clamp(i, 0, n - 1); this.hi = i;
        ctx.strokeStyle = T.border; ctx.beginPath(); ctx.moveTo(X(i), L.t); ctx.lineTo(X(i), L.b); ctx.stroke();
        const lines = [];
        if (s.xLabel) lines.push([s.xLabel(i, true), null]);
        (s.series || []).forEach((sr) => { if (isFinite(sr.y[i]) && !sr.noHover) lines.push([(sr.name || "Value") + ": " + yFmt(sr.y[i], true), col(sr.color || "var(--c1)")]); });
        (s.stacked || []).forEach((q) => lines.push([q.name + ": " + yFmt(q.y[i], true), col(q.color)]));
        (s.bands || []).forEach((b) => { if (b.name) lines.push([b.name + ": " + yFmt(b.lo[i], true) + "–" + yFmt(b.hi[i], true), col(b.color)]); });
        if (s.bars) lines.push([(s.bars.name || "Value") + ": " + yFmt(s.bars.values[i], true), col((s.bars.colors && s.bars.colors[i]) || s.bars.color || "var(--c1)")]);
        if (s.hoverExtra) s.hoverExtra(i).forEach((l) => lines.push([l, null]));
        this.tooltip(ctx, lines, X(i), L, W, T);
      }
    }
    drawScatter(ctx, W, H, T, ease) {
      const s = this.spec, pts = s.points || [];
      const xs = pts.map((p) => p.x).concat((s.curves || []).flatMap((c) => c.x));
      const ys = pts.map((p) => p.y).concat((s.curves || []).flatMap((c) => c.y));
      const tx = s.xLog ? (v) => Math.log10(v) : (v) => v;
      let xlo = s.xMin != null ? tx(s.xMin) : Math.min(...xs.map(tx)), xhi = s.xMax != null ? tx(s.xMax) : Math.max(...xs.map(tx));
      let lo = s.yMin != null ? s.yMin : Math.min(...ys), hi = s.yMax != null ? s.yMax : Math.max(...ys);
      if (!isFinite(xlo)) { xlo = 0; xhi = 1; } if (!isFinite(lo)) { lo = 0; hi = 1; }
      if (s.yMin == null) { const p = (hi - lo) * .08 || 1; lo -= p; hi += p; }
      const yt = niceTicks(lo, hi, 4), yFmt = s.yFmt || ((v) => fmt.n(v, Math.abs(hi - lo) < 5 ? 2 : 0)), xFmt = s.xFmt || ((v) => fmt.n(v, 2));
      let lw = 0; yt.forEach((t) => { lw = Math.max(lw, ctx.measureText(yFmt(t)).width); });
      const named = (s.curves || []).filter((c) => c.name).concat((s.groups || []));
      const legendH = named.length ? 18 : 0;
      const L = { l: lw + 12, r: W - 10, t: 8 + legendH, b: H - 22 };
      const X = (v) => L.l + (tx(v) - xlo) / ((xhi - xlo) || 1) * (L.r - L.l), Y = (v) => L.b - (v - lo) / ((hi - lo) || 1) * (L.b - L.t);
      ctx.strokeStyle = T.grid; ctx.fillStyle = T.text; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      yt.forEach((t) => { if (t < lo || t > hi) return; const y = Math.round(Y(t)) + .5; ctx.beginPath(); ctx.moveTo(L.l, y); ctx.lineTo(L.r, y); ctx.stroke(); ctx.fillText(yFmt(t), L.l - 6, y); });
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      const xt = s.xLog ? niceTicks(xlo, xhi, 6).filter((v) => Number.isInteger(v)).map((v) => Math.pow(10, v)) : niceTicks(xlo, xhi, 6);
      xt.forEach((v) => { const x = X(v); if (x >= L.l - 1 && x <= L.r + 1) ctx.fillText(xFmt(v), x, L.b + 6); });
      (s.hlines || []).forEach((h) => { ctx.strokeStyle = col(h.color) || T.text; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(L.l, Y(h.y)); ctx.lineTo(L.r, Y(h.y)); ctx.stroke(); ctx.setLineDash([]); if (h.label) { ctx.fillStyle = col(h.color) || T.text; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(h.label, L.r, Y(h.y) - 2); } });
      (s.vlines || []).forEach((v) => { ctx.strokeStyle = col(v.color) || T.text; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(v.x), L.t); ctx.lineTo(X(v.x), L.b); ctx.stroke(); ctx.setLineDash([]); if (v.label) { ctx.fillStyle = col(v.color) || T.text; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(v.label, X(v.x) + 4, L.t); } });
      pts.forEach((p, k) => { if (k / pts.length > ease + .02) return; ctx.fillStyle = col(p.color || "var(--c1)"); ctx.globalAlpha = p.alpha || .85; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r || 3.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, L.l + (L.r - L.l) * ease + 2, H); ctx.clip();
      (s.curves || []).forEach((cv) => { ctx.strokeStyle = col(cv.color || "var(--c2)"); ctx.lineWidth = cv.width || 2; ctx.setLineDash(cv.dash ? [5, 4] : []); ctx.beginPath(); cv.x.forEach((x, i) => { const px = X(x), py = Y(cv.y[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); ctx.setLineDash([]); });
      ctx.restore();
      if (legendH) { let x = L.l; ctx.textAlign = "left"; ctx.textBaseline = "middle"; named.forEach((sr) => { ctx.fillStyle = col(sr.color); ctx.fillRect(x, 7, 12, sr.name && sr.x ? 3 : 8); ctx.fillStyle = T.text; ctx.fillText(sr.name, x + 16, 9); x += 26 + ctx.measureText(sr.name).width; }); }
      if (this.hover && s.hoverPoint !== false) {
        let best = null, bd = 400;
        pts.forEach((p) => { const d = (X(p.x) - this.hover.x) ** 2 + (Y(p.y) - this.hover.y) ** 2; if (d < bd) { bd = d; best = p; } });
        if (best) { ctx.strokeStyle = T.fg; ctx.beginPath(); ctx.arc(X(best.x), Y(best.y), (best.r || 3.5) + 3, 0, 7); ctx.stroke(); this.tooltip(ctx, [[best.label || (xFmt(best.x) + ", " + yFmt(best.y)), null]].concat((best.extra || []).map((l) => [l, null])), X(best.x), L, W, T); }
      }
    }
    tooltip(ctx, lines, x, L, W, T) {
      ctx.font = `11px ${T.font}`;
      let w = 0; lines.forEach(([t]) => { w = Math.max(w, ctx.measureText(t).width); });
      w += 20; const h = lines.length * 16 + 10;
      let bx = x + 10; if (bx + w > W - 4) bx = x - w - 10;
      const by = L.t + 4;
      ctx.fillStyle = T.card; ctx.strokeStyle = T.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 6) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
      lines.forEach(([t, c], k) => {
        ctx.fillStyle = c || T.fg; ctx.font = (k === 0 ? "600 " : "") + `11px ${T.font}`;
        if (c) { ctx.fillRect(bx + 8, by + 12 + k * 16, 6, 6); ctx.fillStyle = T.fg; }
        ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(t, bx + (c ? 18 : 8), by + 15 + k * 16);
      });
    }
    drawHBar(ctx, W, H, T, ease) {
      const s = this.spec, b = s.bars, n = b.values.length;
      let lw = 0; b.labels.forEach((l) => { lw = Math.max(lw, ctx.measureText(l).width); });
      const L = { l: lw + 12, r: W - 64, t: 4, b: H - 4 }, rowH = (L.b - L.t) / n;
      const mn = Math.min(0, ...b.values), mx = Math.max(0, ...b.values, s.xMax || 0);
      const X = (v) => L.l + (v - mn) / ((mx - mn) || 1) * (L.r - L.l);
      const f = s.yFmt || ((v) => fmt.n(v));
      b.values.forEach((v, i) => {
        const y = L.t + i * rowH + rowH * .18, h = rowH * .64, ve = v * ease;
        ctx.fillStyle = T.text; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(b.labels[i], L.l - 6, y + h / 2);
        ctx.fillStyle = col((b.colors && b.colors[i]) || b.color || "var(--c1)");
        ctx.fillRect(Math.min(X(0), X(ve)), y, Math.abs(X(ve) - X(0)), h);
        ctx.fillStyle = T.fg; ctx.textAlign = "left"; ctx.fillText(f(v), Math.max(X(0), X(ve)) + 6, y + h / 2);
      });
      if (mn < 0) { ctx.strokeStyle = T.border; ctx.beginPath(); ctx.moveTo(X(0), L.t); ctx.lineTo(X(0), L.b); ctx.stroke(); }
    }
  }
  function chart(id, spec) { const c = document.getElementById(id); return c ? new CanvasChart(c, spec) : null; }
  function canvasBox(id, cls = "") { return `<div class="chart-box ${cls}"><canvas id="${id}"></canvas></div>`; }

  /* ---------- simulation clock: t counts simulated minutes from `start`. The app supplies step(dtMin) */
  const Clock = {
    t: 0, start: new Date(Date.UTC(2026, 10, 30, 8)), playing: false, speed: 1, speeds: [], tickMs: 250, perTick: 1,
    stepFn: null, listeners: [], timer: null,
    init(cfg) {
      Object.assign(this, { start: cfg.start, speeds: cfg.speeds, speed: cfg.speeds[cfg.defaultSpeed || 0][0], perTick: cfg.perTick || 1, tickMs: cfg.tickMs || 250, stepFn: cfg.step });
    },
    now() { return new Date(this.start.getTime() + this.t * 60000); },
    on(fn) { this.listeners.push(fn); },
    emit() { this.listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); },
    advance(min) {
      // advance in sub-steps no bigger than perTick minutes so the model stays stable at high speed
      let left = min;
      while (left > 1e-9) { const d = Math.min(this.perTick, left); this.t += d; if (this.stepFn) this.stepFn(d); left -= d; }
      this.emit();
    },
    play() { if (this.playing) return; this.playing = true; this.timer = setInterval(() => this.advance(this.speed * this.perTick), this.tickMs); this.emit(); },
    pause() { this.playing = false; clearInterval(this.timer); this.emit(); },
    setSpeed(v) { this.speed = v; },
  };

  /* ---------- guided tour */
  const Tour = {
    i: 0, on: false, steps: [], endLink: null,
    start() { this.on = true; this.i = 0; this.steps.forEach((s) => { s.done = false; }); this.show(); },
    stop() { this.on = false; ["tourCard", "tourShade"].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); }); store.set("toured", "1"); },
    go(d) { this.i = clamp(this.i + d, 0, this.steps.length - 1); this.show(); },
    show() {
      const s = this.steps[this.i];
      if (location.hash !== s.hash) location.hash = s.hash;
      setTimeout(() => { if (s.act && !s.done) { s.done = true; s.act(); } setTimeout(() => this.place(s), s.wait || 350); }, 120);
    },
    place(s) {
      if (!this.on) return;
      let shade = $("#tourShade"), card = $("#tourCard");
      if (!shade) { shade = document.createElement("div"); shade.id = "tourShade"; document.body.appendChild(shade); }
      if (!card) { card = document.createElement("div"); card.id = "tourCard"; document.body.appendChild(card); }
      const el = s.sel ? document.querySelector(s.sel) : null;
      if (el) el.scrollIntoView({ block: "center" });
      const r = el ? el.getBoundingClientRect() : null;
      if (r) { const pad = 8; Object.assign(shade.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" }); shade.className = "spot"; }
      else shade.className = "full";
      const last = this.i === this.steps.length - 1;
      card.innerHTML = `<div class="tour-step">${this.i + 1} / ${this.steps.length}</div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
        <div class="row"><button class="btn small" id="tourSkip">${last ? "Close" : "Skip tour"}</button><span class="spacer"></span>
        ${this.i ? '<button class="btn small" id="tourBack">Back</button>' : ""}${!last ? '<button class="btn small primary" id="tourNext">Next</button>' : this.endLink ? `<a class="btn small primary" href="${this.endLink[0]}" target="_blank" rel="noopener">${esc(this.endLink[1])}</a>` : '<button class="btn small primary" id="tourSkip2">Done</button>'}</div>`;
      const W = 360, vw = window.innerWidth, vh = window.innerHeight;
      let x, y;
      if (!r) { x = (vw - W) / 2; y = vh * .28; }
      else if (r.right + W + 24 < vw) { x = r.right + 18; y = clamp(r.top, 16, vh - 260); }
      else if (r.bottom + 230 < vh) { x = clamp(r.left, 16, vw - W - 16); y = r.bottom + 16; }
      else if (r.left - W - 24 > 0) { x = r.left - W - 18; y = clamp(r.top, 16, vh - 260); }
      else { x = clamp(r.left, 16, vw - W - 16); y = Math.max(16, r.top - 250); }
      Object.assign(card.style, { left: x + "px", top: y + "px", width: Math.min(W, vw - 32) + "px" });
      card.querySelector("#tourSkip").onclick = () => this.stop();
      const n = card.querySelector("#tourNext"), b = card.querySelector("#tourBack"), d2 = card.querySelector("#tourSkip2");
      if (n) n.onclick = () => this.go(1); if (b) b.onclick = () => this.go(-1); if (d2) d2.onclick = () => this.stop();
    },
  };
  document.addEventListener("keydown", (e) => { if (!Tour.on) return; if (e.key === "Escape") Tour.stop(); if (e.key === "ArrowRight") Tour.go(1); if (e.key === "ArrowLeft") Tour.go(-1); });
  window.addEventListener("resize", () => { if (Tour.on) Tour.place(Tour.steps[Tour.i]); });

  /* ---------- shell + router.
     cfg: { prefix, title, sub, mark (svg), nav: [{label, items: [[hash, icon, label, badgeId?]]}], routes: {first-seg: fn(view, seg) -> refresh?},
            home: fn, crumbs: fn(seg) -> [{label, href}], clock: {start, speeds, perTick, step, fmt}, foot, synth, status: fn() -> [cls, text],
            badges: fn(), share: {get, set}, tour: [...], tourEnd: [url, label], onBoot, keys: {key: fn} } */
  let CFG = null, REFRESH = null;
  function buildShell(cfg) {
    const clockHtml = cfg.clock ? `<div class="clock-card" id="clockCard"><div class="clock-top"><span class="live-dot" id="liveDot"></span><span id="clockDate"></span><span class="status-pill ok" id="statusPill">Normal</span></div>
      <div class="clock-time" id="clockTime">--:--</div>
      <div class="clock-ctl"><button class="icon-btn play" id="playBtn" aria-label="Play">▶</button>${(cfg.clock.steps || []).map(([m, l], k) => `<button class="icon-btn" data-step="${m}" title="Advance ${esc(l)}">${esc(l)}</button>`).join("")}<button class="icon-btn" id="resetBtn" title="Restart the simulation">↺</button></div>
      <div class="seg speed" id="speedSeg"></div></div>` : "";
    document.body.innerHTML = `<div class="shell"><aside class="sidebar" id="sidebar">
      <div class="brand"><div class="brand-mark" aria-hidden="true">${cfg.mark || ICON.spark}</div><div><div class="brand-name">${esc(cfg.title)}</div><div class="brand-sub">${esc(cfg.sub)}</div></div></div>
      ${clockHtml}
      ${cfg.nav.map((g, k) => `<div><div class="nav-label">${esc(g.label)}</div><nav class="nav" id="nav${k}">${g.items.map(([h, i, l, n]) => `<a href="${h}" data-nav="${h}">${i}<span>${esc(l)}</span>${n ? `<span class="n" id="${n}"></span>` : ""}</a>`).join("")}</nav></div>`).join("")}
      <div class="sidebar-foot">${cfg.foot || ""}<br><a href="https://apps.stellargrove.com/">More prototypes →</a></div>
    </aside><div class="main"><header class="topbar"><button class="icon-btn menu-btn" id="menuBtn" aria-label="Open navigation">☰</button><div class="crumbs" id="crumbs"></div><div class="spacer"></div>
      ${cfg.tour ? '<button class="btn small tour-btn" id="tourBtn">Take the tour</button>' : ""}${cfg.share ? '<button class="btn small" id="shareBtn" title="Copy a link to this exact moment">Share</button>' : ""}
      <span class="badge-synth">${esc(cfg.synth || "Simulated · fictional business")}</span>
      <button class="icon-btn" id="themeBtn" aria-label="Toggle light and dark mode" title="Light / dark">◐</button></header>
      <main class="content" id="view"></main></div></div>`;
  }
  function markNav() {
    const path = (location.hash || "#/").split("?")[0];
    $$(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === path || (a.dataset.nav !== "#/" && path.startsWith(a.dataset.nav + "/"))));
  }
  function setCrumbs(parts) {
    $("#crumbs").innerHTML = parts.map((p, i) => i === parts.length - 1 ? `<b>${esc(p.label)}</b>` : `<a href="${p.href}" style="color:inherit">${esc(p.label)}</a><span>/</span>`).join(" ");
  }
  function route() {
    destroyCharts(); closeDrawer(true);
    document.body.classList.remove("nav-open");
    const view = $("#view");
    const [path] = (location.hash || "#/").slice(1).split("?");
    const seg = path.split("/").filter(Boolean);
    view.classList.remove("fade-in"); void view.offsetWidth; view.classList.add("fade-in");
    REFRESH = null;
    try {
      const fn = seg.length ? CFG.routes[seg[0]] : CFG.home;
      if (!fn) view.innerHTML = '<div class="empty">Page not found. <a href="#/">Back to the start</a></div>';
      else REFRESH = fn(view, seg) || null;
      setCrumbs(CFG.crumbs ? CFG.crumbs(seg) : [{ label: CFG.title }]);
    } catch (err) {
      console.error(err);
      view.innerHTML = `<div class="card empty">Something went wrong rendering this page.<div class="mono mt">${esc(err.message)}</div></div>`;
    }
    markNav(); chrome(); window.scrollTo(0, 0);
  }
  function chrome() {
    if (CFG.clock) {
      const now = Clock.now();
      $("#clockDate").textContent = CFG.clock.dateFmt ? CFG.clock.dateFmt(now) : fmt.day(now);
      $("#clockTime").textContent = CFG.clock.fmt ? CFG.clock.fmt(now) : fmt.clock(now);
      $("#playBtn").innerHTML = Clock.playing ? "❚❚" : "▶";
      $("#playBtn").classList.toggle("on", Clock.playing);
      $("#liveDot").classList.toggle("on", Clock.playing);
    }
    if (CFG.status) { const [c, t] = CFG.status(); const p = $("#statusPill"); if (p) { p.className = "status-pill " + c; p.textContent = t; } }
    if (CFG.badges) { try { CFG.badges(); } catch (e) { console.error(e); } }
  }
  function badge(id, text, cls = "") { const el = document.getElementById(id); if (!el) return; el.textContent = text ?? ""; el.className = "n " + cls; }
  function shareUrl() {
    const s = btoa(unescape(encodeURIComponent(JSON.stringify(CFG.share.get())))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return location.href.split("#")[0] + (location.hash.split("?")[0] || "#/") + "?s=" + s;
  }
  function readShare() {
    const m = (location.hash || "").match(/[?&]s=([^&]+)/); if (!m) return null;
    try { return JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))))); } catch (e) { return null; }
  }
  function refresh() { if (REFRESH) { try { REFRESH(); } catch (e) { console.error(e); } } chrome(); }

  function boot(cfg) {
    CFG = cfg; PREFIX = (cfg.prefix || "sgk") + "-";
    wireConnectors(cfg);
    try { const t = localStorage.getItem(PREFIX + "theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
    buildShell(cfg);
    if (cfg.clock) {
      Clock.init(cfg.clock);
      $("#speedSeg").innerHTML = cfg.clock.speeds.map(([v, l, tip]) => `<button data-v="${v}" class="${Clock.speed === v ? "on" : ""}" title="${esc(tip || "")}">${l}</button>`).join("");
      onSeg("speedSeg", (v) => Clock.setSpeed(Number(v)));
      $("#playBtn").addEventListener("click", () => (Clock.playing ? Clock.pause() : Clock.play()));
      $$("[data-step]").forEach((b) => b.addEventListener("click", () => Clock.advance(Number(b.dataset.step))));
      $("#resetBtn").addEventListener("click", () => { Clock.pause(); Clock.t = 0; if (cfg.clock.reset) cfg.clock.reset(); route(); });
      Clock.on(refresh);
    }
    if (cfg.onBoot) cfg.onBoot();
    const shared = cfg.share ? readShare() : null;
    if (shared) { try { cfg.share.set(shared); } catch (e) { console.error(e); } history.replaceState(null, "", location.href.replace(/[?&]s=[^&]+/, "")); }
    $("#themeBtn").addEventListener("click", () => {
      const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.dataset.theme = dark ? "light" : "dark"; store.set("theme", document.documentElement.dataset.theme); route();
    });
    if (cfg.share) $("#shareBtn").addEventListener("click", () => {
      const url = shareUrl();
      const done = () => toast("Link copied: it rebuilds this exact moment from the seed.");
      const fallback = () => toast(`<input class="input" value="${esc(url)}" onclick="this.select()" style="width:100%">`, { ms: 9000 });
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback); else fallback();
    });
    if (cfg.tour) {
      Tour.steps = cfg.tour; Tour.endLink = cfg.tourEnd || null;
      $("#tourBtn").addEventListener("click", () => Tour.start());
      if (!shared && store.get("toured", "0") !== "1") setTimeout(() => toast(`New here? <a href="#" id="toastTour">Take the 90-second tour →</a>`, { ms: 7000 }), 900);
      document.addEventListener("click", (e) => { if (e.target.id === "toastTour") { e.preventDefault(); $("#toast").classList.remove("show"); Tour.start(); } });
    }
    $("#menuBtn").addEventListener("click", () => document.body.classList.toggle("nav-open"));
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (!document.documentElement.dataset.theme) route(); });
    document.addEventListener("keydown", (e) => {
      if (e.target.matches("input, textarea, select")) return;
      if (cfg.clock && e.code === "Space") { e.preventDefault(); Clock.playing ? Clock.pause() : Clock.play(); }
      if (cfg.clock && e.key === "n") Clock.advance((cfg.clock.steps && cfg.clock.steps[0][0]) || cfg.clock.perTick);
      if (cfg.keys && cfg.keys[e.key]) cfg.keys[e.key](e);
    });
    window.addEventListener("hashchange", route);
    route();
    if (cfg.autoplay && !shared) setTimeout(() => Clock.play(), 400);
  }


  /* ---------------------------------------------------------------- data connectors (simulated integrations)
     An app opts in by defining window.CONNECTORS = { intro, hub, list: [{ id, name, system, category, direction:
     "in"|"out"|"both", every (minutes), rate: [lo, hi] records per sync, unit, entities: [...], fields: [[source,
     target, note?]], sample: {...}, note, fail: { after (minutes), message, fix } }] }. Kit.boot then adds a
     "Data connectors" page and nav item. Syncs follow the app's clock; nothing connects to a real system. */
  const Connectors = {
    st: null, t0: null, log: [], seq: 0,
    cfg() { return window.CONNECTORS; },
    reset() { this.st = null; this.log = []; },
    init(now) {
      const cfg = this.cfg(); this.t0 = now; this.log = [];
      this.st = cfg.list.map((c, i) => {
        const r = RNG(1000 + i * 77), mid = (c.rate[0] + c.rate[1]) / 2, dayMin = (now - new Date(now).setHours(0, 0, 0, 0)) / 60000;
        return { c, rng: r, status: "ok", paused: false, last: now - r.range(0.1, 0.9) * c.every * 60000, hist: Array.from({ length: 12 }, () => Math.round(r.range(c.rate[0], c.rate[1]))),
          today: Math.round(dayMin / c.every * mid), failed: false, queued: 0, errors: 0 };
      });
      this.st.forEach((s) => { s.next = s.last + s.c.every * 60000; });
    },
    tick() {
      if (!this.cfg()) return;
      const now = Clock.now().getTime();
      if (!this.st || now < this.t0) this.init(now);
      this.st.forEach((s) => {
        const c = s.c;
        if (c.fail && !s.failed && now - this.t0 >= c.fail.after * 60000) { s.failed = true; s.status = "error"; s.errors++; this.push(s, now, "error", c.fail.message); }
        let n = 0;
        while (s.next <= now && n++ < 50) {
          const at = s.next; s.next += c.every * 60000;
          if (s.paused) continue;
          const k = Math.round(s.rng.range(c.rate[0], c.rate[1]));
          if (s.status === "error") { s.queued += k; continue; }
          this.sync(s, at, k, "scheduled");
        }
      });
      const errs = this.st.filter((s) => s.status === "error").length;
      badge("nConn", errs || "", errs ? "badge" : "");
    },
    sync(s, at, k, why) {
      s.last = at; s.today += k; s.hist.push(k); if (s.hist.length > 12) s.hist.shift();
      // fast connectors (every few minutes) are rolled up into one log line per 10 minutes so they don't flood the log
      if (why === "scheduled" && s.c.every < 10) { s.roll = (s.roll || 0) + k; s.rollFrom = s.rollFrom || at; if (at - s.rollFrom < 10 * 60000) return; k = s.roll; s.roll = 0; s.rollFrom = 0; why = "rolled"; }
      const verb = why === "manual" ? "Manual sync" : s.c.direction === "out" ? "Sent" : "Synced";
      const u = s.c.unit || "records"; this.push(s, at, "ok", `${verb}: ${fmt.n(k)} ${k === 1 ? u.replace(/s$/, "") : u}${why === "rolled" ? " in the last 10 min" : ""}${s.c.entities ? " (" + s.c.entities.slice(0, 2).join(", ") + ")" : ""}`);
    },
    push(s, at, kind, text) { this.log.push({ seq: ++this.seq, at, kind, name: s.c.name, text }); if (this.log.length > 200) this.log.shift(); },
    act(i, what) {
      const s = this.st[i], now = Clock.now().getTime();
      if (what === "sync" && s.status !== "error" && !s.paused) this.sync(s, now, Math.round(s.rng.range(s.c.rate[0], s.c.rate[1]) * 0.5), "manual");
      if (what === "pause") { s.paused = !s.paused; s.status = s.paused ? "paused" : "ok"; this.push(s, now, "info", s.paused ? "Paused" : "Resumed"); }
      if (what === "fix" && s.status === "error") { s.status = "ok"; this.push(s, now, "info", s.c.fail.fix || "Reconnected"); if (s.queued) { this.sync(s, now, s.queued, "backfill"); this.log[this.log.length - 1].text = `Backfilled ${fmt.n(s.queued)} ${s.c.unit || "records"} queued while disconnected`; s.queued = 0; } }
      this.tick();
    },
    ago(ms) { const m = Math.max(0, Math.round((Clock.now().getTime() - ms) / 60000)); return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.floor(m / 60) + " h " + (m % 60) + " min ago"; },
    render(view) {
      const cfg = this.cfg(); this.tick();
      const DIR = { in: "→ into the app", out: "← out of the app", both: "⇄ both ways" };
      view.innerHTML = `<div class="page-head"><div><div class="eyebrow">Integrations · simulated</div><h1>Data connectors</h1><p>${esc(cfg.intro || "The systems this app would exchange data with.")} Every connection here is simulated: syncs follow the app's clock and no real system is contacted.</p></div></div>
        <div class="grid g4" id="cnK"></div>
        <div class="grid mt" style="grid-template-columns:minmax(0,1.6fr) minmax(300px,1fr)"><div class="card"><div class="cn-hub" id="cnHub"></div></div><div class="card"><div class="card-h"><h3>Sync log</h3><span class="small muted">live</span></div><div class="feed mt" id="cnLog"></div></div></div>
        <div class="cn-grid mt" id="cnGrid"></div>`;
      const self = this;
      $("#cnGrid").onclick = (e) => { const b = e.target.closest("[data-cn]"); if (b) { e.stopPropagation(); self.act(Number(b.dataset.i), b.dataset.cn); refresh(); return; } const c = e.target.closest("[data-card]"); if (c) self.open(Number(c.dataset.card)); };
      const refresh = () => {
        if (!$("#cnGrid")) return;
        this.tick();
        const S = this.st, ok = S.filter((s) => s.status === "ok").length, last = Math.max(...S.map((s) => s.last));
        $("#cnK").innerHTML = kpi(ICON.check + "Connected", `${ok} of ${S.length}`, S.some((s) => s.status === "error") ? "one needs attention" : "all healthy", S.some((s) => s.status === "error") ? "alert" : "")
          + kpi(ICON.list + "Records today", fmt.n(sum(S.map((s) => s.today))), "across all connectors") + kpi(ICON.clock + "Last sync", this.ago(last), "") + kpi(ICON.alert + "Errors today", fmt.n(sum(S.map((s) => s.errors))), "");
        // hub-and-spoke: the app in the middle, connectors around it, dots moving on live links
        const n = S.length, W = 640, H = 320, cx = W / 2, cy = H / 2;
        $("#cnHub").innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Data flows">${S.map((s, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n, x = cx + Math.cos(a) * 225, y = cy + Math.sin(a) * 122, col = s.status === "error" ? "var(--crit)" : s.paused ? "var(--muted-fg)" : "var(--brand)";
            const from = s.c.direction === "out" ? [cx, cy, x, y] : [x, y, cx, cy];
            return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${col}" stroke-width="1.5" stroke-dasharray="${s.status === "ok" ? "0" : "4 4"}" opacity=".5"/>${s.status === "ok" ? `<circle r="3.5" fill="${col}"><animate attributeName="cx" values="${from[0]};${from[2]}" dur="${1.6 + (i % 3) * 0.4}s" repeatCount="indefinite"/><animate attributeName="cy" values="${from[1]};${from[3]}" dur="${1.6 + (i % 3) * 0.4}s" repeatCount="indefinite"/></circle>` : ""}
              <g><rect x="${x - 84}" y="${y - 15}" width="168" height="30" rx="8" fill="var(--card)" stroke="${col}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="var(--fg)">${esc(s.c.name.length > 27 ? s.c.name.slice(0, 26) + "…" : s.c.name)}</text></g>`; }).join("")}
            <circle cx="${cx}" cy="${cy}" r="50" fill="var(--brand)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#fff">${esc(cfg.hub || CFG.title)}</text></svg>`;
        $("#cnLog").innerHTML = this.log.slice(-14).reverse().map((l) => `<div class="fi ${l.kind === "error" ? "crit" : l.kind === "info" ? "info" : "ok"}"><div class="row"><b>${esc(l.name)}</b><span class="spacer"></span><span class="small muted">${fmt.clock(new Date(l.at))}</span></div><div class="small muted">${esc(l.text)}</div></div>`).join("") || '<div class="empty small">Waiting for the first sync. Press play.</div>';
        $("#cnGrid").innerHTML = S.map((s, i) => { const c = s.c, st = s.status; return `<div class="card cn-card ${st}" data-card="${i}"><div class="row"><span class="cn-dot ${st}"></span><b>${esc(c.name)}</b><span class="spacer"></span>${chip(st === "ok" ? "connected" : st, st === "ok" ? "ok" : st === "error" ? "crit" : "")}</div>
          <div class="small muted mt">${esc(c.system)} · ${esc(c.category)}</div><div class="small mt">${DIR[c.direction]} · every ${c.every < 60 ? c.every + " min" : c.every / 60 + " h"}</div>
          ${st === "error" ? `<div class="callout warn small mt">${ICON.alert} ${esc(c.fail.message)}${s.queued ? ` · ${fmt.n(s.queued)} ${c.unit || "records"} queued` : ""}</div>` : ""}
          <div class="row mt" style="align-items:flex-end"><div><div class="small muted">Today</div><b>${fmt.n(s.today)}</b> <span class="small muted">${esc(c.unit || "records")}</span></div><span class="spacer"></span>${sparkSvg(s.hist, { color: st === "error" ? "var(--crit)" : "var(--brand)" })}</div>
          <div class="small muted mt">Last sync ${this.ago(s.last)}</div>
          <div class="row mt" style="gap:6px">${st === "error" ? `<button class="btn small danger" data-cn="fix" data-i="${i}">Reconnect</button>` : `<button class="btn small" data-cn="sync" data-i="${i}" ${s.paused ? "disabled" : ""}>Sync now</button><button class="btn small" data-cn="pause" data-i="${i}">${s.paused ? "Resume" : "Pause"}</button>`}<span class="spacer"></span><span class="small muted">Details →</span></div></div>`; }).join("");
      };
      refresh();
      return refresh;
    },
    open(i) {
      const s = this.st[i], c = s.c;
      drawer(`<div class="eyebrow">${esc(c.category)} · simulated</div><h2>${esc(c.name)}</h2><div class="small muted">${esc(c.system)}</div>`,
        `<div class="grid g3" style="gap:8px">${kpi("Direction", { in: "Into the app", out: "Out of the app", both: "Both ways" }[c.direction], "")}${kpi("Cadence", c.every < 60 ? `every ${c.every} min` : `every ${c.every / 60} h`, "")}${kpi("Today", fmt.n(s.today), c.unit || "records")}</div>
         ${c.note ? `<p class="small mt">${esc(c.note)}</p>` : ""}
         ${c.entities ? `<div class="mt">${c.entities.map((x) => chip(x, "")).join(" ")}</div>` : ""}
         <div class="card mt"><div class="card-h"><h3>Field mapping</h3><span class="small muted">source → this app</span></div><table><thead><tr><th>${c.direction === "out" ? "This app" : "Source field"}</th><th>${c.direction === "out" ? "Destination field" : "This app"}</th><th></th></tr></thead><tbody>${c.fields.map(([a, b, note]) => `<tr><td class="mono small">${esc(a)}</td><td class="mono small">${esc(b)}</td><td class="small muted">${esc(note || "")}</td></tr>`).join("")}</tbody></table></div>
         <div class="card mt"><div class="card-h"><h3>Sample record</h3><span class="small muted">invented values</span></div><pre class="cn-pre">${esc(JSON.stringify(c.sample, null, 2))}</pre></div>
         <div class="card mt"><div class="card-h"><h3>Last 12 syncs</h3></div>${sparkSvg(s.hist, { color: "var(--brand)", w: 480, h: 60 })}</div>`, "", { width: 600 });
    },
  };
  function wireConnectors(cfg) {
    if (!window.CONNECTORS) return;
    const item = ["#/connectors", ICON.gear, "Data connectors", "nConn"], ref = cfg.nav.find((g) => /reference/i.test(g.label));
    if (ref) ref.items.unshift(item); else cfg.nav.push({ label: "Data", items: [item] });
    cfg.routes = Object.assign({}, cfg.routes, { connectors: (v) => Connectors.render(v) });
    const cr = cfg.crumbs; cfg.crumbs = (seg) => (seg[0] === "connectors" ? [{ label: "Data connectors" }] : cr ? cr(seg) : [{ label: cfg.title }]);
    Clock.on(() => Connectors.tick());
    setTimeout(() => Connectors.tick(), 0);
  }

  window.Kit = { Connectors, $, $$, esc, clamp, lerp, sum, mean, store, cssVar, RNG, fmt, ICON, kpi, bar, chip, seg, onSeg, slider, onSlider, quantile, sparkSvg,
    countUp, flash, shake, pop, toast, drawer, closeDrawer, modal, closeModal, chart, canvasBox, destroyCharts, CanvasChart, col, withAlpha,
    Clock, Tour, boot, route, refresh, badge, setCrumbs };
})();
