import { io, type Socket } from "socket.io-client";
import type {
  LocalControlIntent,
  OnlineRoomTick,
  OnlineRoomResponse,
  OnlineRoomSnapshot,
} from "@ngwu/game-core";

interface ServerToClientEvents {
  "room:state": (snapshot: OnlineRoomSnapshot) => void;
  "room:tick": (tick: OnlineRoomTick) => void;
  "room:reconnected": (response: OnlineRoomResponse) => void;
  "room:closed": (payload: { readonly reason: string }) => void;
}

interface ClientToServerEvents {
  "room:create": (ack: (response: OnlineRoomResponse) => void) => void;
  "room:join": (
    payload: { readonly code: string },
    ack: (response: OnlineRoomResponse) => void
  ) => void;
  "room:input": (
    payload: LocalControlIntent,
    ack?: (response: { readonly ok: boolean; readonly error?: string }) => void
  ) => void;
  "room:end": (
    ack: (response: { readonly ok: boolean; readonly error?: string }) => void
  ) => void;
}

export type OnlineSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function applyOnlineRoomTick(
  snapshot: OnlineRoomSnapshot | null,
  tick: OnlineRoomTick
): OnlineRoomSnapshot | null {
  if (
    !snapshot?.game ||
    snapshot.status !== "playing" ||
    snapshot.game.actors.length !== tick.actors.length
  ) {
    return snapshot;
  }

  return {
    ...snapshot,
    serverTime: tick.serverTime,
    game: {
      ...snapshot.game,
      actors: snapshot.game.actors.map((actor, index) => {
        const [x, y, facingX, facingY] = tick.actors[index] ?? [
          actor.x,
          actor.y,
          actor.facing.x,
          actor.facing.y,
        ];
        return { ...actor, x, y, facing: { x: facingX, y: facingY } };
      }),
      engine: {
        ball: {
          position: { x: tick.ball[0], y: tick.ball[1] },
          carrierId: tick.ball[2],
        },
      },
      match: {
        phase: tick.phase,
        score: { A: tick.score[0], B: tick.score[1] },
        elapsedSeconds: tick.elapsedSeconds,
        restart: tick.restart,
      },
      controlledPlayerIds: {
        A: tick.controlledPlayerIds[0],
        B: tick.controlledPlayerIds[1],
      },
    },
  };
}

const SERVER_URL = (
  import.meta.env.VITE_SERVER_URL || "http://localhost:3001"
).replace(/\/+$/, "");

export function createOnlineSocket(): OnlineSocket {
  return io(SERVER_URL, {
    autoConnect: false,
    reconnectionAttempts: 5,
    timeout: 8_000,
  }) as OnlineSocket;
}
