/* welcome-data.js — Growing Season Planner welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "growing-season", title: "Growing Season Planner", eyebrow: "Agriculture · Songrove Botanicals",
  tagline: "Pick a planting date so maize flowers before the heat, put solar panels over a crop, add bees, or plan an intercrop and cover crop.",
  tags: ["Agriculture"],
  data: { kind: "simulated", label: "Simulated case studies",
    note: "Every tab runs on **Songrove Botanicals' synthetic case studies**: simulated data with planted truths, calibrated to published values but not field observations. The planting-date weather is a simulated seasonal curve, not a real place's climate. For planning, not agronomic advice." },
  what: [
    "The planner covers four decisions a grower faces in a season. Each tab is a small model you can steer, with the case study's findings beside it.",
    "Planting date weighs heat and humidity at flowering against your frost dates. Solar panels trade shade for yield, crop by crop. Pollinators show where more bees pay. Rotation covers intercropping and cover-crop legacies.",
  ],
  inside: [
    { name: "Planting date", text: "Pollen viability lost by planting date, under your heat, humidity and frost dates.", go: '.mode[data-tab="plant"]' },
    { name: "Solar panels", text: "Yield response to shade by crop, and why bigger arrays run warmer.", go: '.mode[data-tab="panels"]' },
    { name: "Pollinators", text: "Yield against bee visits, and where more bees pay most.", go: '.mode[data-tab="bees"]' },
    { name: "Rotation", text: "Intercropping against fertilizer, and cover-crop legacy by climate.", go: '.mode[data-tab="rotation"]' },
  ],
  steps: [
    "Choose a planner from the tabs in the top bar.",
    "In **Planting date**, set the planting date, days to flowering, the hottest week's high, humidity and any warming, plus your last spring and first fall frost. The chart shows how much pollen viability each date loses.",
    "In **Solar panels**, choose a crop, then set how much light the panels block, the size of the installation and how dry the season is. In **Pollinators**, choose a crop and the number of bee visits.",
    "In **Rotation**, set the fertilizer rate, then pick a climate and cover crop to see the effect on the next crop.",
  ],
  tips: [
    "Add a couple of degrees of warming on the planting-date tab and watch dry sites suffer far more than humid ones.",
    "The URL keeps the tab, so you can bookmark or share a view.",
  ],
  sharedHash: true, research: "https://research.stellargrove.com/songrove/",
  theme: "light", button: { append: "header.top", cls: "sgw-plain" },
};
