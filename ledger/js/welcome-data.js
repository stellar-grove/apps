/* welcome-data.js — Ledger welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "ledger", title: "Ledger", eyebrow: "Personal finance",
  tagline: "A personal finance app for a fictional household: net worth with live simulated prices, holdings that flash as they move, budget rings and a retirement projection.",
  tags: ["Simulation"],
  data: { kind: "simulated", label: "Simulated prices · fictional household",
    note: "**The household, accounts, merchants and tickers are all fictional.** Prices follow a random-walk model through a simulated trading day, so nothing here is market data, and nothing here is financial advice." },
  what: [
    "Ledger puts a household's accounts, investments and spending in one place. Prices tick through a simulated trading day and card transactions arrive as they happen.",
    "Budgets show where the month stands at a glance, and the retirement page runs hundreds of simulated market paths from today's balances to show a range of outcomes rather than one number.",
  ],
  inside: [
    { name: "Net worth & holdings", text: "Accounts, live holdings and recent transactions.", go: "#/" },
    { name: "Budget", text: "This month's spending against each category's budget.", go: "#/budget" },
    { name: "Retirement projection", text: "200 simulated market paths from today's balances, with monthly saving.", go: "#/goals" },
  ],
  steps: [
    "The market opens on its own: prices start moving as soon as you close this page. Use the clock card in the sidebar to pause, speed up to a market hour per second, or jump a full trading day.",
    "On **Net worth & holdings**, watch the totals and holdings update; rows flash as prices move and new transactions appear.",
    "Open **Budget** and scroll through the rings. They turn amber past 85% of a budget and red past 100%.",
    "Go to **Retirement projection** to see the spread of outcomes from 200 simulated paths.",
  ],
  tips: [
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with banks, brokerages and cards. It's simulated too, and never asks for real credentials.",
  ],
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
