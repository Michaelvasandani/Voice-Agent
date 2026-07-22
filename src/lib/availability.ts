export interface Slot {
  start: string;
  end: string;
}

export interface BusyPeriod {
  start: string;
  end: string;
}

/**
 * Returns the PT (Pacific Time) UTC offset string for a given date,
 * handling PST (-08:00) vs PDT (-07:00).
 */
function getPTOffset(date: Date): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    timeZoneName: "shortOffset",
  });
  const parts = fmt.formatToParts(date);
  const tzPart = parts.find((p) => p.type === "timeZoneName");
  // tzPart.value is like "GMT-8" or "GMT-7"
  const match = tzPart?.value.match(/GMT([+-]\d+)/);
  if (!match) return "-08:00";
  const hours = parseInt(match[1], 10);
  const sign = hours <= 0 ? "-" : "+";
  return `${sign}${String(Math.abs(hours)).padStart(2, "0")}:00`;
}

/**
 * Format a Date as an ISO string with the given UTC offset.
 */
function formatWithOffset(date: Date, offsetStr: string): string {
  // Parse offset to get the target timezone's offset in minutes
  const match = offsetStr.match(/([+-])(\d{2}):(\d{2})/);
  if (!match) throw new Error(`Invalid offset: ${offsetStr}`);
  const sign = match[1] === "+" ? 1 : -1;
  const offsetMinutes = sign * (parseInt(match[2], 10) * 60 + parseInt(match[3], 10));

  // date.getTime() is the absolute moment. We want to display it in the target tz.
  const targetTime = new Date(date.getTime() + offsetMinutes * 60_000);
  const iso = targetTime.toISOString(); // this is in UTC
  // Replace the Z with our offset
  return iso.replace(/\.\d{3}Z$/, "") + offsetStr;
}

/**
 * Parse an ISO datetime string (with offset) to a Date (absolute moment).
 */
function parseISO(iso: string): Date {
  return new Date(iso);
}

/**
 * Given busy periods from Google Calendar, a preferred date, and a duration,
 * return up to 3 available slots applying availability rules:
 * - 9 AM - 7 PM PT, 7 days/week
 * - 15-min buffer between meetings
 * - 7-day lookahead from preferredDate
 */
export function findSlots(
  busyPeriods: BusyPeriod[],
  preferredDate: string,
  durationMinutes: number
): Slot[] {
  const slots: Slot[] = [];
  const durationMs = durationMinutes * 60_000;
  const bufferMs = 15 * 60_000;

  // Reference date for day iteration
  const refDate = new Date(`${preferredDate}T12:00:00`);

  // We iterate day by day for 7 days
  const sorted = [...busyPeriods]
    .map((b) => ({ start: parseISO(b.start).getTime(), end: parseISO(b.end).getTime() }))
    .sort((a, b) => a.start - b.start);

  for (let day = 0; day < 7 && slots.length < 3; day++) {
    // Compute this day's date string
    const dayDate = new Date(refDate);
    dayDate.setDate(dayDate.getDate() + day);
    const yyyy = dayDate.getFullYear();
    const mm = String(dayDate.getMonth() + 1).padStart(2, "0");
    const dd = String(dayDate.getDate()).padStart(2, "0");
    const dayStr = `${yyyy}-${mm}-${dd}`;

    // Recompute offset for this specific day (DST may change)
    const dayOffset = getPTOffset(dayDate);
    const dayOffsetMatch = dayOffset.match(/([+-])(\d{2}):(\d{2})/);
    if (!dayOffsetMatch) continue;
    const dayOffsetSign = dayOffsetMatch[1] === "+" ? 1 : -1;
    const dayOffsetMin = dayOffsetSign * (parseInt(dayOffsetMatch[2], 10) * 60 + parseInt(dayOffsetMatch[3], 10));

    // 9 AM PT and 7 PM PT as absolute timestamps
    const dayStartPT = new Date(`${dayStr}T09:00:00${dayOffset}`).getTime();
    const dayEndPT = new Date(`${dayStr}T19:00:00${dayOffset}`).getTime();

    // Get busy periods that overlap this day's availability window
    const dayBusy = sorted.filter((b) => b.start < dayEndPT && b.end > dayStartPT);

    // Scan through gaps
    let cursor = dayStartPT;

    for (const busy of dayBusy) {
      // The busy period effectively starts earlier due to buffer
      const busyStartWithBuffer = busy.start - bufferMs;
      const busyEndWithBuffer = busy.end + bufferMs;

      // Scan slots in the gap before this busy period
      while (cursor + durationMs <= Math.min(busyStartWithBuffer, dayEndPT) && slots.length < 3) {
        const slotStart = new Date(cursor);
        const slotEnd = new Date(cursor + durationMs);
        slots.push({
          start: formatWithOffset(slotStart, dayOffset),
          end: formatWithOffset(slotEnd, dayOffset),
        });
        cursor += durationMs + bufferMs;
      }

      // Move cursor past this busy period (with buffer)
      if (busyEndWithBuffer > cursor) {
        cursor = busyEndWithBuffer;
      }
    }

    // Scan slots after last busy period
    while (cursor + durationMs <= dayEndPT && slots.length < 3) {
      const slotStart = new Date(cursor);
      const slotEnd = new Date(cursor + durationMs);
      slots.push({
        start: formatWithOffset(slotStart, dayOffset),
        end: formatWithOffset(slotEnd, dayOffset),
      });
      cursor += durationMs + bufferMs;
    }
  }

  return slots;
}
