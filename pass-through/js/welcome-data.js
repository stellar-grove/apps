/* welcome-data.js — Who Pays? welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "pass-through", title: "Who Pays?", eyebrow: "Economics · prices",
  tagline: "Set a tariff, move the price of crude or merge two rivals, and see how much of it reaches the price you pay.",
  tags: ["Economics"],
  data: { kind: "mixed", label: "Real data + a simulated market",
    note: "Tariffs and gas prices use **real data from FRED** (BLS import price indexes, Federal Reserve H.10 exchange rates and EIA prices). The merger market is **simulated**. Methods follow Stellar Grove's research on tariffs, gasoline and mergers." },
  what: [
    "Who Pays? follows a cost from where it starts to the shelf. A tariff can be absorbed by the exporter, softened by the currency or passed on by retailers. A jump in crude reaches the pump at its own pace.",
    "Each tab is a simulator with the evidence beside it, so you can set your own assumptions and then check them against what the data shows.",
  ],
  inside: [
    { name: "Tariffs", text: "A shelf-price and incidence calculator, plus the evidence on who paid.", go: '.mode[data-tab="tariff"]' },
    { name: "Gas prices", text: "Pump vs crude since 2005, and how rises and falls pass through week by week.", go: '.mode[data-tab="gas"]' },
    { name: "Mergers", text: "Merge rivals in a simulated market and see the price effects.", go: '.mode[data-tab="merger"]' },
  ],
  steps: [
    "Pick a simulator from the tabs in the top bar.",
    "In **Tariffs**, start from a preset, then set the tariff rate, the imported share of the shelf price, how much the exporter absorbs, the currency and how much retailers pass on. The chart shows who pays the duty.",
    "In **Gas prices**, set a crude-oil shock and compare how quickly pump prices follow rises against falls.",
    "In **Mergers**, pick two or more firms to merge and choose how price sensitivity is measured, then read the predicted price changes.",
  ],
  tips: [
    "Gas prices tend to rise faster than they fall. Compare a $10 shock up with one down.",
    "The URL keeps the tab and settings, so you can bookmark or share a scenario.",
  ],
  sharedHash: true, research: "https://research.stellargrove.com/econ/tariffs/",
  theme: "light", button: { append: "header.top", cls: "sgw-plain" },
};
