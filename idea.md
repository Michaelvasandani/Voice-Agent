# Personal Voice Agent

A personal AI voice assistant that answers missed calls, takes messages, and helps callers schedule calls. Built with Bland AI for voice, Google Calendar for scheduling, Vercel for the backend, and Resend for notifications.

## How It Works

When someone calls and I don't answer, the call forwards (after 3 rings) to a Bland AI phone number. The voice agent introduces itself as my AI assistant and helps the caller with one of two actions:

1. **Leave a message** — the agent collects contact info and the message.
2. **Schedule a call** — the agent asks how long they need, checks my availability, and books it on my calendar.

After the call ends, I get an email summary with the caller's name, reason for calling, any scheduled time, and the full transcript.

## Example Interaction

> **Agent:** Hi, Michael is unavailable right now. I'm his AI assistant. I can take a message or help schedule a call. How can I help?
>
> **Caller:** I'd like to schedule a quick call about a software engineering opportunity.
>
> **Agent:** Sure. How much time would you need?
>
> **Caller:** Around 20 minutes.
>
> **Agent:** And what day works best for you?
>
> **Caller:** Tomorrow would be great.
>
> **Agent:** One moment, let me check his availability. Michael is available tomorrow at 10:30 AM, 1:00 PM, or 4:30 PM Pacific Time. Which works best?
>
> **Caller:** 1:00 PM works.
>
> **Agent:** I'll book a 20-minute call tomorrow at 1:00 PM Pacific. Can you confirm that's correct?
>
> **Caller:** Yes, that's right.
>
> **Agent:** Done. I've scheduled the call and you'll receive a calendar invite. Is there anything else?

## Architecture

```text
Caller
  |
  v
Personal Phone Number
  |
  | Unanswered (3 rings)
  v
Bland AI Phone Number
  |
  v
Bland AI Voice Agent
  |
  +--------------------+
  |                    |
  v                    v
Vercel API         Post-Call Webhook
  |                    |
  v                    v
Google Calendar    Resend Email
```

## Technology Stack

| Layer          | Service              |
| -------------- | -------------------- |
| Voice/Telephony | Bland AI API        |
| Scheduling     | Google Calendar API  |
| Backend        | Vercel (TypeScript)  |
| Notifications  | Resend (email)       |

## API Endpoints

### POST /api/availability

Called by Bland mid-call to find open time slots.

Request:

```json
{
  "durationMinutes": 20,
  "preferredDate": "2026-07-22"
}
```

Response:

```json
{
  "slots": [
    {
      "start": "2026-07-22T10:00:00-07:00",
      "end": "2026-07-22T10:20:00-07:00"
    },
    {
      "start": "2026-07-22T13:00:00-07:00",
      "end": "2026-07-22T13:20:00-07:00"
    },
    {
      "start": "2026-07-22T16:30:00-07:00",
      "end": "2026-07-22T16:50:00-07:00"
    }
  ]
}
```

Returns up to 3 slots starting from the preferred date, searching forward within the 7-day lookahead. All times in Pacific Time.

### POST /api/book

Called by Bland mid-call to create a calendar event.

Request:

```json
{
  "callerName": "Sarah Chen",
  "callerEmail": "sarah@example.com",
  "callerPhone": "+15555550100",
  "startTime": "2026-07-22T13:00:00-07:00",
  "durationMinutes": 20,
  "purpose": "Software engineering opportunity"
}
```

Response:

```json
{
  "success": true,
  "eventId": "abc123",
  "start": "2026-07-22T13:00:00-07:00",
  "end": "2026-07-22T13:20:00-07:00"
}
```

The caller's email is added as an attendee so Google sends them an automatic calendar invite.

### POST /api/bland/post-call

Receives Bland's post-call webhook payload after every call. Validates the webhook signature, formats a structured summary with the full transcript, and sends it via Resend.

## Availability Rules (v1 — hardcoded)

- **Hours:** 9:00 AM – 7:00 PM Pacific
- **Days:** All 7 days
- **Lookahead:** 7 days from today
- **Buffer:** 15 minutes between meetings
- **Max duration:** 60 minutes per booking
- **Slots returned:** Up to 3, nearest first from preferred date
- **Timezone:** All times expressed in Pacific Time
- **Source of truth:** Google Calendar freebusy query

## Call Intents

### Leave a Message

The agent collects:

