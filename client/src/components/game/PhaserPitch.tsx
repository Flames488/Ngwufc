import { useEffect, useRef } from "react";
import type { Game } from "phaser";
import type { LocalControlIntent } from "../../game/input";

export interface PhaserPitchProps {
  teamLabel: string;
  controlIntent: LocalControlIntent;
}

export function PhaserPitch({ teamLabel, controlIntent }: PhaserPitchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const controlIntentRef = useRef(controlIntent);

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

    void import("phaser").then((module) => {
      if (disposed) return;

      const Phaser = module.default;

      class PitchScene extends Phaser.Scene {
        private controlMarker?: Phaser.GameObjects.Container;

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

          const marker = this.add.circle(0, 0, 18)
            .setStrokeStyle(3, 0xf8da72, 1)
            .setFillStyle(0x0b2618, 0.9);
          const markerLabel = this.add.text(0, 32, "LOCAL CONTROL", {
            fontFamily: "system-ui, sans-serif",
            fontSize: "11px",
            color: "#f8da72",
            fontStyle: "bold",
          }).setOrigin(0.5);
          this.controlMarker = this.add.container(width / 2, height / 2, [
            marker,
            markerLabel,
          ]);
          this.controlMarker.setDepth(4);

          this.add
            .text(width / 2, 10, "NGWU FC — PITCH PREVIEW", {
              fontFamily: "system-ui, sans-serif",
              fontSize: "16px",
              color: "#f6f4ec",
              fontStyle: "bold",
            })
            .setOrigin(0.5, 0);

          this.add
            .text(width / 2, height - 14, "Simulation not active", {
              fontFamily: "system-ui, sans-serif",
              fontSize: "13px",
              color: "#dfe9dc",
            })
            .setOrigin(0.5, 1)
            .setAlpha(0.9);
        }

        update(_time: number, delta: number): void {
          if (!this.controlMarker) return;

          const move = controlIntentRef.current.move;
          if (move.x === 0 && move.y === 0) return;

          const speed = 170;
          const elapsed = delta / 1000;
          const nextX = this.controlMarker.x + move.x * speed * elapsed;
          const nextY = this.controlMarker.y + move.y * speed * elapsed;
          const inset = 54;
          this.controlMarker.setPosition(
            Math.max(inset, Math.min(this.scale.width - inset, nextX)),
            Math.max(inset, Math.min(this.scale.height - inset, nextY))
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
        aria-label={`NGWU FC neutral top-down pitch preview with ${teamLabel} selected`}
      />
      <div className="ngwu-pitch-caption" aria-live="polite">
        <strong>{teamLabel}</strong>
        <span>Neutral pitch shell — no live play</span>
      </div>
    </div>
  );
}
