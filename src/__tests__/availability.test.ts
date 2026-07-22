import { describe, it, expect, vi, beforeEach } from "vitest";
import { findSlots } from "../lib/availability.js";

describe("findSlots", () => {
  it("returns a slot at 9 AM PT when calendar is empty", () => {
    // A day with no busy periods — should return slot starting at 9 AM PT
    // Using 2025-01-15 which is in PST (UTC-8)
    const busyPeriods: { start: string; end: string }[] = [];
    const preferredDate = "2025-01-15";
    const durationMinutes = 30;

    const slots = findSlots(busyPeriods, preferredDate, durationMinutes);

    expect(slots.length).toBeGreaterThanOrEqual(1);
    expect(slots[0]).toEqual({
      start: "2025-01-15T09:00:00-08:00",
      end: "2025-01-15T09:30:00-08:00",
    });
  });

  it("returns exactly 3 slots with 15-min buffer between them", () => {
    const slots = findSlots([], "2025-01-15", 30);

    expect(slots).toHaveLength(3);
    // Slot 1: 9:00–9:30, then 15-min buffer → Slot 2: 9:45–10:15, buffer → Slot 3: 10:30–11:00
    expect(slots).toEqual([
      { start: "2025-01-15T09:00:00-08:00", end: "2025-01-15T09:30:00-08:00" },
      { start: "2025-01-15T09:45:00-08:00", end: "2025-01-15T10:15:00-08:00" },
      { start: "2025-01-15T10:30:00-08:00", end: "2025-01-15T11:00:00-08:00" },
    ]);
  });

  it("skips busy periods and adds 15-min buffer after them", () => {
    // Busy from 9:00–10:00 PT. Buffer ends at 10:15.
    // First available slot: 10:15–10:45
    const busy = [
      { start: "2025-01-15T17:00:00Z", end: "2025-01-15T18:00:00Z" }, // 9–10 AM PST
    ];

    const slots = findSlots(busy, "2025-01-15", 30);

    expect(slots[0]).toEqual({
      start: "2025-01-15T10:15:00-08:00",
      end: "2025-01-15T10:45:00-08:00",
    });
  });

  it("respects 15-min buffer before busy periods too", () => {
    // Busy at 10:00–11:00 PT. A 30-min slot needs to end by 9:45 (15-min buffer before 10:00).
    // So slot at 9:00–9:30 is fine, but 9:30–10:00 is NOT (no buffer before meeting).
    // Next slot after busy: 11:15–11:45
    const busy = [
      { start: "2025-01-15T18:00:00Z", end: "2025-01-15T19:00:00Z" }, // 10–11 AM PST
    ];

    const slots = findSlots(busy, "2025-01-15", 30);

    expect(slots[0]).toEqual({
      start: "2025-01-15T09:00:00-08:00",
      end: "2025-01-15T09:30:00-08:00",
    });
    // 9:30 + 15 buffer = 9:45. Next slot 9:45–10:15 would overlap busy at 10:00.
    // So next slot should be after busy + buffer: 11:15
    expect(slots[1]).toEqual({
      start: "2025-01-15T11:15:00-08:00",
      end: "2025-01-15T11:45:00-08:00",
    });
  });

  it("uses PDT offset (-07:00) for summer dates", () => {
    // July 15 is PDT (UTC-7)
    const slots = findSlots([], "2025-07-15", 30);

    expect(slots[0]).toEqual({
      start: "2025-07-15T09:00:00-07:00",
      end: "2025-07-15T09:30:00-07:00",
    });
  });

  it("does not place slots past 7 PM PT", () => {
    // Fill 9 AM–6:15 PM with a single busy block, leaving only 6:30–7:00 PM
    // 6:30 PM PST = 2:30 AM+1 UTC... let me use PT offset directly
    const busy = [
      { start: "2025-01-15T17:00:00Z", end: "2025-01-16T02:15:00Z" }, // 9 AM – 6:15 PM PST
    ];

    const slots = findSlots(busy, "2025-01-15", 30);

    // After busy + 15 min buffer = 6:30 PM. Slot 6:30–7:00 PM fits exactly.
    expect(slots[0]).toEqual({
      start: "2025-01-15T18:30:00-08:00",
      end: "2025-01-15T19:00:00-08:00",
    });
    // A second slot at 7:15 PM would exceed window. Should only have 1 slot on this day.
    // Remaining 2 slots spill to next day (Jan 16).
    expect(slots).toHaveLength(3);
    expect(slots[1]).toEqual({
      start: "2025-01-16T09:00:00-08:00",
      end: "2025-01-16T09:30:00-08:00",
    });
    expect(slots[2]).toEqual({
      start: "2025-01-16T09:45:00-08:00",
      end: "2025-01-16T10:15:00-08:00",
    });
  });

  it("searches forward to next day when preferred day is fully booked", () => {
    // Entire day booked 9 AM – 7 PM PST
    const busy = [
      { start: "2025-01-15T17:00:00Z", end: "2025-01-16T03:00:00Z" }, // 9 AM–7 PM PST
    ];

    const slots = findSlots(busy, "2025-01-15", 30);

    expect(slots.length).toBeGreaterThanOrEqual(1);
    // First available slot should be on Jan 16
    expect(slots[0]).toEqual({
      start: "2025-01-16T09:00:00-08:00",
      end: "2025-01-16T09:30:00-08:00",
    });
  });

  it("returns empty array when all 7 days are fully booked", () => {
    // Book 9 AM–7 PM for 7 consecutive days
    const busyFixed = Array.from({ length: 7 }, (_, i) => {
      const startDay = 15 + i;
      const endDay = 16 + i;
      return {
        start: `2025-01-${String(startDay).padStart(2, "0")}T17:00:00Z`,
        end: `2025-01-${String(endDay).padStart(2, "0")}T03:00:00Z`,
      };
    });

    const slots = findSlots(busyFixed, "2025-01-15", 30);

    expect(slots).toEqual([]);
  });

  it("finds multiple slots within a single gap between busy periods", () => {
    // Busy 9:00–9:30 and 12:00–1:00. Gap from 9:45 to 11:45 (with buffers).
    // 30-min slots + 15-min buffer = 45-min spacing
    // Slot 1: 9:45–10:15, Slot 2: 10:30–11:00, Slot 3: 11:15–11:45
    const busy = [
      { start: "2025-01-15T17:00:00Z", end: "2025-01-15T17:30:00Z" }, // 9:00–9:30 AM PST
      { start: "2025-01-15T20:00:00Z", end: "2025-01-15T21:00:00Z" }, // 12:00–1:00 PM PST
    ];

    const slots = findSlots(busy, "2025-01-15", 30);

    expect(slots).toEqual([
      { start: "2025-01-15T09:45:00-08:00", end: "2025-01-15T10:15:00-08:00" },
      { start: "2025-01-15T10:30:00-08:00", end: "2025-01-15T11:00:00-08:00" },
      { start: "2025-01-15T11:15:00-08:00", end: "2025-01-15T11:45:00-08:00" },
    ]);
  });
});

