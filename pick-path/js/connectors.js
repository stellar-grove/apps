/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Pick Path",
 "intro": "The systems around a pick floor: the warehouse management system, handheld scanners, order intake, carrier labels, labour and inventory.",
 "list": [
  {
   "id": "wms",
   "name": "Warehouse management system",
   "system": "WMS",
   "category": "Operations",
   "direction": "in",
   "every": 5,
   "rate": [
    5,
    40
   ],
   "unit": "orders",
   "entities": [
    "Orders",
    "Waves",
    "Pick lists"
   ],
   "fields": [
    [
     "order_no",
     "order.id",
     ""
    ],
    [
     "lines[].sku",
     "pick.sku",
     ""
    ],
    [
     "lines[].location",
     "pick.slot",
     "aisle-bay-level"
    ],
    [
     "priority",
     "order.priority",
     ""
    ]
   ],
   "sample": {
    "order_no": "NG-781204",
    "lines": [
     {
      "sku": "SKU-2210",
      "location": "A07-03-B",
      "qty": 2
     }
    ],
    "priority": "standard"
   },
   "note": ""
  },
  {
   "id": "scan",
   "name": "Handheld scanners",
   "system": "Scanner fleet",
   "category": "Devices",
   "direction": "in",
   "every": 1,
   "rate": [
    30,
    90
   ],
   "unit": "scans",
   "entities": [
    "Pick confirms",
    "Short picks",
    "Locations"
   ],
   "fields": [
    [
     "device_id",
     "picker.device",
     ""
    ],
    [
     "barcode",
     "pick.sku",
     ""
    ],
    [
     "location",
     "pick.slot",
     ""
    ],
    [
     "result",
     "pick.status",
     "ok, short, wrong item"
    ]
   ],
   "sample": {
    "device_id": "HH-14",
    "barcode": "SKU-2210",
    "location": "A07-03-B",
    "result": "ok"
   },
   "note": ""
  },
  {
   "id": "orders",
   "name": "Order intake",
   "system": "Online store and order management",
   "category": "Sales",
   "direction": "in",
   "every": 2,
   "rate": [
    3,
    15
   ],
   "unit": "orders",
   "entities": [
    "New orders",
    "Cancellations",
    "Address changes"
   ],
   "fields": [
    [
     "id",
     "order.id",
     ""
    ],
    [
     "ship_by",
     "order.cutoff",
     "same-day cutoff"
    ],
    [
     "items",
     "order.lines",
     ""
    ]
   ],
   "sample": {
    "id": "NG-781230",
    "ship_by": "2026-11-30T15:00",
    "items": 3
   },
   "note": ""
  },
  {
   "id": "carrier",
   "name": "Carrier labels",
   "system": "Shipping label service",
   "category": "Shipping",
   "direction": "out",
   "every": 10,
   "rate": [
    10,
    40
   ],
   "unit": "labels",
   "entities": [
    "Labels",
    "Tracking numbers",
    "Manifests"
   ],
   "fields": [
    [
     "order.id",
     "shipment.reference",
     ""
    ],
    [
     "package.weight",
     "shipment.weight",
     ""
    ],
    [
     "service",
     "shipment.service",
     "ground, 2-day"
    ]
   ],
   "sample": {
    "reference": "NG-781204",
    "weight_lb": 2.4,
    "service": "ground",
    "tracking": "SIM1Z999AA10123456784"
   },
   "note": "",
   "fail": {
    "after": 30,
    "message": "Carrier label service returned 503 for the last 3 requests.",
    "fix": "Retried after the carrier service recovered"
   }
  },
  {
   "id": "labor",
   "name": "Labour management",
   "system": "Time and attendance",
   "category": "People",
   "direction": "in",
   "every": 60,
   "rate": [
    4,
    10
   ],
   "unit": "shifts",
   "entities": [
    "Shifts",
    "Breaks",
    "Productivity"
   ],
   "fields": [
    [
     "employee",
     "picker.id",
     ""
    ],
    [
     "clock_in / clock_out",
     "picker.shift",
     ""
    ],
    [
     "role",
     "picker.role",
     ""
    ]
   ],
   "sample": {
    "employee": "P-06",
    "clock_in": "06:00",
    "role": "picker"
   },
   "note": ""
  },
  {
   "id": "erp",
   "name": "Inventory (ERP)",
   "system": "Enterprise resource planning",
   "category": "Inventory",
   "direction": "both",
   "every": 30,
   "rate": [
    10,
    50
   ],
   "unit": "adjustments",
   "entities": [
    "Stock on hand",
    "Cycle counts",
    "Replenishment"
   ],
   "fields": [
    [
     "sku",
     "slot.sku",
     ""
    ],
    [
     "on_hand",
     "slot.qty",
     ""
    ],
    [
     "count_variance",
     "inventory.adjustment",
     ""
    ]
   ],
   "sample": {
    "sku": "SKU-2210",
    "on_hand": 184,
    "count_variance": -2
   },
   "note": ""
  }
 ]
};
