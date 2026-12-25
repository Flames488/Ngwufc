import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import {
  FIELD_BOUNDS,
  IDLE_CONTROL_INTENT,
  PROTOTYPE_GOALS,
  TEAM_A_ROSTER,
  TEAM_B_ROSTER,
  advanceMatchClock,
  applyMatchEvents,
  createFairLineup,
  createFootballEngineState,
  createLineupActors,
  createMatchState,
  decideFootballAI,
  finishMatch,
  findRestartReceiverForAim,
  isLocalControlIntent,
  releaseRestartBall,
  resetBallForRestart,
  prepareRestartActors,
  separatePlayerEntities,
  selectControlledPlayerAfterPossessionChange,
  startMatchRestart,
  stepFootballEngine,
  stepPlayerEntity,
  turnPlayerFacing,
  type FootballActorIntent,
  type FootballEngineState,
  type LineupActor,
  type LocalControlIntent,
  type MatchRestart,
  type OnlineGameState,
  type OnlineRoomResponse,
  type OnlineRoomSnapshot,
  type OnlineRoomTick,
  type TeamSide,
} from "@ngwu/game-core";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const DISCONNECT_GRACE_MS = 20_000;
const WAITING_ROOM_TTL_MS = 10 * 60_000;
const ROOM_IDLE_TTL_MS = 30 * 60_000;
const PLAYER_RADIUS = 28;
const HUMAN_SPEED = 170;
const AI_SPEED = 150;

interface Seat {
  readonly team: TeamSide;
  readonly tokenDigest: string;
  socketId: string | null;
  disconnectedAt: number | null;
  input: LocalControlIntent;
  inputUpdatedAt: number;
  previousSwitch: boolean;
}

interface GameRoom {
  readonly code: string;
  updatedAt: number;
  status: "waiting" | "playing";
  readonly seats: Record<TeamSide, Seat | null>;
  game: OnlineGameState | null;
}

export class GameRoomManager {
  private readonly rooms = new Map<string, GameRoom>();
  private readonly roomBySocket = new Map<string, string>();

  createRoom(socketId: string, now = Date.now()): OnlineRoomResponse {
    if (this.roomBySocket.has(socketId)) {
      return { ok: false, error: "This connection is already in a room." };
    }

    let code = this.generateRoomCode();
    while (this.rooms.has(code)) code = this.generateRoomCode();

    const { seat, token } = this.createSeat("A", socketId);
    const room: GameRoom = {
      code,
      updatedAt: now,
      status: "waiting",
      seats: { A: seat, B: null },
      game: null,
    };
    this.rooms.set(code, room);
    this.roomBySocket.set(socketId, code);
    return this.success(room, seat, token);
  }

  joinRoom(socketId: string, rawCode: unknown, now = Date.now()): OnlineRoomResponse {
    if (this.roomBySocket.has(socketId)) {
      return { ok: false, error: "This connection is already in a room." };
    }
    if (typeof rawCode !== "string" || !/^[A-Z0-9]{6}$/.test(rawCode)) {
      return { ok: false, error: "Enter a valid room code." };
    }

    const room = this.rooms.get(rawCode);
    if (
      !room ||
      room.status !== "waiting" ||
      room.seats.B ||
      !room.seats.A?.socketId
    ) {
      return { ok: false, error: "That room is unavailable or full." };
    }

    const { seat, token } = this.createSeat("B", socketId);
    room.seats.B = seat;
    room.status = "playing";
    room.updatedAt = now;
    room.game = createOnlineGame();
    this.roomBySocket.set(socketId, rawCode);
    return this.success(room, seat, token);
  }

