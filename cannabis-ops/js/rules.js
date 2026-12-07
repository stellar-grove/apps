/* rules.js — Maryland adult-use rules the prototype enforces, with their sources (checked November 2026).
   The dispensary, products, staff and customers are fictional; these rules are not. Not legal advice. */
(function (root) {
  "use strict";
  root.MD_RULES = {
    // Personal use amount per customer per day (Criminal Law §5-101; COMAR 14.17.12.04; MCA dispensary guidance).
    // The three amounts are alternatives: MCA guidance lists "1.5 ounces of flower product and a 1 gram vape cartridge"
    // as a violation, so the app counts each purchase as a share of its category's limit and caps the sum at 100%.
    limits: { flower: 42.5, concentrate: 12, thc_mg: 750 },  // grams, grams, mg THC
    edible: { perServing: 10, perPackage: 100 },              // adult-use edibles, tinctures and capsules (mg THC); above either is high
                                                              // potency, for qualifying patients only. Infused non-edibles (topicals,
                                                              // vape cartridges) have no adult-use potency limit; topicals are still
                                                              // counted toward the 750 mg THC amount here (the conservative reading).
    tax: 0.12,                                                // sales and use tax on adult-use cannabis since July 1, 2025
    taxGeneral: 0.06,                                         // non-cannabis goods sold at a dispensary: papers, glass pipes, hemp, clothing, souvenirs
    taxESD: 0.12,                                             // electronic smoking devices (e.g. a 510 vape battery) and tobacco pipes
    minAge: 21,
    closeHour: 23,                                            // dispensaries may operate until 11 pm
    discrepancy: { pct: 0.005, investigateDays: 1, reportDays: 30 }, // >0.5% by category; begin within 1 business day; report if unresolved in 30 days
    grow: {
      canopyStandard: 300000, canopyMicro: 10000, outdoorFactor: 4,   // sq ft of indoor canopy; 1 indoor = 4 outdoor; every flowering tier counts
      maxTransferLbToDispensary: 50,                                  // usable cannabis per single transfer to a dispensary
      ownership: { grower: 1, processor: 1, dispensary: 4 },          // licences one person may own or control
      microProcessorLbYear: 1000,                                     // a micro processor processes under 1,000 lb a year
      notify24h: ["pesticides", "microbials other than total yeast & mold and total aerobic count", "vitamin E acetate"],
    },
    proc: {
      prohibitedAdditives: ["nicotine", "caffeine (other than naturally occurring, as in coffee, tea or chocolate)"],
      edibleWarning: "Effects of this product may be delayed by 4 or more hours.",
      label: ["net weight", "finished product lot number", "name of the licensee that packaged the product"],
    },
    sources: [
      ["MCA Dispensary Guidance (sales limits, vapes count as concentrate, edible packaging)", "https://cannabis.maryland.gov/Documents/2024_Laws_and_Regulations/7.16.24%20Dispensary%20Guidance.pdf"],
      ["COMAR 14.17.12.04 Dispensing (single-day personal use amount; seed-to-sale recording)", "https://dsd.maryland.gov/regulations/Pages/14.17.12.04.aspx"],
      ["MCA Dispensary Guidance, March 2025 (0.5% inventory discrepancy threshold)", "https://cannabis.maryland.gov/Documents/2025_Laws_and_Regulations/3.18.25%20Dispensary%20Guidance%20(1).pdf"],
      ["Comptroller of Maryland tax alert (cannabis sales tax 9% → 12%, July 1, 2025)", "https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/alerts/tax-alert-sales-and-use-tax-updates.pdf"],
      ["Comptroller of Maryland tax alert SUT-TA-JUL-28-2023 (non-cannabis goods at 6%; electronic smoking devices at 12%)", "https://www.marylandcomptroller.gov/legal-library/sut-ta-jul-28-2023-b.html"],
      ["MCA Canopy Guidance, July 30, 2026 (flowering tiers summed; 300,000 sq ft indoor cap; 1 indoor = 4 outdoor)", "https://cannabis.maryland.gov/Documents/2026_Laws_and_Regs/Canopy%20Guidance_FINAL_7.30.26.pdf"],
      ["MCA report on canopy and supply (micro growers capped at 10,000 sq ft)", "https://dlslibrary.state.md.us/publications/Exec/MCA/AB36-402(d)_2024.pdf"],
      ["MCA Growers Guidance, June 2024 (50 lb per transfer to a dispensary; share to unaffiliated licensees)", "https://cannabis.maryland.gov/Documents/2024_Laws_and_Regulations/6-18-2024%20Updated%20Guidance%20Docs/6.18.24%20Growers%20Guidance.pdf"],
      ["COMAR 14.17.10.03 Cannabis Grower Controls (plant identifiers and batches; weigh, document and destroy green waste; IPM)", "https://d1tvxue8o4w0fl.cloudfront.net/regulation/maryland-administrative-code/title-14-independent-agencies/subtitle-17-maryland-cannabis-administration/chapter-141710-cannabis-grower-operations/section-14171003-cannabis-grower-controls"],
      ["MCA, Effective Dates for Updated Testing Requirements, Feb 2025 (24-hour notice of certain failures; results in Metrc; remediation in Appendix J)", "https://cannabis.maryland.gov/Documents/2025%20Industry%20Licensees/Effective%20Dates%20for%20Updated%20Testing%20Requirements%202.10.25%20FINAL.pdf"],
      ["MCA Transfer of Ownership guidance (1 grower, 1 processor, 4 dispensaries per owner)", "https://mmcc.maryland.gov/Documents/2023%20_PDF_Files/Laws%20and%20Regulations/Transfer%20of%20Ownership,%20All%20Licensees.pdf"],
      ["MCA Regulations Q&A (high potency: over 10 mg THC a serving or 100 mg a package, patients only)", "https://cannabis.maryland.gov/Documents/2023%20_PDF_Files/Laws%20and%20Regulations/Webinar/Regulations%20Q%26A%20Webinar.pdf"],
      ["MCA Processor Guidance, June 2024 (edibles only in facilities with an edibles permit)", "https://cannabis.maryland.gov/Documents/2024_Laws_and_Regulations/6-18-2024%20Updated%20Guidance%20Docs/6.18.24%20Processor%20Guidance.pdf"],
      ["MCA General Information, All Licensees (labels; infused non-edible potency limits removed for adult use; vapes exempt from the 1 g package limit)", "https://cannabis.maryland.gov/Documents/2024_Laws_and_Regulations/6-18-2024%20Updated%20Guidance%20Docs/6.18.24%20Version%20General%20Information,%20All%20Licensees.pdf"],
      ["MCA General Information, March 2025 (edible packaging: resealable, delayed-effects warning)", "https://cannabis.maryland.gov/Documents/2025_Laws_and_Regulations/3.18.25%20Version%20General%20Information,%20All%20Licensees.pdf"],
      ["MCA Product Form and Dosage guide (prohibited additives; homogeneity)", "https://mmcc.maryland.gov:443/Documents/2021_Policy_Regulations/Acceptable-Product-Form-and-Dosage-Guide-April2021.pdf"],
      ["MCA bulletin, May 2024 (finished products tested by an independent lab before sale)", "https://mmcc.maryland.gov:443/Documents/2024_PDF_Files/bulletins/Final%20product%20testing%20requirements%20to%20Licensees%20MAS07MAY2024.pdf"],
      ["DOJ, April 2026: state-licensed medical marijuana to Schedule III; broader rescheduling hearing (adult-use remains Schedule I)", "https://www.justice.gov/opa/pr/justice-department-places-fda-approved-marijuana-products-and-products-containing-marijuana"],
      ["ABA, Federal Cannabis Rescheduling: Status Update (adult-use still subject to Section 280E)", "https://www.americanbar.org/groups/tort_trial_insurance_practice/resources/committee-articles/federal-cannabis-rescheduling-status-update/"],
      ["Maryland HB 837 (2022) fiscal note: state income tax subtraction modification for cannabis businesses", "https://mgaleg.maryland.gov/2022RS/fnotes/bil_0007/hb0837.pdf"],
      ["MCA guidance, June 2024 (hours extended to 11 pm)", "https://cannabis.maryland.gov/Documents/2024_Laws_and_Regulations/6-18-2024%20Updated%20Guidance%20Docs/6.18.24%20Dispensary%20Guidance.pdf"],
    ],
  };
})(typeof window !== "undefined" ? window : globalThis);
