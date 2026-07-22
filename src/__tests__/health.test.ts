import { describe, it, expect } from "vitest";

describe("health check", () => {
  it("returns ok status", async () => {
    // Import the handler — we test it as a function, not over HTTP
    const { default: handler } = await import("../../api/health.js");

    const res = {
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

    handler({} as any, res as any);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
