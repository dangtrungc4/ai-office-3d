import * as THREE from 'three';
import {
  type AgentStatus,
  type RoomDefinition,
  type RoomId,
  type RoomState,
  ROOM_DEFINITIONS,
  ROOM_LIST,
} from '../../shared/protocol';

export interface RoomRig {
  roomId: RoomId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  borderLine: THREE.LineSegments;
  floorMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  statusRingMat: THREE.MeshBasicMaterial;
  statusRing: THREE.Mesh;
  monitorMat: THREE.MeshStandardMaterial;
  avatarGroup: THREE.Group;
  avatarHead: THREE.Mesh;
  avatarLeftArm: THREE.Mesh;
  avatarRightArm: THREE.Mesh;
  hubCore?: THREE.Mesh;
  hubRingA?: THREE.Mesh;
  hubRingB?: THREE.Mesh;
  accentColor: THREE.Color;
  labelAnchor: THREE.Vector3;
}

const STATUS_COLORS: Record<AgentStatus, number> = {
  idle: 0x475569,
  working: 0x38bdf8,
  waiting: 0xf59e0b,
  error: 0xef4444,
};

export function createEnvironmentGrid(): THREE.Group {
  const envGroup = new THREE.Group();
  envGroup.name = 'environment-grid';

  // Deep dark base plane
  const groundGeo = new THREE.PlaneGeometry(90, 90);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x050812,
    roughness: 0.92,
    metalness: 0.15,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Primary & secondary tech grid
  const mainGrid = new THREE.GridHelper(54, 36, 0x1e3a5f, 0x0f172a);
  mainGrid.position.y = -0.02;
  envGroup.add(mainGrid);

  // Central command radar rings around SECOND BRAIN
  const ringRadii = [4.6, 8.2, 12.8];
  ringRadii.forEach((radius, idx) => {
    const ringGeo = new THREE.RingGeometry(radius - 0.03, radius + 0.03, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: idx === 0 ? 0x38bdf8 : 0x1e293b,
      transparent: true,
      opacity: idx === 0 ? 0.35 : 0.28,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    envGroup.add(ring);
  });

  return envGroup;
}

export function createCircuitTraces(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'circuit-traces';
  const hubPos = ROOM_DEFINITIONS['second-brain'].position;

  for (const room of ROOM_LIST) {
    if (room.id === 'second-brain') continue;
    const [tx, , tz] = room.position;
    const midX = tx * 0.52;
    const points = [
      new THREE.Vector3(hubPos[0], 0.02, hubPos[2]),
      new THREE.Vector3(midX, 0.02, hubPos[2]),
      new THREE.Vector3(midX, 0.02, tz),
      new THREE.Vector3(tx, 0.02, tz),
    ];

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(room.accentColor),
      transparent: true,
      opacity: 0.28,
    });
    const line = new THREE.Line(geo, mat);
    group.add(line);

    // Glowing node dot at elbow
    const dotGeo = new THREE.CircleGeometry(0.14, 16);
    const dotMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(room.accentColor),
      transparent: true,
      opacity: 0.45,
    });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(midX, 0.025, tz);
    group.add(dot);
  }

  return group;
}

