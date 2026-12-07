/* catalog.js — what Bayleaf Wellness (fictional) carries: brands, products, wholesale costs, tax treatment, and the
   simulated calendar (day 0 = Nov 1, 2025; "today" = Fri Dec 4, 2026). Every brand, strain and product is invented.
   Cannabis lines carry the 12% cannabis sales tax and count toward the daily personal use amount; non-cannabis goods
   (papers, grinders, glass, apparel) carry Maryland's 6% sales tax, and a vape battery is taxed as an electronic
   smoking device at 12% (Comptroller tax alerts, cited in rules.js). */
(function (root) {
  "use strict";
  const R = root.MD_RULES;
  const DAY0 = Date.UTC(2025, 10, 1);                       // Nov 1, 2025
  const dayOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 864e5);
  const TODAY = dayOf(2026, 12, 4);                          // the live simulated day
  const dateOf = (d) => new Date(DAY0 + d * 864e5);

  const CAT = { flower: "Flower", preroll: "Pre-rolls", vape: "Vapes", concentrate: "Concentrates", edible: "Edibles", tincture: "Tinctures & capsules", topical: "Topicals", accessory: "Accessories", apparel: "Apparel", battery: "Vape batteries" };
  const CANNABIS_CATS = ["flower", "preroll", "vape", "concentrate", "edible", "tincture", "topical"];
  const GOODS_CATS = ["accessory", "apparel", "battery"];
  const CAT_KEYS = CANNABIS_CATS.concat(GOODS_CATS);
  const CAT_DEMAND = { flower: 5, preroll: 3, vape: 3.2, concentrate: 1.0, edible: 3.5, tincture: 0.8, topical: 0.5 };

  // Brand stories the history plays out (all simulated): a value brand losing ground to the house brand, a vape brand
  // launched in March, a premium extract brand that cut prices in August, seltzers that sell in summer.
  const BRANDS = [
    { id: "fern", name: "Fernwick Farms", kind: "cannabis", color: "#2f7d4f", story: "Premium flower; steady." },
    { id: "marrow", name: "Marrow Ridge", kind: "cannabis", color: "#a3783c", story: "Value flower, losing share to the house brand all year." },
    { id: "lantern", name: "Lantern Leaf", kind: "cannabis", color: "#d39b2a", story: "Mid-priced flower and pre-rolls; steady." },
    { id: "bayleaf", name: "Bayleaf Select", kind: "cannabis", color: "#1f6f6b", house: true, story: "The store's house brand: lowest cost, pushed on the floor, growing." },
    { id: "halcyon", name: "Halcyon Extracts", kind: "cannabis", color: "#6b4fa0", story: "Premium vapes and concentrates; cut shelf prices 15% on Aug 10, 2026 (wholesale cost fell 10%)." },
    { id: "quill", name: "Quillback Labs", kind: "cannabis", color: "#3a6fb0", launch: dayOf(2026, 3, 2), story: "Vape brand launched in the store on Mar 2, 2026; also sells a 510 battery." },
    { id: "kettle", name: "Kettle & Pine", kind: "cannabis", color: "#b5523b", story: "Chocolates, caramels and gummies; steady." },
    { id: "sunday", name: "Sunday Tonic", kind: "cannabis", color: "#3c9bb0", story: "Seltzers, tinctures, capsules and topicals; seltzers peak in summer." },
    { id: "dock", name: "Dockside Supply", kind: "goods", color: "#7a7f87", story: "Papers, wraps, grinders, glass and storage." },
    { id: "merch", name: "Bayleaf merch", kind: "goods", color: "#9a8f6a", house: true, story: "Hats and tees; a December gift bump." },
  ];
  const BI = Object.fromEntries(BRANDS.map((b, i) => [b.id, i]));
  const PRICE_CUT = dayOf(2026, 8, 10);

  // [name, brand, category, grams, mg THC, shelf price today, wholesale cost today, % THC]
  // Adult-use edibles, tinctures, capsules and infused topicals are capped at 10 mg/serving and 100 mg/package.
  const ROWS = [
    ["Velvet Morning 3.5 g", "fern", "flower", 3.5, 0, 55, 29, 27.4], ["Cedar Kush 3.5 g", "fern", "flower", 3.5, 0, 52, 27, 25.9],
    ["Velvet Morning 7 g", "fern", "flower", 7, 0, 98, 52, 27.0], ["Fernwick pre-roll 1 g", "fern", "preroll", 1, 0, 15, 7.5, 26.0],
    ["Harbor Haze 3.5 g", "marrow", "flower", 3.5, 0, 35, 19, 19.5], ["Old Mill OG 7 g", "marrow", "flower", 7, 0, 60, 33, 18.9],
    ["Marrow Ridge shake 14 g", "marrow", "flower", 14, 0, 85, 48, 17.2], ["Marrow pre-roll 5-pack 2.5 g", "marrow", "preroll", 2.5, 0, 28, 15, 18.0],
    ["Tidewater Diesel 3.5 g", "lantern", "flower", 3.5, 0, 45, 24, 22.6], ["Blue Crab Crumble 3.5 g", "lantern", "flower", 3.5, 0, 48, 25, 23.8],
    ["Susquehanna Sativa 3.5 g", "lantern", "flower", 3.5, 0, 44, 23, 21.1], ["Lantern pre-roll 1 g", "lantern", "preroll", 1, 0, 12, 6, 22.0],
    ["Bay Breeze 3.5 g", "bayleaf", "flower", 3.5, 0, 38, 13, 23.0], ["Bay Breeze 14 g", "bayleaf", "flower", 14, 0, 125, 46, 22.5],
    ["Bayleaf pre-roll 1 g", "bayleaf", "preroll", 1, 0, 10, 3.5, 21.5], ["Bayleaf gummies 100 mg", "bayleaf", "edible", 0, 100, 18, 6.5, 0],
    ["Live resin cart 1 g", "halcyon", "vape", 1, 0, 60, 34, 84], ["Live rosin 1 g", "halcyon", "concentrate", 1, 0, 68, 39, 74],
    ["Badder 1 g", "halcyon", "concentrate", 1, 0, 50, 28, 79], ["Halcyon disposable 0.5 g", "halcyon", "vape", 0.5, 0, 38, 21, 82],
    ["Quillback cart 0.5 g", "quill", "vape", 0.5, 0, 32, 18, 85], ["Quillback cart 1 g", "quill", "vape", 1, 0, 52, 29, 86],
    ["Quillback all-in-one 1 g", "quill", "vape", 1, 0, 50, 28, 83], ["Quillback 510 battery", "quill", "battery", 0, 0, 20, 8, 0],
    ["Sea salt caramels 100 mg", "kettle", "edible", 0, 100, 22, 11, 0], ["Dark chocolate 100 mg", "kettle", "edible", 0, 100, 24, 12, 0],
    ["Berry gummies 100 mg", "kettle", "edible", 0, 100, 20, 9.5, 0], ["Sleepy gummies 50 mg", "kettle", "edible", 0, 50, 16, 7.5, 0],
    ["Sunday seltzer 10 mg", "sunday", "edible", 0, 10, 6, 2.8, 0], ["Sunday tincture 100 mg", "sunday", "tincture", 0, 100, 30, 15, 0],
    ["Sunday capsules 100 mg", "sunday", "tincture", 0, 100, 28, 13.5, 0], ["Relief balm 100 mg", "sunday", "topical", 0, 100, 35, 15, 0],
    ["Body lotion 100 mg", "sunday", "topical", 0, 100, 28, 12, 0],
    ["Rolling papers, king", "dock", "accessory", 0, 0, 3, 1, 0], ["Hemp wraps 2-pack", "dock", "accessory", 0, 0, 4, 1.5, 0],
    ["Grinder, 4-piece", "dock", "accessory", 0, 0, 25, 9, 0], ["Glass hand pipe", "dock", "accessory", 0, 0, 22, 7, 0],
    ["Lighter", "dock", "accessory", 0, 0, 3, 1, 0], ["Smell-proof stash bag", "dock", "accessory", 0, 0, 18, 6, 0],
    ["Bayleaf hat", "merch", "apparel", 0, 0, 28, 9, 0], ["Bayleaf tee", "merch", "apparel", 0, 0, 24, 8, 0],
  ];
  const PRODUCTS = ROWS.map(([name, brand, cat, g, mg, price, cost, pot], i) => {
    const cannabis = CANNABIS_CATS.includes(cat);
    return {
      id: "P" + (100 + i), i, name, brand: BI[brand], cat, g, mg, price, cost, pot, cannabis,
      bucket: !cannabis ? null : cat === "flower" || cat === "preroll" ? "flower" : cat === "vape" || cat === "concentrate" ? "concentrate" : "thc",
      tax: cannabis ? R.tax : cat === "battery" ? R.taxESD : R.taxGeneral,
      taxKind: cannabis ? "cannabis" : cat === "battery" ? "esd" : "general",
      pop: 1 / Math.sqrt(price / 40),   // cheaper sizes sell more often
    };
  });
  const brandName = (b) => BRANDS[b].name;

  // ---- simulated market dynamics (history only; "today" values are the table above)
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  function brandPop(b, d) {
    const id = BRANDS[b].id, f = d / TODAY;
    if (BRANDS[b].launch != null && d < BRANDS[b].launch) return 0;
    switch (id) {
      case "marrow": return 1.35 - 0.75 * f;
      case "bayleaf": return 0.45 + 0.85 * f;
      case "halcyon": return d >= PRICE_CUT ? 1.45 : 1.0;
      case "quill": return 1.2 * clamp01((d - BRANDS[b].launch) / 60);
      case "sunday": return 1 + 0.35 * Math.max(0, Math.cos(2 * Math.PI * (d - dayOf(2026, 7, 15)) / 365));
      case "fern": return 1 + 0.08 * f;
      default: return 1;
    }
  }
  // Shelf prices drifted down ~7% a year and wholesale ~9% a year (simulated price compression); Halcyon's August cut.
  function priceAt(p, d) {
    if (!p.cannabis) return p.price;
    let x = p.price * (1 + 0.07 * (TODAY - d) / 365);
    if (BRANDS[p.brand].id === "halcyon" && d < PRICE_CUT) x /= 0.85;
    return Math.round(x * 100) / 100;
  }
  function costAt(p, d) {
    if (!p.cannabis) return p.cost;
    let x = p.cost * (1 + 0.09 * (TODAY - d) / 365);
    if (BRANDS[p.brand].id === "halcyon" && d < PRICE_CUT) x /= 0.90;
    return Math.round(x * 100) / 100;
  }

  // ---- calendar: day-of-week, a mild annual cycle, and the days that matter in cannabis retail (simulated sizes)
  const DOW = [0.9, 0.85, 0.88, 0.95, 1.0, 1.25, 1.2];          // Sun..Sat
  function holidaysFor(year) {
    const tg = (() => { const d = new Date(Date.UTC(year, 10, 1)); const off = (4 - d.getUTCDay() + 7) % 7; return 1 + off + 21; })(); // 4th Thursday of Nov
    return [
      { key: "420", label: "4/20", m: 4, d: 20, mult: 2.3 },
      { key: "jul3", label: "July 3", m: 7, d: 3, mult: 1.25 },
      { key: "jul4", label: "July 4", m: 7, d: 4, mult: 1.1 },
      { key: "greenwed", label: "Green Wednesday", m: 11, d: tg - 1, mult: 1.7 },
      { key: "thanks", label: "Thanksgiving (closed)", m: 11, d: tg, closed: true },
      { key: "blackfri", label: "Black Friday", m: 11, d: tg + 1, mult: 1.25 },
      { key: "dec23", label: "Dec 23", m: 12, d: 23, mult: 1.2 },
      { key: "xmas", label: "Christmas (closed)", m: 12, d: 25, closed: true },
      { key: "nye", label: "New Year's Eve", m: 12, d: 31, mult: 1.3 },
    ].map((h) => Object.assign(h, { day: dayOf(year, h.m, h.d) }));
  }
  const HOLIDAYS = [2025, 2026, 2027].flatMap(holidaysFor);
  const HOLIDAY_KEYS = [...new Set(HOLIDAYS.filter((h) => !h.closed).map((h) => h.key))];
  const holidayOn = (d) => HOLIDAYS.find((h) => h.day === d) || null;
  const dow = (d) => dateOf(d).getUTCDay();
  const annual = (d) => 1 + 0.05 * Math.cos(2 * Math.PI * (d - dayOf(2026, 7, 15)) / 365);
  // Store hours 10:00–23:00; relative traffic by hour (shared by history and the live day)
  const HOURS = { open: 10, close: R.closeHour };
  const hourWeight = (h) => h < 12 ? 0.5 : h < 16 ? 0.8 : h < 19 ? 1.3 : 0.9;
  const WEIGHT_MIN = (() => { let s = 0; for (let h = HOURS.open; h < HOURS.close; h++) s += hourWeight(h) * 60; return s; })();

  root.Catalog = { DAY0, TODAY, dayOf, dateOf, CAT, CANNABIS_CATS, GOODS_CATS, CAT_KEYS, CAT_DEMAND, BRANDS, BI, PRODUCTS, brandName, brandPop, priceAt, costAt,
    PRICE_CUT, DOW, HOLIDAYS, HOLIDAY_KEYS, holidayOn, dow, annual, HOURS, hourWeight, WEIGHT_MIN };
})(typeof window !== "undefined" ? window : globalThis);
