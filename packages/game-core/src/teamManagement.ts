import type { RosterPlayer, TeamSide } from "./roster.js";
import type {
  FootballActor,
  FootballFormation,
  Vector2,
} from "./footballEngine.js";
import type { MatchPhase, MatchRestart } from "./matchRules.js";
import type { PitchBounds } from "./playerEntity.js";

export const PLAYERS_PER_TEAM = 4;
export const OUTFIELD_FORMATION = [
  "defender",
  "midfielder",
  "forward",
] as const;

export type Formation = FootballFormation;
export type LineupRole = "goalkeeper" | "defender" | "midfielder" | "forward";

const FORMATION_ROLES: Readonly<Record<Formation, readonly LineupRole[]>> = {
  "1-1-2": ["defender", "forward", "forward"],
  "1-2-1": ["midfielder", "midfielder", "forward"],
};

export interface LineupPlayer {
  readonly player: RosterPlayer;
  readonly role: LineupRole;
}

export interface TeamLineup {
  readonly team: TeamSide;
  readonly formation: Formation;
  readonly starters: readonly LineupPlayer[];
  readonly substitutes: readonly RosterPlayer[];
}

export type TeamLineups = Readonly<Record<TeamSide, TeamLineup>>;

export interface LineupActor extends FootballActor {
  readonly teamId: TeamSide;
  readonly player: RosterPlayer;
  readonly role: LineupRole;
  readonly formation: Formation;
}

export interface RestartReceiverOption {
  readonly id: string;
  readonly number: number;
  readonly direction: Vector2;
}

type RestartReceiverActor = Pick<LineupActor, "id" | "teamId" | "x" | "y"> & {
  readonly player: Pick<RosterPlayer, "number">;
};

export interface LineupSelection {
  readonly starterNumbers: readonly number[];
  readonly goalkeeperNumber: number;
  readonly formation?: Formation;
}

export function createFairLineup(
  roster: readonly RosterPlayer[],
  random: () => number = Math.random,
  formation: Formation = "1-2-1"
): TeamLineup {
  validateRoster(roster);
  const shuffled = shuffle(roster, random);
  const starters = shuffled.slice(0, PLAYERS_PER_TEAM);
  const goalkeeper = starters[randomIndex(random, starters.length)];

  return createManualLineup(roster, {
    starterNumbers: starters.map(({ number }) => number),
    goalkeeperNumber: goalkeeper.number,
    formation,
  });
}

export function createManualLineup(
  roster: readonly RosterPlayer[],
  selection: LineupSelection
): TeamLineup {
  validateRoster(roster);
  if (selection.starterNumbers.length !== PLAYERS_PER_TEAM) {
    throw new Error(`A lineup must contain exactly ${PLAYERS_PER_TEAM} starters.`);
  }

  const starterNumbers = new Set(selection.starterNumbers);
  if (starterNumbers.size !== PLAYERS_PER_TEAM) {
    throw new Error("A lineup cannot contain duplicate players.");
  }
  if (!starterNumbers.has(selection.goalkeeperNumber)) {
    throw new Error("The goalkeeper must be one of the selected starters.");
  }

  const playersByNumber = new Map(roster.map((player) => [player.number, player]));
  const selectedPlayers = selection.starterNumbers.map((number) => {
    const player = playersByNumber.get(number);
    if (!player) throw new Error(`Player ${number} is not in this team's roster.`);
    return player;
  });
  const goalkeeper = playersByNumber.get(selection.goalkeeperNumber);
  if (!goalkeeper) {
    throw new Error(`Player ${selection.goalkeeperNumber} is not in this team's roster.`);
  }

  let outfieldIndex = 0;
  const formation = selection.formation ?? "1-2-1";
  const roles = FORMATION_ROLES[formation];
  const starters = selectedPlayers.map((player): LineupPlayer => {
    if (player.number === goalkeeper.number) {
      return { player, role: "goalkeeper" };
    }

    return {
      player,
      role: roles[outfieldIndex++] ?? "forward",
    };
  });

  return {
    team: roster[0].team,
    formation,
    starters,
    substitutes: roster.filter((player) => !starterNumbers.has(player.number)),
  };
}

