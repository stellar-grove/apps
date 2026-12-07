/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Touchline",
 "intro": "The systems around a youth team's game day: league registration and schedule, team messaging, field status and a stats export. Players here are fictional.",
 "list": [
  {
   "id": "reg",
   "name": "League registration",
   "system": "League registration system",
   "category": "Roster",
   "direction": "in",
   "every": 1440,
   "rate": [
    0,
    2
   ],
   "unit": "players",
   "entities": [
    "Roster",
    "Guardian contacts",
    "Medical forms on file"
   ],
   "fields": [
    [
     "player.first_name",
     "player.name",
     "first names only in the app"
    ],
    [
     "jersey",
     "player.number",
     ""
    ],
    [
     "forms_complete",
     "player.eligible",
     ""
    ]
   ],
   "sample": {
    "first_name": "Ava",
    "jersey": 7,
    "forms_complete": true
   },
   "note": "Only what a coach needs is pulled in; guardian contact details stay in the registration system."
  },
  {
   "id": "sched",
   "name": "League schedule",
   "system": "League scheduling",
   "category": "Fixtures",
   "direction": "in",
   "every": 720,
   "rate": [
    0,
    3
   ],
   "unit": "fixtures",
   "entities": [
    "Games",
    "Fields",
    "Kick-off times"
   ],
   "fields": [
    [
     "game_id",
     "game.id",
     ""
    ],
    [
     "field",
     "game.field",
     ""
    ],
    [
     "kickoff",
     "game.start",
     ""
    ],
    [
     "opponent",
     "game.opponent",
     ""
    ]
   ],
   "sample": {
    "game_id": "U10-F-118",
    "field": "Field 3 (fictional)",
    "kickoff": "2026-11-28T09:00",
    "opponent": "Riverside (fictional)"
   },
   "note": ""
  },
  {
   "id": "msg",
   "name": "Team messaging",
   "system": "Team chat app",
   "category": "Communication",
   "direction": "out",
   "every": 60,
   "rate": [
    1,
    4
   ],
   "unit": "messages",
   "entities": [
    "Lineups",
    "Sub plans",
    "Reminders"
   ],
   "fields": [
    [
     "lineup",
     "post.body",
     ""
    ],
    [
     "planner.rotation",
     "post.attachment",
     "minutes plan"
    ]
   ],
   "sample": {
    "post": "Saturday lineup and sub plan attached. Arrive 8:30."
   },
   "note": ""
  },
  {
   "id": "field",
   "name": "Field status",
   "system": "Parks field-status page",
   "category": "Facilities",
   "direction": "in",
   "every": 30,
   "rate": [
    0,
    1
   ],
   "unit": "updates",
   "entities": [
    "Closures",
    "Weather holds"
   ],
   "fields": [
    [
     "field",
     "game.field",
     ""
    ],
    [
     "status",
     "game.field_status",
     "open, closed, delayed"
    ]
   ],
   "sample": {
    "field": "Field 3 (fictional)",
    "status": "open"
   },
   "note": "",
   "fail": {
    "after": 30,
    "message": "Field-status feed timed out.",
    "fix": "Feed reached on retry"
   }
  },
  {
   "id": "stats",
   "name": "Minutes export",
   "system": "Spreadsheet export",
   "category": "Reporting",
   "direction": "out",
   "every": 120,
   "rate": [
    0,
    1
   ],
   "unit": "exports",
   "entities": [
    "Minutes played",
    "Positions"
   ],
   "fields": [
    [
     "player.minutes",
     "sheet.minutes",
     ""
    ],
    [
     "player.positions",
     "sheet.positions",
     ""
    ]
   ],
   "sample": {
    "player": "Ava",
    "minutes": 32,
    "positions": [
     "LM",
     "ST"
    ]
   },
   "note": ""
  }
 ]
};
