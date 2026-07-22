# Spec: Personal Voice Agent v1

## Problem Statement

When Michael misses a phone call, the caller has no way to leave a structured message or schedule a callback. Voicemail is unstructured, often ignored, and provides no way for the caller to book time. Michael has to manually listen, interpret, and follow up — or the caller is simply lost.

## Solution

An AI voice agent that automatically answers missed calls, offers the caller two clear options — leave a message or schedule a call — and handles both end-to-end. Michael receives a structured email summary with the full transcript after every call, and scheduled calls appear on his Google Calendar with the caller automatically invited.

## User Stories

1. As a caller, I want the agent to clearly identify itself as an AI assistant, so that I know I'm not speaking to Michael.
2. As a caller, I want to be offered the choice between leaving a message or scheduling a call, so that I can accomplish what I need.
3. As a caller choosing "leave a message," I want to provide my name, phone number, reason for calling, and a message, so that Michael has everything he needs to follow up.
4. As a caller choosing "schedule a call," I want to provide my name, phone number, email, call purpose, and desired duration, so that the booking has complete context.
5. As a caller scheduling a call, I want to specify what day works best for me, so that I get slots that fit my schedule.
6. As a caller scheduling a call, I want to request any duration up to 60 minutes, so that I can book exactly the time I need.
7. As a caller requesting more than 60 minutes, I want to be told the maximum is an hour and be offered to book that, so that I'm not stuck without an option.
8. As a caller scheduling a call, I want to be offered up to 3 available time slots in Pacific Time, so that I have a real choice without being overwhelmed.
9. As a caller, I want the agent to search forward from my preferred date if nothing is available that day, so that I still get options without another round-trip.
10. As a caller who gives a vague date like "next week," I want the agent to interpret that as the first day of that range and search forward, so that the conversation keeps moving.
11. As a caller, I want the agent to repeat the date, time, duration, and time zone before booking, so that I can confirm or correct before it's finalized.
12. As a caller who confirms a booking, I want to receive a Google Calendar invite at the email I provided, so that the call appears on my calendar.
13. As a caller, I want the call to feel natural and not stall while APIs are working, so filler speech should cover any wait times.
14. As a caller when no slots are available, I want to be offered the option to leave a message instead, so that my call isn't wasted.
15. As Michael, I want to receive a structured email summary after every call, so that I know who called and what they wanted.
16. As Michael, I want the full call transcript inlined in the summary email, so that I can read exactly what was said without logging into another service.
17. As Michael, I want to receive a summary even for abandoned or empty calls, so that I know someone attempted to reach me.
18. As Michael, I want bookings to appear on my Google Calendar with the title "Call with {Caller Name}" and the purpose in the description, so that I have context before the call.
19. As Michael, I want the availability rules (9 AM–7 PM PT, all 7 days, 7-day lookahead, 15-min buffer) hardcoded, so that there is no configuration to manage in v1.
20. As Michael, I want all bookings auto-confirmed with no approval flow, so that the system works without my intervention.
21. As Michael, I want the agent to never reveal calendar event details, reasons for unavailability, or my full schedule, so that my privacy is protected.
22. As Michael, I want the post-call webhook signature verified on every request, so that fake payloads cannot create bogus summaries or calendar events.
23. As Michael, I want all times in the system expressed in Pacific Time, so that there is one consistent timezone with no conversion logic.

## Implementation Decisions

### Modules

Three Vercel API routes, each a self-contained handler:

- **Availability module** (`/api/availability`): accepts `durationMinutes` and `preferredDate`, queries Google Calendar freebusy API for the 7-day lookahead window, applies availability rules (9 AM–7 PM PT, 15-min buffer), and returns up to 3 nearest slots starting from the preferred date. All times in PT. No `callerTimeZone` parameter.
- **Booking module** (`/api/book`): accepts caller details (`callerName`, `callerEmail`, `callerPhone`, `startTime`, `durationMinutes`, `purpose`), creates a Google Calendar event titled "Call with {callerName}" with the purpose in the description, adds the caller's email as an attendee to trigger a Google Calendar invite. Returns the event ID and confirmed start/end times.
- **Post-call module** (`/api/bland/post-call`): receives Bland's webhook payload, validates the webhook signature against `BLAND_WEBHOOK_SECRET`, extracts caller details and transcript, formats a structured summary email, sends via Resend to `NOTIFICATION_EMAIL`.

