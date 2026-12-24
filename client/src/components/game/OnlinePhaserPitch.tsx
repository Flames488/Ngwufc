import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import {
  CLUB_ROSTER,
  type OnlineRoomSnapshot,
  type TeamSide,
} from "@ngwu/game-core";
import { createPlayerSpriteDataUri } from "../../game/playerArt";
import { PITCH_VIEWPORT } from "../../game/pitchViewport";
import { PROTOTYPE_GOALS } from "../../game/pitchGeometry";
import { ThreePlayerOverlay } from "./ThreePlayerOverlay";

const PLAYER_RUN_ANIMATION = (number: number) => `ngwu-online-player-${number}-run`;
const PLAYER_TEXTURE = (number: number, frame: number) =>
  `ngwu-online-player-${number}-${frame}`;

interface OnlinePhaserPitchProps {
  snapshot: OnlineRoomSnapshot;
  teamSide: TeamSide;
}

export function OnlinePhaserPitch({
  snapshot,
  teamSide,
}: OnlinePhaserPitchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const snapshotRef = useRef(snapshot);
  const threeAvailableRef = useRef(false);
  const [threeAvailable, setThreeAvailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  snapshotRef.current = snapshot;
  threeAvailableRef.current = threeAvailable;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || navigator.userAgent.toLowerCase().includes("jsdom")) return;

    let disposed = false;
    setLoadError(false);
    void import("phaser")
      .then((module) => {
        if (disposed) return;
        const Phaser = module.default;

        class OnlinePitchScene extends Phaser.Scene {
          private readonly playerVisuals = new Map<string, GameObjects.Sprite>();
          private readonly lastPositions = new Map<string, { x: number; y: number }>();
          private readonly movingUntil = new Map<string, number>();
          private previousSnapshotTime = 0;
          private ballVisual?: GameObjects.Container;
          private selectionRing?: GameObjects.Ellipse;

          constructor() {
            super({ key: "NgwuFcOnlinePitch" });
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
            const inset = 28;
            this.cameras.main.setBackgroundColor("#245b37");
            this.drawPitch(width, height, inset);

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
            for (const actor of snapshotRef.current.game?.actors ?? []) {
              this.playerVisuals.set(
                actor.id,
                this.add
                  .sprite(actor.x, actor.y, PLAYER_TEXTURE(actor.player.number, 0))
                  .setDisplaySize(52, 66)
                  .setDepth(4)
              );
            }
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
              .container(480, 270, ballParts)
              .setDepth(5);
          }

          update(time: number): void {
            const game = snapshotRef.current.game;
            if (!game || !this.ballVisual) return;
            const serverTime = snapshotRef.current.serverTime;
            if (serverTime !== this.previousSnapshotTime) {
              const elapsedSeconds =
                this.previousSnapshotTime === 0
                  ? 0
                  : Math.max(0.001, (serverTime - this.previousSnapshotTime) / 1000);
              for (const actor of game.actors) {
                const previous = this.lastPositions.get(actor.id);
                if (
                  previous &&
                  elapsedSeconds > 0 &&
                  Math.hypot(actor.x - previous.x, actor.y - previous.y) /
                    elapsedSeconds >
                    12
                ) {
                  this.movingUntil.set(actor.id, time + 180);
                }
                this.lastPositions.set(actor.id, { x: actor.x, y: actor.y });
              }
              this.previousSnapshotTime = serverTime;
            }

            for (const actor of game.actors) {
              const visual = this.playerVisuals.get(actor.id);
              if (!visual) continue;
              visual.setVisible(!threeAvailableRef.current);
              const moving = (this.movingUntil.get(actor.id) ?? 0) > time;
              if (moving && !visual.anims.isPlaying) {
                visual.play(PLAYER_RUN_ANIMATION(actor.player.number));
              } else if (!moving && visual.anims.isPlaying) {
                visual.anims.stop();
                visual.setTexture(PLAYER_TEXTURE(actor.player.number, 0));
              }
              visual.setPosition(actor.x, actor.y);
              visual.setRotation(Math.atan2(actor.facing.y, actor.facing.x) + Math.PI / 2);
            }

            const selected = game.actors.find(
              (actor) => actor.id === game.controlledPlayerIds[teamSide]
            );
            if (selected) this.selectionRing?.setPosition(selected.x, selected.y);
            this.ballVisual.setPosition(
              game.engine.ball.position.x,
              game.engine.ball.position.y - (game.engine.ball.height ?? 0)
            );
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
                  stripe % 2 === 0 ? 0x43854a : 0x377740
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
            for (const side of ["left", "right"] as const) {
              const x = side === "left" ? inset + 55 : width - inset - 55;
              this.add
                .rectangle(x, height / 2, 110, 220, 0xffffff, 0)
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
        }

        gameRef.current = new Phaser.Game({
          type: Phaser.AUTO,
          parent: host,
          width: PITCH_VIEWPORT.width,
          height: PITCH_VIEWPORT.height,
          backgroundColor: "#245b37",
          scene: [OnlinePitchScene],
          scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: PITCH_VIEWPORT.width,
            height: PITCH_VIEWPORT.height,
          },
          render: { antialias: true, roundPixels: true },
        });
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.error("Unable to load online Phaser pitch:", error);
        setLoadError(true);
      });

    return () => {
      disposed = true;
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [teamSide]);

  return (
    <div className="ngwu-pitch-preview ngwu-pitch-preview--match">
      <div className="ngwu-online-pitch-frame">
        <div
          ref={hostRef}
          className="ngwu-pitch-canvas"
          role="img"
          aria-label={`NGWU FC authoritative online match pitch for Team ${teamSide}`}
        />
        <ThreePlayerOverlay
          snapshot={snapshot}
          teamSide={teamSide}
          onAvailabilityChange={setThreeAvailable}
        />
      </div>
      <div className="ngwu-pitch-caption" aria-live="polite">
        <strong>Private Online Match · Team {teamSide}</strong>
        <span>Server-authoritative 4v4 · guest access · real-time room sync</span>
      </div>
      {loadError ? (
        <p className="ngwu-form-error" role="alert">
          The online pitch could not be loaded. Leave the room and try again.
        </p>
      ) : null}
    </div>
  );
}
