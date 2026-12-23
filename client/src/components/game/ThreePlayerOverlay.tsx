import { useEffect, useRef } from "react";
import type { Group, Mesh } from "three";
import type { OnlineRoomSnapshot, TeamSide } from "@ngwu/game-core";
import {
  PITCH_VIEWPORT,
  toPitchOverlayPosition,
} from "../../game/pitchViewport";

interface ThreePlayerOverlayProps {
  snapshot: OnlineRoomSnapshot;
  teamSide: TeamSide;
  onAvailabilityChange: (available: boolean) => void;
}

interface PlayerRig {
  readonly root: Group;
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
  teamSide,
  onAvailabilityChange,
}: ThreePlayerOverlayProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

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
    let selectionRing: Mesh | null = null;

    const releaseObject = (
      object: import("three").Object3D,
      THREE: typeof import("three")
    ) => {
      const geometries = new Set<import("three").BufferGeometry>();
      const disposedMaterials = new Set<import("three").Material>();
      const textures = new Set<import("three").Texture>();
      object.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        geometries.add(child.geometry);
        const meshMaterials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const material of meshMaterials) {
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
        for (const rig of rigs.values()) releaseObject(rig.root, THREE);
        if (selectionRing) releaseObject(selectionRing, THREE);
        scene.clear();
      }
      rigs.clear();
      previousPositions.clear();
      selectionRing = null;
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
            antialias: true,
            powerPreference: "high-performance",
          });
          renderer.setClearColor(0x000000, 0);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

          const sceneWidth = host.clientWidth || PITCH_VIEWPORT.width;
          const sceneHeight = host.clientHeight || PITCH_VIEWPORT.height;
          renderer.setSize(sceneWidth, sceneHeight, false);
          host.appendChild(renderer.domElement);

          scene = new THREE.Scene();
          const camera = new THREE.OrthographicCamera(
            0,
            PITCH_VIEWPORT.width,
            PITCH_VIEWPORT.height,
            0,
            -100,
            1000
          );
          camera.position.set(
            PITCH_VIEWPORT.width / 2,
            PITCH_VIEWPORT.height / 2,
            500
          );
          camera.lookAt(
            PITCH_VIEWPORT.width / 2,
            PITCH_VIEWPORT.height / 2,
            0
          );

          scene.add(new THREE.HemisphereLight(0xf7f1d7, 0x17331f, 2.2));
          const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
          keyLight.position.set(-300, -200, 500);
          scene.add(keyLight);

          const createPlayerRig = (number: number, team: TeamSide): PlayerRig => {
            const root = new THREE.Group();
            root.scale.setScalar(0.9);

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
            shadow.scale.set(1, 0.32, 1);
            root.add(shadow);

            const createLeg = (x: number) => {
              const leg = new THREE.Group();
              leg.position.set(x, -10, 0);
              const upper = new THREE.Mesh(
                new THREE.BoxGeometry(8, 18, 8),
                skin
              );
              upper.position.y = -7;
              const sock = new THREE.Mesh(
                new THREE.BoxGeometry(8, 12, 8),
                socks
              );
              sock.position.y = -20;
              const boot = new THREE.Mesh(
                new THREE.BoxGeometry(10, 5, 14),
                kitShade
              );
              boot.position.set(0, -29, 3);
              leg.add(upper, sock, boot);
              return leg;
            };

            const createArm = (x: number) => {
              const arm = new THREE.Group();
              arm.position.set(x, 16, 0);
              const sleeve = new THREE.Mesh(
                new THREE.BoxGeometry(7, 14, 7),
                kit
              );
              sleeve.position.y = -4;
              const hand = new THREE.Mesh(
                new THREE.SphereGeometry(4.2, 8, 6),
                skin
              );
              hand.position.y = -15;
              arm.add(sleeve, hand);
              return arm;
            };

            const leftLeg = createLeg(-8);
            const rightLeg = createLeg(8);
            const leftArm = createArm(-18);
            const rightArm = createArm(18);

            const torso = new THREE.Mesh(
              new THREE.BoxGeometry(30, 34, 12),
              kit
            );
            torso.position.y = 8;
            const trim = new THREE.Mesh(
              new THREE.BoxGeometry(32, 3, 13),
              gold
            );
            trim.position.set(0, 23, 0);
            const head = new THREE.Mesh(
              new THREE.SphereGeometry(10, 12, 8),
              skin
            );
            head.position.set(0, 36, 0);
            const hair = new THREE.Mesh(
              new THREE.SphereGeometry(
                10.4,
                12,
                6,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.48
              ),
              new THREE.MeshStandardMaterial({
                color: 0x171611,
                roughness: 1,
              })
            );
            hair.position.set(0, 39, 0);

            root.add(
              torso,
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
            return { root, leftLeg, rightLeg, leftArm, rightArm };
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

          const resize = () => {
            if (!renderer) return;
            renderer.setSize(
              host.clientWidth || PITCH_VIEWPORT.width,
              host.clientHeight || PITCH_VIEWPORT.height,
              false
            );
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
              const game = snapshotRef.current.game;
              if (game) {
                for (const actor of game.actors) {
                  let rig = rigs.get(actor.id);
                  if (!rig) {
                    rig = createPlayerRig(actor.player.number, actor.teamId);
                    rigs.set(actor.id, rig);
                  }

                  const previous = previousPositions.get(actor.id);
                  const moving =
                    previous !== undefined &&
                    Math.hypot(actor.x - previous.x, actor.y - previous.y) > 0.2;
                  previousPositions.set(actor.id, { x: actor.x, y: actor.y });
                  const position = toPitchOverlayPosition(actor.x, actor.y);
                  rig.root.position.set(position.x, position.y, 0);
                  rig.root.rotation.z = Math.atan2(
                    -actor.facing.x,
                    -actor.facing.y
                  );

                  const gait = moving ? Math.sin(time * 0.012) * 0.48 : 0;
                  rig.leftLeg.rotation.z = gait;
                  rig.rightLeg.rotation.z = -gait;
                  rig.leftArm.rotation.z = -gait * 0.7;
                  rig.rightArm.rotation.z = gait * 0.7;
                }

                const activeIds = new Set(game.actors.map(({ id }) => id));
                for (const [id, rig] of rigs) {
                  if (activeIds.has(id)) continue;
                  releaseObject(rig.root, THREE);
                  rigs.delete(id);
                  previousPositions.delete(id);
                }

                const selected = game.actors.find(
                  (actor) => actor.id === game.controlledPlayerIds[teamSide]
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
  }, [onAvailabilityChange, teamSide]);

  return (
    <div
      ref={hostRef}
      className="ngwu-three-player-overlay"
      aria-hidden="true"
    />
  );
}
