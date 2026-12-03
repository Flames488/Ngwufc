import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

export interface AppServerOptions {
  clientOrigin?: string;
}

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

/**
 * Creates the minimal Stage 1 Node HTTP server exposing GET /health.
 * Realtime multiplayer (Socket.IO) and persistence remain deferred.
 */
export function createAppServer(options: AppServerOptions = {}): Server {
  const clientOrigin = options.clientOrigin ?? process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

  return createServer((req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Access-Control-Allow-Origin", clientOrigin);
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const requestPath = (req.url ?? "/").split("?")[0];

    if (req.method === "GET" && requestPath === "/health") {
      sendJson(res, 200, {
        status: "ok",
        service: "ngwu-fc-server",
      });
      return;
    }

    sendJson(res, 404, {
      error: "Not Found",
    });
  });
}
