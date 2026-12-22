import { io, type Socket } from "socket.io-client";
import type {
  LocalControlIntent,
  OnlineRoomResponse,
  OnlineRoomSnapshot,
} from "@ngwu/game-core";

interface ServerToClientEvents {
  "room:state": (snapshot: OnlineRoomSnapshot) => void;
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
