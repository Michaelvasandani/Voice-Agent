import { describe, it, expect, vi, beforeEach } from "vitest";
import type { VercelRequest, VercelResponse } from "@vercel/node";

// Mock the calendar module at the system boundary
vi.mock("../lib/calendar.js", () => ({
  createCalendarClient: vi.fn(),
}));

// Mock the env module at the system boundary
vi.mock("../lib/env.js", () => ({
  getEnv: vi.fn(() => ({
    googleCalendarId: "test-calendar-id",
    googleServiceAccountEmail: "sa@test.iam.gserviceaccount.com",
    googlePrivateKey: "fake-key",
    blandApiKey: "bland-key",
    blandWebhookSecret: "bland-secret",
    resendApiKey: "re_test",
    notificationEmail: "test@example.com",
  })),
}));

function makeRes() {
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

describe("POST /api/book", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-POST requests with 405", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = { method: "GET" } as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(405);
    expect(res.body).toEqual({ error: "Method not allowed" });
  });

  it("returns 400 when body is missing", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = { method: "POST", body: undefined } as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
  });

  it("returns 400 when startTime is not a valid date", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "not-a-date",
        durationMinutes: 30,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid startTime" });
  });

  it("returns 400 when durationMinutes is not a positive number", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: -5,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid durationMinutes" });
  });

  it("creates a calendar event and returns event details", async () => {
    const { createCalendarClient } = await import("../lib/calendar.js");
    const { default: handler } = await import("../../api/book.js");

    const mockInsert = vi.fn().mockResolvedValue({
      data: {
        id: "evt_123",
        start: { dateTime: "2026-07-21T10:00:00-07:00" },
        end: { dateTime: "2026-07-21T10:30:00-07:00" },
      },
    });

    vi.mocked(createCalendarClient).mockReturnValue({
      events: { insert: mockInsert },
    } as any);

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: 30,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    // Verify the insert was called with correct args
    expect(mockInsert).toHaveBeenCalledOnce();
    const insertArgs = mockInsert.mock.calls[0][0];
    expect(insertArgs.calendarId).toBe("test-calendar-id");
    expect(insertArgs.sendUpdates).toBe("all");
    expect(insertArgs.requestBody.summary).toBe("Call with Alice");
    expect(insertArgs.requestBody.description).toBe("Demo call");
    expect(insertArgs.requestBody.attendees).toEqual([
      { email: "alice@example.com" },
    ]);
    expect(insertArgs.requestBody.start).toEqual({
      dateTime: "2026-07-21T10:00:00.000Z",
      timeZone: "America/Los_Angeles",
    });
    expect(insertArgs.requestBody.end).toEqual({
      dateTime: "2026-07-21T10:30:00.000Z",
      timeZone: "America/Los_Angeles",
    });

    // Verify response shape
    expect(res.statusCode).toBe(200);
    const body = res.body as {
      success: boolean;
      eventId: string;
      start: string;
      end: string;
    };
    expect(body.success).toBe(true);
    expect(body.eventId).toBe("evt_123");
    // Times are formatted in PT from local Date objects, not from result.data
    expect(body.start).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    );
    expect(body.end).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    );
  });

  it("returns 400 when durationMinutes is a string", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: "30",
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid durationMinutes" });
  });

  it("returns 400 when callerEmail is missing", async () => {
    const { default: handler } = await import("../../api/book.js");

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: 30,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Missing required fields" });
  });

  it("returns empty eventId when result.data.id is null", async () => {
    const { createCalendarClient } = await import("../lib/calendar.js");
    const { default: handler } = await import("../../api/book.js");

    const mockInsert = vi.fn().mockResolvedValue({
      data: {
        id: null,
        start: { dateTime: "2026-07-21T10:00:00-07:00" },
        end: { dateTime: "2026-07-21T10:30:00-07:00" },
      },
    });

    vi.mocked(createCalendarClient).mockReturnValue({
      events: { insert: mockInsert },
    } as any);

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: 30,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(200);
    const body = res.body as { success: boolean; eventId: string };
    expect(body.success).toBe(true);
    expect(body.eventId).toBe("");
  });

  it("returns 500 when the Calendar API call fails", async () => {
    const { createCalendarClient } = await import("../lib/calendar.js");
    const { default: handler } = await import("../../api/book.js");

    const mockInsert = vi.fn().mockRejectedValue(new Error("API error"));

    vi.mocked(createCalendarClient).mockReturnValue({
      events: { insert: mockInsert },
    } as any);

    const req = {
      method: "POST",
      body: {
        callerName: "Alice",
        callerEmail: "alice@example.com",
        callerPhone: "+15551234567",
        startTime: "2026-07-21T10:00:00Z",
        durationMinutes: 30,
        purpose: "Demo call",
      },
    } as unknown as VercelRequest;
    const res = makeRes();

    await handler(req, res as unknown as VercelResponse);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ success: false });
  });
});
