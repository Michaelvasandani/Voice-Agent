import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createCalendarClient } from "../src/lib/calendar.js";
import { getEnv } from "../src/lib/env.js";
import { findSlots, getPTOffset } from "../src/lib/availability.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { durationMinutes, preferredDate } = req.body ?? {};

  // Validate preferredDate format (YYYY-MM-DD)
  if (
    typeof preferredDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
    isNaN(new Date(preferredDate).getTime())
  ) {
    return res.status(400).json({ error: "Invalid preferredDate. Expected YYYY-MM-DD." });
  }

  // Validate durationMinutes
  if (typeof durationMinutes !== "number" || durationMinutes <= 0) {
    return res.status(400).json({ error: "durationMinutes must be a positive number." });
  }

  // Cap durationMinutes at 60 silently
  const cappedDuration = Math.min(durationMinutes, 60);

  // Build 7-day window using dynamic PT offset
  const refDate = new Date(`${preferredDate}T00:00:00`);
  const offset = getPTOffset(refDate);
  const timeMin = new Date(`${preferredDate}T00:00:00${offset}`);
  const timeMax = new Date(timeMin.getTime() + 7 * 24 * 60 * 60 * 1000);

  const env = getEnv();
  const calendar = createCalendarClient();

  let freebusyResponse;
  try {
    freebusyResponse = await calendar.freebusy.query({
      requestBody: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: [{ id: env.googleCalendarId }],
      },
    });
  } catch {
    return res.status(500).json({ error: "Failed to query availability" });
  }

  const busyPeriods =
    freebusyResponse.data.calendars?.[env.googleCalendarId]?.busy ?? [];

  const slots = findSlots(
    busyPeriods.map((b) => ({
      start: b.start ?? "",
      end: b.end ?? "",
    })),
    preferredDate,
    cappedDuration
  );

  return res.status(200).json({ slots });
}