export function setLineupFormation(
  lineup: TeamLineup,
  formation: Formation
): TeamLineup {
  const roster = [
    ...lineup.starters.map(({ player }) => player),
    ...lineup.substitutes,
  ];
  const goalkeeper = lineup.starters.find(
    ({ role }) => role === "goalkeeper"
  );
  if (!goalkeeper) throw new Error("A lineup must contain a goalkeeper.");

  return createManualLineup(roster, {
    starterNumbers: lineup.starters.map(({ player }) => player.number),
    goalkeeperNumber: goalkeeper.player.number,
    formation,
  });
}

export function createLineupActors(
  lineups: TeamLineups,
  bounds: PitchBounds,
  radius = 28
): readonly LineupActor[] {
  return (["A", "B"] as const).flatMap((team) => {
    const lineup = lineups[team];
    const roleIndexes = new Map<LineupRole, number>();
    return lineup.starters.map(({ player, role }) => {
      const roleIndex = roleIndexes.get(role) ?? 0;
      roleIndexes.set(role, roleIndex + 1);
      const position = getStartingPosition(
        role,
        team,
        bounds,
        lineup.formation,
        roleIndex
      );
      return {
        id: `player-${player.number}`,
        teamId: team,
        player,
        role,
        formation: lineup.formation,
        radius,
        ...position,
        facing: { x: team === "A" ? 1 : -1, y: 0 },
        velocityX: 0,
        velocityY: 0,
        stamina: 1,
      };
    })
  });
}

export function resetLineupActors(
  actors: readonly LineupActor[],
  bounds: PitchBounds
): LineupActor[] {
  const roleIndexes = new Map<string, number>();
  return actors.map((actor) => {
    const key = `${actor.teamId}:${actor.role}`;
    const roleIndex = roleIndexes.get(key) ?? 0;
    roleIndexes.set(key, roleIndex + 1);
    return {
      ...actor,
      ...getStartingPosition(
        actor.role,
        actor.teamId,
        bounds,
        actor.formation,
        roleIndex
      ),
      facing: { x: actor.teamId === "A" ? 1 : -1, y: 0 },
      velocityX: 0,
      velocityY: 0,
      stamina: 1,
    };
  });
}