  reconnect(
    socketId: string,
    rawCode: unknown,
    rawToken: unknown,
    now = Date.now()
  ): OnlineRoomResponse {
    if (
      this.roomBySocket.has(socketId) ||
      typeof rawCode !== "string" ||
      typeof rawToken !== "string" ||
      rawToken.length < 32 ||
      rawToken.length > 128
    ) {
      return { ok: false, error: "Unable to reconnect to that room." };
    }

    const room = this.rooms.get(rawCode);
    if (!room) return { ok: false, error: "Unable to reconnect to that room." };

    const seat = room.seats.A && tokensMatch(room.seats.A.tokenDigest, rawToken)
      ? room.seats.A
      : room.seats.B && tokensMatch(room.seats.B.tokenDigest, rawToken)
        ? room.seats.B
        : null;
    if (
      !seat ||
      seat.socketId !== null ||
      seat.disconnectedAt === null ||
      now - seat.disconnectedAt > DISCONNECT_GRACE_MS
    ) {
      return { ok: false, error: "Unable to reconnect to that room." };
    }

    seat.socketId = socketId;
    seat.disconnectedAt = null;
    seat.input = IDLE_CONTROL_INTENT;
    seat.inputUpdatedAt = now;
    room.updatedAt = now;
    this.roomBySocket.set(socketId, rawCode);
    return this.success(room, seat, rawToken);
  }

  setInput(socketId: string, value: unknown, now = Date.now()): boolean {
    if (!isLocalControlIntent(value)) return false;
    const room = this.getRoomForSocket(socketId);
    const seat = room ? this.getSeatForSocket(room, socketId) : null;
    if (
      !room ||
      !seat ||
      room.status !== "playing" ||
      room.game?.match.phase === "finished"
    ) {
      return false;
    }

    seat.input = value;
    seat.inputUpdatedAt = now;
    room.updatedAt = now;
    return true;
  }

  endMatch(socketId: string): boolean {
    const room = this.getRoomForSocket(socketId);
    const seat = room ? this.getSeatForSocket(room, socketId) : null;
    if (!room || !seat || room.status !== "playing" || !room.game) return false;
    room.game = { ...room.game, match: finishMatch(room.game.match) };
    room.updatedAt = Date.now();
    return true;
  }

  disconnect(socketId: string, now = Date.now()): void {
    const room = this.getRoomForSocket(socketId);
    const seat = room ? this.getSeatForSocket(room, socketId) : null;
    if (!room || !seat) return;

    seat.socketId = null;
    seat.disconnectedAt = now;
    seat.input = IDLE_CONTROL_INTENT;
    seat.inputUpdatedAt = now;
    this.roomBySocket.delete(socketId);
  }

  advance(elapsedSeconds: number, now = Date.now()): readonly string[] {
    const closedRooms: string[] = [];
    for (const room of this.rooms.values()) {
      if (
        now - room.updatedAt >
          (room.status === "waiting" ? WAITING_ROOM_TTL_MS : ROOM_IDLE_TTL_MS) ||
        Object.values(room.seats).some(
          (seat) =>
            seat?.disconnectedAt !== null &&
            seat?.disconnectedAt !== undefined &&
            now - seat.disconnectedAt > DISCONNECT_GRACE_MS
        )
      ) {
        closedRooms.push(room.code);
        this.deleteRoom(room);
        continue;
      }

      if (
        room.status !== "playing" ||
        !room.game ||
        !room.seats.A?.socketId ||
        !room.seats.B?.socketId
      ) {
        continue;
      }
      for (const seat of [room.seats.A, room.seats.B]) {
        if (seat && now - seat.inputUpdatedAt > 150) {
          seat.input = IDLE_CONTROL_INTENT;
        }
      }
      this.stepRoom(room, Math.min(0.1, Math.max(0, elapsedSeconds)));
    }
    return closedRooms;
  }

  getSnapshot(code: string): OnlineRoomSnapshot | null {
    const room = this.rooms.get(code);
    return room ? this.snapshot(room) : null;
  }

  getTick(code: string, serverTime = Date.now()): OnlineRoomTick | null {
    const room = this.rooms.get(code);
    const game = room?.status === "playing" ? room.game : null;
    if (!room || !game || game.match.phase === "finished") return null;

    return {
      serverTime,
      // Actor order stays fixed for a room, so ticks omit static player identity.
      actors: game.actors.map(
        ({ x, y, facing }) => [x, y, facing.x, facing.y] as const
      ),
      ball: [
        game.engine.ball.position.x,
        game.engine.ball.position.y,
        game.engine.ball.carrierId,
        game.engine.ball.height,
      ],
      actorActions: game.actors.map(
        (actor) =>
          (actor.id === game.controlledPlayerIds.A
            ? game.engine.previousActions
            : game.engine.previousActorActions[actor.id]) ??
          IDLE_CONTROL_INTENT.action
      ),
      phase: game.match.phase,
      score: [game.match.score.A, game.match.score.B],
      elapsedSeconds: game.match.elapsedSeconds,
      restart: game.match.restart,
      controlledPlayerIds: [
        game.controlledPlayerIds.A,
        game.controlledPlayerIds.B,
      ],
    };
  }

