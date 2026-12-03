import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createAppServer } from "./app.js";

let activeServer: Server | null = null;

async function startTestServer(): Promise<string> {
  const server = createAppServer({ clientOrigin: "http://localhost:5173" });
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

  it("responds 404 JSON on unknown routes", async () => {
    const baseUrl = await startTestServer();
    const response = await fetch(`${baseUrl}/unknown`);
    const body = (await response.json()) as { error: string };

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "Not Found" });
  });
});
