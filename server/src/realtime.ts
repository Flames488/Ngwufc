import type { Server as HttpServer } from "node:http";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { Server } from "socket.io";
import type {
  OnlineRoomResponse,
  OnlineRoomSnapshot,
  OnlineRoomTick,
} from "@ngwu/game-core";
import { FixedWindowRateLimiter } from "./rateLimit.js";
import { getClientOrigins } from "./config.js";
import { GameRoomManager } from "./gameRooms.js";

interface ClientToServerEvents {
  "room:create": (ack: (response: OnlineRoomResponse) => void) => void;
  "room:join": (
    payload: { readonly code: unknown },
    ack: (response: OnlineRoomResponse) => void
  ) => void;
  "room:input": (
    payload: unknown,
    ack?: (response: { readonly ok: boolean; readonly error?: string }) => void
  ) => void;
  "room:end": (
    ack: (response: { readonly ok: boolean; readonly error?: string }) => void
  ) => void;
}

interface ServerToClientEvents {
  "room:state": (snapshot: OnlineRoomSnapshot) => void;
  "room:tick": (tick: OnlineRoomTick) => void;
  "room:reconnected": (response: OnlineRoomResponse) => void;
  "room:closed": (payload: { readonly reason: string }) => void;
}

interface SocketData {
  roomCode?: string;
  reconnectResponse?: OnlineRoomResponse;
}

interface RateWindow {
  startedAt: number;
  count: number;
}

export interface RealtimeService {
  close(): Promise<void>;
  getMetrics(): RealtimeMetrics;
}

export interface RealtimeMetrics {
  readonly tickDurationMs: MetricSummary;
  readonly tickIntervalMs: MetricSummary;
  readonly simulationDurationMs: MetricSummary;
  readonly broadcastDurationMs: MetricSummary;
  readonly eventLoopDelayMs: {
    readonly p95: number | null;
    readonly max: number | null;
  };
}

interface MetricSummary {
  readonly count: number;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly max: number | null;
}

