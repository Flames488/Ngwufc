import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import type { TeamSide } from "../../data/roster";
import type { LocalControlIntent } from "../../game/input";
import { createPlayerSpriteDataUri } from "../../game/playerArt";
import {
  getPlayerAnimationState,
  stepPlayerEntity,
  type PlayerEntityState,
} from "../../game/playerEntity";

export interface PhaserPitchProps {
  teamLabel: string;
  controlIntent: LocalControlIntent;
  playerNumber: number;
  playerTeam: TeamSide;
}

export function PhaserPitch({
  teamLabel,
  controlIntent,
  playerNumber,
  playerTeam,
}: PhaserPitchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const controlIntentRef = useRef(controlIntent);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    controlIntentRef.current = controlIntent;
  }, [controlIntent]);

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

        class PitchScene extends Phaser.Scene {
          private playerVisual?: GameObjects.Sprite;
          private playerEntity: PlayerEntityState = {
            x: 480,
            y: 270,
            radius: 34,
          };

          constructor() {
            super({ key: "NgwuFcPitch" });
          }

          preload(): void {
            for (let frame = 0; frame < 4; frame += 1) {
              this.load.image(
                `ngwu-player-${frame}`,
                createPlayerSpriteDataUri(playerNumber, playerTeam, frame, "sprite")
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

            this.anims.create({
              key: "ngwu-player-run",
              frames: [0, 1, 2, 3].map((frame) => ({
                key: `ngwu-player-${frame}`,
              })),
              frameRate: 9,
              repeat: -1,
            });
            this.playerVisual = this.add
              .sprite(width / 2, height / 2, "ngwu-player-0")
              .setDisplaySize(60, 76)
              .setDepth(4);

            this.add
              .text(width / 2, 10, "NGWU FC — PLAYER CONTROL PREVIEW", {
                fontFamily: "system-ui, sans-serif",
                fontSize: "16px",
                color: "#f6f4ec",
                fontStyle: "bold",
              })
              .setOrigin(0.5, 0);

            this.add
              .text(width / 2, height - 14, "Ball and match simulation not active", {
                fontFamily: "system-ui, sans-serif",
                fontSize: "13px",
                color: "#dfe9dc",
              })
              .setOrigin(0.5, 1)
              .setAlpha(0.9);
          }

          update(time: number, delta: number): void {
            if (!this.playerVisual) return;

            const move = controlIntentRef.current.move;
            const animationState = getPlayerAnimationState(move);
            const moving = animationState === "running";
            if (moving) {
              this.playerEntity = stepPlayerEntity(
                this.playerEntity,
                move,
                delta / 1000,
                {
                  minX: 28,
                  maxX: this.scale.width - 28,
                  minY: 28,
                  maxY: this.scale.height - 28,
                }
              );
              this.playerVisual.setRotation(Math.atan2(move.y, move.x) + Math.PI / 2);
              if (!this.playerVisual.anims.isPlaying) {
                this.playerVisual.play("ngwu-player-run");
              }
            } else if (this.playerVisual.anims.isPlaying) {
              this.playerVisual.anims.stop();
              this.playerVisual.setTexture("ngwu-player-0");
            }

            this.playerVisual.setPosition(
              this.playerEntity.x,
              this.playerEntity.y + (moving ? 0 : Math.sin(time * 0.003) * 0.8)
            );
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
        aria-label={`NGWU FC top-down player control preview for ${teamLabel}`}
      />
      <div className="ngwu-pitch-caption" aria-live="polite">
        <strong>{teamLabel}</strong>
        <span>Player movement preview — match simulation inactive</span>
      </div>
      {loadError ? (
        <p className="ngwu-form-error" role="alert">
          The pitch preview could not be loaded. Reload the page to try again.
        </p>
      ) : null}
    </div>
  );
}
