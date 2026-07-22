import { describe, it, expect, vi, beforeEach } from "vitest";

describe("getEnv", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns all env vars when set", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_ID", "cal-id");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@test.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----");
    vi.stubEnv("BLAND_API_KEY", "bland-key");
    vi.stubEnv("BLAND_WEBHOOK_SECRET", "bland-secret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("NOTIFICATION_EMAIL", "test@example.com");

    const { getEnv } = await import("../lib/env.js");
    const env = getEnv();

    expect(env.googleCalendarId).toBe("cal-id");
    expect(env.resendApiKey).toBe("re_test");
  });

  it("throws when a required var is missing", async () => {
    const { getEnv } = await import("../lib/env.js");
    expect(() => getEnv()).toThrow("Missing required environment variable");
  });
});