export function buildRoomRig(room: RoomDefinition): RoomRig {
  const group = new THREE.Group();
  group.name = `room-${room.id}`;
  group.position.set(room.position[0], room.position[1], room.position[2]);

  const accentColor = new THREE.Color(room.accentColor);
  const [width, depth] = room.size;

  // Floor platform
  const floorGeo = new THREE.BoxGeometry(width, 0.16, depth);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    roughness: 0.7,
    metalness: 0.35,
    emissive: accentColor,
    emissiveIntensity: 0.05,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0.08;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Neon rim border
  const edgesGeo = new THREE.EdgesGeometry(floorGeo);
  const borderMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.75,
  });
  const borderLine = new THREE.LineSegments(edgesGeo, borderMat);
  borderLine.position.y = 0.085;
  group.add(borderLine);

  // Top neon trim strip
  const rimGeo = new THREE.BoxGeometry(width + 0.06, 0.04, depth + 0.06);
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.35,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.02;
  group.add(rimMesh);

  // Status ring on floor
  const ringRadius = room.isHub ? 1.85 : 1.05;
  const statusRingGeo = new THREE.RingGeometry(ringRadius - 0.07, ringRadius, 36);
  const statusRingMat = new THREE.MeshBasicMaterial({
    color: STATUS_COLORS.idle,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const statusRing = new THREE.Mesh(statusRingGeo, statusRingMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.set(0, 0.175, room.isHub ? 0 : 0.25);
  group.add(statusRing);

  // Monitor material (shared for glow animation)
  const monitorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });

  // Low-poly character avatar
  const { avatarGroup, avatarHead, avatarLeftArm, avatarRightArm } =
    createLowPolyAvatar(accentColor);
  if (room.isHub) {
    avatarGroup.position.set(0, 0.16, 1.35);
    avatarGroup.rotation.y = Math.PI;
  } else {
    avatarGroup.position.set(0, 0.16, 0.35);
    avatarGroup.rotation.y = Math.PI;
  }
  group.add(avatarGroup);

  let hubCore: THREE.Mesh | undefined;
  let hubRingA: THREE.Mesh | undefined;
  let hubRingB: THREE.Mesh | undefined;

  if (room.isHub) {
    // Central SECOND BRAIN pedestal & glowing neural core
    const pedestalGeo = new THREE.CylinderGeometry(1.05, 1.3, 0.55, 8);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x0f1b33,
      metalness: 0.65,
      roughness: 0.3,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.set(0, 0.43, -0.2);
    group.add(pedestal);

    const coreGeo = new THREE.IcosahedronGeometry(0.62, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.15,
      wireframe: false,
      roughness: 0.15,
      metalness: 0.2,
    });
    hubCore = new THREE.Mesh(coreGeo, coreMat);
    hubCore.position.set(0, 1.55, -0.2);
    group.add(hubCore);

    const orbitGeoA = new THREE.TorusGeometry(0.95, 0.03, 10, 48);
    const orbitMatA = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
    });
    hubRingA = new THREE.Mesh(orbitGeoA, orbitMatA);
    hubRingA.position.set(0, 1.55, -0.2);
    hubRingA.rotation.x = Math.PI / 3;
    group.add(hubRingA);

    const orbitGeoB = new THREE.TorusGeometry(1.18, 0.025, 10, 48);
    const orbitMatB = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.55,
    });
    hubRingB = new THREE.Mesh(orbitGeoB, orbitMatB);
    hubRingB.position.set(0, 1.55, -0.2);
    hubRingB.rotation.y = Math.PI / 4;
    group.add(hubRingB);

    // Flanking holographic command screens
    for (const side of [-1, 1]) {
      const holoGeo = new THREE.BoxGeometry(1.1, 0.65, 0.05);
      const holo = new THREE.Mesh(holoGeo, monitorMat);
      holo.position.set(side * 1.55, 1.05, -0.6);
      holo.rotation.y = -side * 0.45;
      group.add(holo);
    }
  } else {
    // Specialist workstation desk
    const deskMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      metalness: 0.45,
      roughness: 0.55,
    });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.9), deskMat);
    deskTop.position.set(0, 0.78, -0.55);
    group.add(deskTop);

    // Desk legs
    for (const lx of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.75), deskMat);
      leg.position.set(lx, 0.47, -0.55);
      group.add(leg);
    }

    // Monitor stand + curved/dual screen
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25, 0.12), deskMat);
    stand.position.set(0, 0.92, -0.75);
    group.add(stand);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.62, 0.06), monitorMat);
    screen.position.set(0, 1.22, -0.75);
    group.add(screen);

    // Role-specific accent prop on the side
    const propMat = new THREE.MeshStandardMaterial({
      color: 0x111a2e,
      metalness: 0.6,
      roughness: 0.35,
    });
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 0.55), propMat);
    rack.position.set(width * 0.33, 0.78, -depth * 0.26);
    group.add(rack);

    const rackLed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.05), monitorMat);
    rackLed.position.set(width * 0.33, 1.15, -depth * 0.26 + 0.29);
    group.add(rackLed);
  }

  // Invisible raycast hitbox covering the room volume for effortless clicking
  const hitGeo = new THREE.BoxGeometry(width, 2.5, depth);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 1.25;
  hitMesh.userData = { roomId: room.id };
  group.add(hitMesh);

  return {
    roomId: room.id,
    group,
    hitMesh,
    borderLine,
    floorMat,
    rimMat,
    statusRingMat,
    statusRing,
    monitorMat,
    avatarGroup,
    avatarHead,
    avatarLeftArm,
    avatarRightArm,
    hubCore,
    hubRingA,
    hubRingB,
    accentColor,
    labelAnchor: new THREE.Vector3(
      room.position[0],
      room.isHub ? 2.85 : 2.35,
      room.position[2],
    ),
  };
}

