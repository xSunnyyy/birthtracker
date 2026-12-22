# First Light

An installable, offline-first web app for the first weeks after birth: deadlines, the birth record, questions, and when to call.
All data stays on the device.

```bash
npm install
npm run dev      # develop (no service worker)
npm test         # logic and storage tests
npm run e2e      # builds, then tests offline use in a phone-size browser
npm run build && npm run preview
```

Product decisions are in `docs/decisions.md`. Safety content and its sources are in `src/whenToCall.content.ts`.
Security headers are in `vercel.json`; the local preview uses the same ones.
