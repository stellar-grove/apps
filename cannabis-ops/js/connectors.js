/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Cannabis Ops",
 "intro": "The systems a Maryland cannabis business runs on: the state's seed-to-sale system, point of sale, accounting, banking, payroll, lab results, grow sensors and loyalty messaging.",
 "list": [
  {
   "id": "metrc",
   "name": "Metrc (seed-to-sale)",
   "system": "Maryland's state tracking system",
   "category": "Compliance",
   "direction": "both",
   "every": 15,
   "rate": [
    40,
    140
   ],
   "unit": "records",
   "entities": [
    "Packages",
    "Transfers",
    "Sales receipts",
    "Plant batches",
    "Harvests",
    "Lab results"
   ],
   "fields": [
    [
     "Label",
     "package.tag",
     "state tag on every package"
    ],
    [
     "Item.Name",
     "product.name",
     ""
    ],
    [
     "Quantity / UnitOfMeasure",
     "package.units",
     ""
    ],
    [
     "LabTestingState",
     "package.released",
     "only TestPassed can be sold"
    ],
    [
     "ManifestNumber",
     "manifest.id",
     "transfers between licensees"
    ],
    [
     "SalesReceipt.Transactions[]",
     "sale.lines",
     "reported for each sale"
    ]
   ],
   "sample": {
    "Label": "1A40E0100000000000012345",
    "Item": {
     "Name": "Bay Breeze 3.5 g"
    },
    "Quantity": 42,
    "UnitOfMeasure": "Each",
    "LabTestingState": "TestPassed",
    "PackagedDate": "2026-11-28"
   },
   "note": "Every package, plant batch, transfer and sale is reported to the state; the app reconciles its own counts against Metrc and flags anything off by more than 0.5%."
  },
  {
   "id": "pos",
   "name": "Point of sale",
   "system": "Register system at Bayleaf Wellness",
   "category": "Sales",
   "direction": "in",
   "every": 5,
   "rate": [
    20,
    70
   ],
   "unit": "tickets",
   "entities": [
    "Tickets",
    "Line items",
    "Customers (loyalty)",
    "Refunds"
   ],
   "fields": [
    [
     "ticket_id",
     "sale.id",
     ""
    ],
    [
     "customer_id",
     "customer.id",
     "loyalty members only"
    ],
    [
     "line.sku",
     "product.id",
     ""
    ],
    [
     "line.qty",
     "line.qty",
     ""
    ],
    [
     "tax.cannabis / tax.sales",
     "sale.taxC / taxG",
     ""
    ],
    [
     "tender",
     "sale.tender",
     "debit, cashless, cash"
    ]
   ],
   "sample": {
    "ticket_id": "T-884213",
    "customer_id": "M11873",
    "lines": [
     {
      "sku": "P112",
      "qty": 1,
      "price": 38.0
     }
    ],
    "tax": {
     "cannabis": 4.56,
     "sales": 0
    },
    "tender": "debit"
   },
   "note": ""
  },
  {
   "id": "gl",
   "name": "Accounting (general ledger)",
   "system": "Bookkeeping system",
   "category": "Finance",
   "direction": "out",
   "every": 60,
   "rate": [
    4,
    12
   ],
   "unit": "journal entries",
   "entities": [
    "Daily sales journal",
    "COGS",
    "Tax liabilities",
    "Intercompany"
   ],
   "fields": [
    [
     "sale.sub",
     "4000 Revenue: retail",
     ""
    ],
    [
     "sale.cogs",
     "5000 Cost of goods sold",
     "FIFO package cost"
    ],
    [
     "sale.taxC",
     "2310 Cannabis sales tax payable",
     "12%"
    ],
    [
     "sale.taxG",
     "2320 Sales tax payable",
     "6%"
    ],
    [
     "transfer.value",
     "1900 Due from affiliates",
     "eliminated in consolidation"
    ]
   ],
   "sample": {
    "date": "2026-12-03",
    "entity": "Bayleaf Wellness",
    "lines": [
     {
      "account": "4000",
      "credit": 28412.55
     },
     {
      "account": "5000",
      "debit": 14102.1
     },
     {
      "account": "2310",
      "credit": 3204.4
     }
    ]
   },
   "note": "Posts one summarised journal per entity per day, with intercompany accounts tagged so the combined P&L can eliminate them.",
   "fail": {
    "after": 40,
    "message": "Accounting connection expired: the sign-in token needs re-authorising.",
    "fix": "Re-authorised the accounting connection"
   }
  },
  {
   "id": "bank",
   "name": "Banking & cashless payments",
   "system": "Bank and cashless-ATM provider",
   "category": "Finance",
   "direction": "in",
   "every": 60,
   "rate": [
    3,
    15
   ],
   "unit": "transactions",
   "entities": [
    "Deposits",
    "Card settlements",
    "Cash pickups",
    "Fees"
   ],
   "fields": [
    [
     "settlement.amount",
     "deposit.amount",
     ""
    ],
    [
     "settlement.fee",
     "expense.payments",
     "feeds Payment & cash handling"
    ],
    [
     "batch_date",
     "deposit.date",
     ""
    ],
    [
     "armored_pickup.id",
     "cash.pickup",
     "cash-heavy business"
    ]
   ],
   "sample": {
    "batch_date": "2026-12-03",
    "amount": 21480.12,
    "fee": 214.8,
    "count": 312,
    "type": "debit settlement"
   },
   "note": ""
  },
  {
   "id": "payroll",
   "name": "Payroll & time clock",
   "system": "Payroll provider",
   "category": "People",
   "direction": "in",
   "every": 120,
   "rate": [
    10,
    40
   ],
   "unit": "timecards",
   "entities": [
    "Hours by role",
    "Wages",
    "Badge numbers"
   ],
   "fields": [
    [
     "employee.role",
     "payroll.line",
     "budtender, grower, extractor…"
    ],
    [
     "hours",
     "labor.hours",
     ""
    ],
    [
     "gross_pay",
     "expense.payroll or COGS labor",
     "production labor is capitalised into inventory"
    ],
    [
     "agent_id",
     "staff.badge",
     "state agent registration"
    ]
   ],
   "sample": {
    "employee": "E-2041",
    "role": "Extraction tech",
    "entity": "Bayleaf Labs",
    "hours": 8.0,
    "gross_pay": 232.0,
    "agent_id": "SIM-AG-55102"
   },
   "note": ""
  },
  {
   "id": "coa",
   "name": "Lab results (COAs)",
   "system": "Independent testing laboratory",
   "category": "Quality",
   "direction": "in",
   "every": 30,
   "rate": [
    0,
    4
   ],
   "unit": "certificates",
   "entities": [
    "Potency",
    "Contaminants",
    "Residual solvents",
    "Pass/fail"
   ],
   "fields": [
    [
     "sample_id",
     "batch.id",
     ""
    ],
    [
     "thc_total_pct",
     "batch.thc",
     ""
    ],
    [
     "panels[].result",
     "coa.panels",
     "pass / fail by panel"
    ],
    [
     "status",
     "package.released",
     "failures block sale"
    ]
   ],
   "sample": {
    "sample_id": "GB-2460",
    "thc_total_pct": 22.8,
    "panels": [
     {
      "name": "Total yeast & mold",
      "result": "pass"
     },
     {
      "name": "Pesticides",
      "result": "pass"
     }
    ],
    "status": "pass"
   },
   "note": ""
  },
  {
   "id": "sensors",
   "name": "Grow environment sensors",
   "system": "Room controllers at Bayleaf Farms",
   "category": "Operations",
   "direction": "in",
   "every": 1,
   "rate": [
    30,
    60
   ],
   "unit": "readings",
   "entities": [
    "Temperature",
    "Humidity",
    "CO2",
    "Lights"
   ],
   "fields": [
    [
     "room_id",
     "room.id",
     ""
    ],
    [
     "temp_f",
     "env.temp",
     ""
    ],
    [
     "rh_pct",
     "env.rh",
     "alarm above 58% in late flower"
    ],
    [
     "co2_ppm",
     "env.co2",
     ""
    ]
   ],
   "sample": {
    "room_id": "F5",
    "ts": "2026-12-04T14:20:00",
    "temp_f": 77.9,
    "rh_pct": 61.4,
    "co2_ppm": 1104
   },
   "note": ""
  },
  {
   "id": "loyalty",
   "name": "Loyalty & text messages",
   "system": "Messaging service",
   "category": "Marketing",
   "direction": "out",
   "every": 240,
   "rate": [
    50,
    400
   ],
   "unit": "contacts",
   "entities": [
    "Opted-in members",
    "Segments"
   ],
   "fields": [
    [
     "customer.id",
     "contact.external_id",
     ""
    ],
    [
     "customer.segment",
     "contact.tags",
     "regular, lapsing…"
    ],
    [
     "customer.texts",
     "contact.sms_opt_in",
     "only opted-in members are sent"
    ]
   ],
   "sample": {
    "external_id": "M11873",
    "tags": [
     "regular"
    ],
    "sms_opt_in": true
   },
   "note": ""
  }
 ]
};
