# Voice Agent

A personal AI voice assistant that handles missed calls, takes messages, and schedules calls via phone.

## Language

**Call**:
An inbound phone call that reached the Bland AI agent because Michael didn't answer. Calls answered by Michael do not exist in this system.
_Avoid_: Session, conversation, interaction

**Caller**:
The person who placed the call. Identified only by the information they provide during the call.
_Avoid_: User, customer, contact

**Call Intent**:
What the caller wants to accomplish — either "leave a message" or "schedule a call." No other intents exist in v1.
_Avoid_: Action, request type, category

**Slot**:
A contiguous block of available time on Michael's calendar, returned by the availability endpoint. The API returns up to 3 slots, starting from the caller's preferred date and searching forward.
_Avoid_: Time block, window, opening

**Booking**:
A confirmed Google Calendar event created when a caller schedules a call. The caller is added as an attendee so Google sends them an automatic invite. All bookings are auto-confirmed in v1.
_Avoid_: Appointment, reservation, tentative booking

**Post-Call Summary**:
A structured email sent to Michael after every call via Resend, containing caller details, intent, any scheduled time, and the full call transcript. Sent for every call, including abandoned ones.
_Avoid_: Notification, alert, report

**Availability Rules**:
The hardcoded constraints that determine which slots are offered: 9 AM–7 PM PT, 7 days/week, 7-day lookahead, 15-minute buffer. All times are expressed in Pacific Time.
_Avoid_: Schedule config, booking rules, business hours

**Filler Speech**:
Text spoken by the Bland agent while waiting for an API response (e.g., "One moment, let me check his availability").
_Avoid_: Hold message, loading text, wait prompt
