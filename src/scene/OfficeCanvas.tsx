import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  type ActiveLink,
  type LinkKind,
  type OfficeStateSnapshot,
  ROOM_DEFINITIONS,
  ROOM_LIST,
  type RoomId,
} from "../../shared/protocol";
import { getStatusLabel } from "../utils/officeState";
import {
  type RoomRig,
  animateCharacterDeliver,
  animateCharacterWalk,
  animateRoomRig,
  buildRoomRig,
  createCircuitTraces,
  createEnvironmentGrid,
  disposeObject3D,
  lerpAngle,
  updateHubScreens,
  updateSpecialistScreens,
} from "./officeGeometry";

interface OfficeCanvasProps {
  snapshot: OfficeStateSnapshot;
  selectedRoomId: RoomId | null;
  resetCameraSignal: number;
  onSelectRoom: (roomId: RoomId | null) => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 11.5, 25.5);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0.2, -0.5);

const LINK_COLORS: Record<LinkKind, number> = {
  delegation: 0x38bdf8,
  tool: 0x10b981,
  report: 0xa855f7,
  error: 0xef4444,
};

interface ActiveLinkVisual {
  id: string;
  curve: THREE.QuadraticBezierCurve3;
  line: THREE.Line;
  packet: THREE.Mesh;
  speed: number;
  phase: number;
}

interface CharacterWalkState {
  phase: "home" | "to-target" | "delivering" | "returning";
  targetPos: THREE.Vector3;
  lookAtPos: THREE.Vector3;
  deliverTimer: number;
  walkCycle: number;
}

