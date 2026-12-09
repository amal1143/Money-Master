# Money-Master

Offline-capable personal finance, daily/weekly/monthly budgeting, loan & EMI, and savings goal tracker built with React, Vite, and `localStorage`.

## Key Features
- **Daily, Weekly & Monthly Tracking:** Daily spending limits, category budgets, weekly sparkline insights, and 6-month cashflow charts.
- **Payday Planner:** Split Daily Wage, Weekly, or Monthly income into Needs, Wants, and Savings.
- **Loans, EMIs & Bills:** Track remaining loan balances, extra payments, payment history, and monthly bills.
- **Emergency Fund & Goals:** Dedicated Emergency Fund vault and savings/gold goals.
- **Offline AI Coach & Backups:** Built-in offline finance coach plus JSON, Excel (`.xlsx`), and CSV backup/export.

## Offline & Data Storage
- All user data is stored locally on the device via `localStorage`.
- Configured with a PWA manifest and service worker (`sw.js`) for offline browser access, and ready for Capacitor Android APK packaging.

## Run Locally
```bash
npm install
npm run dev
npm run build
