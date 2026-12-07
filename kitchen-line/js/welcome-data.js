/* welcome-data.js — Kitchen Line welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "kitchen-line", title: "Kitchen Line", eyebrow: "Hospitality · kitchen display system",
  tagline: "Run a fictional restaurant's Saturday dinner on a kitchen display: tickets age on the rail, stations back up, and you restaff the line live to keep food moving.",
  tags: ["Queueing"],
  data: { kind: "simulated", label: "Simulated · fictional restaurant",
    note: "**Copper & Tide Kitchen is fictional.** Its tickets follow the shape of a real evening, but every order and cook is simulated. The staffing formula (Erlang C) is ported from Stellar Grove research and checked against 200 simulated Saturday services." },
  what: [
    "Kitchen Line is the screen above the pass. Every ticket is fired to its stations the moment it's ordered, and each station is a queue: cooks can only have so many items going at once.",
    "You play the chef: watch the rail, spot the station that's falling behind and add a cook. Then plan next Saturday's staffing with the same queueing maths.",
  ],
  inside: [
    { name: "The pass", text: "The live ticket rail. Borders run green to amber to red as tickets age.", go: "#/" },
    { name: "Stations & staffing", text: "Add or remove cooks per station and watch the queues respond.", go: "#/stations" },
    { name: "Service report", text: "Tonight's ticket times next to the research's 200 simulated Saturdays.", go: "#/report" },
    { name: "Staffing planner", text: "The fewest cooks per station that keep waits under a target.", go: "#/planner" },
  ],
  steps: [
    "Press **▶ Play** on the clock card. Service is already under way; tickets slide onto **The pass** as they're ordered.",
    "Turn on **rush mode** to add 50% more tickets and watch which station backs up first.",
    "Go to **Stations & staffing** and add a cook where the queue is. The formula's predicted wait sits beside the real queue.",
    "Read the **Service report** to see how the night went, then size next Saturday in the **Staffing planner**.",
  ],
  tips: [
    "The cold station, with only two slots, is usually the first to back up in a rush.",
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with a POS, reservations and scheduling. It's simulated too.",
  ],
  tour: true, toured: "ctkl-toured", research: "https://research.stellargrove.com/ops/kitchen_queue/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