export function OfficeCanvas({
  snapshot,
  selectedRoomId,
  resetCameraSignal,
  onSelectRoom,
}: OfficeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Partial<Record<RoomId, HTMLButtonElement | null>>>(
    {},
  );

  // Keep latest props in refs for the 60fps animation loop
  const snapshotRef = useRef(snapshot);
  const selectedRoomRef = useRef(selectedRoomId);
  const onSelectRoomRef = useRef(onSelectRoom);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    selectedRoomRef.current = selectedRoomId;
  }, [selectedRoomId]);

  useEffect(() => {
    onSelectRoomRef.current = onSelectRoom;
  }, [onSelectRoom]);

  // Camera tween target refs
  const cameraGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const cameraGoalTargetRef = useRef<THREE.Vector3 | null>(null);

  // Trigger camera focus when selectedRoomId changes
  useEffect(() => {
    if (selectedRoomId) {
      const def = ROOM_DEFINITIONS[selectedRoomId];
      const [rx, ry, rz] = def.position;
      cameraGoalTargetRef.current = new THREE.Vector3(rx, ry + 0.8, rz);
      cameraGoalPosRef.current = new THREE.Vector3(
        rx + 8.5,
        ry + 9.5,
        rz + 10.5,
      );
    }
  }, [selectedRoomId]);

  // Trigger camera reset when resetCameraSignal increments
  useEffect(() => {
    if (resetCameraSignal > 0) {
      cameraGoalTargetRef.current = DEFAULT_CAMERA_TARGET.clone();
      cameraGoalPosRef.current = DEFAULT_CAMERA_POS.clone();
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Scene setup (cool architectural blue-slate daylight)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcad6e8);
    scene.fog = new THREE.FogExp2(0xcad6e8, 0.0085);

    // Camera (straight-on elevated view so the office floorplate is level & balanced)
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 160);
    camera.position.copy(DEFAULT_CAMERA_POS);

    // Renderer with soft shadows
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.target.copy(DEFAULT_CAMERA_TARGET);
    controls.minDistance = 8;
    controls.maxDistance = 44;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minPolarAngle = 0.25;

    const handleUserOrbitStart = () => {
      // Cancel programmatic camera tween if user grabs controls
      cameraGoalPosRef.current = null;
      cameraGoalTargetRef.current = null;
    };
    controls.addEventListener("start", handleUserOrbitStart);

    // 3-Point Architectural Lighting with Real Shadows
    const ambient = new THREE.AmbientLight(0xf1f5f9, 0.65);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.85);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    dirLight.position.set(16, 26, 15);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 75;
    dirLight.shadow.camera.left = -22;
    dirLight.shadow.camera.right = 22;
    dirLight.shadow.camera.top = 22;
    dirLight.shadow.camera.bottom = -22;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xbfdbfe, 0.55);
    fillLight.position.set(-14, 12, -12);
    scene.add(fillLight);

    const hubPointLight = new THREE.PointLight(0x38bdf8, 1.8, 18, 1.4);
    hubPointLight.position.set(0, 3.5, 0);
    scene.add(hubPointLight);

    // Environment grid & circuit traces
    const envGrid = createEnvironmentGrid();
    scene.add(envGrid);

    const circuitTraces = createCircuitTraces();
    scene.add(circuitTraces);

    // Build 8 rooms + place their avatars in world space for cross-room walking
    const rigs: Record<RoomId, RoomRig> = {} as Record<RoomId, RoomRig>;
    const hitMeshes: THREE.Mesh[] = [];
    const walkStates = new Map<RoomId, CharacterWalkState>();
    const seenLinkIds = new Set<string>();

    for (const roomDef of ROOM_LIST) {
      const rig = buildRoomRig(roomDef);
      rigs[roomDef.id] = rig;
      hitMeshes.push(rig.hitMesh);
      scene.add(rig.group);
      scene.add(rig.avatarGroup);
      walkStates.set(roomDef.id, {
        phase: "home",
        targetPos: rig.avatarHomePos.clone(),
        lookAtPos: rig.avatarHomePos.clone(),
        deliverTimer: 0,
        walkCycle: 0,
      });
    }

    // Active links group
    const linksGroup = new THREE.Group();
    linksGroup.name = "active-links";
    scene.add(linksGroup);

    const activeLinkVisuals = new Map<string, ActiveLinkVisual>();

    const syncActiveLinks = (links: ActiveLink[]) => {
      const nowMs = Date.now();
      const validIds = new Set<string>();

      for (const link of links) {
        if (Date.parse(link.expiresAt) <= nowMs) continue;
        validIds.add(link.id);

        // Trigger character walk when a new cross-room delegation/link appears
        if (!seenLinkIds.has(link.id)) {
          seenLinkIds.add(link.id);
          if (link.fromRoomId !== link.toRoomId) {
            const fromRig = rigs[link.fromRoomId];
            const toRig = rigs[link.toRoomId];
            const wState = walkStates.get(link.fromRoomId);
            if (fromRig && toRig && wState) {
              const targetCenter = ROOM_DEFINITIONS[link.toRoomId].position;
              const toHome = toRig.avatarHomePos;
              // Offset visitor standing spot toward the incoming direction so it never overlaps target character
              const dirToVisitor = new THREE.Vector3(
                fromRig.avatarGroup.position.x - toHome.x,
                0,
                fromRig.avatarGroup.position.z - toHome.z,
              );
              if (dirToVisitor.lengthSq() < 0.01) {
                dirToVisitor.set(1, 0, 1);
              }
              dirToVisitor.normalize();
              const standPos = new THREE.Vector3(
                targetCenter[0] + dirToVisitor.x * 2.1,
                fromRig.avatarHomePos.y,
                targetCenter[2] + dirToVisitor.z * 2.1,
              );

              wState.phase = "to-target";
              wState.targetPos.copy(standPos);
              wState.lookAtPos.copy(toHome);
              wState.deliverTimer = 1.35;
            }
          }
        }

        if (!activeLinkVisuals.has(link.id)) {
          const fromPos = ROOM_DEFINITIONS[link.fromRoomId].position;
          const toPos = ROOM_DEFINITIONS[link.toRoomId].position;

          const start = new THREE.Vector3(fromPos[0], 0.9, fromPos[2]);
          const end = new THREE.Vector3(toPos[0], 0.9, toPos[2]);
          const mid = start.clone().lerp(end, 0.5);
          mid.y += 2.6;

          const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
          const points = curve.getPoints(28);
          const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
          const colorHex = LINK_COLORS[link.kind] ?? 0x38bdf8;
          const lineMat = new THREE.LineBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.78,
          });
          const line = new THREE.Line(lineGeo, lineMat);
          linksGroup.add(line);

          const packetGeo = new THREE.SphereGeometry(0.16, 12, 12);
          const packetMat = new THREE.MeshBasicMaterial({
            color: colorHex,
          });
          const packet = new THREE.Mesh(packetGeo, packetMat);
          linksGroup.add(packet);

          activeLinkVisuals.set(link.id, {
            id: link.id,
            curve,
            line,
            packet,
            speed: 0.85,
            phase: Math.random() * 0.3,
          });
        }
      }

      // Remove expired visuals
      for (const [id, vis] of activeLinkVisuals.entries()) {
        if (!validIds.has(id)) {
          linksGroup.remove(vis.line);
          linksGroup.remove(vis.packet);
          vis.line.geometry.dispose();
          (vis.line.material as THREE.Material).dispose();
          vis.packet.geometry.dispose();
          (vis.packet.material as THREE.Material).dispose();
          activeLinkVisuals.delete(id);
        }
      }
    };

    // Raycasting for click selection & hover cursor
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const intersects = raycaster.intersectObjects(hitMeshes, false);
      renderer.domElement.style.cursor =
        intersects.length > 0 ? "pointer" : "grab";
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drags

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const intersects = raycaster.intersectObjects(hitMeshes, false);
      if (intersects.length > 0) {
        const hitRoomId = intersects[0].object.userData.roomId as
          | RoomId
          | undefined;
        if (hitRoomId) {
          onSelectRoomRef.current(hitRoomId);
        }
      } else {
        onSelectRoomRef.current(null);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // Render loop
    const clock = new THREE.Clock();
    const projectedVec = new THREE.Vector3();
    const WALK_SPEED = 5.4;
    let lastScreenUpdateSec = -1;
    let animFrameId = 0;

    const animate = () => {
      animFrameId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const snap = snapshotRef.current;
      const activeSelected = selectedRoomRef.current;

      // Smooth camera tweening
      if (cameraGoalPosRef.current && cameraGoalTargetRef.current) {
        camera.position.lerp(cameraGoalPosRef.current, 0.08);
        controls.target.lerp(cameraGoalTargetRef.current, 0.08);
        if (
          camera.position.distanceTo(cameraGoalPosRef.current) < 0.08 &&
          controls.target.distanceTo(cameraGoalTargetRef.current) < 0.08
        ) {
          cameraGoalPosRef.current = null;
          cameraGoalTargetRef.current = null;
        }
      }

      controls.update();

      // Animate rooms & cross-room character walking state machine
      for (const roomDef of ROOM_LIST) {
        const rig = rigs[roomDef.id];
        const roomState = snap.rooms[roomDef.id];
        const wState = walkStates.get(roomDef.id);
        const isAtHome = !wState || wState.phase === "home";

        animateRoomRig(
          rig,
          roomState,
          elapsed,
          activeSelected === roomDef.id,
          isAtHome,
        );

        if (wState) {
          if (wState.phase === "to-target") {
            const dx = wState.targetPos.x - rig.avatarGroup.position.x;
            const dz = wState.targetPos.z - rig.avatarGroup.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.14) {
              wState.phase = "delivering";
              wState.deliverTimer = 1.35;
            } else {
              const step = Math.min(dist, WALK_SPEED * dt);
              rig.avatarGroup.position.x += (dx / dist) * step;
              rig.avatarGroup.position.z += (dz / dist) * step;
              const desiredYaw = Math.atan2(dx, dz);
              rig.avatarGroup.rotation.y = lerpAngle(
                rig.avatarGroup.rotation.y,
                desiredYaw,
                Math.min(1, dt * 10),
              );
              wState.walkCycle += dt * 11;
              animateCharacterWalk(rig, wState.walkCycle);
            }
          } else if (wState.phase === "delivering") {
            const lx = wState.lookAtPos.x - rig.avatarGroup.position.x;
            const lz = wState.lookAtPos.z - rig.avatarGroup.position.z;
            const desiredYaw = Math.atan2(lx, lz);
            rig.avatarGroup.rotation.y = lerpAngle(
              rig.avatarGroup.rotation.y,
              desiredYaw,
              Math.min(1, dt * 8),
            );
            animateCharacterDeliver(rig, elapsed);
            wState.deliverTimer -= dt;
            if (wState.deliverTimer <= 0) {
              wState.phase = "returning";
            }
          } else if (wState.phase === "returning") {
            const dx = rig.avatarHomePos.x - rig.avatarGroup.position.x;
            const dz = rig.avatarHomePos.z - rig.avatarGroup.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.12) {
              rig.avatarGroup.position.copy(rig.avatarHomePos);
              wState.phase = "home";
            } else {
              const step = Math.min(dist, WALK_SPEED * dt);
              rig.avatarGroup.position.x += (dx / dist) * step;
              rig.avatarGroup.position.z += (dz / dist) * step;
              const desiredYaw = Math.atan2(dx, dz);
              rig.avatarGroup.rotation.y = lerpAngle(
                rig.avatarGroup.rotation.y,
                desiredYaw,
                Math.min(1, dt * 10),
              );
              wState.walkCycle += dt * 11;
              animateCharacterWalk(rig, wState.walkCycle);
            }
          } else {
            // Home: smoothly settle rotation back to desk/pedestal orientation
            rig.avatarGroup.position.copy(rig.avatarHomePos);
            rig.avatarGroup.rotation.y = lerpAngle(
              rig.avatarGroup.rotation.y,
              rig.avatarHomeRotY,
              Math.min(1, dt * 8),
            );
          }
        }
      }

      // Sync & animate active data links
      syncActiveLinks(snap.activeLinks);
      for (const vis of activeLinkVisuals.values()) {
        const t = (elapsed * vis.speed + vis.phase) % 1;
        vis.curve.getPoint(t, vis.packet.position);
      }

      // Throttled dynamic CanvasTexture update for ALL 8 rooms' monitors (~10fps)
      if (elapsed - lastScreenUpdateSec >= 0.1) {
        lastScreenUpdateSec = elapsed;
        for (const roomDef of ROOM_LIST) {
          const rig = rigs[roomDef.id];
          const roomStatus = snap.rooms[roomDef.id].status;
          if (roomDef.id === "second-brain") {
            updateHubScreens(rig, roomStatus, elapsed);
          } else {
            updateSpecialistScreens(
              rig,
              roomStatus,
              roomDef.accentColor,
              elapsed,
            );
          }
        }
      }

      renderer.render(scene, camera);

      // Update projected 2D HTML labels
      const viewW = renderer.domElement.clientWidth;
      const viewH = renderer.domElement.clientHeight;
      for (const roomDef of ROOM_LIST) {
        const el = labelRefs.current[roomDef.id];
        if (!el) continue;
        const rig = rigs[roomDef.id];
        projectedVec.copy(rig.labelAnchor).project(camera);

        if (projectedVec.z > 1) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }

        const x = (projectedVec.x * 0.5 + 0.5) * viewW;
        const y = (-projectedVec.y * 0.5 + 0.5) * viewH;
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleUserOrbitStart);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#dbe5f3]">
      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 2D Room Labels (elevated above characters) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ROOM_LIST.map((room) => {
          const roomState = snapshot.rooms[room.id];
          const isSelected = selectedRoomId === room.id;
          const status = roomState.status;

          const statusDotClass =
            status === "working"
              ? "bg-sky-500 shadow-[0_0_8px_#0ea5e9]"
              : status === "waiting"
                ? "bg-amber-500 shadow-[0_0_8px_#f59e0b]"
                : status === "error"
                  ? "bg-rose-500 shadow-[0_0_8px_#ef4444]"
                  : "bg-slate-400";

          return (
            <button
              key={room.id}
              type="button"
              ref={(el) => {
                labelRefs.current[room.id] = el;
              }}
              onClick={() => onSelectRoom(room.id)}
              style={{
                borderColor: isSelected
                  ? room.accentColor
                  : `${room.accentColor}99`,
              }}
              className={`absolute top-0 left-0 flex flex-col items-start gap-0.5 rounded-lg border bg-white/94 px-2 py-1 text-left backdrop-blur-md transition-shadow hover:bg-white ${
                isSelected
                  ? "ring-2 ring-sky-400/60 shadow-lg shadow-sky-500/20"
                  : "shadow-md shadow-slate-900/12"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`}
                />
                <span className="text-[10px] font-bold tracking-wide text-slate-900 whitespace-nowrap">
                  {room.name}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[9px] text-slate-600">
                <span
                  className="font-mono font-semibold uppercase"
                  style={{ color: room.accentColor }}
                >
                  {getStatusLabel(status)}
                </span>
                {roomState.lastTool && status !== "idle" && (
                  <span className="max-w-[95px] truncate rounded bg-slate-100 px-1 font-mono text-[8.5px] text-slate-700">
                    {roomState.lastTool}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
