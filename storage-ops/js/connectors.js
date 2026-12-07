/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Storage Ops",
 "intro": "The systems a self-storage operator connects: gate access, payments, online rentals, lien and auction services, accounting and tenant protection.",
 "list": [
  {
   "id": "gate",
   "name": "Gate access control",
   "system": "Keypad and gate controller",
   "category": "Operations",
   "direction": "both",
   "every": 1,
   "rate": [
    2,
    12
   ],
   "unit": "events",
   "entities": [
    "Gate entries",
    "Access codes",
    "Lockouts"
   ],
   "fields": [
    [
     "keypad_code",
     "tenant.code",
     ""
    ],
    [
     "event",
     "access.event",
     "entry, exit, denied"
    ],
    [
     "unit_id",
     "unit.id",
     ""
    ],
    [
     "lockout",
     "tenant.overlocked",
     "delinquent tenants lose gate access"
    ]
   ],
   "sample": {
    "site": "Tidewater North",
    "event": "entry",
    "keypad_code": "****",
    "unit_id": "B-214",
    "ts": "2026-11-30T09:12:00"
   },
   "note": "Codes go out to the gate; entries come back to the app's site map."
  },
  {
   "id": "pay",
   "name": "Payments processor",
   "system": "Card and ACH processor",
   "category": "Finance",
   "direction": "in",
   "every": 15,
   "rate": [
    5,
    40
   ],
   "unit": "payments",
   "entities": [
    "Autopay charges",
    "Declines",
    "Refunds"
   ],
   "fields": [
    [
     "charge.amount",
     "payment.amount",
     ""
    ],
    [
     "charge.status",
     "payment.status",
     "declines feed collections"
    ],
    [
     "customer_ref",
     "tenant.id",
     ""
    ]
   ],
   "sample": {
    "customer_ref": "TN-30412",
    "amount": 129.0,
    "status": "succeeded",
    "method": "autopay card"
   },
   "note": ""
  },
  {
   "id": "web",
   "name": "Online rentals (website)",
   "system": "Reservation and move-in widget",
   "category": "Sales",
   "direction": "in",
   "every": 10,
   "rate": [
    0,
    6
   ],
   "unit": "reservations",
   "entities": [
    "Reservations",
    "Online move-ins",
    "Price quotes"
   ],
   "fields": [
    [
     "unit_type",
     "unit.size",
     ""
    ],
    [
     "quoted_rate",
     "pricing.street_rate",
     "from the pricing model"
    ],
    [
     "move_in_date",
     "tenant.move_in",
     ""
    ]
   ],
   "sample": {
    "unit_type": "10x10 climate",
    "quoted_rate": 149.0,
    "move_in_date": "2026-12-02",
    "promo": "First month $1"
   },
   "note": "",
   "fail": {
    "after": 45,
    "message": "Online rentals webhook failing: the website's signing secret was rotated.",
    "fix": "Updated the webhook signing secret"
   }
  },
  {
   "id": "lien",
   "name": "Lien notices & auctions",
   "system": "Lien notice and online auction service",
   "category": "Collections",
   "direction": "out",
   "every": 240,
   "rate": [
    0,
    5
   ],
   "unit": "notices",
   "entities": [
    "Pre-lien letters",
    "Lien notices",
    "Auction listings"
   ],
   "fields": [
    [
     "tenant.days_late",
     "notice.stage",
     "fictional policy timings"
    ],
    [
     "unit.id",
     "listing.unit",
     ""
    ],
    [
     "balance",
     "notice.amount",
     ""
    ]
   ],
   "sample": {
    "tenant": "TN-28810",
    "stage": "pre-lien letter",
    "balance": 412.0,
    "unit": "C-118"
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
    3,
    9
   ],
   "unit": "journal entries",
   "entities": [
    "Rent revenue",
    "Fees",
    "Deferred revenue"
   ],
   "fields": [
    [
     "rent.collected",
     "4000 Rental revenue",
     ""
    ],
    [
     "fees.late",
     "4100 Fee revenue",
     ""
    ],
    [
     "prepaid",
     "2400 Deferred revenue",
     ""
    ]
   ],
   "sample": {
    "date": "2026-11-30",
    "lines": [
     {
      "account": "4000",
      "credit": 18240.0
     },
     {
      "account": "4100",
      "credit": 620.0
     }
    ]
   },
   "note": ""
  },
  {
   "id": "protect",
   "name": "Tenant protection plans",
   "system": "Protection plan provider",
   "category": "Ancillary",
   "direction": "out",
   "every": 720,
   "rate": [
    5,
    30
   ],
   "unit": "enrolments",
   "entities": [
    "Enrolments",
    "Cancellations"
   ],
   "fields": [
    [
     "tenant.id",
     "enrolment.tenant",
     ""
    ],
    [
     "plan.coverage",
     "enrolment.coverage",
     ""
    ],
    [
     "premium",
     "ancillary.revenue",
     ""
    ]
   ],
   "sample": {
    "tenant": "TN-30412",
    "coverage": 2000,
    "premium": 12.0
   },
   "note": ""
  }
 ]
};
