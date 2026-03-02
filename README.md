# Chem Track Buddy

Chemical inventory tracking dashboard for stock movements (`IN`/`OUT`), balance monitoring, and date-wise activity tracking.

## Features

- Real-time chemical summary with opening stock, received, issued, and current balance
- Editable transaction table to add stock-in and stock-out entries
- Calendar activity view for daily movement visibility
- Search bar that highlights matching rows in the summary table
- Local persistence using browser storage
- Optional Firebase cloud sync across browsers/devices

## Tech Stack

- React 18 + TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- date-fns
- Firebase Firestore

## Getting Started

### Prerequisites

- Node.js 18+ (recommended: latest LTS)
- npm

### Install and run

```bash
npm install
cp .env.example .env
npm run dev
```

App runs on `http://localhost:8080`.

### Configure edit token

Set `VITE_EDIT_TOKEN` in `.env` to control who can unlock editing:

```bash
VITE_EDIT_TOKEN=your-secure-token
```

Users can view the dashboard without a token, but stock editing is locked unless the correct token is entered.

### Configure Firebase cloud sync (optional)

If Firebase env values are provided, the app syncs chemicals/transactions to Firestore and loads them on startup.

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Firebase setup notes:

- Enable `Authentication > Sign-in method > Anonymous` in Firebase Console.
- Add Firestore rules that allow authenticated users to read/write the app document:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /chemtrack/inventory {
      allow read, write: if request.auth != null;
    }
  }
}
```

## Available Scripts

- `npm run dev`: Start local dev server
- `npm run build`: Create production build
- `npm run preview`: Preview production build
- `npm run lint`: Run ESLint
- `npm run test`: Run tests once
- `npm run test:watch`: Run tests in watch mode

## Project Structure

```text
src/
  components/
    ChemicalSummaryTable.tsx
    ChemicalEditableTable.tsx
    TrackingCalendar.tsx
    StockChart.tsx
  lib/
    storage.ts
  pages/
    Index.tsx
```

## Notes

- Without Firebase config, data remains local to each browser profile.
- With Firebase config, data is synced to Firestore and available in incognito/other browsers after load.
