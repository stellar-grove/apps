/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Dispatch Board",
 "intro": "The systems around a field-service dispatcher: customer requests, technician GPS, parts, invoicing and payments, accounting and customer text updates.",
 "list": [
  {
   "id": "crm",
   "name": "Customer requests",
   "system": "CRM, phone and web booking",
   "category": "Sales",
   "direction": "in",
   "every": 2,
   "rate": [
    0,
    3
   ],
   "unit": "jobs",
   "entities": [
    "Calls",
    "Web bookings",
    "Emergencies"
   ],
   "fields": [
    [
     "request_id",
     "call.id",
     ""
    ],
    [
     "address",
     "call.location",
     "geocoded to the town map"
    ],
    [
     "issue",
     "call.type",
     "no heat, leak, no AC"
    ],
    [
     "priority",
     "call.priority",
     "emergencies get the 90-minute window"
    ]
   ],
   "sample": {
    "request_id": "BR-44102",
    "issue": "no heat",
    "priority": "emergency",
    "address": "(fictional) 12 Harbor Ln"
   },
   "note": ""
  },
  {
   "id": "gps",
   "name": "Technician GPS",
   "system": "Vehicle telematics",
   "category": "Fleet",
   "direction": "in",
   "every": 1,
   "rate": [
    10,
    10
   ],
   "unit": "pings",
   "entities": [
    "Locations",
    "Ignition",
    "Speed"
   ],
   "fields": [
    [
     "vehicle_id",
     "tech.van",
     ""
    ],
    [
     "lat/lon",
     "tech.position",
     ""
    ],
    [
     "status",
     "tech.state",
     "driving, on site"
    ]
   ],
   "sample": {
    "vehicle_id": "VAN-04",
    "lat": 38.98,
    "lon": -76.49,
    "status": "driving"
   },
   "note": ""
  },
  {
   "id": "parts",
   "name": "Parts inventory",
   "system": "Warehouse and van stock",
   "category": "Inventory",
   "direction": "both",
   "every": 30,
   "rate": [
    2,
    12
   ],
   "unit": "movements",
   "entities": [
    "Van stock",
    "Parts used",
    "Reorders"
   ],
   "fields": [
    [
     "part_no",
     "part.sku",
     ""
    ],
    [
     "van",
     "part.location",
     ""
    ],
    [
     "qty_used",
     "job.parts",
     ""
    ]
   ],
   "sample": {
    "part_no": "IGN-220",
    "van": "VAN-04",
    "qty_used": 1
   },
   "note": ""
  },
  {
   "id": "invoice",
   "name": "Invoicing & payments",
   "system": "Invoicing and card payments",
   "category": "Finance",
   "direction": "both",
   "every": 15,
   "rate": [
    1,
    6
   ],
   "unit": "invoices",
   "entities": [
    "Invoices",
    "Payments",
    "Refunds"
   ],
   "fields": [
    [
     "job.id",
     "invoice.reference",
     ""
    ],
    [
     "job.labor + parts",
     "invoice.total",
     ""
    ],
    [
     "payment.status",
     "job.paid",
     ""
    ]
   ],
   "sample": {
    "reference": "BR-44102",
    "total": 289.0,
    "status": "paid"
   },
   "note": "",
   "fail": {
    "after": 50,
    "message": "Payments connection failing: the API key was revoked.",
    "fix": "Issued a new API key"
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
    "Service revenue",
    "Parts cost"
   ],
   "fields": [
    [
     "invoice.total",
     "4000 Service revenue",
     ""
    ],
    [
     "parts.cost",
     "5000 Cost of parts",
     ""
    ]
   ],
   "sample": {
    "date": "2026-11-30",
    "lines": [
     {
      "account": "4000",
      "credit": 14220.0
     }
    ]
   },
   "note": ""
  },
  {
   "id": "sms",
   "name": "Customer text updates",
   "system": "Messaging service",
   "category": "Customer",
   "direction": "out",
   "every": 5,
   "rate": [
    1,
    8
   ],
   "unit": "messages",
   "entities": [
    "ETAs",
    "On my way",
    "Job complete"
   ],
   "fields": [
    [
     "job.eta",
     "message.body",
     ""
    ],
    [
     "customer.phone",
     "message.to",
     "customers who opted in"
    ]
   ],
   "sample": {
    "to": "opted-in customer",
    "body": "Your technician is about 20 minutes away."
   },
   "note": ""
  }
 ]
};
