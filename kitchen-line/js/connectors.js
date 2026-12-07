/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Kitchen Line",
 "intro": "The systems feeding a kitchen display: the point of sale, delivery and online orders, reservations, inventory and recipe costing, scheduling and accounting.",
 "list": [
  {
   "id": "pos",
   "name": "Point of sale",
   "system": "Restaurant POS",
   "category": "Orders",
   "direction": "in",
   "every": 1,
   "rate": [
    0,
    4
   ],
   "unit": "tickets",
   "entities": [
    "Dine-in tickets",
    "Modifiers",
    "Voids"
   ],
   "fields": [
    [
     "check_id",
     "ticket.id",
     ""
    ],
    [
     "items[].name",
     "ticket.items",
     ""
    ],
    [
     "items[].modifiers",
     "ticket.mods",
     "no onion, sub fries"
    ],
    [
     "course",
     "ticket.course",
     "fire on call"
    ]
   ],
   "sample": {
    "check_id": "CT-55120",
    "table": 12,
    "items": [
     {
      "name": "Crab cake",
      "modifiers": [
       "no aioli"
      ]
     }
    ],
    "course": 1
   },
   "note": ""
  },
  {
   "id": "delivery",
   "name": "Delivery & online orders",
   "system": "Delivery marketplaces and web ordering",
   "category": "Orders",
   "direction": "in",
   "every": 2,
   "rate": [
    0,
    3
   ],
   "unit": "orders",
   "entities": [
    "Delivery orders",
    "Pickup times"
   ],
   "fields": [
    [
     "order_id",
     "ticket.id",
     ""
    ],
    [
     "pickup_eta",
     "ticket.promised",
     "drives priority on the rail"
    ],
    [
     "platform",
     "ticket.channel",
     ""
    ]
   ],
   "sample": {
    "order_id": "DL-88410",
    "pickup_eta": "19:42",
    "items": 2,
    "platform": "web"
   },
   "note": "",
   "fail": {
    "after": 40,
    "message": "Delivery integration disconnected: tablet sign-in expired.",
    "fix": "Signed the delivery tablet back in"
   }
  },
  {
   "id": "resv",
   "name": "Reservations",
   "system": "Reservation book",
   "category": "Front of house",
   "direction": "in",
   "every": 15,
   "rate": [
    1,
    6
   ],
   "unit": "covers",
   "entities": [
    "Bookings",
    "Party sizes",
    "Seat times"
   ],
   "fields": [
    [
     "party_size",
     "forecast.covers",
     "feeds the staffing planner"
    ],
    [
     "time",
     "forecast.slot",
     ""
    ]
   ],
   "sample": {
    "time": "19:30",
    "party_size": 4,
    "status": "confirmed"
   },
   "note": ""
  },
  {
   "id": "inv",
   "name": "Inventory & recipe costing",
   "system": "Inventory system",
   "category": "Back of house",
   "direction": "out",
   "every": 30,
   "rate": [
    20,
    80
   ],
   "unit": "depletions",
   "entities": [
    "Ingredient depletion",
    "Waste",
    "86'd items"
   ],
   "fields": [
    [
     "ticket.items",
     "recipe.depletion",
     "by recipe card"
    ],
    [
     "waste",
     "inventory.waste",
     ""
    ],
    [
     "86",
     "menu.availability",
     ""
    ]
   ],
   "sample": {
    "item": "Crab cake",
    "depletes": [
     {
      "ingredient": "lump crab",
      "oz": 4
     }
    ]
   },
   "note": ""
  },
  {
   "id": "sched",
   "name": "Scheduling",
   "system": "Staff scheduling",
   "category": "People",
   "direction": "in",
   "every": 60,
   "rate": [
    2,
    6
   ],
   "unit": "shifts",
   "entities": [
    "Shifts",
    "Stations"
   ],
   "fields": [
    [
     "employee",
     "cook.id",
     ""
    ],
    [
     "station",
     "cook.station",
     "grill, sauté, fry, cold"
    ],
    [
     "start/end",
     "cook.shift",
     ""
    ]
   ],
   "sample": {
    "employee": "K-07",
    "station": "sauté",
    "start": "16:00",
    "end": "23:00"
   },
   "note": ""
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
    "Daily sales",
    "Tips",
    "Comps"
   ],
   "fields": [
    [
     "sales.food",
     "4000 Food sales",
     ""
    ],
    [
     "sales.bar",
     "4100 Beverage sales",
     ""
    ],
    [
     "tips",
     "2200 Tips payable",
     ""
    ]
   ],
   "sample": {
    "date": "2026-11-30",
    "lines": [
     {
      "account": "4000",
      "credit": 9120.0
     }
    ]
   },
   "note": ""
  }
 ]
};
