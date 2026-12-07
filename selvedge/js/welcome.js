/* welcome.js — Stellar Grove prototype welcome page (shared: copy identically into every app's app/js/).
   Reads window.SG_WELCOME from js/welcome-data.js and shows a full-screen welcome page that explains what the app
   does and how to use it. It opens on a visitor's first visit (stored in localStorage), when the URL has ?welcome,
   and from the "Welcome" button it adds to the app's top bar. It stays closed for share links (?s=...).
   Load welcome-data.js and welcome.js before the app's own scripts so share links are seen before the app strips them.

   SG_WELCOME = {
     id, title, eyebrow, tagline,                  // id keys localStorage; eyebrow is a short kicker above the title
     data: { kind: "simulated" | "real" | "mixed", label, note },
     what: ["paragraph", ...],                     // what the app is and what it's for
     inside: [{ name, text, go }],                 // the app's sections; go = "#/hash" or a CSS selector to click
     steps: ["sentence", ...],                     // how to use it, in order
     tips: ["sentence", ...],                      // optional: shortcuts, controls, things worth trying
     tour: true | function,                        // optional: true = the prototype kit's tour (Kit.Tour)
     toured: "prefix-toured",                      // optional: localStorage key that silences the app's tour toast
     research: "url",                              // optional: the research behind the app
     theme: "auto" | "light",                      // auto follows the app's light/dark setting
     sharedHash: true,                             // optional: a "#/...?state" URL counts as a share link
     button: { before | after | append: "css selector", cls: "extra classes" }  // where the Welcome button goes
   } */
