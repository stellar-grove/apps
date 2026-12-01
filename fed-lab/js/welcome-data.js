/* welcome-data.js — Fed Policy Lab welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "fed-lab", title: "Fed Policy Lab", eyebrow: "Economics · monetary policy",
  tagline: "Write your own monetary policy rule and see where it would have set interest rates since 1990, then ask the yield curve how likely a recession is at any horizon.",
  tags: ["Economics"],
  data: { kind: "real", label: "Real FRED data",
    note: "Built on **real data from FRED**: the Federal Reserve, BEA, BLS, CBO, the University of Michigan, the U.S. Treasury and NBER recession dates. All modelling runs in your browser. Not investment advice." },
  what: [
    "**Policy rules** lets you be the Fed. A rule sets the interest rate from how far inflation and unemployment are from where you want them. Set your own and compare it with the rate the Fed actually set, month by month.",
    "**Recession signal** looks at the gap between long- and short-term Treasury rates. When it turns negative, recessions have tended to follow, and the lab refits that relationship for any horizon from 3 to 24 months.",
  ],
  inside: [
    { name: "Policy rules", text: "Your rule against the actual funds rate, how far behind the curve it was, and the inputs.", go: '.mode[data-tab="rules"]' },
    { name: "Recession signal", text: "The yield-curve spread, recession probability over time, and probability by spread.", go: '.mode[data-tab="curve"]' },
  ],
  steps: [
    "Open **Policy rules** and start from a preset under **Start from a rule**: Taylor, balanced, inertial, hawk or dove.",
    "Adjust the sliders: the **neutral real rate** (r*), the **inflation target**, how strongly the rule responds to the **inflation** and **unemployment gaps**, and its **inertia**.",
    "Switch the chart between the rule against the funds rate, how far **behind the curve** policy was, and the inflation and jobs inputs.",
    "Open **Recession signal**, pick a horizon and read the probability of a recession that many months ahead.",
  ],
  tips: [
    "Compare the balanced rule with the actual rate through 2021–22 to see how far behind the curve policy fell.",
    "The URL keeps the tab and settings, so you can bookmark or share a rule.",
  ],
  sharedHash: true, research: "https://research.stellargrove.com/econ/fed/",
  theme: "light", button: { append: "header.top", cls: "sgw-plain" },
};