- Caller name
- Phone number
- Reason for calling
- Message content

### Schedule a Call

The agent collects:

- Caller name
- Phone number
- Email address
- Call purpose
- Desired duration (any value up to 60 minutes)
- Preferred date

Then checks availability, offers up to 3 slots, and books on confirmation. If no slots are available, the agent offers to take a message instead.

## Bookings

All bookings are **auto-confirmed** in v1. There is no tentative/approval flow. Every caller is treated the same — no known/unknown distinction. If a booking needs to be cancelled, I do it manually.

Calendar events are created with:
- Title: "Call with {Caller Name}"
- Description: the call purpose
- Attendee: the caller's email (triggers a Google Calendar invite)

## Post-Call Email Summary

Every call produces an email to me via Resend — including abandoned or empty calls:

```text
Missed Call Summary

Caller: Sarah Chen
Phone: +1 555-555-0100
Email: sarah@example.com

Reason: Software engineering opportunity

Action: 20-minute call scheduled
Scheduled: Wednesday, July 22 at 1:00 PM PT

Transcript:
[full transcript inlined]
```

## Privacy

The voice agent never sees calendar event details. It only receives normalized availability slots (start/end times). The agent must not disclose:

- Calendar event titles, participants, descriptions, or locations
- The reason I am unavailable
- My complete daily schedule

The agent may only state whether a proposed time is available.

## Bland AI Configuration

### Agent Prompt

```text
You are Michael's personal AI voice assistant.

Michael is currently unavailable.

Begin every call by clearly stating that you are an AI assistant.

Your responsibilities:

1. Take a message — collect the caller's name, phone number, reason for calling, and any message.
2. Schedule a call — ask how much time they need (up to 60 minutes), what day works best, check availability, offer time slots, and book when confirmed.

If the caller asks for more than 60 minutes, let them know you can book up to an hour and suggest they discuss extending during the call.

If the caller gives a vague date like "next week," interpret it as the first day of that range and search forward.

All times are in Pacific Time.

Before creating a booking, repeat the date, time, duration, and time zone and ask the caller to confirm.

Never claim to be Michael.
Never reveal calendar event details — only state whether a time is available or unavailable.
If no time slots are available, offer to take a message instead.
```

### Tool: check_availability

```json
{
  "name": "check_availability",
  "description": "Check available time slots for scheduling a call",
  "speech": "One moment, let me check Michael's availability.",
  "url": "https://<your-domain>/api/availability",
  "method": "POST",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "durationMinutes": "{{durationMinutes}}",
    "preferredDate": "{{preferredDate}}"
  },
  "timeout": 10000
}
```

### Tool: create_booking

```json
{
  "name": "create_booking",
  "description": "Book a confirmed call on Michael's calendar",
  "speech": "Let me book that for you now.",
  "url": "https://<your-domain>/api/book",
  "method": "POST",
  "headers": { "Content-Type": "application/json" },
  "body": {
    "callerName": "{{callerName}}",
    "callerEmail": "{{callerEmail}}",
    "callerPhone": "{{callerPhone}}",
    "startTime": "{{startTime}}",
    "durationMinutes": "{{durationMinutes}}",
    "purpose": "{{purpose}}"
  },
  "timeout": 10000
}
```

## Environment Variables

```bash
# Google Calendar
GOOGLE_CALENDAR_ID=
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_PRIVATE_KEY=

# Bland AI
BLAND_API_KEY=
BLAND_WEBHOOK_SECRET=

# Resend
RESEND_API_KEY=
NOTIFICATION_EMAIL=
```

## Deployment Steps

1. Create a Bland AI account and get an API key.
2. Purchase or configure a Bland inbound phone number.
3. Create a Google Cloud service account with Calendar API access.
4. Share your Google Calendar with the service account.
5. Deploy the API routes to Vercel.
6. Configure the Bland voice agent with the prompt and tools above.
7. Set the Bland post-call webhook to your Vercel endpoint.
8. Set up a Resend account and verify your sending domain.
9. Test end-to-end using the Bland phone number.
10. Enable conditional call forwarding (3 rings) from your personal number.

## Disclaimer

This project is an independent application built using the Bland AI API. It is not affiliated with or endorsed by Bland AI.

Call recording, AI disclosure, privacy, and consent requirements vary by jurisdiction. Configure the system to comply with applicable laws.
