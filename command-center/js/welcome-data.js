/* welcome-data.js — Hospital Command Center welcome page content (rendered by js/welcome.js) */
window.SG_WELCOME = {
  id: "command-center", title: "Hospital Command Center", eyebrow: "Healthcare operations · live simulation",
  tagline: "Run a fictional 500-bed health system hour by hour: census and forecasts, weather and surge scenarios, early warning on deteriorating patients, staffing gaps and the money.",
  tags: ["Forecasting", "Finance"],
  data: { kind: "simulated", label: "Simulated · fictional system",
    note: "**Calloway Bay Health is fictional:** a 500-bed medical center and five offsite sites. Every patient, nurse, storm and dollar is simulated hour by hour by a model whose numbers are checked against Stellar Grove's Python reference. The integrations and HL7/FHIR feed are mock-ups and never connect to a real system." },
  what: [
    "The Command Center is the screen a hospital's operations team watches all day. Patients arrive, move between units and go home; season, weather and events push demand up or down; staffing and finances follow.",
    "On top of the live simulation it forecasts the next few days with honest uncertainty, flags patients who are quietly getting worse, predicts tomorrow's discharges and tests operational levers before you pull them.",
  ],
  inside: [
    { name: "Command overview", text: "The system map, headline KPIs and a live event feed.", go: "#/" },
    { name: "Census & forecast", text: "Every unit by site and wing, with 120-path Monte Carlo forecasts.", go: "#/census" },
    { name: "Patient watch", text: "NEWS2 and qSOFA on every inpatient, with an alert queue to escalate.", go: "#/patients" },
    { name: "Staffing", text: "Each unit's shift grid against forecast census; click a shift to fill it.", go: "#/staffing" },
    { name: "Bed planning", text: "Who's likely to go home tomorrow, graded 24 hours later.", go: "#/beds" },
    { name: "Recommended actions", text: "Five levers simulated 72 hours ahead against doing nothing.", go: "#/actions" },
    { name: "Environment & scenarios", text: "Surge, storm and event presets, or build your own.", go: "#/environment" },
    { name: "Finance", text: "Live unit economics, case mix, a flexible budget and the annual plan.", go: "#/finance" },
  ],
  steps: [
    "Press **▶ Play** on the clock card in the sidebar, or step **+1h** / **+1d**. Census, vital signs, alerts, staffing and money all move with the clock.",
    "Read the **Command overview** first: red cards need attention.",
    "Go to **Environment & scenarios** and start a respiratory surge or a storm, then step forward a day.",
    "Watch the effect in **Census & forecast** and **Staffing**, escalate alerts in **Patient watch**, and see which levers help most in **Recommended actions**.",
    "Finish in **Finance** to see what the day cost. The pages under Reference explain how the model works.",
  ],
  tips: [
    "**Space** plays and pauses; **n** steps one hour.",
    "**Share** copies a link that rebuilds this exact hour, scenario included.",
    "Pick a site under **Sites** in the sidebar to see just that hospital's census.",
    "**HL7 / FHIR feed** shows every admission, transfer and alert as the messages a real EHR would send.",
  ],
  tour: () => Tour.start(), toured: "cbcc-toured", research: "https://research.stellargrove.com/hospital/command_center/",
  theme: "auto", button: { after: ".topbar .spacer", cls: "btn small" },
};
