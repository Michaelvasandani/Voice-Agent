# 03 — Booking endpoint

**What to build:** `POST /api/book` accepts caller details and a time, creates a Google Calendar event, and adds the caller as an attendee so they receive an automatic invite. This is the endpoint Bland calls mid-call after the caller confirms a slot.

**Blocked by:** 01 — Project scaffolding and test infrastructure

**Branch:** `03-booking-endpoint` (branch from `01-project-scaffolding`) — do not merge to `main` until all tickets are complete.

**Status:** ready-for-agent

- [ ] Accepts `{ callerName: string, callerEmail: string, callerPhone: string, startTime: string, durationMinutes: number, purpose: string }` as JSON body
- [ ] Creates a Google Calendar event with the title "Call with {callerName}"
- [ ] Sets the event description to the call purpose
- [ ] Adds the caller's email as an attendee, triggering a Google Calendar invite
- [ ] Returns `{ success: boolean, eventId: string, start: string, end: string }`
- [ ] All times expressed in Pacific Time
- [ ] Tests stub Google Calendar event creation and verify the event is created with correct title, description, attendee, and time, and verify the response shape
