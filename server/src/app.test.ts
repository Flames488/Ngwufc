import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createAppServer, type AppServerOptions } from "./app.js";
import { FixedWindowRateLimiter } from "./rateLimit.js";

let activeServer: Server | null = null;

async function startTestServer(options: AppServerOptions = {}): Promise<string> {
  const server = createAppServer({
    ...options,
    clientOrigin: "http://localhost:5173",
  });
  activeServer = server;

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address() as AddressInfo | null;
  if (!address) {
    throw new Error("Server address unavailable");
  }
  return `http://127.0.0.1:${address.port}`;
}

afterEach(async () => {
  if (!activeServer) return;
  const server = activeServer;
  activeServer = null;
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe("Stage 1 HTTP server", () => {
  it("responds 200 OK on GET /health", async () => {
    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/health`);
    const body = (await response.json()) as { status: string; service: string };

    expect(response.status).toBe(200);
    expect(body).toEqual({
      status: "ok",
      service: "ngwu-fc-server",
    });
  });

  describe("Stage 3 HTTP data foundation", () => {
    it("creates an anonymous session with a server-generated identifier", async () => {
      const baseUrl = await startTestServer();
      const response = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const body = (await response.json()) as {
        session: { id: string; createdAt: number };
      };

      expect(response.status).toBe(201);
      expect(body.session.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
      expect(body.session.createdAt).toEqual(expect.any(Number));
    });

    it("rejects malformed, unsupported, and unexpected session payloads", async () => {
      const baseUrl = await startTestServer();
      const malformed = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      });
      const unsupported = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: "POST",
        body: "{}",
      });
      const unexpected = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerName: "unvalidated input" }),
      });

      expect(malformed.status).toBe(400);
      expect(unsupported.status).toBe(415);
      expect(unexpected.status).toBe(400);
    });

    it("rejects request bodies over the configured size limit", async () => {
      const baseUrl = await startTestServer({ maxRequestBodyBytes: 8 });
      const response = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"extra":"too large"}',
      });

      expect(response.status).toBe(413);
      expect(await response.json()).toEqual({ error: "Payload Too Large" });
    });

    it("returns 429 and Retry-After after the per-client request limit", async () => {
      const baseUrl = await startTestServer({
        rateLimiter: new FixedWindowRateLimiter(1, 60_000),
      });

      expect((await fetch(`${baseUrl}/health`)).status).toBe(200);
      const limited = await fetch(`${baseUrl}/health`);

      expect(limited.status).toBe(429);
      expect(limited.headers.get("retry-after")).toBeTruthy();
      expect(await limited.json()).toEqual({ error: "Too Many Requests" });
    });
  });

  it("responds 404 JSON on unknown routes", async () => {
    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/unknown`);
    const body = (await response.json()) as { error: string };

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "Not Found" });
  });

  it("only returns CORS permission for an allowed client origin", async () => {
    const baseUrl = await startTestServer();
    const allowed = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    const blocked = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://not-ngwufc.example" },
    });

    expect(allowed.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:5173"
    );
    expect(blocked.headers.get("access-control-allow-origin")).toBeNull();
  });
});
