/* welcome-data.js — Selvedge welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "selvedge", title: "Selvedge", eyebrow: "Manufacturing · apparel",
  tagline: "Run a fictional American-made apparel maker from sewing line to customer: a denim plant's season against fixed capacity, honest ship dates at checkout, the whole line across three plants and seven sales channels, and what the data-science work would be worth.",
  tags: ["Operations research", "Retail"],
  data: { kind: "simulated", label: "Simulated · fictional maker",
    note: "**Kennebec Works is fictional.** Its plants, products, customers and orders are simulated from seeds. The planning and allocation models are ported from Stellar Grove research and checked to reproduce it exactly; the case-study values are estimates from assumptions you can change." },
  what: [
    "The denim plant sews about 750 pairs a working day against demand that averages the same, so every sale and every viral moment builds a backlog. Sew only to order, or plan ahead with the spare days.",
    "Across the whole line, tees, hoodies, gis, boots and belts compete for three plants' hours, and seven channels compete for the units: web, insider drops, the factory store, events, team orders, collabs and an optional wholesale partner.",
  ],
  inside: [
    { name: "Plant floor", text: "The denim plant's season live: sewing lines, wash house, backlog, stock and a feed.", go: "#/" },
    { name: "Checkout promise", text: "The ship date a customer sees, from the queue or a static promise.", go: "#/checkout" },
    { name: "Quality loop", text: "Catch a drifting machine at the line, and trace a return back to the operation that made it.", go: "#/quality" },
    { name: "Commerce demos", text: "Size recommender, markdown depth, customer value and a retail launch: four more case studies you can drive.", go: "#/size" },
    { name: "Product line", text: "Nine categories in three plants: what each plant-hour earns and what each channel pays.", go: "#/line" },
    { name: "Channels", text: "A year of the whole line: where every unit goes, by allocation policy and what-if.", go: "#/channels" },
    { name: "Case studies & ROI", text: "The case studies with their arithmetic, on assumptions you can move.", go: "#/roi" },
  ],
  steps: [
    "Press **▶ Play** on the clock card and switch between **Sew to order** and the **Capacity-aware plan** on the plant floor.",
    "**Make a wash go viral** and see what a customer is told on **Checkout promise**.",
    "Open **Channels**: switch to **Margin-aware**, sign a **wholesale partner**, add a **second shift**, and scrub through the weeks.",
    "Finish on **Case studies & ROI** for what it's worth.",
  ],
  tips: [
    "**×36** runs a day a second; **+1w** jumps a week.",
    "**Space** plays and pauses; **n** steps a day. **Share** copies a link to this exact moment.",
    "**Data connectors** shows the systems this would sync with: storefront, shop-floor tracking, email, helpdesk. Simulated too.",
  ],
  tour: true, toured: "kdwl-toured", research: "https://research.stellargrove.com/ops/apparel_network/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
