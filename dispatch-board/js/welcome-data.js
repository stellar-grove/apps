/* welcome-data.js — Dispatch Board welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "dispatch-board", title: "Dispatch Board", eyebrow: "Field service · dispatch",
  tagline: "Dispatch a fictional home-services company's technicians across a simulated town. Watch trucks on a live map and compare optimal, greedy and hand dispatch.",
  tags: ["Operations research"],
  data: { kind: "simulated", label: "Simulated · fictional company",
    note: "**Brightline Home Services and the town of Harlow Point are fictional.** Eight technicians, about 62 calls a day and a fifth of them emergencies, all simulated minute by minute. The assignment methods (Hungarian matching and greedy) are ported from Stellar Grove research, which compares them over 120 simulated days." },
  what: [
    "Dispatch Board is a dispatcher's screen. Calls come in through the day, from routine maintenance to emergencies, and trucks drive the street grid to reach them.",
    "You choose how calls are assigned. **Batch-optimal** holds calls for up to ten minutes and matches them all at once; **greedy** sends each call to the soonest arrival; or you can take over and dispatch by hand with ranked suggestions.",
  ],
  inside: [
    { name: "Dispatch board", text: "The live town map, the call queue and the technician roster.", go: "#/" },
    { name: "Technician app", text: "What a tech sees in the truck: ETA, next jobs, a checklist and photos.", go: "#/tech" },
    { name: "Day report", text: "Today's numbers next to the research's 120-day comparison.", go: "#/report" },
  ],
  steps: [
    "Press **▶ Play** on the clock card. Calls appear on the map; unassigned ones pulse. Solid lines are trucks driving now, dashed lines are planned trips.",
    "Pick an assignment method on the board: **batch-optimal**, **greedy** or **manual**.",
    "In manual mode, click a waiting call to see technicians ranked by arrival time, then assign one yourself.",
    "Open the **Technician app** to follow one truck's day, then the **Day report** to see on-time emergencies and miles driven.",
  ],
  tips: [
    "Run the same day under greedy and then batch-optimal: batch gets far more emergencies there on time and drives less.",
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with a CRM, telematics and billing. It's simulated too.",
  ],
  tour: true, toured: "bhdb-toured", research: "https://research.stellargrove.com/ops/dispatch_assign/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
