/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Rent Roll",
 "intro": "The systems around a small property manager: rent payments, tenant screening, maintenance vendors, accounting, listings and utility meters.",
 "list": [
  {
   "id": "rent",
   "name": "Rent payments",
   "system": "ACH and card processor",
   "category": "Finance",
   "direction": "in",
   "every": 15,
   "rate": [
    0,
    6
   ],
   "unit": "payments",
   "entities": [
    "Rent",
    "Late fees",
    "Returns"
   ],
   "fields": [
    [
     "unit",
     "lease.unit",
     ""
    ],
    [
     "amount",
     "payment.amount",
     ""
    ],
    [
     "status",
     "payment.status",
     "returned payments reopen the balance"
    ]
   ],
   "sample": {
    "unit": "Harborview 3B (fictional)",
    "amount": 1650.0,
    "status": "settled"
   },
   "note": ""
  },
  {
   "id": "screen",
   "name": "Tenant screening",
   "system": "Screening service",
   "category": "Leasing",
   "direction": "in",
   "every": 240,
   "rate": [
    0,
    2
   ],
   "unit": "reports",
   "entities": [
    "Applications",
    "Screening results"
   ],
   "fields": [
    [
     "applicant_id",
     "application.id",
     ""
    ],
    [
     "recommendation",
     "application.result",
     "only the summary is stored"
    ]
   ],
   "sample": {
    "applicant_id": "AP-2210",
    "recommendation": "meets criteria"
   },
   "note": "Only the screening summary comes into the app."
  },
  {
   "id": "vendor",
   "name": "Maintenance vendors",
   "system": "Vendor work-order portal",
   "category": "Maintenance",
   "direction": "both",
   "every": 30,
   "rate": [
    0,
    4
   ],
   "unit": "work orders",
   "entities": [
    "Dispatches",
    "Status",
    "Invoices"
   ],
   "fields": [
    [
     "ticket.id",
     "work_order.reference",
     ""
    ],
    [
     "vendor",
     "work_order.vendor",
     ""
    ],
    [
     "status",
     "ticket.status",
     "kanban column"
    ],
    [
     "invoice",
     "ticket.cost",
     ""
    ]
   ],
   "sample": {
    "reference": "MT-1182",
    "vendor": "(fictional) Bayside Plumbing",
    "status": "scheduled"
   },
   "note": "",
   "fail": {
    "after": 40,
    "message": "Vendor portal webhook failing: endpoint returned 401.",
    "fix": "Refreshed the webhook credentials"
   }
  },
  {
   "id": "gl",
   "name": "Accounting",
   "system": "Bookkeeping system",
   "category": "Finance",
   "direction": "out",
   "every": 60,
   "rate": [
    2,
    6
   ],
   "unit": "journal entries",
   "entities": [
    "Rent income",
    "Repairs",
    "Security deposits"
   ],
   "fields": [
    [
     "rent.collected",
     "4000 Rental income",
     ""
    ],
    [
     "repairs",
     "6100 Repairs & maintenance",
     ""
    ],
    [
     "deposits",
     "2300 Security deposits held",
     ""
    ]
   ],
   "sample": {
    "date": "2026-11-30",
    "lines": [
     {
      "account": "4000",
      "credit": 21450.0
     }
    ]
   },
   "note": ""
  },
  {
   "id": "list",
   "name": "Listings",
   "system": "Listing syndication",
   "category": "Leasing",
   "direction": "out",
   "every": 240,
   "rate": [
    0,
    3
   ],
   "unit": "listings",
   "entities": [
    "Vacancies",
    "Photos",
    "Asking rent"
   ],
   "fields": [
    [
     "unit.vacant",
     "listing.active",
     ""
    ],
    [
     "unit.asking",
     "listing.rent",
     ""
    ]
   ],
   "sample": {
    "unit": "Harborview 1A (fictional)",
    "rent": 1525.0,
    "active": true
   },
   "note": ""
  },
  {
   "id": "meters",
   "name": "Utility meters",
   "system": "Smart meters",
   "category": "Utilities",
   "direction": "in",
   "every": 60,
   "rate": [
    4,
    12
   ],
   "unit": "reads",
   "entities": [
    "Water",
    "Electric (common areas)"
   ],
   "fields": [
    [
     "meter_id",
     "meter.id",
     ""
    ],
    [
     "reading",
     "meter.reading",
     ""
    ],
    [
     "leak_flag",
     "maintenance.alert",
     "opens a ticket"
    ]
   ],
   "sample": {
    "meter_id": "W-3B",
    "reading": 18412,
    "leak_flag": false
   },
   "note": ""
  }
 ]
};
