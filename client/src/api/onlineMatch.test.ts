import { describe, expect, it } from "vitest";
import { applyOnlineRoomTick } from "./onlineMatch.js";
import type {
  OnlineRoomSnapshot,
  OnlineRoomTick,
} from "@ngwu/game-core";

const snapshot: OnlineRoomSnapshot = {
  code: "ABC234",
  status: "playing",
  serverTime: 100,
  seats: [
    { team: "A", connected: true },
    { team: "B", connected: true },
  ],
  game: {
    actors: [
      {
        id: "player-1",
        teamId: "A",
        player: { number: 1 },
        x: 100,
        y: 120,
        facing: { x: 1, y: 0 },
      },
      {
        id: "player-2",
        teamId: "B",
        player: { number: 2 },
        x: 200,
        y: 220,
        facing: { x: -1, y: 0 },
      },
    ],
    engine: {
      ball: { position: { x: 150, y: 170 }, carrierId: null, height: 6 },
    },
    match: {
      phase: "inPlay",
      score: { A: 0, B: 0 },
      elapsedSeconds: 1,
      restart: null,
    },
    controlledPlayerIds: { A: "player-1", B: "player-2" },
  },
};

const tick: OnlineRoomTick = {
  serverTime: 150,
  actors: [
    [110, 125, 0, 1],
    [190, 215, 0, -1],
  ],
  ball: [111, 130, "player-1", 22],
  phase: "inPlay",
  score: [1, 0],
  elapsedSeconds: 2,
  restart: null,
  controlledPlayerIds: ["player-1", "player-2"],
};

describe("online room tick application", () => {
  it("applies dynamic state while preserving room and player identity", () => {
    const updated = applyOnlineRoomTick(snapshot, tick);

    expect(updated).toMatchObject({
      code: snapshot.code,
      seats: snapshot.seats,
      serverTime: 150,
      game: {
        actors: [
          {
            id: "player-1",
            player: { number: 1 },
            x: 110,
            y: 125,
            facing: { x: 0, y: 1 },
          },
          {
            id: "player-2",
            player: { number: 2 },
            x: 190,
            y: 215,
            facing: { x: 0, y: -1 },
          },
        ],
        engine: {
          ball: {
            position: { x: 111, y: 130 },
            carrierId: "player-1",
            height: 22,
          },
        },
        match: { score: { A: 1, B: 0 }, elapsedSeconds: 2 },
      },
    });
  });

  it("leaves non-playing or incompatible room snapshots unchanged", () => {
    const waitingRoom: OnlineRoomSnapshot = {
      ...snapshot,
      status: "waiting",
      game: null,
    };
    const mismatchedTick: OnlineRoomTick = { ...tick, actors: [[110, 125, 0, 1]] };

    expect(applyOnlineRoomTick(waitingRoom, tick)).toBe(waitingRoom);
    expect(applyOnlineRoomTick(snapshot, mismatchedTick)).toBe(snapshot);
  });
});