export function prepareRestartActors(
  actors: readonly LineupActor[],
  restart: MatchRestart,
  bounds: PitchBounds
): LineupActor[] {
  const reset = resetLineupActors(actors, bounds);
  const teammates = reset.filter((actor) => actor.teamId === restart.team);
  const taker =
    teammates.find((actor) => actor.id === restart.takerId) ??
    teammates.reduce<LineupActor | null>((nearest, actor) => {
      if (
        nearest === null ||
        distanceSquared(restart.position, actor) <
          distanceSquared(restart.position, nearest)
      ) {
        return actor;
      }
      return nearest;
    }, null);
  if (!taker) return reset;

  const center = {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
  const facing =
    restart.kind === "throw-in"
      ? {
          x: 0,
          y: restart.position.y <= center.y ? 1 : -1,
        }
      : restart.kind === "corner"
        ? normalizeVector({
            x: center.x - restart.position.x,
            y: center.y - restart.position.y,
          })
        : { x: restart.team === "A" ? 1 : -1, y: 0 };

  return reset.map((actor) =>
    actor.id === taker.id
      ? { ...actor, ...restart.position, facing }
      : actor
  );
}

export function createRestartReceiverOptions(
  actors: readonly RestartReceiverActor[],
  restart: MatchRestart
): RestartReceiverOption[] {
  const taker = actors.find((actor) => actor.id === restart.takerId);
  if (!taker || restart.kind !== "throw-in") return [];

  return actors
    .filter((actor) => actor.teamId === restart.team && actor.id !== taker.id)
    .map((actor) => ({
      actor,
      distance: distanceSquared(taker, actor),
      option: {
        id: actor.id,
        number: actor.player.number,
        direction: normalizeVector({
          x: actor.x - taker.x,
          y: actor.y - taker.y,
        }),
      },
    }))
    .sort((first, second) => first.distance - second.distance)
    .map(({ option }) => option);
}

export function findRestartReceiverForAim(
  actors: readonly LineupActor[],
  restart: MatchRestart,
  requestedDirection: Vector2
): LineupActor | undefined {
  const directionLength = Math.hypot(
    requestedDirection.x,
    requestedDirection.y
  );
  if (directionLength <= 0.0001) return undefined;
  const direction = {
    x: requestedDirection.x / directionLength,
    y: requestedDirection.y / directionLength,
  };
  const options = createRestartReceiverOptions(actors, restart);
  const selected = options.reduce<{
    id: string;
    score: number;
  } | null>((best, option) => {
    const score =
      option.direction.x * direction.x + option.direction.y * direction.y;
    return best === null || score > best.score ? { id: option.id, score } : best;
  }, null);
  if (!selected || selected.score < 0.9) return undefined;
  return actors.find((actor) => actor.id === selected.id);
}

export function substitutePlayer(
  lineup: TeamLineup,
  outgoingNumber: number,
  incomingNumber: number,
  phase: MatchPhase
): TeamLineup {
  if (phase !== "restartPending") {
    throw new Error("Substitutions are only allowed during a stoppage.");
  }
  if (outgoingNumber === incomingNumber) {
    throw new Error("Choose two different players for a substitution.");
  }

  const outgoingIndex = lineup.starters.findIndex(
    ({ player }) => player.number === outgoingNumber
  );
  const incomingIndex = lineup.substitutes.findIndex(
    ({ number }) => number === incomingNumber
  );
  if (outgoingIndex < 0 || incomingIndex < 0) {
    throw new Error("The outgoing player must be on the pitch and the incoming player on the bench.");
  }

  const outgoing = lineup.starters[outgoingIndex];
  const incoming = lineup.substitutes[incomingIndex];
  const starters = [...lineup.starters];
  starters[outgoingIndex] = { player: incoming, role: outgoing.role };
  const substitutes = [...lineup.substitutes];
  substitutes[incomingIndex] = outgoing.player;
  return { ...lineup, starters, substitutes };
}

export function getStartingPosition(
  role: LineupRole,
  team: TeamSide,
  bounds: PitchBounds,
  formation: Formation = "1-2-1",
  roleIndex = 0
): Vector2 {
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const depth = bounds.maxX - bounds.minX;
  const fieldHeight = bounds.maxY - bounds.minY;
  const distancesFromGoal: Readonly<Record<LineupRole, number>> =
    formation === "1-1-2"
      ? {
          goalkeeper: 38,
          defender: depth * 0.24,
          midfielder: depth * 0.43,
          forward: depth * 0.65,
        }
      : {
          goalkeeper: 38,
          defender: depth * 0.24,
          midfielder: depth * 0.34,
          forward: depth * 0.65,
        };
  const distanceFromGoal = distancesFromGoal[role];
  const x = team === "A"
    ? bounds.minX + distanceFromGoal
    : bounds.maxX - distanceFromGoal;
  const laneOffset =
    role === "midfielder" && formation === "1-2-1"
      ? fieldHeight * 0.16
      : role === "forward" && formation === "1-1-2"
        ? fieldHeight * 0.18
        : 0;
  const laneDirection = roleIndex % 2 === 0 ? -1 : 1;
  const y = centerY + laneOffset * laneDirection;

  return {
    x: Math.max(bounds.minX + 32, Math.min(bounds.maxX - 32, x)),
    y: Math.max(bounds.minY + 32, Math.min(bounds.maxY - 32, y)),
  };
}

function validateRoster(roster: readonly RosterPlayer[]): void {
  if (roster.length < PLAYERS_PER_TEAM) {
    throw new Error(`A team needs at least ${PLAYERS_PER_TEAM} rostered players.`);
  }
  const team = roster[0]?.team;
  if (!team || roster.some((player) => player.team !== team)) {
    throw new Error("A lineup must be built from one team's roster.");
  }
  if (new Set(roster.map((player) => player.number)).size !== roster.length) {
    throw new Error("A team's roster cannot contain duplicate player numbers.");
  }
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(random, index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }

  return result;
}

function distanceSquared(first: Vector2, second: Vector2): number {
  return (first.x - second.x) ** 2 + (first.y - second.y) ** 2;
}

function normalizeVector(vector: Vector2): Vector2 {
  const length = Math.hypot(vector.x, vector.y);
  return length > 0
    ? { x: vector.x / length, y: vector.y / length }
    : { x: 1, y: 0 };
}

function randomIndex(random: () => number, length: number): number {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new Error("Random source must return a value in the range [0, 1).");
  }
  return Math.floor(value * length);
}
