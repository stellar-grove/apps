/* cases.js — the case studies behind Selvedge's ROI page: what each one is, the plan, and its arithmetic.
   math(id, A) returns the lines of each estimate; check.js requires their totals to equal Plant.roi(A) exactly. The maker is
   fictional; systems are named generically (storefront, shop-floor control, email/SMS, helpdesk, attribution). */
(function (root) {
  "use strict";
  const pct = (v) => Math.round(v * 1000) / 10 + "%";
  const LIST = [
    { id: "1", title: "Capacity-aware demand and production planning", short: "Capacity planning", w: "Day 60–90", conf: "Medium", live: "#/plan", liveLabel: "Planning lab and plant floor",
      problem: "The plant has fixed capacity: about 750 pairs a day across seven lines and a six-machine wash house, against several hundred SKUs once fits, washes and sizes multiply out. When demand outruns capacity the cost shows up as backorders, multi-week waits and one-star reviews, and a viral moment can force a colorway to be re-sequenced months early. Every jean depends on one denim mill, so a bad call ripples through the whole supply chain.",
      data: ["Storefront orders and pre-orders", "Attribution: traffic and spend", "Insider SMS sign-up velocity", "Shop-floor control: standard minutes, throughput and downtime by line"],
      approach: ["A hierarchical probabilistic forecast at style level, pulled down to fit, wash and size curve.", "A spike detector on pre-order and social velocity that triggers a re-plan.", "A weekly capacity-constrained optimisation (mixed-integer program) turning forecast demand into cut, sew and wash loads against line minutes, washer batches and fabric on hand.", "The plan reported as buy / cut / hold recommendations with service-level trade-offs, not one number."],
      plan: [["Days 1–30", "Warehouse joining orders, pre-orders and shop-floor data; baseline forecast error and backorders by SKU family", "Baseline weighted MAPE, backorder days"], ["Days 31–60", "Probabilistic denim forecast with size curves; spike detector live", "Forecast error vs baseline (target −20%)"], ["Days 61–90", "Weekly capacity-constrained cut plan run alongside planners for one product family", "Fill rate, days in “awaiting fulfillment”, fabric turns"]],
      bench: "AI forecasting cuts forecast error 20–50% and lost sales by up to 65%; autonomous planning runs 10–20% less inventory (McKinsey). The estimate uses well under both." },
    { id: "2", title: "Cross-category lifetime value and next-best product", short: "CLV & next product", w: "Day 45–60", conf: "Medium-high", live: "#/clv", liveLabel: "Customer value",
      problem: "The brand started in one category and is growing in others, with a points-and-referral program and SMS early-access drops but no subscriptions. Repeat revenue comes from moving customers across categories (a gi buyer to jeans, a jeans buyer to boots), and a viral moment brought in a cohort whose long-term value nobody knows.",
      data: ["Storefront order history", "Email/SMS engagement", "Loyalty points and referral events", "Attribution: acquisition source"],
      approach: ["Score every customer's lifetime value (BG/NBD or gradient-boosted).", "A next-category propensity model built on category-transition sequences: the most likely next product line and fit.", "Both pushed to the email platform as profile properties driving cross-category, fit-check, next-purchase-window and win-back flows.", "Viral vs community cohorts compared to decide how much to spend chasing virality."],
      plan: [["Days 1–30", "Lifetime value and category-transition matrix; cohort report (viral vs core)", "12-month repeat rate by entry category"], ["Days 31–60", "Scores synced to email; three flows launched with a 10% holdout", "Flow revenue per recipient vs holdout"], ["Days 61–90", "Extend to SMS early-access targeting; monthly refresh", "Incremental revenue per Insider, cross-category purchase rate"]],
      bench: "Personalisation most often lifts revenue 10–15%, range 5–25% (McKinsey). Email flows earn ~41% of email revenue from 5.3% of sends; clothing flows convert at 1.62% vs 0.97% for campaigns (Klaviyo). The holdout measures the result directly." },
    { id: "3", title: "Promotion and markdown depth optimisation", short: "Markdown depth", w: "Day 60–90", conf: "Medium-low", live: "#/markdown", liveLabel: "Markdown depth",
      problem: "Discounts are applied by tag tiers (15%, 40%, 50%, final sale, last chance), so every SKU gets one of a few depths whatever its stock position or price sensitivity. Roughly 30% of the catalogue sits on a clearance path.",
      data: ["Storefront variant prices, compare-at prices and discount tags", "Order history across past promotions", "Stock position from the capacity plan"],
      approach: ["Price elasticity by style and size with hierarchical Bayesian models that pool across similar SKUs.", "A markdown optimiser recommending the shallowest discount that clears target stock before the season or capacity window closes.", "Made-to-order SKUs excluded: if the plant can simply make fewer, they rarely need discounting."],
      plan: [["Days 1–30", "Promotion history audit; discount depth vs sell-through by tag", "Baseline gross margin on promoted units"], ["Days 31–60", "Elasticity estimates; recommended depths for the next sale", "Forecast vs realised units"], ["Days 61–90", "A/B or matched-market test on one sale event", "Margin dollars per promoted unit, sell-through"]],
      bench: "No apparel pricing benchmark was found, so this rests on assumptions. A consumer-goods analogue saw +4–5% EBITDA in a first year of promotion analytics (McKinsey): directional only." },
    { id: "4", title: "Factory-to-customer quality loop", short: "Quality loop", w: "Day 60–90", conf: "Medium", live: "#/quality", liveLabel: "Quality loop",
      problem: "A defect in one wash was found from documents and complaints after customers had already received it. The seconds line is big enough to need its own channel. The shop floor timestamps every operation on every bundle, but nothing links those records to returns, tickets and reviews.",
      data: ["Shop-floor control: bundle, operation, operator, line and timestamp", "Seconds grading", "Helpdesk tickets", "Return reason codes", "Reviews"],
      approach: ["Give every shipped unit (or at least every cut lot) its bundle path, then model return and complaint rates against line, operation, operator tenure, wash batch and fabric roll.", "Statistical process control so a drifting measurement is caught at the line within days, not after a season of complaints.", "LLM classification of tickets and reviews into structured defect codes, keyed to the factory.", "Operator learning curves to target training for a workforce hired without prior sewing skills."],
      plan: [["Days 1–30", "Join key from order line to cut lot or bundle; defect taxonomy from tickets and returns", "% of returns traceable to a lot"], ["Days 31–60", "Defect attribution model; control charts for the top three operations", "Seconds rate by line, detection lag"], ["Days 61–90", "Alerts live; first corrective-action cycle closed", "Seconds rate, quality-related return rate"]],
      bench: "Assumption-based: a 20% cut in the seconds rate and 15% fewer quality returns. The bigger prize, catching the next wash-level defect before a season of complaints, isn't in the number." },
    { id: "5", title: "Ship dates from the production queue", short: "Ship-date promises", w: "Day 30–45", conf: "Medium", live: "#/checkout", liveLabel: "Checkout promise",
      problem: "Complaints cluster on orders stuck two to four weeks in “awaiting shipping”, holiday orders that missed the holiday, and support that only answers with a bot. The problem isn't too little automation: customers get no credible ship date, and high-stakes tickets aren't escalated.",
      data: ["Storefront order status", "Shop-floor control: work-in-process position and line throughput", "Carrier tracking", "Helpdesk tickets"],
      approach: ["A survival or quantile-regression model predicting ship date from queue position and line throughput.", "The date shown on product and order pages.", "Proactive email/SMS delay notes when the predicted date slips.", "A helpdesk rule sending stalled, high-value or gift-deadline orders to a person, not the bot."],
      plan: [["Days 1–30", "Ship-date model on historical orders; “where is my order” baseline", "Ship-date error (P50 / P90 days)"], ["Days 31–60", "Proactive delay messages; helpdesk escalation rules", "Order-status tickets per 1,000 orders"], ["Days 61–90", "Ship dates shown on site for made-to-order SKUs", "Cancellations on delayed orders, one-star share"]],
      bench: "Support AI agents resolve a median 48% of conversations, 64% at about $0.90 per resolution for one vendor (vendor-run benchmark). Fastest to deliver and the most visible to customers." },
    { id: "6", title: "Owned marketing mix model with incrementality tests", short: "Marketing mix", w: "Day 90–120", conf: "Low",
      problem: "Demand comes from founder storytelling, earned social, patriotic sale events, podcasts and a growing slice of AI-search traffic, with one person running paid media. Last-click and platform ROAS can't separate a viral post from paid spend in the same week.",
      data: ["Attribution: spend and platform exports", "Storefront daily revenue by region", "Calendar of earned-media moments and drops", "Podcast appearance dates"],
      approach: ["A Bayesian marketing mix model with explicit event terms for viral and PR moments.", "Calibration with geo-holdout tests run by the in-house buyer.", "Budget-response curves the media-buying agent uses as guardrails."],
      plan: [["Days 1–30", "Two years of daily spend and revenue; event calendar", "Data coverage"], ["Days 31–60", "First model fit with backtest", "Out-of-sample error"], ["Days 61–120", "Two geo-holdout tests; reallocation recommendation", "Incremental ROAS by channel, cost per incremental order"]],
      bench: "No benchmark found: the least certain estimate in the set. Slow because it needs holdout tests, not because it matters less." },
    { id: "7", title: "Cross-fit size recommender", short: "Size recommender", w: "Day 90+", conf: "Medium-low", live: "#/size", liveLabel: "Size recommender",
      problem: "The flagship jean comes in four fits by four washes alongside other lines, and customers return one cut to try another. Reviews report sizing up one or two sizes and conflicting fabric weights on the product page. Across apparel, 53% of retailers name size and fit as the top return reason.",
      data: ["Storefront exchange chains (fit A size 34 → fit B size 34)", "Return reasons", "Spec measurements per style from the shop floor", "Boot size exchanges"],
      approach: ["A Bayesian fit model in the style of SizeFlags, trained on the brand's own exchange paths.", "A “you wear X in this fit, so try Y in that one” widget on product pages.", "Product data clean-up (conflicting weights and measurements) as part of the same work."],
      plan: [["Days 1–30", "Exchange-path analysis; product spec clean-up", "Fit-return share baseline"], ["Days 31–60", "Recommender model; offline validation", "Predicted vs actual kept size"], ["Days 61–90+", "On-site A/B test on denim product pages", "Fit-related return rate, conversion"]],
      bench: "53% of apparel retailers name size/fit as the top return reason; online apparel returns run ~24% (Coresight). SizeFlags-style recommenders robustly reduced size returns in large A/B tests (arXiv 2106.03532)." },
    { id: "8", title: "Whole-line capacity and channel allocation", short: "Channel allocation", w: "Day 60–90", conf: "Medium (simulated)", live: "#/channels", liveLabel: "Channels",
      problem: "Tees, hoodies, outerwear and jeans compete for one apparel plant's hours; gis, no-gi and team orders for the gi mill; boots and belts for the boot shop. Seven channels compete for the units. When a plant is short, deciding which category gets the hours and which channel gets the units by margin and commitments, rather than first come, first served, changes what the same plants earn, and tells you whether a new channel (wholesale, a city store) is worth signing.",
      data: ["Shop-floor hours and standard minutes by plant", "Storefront and drop sales by category", "Team, collab and event orders with due dates", "Unit costs and channel prices"],
      approach: ["Contribution per plant-hour by category and per unit by channel.", "A weekly plan making committed orders first, then the forecast in order of contribution per plant-hour, with stock ahead of planned peaks.", "Allocation of scarce units by commitment, then unit contribution.", "What-if runs for new channels and extra shifts before committing."],
      plan: [["Days 1–30", "Plant-hours and margins by category and channel; first-come baseline", "Contribution per plant-hour, fill by channel"], ["Days 31–60", "Weekly allocation plan run alongside the planners", "Contribution vs baseline, late team orders"], ["Days 61–90", "What-if for one new channel or shift", "Net contribution of the what-if"]],
      bench: "Measured in this app's whole-line simulation (margin-aware vs first come on the same plants and demand) and scaled to the revenue slider. Not part of the seven-study total." },
    { id: "J1", title: "SKU × channel forecasting for a big-box retail launch", short: "Retail forecast", w: "Day 60–90", conf: "Medium", brand: true, live: "#/retail", liveLabel: "Retail launch",
      problem: "The sister nutrition brand created retail-only pack sizes for a national big-box launch, sells shake four-packs and single sachets, and adds limited seasonal flavours. New pack sizes have no history and seasonal flavours end abruptly: both defeat run-rate planning.",
      data: ["Retailer POS and replenishment feeds", "Marketplace sales", "Direct-to-consumer subscriptions", "Co-packer lead times"],
      approach: ["A hierarchical forecast across SKU, channel and region.", "New pack sizes forecast from analogue products and price per serving.", "Lifecycle curves for seasonal flavours.", "Co-packer quantities set by safety-stock optimisation."],
      plan: [["Days 1–30", "Unified channel data; baseline fill rate", "Fill rate, days of supply"], ["Days 31–60", "Retailer forecasts plus a new-pack analogue model", "Forecast accuracy by SKU × channel"], ["Days 61–90", "Production recommendations for the next co-packer cycle", "Fill rate, seasonal write-offs"]],
      bench: "One food and beverage company: forecast accuracy +10–12%, finished goods −6–8%, fill rate +3–5% (McKinsey). The estimate uses the low end." },
    { id: "J2", title: "Trade-promotion and podcast-code incrementality", short: "Promotion lift", w: "Day 90+", conf: "Medium-low", brand: true,
      problem: "Retail promotions are expensive and hard to read, and marketing runs through a founder podcast and a network of third-party podcast discount codes. Each code is a natural attribution key most brands don't have.",
      data: ["Retailer POS and promotion calendars", "Direct orders with discount codes", "Marketplace advertising"],
      approach: ["Promotion lift from retailer POS, with baselines adjusted for cannibalisation and pantry loading.", "Code-level incrementality: new customers vs discount-seekers who'd have bought anyway.", "A combined spend-response model across trade, podcasts and marketplace ads."],
      plan: [["Days 1–30", "Promotion and code history audit", "Trade spend as % of gross"], ["Days 31–60", "Lift models", "Incremental units per promotion dollar"], ["Days 61–90+", "Recommendations for the next retail promotion calendar and podcast renewals", "New-customer share by code"]],
      bench: "Some consumer-goods firms spend up to 20% of gross revenue on promotions; one company's first year of promotion analytics added 1–2% sales and 4–5% EBITDA (McKinsey)." },
    { id: "J3", title: "Subscription health monitoring and churn save", short: "Subscription churn", w: "Day 30–60", conf: "Low", brand: true,
      problem: "The brand offers about 10% subscribe-and-save. After a website relaunch, complaints described a customer who couldn't log in to manage a subscription and was charged several hundred dollars. Platform changes are when subscriptions break.",
      data: ["Subscription platform events (renewals, skips, cancels)", "Login failures", "Charge disputes", "Helpdesk tickets"],
      approach: ["Anomaly detection on failed logins, skip and cancel spikes and charge disputes, especially around platform changes.", "A churn-risk model triggering save offers: a flavour swap, a pause instead of a cancel, a pack-size change."],
      plan: [["Days 1–30", "Monitoring dashboards and alerts", "Chargebacks per 1,000 renewals"], ["Days 31–60", "Churn model", "Monthly churn"], ["Days 61–90", "Save-offer tests with holdouts", "Save rate"]],
      bench: "No credible churn-reduction benchmark was found: assumptions only. Fastest of the three, least evidence." },
  ];

  /* lines: [label, working, value]; value lines sum to the annual estimate; cash is one-time and separate */
  function math(id, A, netAlloc) {
    const R = A.revenue, cm = A.contrib, J = A.jf_revenue, jm = A.jf_contrib, $ = (v) => "$" + Math.round(v).toLocaleString("en-US");
    switch (id) {
      case "1": { const inv = R * A.inventory_pct, cash = inv * 0.10; return { lines: [
        ["Sales recaptured", `${$(R)} × 5% lost to backorders × 20% recaptured × ${pct(cm)} contribution`, R * 0.05 * 0.20 * cm],
        ["Carrying cost saved", `${$(inv)} stock × 10% less × ${pct(A.carry)} carrying cost`, cash * A.carry]], cash, cashNote: `${$(inv)} stock × 10% less` }; }
      case "2": return { lines: [["Lift on owned channels", `${$(R)} × 25% via email/SMS × 5% lift × ${pct(cm)} contribution`, R * 0.25 * 0.05 * cm]] };
      case "3": return { lines: [["Shallower discounts", `${$(R)} × 30% on promotion × 2 points less discount × (1 − 25% lost volume)`, R * 0.30 * 0.02 * (1 - 0.25)]] };
      case "4": { const kept = R * A.return_rate * 0.10 * 0.15; return { lines: [
        ["Fewer seconds", "151,000 pairs × 3% seconds × $70 lost × 20% fewer", 755 * 250 * 0.80 * 0.03 * 70 * 0.20],
        ["Quality returns kept", `${$(R)} × ${pct(A.return_rate)} returned × 10% quality × 15% fewer × ${pct(cm)}`, kept * cm],
        ["Return handling", `${$(kept)} ÷ $120 a unit × $15 handling`, kept / 120 * 15]] }; }
      case "5": { const orders = R / A.aov; return { lines: [
        ["Tickets deflected", `${Math.round(orders).toLocaleString("en-US")} orders × 15% ticket × 40% order-status × 30% deflected × $5`, orders * 0.15 * 0.40 * 0.30 * 5],
        ["Cancellations avoided", `${$(R)} × 20% made to order × 5% cancel × half avoided × ${pct(cm)}`, R * 0.20 * 0.05 * 0.5 * cm]] }; }
      case "6": return { lines: [["Media reallocation", `${$(R)} × 8% paid media × 5% more efficient`, R * 0.08 * 0.05]] };
      case "7": { const fr = R * 0.50 * A.return_rate * 0.53 * 0.10; return { lines: [
        ["Return handling", `${$(R)} × 50% denim & boots × ${pct(A.return_rate)} returned × 53% fit × 10% fewer ÷ $120 × $15`, fr / 120 * 15],
        ["Refunds kept", `${$(fr)} avoided × half would be refunds × ${pct(cm)}`, fr * 0.5 * cm]] }; }
      case "8": return { lines: [["Margin-aware allocation", `${$(R)} × the simulation's gain as a share of revenue`, netAlloc || 0]] };
      case "J1": { const cash = J * 0.20 * 0.06; return { lines: [
        ["Fill rate +3%", `${$(J)} × 3% × ${pct(jm)} contribution`, J * 0.03 * jm],
        ["Carrying cost saved", `${$(J)} × 20% stock × 6% less × ${pct(A.carry)}`, cash * A.carry]], cash, cashNote: `${$(J)} × 20% stock × 6% less` }; }
      case "J2": return { lines: [["Sales +1%", `${$(J)} × 1% × ${pct(jm)}`, J * 0.01 * jm], ["Trade spend", `${$(J)} × 10% trade spend × 5% more efficient`, J * 0.10 * 0.05]] };
      case "J3": return { lines: [["Churners saved", `${$(J)} × 30% subscription × 50% churn × 10% saved × ${pct(jm)}`, J * 0.30 * 0.50 * 0.10 * jm]] };
    }
    return { lines: [] };
  }
  function total(id, A, netAlloc) { let s = 0; for (const l of math(id, A, netAlloc).lines) s += l[2]; return s; }
  root.CaseStudies = { LIST, math, total };
})(window);