(function () {
  "use strict";
  const W = window.SG_WELCOME;
  if (!W) return;
  const KEY = "sgw-seen-" + W.id;
  const href = location.href;
  // share links stay closed: the kit's ?s= state, or (sharedHash) apps that keep their whole state in "#/...?..."
  const shared = /[?&#]s=/.test(href) || (W.sharedHash && /#[^?]*\?./.test(href));
  const forced = /[?&]welcome\b/.test(location.search);
  let seen = false;
  try { seen = localStorage.getItem(KEY) === "1"; } catch (e) {}
  const autoOpen = forced || (!seen && !shared);
  // the welcome page offers the tour itself, so silence the app's "New here? Take the tour" toast. This runs before
  // the app boots, which is when the app checks the flag.
  if (autoOpen && W.toured) try { localStorage.setItem(W.toured, "1"); } catch (e) {}

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // content strings may use **bold** and `code`; everything else is escaped
  const rich = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");

  const CSS = `
.sgw{position:fixed;inset:0;z-index:2147483000;overflow-y:auto;-webkit-overflow-scrolling:touch;
  --sgw-bg:#f6f8f8;--sgw-card:#fff;--sgw-line:#d5dee3;--sgw-soft:#eef2f1;--sgw-ink:#0d1c24;--sgw-ink2:#2e4250;--sgw-mut:#4a5e6d;
  --sgw-navy:#062f4f;--sgw-green:#0d7a3c;--sgw-gold:#f2d15c;--sgw-num:#062f4f;
  background:var(--sgw-bg);color:var(--sgw-ink);font-family:'Montserrat',system-ui,-apple-system,'Segoe UI',sans-serif;
  font-size:15px;line-height:1.6;opacity:0;transition:opacity .25s ease}
.sgw.dark{--sgw-bg:#0b1620;--sgw-card:#122230;--sgw-line:#22384a;--sgw-soft:#183044;--sgw-ink:#e6edf1;--sgw-ink2:#c3d0d8;
  --sgw-mut:#94a8b6;--sgw-green:#4cc47f;--sgw-num:#f2d15c}
.sgw.in{opacity:1}
.sgw *{box-sizing:border-box}
.sgw a{color:var(--sgw-green)}
.sgw code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em;background:var(--sgw-soft);padding:.05em .35em;border-radius:4px}
.sgw-hero{background:linear-gradient(160deg,#062f4f 0%,#0b3d63 70%,#0d4a3a 100%);color:#fff}
.sgw-hero .sgw-in{padding-top:1rem;padding-bottom:2.6rem}
.sgw-in{max-width:1040px;margin:0 auto;padding:0 1.5rem}
.sgw-top{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:2rem;font-size:.85rem}
.sgw a.sgw-brand{font-family:'Roboto Slab',Georgia,serif;font-weight:300;font-size:1.05rem;color:#d5dee3;text-decoration:none}
.sgw a.sgw-brand span{color:#f2d15c}
.sgw-x{background:none;border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:.3rem .85rem;font:inherit;
  font-size:.82rem;cursor:pointer}
.sgw-x:hover{background:rgba(255,255,255,.1)}
.sgw-eyebrow{font-size:.75rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#f2d15c;margin:0 0 .5rem}
.sgw h1{font-family:'Roboto Slab',Georgia,serif;font-weight:300;font-size:clamp(1.9rem,4vw,2.7rem);line-height:1.15;margin:0 0 .75rem;color:#fff}
.sgw-tag{max-width:680px;margin:0;color:#d5dee3;font-size:1.05rem;line-height:1.65}
.sgw-chips{display:flex;flex-wrap:wrap;gap:.45rem;margin:1.1rem 0 1.5rem}
.sgw-chip{font-size:.72rem;font-weight:600;border-radius:999px;padding:.2rem .7rem;background:rgba(255,255,255,.12);color:#fff}
.sgw-chip.sim{background:#f8e9c2;color:#6b5208}
.sgw-chip.real{background:#cfeedd;color:#0b5a2d}
.sgw-cta{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}
.sgw-btn{display:inline-flex;align-items:center;gap:.45rem;border-radius:10px;padding:.7rem 1.2rem;font:inherit;font-weight:600;
  font-size:.92rem;cursor:pointer;border:1px solid transparent;text-decoration:none;transition:transform .15s,background .15s}
.sgw-btn:hover{transform:translateY(-1px)}
.sgw-btn.pri{background:#f2d15c;color:#062f4f}
.sgw-btn.pri:hover{background:#f6dc7d}
.sgw-btn.sec{background:transparent;color:#fff;border-color:rgba(255,255,255,.45)}
.sgw-btn.sec:hover{background:rgba(255,255,255,.1)}
.sgw-btn:focus-visible,.sgw-x:focus-visible,.sgw-card.go:focus-visible{outline:3px solid #f2d15c;outline-offset:2px}
.sgw-body{padding-top:2rem;padding-bottom:2.5rem;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:2rem}
.sgw h2{font-family:'Roboto Slab',Georgia,serif;font-weight:400;font-size:1.25rem;color:var(--sgw-ink);margin:0 0 .75rem}
.sgw-sec+.sgw-sec{margin-top:2rem}
.sgw-what p{margin:0 0 .8rem;color:var(--sgw-ink2)}
.sgw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.7rem}
.sgw-card{display:block;text-align:left;background:var(--sgw-card);border:1px solid var(--sgw-line);border-radius:12px;
  padding:.85rem 1rem;color:inherit;font:inherit;text-decoration:none}
.sgw-card.go{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}
.sgw-card.go:hover{border-color:var(--sgw-green);box-shadow:0 8px 20px rgba(6,47,79,.1);transform:translateY(-2px)}
.sgw-card b{display:flex;justify-content:space-between;gap:.5rem;font-size:.92rem;color:var(--sgw-ink)}
.sgw-card b i{font-style:normal;color:var(--sgw-green);opacity:0;transition:opacity .15s}
.sgw-card.go:hover b i{opacity:1}
.sgw-card span{display:block;font-size:.84rem;line-height:1.5;color:var(--sgw-mut);margin-top:.25rem}
.sgw-panel{background:var(--sgw-card);border:1px solid var(--sgw-line);border-radius:14px;padding:1.25rem 1.3rem}
.sgw-steps{list-style:none;margin:0;padding:0;counter-reset:sgw}
.sgw-steps li{counter-increment:sgw;position:relative;padding-left:2.3rem;margin:0 0 .9rem;color:var(--sgw-ink2);font-size:.92rem}
.sgw-steps li:last-child{margin-bottom:0}
.sgw-steps li::before{content:counter(sgw);position:absolute;left:0;top:.05rem;width:1.6rem;height:1.6rem;border-radius:50%;
  background:var(--sgw-soft);color:var(--sgw-num);font-weight:700;font-size:.8rem;display:grid;place-items:center}
.sgw-tips{margin:0;padding-left:1.1rem;color:var(--sgw-ink2);font-size:.88rem}
.sgw-tips li{margin:0 0 .45rem}
.sgw-data{border-left:4px solid var(--sgw-gold);background:var(--sgw-soft);border-radius:0 10px 10px 0;padding:.8rem 1rem;
  font-size:.86rem;color:var(--sgw-ink2)}
.sgw-data b{color:var(--sgw-ink)}
.sgw-foot{border-top:1px solid var(--sgw-line);color:var(--sgw-mut);font-size:.84rem}
.sgw-foot .sgw-in{display:flex;flex-wrap:wrap;gap:.6rem 1.5rem;align-items:center;justify-content:space-between;padding-top:1.1rem;padding-bottom:1.4rem}
.sgw-foot nav{display:flex;flex-wrap:wrap;gap:1.2rem}
.sgw-foot .sgw-btn{background:var(--sgw-navy);color:#fff;padding:.55rem 1rem;font-size:.86rem}
.sgw.dark .sgw-foot .sgw-btn{background:#f2d15c;color:#062f4f}
html.sgw-lock,html.sgw-lock body{overflow:hidden!important}
.sgw-open-btn{cursor:pointer;font:inherit;display:inline-flex;align-items:center;gap:.35rem;white-space:nowrap}
.sgw-open-btn.sgw-plain{display:inline-flex;align-items:center;gap:.35rem;background:transparent;color:inherit;border:1px solid currentColor;
  border-radius:999px;padding:.25rem .8rem;font-size:.8rem;font-weight:600;opacity:.85}
.sgw-open-btn.sgw-plain:hover{opacity:1}
.sgw-open-btn.sgw-float{position:fixed;left:14px;bottom:14px;z-index:2147482000;background:#062f4f;color:#fff;border:0;border-radius:999px;
  padding:.5rem .9rem;font-size:.8rem;font-weight:600;box-shadow:0 6px 18px rgba(0,0,0,.2)}
@media (max-width:820px){.sgw-body{grid-template-columns:1fr;gap:1.6rem}.sgw-hero .sgw-in{padding-bottom:2rem}.sgw-top{margin-bottom:1.4rem}}
@media (max-width:480px){.sgw-in{padding:0 1.1rem}.sgw-btn{width:100%;justify-content:center}.sgw-grid{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.sgw,.sgw-btn,.sgw-card.go{transition:none}}
`;

  const DATA = { simulated: ["sim", "Simulated data"], real: ["real", "Real public data"], mixed: ["real", "Real data + simulation"] };

  function page() {
    const d = W.data || {};
    const [dc, dl] = DATA[d.kind] || DATA.simulated;
    const hasTour = !!tourFn();
    const inside = (W.inside || []).map((s, i) => s.go
      ? `<button type="button" class="sgw-card go" data-go="${i}"><b>${esc(s.name)}<i aria-hidden="true">→</i></b><span>${rich(s.text)}</span></button>`
      : `<div class="sgw-card"><b>${esc(s.name)}</b><span>${rich(s.text)}</span></div>`).join("");
    return `<div class="sgw-hero"><div class="sgw-in">
        <div class="sgw-top"><a class="sgw-brand" href="https://apps.stellargrove.com/">Stellar Grove <span>·</span> Prototypes</a>
          <button type="button" class="sgw-x" data-close>Skip to the app ✕</button></div>
        ${W.eyebrow ? `<p class="sgw-eyebrow">${esc(W.eyebrow)}</p>` : ""}
        <h1 id="sgwTitle">Welcome to ${esc(W.title)}</h1>
        <p class="sgw-tag">${rich(W.tagline)}</p>
        <div class="sgw-chips"><span class="sgw-chip">Prototype</span><span class="sgw-chip ${dc}">${esc(d.label || dl)}</span>
          ${(W.tags || []).map((t) => `<span class="sgw-chip">${esc(t)}</span>`).join("")}</div>
        <div class="sgw-cta"><button type="button" class="sgw-btn pri" data-close data-primary>Open ${esc(W.title)} <span aria-hidden="true">→</span></button>
          ${hasTour ? `<button type="button" class="sgw-btn sec" data-tour>Take the guided tour</button>` : ""}</div>
      </div></div>
      <div class="sgw-in sgw-body">
        <div>
          <section class="sgw-sec sgw-what"><h2>What it does</h2>${(W.what || []).map((p) => `<p>${rich(p)}</p>`).join("")}</section>
          ${inside ? `<section class="sgw-sec"><h2>What's inside</h2><div class="sgw-grid">${inside}</div></section>` : ""}
        </div>
        <div>
          <section class="sgw-sec sgw-panel"><h2>How to use it</h2><ol class="sgw-steps">${(W.steps || []).map((s) => `<li>${rich(s)}</li>`).join("")}</ol></section>
          ${W.tips && W.tips.length ? `<section class="sgw-sec"><h2>Worth trying</h2><ul class="sgw-tips">${W.tips.map((s) => `<li>${rich(s)}</li>`).join("")}</ul></section>` : ""}
          ${d.note ? `<section class="sgw-sec"><h2>About the data</h2><div class="sgw-data">${rich(d.note)}</div></section>` : ""}
        </div>
      </div>
      <footer class="sgw-foot"><div class="sgw-in">
        <nav>${W.research ? `<a href="${esc(W.research)}" target="_blank" rel="noopener">The research behind it</a>` : ""}<a href="https://apps.stellargrove.com/">More prototypes</a>
          <span>You can reopen this page from the <b>Welcome</b> button.</span></nav>
        <button type="button" class="sgw-btn" data-close>Open ${esc(W.title)} →</button>
      </div></footer>`;
  }

  function tourFn() {
    if (typeof W.tour === "function") return W.tour;
    if (W.tour && window.Kit && Kit.Tour && Kit.Tour.steps && Kit.Tour.steps.length) return () => Kit.Tour.start();
    return null;
  }

  function isDark() {
    if (W.theme === "light") return false;
    const t = document.documentElement.dataset.theme;
    return t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }

  let el = null, lastFocus = null, resumeClock = false;
  function clockPauseCheck() {
    // keep a simulation from running unseen behind the page; resume it on close if it was playing
    try { if (el && window.Kit && Kit.Clock && Kit.Clock.playing) { Kit.Clock.pause(); resumeClock = true; } } catch (e) {}
  }
  function open() {
    if (el) return;
    lastFocus = document.activeElement;
    el = document.createElement("div");
    el.className = "sgw" + (isDark() ? " dark" : "");
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "sgwTitle");
    el.innerHTML = page();
    document.body.appendChild(el);
    document.documentElement.classList.add("sgw-lock");
    const t = document.getElementById("toast"); if (t) t.classList.remove("show");
    requestAnimationFrame(() => { el.classList.add("in"); const p = el.querySelector("[data-primary]"); if (p) p.focus({ preventScroll: true }); });
    clockPauseCheck(); setTimeout(clockPauseCheck, 600);
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-close],[data-tour],[data-go]");
      if (!c) return;
      if (c.hasAttribute("data-tour")) { close(false); const f = tourFn(); if (f) setTimeout(f, 50); return; }
      if (c.hasAttribute("data-go")) { const s = W.inside[Number(c.dataset.go)]; close(true); go(s.go); return; }
      close(true);
    });
  }
  function go(target) {
    if (!target) return;
    if (target.charAt(0) === "#") { location.hash = target; return; }
    const n = document.querySelector(target); if (n) n.click();
  }
  function close(resume) {
    if (!el) return;
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    const node = el; el = null;
    node.classList.remove("in");
    setTimeout(() => node.remove(), 220);
    document.documentElement.classList.remove("sgw-lock");
    if (resume && resumeClock) try { Kit.Clock.play(); } catch (e) {}
    resumeClock = false;
    if (forced) try { history.replaceState(null, "", location.href.replace(/([?&])welcome(=[^&#]*)?&?/, "$1").replace(/[?&](#|$)/, "$1")); } catch (e) {}
    if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  // while open, keep the app's keyboard shortcuts (space = play, n = step, ...) from firing behind the page
  window.addEventListener("keydown", (e) => {
    if (!el) return;
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "Tab") {
      const f = [...el.querySelectorAll("button, a[href]")].filter((n) => n.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    e.stopPropagation();
  }, true);

  function addButton() {
    const b = W.button || {};
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sgw-open-btn " + (b.cls || "sgw-plain");
    btn.title = "What this app does and how to use it";
    btn.setAttribute("aria-label", "Welcome: what this app does and how to use it");
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.5"/></svg><span>Welcome</span>';
    btn.addEventListener("click", open);
    const anchor = (b.before || b.after || b.append) && document.querySelector(b.before || b.after || b.append);
    if (anchor && b.before) anchor.parentNode.insertBefore(btn, anchor);
    else if (anchor && b.after) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    else if (anchor) anchor.appendChild(btn);
    else { btn.className = "sgw-open-btn sgw-float"; document.body.appendChild(btn); }
  }

  function init() {
    const st = document.createElement("style"); st.id = "sgwCss"; st.textContent = CSS; document.head.appendChild(st);
    addButton();
    if (autoOpen) open();
  }
  window.SGWelcome = { open, close };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
