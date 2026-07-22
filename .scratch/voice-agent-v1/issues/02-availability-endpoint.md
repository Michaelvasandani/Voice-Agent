# 02 — Availability endpoint

**What to build:** `POST /api/availability` accepts a duration and preferred date, queries Google Calendar freebusy, applies the hardcoded availability rules, and returns up to 3 nearest open slots in Pacific Time. This is the endpoint Bland calls mid-call when a caller wants to schedule.

**Blocked by:** 01 — Project scaffolding and test infrastructure

**Branch:** `02-availability-endpoint` (branch from `01-project-scaffolding`) — do not merge to `main` until all tickets are complete.

**Status:** done

- [x] Accepts `{ durationMinutes: number, preferredDate: string }` as JSON body
- [x] Rejects or caps `durationMinutes` greater than 60
- [x] Queries Google Calendar freebusy API for the 7-day lookahead window starting from `preferredDate`
- [x] Applies availability rules: 9 AM–7 PM PT, all 7 days, 15-minute buffer between meetings
- [x] Returns up to 3 slots as `{ slots: Array<{ start: string, end: string }> }` with ISO datetime strings in PT offset
- [x] Searches forward from `preferredDate` if that day has no openings, within the 7-day lookahead
- [x] Returns an empty `slots` array when no availability exists in the window
- [x] All times expressed in Pacific Time — no timezone conversion
- [x] Tests stub Google Calendar freebusy responses and verify slot calculation, buffer enforcement, 9–7 window, 3-slot cap, forward search, duration cap, and empty response
