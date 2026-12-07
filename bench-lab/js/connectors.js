/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Bench Lab",
 "intro": "The instruments and systems a lab's LIMS talks to: plate readers, qPCR, freezer monitoring, the electronic lab notebook, ordering and sample exports.",
 "list": [
  {
   "id": "reader",
   "name": "Plate reader",
   "system": "Microplate reader export folder",
   "category": "Instruments",
   "direction": "in",
   "every": 5,
   "rate": [
    0,
    3
   ],
   "unit": "plates",
   "entities": [
    "Raw reads",
    "Plate maps"
   ],
   "fields": [
    [
     "Well",
     "well.id",
     "A1…H12"
    ],
    [
     "OD450",
     "read.value",
     ""
    ],
    [
     "PlateID",
     "plate.id",
     ""
    ],
    [
     "ReadTime",
     "read.at",
     ""
    ]
   ],
   "sample": {
    "PlateID": "PL-0912",
    "ReadTime": "2026-11-30T10:41:00",
    "Well": "B3",
    "OD450": 1.284
   },
   "note": "Raw files are parsed and joined to the plate map from the plate designer."
  },
  {
   "id": "qpcr",
   "name": "qPCR instrument",
   "system": "Real-time PCR export",
   "category": "Instruments",
   "direction": "in",
   "every": 15,
   "rate": [
    0,
    2
   ],
   "unit": "runs",
   "entities": [
    "Ct values",
    "Melt curves"
   ],
   "fields": [
    [
     "Sample",
     "sample.id",
     ""
    ],
    [
     "Target",
     "assay.target",
     ""
    ],
    [
     "Cq",
     "result.ct",
     ""
    ],
    [
     "Quantity",
     "result.copies",
     "from the standard curve"
    ]
   ],
   "sample": {
    "Sample": "S-4471",
    "Target": "GAPDH",
    "Cq": 21.84
   },
   "note": ""
  },
  {
   "id": "freezer",
   "name": "Freezer monitoring",
   "system": "Temperature probes and gateway",
   "category": "Facilities",
   "direction": "in",
   "every": 1,
   "rate": [
    8,
    8
   ],
   "unit": "readings",
   "entities": [
    "Temperatures",
    "Door events",
    "Alarms"
   ],
   "fields": [
    [
     "probe_id",
     "freezer.id",
     ""
    ],
    [
     "temp_c",
     "freezer.temp",
     "alarm above −70 °C for −80 freezers"
    ],
    [
     "door",
     "freezer.door",
     ""
    ]
   ],
   "sample": {
    "probe_id": "FZ-80-02",
    "temp_c": -79.4,
    "door": "closed"
   },
   "note": "",
   "fail": {
    "after": 35,
    "message": "Freezer gateway offline: no readings from FZ-80-02 for 10 minutes.",
    "fix": "Gateway rebooted; readings resumed"
   }
  },
  {
   "id": "eln",
   "name": "Electronic lab notebook",
   "system": "Lab notebook",
   "category": "Records",
   "direction": "both",
   "every": 30,
   "rate": [
    1,
    6
   ],
   "unit": "entries",
   "entities": [
    "Experiments",
    "Protocols",
    "Results links"
   ],
   "fields": [
    [
     "experiment.id",
     "run.id",
     ""
    ],
    [
     "protocol.version",
     "run.protocol",
     ""
    ],
    [
     "result.link",
     "run.results_url",
     "fits and QC flow back"
    ]
   ],
   "sample": {
    "experiment": "EXP-2211",
    "protocol": "4PL dose-response v3",
    "author": "Halyard Bio (fictional)"
   },
   "note": ""
  },
  {
   "id": "order",
   "name": "Reagent ordering",
   "system": "Procurement system",
   "category": "Inventory",
   "direction": "both",
   "every": 120,
   "rate": [
    0,
    5
   ],
   "unit": "orders",
   "entities": [
    "Reagent lots",
    "Reorders",
    "Receipts"
   ],
   "fields": [
    [
     "catalog_no",
     "reagent.sku",
     ""
    ],
    [
     "lot",
     "reagent.lot",
     ""
    ],
    [
     "qty",
     "order.qty",
     ""
    ],
    [
     "received",
     "reagent.received",
     ""
    ]
   ],
   "sample": {
    "catalog_no": "RX-1043",
    "lot": "L77812",
    "qty": 2,
    "status": "received"
   },
   "note": ""
  },
  {
   "id": "export",
   "name": "Sample registry export",
   "system": "Data warehouse",
   "category": "Reporting",
   "direction": "out",
   "every": 60,
   "rate": [
    10,
    60
   ],
   "unit": "records",
   "entities": [
    "Samples",
    "Locations",
    "Chain of custody"
   ],
   "fields": [
    [
     "sample.id",
     "sample_id",
     ""
    ],
    [
     "sample.location",
     "freezer/rack/box/position",
     ""
    ],
    [
     "sample.events[]",
     "custody_log",
     ""
    ]
   ],
   "sample": {
    "sample_id": "S-4471",
    "location": "FZ-80-02 / R3 / B12 / C4",
    "last_event": "checked out"
   },
   "note": ""
  }
 ]
};
