import { useEffect, useRef, useState } from "react";
import type { Game, GameObjects } from "phaser";
import type { LocalControlIntent } from "../../game/input";
import {
  getPlayerAnimationState,
  stepPlayerEntity,
  type PlayerEntityState,
} from "../../game/playerEntity";

export interface PhaserPitchProps {
  teamLabel: string;
  controlIntent: LocalControlIntent;
}

export function PhaserPitch({ teamLabel, controlIntent }: PhaserPitchProps) {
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
          private playerVisual?: GameObjects.Container;
          private playerBody?: GameObjects.Ellipse;
          private leftFoot?: GameObjects.Rectangle;
          private rightFoot?: GameObjects.Rectangle;
          private playerEntity: PlayerEntityState = {
            x: 480,
            y: 270,
            radius: 18,
          };

          constructor() {
            super({ key: "NgwuFcPitch" });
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

            const shadow = this.add.ellipse(0, 11, 24, 11, 0x07130b, 0.42);
            this.leftFoot = this.add
              .rectangle(-5, 12, 6, 12, 0xf6f4ec, 1)
              .setOrigin(0.5, 0.15);
            this.rightFoot = this.add
              .rectangle(5, 12, 6, 12, 0xf6f4ec, 1)
              .setOrigin(0.5, 0.15);
            const shorts = this.add.rectangle(0, 6, 15, 11, 0x102f1d, 1);
            this.playerBody = this.add
              .ellipse(0, -3, 20, 23, 0x17613a, 1)
              .setStrokeStyle(2, 0xf8da72, 1);
            const head = this.add.circle(0, -19, 7, 0xd6a675, 1);
            this.playerVisual = this.add.container(width / 2, height / 2, [
              shadow,
              this.leftFoot,
              this.rightFoot,
              shorts,
              this.playerBody,
              head,
            ]);
            this.playerVisual.setDepth(4);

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
            if (!this.playerVisual || !this.playerBody || !this.leftFoot || !this.rightFoot) {
              return;
            }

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
              this.playerVisual.setPosition(this.playerEntity.x, this.playerEntity.y);
            }

            const stride = moving ? Math.sin(time * 0.02) : 0;
            this.playerBody.setY(moving ? -3 - Math.abs(stride) * 2 : -3 + Math.sin(time * 0.003));
            this.leftFoot.setPosition(-5 - stride * 3, 12 + Math.max(0, stride) * 3);
            this.rightFoot.setPosition(5 + stride * 3, 12 + Math.max(0, -stride) * 3);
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
  }, []);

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
