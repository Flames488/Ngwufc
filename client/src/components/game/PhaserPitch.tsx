import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import type { TeamSide } from "../../data/roster";
import {
  createFootballEngineState,
  createPrototypeGoalMouths,
  stepFootballEngine,
  type FootballActor,
  type FootballActorIntent,
  type FootballEngineState,
} from "../../game/footballEngine";
import {
  decideFootballAI,
  selectControlledPlayerAfterPossessionChange,
} from "../../game/footballAI";
import {
  IDLE_CONTROL_INTENT,
  type LocalControlIntent,
} from "../../game/input";
import { createPlayerSpriteDataUri } from "../../game/playerArt";
import {
  getPlayerAnimationState,
  stepPlayerEntity,
  type PlayerEntityState,
} from "../../game/playerEntity";

const FIELD_BOUNDS = { minX: 28, maxX: 932, minY: 28, maxY: 512 };
const PROTOTYPE_GOALS = createPrototypeGoalMouths(FIELD_BOUNDS);
const HOME_PLAYER_IDS = ["home-1", "home-2"] as const;

export interface PhaserPitchProps {
  teamLabel: string;
  controlIntent: LocalControlIntent;
  playerNumber: number;
  playerTeam: TeamSide;
  isPaused?: boolean;
}

export function PhaserPitch({
  teamLabel,
  controlIntent,
  playerNumber,
  playerTeam,
  isPaused = false,
}: PhaserPitchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const controlIntentRef = useRef(controlIntent);
  const isPausedRef = useRef(isPaused);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    controlIntentRef.current = controlIntent;
  }, [controlIntent]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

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
        const opponentNumber = opponentTeam === "A" ? 1 : 2;

        class PitchScene extends Phaser.Scene {
          private playerVisuals: GameObjects.Sprite[] = [];
          private playerEntities: PlayerEntityState[] = [
            { x: 365, y: 260, radius: 28 },
            { x: 350, y: 370, radius: 28 },
            { x: 650, y: 270, radius: 28 },
          ];
          private playerFacings = [
            { x: 1, y: 0 },
            { x: 1, y: 0 },
            { x: -1, y: 0 },
          ];
          private controlledPlayerIndex = 0;
          private previousSwitch = false;
          private footballState: FootballEngineState =
            createFootballEngineState({ x: 365, y: 260 });
          private ballVisual?: GameObjects.Container;
          private selectionRing?: GameObjects.Ellipse;
          private statusText?: GameObjects.Text;
          private eventText?: GameObjects.Text;
          private lastEventMessage = "Move near the ball to take possession";

          constructor() {
            super({ key: "NgwuFcPitch" });
          }

          preload(): void {
            for (let frame = 0; frame < 4; frame += 1) {
              this.load.image(
                `ngwu-player-${frame}`,
                createPlayerSpriteDataUri(playerNumber, playerTeam, frame, "sprite")
              );
              this.load.image(
                `ngwu-opponent-${frame}`,
                createPlayerSpriteDataUri(opponentNumber, opponentTeam, frame, "sprite")
              );
            }
          }

          create(): void {
            const width = this.scale.width;
            const height = this.scale.height;
            const inset = 28;

            this.cameras.main.setBackgroundColor("#245b37");

            this.add
              .rectangle(width / 2, height / 2, width - inset * 2, height - inset * 2)
              .setStrokeStyle(3, 0xdff1d7, 0.9)
              .setFillStyle(0x2c7044, 1);

            this.add
              .rectangle(width / 2, height / 2, 3, height - inset * 2, 0xdff1d7, 0.9)
              .setDepth(1);
            this.add
              .circle(width / 2, height / 2, 58)
              .setStrokeStyle(3, 0xdff1d7, 0.9)
              .setFillStyle(0x2c7044, 0);
            this.add
              .circle(width / 2, height / 2, 4, 0xdff1d7, 1)
              .setDepth(2);

            this.drawPrototypeGoals(width, height, inset);

            this.anims.create({
              key: "ngwu-player-run",
              frames: [0, 1, 2, 3].map((frame) => ({
                key: `ngwu-player-${frame}`,
              })),
              frameRate: 9,
              repeat: -1,
            });
            this.anims.create({
              key: "ngwu-opponent-run",
              frames: [0, 1, 2, 3].map((frame) => ({
                key: `ngwu-opponent-${frame}`,
              })),
              frameRate: 9,
              repeat: -1,
            });
            this.playerVisuals = this.playerEntities.map((entity, index) =>
              this.add
                .sprite(
                  entity.x,
                  entity.y,
                  index === 2 ? "ngwu-opponent-0" : "ngwu-player-0"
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
            this.updateHud();
          }

          update(time: number, delta: number): void {
            if (!this.ballVisual || isPausedRef.current) return;

            const control = controlIntentRef.current;
            if (control.action.switch && !this.previousSwitch) {
              this.controlledPlayerIndex =
                (this.controlledPlayerIndex + 1) % HOME_PLAYER_IDS.length;
              this.lastEventMessage = `Selected home player ${this.controlledPlayerIndex + 1}`;
            }
            this.previousSwitch = control.action.switch;

            const controlledIndex = this.controlledPlayerIndex;
            const move = control.move;
            const playerMoves = this.playerEntities.map(
              () => IDLE_CONTROL_INTENT.move
            );
            playerMoves[controlledIndex] = move;
            if (getPlayerAnimationState(move) === "running") {
              const obstacles = this.playerEntities.filter(
                (_, index) => index !== controlledIndex
              );
              this.playerEntities[controlledIndex] = stepPlayerEntity(
                this.playerEntities[controlledIndex],
                move,
                delta / 1000,
                FIELD_BOUNDS,
                170,
                obstacles
              );
              this.playerFacings[controlledIndex] = move;
            }

            const initialActors: FootballActor[] = this.playerEntities.map(
              (entity, index) => ({
                id: index === 2 ? "away-1" : HOME_PLAYER_IDS[index],
                teamId: index === 2 ? opponentTeam : playerTeam,
                x: entity.x,
                y: entity.y,
                radius: entity.radius,
                facing: this.playerFacings[index],
              })
            );
            const aiDecisions = decideFootballAI(
              initialActors,
              this.footballState.ball,
              playerTeam,
              HOME_PLAYER_IDS[controlledIndex],
              FIELD_BOUNDS
            );
            for (const decision of aiDecisions) {
              const playerIndex = initialActors.findIndex(
                (actor) => actor.id === decision.actorId
              );
              if (playerIndex < 0 || playerIndex === controlledIndex) continue;

              playerMoves[playerIndex] = decision.move;
              if (getPlayerAnimationState(decision.move) === "running") {
                const obstacles = this.playerEntities.filter(
                  (_, index) => index !== playerIndex
                );
                this.playerEntities[playerIndex] = stepPlayerEntity(
                  this.playerEntities[playerIndex],
                  decision.move,
                  delta / 1000,
                  FIELD_BOUNDS,
                  150,
                  obstacles
                );
                this.playerFacings[playerIndex] = decision.move;
              }
            }

            const actors: FootballActor[] = this.playerEntities.map(
              (entity, index) => ({
                id: index === 2 ? "away-1" : HOME_PLAYER_IDS[index],
                teamId: index === 2 ? opponentTeam : playerTeam,
                x: entity.x,
                y: entity.y,
                radius: entity.radius,
                facing: this.playerFacings[index],
              })
            );
            this.playerVisuals.forEach((visual, index) => {
              const entity = this.playerEntities[index];
              const isMoving =
                getPlayerAnimationState(playerMoves[index]) === "running";
              if (isMoving && !visual.anims.isPlaying) {
                visual.play(index === 2 ? "ngwu-opponent-run" : "ngwu-player-run");
              } else if (!isMoving && visual.anims.isPlaying) {
                visual.anims.stop();
                visual.setTexture(index === 2 ? "ngwu-opponent-0" : "ngwu-player-0");
              }
              visual.setPosition(
                entity.x,
                entity.y + (isMoving ? 0 : Math.sin(time * 0.003 + index) * 0.7)
              );
              visual.setRotation(
                Math.atan2(
                  this.playerFacings[index].y,
                  this.playerFacings[index].x
                ) + Math.PI / 2
              );
            });
            this.selectionRing?.setPosition(
              this.playerEntities[controlledIndex].x,
              this.playerEntities[controlledIndex].y
            );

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
              HOME_PLAYER_IDS[controlledIndex],
              control,
              delta / 1000,
              FIELD_BOUNDS,
              PROTOTYPE_GOALS,
              actorIntents
            );
            this.footballState = result.state;
            if (previousStatus !== result.state.ball.status) {
              this.lastEventMessage =
                result.state.ball.status === "goal"
                  ? `Goal detected for Team ${result.state.ball.lastTouchTeamId ?? "?"} · restart rules undecided`
                  : "Ball out · restart rules undecided";
            }
            for (const event of result.events) {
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
                case "shot":
                  this.lastEventMessage = `Shot by Team ${event.teamId}`;
                  break;
                case "tackle":
                  this.lastEventMessage = `Tackle by Team ${event.teamId}`;
                  break;
                case "goal-detected":
                  this.lastEventMessage = "Goal detected · rules/restart not yet applied";
                  break;
                case "ball-out":
                  this.lastEventMessage = "Ball out · restart rules undecided";
                  break;
              }
            }
            const nextControlledPlayerId =
              selectControlledPlayerAfterPossessionChange(
                HOME_PLAYER_IDS[this.controlledPlayerIndex],
                previousBall,
                result.state.ball,
                actors,
                playerTeam
              );
            const nextControlledIndex = HOME_PLAYER_IDS.findIndex(
              (playerId) => playerId === nextControlledPlayerId
            );
            if (
              nextControlledIndex >= 0 &&
              nextControlledIndex !== this.controlledPlayerIndex
            ) {
              this.controlledPlayerIndex = nextControlledIndex;
              this.lastEventMessage += ` · control switched to home player ${nextControlledIndex + 1}`;
            }
            this.ballVisual.setPosition(
              result.state.ball.position.x,
              result.state.ball.position.y
            );
            this.updateHud();
          }

          private drawPrototypeGoals(width: number, height: number, inset: number) {
            const goalHeight = (height - inset * 2) * 0.2;
            const centerY = height / 2;
            this.add
              .rectangle(inset / 2, centerY, 20, goalHeight, 0x143a26, 1)
              .setStrokeStyle(2, 0xf0c85c, 0.95)
              .setDepth(1);
            this.add
              .rectangle(width - inset / 2, centerY, 20, goalHeight, 0x143a26, 1)
              .setStrokeStyle(2, 0xf0c85c, 0.95)
              .setDepth(1);
          }

          private updateHud() {
            const { ball } = this.footballState;
            this.statusText?.setText(
              `BALL ${ball.status.toUpperCase()} · ${ball.carrierId ?? "LOOSE"} · MOVE WASD/ARROWS · PASS SPACE/P · SHOOT F · TACKLE E · SWITCH Q`
            );
            this.eventText?.setText(this.lastEventMessage);
          }
        }

        const game = new Phaser.Game({
          type: Phaser.AUTO,
          parent: host,
          width: 960,
          height: 540,
          backgroundColor: "#245b37",
          scene: [PitchScene],
          scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: 960,
            height: 540,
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
  }, [playerNumber, playerTeam]);

  return (
    <div className="ngwu-pitch-preview">
      <div
        ref={hostRef}
        className="ngwu-pitch-canvas"
        role="img"
        aria-label={`NGWU FC local training pitch for ${teamLabel}`}
      />
      <div className="ngwu-pitch-caption" aria-live="polite">
        <strong>{teamLabel}</strong>
        <span>Guest training session · match rules and scoring are not active</span>
      </div>
      {loadError ? (
        <p className="ngwu-form-error" role="alert">
          The training pitch could not be loaded. Reload the page to try again.
        </p>
      ) : null}
    </div>
  );
}
