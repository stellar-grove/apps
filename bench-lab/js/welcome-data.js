/* welcome-data.js — Bench Lab welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "bench-lab", title: "Bench Lab", eyebrow: "Life sciences · lab information system",
  tagline: "A lab information system for a fictional assay core: find any sample from freezer to tube, design a 96-well plate, watch the instruments run and see the curves fit themselves.",
  tags: ["Curve fitting"],
  data: { kind: "simulated", label: "Simulated · fictional lab",
    note: "**Halyard Bio is fictional.** Its freezers, samples, instruments and readings are all simulated. The analysis (4PL dose-response fits, Z′ plate QC, growth rates, qPCR Ct and standard curves) is a JavaScript port of Stellar Grove research code and is tested against it." },
  what: [
    "Bench Lab follows an assay core's day: freezers that drift and alarm, lab members checking samples in and out, plates being designed and instrument runs whose readings arrive as time passes.",
    "When a run finishes, the analysis happens on the spot: dose-response curves with EC50s and confidence intervals, plate quality checks, and a calculator that shows how plate design changes the precision of the next experiment.",
  ],
  inside: [
    { name: "Overview", text: "Freezer temperatures, running instruments and recent activity.", go: "#/" },
    { name: "Freezers & samples", text: "Drill from freezer to shelf, rack, box and tube; click a tube for its history.", go: "#/freezers" },
    { name: "Plate designer", text: "Lay out compounds, doses and controls on a 96-well plate.", go: "#/plate" },
    { name: "Run monitor", text: "The plate reader and qPCR cycler running live, well by well.", go: "#/run" },
    { name: "Results", text: "4PL fits, EC50s with 95% intervals, Z′ and an edge-effect check.", go: "#/results" },
    { name: "Design calculator", text: "How doses, replicates and placement change EC50 precision.", go: "#/design" },
    { name: "Plasmid map", text: "A rotatable plasmid map you can turn to any feature.", go: "#/plasmid" },
  ],
  steps: [
    "Press **▶ Play** on the clock card. Freezer temperatures start to move and lab members check samples in and out; speed it up to as much as four simulated hours a second.",
    "Open **Freezers & samples** and click your way down to a single tube. Try the door-open demo to set off an alarm.",
    "In the **Plate designer**, paint wells or lay a dilution series, then start a run.",
    "Watch the **Run monitor**: the read head sweeps the plate and points land on the dose-response chart. Step the clock forward to finish faster.",
    "Open **Results** for the fitted curves and QC verdicts, then use the **Design calculator** to plan a better plate.",
  ],
  tips: [
    "Switch on **edge evaporation** or a **degraded positive control** in the plate designer and watch QC fail on purpose.",
    "**Space** plays and pauses; **n** steps the clock. **Share** copies a link to this exact moment.",
    "**Data connectors** shows how the app would sync with plate-reader and qPCR exports, freezer probes, a lab notebook and procurement. It's simulated too.",
  ],
  tour: true, toured: "hbbl-toured", research: "https://research.stellargrove.com/biosci/assay_fitting/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
