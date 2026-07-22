import { describe, it, expect, vi, beforeEach } from "vitest";

describe("createCalendarClient", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns a calendar client when env vars are set", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_ID", "cal-id");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@test.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----\\ntest\\n-----END PRIVATE KEY-----");
    vi.stubEnv("BLAND_API_KEY", "bland-key");
    vi.stubEnv("BLAND_WEBHOOK_SECRET", "bland-secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("NOTIFICATION_EMAIL", "test@example.com");

    const { createCalendarClient } = await import("../lib/calendar.js");
    const client = createCalendarClient();

    expect(client).toBeDefined();
    expect(client.events).toBeDefined();
    expect(client.freebusy).toBeDefined();
  });
});
