import type { AddressInfo } from "node:net";
import type { Server as HttpServer } from "node:http";
import { io as createClient, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { createAppServer } from "./app.js";
import { attachRealtime, type RealtimeService } from "./realtime.js";

const CLIENT_ORIGIN = "http://localhost:5173";
let activeServer: HttpServer | null = null;
let activeRealtime: RealtimeService | null = null;
let clients: Socket[] = [];

async function startRealtimeServer(): Promise<string> {
  const server = createAppServer({ clientOrigin: CLIENT_ORIGIN });
  activeServer = server;
  activeRealtime = attachRealtime(server, CLIENT_ORIGIN);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo | null;
  if (!address) throw new Error("Realtime test server address unavailable.");
  return `http://127.0.0.1:${address.port}`;
}

async function connectClient(
  url: string,
  auth: Record<string, unknown> = {}
): Promise<Socket> {
  const socket = createClient(url, {
    auth,
    reconnection: false,
    transports: ["websocket"],
  });
  clients.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });
  return socket;
}

function requestAck<T>(
  socket: Socket,
  event: string,
  ...args: unknown[]
): Promise<T> {
  return new Promise((resolve) => {
    socket.emit(event, ...args, resolve);
  });
}

afterEach(async () => {
  for (const client of clients) client.disconnect();
  clients = [];
  if (activeRealtime) {
    await activeRealtime.close();
    activeRealtime = null;
    activeServer = null;
    return;
  }
  if (activeServer?.listening) {
    const server = activeServer;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  activeServer = null;
});

describe("Socket.IO private matches", () => {
  it("creates and joins a two-seat room and rejects forged gameplay state", async () => {
    const url = await startRealtimeServer();
    const host = await connectClient(url);
    const created = await requestAck<{
      ok: boolean;
      seat: { code: string; reconnectToken: string };
    }>(host, "room:create");
    expect(created.ok).toBe(true);

    const guest = await connectClient(url);
    const hostJoinState = new Promise<{ status: string }>((resolve) =>
      host.once("room:state", resolve)
    );
    const joined = await requestAck<{
      ok: boolean;
      snapshot: {
        status: string;
        game: {
          actors: unknown[];
          match: { restart: { team: "A" | "B" } | null };
        };
      };
    }>(guest, "room:join", { code: created.seat.code });
    expect(joined.ok).toBe(true);
    expect(joined.snapshot.status).toBe("playing");
    expect(joined.snapshot.game.actors).toHaveLength(8);
    expect((await hostJoinState).status).toBe("playing");

    const rejected = await requestAck<{ ok: boolean }>(guest, "room:input", {
      score: { A: 10_000, B: 0 },
    });
    expect(rejected.ok).toBe(false);

    const hostTick = new Promise<{
      game: { match: { phase: string } } | null;
    }>((resolve) =>
      host.once("room:tick", (tick) =>
        resolve({
          game: {
            match: {
              phase: tick.phase,
            },
          },
        })
      )
    );
    const guestTick = new Promise<{
      phase: string;
      actors: readonly unknown[];
    }>((resolve) =>
      guest.once("room:tick", (tick) =>
        resolve({ phase: tick.phase, actors: tick.actors })
      )
    );
    const restartTeam = joined.snapshot.game.match.restart?.team;
    if (!restartTeam) throw new Error("Initial kickoff is missing.");
    const kicker = restartTeam === "A" ? host : guest;
    const startIntent = {
      move: { x: 0, y: 0 },
      action: {
        pass: true,
        through: false,
        shoot: false,
        shotPower: 0,
        powerShot: false,
        tackle: false,
        slide: false,
        switch: false,
        sprint: false,
        secondDefender: false,
        clear: false,
      },
    };
    const accepted = await requestAck<{ ok: boolean }>(
      kicker,
      "room:input",
      startIntent
    );
    expect(accepted.ok).toBe(true);
    expect((await hostTick).game?.match.phase).toBe("inPlay");
    const guestState = await guestTick;
    expect(guestState.phase).toBe("inPlay");
    expect(guestState.actors).toHaveLength(8);
  });

  it("restores a seat over a new connection using its reconnect token", async () => {
    const url = await startRealtimeServer();
    const host = await connectClient(url);
    const created = await requestAck<{
      ok: boolean;
      seat: { code: string; reconnectToken: string };
    }>(host, "room:create");
    expect(created.ok).toBe(true);
    host.disconnect();

    const restored = createClient(url, {
      reconnection: false,
      transports: ["websocket"],
      auth: {
        code: created.seat.code,
        reconnectToken: created.seat.reconnectToken,
      },
    });
    clients.push(restored);
    const responsePromise = new Promise<{
      ok: boolean;
      seat: { team: string };
    }>((resolve, reject) => {
      restored.once("room:reconnected", resolve);
      restored.once("connect_error", reject);
    });
    await new Promise<void>((resolve, reject) => {
      restored.once("connect", resolve);
      restored.once("connect_error", reject);
    });
    const response = await responsePromise;
    expect(response.ok).toBe(true);
    expect(response.seat.team).toBe("A");
  });
});
