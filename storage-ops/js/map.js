/* map.js — the facility site drawing: buildings, every unit coloured by status, pan/zoom, filters with a ripple,
   and live animations (a walker from the gate to the unit, rings, move-in sweeps, overlock pops). */
(function () {
  "use strict";
  const { $, esc, fmt } = Kit;
  const S = TWSim, W = S.W;
  const NS = "http://www.w3.org/2000/svg";

  function unitClass(u) {
    if (u.status === "vacant") return "vacant";
    if (u.status === "reserved") return "reserved";
    if (u.status === "auction") return "auction";
    const x = W.tenants.get(u.tenant);
    if (!x) return "vacant";
    if (x.overlock) return "overlock";
    if (S.dpd(x) >= S.LATE_DAYS) return "due";
    return "occupied";
  }
  const STATUS_LABEL = { vacant: "Vacant", occupied: "Occupied", reserved: "Reserved", due: "Past due", overlock: "Overlocked", auction: "Lien sale" };

  class SiteMap {
    constructor(host, facId, opts = {}) {
      this.host = host; this.F = W.fac[facId]; this.opts = opts; this.els = new Map(); this.lastSeq = W.seq; this.filter = opts.filter || null;
      const [sw, sh] = this.F.site;
      this.full = [0, 0, sw, sh]; this.vb = this.full.slice();
      host.classList.add("map-wrap"); if (opts.mini) host.classList.add("mini");
      host.innerHTML = `<svg viewBox="${this.vb.join(" ")}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Site map of ${esc(this.F.name)}"></svg>
        ${opts.mini ? "" : `<div class="map-ctl"><button class="icon-btn" data-z="1.4" title="Zoom in">+</button><button class="icon-btn" data-z="0.7" title="Zoom out">−</button><button class="icon-btn" data-z="0" title="Fit">⤢</button></div><div class="map-tip"></div>`}`;
      this.svg = host.querySelector("svg"); this.tip = host.querySelector(".map-tip");
      this.draw();
      if (!opts.mini) this.interact();
      else this.svg.addEventListener("click", () => { location.hash = "#/map/" + this.F.id; });
    }
    el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || this.svg).appendChild(e); return e; }
    draw() {
      const F = this.F, [sw, sh] = F.site;
      this.el("rect", { x: 6, y: 6, width: sw - 12, height: sh - 12, rx: 8, class: "site-fence" });
      F.buildings.forEach((b) => {
        this.el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 2, class: "bldg" });
        if (!this.opts.mini && b.label) { const t = this.el("text", { x: b.x, y: b.y - 6, class: "bldg-label" }); t.textContent = `Building ${b.name} · ${b.kind === "climate" ? "climate-controlled" : "drive-up"}`; }
      });
      const [ox, oy, ow, oh] = F.office;
      this.el("rect", { x: ox - ow, y: oy, width: ow, height: oh, rx: 3, class: "office" });
      if (!this.opts.mini) { const t = this.el("text", { x: ox - ow + 4, y: oy + 14, fill: "#fff", "font-size": 8, "font-weight": 600 }); t.textContent = "Office"; }
      const [gx, gy] = F.gate;
      this.el("rect", { x: gx - 18, y: gy - 3, width: 36, height: 6, rx: 2, class: "gate-mark" });
      if (!this.opts.mini) { const t = this.el("text", { x: gx - 18, y: gy - 7, class: "bldg-label" }); t.textContent = "Keypad gate"; }
      this.layer = this.el("g", {});
      F.units.forEach((u) => {
        const r = this.el("rect", { x: u.x + .3, y: u.y + .3, width: u.w - .6, height: u.h - .6, rx: .6, class: "unit " + unitClass(u) }, this.layer);
        r.dataset.k = u.key; this.els.set(u.key, r);
        if (!this.opts.mini && u.w >= 5) { const t = this.el("text", { x: u.x + 1, y: u.y + 3.4, class: "ulabel" }, this.layer); t.textContent = u.id.split("-")[1]; }
      });
      this.fx = this.el("g", {});
      this.applyFilter(this.filter, true);
    }
    interact() {
      const svg = this.svg;
      let drag = null;
      svg.addEventListener("wheel", (e) => { e.preventDefault(); const p = this.pt(e); this.zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, p); }, { passive: false });
      svg.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, vb: this.vb.slice(), moved: false }; svg.setPointerCapture(e.pointerId); });
      svg.addEventListener("pointermove", (e) => {
        if (drag) {
          const r = svg.getBoundingClientRect(), k = this.vb[2] / r.width;
          const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
          if (Math.abs(dx) + Math.abs(dy) > 2) { drag.moved = true; svg.classList.add("dragging"); }
          this.vb = [drag.vb[0] - dx, drag.vb[1] - dy, drag.vb[2], drag.vb[3]]; this.apply();
        } else this.hover(e);
      });
      svg.addEventListener("pointerup", (e) => {
        svg.classList.remove("dragging");
        if (drag && !drag.moved) { const k = e.target.dataset && e.target.dataset.k; if (k && this.opts.onPick) this.opts.onPick(W.units.get(k)); }
        drag = null;
      });
      svg.addEventListener("pointerleave", () => { if (this.tip) this.tip.style.display = "none"; });
      this.host.querySelectorAll("[data-z]").forEach((b) => b.addEventListener("click", () => { const z = Number(b.dataset.z); if (!z) { this.vb = this.full.slice(); this.apply(true); } else this.zoom(z); }));
    }
    pt(e) { const r = this.svg.getBoundingClientRect(); const s = Math.max(this.vb[2] / r.width, this.vb[3] / r.height); const ox = (r.width * s - this.vb[2]) / 2, oy = (r.height * s - this.vb[3]) / 2; return [this.vb[0] + (e.clientX - r.left) * s - ox, this.vb[1] + (e.clientY - r.top) * s - oy]; }
    zoom(k, p) {
      const [x, y, w, h] = this.vb; p = p || [x + w / 2, y + h / 2];
      const nw = Kit.clamp(w / k, 60, this.full[2] * 1.5), nh = nw * h / w;
      this.vb = [p[0] - (p[0] - x) * nw / w, p[1] - (p[1] - y) * nh / h, nw, nh]; this.apply(true);
    }
    apply(anim) {
      if (!anim) { this.svg.setAttribute("viewBox", this.vb.join(" ")); return; }
      const from = this.svg.getAttribute("viewBox").split(" ").map(Number), to = this.vb.slice(), t0 = performance.now();
      const f = (t) => { const k = Math.min(1, (t - t0) / 260), e = 1 - Math.pow(1 - k, 3); this.svg.setAttribute("viewBox", from.map((v, i) => v + (to[i] - v) * e).join(" ")); if (k < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }
    focus(u) { const pad = 50; this.vb = [u.x - pad, u.y - pad * .7, u.w + pad * 2, u.h + pad * 1.4]; const r = this.svg.getBoundingClientRect(); this.vb[3] = Math.max(this.vb[3], this.vb[2] * r.height / r.width); this.apply(true); this.select(u.key); }
    select(key) { this.els.forEach((r) => r.classList.remove("sel")); const r = this.els.get(key); if (r) r.classList.add("sel"); }
    hover(e) {
      if (!this.tip) return;
      const k = e.target.dataset && e.target.dataset.k;
      if (!k) { this.tip.style.display = "none"; return; }
      const u = W.units.get(k), x = W.tenants.get(u.tenant), c = this.F.cats[u.size], r = this.host.getBoundingClientRect();
      this.tip.innerHTML = `<b>${esc(u.id)}</b> · ${esc(S.label(u.size))}<br>${STATUS_LABEL[unitClass(u)]}${x ? ` · ${esc(x.name)} · ${fmt.usd(x.rate)}/mo` : ` · street ${fmt.usd(c.street)}/mo`}`;
      this.tip.style.display = "block"; this.tip.style.left = Math.min(r.width - 220, e.clientX - r.left + 14) + "px"; this.tip.style.top = e.clientY - r.top + 14 + "px";
    }
    applyFilter(fn, instant) {
      this.filter = fn;
      const [x, y, w, h] = this.full, cx = x + w / 2, cy = y + h / 2, maxD = Math.hypot(w, h) / 2;
      this.F.units.forEach((u) => {
        const r = this.els.get(u.key), keep = !fn || fn(u);
        r.style.transitionDelay = instant ? "0ms" : Math.round(Math.hypot(u.x - cx, u.y - cy) / maxD * 380) + "ms";
        r.classList.toggle("dim", !keep);
      });
    }
    /* re-colour changed units and play the new events for this facility */
    update(animate = true) {
      this.F.units.forEach((u) => {
        const r = this.els.get(u.key), c = unitClass(u);
        if (!r.classList.contains(c)) { r.classList.remove("vacant", "occupied", "reserved", "due", "overlock", "auction"); r.classList.add(c); }
      });
      if (this.filter) this.applyFilter(this.filter, true);
      const fresh = W.fx.filter((e) => e.seq > this.lastSeq && e.fac === this.F.id && e.unit);
      this.lastSeq = W.seq;
      if (!animate || document.hidden) return;
      const fast = Kit.Clock.speed > 6;
      fresh.slice(-(fast ? 6 : 14)).forEach((e, i) => setTimeout(() => this.play(e, fast), i * (fast ? 40 : 160)));
    }
    play(e, fast) {
      const u = W.units.get(e.unit); if (!u || !this.svg.isConnected) return;
      const cx = u.x + u.w / 2, cy = u.y + u.h / 2;
      if (e.type === "gate" || e.type === "denied") {
        if (!fast && !this.opts.mini && e.type === "gate") this.walk(u);
        else this.ring(cx, cy, e.type === "denied");
        if (e.type === "denied") this.ring(this.F.gate[0], this.F.gate[1], true);
      } else if (e.type === "movein") this.sweep(u);
      else if (e.type === "overlock") this.lock(u);
      else if (e.type === "moveout" || e.type === "lien" || e.type === "unlock" || e.type === "payment") this.ring(cx, cy, e.type === "lien");
    }
    ring(x, y, deny) {
      const c = this.el("circle", { cx: x, cy: y, r: 4, class: "ring pulse-ring" + (deny ? " deny" : "") }, this.fx);
      setTimeout(() => c.remove(), 1500);
    }
    walk(u) {
      const [gx, gy] = this.F.gate, ux = u.x + u.w / 2, ay = u.door === "down" ? u.y + u.h + 4 : u.y - 4;
      const pts = [[gx, gy + 6], [gx, ay], [ux, ay], [ux, u.door === "down" ? u.y + u.h : u.y]];
      const segs = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); L += l; }
      const dot = this.el("circle", { r: 3.2, class: "walker", cx: pts[0][0], cy: pts[0][1] }, this.fx);
      const dur = 900 + L * 2.2, t0 = performance.now();
      const f = (t) => {
        if (!dot.isConnected) return;
        let d = Math.min(1, (t - t0) / dur) * L, i = 0;
        while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
        const k = segs[i] ? Math.min(1, d / segs[i]) : 1;
        dot.setAttribute("cx", pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k); dot.setAttribute("cy", pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k);
        if (t - t0 < dur) requestAnimationFrame(f); else { dot.remove(); this.ring(ux, u.y + u.h / 2); }
      };
      requestAnimationFrame(f);
    }
    sweep(u) {
      const r = this.el("rect", { x: u.x + .3, y: u.y + .3, width: 0, height: u.h - .6, class: "sweep" }, this.fx);
      const a = this.el("animate", { attributeName: "width", from: 0, to: u.w - .6, dur: "0.7s", fill: "freeze" }, r);
      if (a.beginElement) a.beginElement();
      setTimeout(() => r.remove(), 1400);
      this.ring(u.x + u.w / 2, u.y + u.h / 2);
    }
    lock(u) {
      const cx = u.x + u.w / 2, cy = u.y + u.h / 2, s = Math.min(u.w, u.h) * .35;
      const g = this.el("g", { transform: `translate(${cx} ${cy})` }, this.fx);
      this.el("rect", { x: -s * .6, y: -s * .1, width: s * 1.2, height: s, rx: s * .15, class: "lock-ico" }, g);
      this.el("path", { d: `M${-s * .35} ${-s * .1}V${-s * .4}a${s * .35} ${s * .35} 0 0 1 ${s * .7} 0V${-s * .1}`, fill: "none", stroke: "#fff", "stroke-width": s * .16 }, g);
      g.animate && g.animate([{ transform: `translate(${cx}px, ${cy}px) scale(0)` }, { transform: `translate(${cx}px, ${cy}px) scale(1.4)` }, { transform: `translate(${cx}px, ${cy}px) scale(1)` }], { duration: 450, easing: "ease-out" });
      setTimeout(() => g.remove(), 1600);
      this.ring(cx, cy, true);
    }
  }
  window.SiteMap = SiteMap; window.unitClass = unitClass; window.STATUS_LABEL = STATUS_LABEL;
})();
