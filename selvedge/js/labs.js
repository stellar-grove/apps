/* labs.js — ports of tara's four commerce studies for Selvedge: ops/size_fit, ops/markdown_depth, ops/clv_next,
   ops/retail_forecast. Functions marked PORTED mirror the Python line for line; check.js runs them on the exported data
   and must reproduce the Python results. Each study's constants come from its summary (LB_DATA.<study>.consts). */
(function (root) {
  "use strict";
  const L = root.LB_DATA;
  const sum = (a) => { let s = 0; for (const v of a) s += v; return s; };

  /* ------------------------------------------------------------------------------------------------ size fit */
  const SZ = L.size.consts;
  const Size = {
    C: SZ,
    clampSize(s) { return Math.max(SZ.SIZES[0], Math.min(SZ.SIZES[1], Math.floor(s + 0.5))); }, // PORTED
    keep(w, f, s) { return Math.abs(s + SZ.OFFSET[f] - w) <= SZ.TOL; }, // PORTED
    estimate(pairs, n) { // PORTED
      const tot = new Array(SZ.FITS.length).fill(0.0), cnt = new Array(SZ.FITS.length).fill(0.0);
      for (const p of pairs.slice(0, n)) {
        const [a, sa, b, sb] = p;
        if (a === SZ.REF && b !== SZ.REF) { tot[b] += sa - sb; cnt[b] += 1; } else if (b === SZ.REF && a !== SZ.REF) { tot[a] += sb - sa; cnt[a] += 1; }
      }
      return SZ.FITS.map((_, f) => (f === SZ.REF ? 0.0 : tot[f] / (cnt[f] + SZ.PRIOR_K)));
    },
    pairCounts(pairs, n) { // PORTED
      const cnt = new Array(SZ.FITS.length).fill(0);
      for (const p of pairs.slice(0, n)) { if (p[0] === SZ.REF && p[2] !== SZ.REF) cnt[p[2]] += 1; else if (p[2] === SZ.REF && p[0] !== SZ.REF) cnt[p[0]] += 1; }
      return cnt;
    },
    recommend(off, a, sa, b) { return Size.clampSize(sa + off[a] - off[b]); }, // PORTED
    evaluate(test, off) { // PORTED
      let same = 0, rec = 0, best = 0, n = 0;
      const by = SZ.FITS.map(() => [0, 0, 0]);
      for (const t of test) {
        const [w, a, sa, b] = t;
        n += 1;
        const k1 = Size.keep(w, b, sa), k2 = Size.keep(w, b, Size.recommend(off, a, sa, b)), k3 = Size.keep(w, b, Size.clampSize(w - SZ.OFFSET[b]));
        same += k1 ? 1 : 0; rec += k2 ? 1 : 0; best += k3 ? 1 : 0;
        by[b][0] += 1; by[b][1] += k1 ? 1 : 0; by[b][2] += k2 ? 1 : 0;
      }
      return { n, same: same / n, rec: rec / n, best: best / n, by_fit: by.map((x) => [x[0], x[0] ? x[1] / x[0] : 0.0, x[0] ? x[2] / x[0] : 0.0]) };
    },
  };

  /* ------------------------------------------------------------------------------------------------ markdown depth */
  const MD = L.markdown.consts;
  const Markdown = {
    C: MD,
    tagDepth(stock, base) { const cover = base > 0 ? stock / (base * MD.H) : 99.0; return cover > 2.0 ? 0.50 : cover > 1.2 ? 0.40 : 0.15; }, // PORTED
    fit(hist) { // PORTED
      const raw = [];
      for (const h of hist) {
        const xs = h.map(([d]) => Math.log(1 - d)), ys = h.map(([, u]) => Math.log(u + 0.5));
        const mx = sum(xs) / xs.length, my = sum(ys) / ys.length;
        let sxx = 0.0, sxy = 0.0;
        for (let i = 0; i < xs.length; i++) { sxx += (xs[i] - mx) * (xs[i] - mx); sxy += (xs[i] - mx) * (ys[i] - my); }
        raw.push([sxx > 1e-12 ? sxy / sxx : 0.0, mx, my, h.length, sxx]);
      }
      let pool = 0.0, wsum = 0.0;
      for (const r of raw) { pool += r[0] * r[4]; wsum += r[4]; }
      pool = wsum > 0 ? pool / wsum : -2.0;
      const a = [], b = [];
      for (const r of raw) { const n = r[3], bs = (n * r[0] + MD.SHRINK_K * pool) / (n + MD.SHRINK_K); b.push(bs); a.push(r[2] - bs * r[1]); }
      return [a, b, pool];
    },
    outcome(price, stock, q, depth) { const sold = Math.min(stock, MD.H * q); return [sold * price * (1 - depth) + (stock - sold) * price * MD.SALVAGE, sold]; }, // PORTED
    choose(price, stock, a, b) { // PORTED
      let best = MD.GRID[0], bv = -1.0;
      for (const d of MD.GRID) { const v = Markdown.outcome(price, stock, Math.exp(a) * Math.pow(1 - d, b), d)[0]; if (v > bv + 1e-9) { bv = v; best = d; } }
      return best;
    },
    trueQ(sku, depth) { return sku[3] * Math.pow(1 - depth, sku[4]); }, // PORTED
    evaluate(skus, hist) { // PORTED
      const [a, b, pool] = Markdown.fit(hist);
      const tot = { tag: 0.0, model: 0.0, oracle: 0.0, units_tag: 0.0, units_model: 0.0, stock: 0.0 }, rows = [];
      skus.forEach((s, i) => {
        const price = s[1], stock = s[2], dt = Markdown.tagDepth(stock, s[3]), dm = Markdown.choose(price, stock, a[i], b[i]);
        let best = MD.GRID[0], bv = -1.0;
        for (const d of MD.GRID) { const v = Markdown.outcome(price, stock, Markdown.trueQ(s, d), d)[0]; if (v > bv + 1e-9) { bv = v; best = d; } }
        const ot = Markdown.outcome(price, stock, Markdown.trueQ(s, dt), dt), om = Markdown.outcome(price, stock, Markdown.trueQ(s, dm), dm);
        tot.tag += ot[0]; tot.model += om[0]; tot.oracle += bv; tot.units_tag += ot[1]; tot.units_model += om[1]; tot.stock += stock;
        rows.push([i, dt, dm, best, ot[0], om[0], bv, b[i]]);
      });
      return { tot, rows, pool, a, b };
    },
  };

  /* ------------------------------------------------------------------------------------------------ CLV / next product */
  const CV = L.clv.consts;
  const Clv = {
    C: CV,
    counts(cust) { // PORTED
      const n = CV.CATS.length, c = []; for (let i = 0; i < n; i++) c.push(new Array(n).fill(0.0));
      for (const cu of cust) { const s = cu[2]; for (let i = 1; i < s.length; i++) c[s[i - 1]][s[i]] += 1; }
      return c;
    },
    transitions(cust) { // PORTED
      const c = Clv.counts(cust), n = CV.CATS.length, col = new Array(n).fill(0.0);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) col[j] += c[i][j];
      const tot = sum(col), share = col.map((x) => (tot > 0 ? x / tot : 1.0 / n));
      return c.map((row) => { const r = sum(row); return row.map((v, j) => (v + CV.PRIOR_A * share[j]) / (r + CV.PRIOR_A)); });
    },
    argmax(row) { let k = 0; for (let j = 1; j < row.length; j++) if (row[j] > row[k]) k = j; return k; }, // PORTED
    conv(cu, offer) { const row = CV.TRUE_P[cu[2][cu[2].length - 1]]; return CV.CONV * row[offer] / row[Clv.argmax(row)]; }, // PORTED
    campaign(cust, P) { // PORTED
      const n = CV.CATS.length, pop = new Array(n).fill(0.0);
      for (const cu of cust) for (const k of cu[2]) pop[k] += 1;
      const best = Clv.argmax(pop);
      let tO = 0.0, tR = 0.0, bO = 0.0, bR = 0.0, hit = 0;
      for (const cu of cust) {
        const last = cu[2][cu[2].length - 1], off = Clv.argmax(P[last]), pt = Clv.conv(cu, off), pb = Clv.conv(cu, best);
        tO += pt; tR += pt * CV.PRICE[off]; bO += pb; bR += pb * CV.PRICE[best];
        if (off === Clv.argmax(CV.TRUE_P[last])) hit += 1;
      }
      const m = 1000.0 / cust.length;
      // a holdout customer buys their next category, not their last one: price at the expected next-category price
      let holdR = 0.0;
      for (const cu of cust) { const row = CV.TRUE_P[cu[2][cu[2].length - 1]]; let nxt = 0.0; for (let j = 0; j < CV.PRICE.length; j++) nxt += row[j] * CV.PRICE[j]; holdR += CV.HOLDOUT_CONV * nxt; }
      return { target_orders: tO * m, target_rev: tR * m, blanket_orders: bO * m, blanket_rev: bR * m, holdout_rev: holdR * m, hit: hit / cust.length, best };
    },
    rates(cust) { // PORTED
      const xs = cust.map((cu) => cu[2].length - 1), ts = cust.map((cu) => cu[1]);
      const m = sum(xs) / sum(ts);
      let v = 0.0; for (let i = 0; i < xs.length; i++) v += Math.pow(xs[i] / ts[i] - m, 2);
      v = v / cust.length;
      const mt = sum(ts) / ts.length, varL = Math.max(1e-6, v - m / mt), a = m * m / varL, b = a / m;
      return xs.map((x, i) => (a + x) / (b + ts[i]));
    },
    predict(cust, P) { // PORTED
      const lam = Clv.rates(cust), out = { core: [0.0, 0.0, 0.0, 0.0, 0], viral: [0.0, 0.0, 0.0, 0.0, 0] };
      let err = 0.0, naiveErr = 0.0, allx = 0.0, allt = 0.0;
      for (const cu of cust) { allx += cu[2].length - 1; allt += cu[1]; }
      const flat = allx / allt * 12;
      cust.forEach((cu, i) => {
        const k = cu[0] === 1 ? "viral" : "core", row = P[cu[2][cu[2].length - 1]];
        let aov = 0.0; for (let j = 0; j < CV.CATS.length; j++) aov += row[j] * CV.PRICE[j];
        const pn = lam[i] * 12;
        out[k][0] += pn; out[k][1] += cu[3]; out[k][2] += pn * aov; out[k][3] += cu[4]; out[k][4] += 1;
        err += Math.abs(pn - cu[3]); naiveErr += Math.abs(flat - cu[3]);
      });
      return { by: out, mae: err / cust.length, mae_flat: naiveErr / cust.length, lam };
    },
  };

  /* ------------------------------------------------------------------------------------------------ retail forecast */
  const RF = L.retail.consts;
  const Retail = {
    C: RF,
    stores(t) { return RF.STORES * (1 - Math.exp(-(t + 1) / RF.RAMP)); }, // PORTED
    onShelf(i, t) { return RF.ITEMS[i][1] !== 2 || (RF.SEASON[0] <= t && t <= RF.SEASON[1]); }, // PORTED
    priorV(i) { return RF.ITEMS[i][2] * Math.pow(RF.ITEMS[i][3], RF.ELAST); }, // PORTED
    forecast(i, method, sales, ok, t, h) { // PORTED
      const w = t + h;
      if (!Retail.onShelf(i, w)) return 0.0;
      if (method === "run") {
        const live = []; for (let k = 0; k < t; k++) if (Retail.onShelf(i, k)) live.push(sales[k]);
        if (live.length === 0) return Retail.priorV(i) * RF.BUYER * RF.STORES;
        const last = live.slice(-4);
        return sum(last) / last.length;
      }
      let sw = 0.0, su = 0.0;
      for (let k = 0; k < t; k++) if (Retail.onShelf(i, k) && ok[k]) { sw += Retail.stores(k) * (RF.ITEMS[i][1] === 2 ? RF.SEASON_CURVE[k - RF.SEASON[0]] : 1.0); su += sales[k]; }
      const v = (RF.PRIOR_W * Retail.priorV(i) + su) / (RF.PRIOR_W + sw);
      const shape = RF.ITEMS[i][1] === 2 ? RF.SEASON_CURVE[w - RF.SEASON[0]] : 1.0;
      return v * Retail.stores(w) * shape;
    },
    run(i, method, demand) { // PORTED
      let inv = 0.0, lost = 0.0, held = 0.0, err = 0.0, dem = 0.0;
      const pipe = new Array(RF.WEEKS + RF.LEAD + 1).fill(0.0), sales = [], ok = [], fcLog = [];
      for (let t = 0; t < RF.WEEKS; t++) {
        if (t % RF.REVIEW === 0) {
          let need = 0.0;
          for (let h = 0; h < RF.LEAD + RF.REVIEW; h++) need += Retail.forecast(i, method, sales, ok, t, h);
          let pos = inv; for (let k = t; k < RF.WEEKS + RF.LEAD + 1; k++) pos += pipe[k];
          const q = Math.max(0.0, need * (1 + RF.SAFETY) - pos);
          pipe[t > 0 ? t + RF.LEAD : 0] += q;
        }
        inv += pipe[t];
        const f1 = Retail.forecast(i, method, sales, ok, t, 0);
        fcLog.push(f1);
        const d = demand[t], s = Math.min(inv, d);
        inv -= s; lost += d - s; sales.push(s); ok.push(s >= d - 1e-9);
        err += Math.abs(f1 - d); dem += d; held += inv;
      }
      const leftSeason = RF.ITEMS[i][1] === 2 ? inv : 0.0;
      return { fill: dem > 0 ? (dem - lost) / dem : 1.0, lost, wape: dem > 0 ? err / dem : 0.0, held, writeoff: leftSeason, inv_end: inv, sales, fc: fcLog };
    },
    evaluate(demand) { // PORTED
      const out = {};
      for (const m of ["run", "model"]) {
        let lostVal = 0.0, holdVal = 0.0, woVal = 0.0, dem = 0.0, lost = 0.0, err = 0.0;
        const items = [];
        RF.ITEMS.forEach((_, i) => {
          const r = Retail.run(i, m, demand[i]), d = sum(demand[i]);
          dem += d; lost += r.lost; err += r.wape * d;
          lostVal += r.lost * RF.PRICE[i] * RF.MARGIN; holdVal += r.held * RF.PRICE[i] * RF.HOLD_WEEK; woVal += r.writeoff * RF.PRICE[i] * (1 - RF.MARGIN); // written off at cost, as tara retail_forecast
          items.push([r.fill, r.wape, r.writeoff]);
        });
        out[m] = { fill: (dem - lost) / dem, wape: err / dem, lost_margin: lostVal, holding: holdVal, writeoff: woVal, cost: lostVal + holdVal + woVal, items };
      }
      return out;
    },
  };

  root.Labs = { Size, Markdown, Clv, Retail };
})(window);
