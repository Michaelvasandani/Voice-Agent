import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "node:crypto";

const WEBHOOK_SECRET = "test-webhook-secret";
const NOTIFICATION_EMAIL = "michael@example.com";
const RESEND_API_KEY = "re_test_key";

const mockSend = vi.fn().mockResolvedValue({ id: "email-1" });

vi.mock("../lib/resend.js", () => ({
  createResendClient: () => ({ emails: { send: mockSend } }),
}));

vi.mock("../lib/env.js", () => ({
  getEnv: () => ({
    blandWebhookSecret: WEBHOOK_SECRET,
    notificationEmail: NOTIFICATION_EMAIL,
    resendApiKey: RESEND_API_KEY,
  }),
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

function sign(body: string): string {
  return crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(body)
    .digest("hex");
}

describe("POST /api/bland/post-call", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 for invalid webhook signature", async () => {
    const { default: handler } = await import("../../api/bland/post-call.js");

    const body = { call_id: "test-1" };
    const req = {
      method: "POST",
      headers: { "x-bland-signature": "invalid-signature" },
      body,
    };
    const res = makeRes();

    await handler(req as any, res as any);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: "Invalid signature" });
  });

  it("sends summary email and returns 200 for valid signature", async () => {
    const { default: handler } = await import("../../api/bland/post-call.js");

    const body = {
      call_id: "call-42",
      from: "+15551234567",
      to: "+15559876543",
      status: "completed",
      variables: {
        callerName: "Jane Doe",
        callerEmail: "jane@example.com",
        intent: "schedule a call",
        scheduledTime: "2026-07-22T10:00:00Z",
      },
      concatenated_transcript: "Agent: Hello. Jane: I'd like to schedule a call.",
      call_length: 120,
    };
    const rawBody = JSON.stringify(body);
    const req = {
      method: "POST",
      headers: { "x-bland-signature": sign(rawBody) },
      body,
    };
    const res = makeRes();

    await handler(req as any, res as any);

    expect(res.statusCode).toBe(200);
    expect(mockSend).toHaveBeenCalledOnce();

    const emailArg = mockSend.mock.calls[0][0];
    expect(emailArg.to).toBe("michael@example.com");
    expect(emailArg.subject).toContain("Jane Doe");
    expect(emailArg.html).toContain("Jane Doe");
    expect(emailArg.html).toContain("+15551234567");
    expect(emailArg.html).toContain("jane@example.com");
    expect(emailArg.html).toContain("schedule a call");
    expect(emailArg.html).toContain("2026-07-22T10:00:00Z");
    expect(emailArg.html).toContain("Agent: Hello. Jane: I'd like to schedule a call.");
  });

  it("sends summary email for abandoned calls with empty transcript", async () => {
    const { default: handler } = await import("../../api/bland/post-call.js");

    const body = {
      call_id: "call-99",
      from: "+15550000000",
      to: "+15559876543",
      status: "abandoned",
      variables: {},
      concatenated_transcript: "",
      call_length: 3,
    };
    const rawBody = JSON.stringify(body);
    const req = {
      method: "POST",
      headers: { "x-bland-signature": sign(rawBody) },
      body,
    };
    const res = makeRes();

    await handler(req as any, res as any);

    expect(res.statusCode).toBe(200);
    expect(mockSend).toHaveBeenCalledOnce();

    const emailArg = mockSend.mock.calls[0][0];
    expect(emailArg.to).toBe("michael@example.com");
    expect(emailArg.subject).toContain("Unknown Caller");
    expect(emailArg.html).toContain("abandoned");
    expect(emailArg.html).toContain("+15550000000");
  });
});
