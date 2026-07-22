# 04 — Post-call webhook endpoint

**What to build:** `POST /api/bland/post-call` validates the Bland webhook signature, extracts caller details and transcript, and sends a structured summary email via Resend. This endpoint fires after every call — including abandoned ones — so Michael always knows someone tried to reach him.

**Blocked by:** 01 — Project scaffolding and test infrastructure

**Branch:** `04-post-call-webhook` (branch from `01-project-scaffolding`) — do not merge to `main` until all tickets are complete.

**Status:** ready-for-agent

- [ ] Receives Bland's post-call webhook payload
- [ ] Validates the webhook signature against `BLAND_WEBHOOK_SECRET`; returns 401 on failure
- [ ] Extracts caller details (name, phone, email if present), call intent, and full transcript from the payload
- [ ] Formats a structured summary email with caller info, reason, action taken, scheduled time (if any), and the full transcript inlined
- [ ] Sends the email via Resend to `NOTIFICATION_EMAIL`
- [ ] Returns 200 on success
- [ ] Sends a summary for every call, including abandoned or empty calls — no filtering
- [ ] Tests stub Resend email sending and verify email structure with inlined transcript
- [ ] Tests verify that invalid webhook signatures are rejected with 401
- [ ] Tests verify that abandoned calls still produce a summary email