export function attachRealtime(
  httpServer: HttpServer,
  clientOrigin?: string
): RealtimeService {
  const clientOrigins = clientOrigin ? [clientOrigin] : getClientOrigins();
  const rooms = new GameRoomManager();
  const rateWindows = new Map<string, RateWindow>();
  const connectionLimiter = new FixedWindowRateLimiter(60, 60_000);
  const tickDurations: number[] = [];
  const tickIntervals: number[] = [];
  const simulationDurations: number[] = [];
  const broadcastDurations: number[] = [];
  const metricsEnabled = process.env.NGWU_PERF_METRICS === "1";
  const eventLoopDelay = monitorEventLoopDelay({ resolution: 20 });
  if (metricsEnabled) eventLoopDelay.enable();
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: { origin: clientOrigins, methods: ["GET", "POST"] },
      maxHttpBufferSize: 16_384,
      allowRequest: (request, callback) => {
        const origin = request.headers.origin;
        callback(null, !origin || clientOrigins.includes(origin));
      },
    }
  );

  io.use((socket, next) => {
    if (!connectionLimiter.consume(socket.handshake.address).allowed) {
      next(new Error("Connection rate limit exceeded."));
      return;
    }
    const auth = socket.handshake.auth as {
      code?: unknown;
      reconnectToken?: unknown;
    };
    if (auth.code === undefined && auth.reconnectToken === undefined) {
      next();
      return;
    }
    const response = rooms.reconnect(
      socket.id,
      auth.code,
      auth.reconnectToken
    );
    if (!response.ok) {
      next(new Error(response.error));
      return;
    }
    socket.data.roomCode = response.seat.code;
    socket.data.reconnectResponse = response;
    next();
  });

  io.on("connection", (socket) => {
    const reconnected = socket.data.reconnectResponse;
    if (reconnected?.ok) {
      void socket.join(reconnected.seat.code);
      socket.emit("room:reconnected", reconnected);
      io.to(reconnected.seat.code).emit(
        "room:state",
        reconnected.snapshot
      );
    }

    socket.on("room:create", async (ack) => {
      if (typeof ack !== "function") return;
      if (!allowAction(socket.id, 5, 60_000)) {
        ack({ ok: false, error: "Room action rate limit exceeded." });
        return;
      }
      const response = rooms.createRoom(socket.id);
      if (!response.ok) {
        ack(response);
        return;
      }
      socket.data.roomCode = response.seat.code;
      await socket.join(response.seat.code);
      ack(response);
      io.to(response.seat.code).emit("room:state", response.snapshot);
    });

    socket.on("room:join", async (payload, ack) => {
      if (typeof ack !== "function") return;
      if (!allowAction(socket.id, 5, 60_000)) {
        ack({ ok: false, error: "Room action rate limit exceeded." });
        return;
      }
      const response = rooms.joinRoom(socket.id, payload?.code);
      if (!response.ok) {
        ack(response);
        return;
      }
      socket.data.roomCode = response.seat.code;
      await socket.join(response.seat.code);
      ack(response);
      io.to(response.seat.code).emit("room:state", response.snapshot);
    });

    socket.on("room:input", (payload, ack) => {
      if (!allowAction(socket.id, 30, 1_000)) {
        ack?.({ ok: false, error: "Input rate limit exceeded." });
        return;
      }
      if (!rooms.setInput(socket.id, payload)) {
        ack?.({ ok: false, error: "Control input was rejected." });
        return;
      }
      ack?.({ ok: true });
    });

    socket.on("room:end", (ack) => {
      if (typeof ack !== "function") return;
      if (!allowAction(socket.id, 5, 60_000)) {
        ack({ ok: false, error: "Room action rate limit exceeded." });
        return;
      }
      if (!rooms.endMatch(socket.id)) {
        ack({ ok: false, error: "The match could not be ended." });
        return;
      }
      const code = socket.data.roomCode;
      const snapshot = code ? rooms.getSnapshot(code) : null;
      if (snapshot && code) io.to(code).emit("room:state", snapshot);
      ack({ ok: true });
    });

    socket.on("disconnect", () => {
      rooms.disconnect(socket.id);
      rateWindows.delete(socket.id);
      const code = socket.data.roomCode;
      const snapshot = code ? rooms.getSnapshot(code) : null;
      if (snapshot) io.to(code!).emit("room:state", snapshot);
    });
  });

  const tickTimer = setInterval(() => {
    const tickStartedAt = performance.now();
    if (metricsEnabled) {
      recordMetric(tickIntervals, tickStartedAt - lastTickStartedAt);
    }
    lastTickStartedAt = tickStartedAt;
    const simulationStartedAt = performance.now();
    const closedRooms = rooms.advance(1 / 20);
    if (metricsEnabled) {
      recordMetric(simulationDurations, performance.now() - simulationStartedAt);
    }
    for (const code of closedRooms) {
      io.to(code).emit("room:closed", {
        reason:
          "The room expired after inactivity or a disconnect. No match result was recorded.",
      });
    }
    const broadcastStartedAt = performance.now();
    for (const code of rooms.getRoomCodes()) {
      const tick = rooms.getTick(code);
      if (tick) {
        // Fresh snapshots replace stale ones when a client is temporarily blocked.
        io.volatile.to(code).emit("room:tick", tick);
      }
    }
    if (metricsEnabled) {
      recordMetric(broadcastDurations, performance.now() - broadcastStartedAt);
      recordMetric(tickDurations, performance.now() - tickStartedAt);
    }
  }, 50);
  tickTimer.unref();
  let lastTickStartedAt = performance.now();

  return {
    getMetrics: () => ({
      tickDurationMs: summarizeMetrics(tickDurations),
      tickIntervalMs: summarizeMetrics(tickIntervals),
      simulationDurationMs: summarizeMetrics(simulationDurations),
      broadcastDurationMs: summarizeMetrics(broadcastDurations),
      eventLoopDelayMs: {
        p95: metricsEnabled
          ? nanosecondsToMilliseconds(eventLoopDelay.percentile(95))
          : null,
        max: metricsEnabled ? nanosecondsToMilliseconds(eventLoopDelay.max) : null,
      },
    }),
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(tickTimer);
        eventLoopDelay.disable();
        io.close(() => resolve());
      }),
  };

  function allowAction(socketId: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const current = rateWindows.get(socketId);
    if (!current || now - current.startedAt >= windowMs) {
      rateWindows.set(socketId, { startedAt: now, count: 1 });
      return true;
    }
    current.count += 1;
    return current.count <= limit;
  }
}

function recordMetric(samples: number[], value: number): void {
  samples.push(value);
  if (samples.length > 1200) samples.shift();
}

function summarizeMetrics(samples: readonly number[]): MetricSummary {
  if (samples.length === 0) {
    return { count: 0, p50: null, p95: null, max: null };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    count: sorted.length,
    p50: percentile(sorted, 0.5),
    p95: percentile(sorted, 0.95),
    max: sorted.at(-1) ?? null,
  };
}

function percentile(sorted: readonly number[], fraction: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1);
  return Number(sorted[index].toFixed(2));
}

function nanosecondsToMilliseconds(value: number): number | null {
  return Number.isFinite(value) ? Number((value / 1e6).toFixed(2)) : null;
}
