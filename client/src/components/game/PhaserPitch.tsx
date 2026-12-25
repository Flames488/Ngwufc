import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import {
  CLUB_ROSTER,
  type RosterPlayer,
  type TeamSide,
} from "../../data/roster";
import {
  createFootballEngineState,
  releaseRestartBall,
  stepFootballEngine,
  type FootballActor,
  type FootballActorIntent,
  type FootballEngineState,
  type FootballEvent,
} from "../../game/footballEngine";
import {
  advanceMatchClock,
  applyMatchEvents,
  createMatchState,
  finishMatch,
  formatMatchClock,
  startMatchRestart,
  type MatchRestart,
  type MatchState,
} from "../../game/matchRules";
import {
  decideFootballAI,
  selectControlledPlayerAfterPossessionChange,
} from "../../game/footballAI";
import {
  IDLE_CONTROL_INTENT,
  type LocalControlIntent,
} from "../../game/input";
import { createPlayerSpriteDataUri } from "../../game/playerArt";
import { PITCH_VIEWPORT } from "../../game/pitchViewport";
import { FIELD_BOUNDS, PROTOTYPE_GOALS } from "../../game/pitchGeometry";
import {
  createLineupActors,
  findRestartReceiverForAim,
  prepareRestartActors,
  type LineupActor,
  type TeamLineups,
} from "../../game/teamManagement";
import {
  separatePlayerEntities,
  stepPlayerEntity,
  turnPlayerFacing,
} from "../../game/playerEntity";
import {
  ThreePlayerOverlay,
  type ThreePlayerRenderSnapshot,
} from "./ThreePlayerOverlay";

const PLAYER_RADIUS = 28;
const PLAYER_RUN_ANIMATION = (number: number) => `ngwu-player-${number}-run`;
const PLAYER_TEXTURE = (number: number, frame: number) =>
  `ngwu-player-${number}-${frame}`;

export interface PhaserPitchProps {
  teamLabel: string;
  controlIntent: LocalControlIntent;
  playerNumber: number;
  playerTeam: TeamSide;
  isPaused?: boolean;
  mode?: "training" | "match";
  lineups?: TeamLineups;
  initialKickoffTeam?: TeamSide;
  isMatchFinished?: boolean;
  onMatchStateChange?: (state: MatchState) => void;
  onPossessionChange?: (teamId: TeamSide | null) => void;
}

