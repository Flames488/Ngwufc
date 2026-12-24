import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Group, Mesh } from "three";
import type {
  MatchState,
  OnlineRoomSnapshot,
  TeamSide,
} from "@ngwu/game-core";
import {
  PITCH_VIEWPORT,
  toPitchOverlayPosition,
} from "../../game/pitchViewport";
import { FIELD_BOUNDS, PROTOTYPE_GOALS } from "../../game/pitchGeometry";
import type { LocalActionIntent } from "../../game/input";

export interface ThreePlayerRenderSnapshot {
  readonly serverTime: number;
  readonly controlledPlayerId?: string;
  readonly eventMessage?: string;
  readonly game: {
    readonly actors: readonly {
      readonly id: string;
      readonly teamId: TeamSide;
      readonly player: { readonly number: number };
      readonly role?: "goalkeeper" | "defender" | "midfielder" | "forward";
      readonly x: number;
      readonly y: number;
      readonly facing: { readonly x: number; readonly y: number };
    }[];
    readonly engine: {
      readonly ball: {
        readonly position: { readonly x: number; readonly y: number };
        readonly velocity?: { readonly x: number; readonly y: number };
        readonly carrierId: string | null;
        readonly height?: number;
      };
      readonly previousActions?: LocalActionIntent;
      readonly previousActorActions?: Readonly<Record<string, LocalActionIntent>>;
    };
    readonly match?: Pick<MatchState, "phase" | "restart">;
    readonly controlledPlayerIds?: Readonly<Record<TeamSide, string>>;
  } | null;
}

interface ThreePlayerOverlayProps {
  snapshot?: OnlineRoomSnapshot;
  renderSnapshotRef?: RefObject<ThreePlayerRenderSnapshot | null>;
  teamSide: TeamSide;
  onAvailabilityChange: (available: boolean) => void;
}

interface PlayerRig {
  readonly root: Group;
  readonly body: Group;
  readonly leftLeg: Group;
  readonly rightLeg: Group;
  readonly leftArm: Group;
  readonly rightArm: Group;
}

const SKIN_TONES = [
  0x6a392b, 0x81503b, 0x583024, 0x956548, 0x72432f, 0x5e382d, 0xa26e4c,
  0x69402f, 0x89553e, 0x633a2b, 0x9a6447, 0x754832, 0x603629, 0x87543b,
] as const;

