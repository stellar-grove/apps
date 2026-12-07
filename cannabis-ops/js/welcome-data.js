/* welcome-data.js — Cannabis Ops welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "cannabis-ops", title: "Cannabis Ops", eyebrow: "Regulated retail · Maryland cannabis",
  tagline: "Run a fictional Maryland cannabis business with a dispensary, cultivator and processor licence in any combination, on Maryland's real, cited rules, through to a full P&L with and without Section 280E.",
  tags: ["Compliance"],
  data: { kind: "simulated", label: "Simulated business · real Maryland rules",
    note: "**Bayleaf Cannabis Co., its brands, buyers and customers are fictional**, and so are its 13 months of history. Maryland's rules (daily purchase limits, edible potency caps, taxes, seed-to-sale counts) are real and cited on the Rules page. Rules change: this is not legal or tax advice." },
  what: [
    "Cannabis Ops is an operating system for one owner with up to three Maryland licences. Each licence you turn on adds its own pages: a **dispensary** with a register and customer history, a **cultivator** with a live grow floor, and a **processor** turning trim into vapes, gummies and tinctures.",
    "With more than one licence, the businesses trade with each other, and the combined P&L takes those intercompany sales out. The tax pages show what Section 280E does to the bottom line.",
  ],
  inside: [
    { name: "Overview & licences", text: "Choose which licences the business holds; each adds its pages.", go: "#/" },
    { name: "Register", text: "Ring up sales against a member's history and the daily limit (dispensary).", go: "#/register" },
    { name: "Customers, brands & forecast", text: "History, favourites and a revenue forecast with a backtest (dispensary).", go: "#/customers" },
    { name: "Grow floor", text: "Every room's batch, lights and climate, live (cultivator).", go: "#/grow" },
    { name: "Production floor", text: "Trim to crude to distillate to carts and gummies (processor).", go: "#/lab" },
    { name: "P&L & taxes", text: "Opex, EBITDA and income tax with and without 280E.", go: "#/pnl" },
    { name: "Combined P&L", text: "Each entity's books, the eliminations and a transfer-price lever.", go: "#/group" },
    { name: "Maryland rules", text: "Every rule the app enforces, with its citation.", go: "#/rules" },
  ],
  steps: [
    "On the **Overview**, pick the licences the business holds. The menu changes to match; all three are on by default.",
    "Press **▶ Play** on the clock card. The store opens with the morning already done, and the grow and lab floors move with the clock.",
    "At the **Register**, look up a member, add items and watch the daily-limit meter fill. Non-cannabis items don't count toward the limit.",
    "Follow the product upstream: the **Grow floor** and **Schedule** for harvests, then the **Production floor** for extraction runs and a gummy batch that fails potency testing.",
    "Finish on **P&L & taxes** and, with more than one licence, the **Combined P&L**.",
  ],
  tips: [
    "Try to sell more than the daily limit at the register and watch the app stop you.",
    "Move the **transfer price** on the Combined P&L: it shifts profit between entities but not for the group.",
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment, licences included.",
    "**Data connectors** shows how the app would sync with Metrc, the register, the testing lab, room controllers and the books. It's simulated too.",
  ],
  tour: true, toured: "bwdo-toured",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
