import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBlandSignature } from "../../src/lib/webhook.js";
import { createResendClient } from "../../src/lib/resend.js";
import { getEnv } from "../../src/lib/env.js";

interface BlandPayload {
  call_id: string;
  from: string;
  to: string;
  status: string;
  variables: {
    callerName?: string;
    callerEmail?: string;
    intent?: string;
    scheduledTime?: string;
  };
  concatenated_transcript: string;
  call_length: number;
}

function buildSummaryHtml(payload: BlandPayload): string {
  const { variables, from, concatenated_transcript, status, call_length } =
    payload;
  const name = variables.callerName ?? "Unknown";
  const email = variables.callerEmail ?? "Not provided";
  const intent = variables.intent ?? "Not specified";
  const scheduledTime = variables.scheduledTime ?? "N/A";
  const minutes = Math.floor(call_length / 60);
  const seconds = call_length % 60;

  return `
<h2>Post-Call Summary</h2>
<h3>Caller Info</h3>
<ul>
  <li><strong>Name:</strong> ${name}</li>
  <li><strong>Phone:</strong> ${from}</li>
  <li><strong>Email:</strong> ${email}</li>
</ul>
<h3>Call Details</h3>
<ul>
  <li><strong>Status:</strong> ${status}</li>
  <li><strong>Duration:</strong> ${minutes}m ${seconds}s</li>
  <li><strong>Intent:</strong> ${intent}</li>
  <li><strong>Scheduled Time:</strong> ${scheduledTime}</li>
</ul>
<h3>Transcript</h3>
<pre>${concatenated_transcript}</pre>
`.trim();
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  const env = getEnv();
  const rawBody = JSON.stringify(req.body);
  const signature = req.headers["x-bland-signature"] as string | undefined;

  if (
    !signature ||
    !verifyBlandSignature(rawBody, signature, env.blandWebhookSecret)
  ) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  const payload = req.body as BlandPayload;
  const callerName = payload.variables.callerName ?? "Unknown Caller";
  const resend = createResendClient();

  await resend.emails.send({
    from: "Voice Agent <onboarding@resend.dev>",
    to: env.notificationEmail,
    subject: `Post-Call Summary: ${callerName}`,
    html: buildSummaryHtml(payload),
  });

  return res.status(200).json({ success: true });
}
