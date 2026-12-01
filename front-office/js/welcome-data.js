/* welcome-data.js — Front Office Workbench welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "front-office", title: "Front Office Workbench", eyebrow: "Baseball · player evaluation",
  tagline: "A baseball front office in your browser: grade any MLB regular against his position, value a contract with an aging curve, see what wins are worth at the gate, and price every seat in a simulated ballpark.",
  tags: ["Baseball"],
  data: { kind: "mixed", label: "Real MLB data + simulation",
    note: "Player analysis uses **real public data**: Statcast and leaderboards via Baseball Savant, and the MLB Stats API. Stuff+ and catcher framing are Stellar Grove models. Ticket pricing runs on a **simulated club**. Not affiliated with or endorsed by MLB." },
  what: [
    "The workbench brings together four jobs a front office does. Player analysis grades every regular against others at his position, with percentiles, trends, pitch arsenals and similar player-seasons.",
    "The other three tools turn performance into money: what a contract should be worth as a player ages, how extra wins bring fans to the ballpark, and how to price seats game by game.",
  ],
  inside: [
    { name: "Player analysis", text: "Percentiles within position, trends, arsenals, compare and similar seasons.", go: '.mode[data-tab="player"]' },
    { name: "Contract value", text: "Project WAR with an aging curve and price a contract year by year.", go: '.mode[data-tab="contract"]' },
    { name: "Win value", text: "What an extra win is worth in attendance and revenue for a club.", go: '.mode[data-tab="win"]' },
    { name: "Ticket pricing", text: "Price every seat in a simulated ballpark and backtest the season.", go: '.mode[data-tab="tickets"]' },
  ],
  steps: [
    "Choose a tool from the tabs in the top bar.",
    "In **Player analysis**, pick a position and season, search or rank the list on the left, and click a player to open his card.",
    "Press **+ Compare** on a card to line players up side by side.",
    "In **Contract value**, **Win value** and **Ticket pricing**, start from a player, club or game, then move the sliders. Every number updates as you drag.",
  ],
  tips: [
    "The URL keeps the tab and your settings, so you can bookmark or share a view.",
    "Each card's similar player-seasons are a quick way to find comparable players.",
  ],
  sharedHash: true, research: "https://research.stellargrove.com/#baseball",
  theme: "light", button: { append: "header.top", cls: "sgw-plain" },
};
