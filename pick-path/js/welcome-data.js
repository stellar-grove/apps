/* welcome-data.js — Pick Path welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "pick-path", title: "Pick Path", eyebrow: "Logistics · warehouse picking",
  tagline: "Run a fictional fulfillment center's pick floor: six pickers walk live routes while you change how orders are routed, batched and slotted, and see what each choice does to throughput.",
  tags: ["Operations research"],
  data: { kind: "simulated", label: "Simulated · fictional warehouse",
    note: "**Northgate Fulfillment is fictional.** Its twelve aisles, roughly 7,700 pick faces, orders and pickers are simulated second by second. The routing policies are ported from Stellar Grove research, and every drawn route is checked to be exactly as long as its policy says." },
  what: [
    "Pick Path shows a warehouse floor from above. Orders arrive at about the rate six pickers can handle, get batched onto carts and are walked along a route chosen by the policy you pick.",
    "Because the floor runs close to capacity, the rules matter: the wrong routing, batch size or slotting builds a backlog you can see.",
  ],
  inside: [
    { name: "Pick floor", text: "The live floor: carts walking their routes and stopping to scan every pick.", go: "#/" },
    { name: "Handheld", text: "A picker's scanner. Switch on manual scanning and scan each pick yourself.", go: "#/handheld" },
    { name: "Team board", text: "Lines per hour by picker over the last hour, re-ranked live.", go: "#/team" },
    { name: "Routing lab", text: "One pick list routed four ways, drawn as walked.", go: "#/routes" },
  ],
  steps: [
    "Press **▶ Play** on the clock card. Each dot on the **Pick floor** is a picker walking a computed route; the dots ahead of it are its remaining picks.",
    "Change the **routing policy**, **batch size** or **slotting** on the floor page. New carts follow the new rules, and the backlog and status show the effect.",
    "Open the **Routing lab** to compare S-shape, largest gap and the optimised route on the same list. Change the list size to see when each one wins.",
    "Try a picker's job in the **Handheld** view, then check the **Team board** to see who is fastest.",
  ],
  tips: [
    "Slotting fast movers near pack-out tends to save more walking than any routing rule. Try it.",
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with a WMS, order feed and labour system. It's simulated too.",
  ],
  tour: true, toured: "ngpp-toured", research: "https://research.stellargrove.com/ops/pick_routing/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
