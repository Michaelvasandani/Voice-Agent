# 04 — Post-call webhook endpoint

**What to build:** `POST /api/bland/post-call` validates the Bland webhook signature, extracts caller details and transcript, and sends a structured summary email via Resend. This endpoint fires after every call — including abandoned ones — so Michael always knows someone tried to reach him.

**Blocked by:** 01 — Project scaffolding and test infrastructure

**Branch:** `04-post-call-webhook` (branch from `01-project-scaffolding`) — do not merge to `main` until all tickets are complete.

**Status:** done

- [x] Receives Bland's post-call webhook payload
- [x] Validates the webhook signature against `BLAND_WEBHOOK_SECRET`; returns 401 on failure
- [x] Extracts caller details (name, phone, email if present), call intent, and full transcript from the payload
- [x] Formats a structured summary email with caller info, reason, action taken, scheduled time (if any), and the full transcript inlined
- [x] Sends the email via Resend to `NOTIFICATION_EMAIL`
- [x] Returns 200 on success
- [x] Sends a summary for every call, including abandoned or empty calls — no filtering
- [x] Tests stub Resend email sending and verify email structure with inlined transcript
- [x] Tests verify that invalid webhook signatures are rejected with 401
- [x] Tests verify that abandoned calls still produce a summary email
