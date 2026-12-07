/* welcome-data.js — Rent Roll welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "rent-roll", title: "Rent Roll", eyebrow: "Real estate · property management",
  tagline: "A property-management app for a fictional landlord: rent coming in through the month, a maintenance board you drag cards across, tenant chat, and the tenant's own portal.",
  tags: ["Operations"],
  data: { kind: "simulated", label: "Simulated · fictional landlord",
    note: "**Harborview Property Co., its three buildings and its tenants are fictional.** Payments, repair requests and messages are simulated. There's no research step behind this one: it's a single page on the shared prototype kit." },
  what: [
    "Rent Roll covers both sides of renting. The landlord sees every unit across three buildings, who has paid this month, and the repairs in progress.",
    "The tenant gets their own portal to pay rent and request repairs, and whatever they do there shows up on the landlord's screens straight away.",
  ],
  inside: [
    { name: "Portfolio & rent", text: "Every unit, this month's collections and who is late.", go: "#/" },
    { name: "Maintenance", text: "A drag-and-drop board of work orders from new to done.", go: "#/maintenance" },
    { name: "Tenant chat", text: "Message threads with tenants.", go: "#/chat" },
    { name: "Tenant portal", text: "A tenant's view: pay rent, request a repair, see the lease.", go: "#/portal" },
  ],
  steps: [
    "Press **▶ Play** on the clock card. Rent is due on the 1st and late after the 5th; payments arrive as the month goes on.",
    "Watch **Portfolio & rent** fill in as tenants pay. Late units stand out, and the status pill counts them.",
    "Open **Maintenance** and drag a work order from one column to the next. New requests arrive from tenants; vendors move cards as they work.",
    "Switch to the **Tenant portal**, pay rent or file a repair as the tenant, then go back to the landlord pages to see it appear.",
  ],
  tips: [
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with accounting, payments and screening services. It's simulated too.",
  ],
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