export function PhaserPitch({
  teamLabel,
  controlIntent,
  playerNumber,
  playerTeam,
  isPaused = false,
  mode = "training",
  lineups,
  initialKickoffTeam = "A",
  isMatchFinished = false,
  onMatchStateChange,
  onPossessionChange,
}: PhaserPitchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const controlIntentRef = useRef(controlIntent);
  const isPausedRef = useRef(isPaused);
  const modeRef = useRef(mode);
  const lineupsRef = useRef(lineups);
  const isMatchFinishedRef = useRef(isMatchFinished);
  const onMatchStateChangeRef = useRef(onMatchStateChange);
  const onPossessionChangeRef = useRef(onPossessionChange);
  const renderSnapshotRef = useRef<ThreePlayerRenderSnapshot | null>(null);
  const [threeAvailable, setThreeAvailable] = useState(false);
  const threeAvailableRef = useRef(threeAvailable);
  threeAvailableRef.current = threeAvailable;
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    controlIntentRef.current = controlIntent;
  }, [controlIntent]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    modeRef.current = mode;
    lineupsRef.current = lineups;
    isMatchFinishedRef.current = isMatchFinished;
    onMatchStateChangeRef.current = onMatchStateChange;
    onPossessionChangeRef.current = onPossessionChange;
  }, [isMatchFinished, lineups, mode, onMatchStateChange, onPossessionChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const userAgent = navigator.userAgent.toLowerCase();
    if (userAgent.includes("jsdom")) {
      return;
    }

    let disposed = false;

    setLoadError(false);
    void import("phaser")
      .then((module) => {
        if (disposed) return;

        const Phaser = module.default;
        const opponentTeam: TeamSide = playerTeam === "A" ? "B" : "A";

        class PitchScene extends Phaser.Scene {
          private playerVisuals: GameObjects.Sprite[] = [];
          private playerEntities: LineupActor[] = [];
          private controlledPlayerId = "";
          private previousSwitch = false;
          private footballState: FootballEngineState =
            createFootballEngineState({ x: 365, y: 260 });
          private matchState = createMatchState(initialKickoffTeam, FIELD_BOUNDS);
          private ballVisual?: GameObjects.Container;
          private selectionRing?: GameObjects.Ellipse;
          private statusText?: GameObjects.Text;
          private eventText?: GameObjects.Text;
          private lastEventMessage = "Move near the ball to take possession";
          private lastReportedPossessionTeam: TeamSide | null | undefined;
          private lastLineupSignature = "";
          private lastReportedMatchState = "";

          constructor() {
            super({ key: "NgwuFcPitch" });
          }

          preload(): void {
            for (const player of CLUB_ROSTER) {
              for (let frame = 0; frame < 4; frame += 1) {
                this.load.image(
                  PLAYER_TEXTURE(player.number, frame),
                  createPlayerSpriteDataUri(
                    player.number,
                    player.team,
                    frame,
                    "sprite"
                  )
                );
              }
            }
          }

          create(): void {
            const width = this.scale.width;
            const height = this.scale.height;
            const inset = 8;
            this.playerEntities = this.getInitialPlayers();
            this.controlledPlayerId =
              this.playerEntities.find((player) => player.player.number === playerNumber)?.id ??
              this.playerEntities.find((player) => player.teamId === playerTeam)?.id ??
              "";

            this.cameras.main.setBackgroundColor("#245b37");

            this.drawPitch(width, height, inset);

            this.drawPrototypeGoals(width, height, inset);

            for (const player of CLUB_ROSTER) {
              this.anims.create({
                key: PLAYER_RUN_ANIMATION(player.number),
                frames: [0, 1, 2, 3].map((frame) => ({
                  key: PLAYER_TEXTURE(player.number, frame),
                })),
                frameRate: 9,
                repeat: -1,
              });
            }
            this.playerVisuals = this.playerEntities.map((entity, index) =>
              this.add
                .sprite(
                  entity.x,
                  entity.y,
                  PLAYER_TEXTURE(entity.player.number, 0)
                )
                .setDisplaySize(52, 66)
                .setDepth(4)
            );
            this.selectionRing = this.add
              .ellipse(0, 0, 48, 48)
              .setStrokeStyle(2, 0xf0c85c, 1)
              .setFillStyle(0xf0c85c, 0.12)
              .setDepth(3);

            const ballParts = [
              this.add.circle(0, 0, 9, 0xf7f5eb).setStrokeStyle(1.5, 0x17221a),
              this.add.circle(-3, -2, 2, 0x1d241e),
              this.add.circle(4, 3, 2, 0x1d241e),
              this.add.circle(3, -4, 1.5, 0x1d241e),
            ];
            this.ballVisual = this.add
              .container(
                this.footballState.ball.position.x,
                this.footballState.ball.position.y,
                ballParts
              )
              .setDepth(5);

            this.statusText = this.add
              .text(width / 2, 9, "", {
                fontFamily: "system-ui, sans-serif",
                fontSize: "18px",
                color: "#f6f4ec",
                fontStyle: "bold",
              })
              .setOrigin(0.5, 0)
              .setDepth(7);

            this.eventText = this.add
              .text(width / 2, height - 28, "", {
                fontFamily: "system-ui, sans-serif",
                fontSize: "16px",
                color: "#fff2c3",
              })
              .setOrigin(0.5, 1)
              .setAlpha(0.95)
              .setDepth(7);
            if (modeRef.current === "match") {
              const restart = this.matchState.restart;
              if (!lineupsRef.current || !restart) {
                throw new Error("A 4v4 match requires both team lineups.");
              }
              this.footballState = this.createRestartBall(restart);
              this.lastEventMessage = this.matchState.lastEvent;
              this.reportMatchState(true);
            }
            this.updateHud();
            const initialCarrier = this.playerEntities.find(
              (player) => player.id === this.footballState.ball.carrierId
            );
            this.reportPossession(
              initialCarrier?.teamId === "A" || initialCarrier?.teamId === "B"
                ? initialCarrier.teamId
                : null
            );
            this.publishRenderSnapshot(0);
          }

          update(time: number, delta: number): void {
            if (!this.ballVisual || isPausedRef.current) return;

            this.syncMatchLineup();
            if (
              modeRef.current === "match" &&
              isMatchFinishedRef.current &&
              this.matchState.phase !== "finished"
            ) {
              this.matchState = finishMatch(this.matchState);
              this.lastEventMessage = this.matchState.lastEvent;
              this.reportMatchState();
            }
            if (
              modeRef.current === "match" &&
              this.matchState.phase === "finished"
            ) {
              this.updateHud();
              this.reportMatchState();
              return;
            }

            const requestedControl = controlIntentRef.current;
            let control = requestedControl;
            if (control.action.switch && !this.previousSwitch) {
              const teammates = this.playerEntities.filter(
                (player) => player.teamId === playerTeam
              );
              const currentIndex = teammates.findIndex(
                (player) => player.id === this.controlledPlayerId
              );
              const nextPlayer =
                teammates[(currentIndex + 1 + teammates.length) % teammates.length];
              if (nextPlayer) {
                this.controlledPlayerId = nextPlayer.id;
                this.lastEventMessage = `Selected ${nextPlayer.player.name}`;
              }
            }
            this.previousSwitch = control.action.switch;

            const pendingRestart =
              modeRef.current === "match" &&
              this.matchState.phase === "restartPending";
            if (pendingRestart) {
              const restartToTake = this.matchState.restart;
              const restartTeam = restartToTake?.team;
              const restartControl =
                restartTeam === playerTeam
                  ? requestedControl
                  : IDLE_CONTROL_INTENT;
              this.matchState = advanceMatchClock(
                this.matchState,
                delta / 1000
              );
              const takeRestart =
                restartToTake?.kind === "throw-in"
                  ? restartControl.action.throwIn
                  : restartToTake?.kind === "kickoff"
                    ? restartControl.action.pass
                    : restartControl.action.pass ||
                      restartControl.action.shoot;
              if (
                this.matchState.phase === "restartPending" &&
                takeRestart
              ) {
                this.matchState = startMatchRestart(this.matchState);
              }
              if (this.matchState.phase === "restartPending") {
                this.updateHud();
                this.reportMatchState();
                this.publishRenderSnapshot(time);
                return;
              }
              this.lastEventMessage = this.matchState.lastEvent;
              if (restartToTake && restartToTake.kind !== "kickoff") {
                const restartPlayer =
                  this.playerEntities.find(
                    (player) => player.id === restartToTake.takerId
                  ) ??
                  this.nearestPlayer(restartToTake.team, restartToTake.position);
                const receiver =
                  restartToTake.kind === "throw-in"
                    ? findRestartReceiverForAim(
                        this.playerEntities,
                        restartToTake,
                        restartControl.move
                      )
                    : undefined;
                this.footballState = releaseRestartBall(
                  this.footballState,
                  restartPlayer,
                  restartToTake.kind,
                  restartControl.move,
                  receiver
                    ? { x: receiver.x, y: receiver.y }
                    : undefined
                );
              }
              control =
                restartTeam === playerTeam ? requestedControl : IDLE_CONTROL_INTENT;
            }

            let controlledIndex = this.playerEntities.findIndex(
              (player) => player.id === this.controlledPlayerId
            );
            if (controlledIndex < 0) {
              controlledIndex = this.playerEntities.findIndex(
                (player) => player.teamId === playerTeam
              );
              this.controlledPlayerId =
                this.playerEntities[controlledIndex]?.id ?? "";
            }
            const move = control.move;
            const currentPlayer = this.playerEntities[controlledIndex];
            const nextPlayer = stepPlayerEntity(
              currentPlayer,
              move,
              delta / 1000,
              FIELD_BOUNDS,
              170,
              this.playerEntities.filter((_, index) => index !== controlledIndex),
              control.action.sprint
            );
            this.playerEntities[controlledIndex] = {
              ...currentPlayer,
              ...nextPlayer,
              facing: turnPlayerFacing(currentPlayer.facing, move, delta / 1000),
            };

            const initialActors: FootballActor[] = this.playerEntities;
            const aiDecisions = decideFootballAI(
              initialActors,
              this.footballState.ball,
              playerTeam,
              this.controlledPlayerId,
              FIELD_BOUNDS,
              control.action.secondDefender
            );
            for (const decision of aiDecisions) {
              const playerIndex = initialActors.findIndex(
                (actor) => actor.id === decision.actorId
              );
              if (playerIndex < 0 || playerIndex === controlledIndex) continue;

              const currentAIPlayer = this.playerEntities[playerIndex];
              const nextAIPlayer = stepPlayerEntity(
                currentAIPlayer,
                decision.move,
                delta / 1000,
                FIELD_BOUNDS,
                150,
                this.playerEntities.filter((_, index) => index !== playerIndex),
                decision.action.sprint
              );
              this.playerEntities[playerIndex] = {
                ...currentAIPlayer,
                ...nextAIPlayer,
                facing: turnPlayerFacing(
                  currentAIPlayer.facing,
                  decision.move,
                  delta / 1000
                ),
              };
            }
            this.playerEntities = separatePlayerEntities(
              this.playerEntities,
              FIELD_BOUNDS
            );

            const actors: FootballActor[] = this.playerEntities;
            this.playerVisuals.forEach((visual, index) => {
              const entity = this.playerEntities[index];
              const isMoving =
                Math.hypot(entity.velocityX ?? 0, entity.velocityY ?? 0) > 14;
              if (isMoving && !visual.anims.isPlaying) {
                visual.play(PLAYER_RUN_ANIMATION(entity.player.number));
              } else if (!isMoving && visual.anims.isPlaying) {
                visual.anims.stop();
                visual.setTexture(PLAYER_TEXTURE(entity.player.number, 0));
              }
              visual.setPosition(
                entity.x,
                entity.y + (isMoving ? 0 : Math.sin(time * 0.003 + index) * 0.7)
              );
              visual.setVisible(!threeAvailableRef.current);
              visual.setRotation(
                Math.atan2(entity.facing.y, entity.facing.x) + Math.PI / 2
              );
            });
            const selectedPlayer = this.playerEntities.find(
              (player) => player.id === this.controlledPlayerId
            );
            if (selectedPlayer) {
              this.selectionRing?.setPosition(selectedPlayer.x, selectedPlayer.y);
            }

            const previousStatus = this.footballState.ball.status;
            const previousBall = this.footballState.ball;
            const actorIntents: FootballActorIntent[] = aiDecisions.map(
              ({ actorId, move: aiMove, action }) => ({
                actorId,
                intent: { move: aiMove, action },
              })
            );
            const result = stepFootballEngine(
              this.footballState,
              actors,
              this.controlledPlayerId,
              control,
              delta / 1000,
              FIELD_BOUNDS,
              PROTOTYPE_GOALS,
              actorIntents
            );
            if (modeRef.current === "match") {
              this.matchState = advanceMatchClock(
                this.matchState,
                delta / 1000
              );
              this.matchState = applyMatchEvents(
                this.matchState,
                result.events,
                result.state.ball,
                FIELD_BOUNDS,
                actors
              );
              this.footballState =
                this.matchState.phase === "restartPending" &&
                this.matchState.restart
                  ? this.createRestartBall(this.matchState.restart)
                  : result.state;
              if (this.matchState.phase === "restartPending") {
                this.lastEventMessage = this.matchState.lastEvent;
              } else {
                this.updateEventMessage(result.events);
              }
              this.reportMatchState();
            } else {
              this.footballState = result.state;
              if (previousStatus !== result.state.ball.status) {
                this.lastEventMessage =
                  result.state.ball.status === "goal"
                    ? `Goal detected for Team ${result.state.ball.lastTouchTeamId ?? "?"} · restart rules undecided`
                    : "Ball out · restart rules undecided";
              }
              this.updateEventMessage(result.events);
            }
            const nextControlledPlayerId =
              selectControlledPlayerAfterPossessionChange(
                this.controlledPlayerId,
                previousBall,
                result.state.ball,
                actors,
                playerTeam
              );
            if (this.playerEntities.some((player) => player.id === nextControlledPlayerId)) {
              if (this.controlledPlayerId !== nextControlledPlayerId) {
                this.controlledPlayerId = nextControlledPlayerId;
                this.lastEventMessage += ` · control switched to ${this.playerEntities.find((player) => player.id === nextControlledPlayerId)?.player.name ?? "teammate"}`;
              }
            }
            this.ballVisual.setPosition(
              this.footballState.ball.position.x,
              this.footballState.ball.position.y - this.footballState.ball.height
            );
            this.ballVisual.setVisible(!threeAvailableRef.current);
            this.selectionRing?.setVisible(!threeAvailableRef.current);
            const carrier = this.playerEntities.find(
              (player) => player.id === this.footballState.ball.carrierId
            );
            this.reportPossession(
              carrier?.teamId === "A" || carrier?.teamId === "B"
                ? carrier.teamId
                : null
            );
            this.updateHud();
            this.publishRenderSnapshot(time);
          }

          private publishRenderSnapshot(serverTime: number): void {
            if (modeRef.current !== "match") return;
            renderSnapshotRef.current = {
              serverTime,
              controlledPlayerId: this.controlledPlayerId,
              eventMessage: this.lastEventMessage,
              game: {
                actors: this.playerEntities,
                engine: this.footballState,
                match: {
                  phase: this.matchState.phase,
                  restart: this.matchState.restart,
                },
              },
            };
          }

          private reportPossession(teamId: TeamSide | null): void {
            if (teamId === this.lastReportedPossessionTeam) return;
            this.lastReportedPossessionTeam = teamId;
            onPossessionChangeRef.current?.(teamId);
          }

          private drawPrototypeGoals(width: number, height: number, inset: number) {
            const goal = PROTOTYPE_GOALS[0];
            if (!goal) return;
            const goalHeight = goal.maxY - goal.minY;
            const goalY = (goal.minY + goal.maxY) / 2;
            for (const goalX of [inset / 2, width - inset / 2]) {
              this.add
                .rectangle(goalX, goalY, 28, goalHeight, 0x17402b, 0.72)
                .setStrokeStyle(3, 0xfaf9ee, 0.98)
                .setDepth(2);
              for (let netY = goal.minY + 8; netY < goal.maxY; netY += 12) {
                this.add
                  .rectangle(goalX, netY, 22, 1, 0xe7eadc, 0.45)
                  .setDepth(2);
              }
            }
          }

          private drawPitch(width: number, height: number, inset: number): void {
            const fieldWidth = width - inset * 2;
            const fieldHeight = height - inset * 2;
            const stripeHeight = fieldHeight / 10;
            for (let stripe = 0; stripe < 10; stripe += 1) {
              this.add
                .rectangle(
                  width / 2,
                  inset + stripeHeight * (stripe + 0.5),
                  fieldWidth,
                  stripeHeight + 1,
                  stripe % 2 === 0 ? 0x43854a : 0x377740,
                  1
                )
                .setDepth(-2);
            }
            for (let blade = 0; blade < 380; blade += 1) {
              const x = inset + ((blade * 137 + 41) % Math.floor(fieldWidth));
              const y = inset + ((blade * 83 + 19) % Math.floor(fieldHeight));
              this.add
                .rectangle(x, y, 1, 3, blade % 2 ? 0x285e34 : 0x86a957, 0.22)
                .setDepth(-1);
            }

            const marking = 0xf3f2df;
            this.add
              .rectangle(width / 2, height / 2, fieldWidth, fieldHeight, 0xffffff, 0)
              .setStrokeStyle(3, marking, 0.94)
              .setDepth(1);
            this.add
              .rectangle(width / 2, height / 2, 3, fieldHeight, marking, 0.9)
              .setDepth(1);
            this.add
              .circle(width / 2, height / 2, 58)
              .setStrokeStyle(3, marking, 0.92)
              .setFillStyle(0xffffff, 0);
            this.add.circle(width / 2, height / 2, 4, marking).setDepth(2);
            const boxHeight = 220;
            const boxDepth = 110;
            for (const side of ["left", "right"] as const) {
              const x = side === "left" ? inset + boxDepth / 2 : width - inset - boxDepth / 2;
              this.add
                .rectangle(x, height / 2, boxDepth, boxHeight, 0xffffff, 0)
                .setStrokeStyle(2.5, marking, 0.92)
                .setDepth(1);
              const smallX = side === "left" ? inset + 17 : width - inset - 17;
              this.add
                .rectangle(smallX, height / 2, 34, 96, 0xffffff, 0)
                .setStrokeStyle(2, marking, 0.9)
                .setDepth(1);
              const spotX = side === "left" ? inset + 76 : width - inset - 76;
              this.add.circle(spotX, height / 2, 3, marking).setDepth(2);
            }
          }

          private getInitialPlayers(): LineupActor[] {
            if (modeRef.current === "match") {
              const lineups = lineupsRef.current;
              if (!lineups) {
                throw new Error("A 4v4 match requires both team lineups.");
              }
              this.lastLineupSignature = this.lineupSignature(lineups);
              return [...createLineupActors(lineups, FIELD_BOUNDS, PLAYER_RADIUS)];
            }

            const ownPlayers = CLUB_ROSTER.filter(
              (player) => player.team === playerTeam
            );
            const controlledPlayer = CLUB_ROSTER.find(
              (player) => player.number === playerNumber
            );
            const teammate = ownPlayers.find(
              (player) => player.number !== playerNumber
            );
            const opponent = CLUB_ROSTER.find(
              (player) => player.team === opponentTeam
            );
            if (!controlledPlayer || !teammate || !opponent) {
              throw new Error("The selected roster does not contain training players.");
            }

            return [
              this.trainingActor(controlledPlayer, 365, 260, { x: 1, y: 0 }),
              this.trainingActor(teammate, 350, 370, { x: 1, y: 0 }),
              this.trainingActor(opponent, 650, 270, { x: -1, y: 0 }),
            ];
          }

          private trainingActor(
            player: RosterPlayer,
            x: number,
            y: number,
            facing: { readonly x: number; readonly y: number }
          ): LineupActor {
            return {
              id: `player-${player.number}`,
              teamId: player.team,
              player,
              role: "forward",
              formation: "1-2-1",
              x,
              y,
              radius: PLAYER_RADIUS,
              facing,
              velocityX: 0,
              velocityY: 0,
              stamina: 1,
            };
          }

          private lineupSignature(lineups: TeamLineups): string {
            return (["A", "B"] as const)
              .flatMap((team) => [
                `${team}:formation:${lineups[team].formation}`,
                ...lineups[team].starters.map(
                  ({ player, role }) => `${team}:${role}:${player.number}`
                ),
              ])
              .join("|");
          }

          private syncMatchLineup(): void {
            if (modeRef.current !== "match" || !lineupsRef.current) return;
            const signature = this.lineupSignature(lineupsRef.current);
            if (signature === this.lastLineupSignature) return;

            const previousPlayers = this.playerEntities;
            const previousSelected = previousPlayers.find(
              (player) => player.id === this.controlledPlayerId
            );
            const previousCarrier = previousPlayers.find(
              (player) => player.id === this.footballState.ball.carrierId
            );
            const previousBySlot = new Map(
              previousPlayers.map((player) => [
                `${player.teamId}:${player.role}`,
                player,
              ])
            );
            const nextPlayers = createLineupActors(
              lineupsRef.current,
              FIELD_BOUNDS,
              PLAYER_RADIUS
            ).map((player) => {
              const previous = previousBySlot.get(
                `${player.teamId}:${player.role}`
              );
              return previous
                ? {
                    ...player,
                    x: previous.x,
                    y: previous.y,
                    facing: previous.facing,
                  }
                : player;
            });

            const nextBySlot = new Map(
              nextPlayers.map((player) => [
                `${player.teamId}:${player.role}`,
                player,
              ])
            );
            this.playerVisuals.forEach((visual, index) => {
              const previous = previousPlayers[index];
              const next = nextPlayers.find(
                (player) =>
                  `${player.teamId}:${player.role}` ===
                  `${previous?.teamId}:${previous?.role}`
              );
              if (!next || next.player.number === previous?.player.number) return;
              visual.anims.stop();
              visual.setTexture(PLAYER_TEXTURE(next.player.number, 0));
              visual.setPosition(next.x, next.y);
            });

            this.playerEntities = nextPlayers;
            if (previousSelected) {
              this.controlledPlayerId =
                nextBySlot.get(
                  `${previousSelected.teamId}:${previousSelected.role}`
                )?.id ?? this.controlledPlayerId;
            }
            if (previousCarrier) {
              const replacement = nextBySlot.get(
                `${previousCarrier.teamId}:${previousCarrier.role}`
              );
              if (replacement) {
                this.footballState = {
                  ...this.footballState,
                  ball: {
                    ...this.footballState.ball,
                    carrierId: replacement.id,
                    lastTouchTeamId: replacement.teamId,
                    position: { x: replacement.x, y: replacement.y },
                  },
                };
              }
            }
            this.lastLineupSignature = signature;
          }

          private nearestPlayer(
            team: TeamSide,
            position: { readonly x: number; readonly y: number }
          ): LineupActor {
            const nearest = this.playerEntities
              .filter((player) => player.teamId === team)
              .sort((first, second) => {
                const firstDistance =
                  (first.x - position.x) ** 2 + (first.y - position.y) ** 2;
                const secondDistance =
                  (second.x - position.x) ** 2 + (second.y - position.y) ** 2;
                return firstDistance - secondDistance || first.id.localeCompare(second.id);
              })[0];
            if (!nearest) throw new Error(`Team ${team} has no active players.`);
            return nearest;
          }

          private createRestartBall(restart: MatchRestart): FootballEngineState {
            this.playerEntities = prepareRestartActors(
              this.playerEntities,
              restart,
              FIELD_BOUNDS
            );
            const restartPlayer =
              this.playerEntities.find(
                (player) => player.id === restart.takerId
              ) ?? this.nearestPlayer(restart.team, restart.position);
            const restartPlayerIndex = this.playerEntities.findIndex(
              (player) => player.id === restartPlayer.id
            );
            this.playerEntities[restartPlayerIndex] = {
              ...restartPlayer,
              ...restart.position,
            };
            this.playerVisuals[restartPlayerIndex]?.setPosition(
              restart.position.x,
              restart.position.y
            );
            this.playerVisuals.forEach((visual, index) => {
              const actor = this.playerEntities[index];
              if (actor && actor.id !== restartPlayer.id) {
                visual.setPosition(actor.x, actor.y);
              }
            });
            if (restart.team === playerTeam) {
              this.controlledPlayerId = restartPlayer.id;
            }
            const freshState = createFootballEngineState(
              restart.position,
              this.footballState.ball.radius
            );
            return {
              ...freshState,
              ball: {
                ...freshState.ball,
                carrierId:
                  restart.kind === "kickoff" ? restartPlayer.id : null,
                lastTouchTeamId: restart.team,
              },
            };
          }

          private reportMatchState(force = false): void {
            if (modeRef.current !== "match") return;
            const { phase, score, elapsedSeconds, restart, lastEvent } =
              this.matchState;
            const signature = [
              phase,
              score.A,
              score.B,
              Math.floor(elapsedSeconds),
              restart?.kind ?? "",
              restart?.team ?? "",
              this.matchState.restartCountdownSeconds === null
                ? ""
                : Math.ceil(this.matchState.restartCountdownSeconds),
              lastEvent,
            ].join(":");
            if (!force && signature === this.lastReportedMatchState) return;
            this.lastReportedMatchState = signature;
            onMatchStateChangeRef.current?.(this.matchState);
          }

          private updateEventMessage(events: readonly FootballEvent[]): void {
            for (const event of events) {
              switch (event.type) {
                case "possession-changed":
                  this.lastEventMessage = `Player ${event.playerId} has the ball`;
                  break;
                case "interception":
                  this.lastEventMessage = `Interception by Team ${event.teamId}`;
                  break;
                case "pass":
                  this.lastEventMessage = `Pass by Team ${event.teamId}`;
                  break;
                case "through-pass":
                  this.lastEventMessage = `Through ball by Team ${event.teamId}`;
                  break;
                case "shot":
                  this.lastEventMessage = event.powerShot
                    ? `Power shot by Team ${event.teamId}`
                    : `Shot by Team ${event.teamId}`;
                  break;
                case "tackle":
                  this.lastEventMessage = `Tackle by Team ${event.teamId}`;
                  break;
                case "slide-tackle":
                  this.lastEventMessage = `Slide tackle by Team ${event.teamId}`;
                  break;
                case "clearance":
                  this.lastEventMessage = `Clearance by Team ${event.teamId}`;
                  break;
                case "goal-detected":
                  this.lastEventMessage = "Goal detected";
                  break;
                case "ball-out":
                  this.lastEventMessage = "Ball out";
                  break;
              }
            }
          }

          private updateHud() {
            const { ball } = this.footballState;
            if (modeRef.current === "match") {
              const restart = this.matchState.restart;
              const phaseLabel =
                this.matchState.phase === "restartPending" && restart
                  ? `${restart.kind.toUpperCase()} · TEAM ${restart.team}${
                      this.matchState.restartCountdownSeconds === null
                        ? ""
                        : ` · ${Math.ceil(this.matchState.restartCountdownSeconds)}`
                    }`
                  : this.matchState.phase === "finished"
                    ? "MATCH ENDED"
                    : "IN PLAY";
              this.statusText?.setText(
                `TEAM A ${this.matchState.score.A} – ${this.matchState.score.B} TEAM B · ${formatMatchClock(this.matchState.elapsedSeconds)} · ${phaseLabel}`
              );
            } else {
              this.statusText?.setText(
                `BALL ${ball.status.toUpperCase()} · ${ball.carrierId ?? "LOOSE"} · MOVE WASD/ARROWS · PASS SPACE/P · SHOOT F · TACKLE E · SWITCH Q`
              );
            }
            this.eventText?.setText(this.lastEventMessage);
          }
        }

        const game = new Phaser.Game({
          type: Phaser.AUTO,
          parent: host,
          width: PITCH_VIEWPORT.width,
          height: PITCH_VIEWPORT.height,
          backgroundColor: "#245b37",
          scene: [PitchScene],
          scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: PITCH_VIEWPORT.width,
            height: PITCH_VIEWPORT.height,
          },
          render: {
            antialias: true,
            roundPixels: true,
          },
        });

        gameRef.current = game;
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.error("Unable to load Phaser pitch:", error);
        setLoadError(true);
      });

    return () => {
      disposed = true;
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [mode, playerNumber, playerTeam]);

  return (
    <div className={`ngwu-pitch-preview${mode === "match" ? " ngwu-pitch-preview--match" : ""}`}>
      <div className="ngwu-online-pitch-frame">
        <div
          ref={hostRef}
          className="ngwu-pitch-canvas"
          role="img"
          aria-label={`NGWU FC local ${mode === "match" ? "4v4 match" : "training pitch"} for ${teamLabel}`}
        />
        {mode === "match" ? (
          <ThreePlayerOverlay
            renderSnapshotRef={renderSnapshotRef}
            teamSide={playerTeam}
            onAvailabilityChange={setThreeAvailable}
          />
        ) : null}
      </div>
      <div className="ngwu-pitch-caption" aria-live="polite">
        <strong>{teamLabel}</strong>
        <span>
          {mode === "match"
            ? "Local 4v4 · 3 outfield and one feet-only goalkeeper"
            : "Guest training session · match rules are not active"}
        </span>
      </div>
      {loadError ? (
        <p className="ngwu-form-error" role="alert">
          The {mode === "match" ? "local match" : "training pitch"} could not be loaded.
          Reload the page to try again.
        </p>
      ) : null}
    </div>
  );
}
