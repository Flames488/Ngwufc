import { describe, expect, it } from "vitest";
import { isLocalControlIntent } from "@ngwu/game-core";
import {
  DISCONNECT_GRACE_MS,
  GameRoomManager,
} from "./gameRooms.js";

const idleIntent = {
  move: { x: 0, y: 0 },
  action: {
    pass: false,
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

describe("authoritative private match rooms", () => {
  it("creates private 4v4 rooms, assigns one seat per team, and rejects extra players", () => {
    const manager = new GameRoomManager();
    const host = manager.createRoom("host");
    expect(host.ok).toBe(true);
    if (!host.ok) throw new Error("Host room creation failed.");

    expect(host.seat.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(host.seat.team).toBe("A");
    expect(host.seat.reconnectToken).toHaveLength(43);
    expect(JSON.stringify(host.snapshot)).not.toContain(host.seat.reconnectToken);

    const guest = manager.joinRoom("guest", host.seat.code);
    expect(guest.ok).toBe(true);
    if (!guest.ok) throw new Error("Guest join failed.");
    expect(guest.seat.team).toBe("B");
    expect(guest.snapshot.status).toBe("playing");
    expect(guest.snapshot.game?.actors).toHaveLength(8);
    expect(guest.snapshot.game?.actors.filter(({ teamId }) => teamId === "A")).toHaveLength(4);
    expect(manager.getTick(host.seat.code, 1234)).toMatchObject({
      serverTime: 1234,
      actors: expect.arrayContaining([expect.any(Array)]),
      ball: expect.any(Array),
      actorActions: expect.any(Array),
    });
    const snapshotGame = guest.snapshot.game;
    if (!snapshotGame) throw new Error("Online game snapshot is missing.");
    expect(Object.keys(snapshotGame.actors[0]?.player ?? {})).toEqual(["number"]);
    expect(Object.keys(snapshotGame.engine).sort()).toEqual([
      "ball",
      "previousActorActions",
    ]);
    expect(Object.keys(snapshotGame.engine.ball).sort()).toEqual([
      "carrierId",
      "height",
      "position",
    ]);
    expect(Object.keys(snapshotGame.match).sort()).toEqual([
      "elapsedSeconds",
      "phase",
      "restart",
      "score",
    ]);
    expect(manager.joinRoom("extra", host.seat.code)).toEqual({
      ok: false,
      error: "That room is unavailable or full.",
    });
  });

  it("validates controls and runs match state only from server-owned rules", () => {
    const manager = new GameRoomManager();
    const host = manager.createRoom("host");
    if (!host.ok) throw new Error("Host room creation failed.");
    const guest = manager.joinRoom("guest", host.seat.code);
    if (!guest.ok) throw new Error("Guest join failed.");

    expect(manager.setInput("guest", { ...idleIntent, score: { A: 99, B: 0 } })).toBe(false);
    expect(
      manager.setInput("guest", {
        ...idleIntent,
        move: { x: 5, y: 0 },
      })
    ).toBe(false);

    const startTeam = guest.snapshot.game?.match.restart?.team;
    if (!startTeam) throw new Error("Initial kickoff team is missing.");
    const starterSocket = startTeam === "A" ? "host" : "guest";
    expect(
      manager.setInput(starterSocket, {
        ...idleIntent,
        action: { ...idleIntent.action, pass: true },
      })
    ).toBe(true);
    manager.advance(0.05);

    const started = manager.getSnapshot(host.seat.code);
    expect(started?.game?.match.phase).toBe("inPlay");
    expect(started?.game?.match.score).toEqual({ A: 0, B: 0 });
    expect(manager.endMatch("guest")).toBe(true);
    expect(manager.getSnapshot(host.seat.code)?.game?.match.phase).toBe("finished");
    expect(manager.getTick(host.seat.code)).toBeNull();
    expect(manager.setInput("guest", idleIntent)).toBe(false);
  });

  it("accepts the additive throw-in control action while rejecting malformed values", () => {
    expect(
      isLocalControlIntent({
        ...idleIntent,
        action: { ...idleIntent.action, throwIn: true },
      })
    ).toBe(true);
    expect(
      isLocalControlIntent({
        ...idleIntent,
        action: { ...idleIntent.action, throwIn: "true" },
      })
    ).toBe(false);
  });

  it("automatically starts kickoff after the countdown and pauses the match clock until then", () => {
    const manager = new GameRoomManager();
    const host = manager.createRoom("host");
    if (!host.ok) throw new Error("Host room creation failed.");
    const guest = manager.joinRoom("guest", host.seat.code);
    if (!guest.ok) throw new Error("Guest join failed.");

    const code = host.seat.code;
    for (let frame = 0; frame < 29; frame += 1) {
      manager.advance(0.1);
    }

    expect(manager.getSnapshot(code)?.game?.match).toMatchObject({
      phase: "restartPending",
      elapsedSeconds: 0,
    });
    manager.advance(0.1);
    expect(manager.getSnapshot(code)?.game?.match.phase).toBe("inPlay");
    expect(manager.getSnapshot(code)?.game?.match.elapsedSeconds).toBeGreaterThan(0);
  });

  it("restores a disconnected seat only with its token and within the grace window", () => {
    const manager = new GameRoomManager();
    const host = manager.createRoom("host");
    if (!host.ok) throw new Error("Host room creation failed.");
    const now = Date.now();
    manager.disconnect("host", now);

    expect(
      manager.reconnect("wrong-token", host.seat.code, "x".repeat(43), now + 1).ok
    ).toBe(false);
    const restored = manager.reconnect(
      "host-reconnected",
      host.seat.code,
      host.seat.reconnectToken,
      now + DISCONNECT_GRACE_MS - 1
    );
    expect(restored.ok).toBe(true);
    expect(manager.getRoomForSocketId("host-reconnected")).toBe(host.seat.code);
  });

  it("closes abandoned rooms after the disconnect grace period", () => {
    const manager = new GameRoomManager();
    const host = manager.createRoom("host");
    if (!host.ok) throw new Error("Host room creation failed.");
    const now = Date.now();
    manager.disconnect("host", now);

    expect(manager.advance(0, now + DISCONNECT_GRACE_MS + 1)).toEqual([
      host.seat.code,
    ]);
    expect(manager.getSnapshot(host.seat.code)).toBeNull();
  });

  it("expires inactive matches without recording a result", () => {
    const manager = new GameRoomManager();
    const now = Date.now();
    const host = manager.createRoom("host", now);
    if (!host.ok) throw new Error("Host room creation failed.");
    expect(manager.joinRoom("guest", host.seat.code, now).ok).toBe(true);

    expect(manager.advance(0, now + 30 * 60_000 + 1)).toEqual([
      host.seat.code,
    ]);
    expect(manager.getSnapshot(host.seat.code)).toBeNull();
  });
});