### API contracts

**Availability request**: `{ durationMinutes: number, preferredDate: string }` — duration capped at 60, preferred date is ISO date string (YYYY-MM-DD).

**Availability response**: `{ slots: Array<{ start: string, end: string }> }` — up to 3 slots, ISO datetime strings in PT offset, empty array if none available.

**Booking request**: `{ callerName: string, callerEmail: string, callerPhone: string, startTime: string, durationMinutes: number, purpose: string }`.

**Booking response**: `{ success: boolean, eventId: string, start: string, end: string }`.

**Post-call webhook**: payload shape defined by Bland AI's webhook format. Response: `200 OK` on success, `401` on signature failure.

### Architectural decisions

- **No database.** Google Calendar is the sole source of truth for availability and bookings. Resend handles email delivery. Nothing is stored server-side.
- **No timezone conversion.** All times are Pacific Time. The `callerTimeZone` parameter was dropped — the agent speaks in PT and the API returns PT.
- **Duration is unconstrained up to 60.** Any integer value ≤ 60 is accepted as-is. No rounding to fixed increments.
- **Slot count is capped at 3.** The availability endpoint returns at most 3 slots to keep voice interactions manageable.
- **Preferred date with forward search.** The availability endpoint takes a `preferredDate` and searches forward within the 7-day lookahead if that day has no openings.
- **Auto-confirmed bookings.** No tentative/approval flow. Every caller is treated equally.
- **Every call gets a summary.** No filtering of abandoned or short calls.

## Testing Decisions

### What makes a good test

Tests hit the HTTP handler boundary — the same interface Bland uses. They verify request/response contracts and side effects (calendar events created, emails sent) without testing internal implementation details. If the handler is refactored internally but the inputs and outputs stay the same, tests should still pass.

### Seams

All three modules are tested at the HTTP handler level. External services (Google Calendar API, Resend API, Bland webhook signatures) are stubbed at the network boundary.

- **Availability handler tests**: stub Google Calendar freebusy responses with various busy/free patterns. Verify correct slot calculation, the 15-minute buffer, the 9–7 PT window, the 3-slot cap, forward search from preferred date, duration cap enforcement, and empty-slots response.
- **Booking handler tests**: stub Google Calendar event creation. Verify the event is created with correct title, description, attendee, and time. Verify the response shape.
- **Post-call handler tests**: stub Resend email sending. Test with valid and invalid webhook signatures. Verify the email is sent with the expected structure including inlined transcript. Verify abandoned calls still produce a summary.

### Prior art

None — greenfield project. Tests will establish the patterns for this codebase.

## Out of Scope

- Caller recognition via Google Contacts (known vs unknown callers)
- Tentative bookings with approval flow
- Urgency classification or instant notifications
- SMS confirmations
- Spam-call detection
- Call history database or dashboard
- Rescheduling and cancellation support
- Live call transfer
- Multi-language support
- Voice authentication
- Gmail follow-up drafts
- Emergency call handling as a distinct intent
- Configurable availability rules (hours, days, buffer, lookahead)
- Timezone conversion or multi-timezone support

## Further Notes

- The Bland AI voice agent is configured externally via the Bland dashboard, not deployed as code. The agent prompt and tool definitions are documented in `idea.md` for reference but are configured manually.
- Webhook signature verification is a security requirement, not optional.
- This spec covers the three Vercel API routes only. Phone forwarding setup, Bland account configuration, Google service account provisioning, and Resend domain verification are operational tasks outside of this spec.