export function ThreePlayerOverlay({
  snapshot,
  renderSnapshotRef,
  teamSide,
  onAvailabilityChange,
}: ThreePlayerOverlayProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const eventStatusRef = useRef<HTMLSpanElement>(null);
  const previousEventMessageRef = useRef("");
  const snapshotRef = useRef<ThreePlayerRenderSnapshot | null>(
    snapshot ? { serverTime: snapshot.serverTime, game: snapshot.game } : null
  );
  snapshotRef.current = snapshot
    ? { serverTime: snapshot.serverTime, game: snapshot.game }
    : null;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || navigator.userAgent.toLowerCase().includes("jsdom")) return;

    let disposed = false;
    let active = true;
    let available = false;
    let frame = 0;
    let three: typeof import("three") | null = null;
    let renderer: import("three").WebGLRenderer | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let scene: import("three").Scene | null = null;
    let onContextLost: EventListener | null = null;
    const rigs = new Map<string, PlayerRig>();
    const previousPositions = new Map<string, { x: number; y: number }>();
    const movingUntil = new Map<string, number>();
    const movementSpeeds = new Map<string, number>();
    const actionAnimations = new Map<
      string,
      { until: number; kind: "kick" | "tackle" | "slide" | "dive" | "throw-in" }
    >();
    const previousActions = new Map<string, LocalActionIntent>();
    const keeperThreats = new Map<string, boolean>();
    let previousServerTime = 0;
    let previousFrameTime = 0;
    let cameraFocus = { x: 480, y: 270 };
    let selectionRing: Mesh | null = null;
    let ballVisual: Mesh | null = null;
    let ballShadow: Mesh | null = null;
    let previousBallPosition: { x: number; y: number } | null = null;

    const releaseObject = (
      object: import("three").Object3D,
      THREE: typeof import("three")
    ) => {
      const geometries = new Set<import("three").BufferGeometry>();
      const disposedMaterials = new Set<import("three").Material>();
      const textures = new Set<import("three").Texture>();
      object.traverse((child) => {
        if (
          !(child instanceof THREE.Mesh) &&
          !(child instanceof THREE.Line) &&
          !(child instanceof THREE.LineSegments)
        ) return;
        geometries.add(child.geometry);
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const material of materials) {
          if (material.map) textures.add(material.map);
          disposedMaterials.add(material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const texture of textures) texture.dispose();
      for (const material of disposedMaterials) material.dispose();
      object.removeFromParent();
    };

    const releaseScene = (THREE: typeof import("three")) => {
      if (scene) {
        for (const child of [...scene.children]) releaseObject(child, THREE);
      }
      rigs.clear();
      previousPositions.clear();
      previousActions.clear();
      keeperThreats.clear();
      selectionRing = null;
      ballVisual = null;
      ballShadow = null;
      previousBallPosition = null;
    };

    const teardown = () => {
      if (!active) return;
      active = false;
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (onContextLost) {
        renderer?.domElement.removeEventListener(
          "webglcontextlost",
          onContextLost
        );
        onContextLost = null;
      }
      if (three) releaseScene(three);
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer?.domElement.remove();
      renderer = null;
    };

    const reportFallback = (error: unknown) => {
      if (!active) return;
      teardown();
      onAvailabilityChange(false);
      available = false;
      console.warn("Three.js player overlay unavailable; using Phaser players.", error);
    };

    void import("three")
      .then((THREE) => {
        if (disposed) return;
        three = THREE;

        try {
          renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: navigator.hardwareConcurrency > 4,
            powerPreference: "low-power",
          });
          renderer.setClearColor(0x000000, 0);
          renderer.setPixelRatio(
            Math.min(
              window.devicePixelRatio || 1,
              navigator.hardwareConcurrency <= 4 ? 1 : 1.35
            )
          );

          const sceneWidth = host.clientWidth || PITCH_VIEWPORT.width;
          const sceneHeight = host.clientHeight || PITCH_VIEWPORT.height;
          renderer.setSize(sceneWidth, sceneHeight, false);
          host.appendChild(renderer.domElement);

          scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(39, sceneWidth / sceneHeight, 1, 2400);
          camera.up.set(0, 0, 1);
          camera.position.set(480, -155, 650);
          camera.lookAt(480, 270, 0);

          scene.add(new THREE.HemisphereLight(0xf7f1d7, 0x17331f, 1.8));
          const keyLight = new THREE.DirectionalLight(0xfff3d9, 2.1);
          keyLight.position.set(-260, -360, 760);
          scene.add(keyLight);

          const grassCanvas = document.createElement("canvas");
          grassCanvas.width = 512;
          grassCanvas.height = 512;
          const grassContext = grassCanvas.getContext("2d");
          if (!grassContext) throw new Error("Unable to create the pitch texture.");
          grassContext.fillStyle = "#397a42";
          grassContext.fillRect(0, 0, 512, 512);
          for (let stripe = 0; stripe < 8; stripe += 1) {
            grassContext.fillStyle = stripe % 2 ? "#377740" : "#43854a";
            grassContext.fillRect(0, stripe * 64, 512, 64);
          }
          let textureSeed = 41;
          for (let blade = 0; blade < 11000; blade += 1) {
            textureSeed = (textureSeed * 1664525 + 1013904223) >>> 0;
            const x = textureSeed % 512;
            textureSeed = (textureSeed * 1664525 + 1013904223) >>> 0;
            const y = textureSeed % 512;
            grassContext.fillStyle = blade % 2 ? "rgba(12,45,20,.14)" : "rgba(205,224,153,.12)";
            grassContext.fillRect(x, y, 1, 3);
          }
          const grassTexture = new THREE.CanvasTexture(grassCanvas);
          grassTexture.colorSpace = THREE.SRGBColorSpace;
          const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(1080, 760),
            new THREE.MeshStandardMaterial({ color: 0x52654d, roughness: 1 })
          );
          ground.position.set(480, 270, -8);
          scene.add(ground);
          const field = new THREE.Mesh(
            new THREE.PlaneGeometry(904, 484),
            new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.96 })
          );
          field.position.set(480, 270, -4);
          scene.add(field);

          const markingMaterial = new THREE.MeshBasicMaterial({
            color: 0xf3f2df,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
          });
          const addLine = (points: [number, number][], closed = false) => {
            const coordinates = closed ? [...points, points[0]!] : points;
            const geometry = new THREE.BufferGeometry().setFromPoints(
              coordinates.map(([x, y]) => new THREE.Vector3(x, y, 0))
            );
            scene?.add(new THREE.Line(geometry, markingMaterial));
          };
          addLine([
            [FIELD_BOUNDS.minX, FIELD_BOUNDS.minY],
            [FIELD_BOUNDS.maxX, FIELD_BOUNDS.minY],
            [FIELD_BOUNDS.maxX, FIELD_BOUNDS.maxY],
            [FIELD_BOUNDS.minX, FIELD_BOUNDS.maxY],
          ], true);
          const centerX = (FIELD_BOUNDS.minX + FIELD_BOUNDS.maxX) / 2;
          const centerY = (FIELD_BOUNDS.minY + FIELD_BOUNDS.maxY) / 2;
          addLine([[centerX, FIELD_BOUNDS.minY], [centerX, FIELD_BOUNDS.maxY]]);
          const circlePoints: [number, number][] = [];
          for (let point = 0; point <= 64; point += 1) {
            const angle = (point / 64) * Math.PI * 2;
            circlePoints.push([centerX + Math.cos(angle) * 58, centerY + Math.sin(angle) * 58]);
          }
          addLine(circlePoints);
          const boxTop = centerY - 110;
          const boxBottom = centerY + 110;
          addLine([[FIELD_BOUNDS.minX, boxTop], [138, boxTop], [138, boxBottom], [FIELD_BOUNDS.minX, boxBottom]]);
          addLine([[FIELD_BOUNDS.maxX, boxTop], [822, boxTop], [822, boxBottom], [FIELD_BOUNDS.maxX, boxBottom]]);
          addLine([[FIELD_BOUNDS.minX, centerY - 48], [62, centerY - 48], [62, centerY + 48], [FIELD_BOUNDS.minX, centerY + 48]]);
          addLine([[FIELD_BOUNDS.maxX, centerY - 48], [898, centerY - 48], [898, centerY + 48], [FIELD_BOUNDS.maxX, centerY + 48]]);

          const goalMaterial = new THREE.MeshStandardMaterial({
            color: 0xfaf9ee,
            roughness: 0.36,
            metalness: 0.06,
          });
          const netMaterial = new THREE.LineBasicMaterial({
            color: 0xe7eadc,
            transparent: true,
            opacity: 0.48,
          });
          const goal = PROTOTYPE_GOALS[0];
          if (!goal) throw new Error("The pitch has no goal mouth.");
          const goalHeight = goal.maxY - goal.minY;
          const goalCenterY = (goal.minY + goal.maxY) / 2;
          for (const goalX of [FIELD_BOUNDS.minX, FIELD_BOUNDS.maxX]) {
            const goalGroup = new THREE.Group();
            const frame = new THREE.Mesh(
              new THREE.BoxGeometry(7, goalHeight, 3),
              goalMaterial
            );
            frame.position.set(goalX, goalCenterY, 48);
            goalGroup.add(frame);
            for (const postY of [goal.minY, goal.maxY]) {
              const post = new THREE.Mesh(
                new THREE.CylinderGeometry(3.2, 3.2, 48, 10),
                goalMaterial
              );
              post.rotation.x = Math.PI / 2;
              post.position.set(goalX, postY, 24);
              goalGroup.add(post);
            }
            const backX = goalX < centerX ? 5 : 955;
            const netVertices: import("three").Vector3[] = [];
            for (let row = 0; row <= 6; row += 1) {
              const netY = goal.minY + (goalHeight * row) / 6;
              netVertices.push(
                new THREE.Vector3(goalX, netY, 1),
                new THREE.Vector3(backX, netY, 1),
                new THREE.Vector3(backX, netY, 1),
                new THREE.Vector3(backX, netY, 47)
              );
            }
            for (let row = 0; row < 6; row += 1) {
              const netY = goal.minY + (goalHeight * row) / 6;
              const nextY = goal.minY + (goalHeight * (row + 1)) / 6;
              netVertices.push(
                new THREE.Vector3(backX, netY, 1),
                new THREE.Vector3(backX, nextY, 1)
              );
            }
            const netGeometry = new THREE.BufferGeometry().setFromPoints(netVertices);
            goalGroup.add(new THREE.LineSegments(netGeometry, netMaterial));
            scene.add(goalGroup);
          }

          const createPlayerRig = (number: number, team: TeamSide): PlayerRig => {
            const root = new THREE.Group();
            root.scale.setScalar(0.82 + (number % 4) * 0.035);
            const body = new THREE.Group();
            body.rotation.x = Math.PI / 2;
            body.position.z = 39;
            root.add(body);

            const isHome = team === "A";
            const kit = new THREE.MeshStandardMaterial({
              color: isHome ? 0x12643a : 0xece8da,
              roughness: 0.72,
            });
            const kitShade = new THREE.MeshStandardMaterial({
              color: isHome ? 0x073b25 : 0xaaa899,
              roughness: 0.8,
            });
            const socks = new THREE.MeshStandardMaterial({
              color: isHome ? 0xf1eee3 : 0x17613c,
              roughness: 0.8,
            });
            const boots = new THREE.MeshStandardMaterial({
              color: 0x171915,
              roughness: 0.66,
            });
            const skin = new THREE.MeshStandardMaterial({
              color: SKIN_TONES[(number - 1) % SKIN_TONES.length],
              roughness: 0.86,
            });
            const gold = new THREE.MeshStandardMaterial({
              color: 0xf0c85c,
              roughness: 0.55,
            });

            const shadow = new THREE.Mesh(
              new THREE.CircleGeometry(21, 20),
              new THREE.MeshBasicMaterial({
                color: 0x07110c,
                transparent: true,
                opacity: 0.38,
                depthWrite: false,
              })
            );
            shadow.position.set(0, -28, -3);
            shadow.scale.set(1.3, 0.42, 1);
            root.add(shadow);

            const createLeg = (x: number) => {
              const leg = new THREE.Group();
              leg.position.set(x, -10, 0);
              const upper = new THREE.Mesh(
                new THREE.CapsuleGeometry(3.5, 14, 3, 8),
                skin
              );
              upper.position.y = -7.5;
              const sock = new THREE.Mesh(
                new THREE.CapsuleGeometry(3.4, 11, 3, 8),
                socks
              );
              sock.position.y = -20.5;
              const boot = new THREE.Mesh(
                new THREE.CapsuleGeometry(3.3, 7, 3, 8),
                boots
              );
              boot.position.set(0, -29, 4);
              leg.add(upper, sock, boot);
              return leg;
            };

            const createArm = (x: number) => {
              const arm = new THREE.Group();
              arm.position.set(x, 16, 0);
              const sleeve = new THREE.Mesh(
                new THREE.CapsuleGeometry(3.4, 10, 3, 8),
                kit
              );
              sleeve.position.y = -4;
              sleeve.rotation.z = x < 0 ? -0.1 : 0.1;
              const forearm = new THREE.Mesh(
                new THREE.CapsuleGeometry(2.8, 8, 3, 8),
                skin
              );
              forearm.position.y = -12;
              const hand = new THREE.Mesh(
                new THREE.SphereGeometry(3.3, 12, 8),
                skin
              );
              hand.position.y = -19;
              arm.add(sleeve, forearm, hand);
              return arm;
            };

            const leftLeg = createLeg(-8);
            const rightLeg = createLeg(8);
            const leftArm = createArm(-18);
            const rightArm = createArm(18);

            const shorts = new THREE.Mesh(
              new THREE.CapsuleGeometry(9.5, 6, 3, 10),
              kitShade
            );
            shorts.position.y = -13;
            const torso = new THREE.Mesh(
              new THREE.CylinderGeometry(8.5, 10.5, 23, 12),
              kit
            );
            torso.position.y = 8;
            const shoulders = new THREE.Mesh(
              new THREE.SphereGeometry(10.5, 14, 10),
              kit
            );
            shoulders.scale.set(1.2, 0.58, 0.78);
            shoulders.position.set(0, 17.5, 0);
            const neck = new THREE.Mesh(
              new THREE.CylinderGeometry(2.8, 3.2, 7, 10),
              skin
            );
            neck.position.y = 24;
            const numberCanvas = document.createElement("canvas");
            numberCanvas.width = 64;
            numberCanvas.height = 64;
            const numberContext = numberCanvas.getContext("2d");
            if (!numberContext) throw new Error("Unable to create player kit details.");
            numberContext.fillStyle = isHome ? "#f2e7bc" : "#164d34";
            numberContext.fillRect(12, 14, 40, 40);
            numberContext.fillStyle = isHome ? "#17432e" : "#f2d06b";
            numberContext.font = "bold 30px sans-serif";
            numberContext.textAlign = "center";
            numberContext.textBaseline = "middle";
            numberContext.fillText(String(number), 32, 34);
            const numberTexture = new THREE.CanvasTexture(numberCanvas);
            numberTexture.colorSpace = THREE.SRGBColorSpace;
            const numberBadge = new THREE.Mesh(
              new THREE.PlaneGeometry(10, 11),
              new THREE.MeshBasicMaterial({
                map: numberTexture,
                transparent: true,
                side: THREE.DoubleSide,
              })
            );
            numberBadge.position.set(0, 8, 10.2);
            const trim = new THREE.Mesh(
              new THREE.TorusGeometry(9, 1, 6, 24),
              gold
            );
            trim.position.set(0, 18, 0);
            trim.rotation.x = Math.PI / 2;
            const head = new THREE.Mesh(
              new THREE.SphereGeometry(6.8, 16, 12),
              skin
            );
            head.position.set(0, 35, 0);
            const hair = new THREE.Mesh(
              new THREE.SphereGeometry(
                7.1,
                16,
                10,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.48
              ),
              new THREE.MeshStandardMaterial({
                color: [0x171611, 0x32271f, 0x201c18, 0x453526][number % 4],
                roughness: 1,
              })
            );
            hair.position.set(0, 37, 0);

            body.add(
              torso,
              shoulders,
              shorts,
              neck,
              numberBadge,
              trim,
              head,
              hair,
              leftLeg,
              rightLeg,
              leftArm,
              rightArm
            );
            root.userData.playerNumber = number;
            root.userData.team = team;
            scene?.add(root);
            return { root, body, leftLeg, rightLeg, leftArm, rightArm };
          };

          selectionRing = new THREE.Mesh(
            new THREE.RingGeometry(23, 27, 32),
            new THREE.MeshBasicMaterial({
              color: 0xf0c85c,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.95,
            })
          );
          scene.add(selectionRing);
          ballVisual = new THREE.Mesh(
            new THREE.SphereGeometry(8, 16, 12),
            new THREE.MeshStandardMaterial({ color: 0xf7f5eb, roughness: 0.35 })
          );
          ballVisual.position.z = 9;
          scene.add(ballVisual);
          ballShadow = new THREE.Mesh(
            new THREE.CircleGeometry(8, 16),
            new THREE.MeshBasicMaterial({
              color: 0x07110c,
              transparent: true,
              opacity: 0.32,
              depthWrite: false,
            })
          );
          ballShadow.position.z = 0.5;
          scene.add(ballShadow);

          const resize = () => {
            if (!renderer) return;
            renderer.setSize(
              host.clientWidth || PITCH_VIEWPORT.width,
              host.clientHeight || PITCH_VIEWPORT.height,
              false
            );
            camera.aspect = (host.clientWidth || PITCH_VIEWPORT.width) /
              (host.clientHeight || PITCH_VIEWPORT.height);
            camera.updateProjectionMatrix();
          };
          resizeObserver = new ResizeObserver(resize);
          resizeObserver.observe(host);

          onContextLost = (event: Event) => {
            event.preventDefault();
            reportFallback(new Error("WebGL context was lost."));
          };
          renderer.domElement.addEventListener(
            "webglcontextlost",
            onContextLost
          );

          const animate = (time: number) => {
            if (!active || disposed || !renderer || !scene) return;
            try {
              const frameSeconds = previousFrameTime
                ? Math.min(0.1, Math.max(0, (time - previousFrameTime) / 1000))
                : 1 / 60;
              previousFrameTime = time;
              const currentSnapshot =
                renderSnapshotRef?.current ?? snapshotRef.current;
              const game = currentSnapshot?.game ?? null;
              if (
                eventStatusRef.current &&
                currentSnapshot?.eventMessage !== previousEventMessageRef.current
              ) {
                previousEventMessageRef.current = currentSnapshot?.eventMessage ?? "";
                eventStatusRef.current.textContent =
                  currentSnapshot?.eventMessage ?? "";
              }
              if (game) {
                const restartPosition =
                  game.match?.phase === "restartPending"
                    ? game.match.restart?.position
                    : null;
                const trackingPosition =
                  restartPosition ?? game.engine.ball.position;
                const trackingOverlay = toPitchOverlayPosition(
                  trackingPosition.x,
                  trackingPosition.y
                );
                const nextFocus = {
                  x: 480 + THREE.MathUtils.clamp((trackingOverlay.x - 480) * 0.14, -36, 36),
                  y: 270 + THREE.MathUtils.clamp((trackingOverlay.y - 270) * 0.14, -24, 24),
                };
                cameraFocus = {
                  x: THREE.MathUtils.damp(cameraFocus.x, nextFocus.x, 3.4, frameSeconds),
                  y: THREE.MathUtils.damp(cameraFocus.y, nextFocus.y, 3.4, frameSeconds),
                };
                camera.position.set(cameraFocus.x, cameraFocus.y - 425, 650);
                camera.lookAt(cameraFocus.x, cameraFocus.y, 0);
                camera.zoom = THREE.MathUtils.damp(
                  camera.zoom,
                  restartPosition ? 1.035 : 1,
                  3.4,
                  frameSeconds
                );
                camera.updateProjectionMatrix();

                const serverTime = currentSnapshot?.serverTime ?? 0;
                if (serverTime !== previousServerTime) {
                  const elapsedSeconds =
                    previousServerTime === 0
                      ? 0
                      : Math.max(0.001, (serverTime - previousServerTime) / 1000);
                  const ballPosition = game.engine.ball.position;
                  const ballSpeed =
                    elapsedSeconds > 0 && previousBallPosition
                      ? Math.hypot(
                          ballPosition.x - previousBallPosition.x,
                          ballPosition.y - previousBallPosition.y
                        ) / elapsedSeconds
                      : 0;
                  for (const actor of game.actors) {
                    const previous = previousPositions.get(actor.id);
                    const distance = previous
                      ? Math.hypot(actor.x - previous.x, actor.y - previous.y)
                      : 0;
                    const speed = elapsedSeconds > 0 ? distance / elapsedSeconds : 0;
                    movementSpeeds.set(actor.id, speed);
                    if (speed > 12) movingUntil.set(actor.id, time + 220);
                    previousPositions.set(actor.id, { x: actor.x, y: actor.y });
                    const action =
                      actor.id === currentSnapshot?.controlledPlayerId
                        ? game.engine.previousActions
                        : game.engine.previousActorActions?.[actor.id];
                    const previousAction = previousActions.get(actor.id);
                    if (action?.slide && !previousAction?.slide) {
                      actionAnimations.set(actor.id, { until: time + 420, kind: "slide" });
                    } else if (action?.tackle && !previousAction?.tackle) {
                      actionAnimations.set(actor.id, { until: time + 360, kind: "tackle" });
                    } else if (action?.throwIn && !previousAction?.throwIn) {
                      actionAnimations.set(actor.id, { until: time + 620, kind: "throw-in" });
                    } else if (
                      (action?.shoot && !previousAction?.shoot) ||
                      (action?.pass && !previousAction?.pass) ||
                      (action?.through && !previousAction?.through) ||
                      (action?.clear && !previousAction?.clear)
                    ) {
                      actionAnimations.set(actor.id, { until: time + 320, kind: "kick" });
                    }
                    if (action) previousActions.set(actor.id, action);

                    if (actor.role === "goalkeeper") {
                      const threat =
                        game.engine.ball.carrierId === null &&
                        ballSpeed > 190 &&
                        Math.hypot(
                          actor.x - ballPosition.x,
                          actor.y - ballPosition.y
                        ) < 170;
                      if (threat && !keeperThreats.get(actor.id)) {
                        actionAnimations.set(actor.id, {
                          until: time + 420,
                          kind: "dive",
                        });
                      }
                      keeperThreats.set(actor.id, threat);
                    }
                  }
                  previousBallPosition = { ...ballPosition };
                  previousServerTime = serverTime;
                }

                for (const actor of game.actors) {
                  let rig = rigs.get(actor.id);
                  if (!rig) {
                    rig = createPlayerRig(actor.player.number, actor.teamId);
                    rigs.set(actor.id, rig);
                  }

                  const moving = (movingUntil.get(actor.id) ?? 0) > time;
                  const speed = movementSpeeds.get(actor.id) ?? 0;
                  const walking = speed > 12 && speed <= 95;
                  const running = speed > 95 && speed <= 205;
                  const sprinting = speed > 205;
                  const dribbling = game.engine.ball.carrierId === actor.id;
                  const actionAnimation = actionAnimations.get(actor.id);
                  const actionActive = (actionAnimation?.until ?? 0) > time;
                  const position = toPitchOverlayPosition(actor.x, actor.y);
                  rig.root.position.set(position.x, position.y, 0);
                  const targetHeading =
                    Math.atan2(-actor.facing.y, actor.facing.x) + Math.PI / 2;
                  rig.root.rotation.z = THREE.MathUtils.damp(
                    rig.root.rotation.z,
                    targetHeading,
                    12,
                    1 / 60
                  );

                  const gaitFrequency =
                    0.008 + Math.min(speed, 250) * 0.00003;
                  const gaitAmplitude = sprinting
                    ? 0.72
                    : running
                      ? 0.5
                      : walking
                        ? 0.22
                        : 0;
                  const gait = moving
                    ? Math.sin(time * gaitFrequency) * gaitAmplitude
                    : 0;
                  const dribbleTap = dribbling && moving ? Math.sin(time * 0.01) * 0.18 : 0;
                  const actionDuration =
                    actionAnimation?.kind === "throw-in" ? 620 : 420;
                  const actionPhase = actionActive
                    ? Math.sin(
                        (1 - (actionAnimation!.until - time) / actionDuration) *
                          Math.PI
                      )
                    : 0;
                  const isTackling =
                    actionActive && actionAnimation?.kind === "tackle";
                  const isSliding = actionActive && actionAnimation?.kind === "slide";
                  const isDiving = actionActive && actionAnimation?.kind === "dive";
                  const isThrowing = actionActive && actionAnimation?.kind === "throw-in";
                  rig.leftLeg.rotation.x =
                    gait + dribbleTap + (actionAnimation?.kind === "kick" ? actionPhase * 1.1 : 0);
                  rig.rightLeg.rotation.x =
                    -gait - dribbleTap + (actionAnimation?.kind === "kick" ? actionPhase * 0.25 : 0);
                  rig.leftArm.rotation.x = isThrowing
                    ? -2.4 * actionPhase
                    : -gait * 0.7;
                  rig.rightArm.rotation.x = isThrowing
                    ? -2.4 * actionPhase
                    : gait * 0.7;
                  const diveDirection =
                    game.engine.ball.position.y < actor.y ? -1 : 1;
                  rig.body.rotation.x =
                    Math.PI / 2 +
                    (isSliding
                      ? -0.95
                      : isTackling
                        ? -0.48
                        : isDiving
                          ? -0.8
                          : sprinting
                            ? -0.12
                            : 0);
                  rig.body.rotation.y = isDiving ? diveDirection * 0.72 : 0;
                  rig.body.position.x = isDiving ? diveDirection * 5 : 0;
                  rig.body.position.z =
                    39 -
                    (isSliding ? 15 : isTackling ? 7 : isDiving ? 8 : 0) +
                    (!moving && !actionActive ? Math.sin(time * 0.003) * 0.55 : 0);
                }

                const activeIds = new Set(game.actors.map(({ id }) => id));
                for (const [id, rig] of rigs) {
                  if (activeIds.has(id)) continue;
                  releaseObject(rig.root, THREE);
                  rigs.delete(id);
                  previousPositions.delete(id);
                  movingUntil.delete(id);
                  movementSpeeds.delete(id);
                  actionAnimations.delete(id);
                  previousActions.delete(id);
                  keeperThreats.delete(id);
                }

                const selected = game.actors.find(
                  (actor) =>
                    actor.id ===
                    (game.controlledPlayerIds?.[teamSide] ??
                      currentSnapshot?.controlledPlayerId)
                );
                if (selectionRing && selected) {
                  const position = toPitchOverlayPosition(
                    selected.x,
                    selected.y
                  );
                  selectionRing.position.set(position.x, position.y, 1);
                  selectionRing.visible = true;
                } else if (selectionRing) {
                  selectionRing.visible = false;
                }
                if (ballVisual) {
                  const position = toPitchOverlayPosition(
                    game.engine.ball.position.x,
                    game.engine.ball.position.y
                  );
                  const height = game.engine.ball.height ?? 0;
                  ballVisual.position.set(position.x, position.y, 9 + height);
                  if (ballShadow) {
                    ballShadow.position.set(position.x, position.y, 0.5);
                    ballShadow.scale.setScalar(1 + height * 0.0025);
                    if (ballShadow.material instanceof THREE.MeshBasicMaterial) {
                      ballShadow.material.opacity = Math.max(0.12, 0.32 - height * 0.002);
                    }
                  }
                }
              }

              renderer.render(scene, camera);
              if (!available) {
                available = true;
                onAvailabilityChange(true);
              }
              frame = window.requestAnimationFrame(animate);
            } catch (error) {
              reportFallback(error);
            }
          };

          frame = window.requestAnimationFrame(animate);
        } catch (error) {
          reportFallback(error);
        }
      })
      .catch((error: unknown) => {
        if (!disposed) reportFallback(error);
      });

    return () => {
      disposed = true;
      teardown();
      if (available) onAvailabilityChange(false);
    };
  }, [onAvailabilityChange, renderSnapshotRef, teamSide]);

  return (
    <div
      ref={hostRef}
      className="ngwu-three-player-overlay"
      aria-hidden="true"
    >
      {renderSnapshotRef ? (
        <span
          ref={eventStatusRef}
          className="ngwu-three-player-status"
          aria-live="polite"
        />
      ) : null}
    </div>
  );
}