  getRoomCodes(): readonly string[] {
    return [...this.rooms.keys()];
  }

  getRoomForSocketId(socketId: string): string | null {
    return this.roomBySocket.get(socketId) ?? null;
  }

  private stepRoom(room: GameRoom, elapsedSeconds: number): void {
    const game = room.game;
    const seatA = room.seats.A;
    const seatB = room.seats.B;
    if (!game || !seatA || !seatB || elapsedSeconds <= 0) return;

    let controlledPlayerIds = { ...game.controlledPlayerIds };
    for (const seat of [seatA, seatB]) {
      if (seat.input.action.switch && !seat.previousSwitch) {
        const teammates = game.actors.filter((actor) => actor.teamId === seat.team);
        const currentIndex = teammates.findIndex(
          (actor) => actor.id === controlledPlayerIds[seat.team]
        );
        const next = teammates[(currentIndex + 1 + teammates.length) % teammates.length];
        if (next) controlledPlayerIds[seat.team] = next.id;
      }
      seat.previousSwitch = seat.input.action.switch;
    }

    let match = game.match;
    let restartToTake: MatchRestart | null = null;
    let restartInput = IDLE_CONTROL_INTENT;
    if (match.phase === "restartPending") {
      restartToTake = match.restart;
      const restartTeam = restartToTake?.team;
      if (restartTeam !== "A" && restartTeam !== "B") return;
      restartInput = restartTeam === "A" ? seatA.input : seatB.input;
      match = advanceMatchClock(match, elapsedSeconds);
      const takeRestart =
        restartToTake?.kind === "throw-in"
          ? restartInput.action.throwIn
          : restartToTake?.kind === "kickoff"
            ? restartInput.action.pass
            : restartInput.action.pass || restartInput.action.shoot;
      if (match.phase === "restartPending" && takeRestart) {
        match = startMatchRestart(match);
      }
      if (match.phase === "restartPending") {
        room.game = { ...game, match };
        return;
      }
    }
    if (match.phase === "finished") return;

    let actors = game.actors.map((actor) => ({ ...actor }));
    let simulationEngine = game.engine;
    if (
      restartToTake &&
      restartToTake.kind !== "kickoff" &&
      match.phase === "inPlay"
    ) {
      const restartActor =
        actors.find((actor) => actor.id === restartToTake?.takerId) ??
        nearestActor(actors, restartToTake.team, restartToTake.position);
      const receiver =
        restartToTake.kind === "throw-in"
          ? findRestartReceiverForAim(
              actors,
              restartToTake,
              restartInput.move
            )
          : undefined;
      simulationEngine = releaseRestartBall(
        simulationEngine,
        restartActor,
        restartToTake.kind,
        restartInput.move,
        receiver
          ? { x: receiver.x, y: receiver.y }
          : undefined
      );
    }

    const decisionA = decideFootballAI(
      actors,
      simulationEngine.ball,
      "A",
      controlledPlayerIds.A,
      FIELD_BOUNDS,
      seatA.input.action.secondDefender
    );
    const decisionB = decideFootballAI(
      actors,
      simulationEngine.ball,
      "B",
      controlledPlayerIds.B,
      FIELD_BOUNDS,
      seatB.input.action.secondDefender
    );
    const aiByActor = new Map(
      [
        ...decisionA.filter((decision) =>
          actors.some(
            (actor) => actor.id === decision.actorId && actor.teamId === "A"
          )
        ),
        ...decisionB.filter((decision) =>
          actors.some(
            (actor) => actor.id === decision.actorId && actor.teamId === "B"
          )
        ),
      ].map((decision) => [decision.actorId, decision])
    );

    const controls: Record<string, LocalControlIntent> = {
      [controlledPlayerIds.A]: seatA.input,
      [controlledPlayerIds.B]: seatB.input,
    };
    const actorIntents: FootballActorIntent[] = [];
    for (let index = 0; index < actors.length; index += 1) {
      const actor = actors[index];
      if (!actor) continue;
      const humanIntent = controls[actor.id];
      const aiDecision = aiByActor.get(actor.id);
      const move = humanIntent?.move ?? aiDecision?.move ?? IDLE_CONTROL_INTENT.move;
      const action = humanIntent?.action ?? aiDecision?.action ?? IDLE_CONTROL_INTENT.action;
      if (actor.id !== controlledPlayerIds.A) {
        actorIntents.push({ actorId: actor.id, intent: { move, action } });
      }

      const next = stepPlayerEntity(
        actor,
        move,
        elapsedSeconds,
        FIELD_BOUNDS,
        humanIntent ? HUMAN_SPEED : AI_SPEED,
        actors.filter((_, obstacleIndex) => obstacleIndex !== index),
        Boolean(humanIntent?.action.sprint)
      );
      actors[index] = {
        ...actor,
        ...next,
        facing: turnPlayerFacing(actor.facing, move, elapsedSeconds),
      };
    }
    actors = separatePlayerEntities(actors, FIELD_BOUNDS);

    const previousBall = simulationEngine.ball;
    const result = stepFootballEngine(
      simulationEngine,
      actors,
      controlledPlayerIds.A,
      seatA.input,
      elapsedSeconds,
      FIELD_BOUNDS,
      PROTOTYPE_GOALS,
      actorIntents
    );
    match = applyMatchEvents(
      advanceMatchClock(match, elapsedSeconds),
      result.events,
      result.state.ball,
      FIELD_BOUNDS,
      actors
    );

    let engine = result.state;
    if (match.phase === "restartPending" && match.restart) {
      actors = prepareRestartActors(actors, match.restart, FIELD_BOUNDS);
      const restartActor =
        actors.find((actor) => actor.id === match.restart?.takerId) ??
        nearestActor(actors, match.restart.team, match.restart.position);
      const restartIndex = actors.findIndex((actor) => actor.id === restartActor.id);
      actors[restartIndex] = { ...restartActor, ...match.restart.position };
      engine = resetBallForRestart(engine, match.restart.position);
      engine = {
        ...engine,
        ball: {
          ...engine.ball,
          carrierId: match.restart.kind === "kickoff" ? restartActor.id : null,
          lastTouchTeamId: restartActor.teamId,
        },
      };
      controlledPlayerIds[match.restart.team] = restartActor.id;
    } else {
      controlledPlayerIds = {
        A: selectControlledPlayerAfterPossessionChange(
          controlledPlayerIds.A,
          previousBall,
          result.state.ball,
          actors,
          "A"
        ),
        B: selectControlledPlayerAfterPossessionChange(
          controlledPlayerIds.B,
          previousBall,
          result.state.ball,
          actors,
          "B"
        ),
      };
    }

    room.game = {
      actors,
      engine,
      match,
      controlledPlayerIds,
    };
  }

