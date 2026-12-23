import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import {
  CLUB_ROSTER,
  type OnlineRoomSnapshot,
  type TeamSide,
} from "@ngwu/game-core";
import { createPlayerSpriteDataUri } from "../../game/playerArt";
import { PITCH_VIEWPORT } from "../../game/pitchViewport";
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

            const goalHeight = (height - inset * 2) * 0.2;
            this.add
              .rectangle(inset / 2, height / 2, 20, goalHeight, 0x143a26, 1)
              .setStrokeStyle(2, 0xf0c85c, 0.95)
              .setDepth(1);
            this.add
              .rectangle(width - inset / 2, height / 2, 20, goalHeight, 0x143a26, 1)
              .setStrokeStyle(2, 0xf0c85c, 0.95)
              .setDepth(1);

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
              game.engine.ball.position.y
            );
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
