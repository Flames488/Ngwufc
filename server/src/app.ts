import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { FixedWindowRateLimiter, type RateLimiter } from "./rateLimit.js";
import {
  InvalidJsonBodyError,
  readJsonBody,
  RequestBodyTooLargeError,
} from "./requestBody.js";
import { InMemorySessionStore, type SessionStore } from "./stores.js";
import { isCreateSessionPayload } from "./validation.js";

export interface AppServerOptions {
  clientOrigin?: string;
  sessionStore?: SessionStore;
  rateLimiter?: RateLimiter;
  maxRequestBodyBytes?: number;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

function getRequestPath(req: IncomingMessage): string {
  return new URL(req.url ?? "/", "http://localhost").pathname;
}

/**
 * Creates the Stage 3 HTTP API foundation. Realtime multiplayer and persistence
 * remain deferred.
 */
export function createAppServer(options: AppServerOptions = {}): Server {
  const clientOrigin = options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  const sessionStore = options.sessionStore ?? new InMemorySessionStore();
  const rateLimiter = options.rateLimiter ?? new FixedWindowRateLimiter();
  const maxRequestBodyBytes = options.maxRequestBodyBytes ?? 16_384;

  if (!Number.isInteger(maxRequestBodyBytes) || maxRequestBodyBytes < 1) {
    throw new Error("maxRequestBodyBytes must be a positive integer");
  }

  return createServer((req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Access-Control-Allow-Origin", clientOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const requestPath = getRequestPath(req);
    const rateLimit = rateLimiter.consume(req.socket.remoteAddress ?? "unknown");
    if (!rateLimit.allowed) {
      req.resume();
      sendJson(
        res,
        429,
        { error: "Too Many Requests" },
        { "Retry-After": String(rateLimit.retryAfterSeconds) }
      );
      return;
    }

    if (req.method === "GET" && requestPath === "/health") {
      sendJson(res, 200, {
        status: "ok",
        service: "ngwu-fc-server",
      });
      return;
    }

    if (req.method === "POST" && requestPath === "/api/v1/sessions") {
      void (async () => {
        let payload: unknown;
        try {
          payload = await readJsonBody(req, maxRequestBodyBytes);
        } catch (error) {
          if (error instanceof RequestBodyTooLargeError) {
            sendJson(res, 413, { error: "Payload Too Large" });
            return;
          }
          if (error instanceof InvalidJsonBodyError) {
            sendJson(res, 400, { error: "Invalid JSON body" });
            return;
          }
          throw error;
        }

        const contentType = req.headers["content-type"]?.split(";", 1)[0].trim().toLowerCase();
        if (contentType !== "application/json") {
          sendJson(res, 415, { error: "Content-Type must be application/json" });
          return;
        }
        if (!isCreateSessionPayload(payload)) {
          sendJson(res, 400, { error: "Invalid session payload" });
          return;
        }

        const session = { id: randomUUID(), createdAt: Date.now() };
        await sessionStore.create(session);
        sendJson(res, 201, { session });
      })().catch((error: unknown) => {
        console.error("Session request failed:", error);
        if (!res.headersSent) {
          sendJson(res, 500, { error: "Internal Server Error" });
        } else {
          res.destroy(error instanceof Error ? error : undefined);
        }
      });
      return;
    }

    req.resume();
    sendJson(res, 404, { error: "Not Found" });
  });
}
