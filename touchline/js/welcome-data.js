/* welcome-data.js — Touchline welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "touchline", title: "Touchline", eyebrow: "Youth soccer · game day",
  tagline: "A youth coach's game-day app: set the formation, run the clock, make subs and make sure every kid gets a fair share of minutes.",
  tags: ["Coaching"],
  data: { kind: "simulated", label: "Fictional team",
    note: "**Bay Ridge FC's U10 Comets, their players and opponents are fictional.** Goals during the game are simulated. There's no research step behind this one: it's a single page on the shared prototype kit." },
  what: [
    "Touchline is built for the sideline of a 7v7 game: two 25-minute halves, seven on the field and four on the bench.",
    "It keeps track of every child's minutes and positions as the clock runs, nudges you when someone has sat out too long, and plans an even rotation before kickoff.",
  ],
  inside: [
    { name: "Game day", text: "The formation board, bench, playing-time tracker and game log.", go: "#/" },
    { name: "Rotation planner", text: "An even rotation in 5- or 10-minute blocks, with a keeper each half.", go: "#/planner" },
    { name: "Season", text: "Each player's minutes against an even share across the season.", go: "#/season" },
  ],
  steps: [
    "Press **▶ Play** on the clock card to start the game clock. Use the speed buttons to run up to a game minute per second.",
    "On the **formation board**, drag a player onto another spot and the two swap positions.",
    "To make a sub, tap a player on the **bench**, then tap the player on the field they replace.",
    "Watch **Playing time**: each kid's minutes are coloured by whether they're on track for a fair share, and the bench lights up after 8 minutes sitting out.",
    "Before the next game, open the **Rotation planner** for a fair plan, and check the **Season** view for who is owed minutes.",
  ],
  tips: [
    "**Space** plays and pauses; **n** steps the clock.",
    "**Share** copies a link that replays the game, including every sub and swap.",
    "**Data connectors** shows how the app would sync with league registration, schedules, team chat and field status. It's simulated too.",
  ],
  tour: true, toured: "tlcm-toured",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