  private snapshot(room: GameRoom): OnlineRoomSnapshot {
    const game = room.game;
    return {
      code: room.code,
      status: room.status,
      serverTime: Date.now(),
      seats: (["A", "B"] as const)
        .map((team) => room.seats[team])
        .filter((seat): seat is Seat => seat !== null)
        .map((seat) => ({
          team: seat.team,
          connected: seat.socketId !== null,
        })),
      game: game
        ? {
            actors: game.actors.map((actor) => ({
              id: actor.id,
              teamId: actor.teamId,
              player: { number: actor.player.number },
              role: actor.role,
              x: actor.x,
              y: actor.y,
              facing: actor.facing,
            })),
            engine: {
              ball: {
                position: game.engine.ball.position,
                carrierId: game.engine.ball.carrierId,
                height: game.engine.ball.height,
              },
              previousActorActions: Object.fromEntries(
                game.actors.map((actor) => [
                  actor.id,
                  (actor.id === game.controlledPlayerIds.A
                    ? game.engine.previousActions
                    : game.engine.previousActorActions[actor.id]) ??
                    IDLE_CONTROL_INTENT.action,
                ])
              ),
            },
            match: {
              phase: game.match.phase,
              score: game.match.score,
              elapsedSeconds: game.match.elapsedSeconds,
              restart: game.match.restart,
            },
            controlledPlayerIds: game.controlledPlayerIds,
          }
        : null,
    };
  }

