# 01 — Project scaffolding and test infrastructure

**What to build:** A deployable Vercel TypeScript project with a test runner configured, environment variable structure in place, and a health-check or trivial endpoint proving the deploy pipeline works end-to-end. This is the foundation every other ticket builds on.

**Blocked by:** None — can start immediately.

**Branch:** `01-project-scaffolding` — do not merge to `main` until all tickets are complete.

**Status:** ready-for-agent

- [ ] Vercel TypeScript project initialized with API routes directory structure
- [ ] Test runner (e.g., Vitest) configured and a trivial passing test proves it works
- [ ] Environment variables documented and loaded (`GOOGLE_CALENDAR_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `BLAND_API_KEY`, `BLAND_WEBHOOK_SECRET`, `RESEND_API_KEY`, `NOTIFICATION_EMAIL`)
- [ ] A trivial API route (e.g., health check) deploys and responds successfully on Vercel
- [ ] Google Calendar API client initialized with service account credentials
- [ ] Resend client initialized
