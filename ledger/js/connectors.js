/* connectors.js — simulated data connectors for this app (rendered by Kit.Connectors in kit.js). Systems are described
   generically and every value is invented; nothing connects to a real service. */
window.CONNECTORS = {
 "hub": "Ledger",
 "intro": "The accounts a personal-finance app aggregates: bank and card transactions, a brokerage, retirement balances, paychecks and a spreadsheet export. Tickers, merchants and the household are fictional.",
 "list": [
  {
   "id": "bank",
   "name": "Bank accounts",
   "system": "Bank (via an aggregator)",
   "category": "Cash",
   "direction": "in",
   "every": 60,
   "rate": [
    0,
    6
   ],
   "unit": "transactions",
   "entities": [
    "Checking",
    "Savings"
   ],
   "fields": [
    [
     "posted_date",
     "txn.date",
     ""
    ],
    [
     "amount",
     "txn.amount",
     ""
    ],
    [
     "merchant",
     "txn.merchant",
     ""
    ],
    [
     "category",
     "txn.category",
     "budget rings"
    ]
   ],
   "sample": {
    "posted_date": "2026-11-30",
    "amount": -62.18,
    "merchant": "Tidewater Market (fictional)",
    "category": "Groceries"
   },
   "note": "",
   "fail": {
    "after": 45,
    "message": "Your bank asked you to sign in again.",
    "fix": "Signed back in to the bank"
   }
  },
  {
   "id": "card",
   "name": "Credit cards",
   "system": "Card issuer (via an aggregator)",
   "category": "Spending",
   "direction": "in",
   "every": 60,
   "rate": [
    0,
    8
   ],
   "unit": "transactions",
   "entities": [
    "Purchases",
    "Payments",
    "Rewards"
   ],
   "fields": [
    [
     "amount",
     "txn.amount",
     ""
    ],
    [
     "merchant",
     "txn.merchant",
     ""
    ],
    [
     "mcc",
     "txn.category",
     ""
    ]
   ],
   "sample": {
    "amount": -34.5,
    "merchant": "Harbor Grill (fictional)",
    "category": "Dining"
   },
   "note": ""
  },
  {
   "id": "broker",
   "name": "Brokerage",
   "system": "Brokerage account",
   "category": "Investing",
   "direction": "in",
   "every": 15,
   "rate": [
    1,
    6
   ],
   "unit": "positions",
   "entities": [
    "Positions",
    "Prices",
    "Dividends"
   ],
   "fields": [
    [
     "symbol",
     "holding.ticker",
     "fictional tickers"
    ],
    [
     "quantity",
     "holding.shares",
     ""
    ],
    [
     "price",
     "holding.price",
     "simulated"
    ]
   ],
   "sample": {
    "symbol": "BAYX",
    "quantity": 40,
    "price": 61.22
   },
   "note": ""
  },
  {
   "id": "retire",
   "name": "Retirement accounts",
   "system": "401(k) and IRA",
   "category": "Retirement",
   "direction": "in",
   "every": 1440,
   "rate": [
    1,
    3
   ],
   "unit": "balances",
   "entities": [
    "Balances",
    "Contributions"
   ],
   "fields": [
    [
     "balance",
     "account.balance",
     ""
    ],
    [
     "contribution_ytd",
     "account.contrib",
     ""
    ]
   ],
   "sample": {
    "account": "401(k)",
    "balance": 182400.0,
    "contribution_ytd": 19800.0
   },
   "note": ""
  },
  {
   "id": "pay",
   "name": "Paychecks",
   "system": "Payroll portal",
   "category": "Income",
   "direction": "in",
   "every": 720,
   "rate": [
    0,
    1
   ],
   "unit": "paystubs",
   "entities": [
    "Gross pay",
    "Withholding",
    "Deductions"
   ],
   "fields": [
    [
     "net_pay",
     "income.net",
     ""
    ],
    [
     "gross_pay",
     "income.gross",
     ""
    ],
    [
     "deductions[]",
     "income.deductions",
     ""
    ]
   ],
   "sample": {
    "gross_pay": 4120.0,
    "net_pay": 2985.4
   },
   "note": ""
  },
  {
   "id": "sheet",
   "name": "Spreadsheet export",
   "system": "Spreadsheet",
   "category": "Reporting",
   "direction": "out",
   "every": 1440,
   "rate": [
    1,
    1
   ],
   "unit": "exports",
   "entities": [
    "Monthly budget",
    "Net worth"
   ],
   "fields": [
    [
     "budget.month",
     "sheet.tab",
     ""
    ],
    [
     "net_worth",
     "sheet.net_worth",
     ""
    ]
   ],
   "sample": {
    "tab": "2026-11",
    "net_worth": 412800.0
   },
   "note": ""
  }
 ]
};