function createLowPolyAvatar(accentColor: THREE.Color) {
  const avatarGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.3,
  });
  const suitAccentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.28), bodyMat);
  torso.position.y = 0.78;
  avatarGroup.add(torso);

  // Chest core badge
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.3), suitAccentMat);
  badge.position.y = 0.82;
  avatarGroup.add(badge);

  // Legs
  for (const lx of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.18), bodyMat);
    leg.position.set(lx, 0.26, 0);
    avatarGroup.add(leg);
  }

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), bodyMat);
  head.position.y = 1.28;
  avatarGroup.add(head);

  // Glowing visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.06), suitAccentMat);
  visor.position.set(0, 0.02, 0.16);
  head.add(visor);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), bodyMat);
  leftArm.position.set(-0.33, 0.78, 0.08);
  avatarGroup.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), bodyMat);
  rightArm.position.set(0.33, 0.78, 0.08);
  avatarGroup.add(rightArm);

  return {
    avatarGroup,
    avatarHead: head,
    avatarLeftArm: leftArm,
    avatarRightArm: rightArm,
  };
}

export function animateRoomRig(
  rig: RoomRig,
  state: RoomState,
  elapsedSec: number,
  isSelected: boolean,
): void {
  const status = state.status;
  const statusHex = STATUS_COLORS[status];
  rig.statusRingMat.color.setHex(statusHex);

  // Hub core animation
  if (rig.hubCore && rig.hubRingA && rig.hubRingB) {
    const coreSpeed = status === 'working' ? 1.8 : status === 'error' ? 2.6 : 0.6;
    rig.hubCore.rotation.y = elapsedSec * coreSpeed;
    rig.hubCore.rotation.x = Math.sin(elapsedSec * 0.7) * 0.25;
    rig.hubCore.position.y = 1.55 + Math.sin(elapsedSec * 2.1) * 0.08;
    rig.hubRingA.rotation.z = elapsedSec * (coreSpeed * 0.7);
    rig.hubRingB.rotation.x = elapsedSec * (coreSpeed * 0.5);
  }

  if (status !== 'error') {
    rig.floorMat.emissive.copy(rig.accentColor);
    rig.rimMat.color.copy(rig.accentColor);
    rig.rimMat.emissive.copy(rig.accentColor);
  }

  // Status-driven avatar & lighting behavior
  if (status === 'working') {
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 6);
    rig.floorMat.emissiveIntensity = 0.12 + pulse * 0.12;
    rig.rimMat.opacity = 0.45 + pulse * 0.4;
    rig.monitorMat.emissiveIntensity = 0.85 + pulse * 0.45;
    rig.statusRingMat.opacity = 0.65 + pulse * 0.3;
    rig.statusRing.scale.setScalar(1 + pulse * 0.06);

    rig.avatarGroup.position.y = 0.16 + Math.abs(Math.sin(elapsedSec * 5)) * 0.04;
    rig.avatarLeftArm.rotation.x = -0.65 + Math.sin(elapsedSec * 12) * 0.25;
    rig.avatarRightArm.rotation.x = -0.65 + Math.cos(elapsedSec * 12) * 0.25;
    rig.avatarHead.rotation.y = Math.sin(elapsedSec * 2.4) * 0.14;
    rig.avatarHead.rotation.z = 0;
  } else if (status === 'waiting') {
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.2);
    rig.floorMat.emissiveIntensity = 0.08 + pulse * 0.06;
    rig.rimMat.opacity = 0.35 + pulse * 0.25;
    rig.monitorMat.emissiveIntensity = 0.55 + pulse * 0.2;
    rig.statusRingMat.opacity = 0.5 + pulse * 0.35;
    rig.statusRing.scale.setScalar(1 + pulse * 0.04);

    rig.avatarGroup.position.y = 0.16 + Math.sin(elapsedSec * 2) * 0.025;
    rig.avatarLeftArm.rotation.x = -0.25;
    rig.avatarRightArm.rotation.x = -0.25;
    rig.avatarHead.rotation.y = Math.sin(elapsedSec * 1.6) * 0.32;
    rig.avatarHead.rotation.z = 0;
  } else if (status === 'error') {
    const strobe = Math.sin(elapsedSec * 14) > 0 ? 1 : 0.2;
    rig.floorMat.emissive.setHex(STATUS_COLORS.error);
    rig.floorMat.emissiveIntensity = 0.18 * strobe;
    rig.rimMat.color.setHex(STATUS_COLORS.error);
    rig.rimMat.emissive.setHex(STATUS_COLORS.error);
    rig.rimMat.opacity = 0.35 + strobe * 0.55;
    rig.monitorMat.emissiveIntensity = 0.4 + strobe * 0.8;
    rig.statusRingMat.opacity = 0.4 + strobe * 0.6;
    rig.statusRing.scale.setScalar(1.04 + strobe * 0.05);

    rig.avatarGroup.position.y = 0.16;
    rig.avatarLeftArm.rotation.x = -2.1 + Math.sin(elapsedSec * 10) * 0.2;
    rig.avatarRightArm.rotation.x = -2.1 - Math.sin(elapsedSec * 10) * 0.2;
    rig.avatarHead.rotation.z = Math.sin(elapsedSec * 16) * 0.12;
  } else {
    // idle
    rig.floorMat.emissive.copy(rig.accentColor);
    rig.rimMat.color.copy(rig.accentColor);
    rig.rimMat.emissive.copy(rig.accentColor);
    rig.floorMat.emissiveIntensity = isSelected ? 0.14 : 0.04;
    rig.rimMat.opacity = isSelected ? 0.65 : 0.22;
    rig.monitorMat.emissiveIntensity = isSelected ? 0.75 : 0.35;
    rig.statusRingMat.opacity = isSelected ? 0.7 : 0.32;
    rig.statusRing.scale.setScalar(1);

    rig.avatarGroup.position.y = 0.16 + Math.sin(elapsedSec * 1.5) * 0.015;
    rig.avatarLeftArm.rotation.x = -0.1;
    rig.avatarRightArm.rotation.x = -0.1;
    rig.avatarHead.rotation.y = Math.sin(elapsedSec * 0.7) * 0.08;
    rig.avatarHead.rotation.z = 0;
  }

  const borderMat = rig.borderLine.material as THREE.LineBasicMaterial;
  borderMat.opacity = isSelected ? 1 : status === 'idle' ? 0.45 : 0.88;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments
    ) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          disposeMaterial(m);
        }
      } else if (mat) {
        disposeMaterial(mat);
      }
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  for (const value of Object.values(mat)) {
    if (value && typeof value === 'object' && 'isTexture' in value) {
      (value as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}