  private success(
    room: GameRoom,
    seat: Seat,
    reconnectToken = generateToken()
  ): OnlineRoomResponse {
    return {
      ok: true,
      seat: {
        code: room.code,
        team: seat.team,
        reconnectToken,
      },
      snapshot: this.snapshot(room),
    };
  }

  private createSeat(
    team: TeamSide,
    socketId: string
  ): { seat: Seat; token: string } {
    const token = generateToken();
    return {
      token,
      seat: {
        team,
        tokenDigest: digestToken(token),
        socketId,
        disconnectedAt: null,
        input: IDLE_CONTROL_INTENT,
        inputUpdatedAt: Date.now(),
        previousSwitch: false,
      },
    };
  }

  private generateRoomCode(): string {
    return Array.from(
      { length: 6 },
      () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]
    ).join("");
  }

  private getRoomForSocket(socketId: string): GameRoom | null {
    const code = this.roomBySocket.get(socketId);
    return code ? this.rooms.get(code) ?? null : null;
  }

  private getSeatForSocket(room: GameRoom, socketId: string): Seat | null {
    return Object.values(room.seats).find((seat) => seat?.socketId === socketId) ?? null;
  }

  private deleteRoom(room: GameRoom): void {
    this.rooms.delete(room.code);
    for (const seat of Object.values(room.seats)) {
      if (seat?.socketId) this.roomBySocket.delete(seat.socketId);
    }
  }
}

function createOnlineGame(): OnlineGameState {
  const lineups = {
    A: createFairLineup(TEAM_A_ROSTER),
    B: createFairLineup(TEAM_B_ROSTER),
  };
  let actors = [...createLineupActors(lineups, FIELD_BOUNDS, PLAYER_RADIUS)];
  const kickoffTeam: TeamSide = Math.random() < 0.5 ? "A" : "B";
  const match = createMatchState(kickoffTeam, FIELD_BOUNDS);
  const kickoffPosition = match.restart?.position;
  if (!kickoffPosition) throw new Error("Initial kickoff position is missing.");

  const kickoffActor = nearestActor(actors, kickoffTeam, kickoffPosition);
  actors = actors.map((actor) =>
    actor.id === kickoffActor.id ? { ...actor, ...kickoffPosition } : actor
  );
  const firstA = actors.find((actor) => actor.teamId === "A");
  const firstB = actors.find((actor) => actor.teamId === "B");
  if (!firstA || !firstB) throw new Error("Both teams need active players.");

  const state = createFootballEngineState(kickoffPosition);
  const engine: FootballEngineState = {
    ...state,
    ball: {
      ...state.ball,
      carrierId: kickoffActor.id,
      lastTouchTeamId: kickoffActor.teamId,
    },
  };
  return {
    actors,
    engine,
    match,
    controlledPlayerIds: {
      A: kickoffTeam === "A" ? kickoffActor.id : firstA.id,
      B: kickoffTeam === "B" ? kickoffActor.id : firstB.id,
    },
  };
}

function nearestActor(
  actors: readonly LineupActor[],
  team: TeamSide,
  position: { readonly x: number; readonly y: number }
): LineupActor {
  const result = actors
    .filter((actor) => actor.teamId === team)
    .sort(
      (first, second) =>
        distanceSquared(first, position) - distanceSquared(second, position) ||
        first.id.localeCompare(second.id)
    )[0];
  if (!result) throw new Error(`Team ${team} has no active players.`);
  return result;
}

function distanceSquared(
  first: { readonly x: number; readonly y: number },
  second: { readonly x: number; readonly y: number }
): number {
  return (first.x - second.x) ** 2 + (first.y - second.y) ** 2;
}

function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

function digestToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokensMatch(expectedDigest: string, token: string): boolean {
  const expected = Buffer.from(expectedDigest, "hex");
  const actual = Buffer.from(digestToken(token), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