describe("POST /api/availability", () => {
  function mockRes() {
    return {
      statusCode: 0,
      body: null as unknown,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(data: unknown) {
        this.body = data;
        return this;
      },
    };
  }

  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("rejects non-POST requests with 405", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = { method: "GET", body: {} } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(405);
    expect(res.body).toEqual({ error: "Method not allowed" });
  });

  it("returns 400 for missing preferredDate", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = { method: "POST", body: { durationMinutes: 30 } } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(400);
  });

  it("returns 400 for durationMinutes: 0", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = {
      method: "POST",
      body: { durationMinutes: 0, preferredDate: "2025-01-15" },
    } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(400);
  });

  it("returns 400 when req.body is undefined", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = { method: "POST", body: undefined } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(400);
  });

  it("returns 400 for malformed preferredDate", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = {
      method: "POST",
      body: { durationMinutes: 30, preferredDate: "not-a-date" },
    } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(400);
  });

  it("returns 400 for invalid durationMinutes", async () => {
    const { default: handler } = await import("../../api/availability.js");

    const req = {
      method: "POST",
      body: { durationMinutes: -5, preferredDate: "2025-01-15" },
    } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(400);
  });

  it("returns slots from Google Calendar freebusy data", async () => {
    // Stub env vars
    vi.stubEnv("GOOGLE_CALENDAR_ID", "test-cal-id");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@test.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----\\ntest\\n-----END PRIVATE KEY-----");
    vi.stubEnv("BLAND_API_KEY", "bland-key");
    vi.stubEnv("BLAND_WEBHOOK_SECRET", "bland-secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("NOTIFICATION_EMAIL", "test@example.com");

    // Mock the calendar module at the system boundary
    vi.doMock("../lib/calendar.js", () => ({
      createCalendarClient: () => ({
        freebusy: {
          query: vi.fn().mockResolvedValue({
            data: {
              calendars: {
                "test-cal-id": {
                  busy: [
                    {
                      start: "2025-01-15T17:00:00Z",
                      end: "2025-01-15T18:00:00Z",
                    }, // 9–10 AM PST
                  ],
                },
              },
            },
          }),
        },
      }),
    }));

    const { default: handler } = await import("../../api/availability.js");

    const req = {
      method: "POST",
      body: { durationMinutes: 30, preferredDate: "2025-01-15" },
    } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(200);
    // After busy 9–10 AM + 15 min buffer → first slot at 10:15
    expect((res.body as any).slots[0]).toEqual({
      start: "2025-01-15T10:15:00-08:00",
      end: "2025-01-15T10:45:00-08:00",
    });
    expect((res.body as any).slots).toHaveLength(3);
  });

  it("caps durationMinutes at 60 silently", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_ID", "test-cal-id");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@test.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----\\ntest\\n-----END PRIVATE KEY-----");
    vi.stubEnv("BLAND_API_KEY", "bland-key");
    vi.stubEnv("BLAND_WEBHOOK_SECRET", "bland-secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("NOTIFICATION_EMAIL", "test@example.com");

    vi.doMock("../lib/calendar.js", () => ({
      createCalendarClient: () => ({
        freebusy: {
          query: vi.fn().mockResolvedValue({
            data: {
              calendars: {
                "test-cal-id": { busy: [] },
              },
            },
          }),
        },
      }),
    }));

    const { default: handler } = await import("../../api/availability.js");

    const req = {
      method: "POST",
      body: { durationMinutes: 120, preferredDate: "2025-01-15" },
    } as any;
    const res = mockRes();

    await handler(req, res as any);

    expect(res.statusCode).toBe(200);
    // Duration capped to 60 → slot is 9:00–10:00, not 9:00–11:00
    expect((res.body as any).slots[0]).toEqual({
      start: "2025-01-15T09:00:00-08:00",
      end: "2025-01-15T10:00:00-08:00",
    });
  });
});
