/* welcome-data.js — Storage Ops welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "storage-ops", title: "Storage Ops", eyebrow: "Self storage · operations & revenue",
  tagline: "Run a fictional three-facility self-storage operator in your browser: watch every unit on live site maps, set street rates, raise rents on long-time tenants and chase overdue accounts.",
  tags: ["Revenue management"],
  data: { kind: "simulated", label: "Simulated · fictional operator",
    note: "**Tidewater Self Storage is fictional.** Its 812 units, tenants, gate traffic and payments are simulated in five-minute steps from a seed. The pricing and rate-increase models were built and checked in Python first; the late-fee, overlock and lien timings are an invented policy, not any state's lien law." },
  what: [
    "Storage Ops is the back office of a small self-storage business. Three facilities run continuously: renters arrive, tenants come and go through the gate, bills go out on the 1st and unpaid accounts work their way through collections.",
    "The revenue pages turn that activity into decisions. Each unit size is priced as a queue that turns renters away when it's full, and every long-tenured tenant gets an estimate of the rent increase that pays best once move-outs and re-renting are counted.",
  ],
  inside: [
    { name: "Portfolio overview", text: "Occupancy, revenue and alerts across all three facilities.", go: "#/" },
    { name: "Site maps", text: "Millbrook, Riverside Pike and Route 3 Commons drawn unit by unit. Drag, zoom and click any unit.", go: "#/map/MLB" },
    { name: "Gate & access", text: "Today's keypad entries, denied codes and who is on site.", go: "#/access" },
    { name: "Units & rates", text: "Street vs in-place rent and how many renters each size turns away.", go: "#/units" },
    { name: "Street-rate pricing", text: "Slide a size's rate, jump to the best one and apply it to the live sim.", go: "#/pricing" },
    { name: "Rate increases", text: "Tenants paying under street, with each one's best increase net of churn.", go: "#/ecri" },
    { name: "Collections", text: "Late fee, overlock, pre-lien notice and lien sale, each on schedule.", go: "#/collections" },
    { name: "Finance", text: "Revenue, expenses and net operating income.", go: "#/finance" },
    { name: "Rent a unit", text: "The tenant's side: pick a size, see the unit, sign and get a gate code.", go: "#/rent" },
  ],
  steps: [
    "Press **▶ Play** on the clock card in the sidebar. Rentals, move-outs, gate traffic and billing start moving; use the speed buttons to run up to two simulated days a second, or **+1h** / **+1d** to step.",
    "Open a **site map** to watch it live: tenants walk from the keypad to their unit, new rentals sweep in and overdue units get overlocked.",
    "Go to **Units & rates** to see which sizes are full and turning renters away, then open **Street-rate pricing** for that size, find the best rate and press apply. The simulation's demand changes straight away.",
    "Use **Rate increases** to review tenants paying under street rate and send increases, then follow late accounts through **Collections**.",
    "Check the results on **Finance**, or try the business from a customer's side in **Rent a unit**.",
  ],
  tips: [
    "**Space** plays and pauses the clock; **n** steps it forward.",
    "**Share** copies a link that rebuilds this exact moment, including what you've changed.",
    "**↺** on the clock card restarts the simulation; **◐** switches light and dark.",
    "**Data connectors** (under Reference) shows how the app would sync with a gate controller, payments, online reservations, lien auctions and bookkeeping. It's simulated too.",
  ],
  tour: true, toured: "twso-toured", research: "https://research.stellargrove.com/ops/storage_pricing/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
