/* welcome-data.js — Modelling Playground welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "modelling-playground", title: "Modelling Playground", eyebrow: "Mathematical modelling · sandbox",
  tagline: "Six classic mathematical models you can change with your hands: drive a population into chaos, release predators and prey on a phase plane, and watch small colonies go extinct.",
  tags: ["Interactive"],
  data: { kind: "real", label: "Models, not data",
    note: "There's no dataset here: every chart is computed live in your browser from the model's equations and the parameters you set. The models follow the topics of Mike Mesterton-Gibbons' A Concrete Approach to Mathematical Modelling, with Stellar Grove's own scenarios and numbers." },
  what: [
    "The Modelling Playground turns textbook models into instruments. Each one asks a real question, such as how many checkouts a store should open or how hard a fishery can be fished, and lets you move the parameters to see the answer change.",
    "Several views are interactive: click a phase plane to start a new trajectory, or sweep a parameter to see a bifurcation diagram.",
  ],
  inside: [
    { name: "From order to chaos", text: "The logistic map: one dial takes a population from steady to cycles to chaos.", go: '#models [data-id="logistic"]' },
    { name: "Predators, prey and enrichment", text: "Feed the prey more and the system can tip into boom and bust.", go: '#models [data-id="predprey"]' },
    { name: "Competition", text: "Two species, one food supply: coexist, or does history pick the winner?", go: '#models [data-id="competition"]' },
    { name: "Why small populations die out", text: "Random births and deaths, and how many founders it takes to be safe.", go: '#models [data-id="extinction"]' },
    { name: "How many checkouts to open", text: "A queue at the tills: short waits without idle cashiers.", go: '#models [data-id="checkout"]' },
    { name: "Harvesting a fishery", text: "The best stock to keep, and why open access fishes it down.", go: '#models [data-id="harvest"]' },
  ],
  steps: [
    "Pick a model from the list on the left. Its question is at the top of the page.",
    "Switch between the views with the **tabs** above the chart.",
    "Move the **Parameters** on the right and watch the chart and the numbers below it update.",
    "Try a preset under **Try a scenario** for an interesting starting point, or press **reset** to go back to the defaults.",
    "On the phase-plane views, **click the chart** to start a new trajectory from that point.",
  ],
  tips: [
    "The URL keeps your settings, so you can bookmark or send a model exactly as you've set it.",
    "Each model links to a worked explainer at the bottom of the controls.",
  ],
  sharedHash: true, research: "https://research.stellargrove.com/explainers/",
  theme: "light", button: { append: "header.top", cls: "sgw-plain" },
};
