import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createCalendarClient } from "../src/lib/calendar.js";
import { getEnv } from "../src/lib/env.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body;
  if (
    !body ||
    !body.callerName ||
    !body.callerEmail ||
    !body.callerPhone ||
    !body.startTime ||
    !body.durationMinutes ||
    !body.purpose
  ) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const start = new Date(body.startTime);
  if (isNaN(start.getTime())) {
    return res.status(400).json({ error: "Invalid startTime" });
  }

  if (typeof body.durationMinutes !== "number" || body.durationMinutes <= 0) {
    return res.status(400).json({ error: "Invalid durationMinutes" });
  }

  const end = new Date(start.getTime() + body.durationMinutes * 60 * 1000);

  const env = getEnv();
  const calendar = createCalendarClient();

  try {
    const result = await calendar.events.insert({
      calendarId: env.googleCalendarId,
      sendUpdates: "all",
      requestBody: {
        summary: `Call with ${body.callerName}`,
        description: body.purpose,
        start: {
          dateTime: start.toISOString(),
          timeZone: "America/Los_Angeles",
        },
        end: {
          dateTime: end.toISOString(),
          timeZone: "America/Los_Angeles",
        },
        attendees: [{ email: body.callerEmail }],
      },
    });

    return res.status(200).json({
      success: true,
      eventId: result.data.id,
      start: result.data.start?.dateTime,
      end: result.data.end?.dateTime,
    });
  } catch {
    return res.status(500).json({ success: false });
  }
}
