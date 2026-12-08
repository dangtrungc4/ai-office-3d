import * as THREE from 'three';
import {
  type AgentStatus,
  type RoomDefinition,
  type RoomId,
  type RoomState,
  ROOM_DEFINITIONS,
  ROOM_LIST,
} from '../../shared/protocol';

export interface HubScreenDisplay {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  kind: 'waveform' | 'radar' | 'telemetry';
}

export interface SpecialistScreenDisplay {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  side: 'left' | 'right';
}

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
  avatarHomePos: THREE.Vector3;
  avatarHomeRotY: number;
  isHubAvatar: boolean;
  avatarHead: THREE.Group;
  avatarTorso: THREE.Mesh;
  avatarLeftArm: THREE.Group;
  avatarRightArm: THREE.Group;
  avatarLeftLeg: THREE.Group;
  avatarRightLeg: THREE.Group;
  avatarLeftKnee: THREE.Group;
  avatarRightKnee: THREE.Group;
  hubCore?: THREE.Mesh;
  hubRingA?: THREE.Mesh;
  hubRingB?: THREE.Mesh;
  hubScreens?: HubScreenDisplay[];
  specialistScreens?: SpecialistScreenDisplay[];
  accentColor: THREE.Color;
  labelAnchor: THREE.Vector3;
}

const STATUS_COLORS: Record<AgentStatus, number> = {
  idle: 0x64748b,
  working: 0x0284c7,
  waiting: 0xd97706,
  error: 0xdc2626,
};

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function createEnvironmentGrid(): THREE.Group {
  const envGroup = new THREE.Group();
  envGroup.name = 'environment-grid';

  // Soft studio backdrop plane (no harsh endless grid)
  const studioPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({
      color: 0xc9d6e8,
      roughness: 0.95,
      metalness: 0.02,
    }),
  );
  studioPlane.rotation.x = -Math.PI / 2;
  studioPlane.position.y = -0.48;
  studioPlane.receiveShadow = true;
  envGroup.add(studioPlane);

  // Unified Architectural Office Floorplate (30.5 x 26.5)
  const plateW = 30.5;
  const plateD = 26.5;
  const plateZ = -0.2;

  const slabMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.25,
  });
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(plateW + 0.5, 0.44, plateD + 0.5),
    slabMat,
  );
  slab.position.set(0, -0.25, plateZ);
  slab.castShadow = true;
  slab.receiveShadow = true;
  envGroup.add(slab);

  // Terrazzo / light architectural tile top surface
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xedf2f7,
    roughness: 0.8,
    metalness: 0.05,
  });
  const tileTop = new THREE.Mesh(
    new THREE.BoxGeometry(plateW, 0.06, plateD),
    tileMat,
  );
  tileTop.position.set(0, -0.02, plateZ);
  tileTop.receiveShadow = true;
  envGroup.add(tileTop);

  // Subtle architectural tile grid restricted to the floorplate
  const tileGrid = new THREE.GridHelper(26, 26, 0xcbd5e1, 0xdce4ef);
  tileGrid.position.set(0, 0.012, plateZ);
  envGroup.add(tileGrid);

  // Corridor walkway strips connecting central atrium to wings
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: 0xd9e2ec,
    roughness: 0.85,
    metalness: 0.04,
  });
  const mainCorridorX = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.015, 2.2),
    walkwayMat,
  );
  mainCorridorX.position.set(0, 0.012, 1.6);
  mainCorridorX.receiveShadow = true;
  envGroup.add(mainCorridorX);

  const mainCorridorZ = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.015, 22),
    walkwayMat,
  );
  mainCorridorZ.position.set(0, 0.012, -0.2);
  mainCorridorZ.receiveShadow = true;
  envGroup.add(mainCorridorZ);

  // Central Atrium Rug & Concentric LED Rings around SECOND BRAIN (PO)
  const atriumRug = new THREE.Mesh(
    new THREE.CylinderGeometry(4.1, 4.1, 0.02, 48),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.1,
    }),
  );
  atriumRug.position.set(0, 0.014, 0);
  atriumRug.receiveShadow = true;
  envGroup.add(atriumRug);

  const ringRadii = [4.45, 7.6, 12.2];
  ringRadii.forEach((radius, idx) => {
    const ringGeo = new THREE.RingGeometry(radius - 0.035, radius + 0.035, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: idx === 0 ? 0x0284c7 : 0x94a3b8,
      transparent: true,
      opacity: idx === 0 ? 0.65 : 0.3,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.018;
    envGroup.add(ring);
  });

  // Low Frosted-Glass Curtain Walls on North & West edges (frames isometric view without blocking)
  const curtainGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.1,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.6,
    roughness: 0.35,
  });

  // North Glass Wall (z = -13.35)
  const northGlass = new THREE.Mesh(
    new THREE.BoxGeometry(plateW - 0.4, 1.55, 0.06),
    curtainGlassMat,
  );
  northGlass.position.set(0, 0.78, plateZ - plateD / 2 + 0.1);
  envGroup.add(northGlass);

  const northTopRail = new THREE.Mesh(
    new THREE.BoxGeometry(plateW - 0.2, 0.07, 0.12),
    mullionMat,
  );
  northTopRail.position.set(0, 1.58, plateZ - plateD / 2 + 0.1);
  northTopRail.castShadow = true;
  envGroup.add(northTopRail);

  for (let mx = -14; mx <= 14; mx += 4.66) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 1.6, 0.12),
      mullionMat,
    );
    post.position.set(mx, 0.8, plateZ - plateD / 2 + 0.1);
    post.castShadow = true;
    envGroup.add(post);
  }

  // West Glass Wall (x = -15.15)
  const westGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.55, plateD - 0.4),
    curtainGlassMat,
  );
  westGlass.position.set(-plateW / 2 + 0.1, 0.78, plateZ);
  envGroup.add(westGlass);

  const westTopRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.07, plateD - 0.2),
    mullionMat,
  );
  westTopRail.position.set(-plateW / 2 + 0.1, 1.58, plateZ);
  westTopRail.castShadow = true;
  envGroup.add(westTopRail);

  for (let mz = -12; mz <= 12; mz += 4.8) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.6, 0.09),
      mullionMat,
    );
    post.position.set(-plateW / 2 + 0.1, 0.8, mz + plateZ);
    post.castShadow = true;
    envGroup.add(post);
  }

  // Architectural Planter Boxes at corners & walkways
  const planterCoords: Array<[number, number, number]> = [
    [-13.5, 0, -11.5],
    [13.5, 0, -11.5],
    [0, 0, 11.4],
    [-4.8, 0, -4.6],
    [4.8, 0, -4.6],
  ];
  for (const [px, py, pz] of planterCoords) {
    const planter = createPlanterBox();
    planter.position.set(px, py, pz);
    enableShadows(planter);
    envGroup.add(planter);
  }

  // South-West Mini Coffee / Pantry Corner
  const pantry = createMiniPantry();
  pantry.position.set(-12.5, 0, 10.6);
  enableShadows(pantry);
  envGroup.add(pantry);

  // South-East Mini Collaboration Lounge Corner
  const lounge = createMiniLounge();
  lounge.position.set(12.5, 0, 10.6);
  enableShadows(lounge);
  envGroup.add(lounge);

  return envGroup;
}

function createPlanterBox(): THREE.Group {
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.38, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
  );
  box.position.y = 0.19;
  group.add(box);

  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.06, 0.54),
    new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 }),
  );
  soil.position.y = 0.37;
  group.add(soil);

  const greens = [0x15803d, 0x16a34a, 0x22c55e];
  for (let i = -1; i <= 1; i++) {
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + (i === 0 ? 0.06 : 0), 0),
      new THREE.MeshStandardMaterial({
        color: greens[i + 1],
        roughness: 0.7,
      }),
    );
    bush.position.set(i * 0.42, 0.55, (i % 2) * 0.04);
    group.add(bush);
  }
  return group;
}

function createMiniPantry(): THREE.Group {
  const group = new THREE.Group();
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0xc69c6d, roughness: 0.55 });
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });

  // Coffee bar counter
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 0.65), counterMat);
  bar.position.set(0, 0.425, -0.5);
  group.add(bar);

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.72), oakMat);
  barTop.position.set(0, 0.88, -0.5);
  group.add(barTop);

  // Espresso machine
  const machine = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.34, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 }),
  );
  machine.position.set(-0.4, 1.08, -0.5);
  group.add(machine);

  // Round bistro table + 2 stools
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.05, 20),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
  );
  tableTop.position.set(0.1, 0.72, 0.75);
  group.add(tableTop);

  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 12), counterMat);
  tableLeg.position.set(0.1, 0.35, 0.75);
  group.add(tableLeg);

  for (const sx of [-0.55, 0.75]) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 14), stoolMat);
    stool.position.set(sx, 0.23, 0.75);
    group.add(stool);
  }
  return group;
}

function createMiniLounge(): THREE.Group {
  const group = new THREE.Group();
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });

  // Sofa seat & back
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.8), sofaMat);
  seat.position.set(0, 0.18, 0.4);
  group.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.18), sofaMat);
  back.position.set(0, 0.52, 0.72);
  group.add(back);

  for (const cx of [-0.48, 0.48]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.12), cushionMat);
    pillow.position.set(cx, 0.48, 0.56);
    pillow.rotation.x = -0.2;
    group.add(pillow);
  }

  // Low coffee table
  const coffeeTable = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.3, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xc69c6d, roughness: 0.5 }),
  );
  coffeeTable.position.set(0, 0.15, -0.55);
  group.add(coffeeTable);

  return group;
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
      opacity: 0.72,
    });
    const line = new THREE.Line(geo, mat);
    group.add(line);

    const dotGeo = new THREE.CircleGeometry(0.18, 16);
    const dotMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(room.accentColor),
      transparent: true,
      opacity: 0.85,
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

  // Outer dark-slate architectural plinth for strong contrast against light ground
  const plinthGeo = new THREE.BoxGeometry(width + 0.16, 0.14, depth + 0.16);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.25,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = 0.07;
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // Inner room floor: deep command slate for Hub, warm architectural stone-wood for specialist rooms
  const floorGeo = new THREE.BoxGeometry(width - 0.12, 0.08, depth - 0.12);
  const floorMat = new THREE.MeshStandardMaterial({
    color: room.isHub ? 0x1e293b : 0xe5dfd5,
    roughness: 0.72,
    metalness: 0.08,
    emissive: accentColor,
    emissiveIntensity: 0.03,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0.15;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Crisp colored border line
  const edgesGeo = new THREE.EdgesGeometry(plinthGeo);
  const borderMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.85,
  });
  const borderLine = new THREE.LineSegments(edgesGeo, borderMat);
  borderLine.position.y = 0.075;
  group.add(borderLine);

  // LED rim strip
  const rimGeo = new THREE.BoxGeometry(width + 0.2, 0.04, depth + 0.2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.45,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.02;
  group.add(rimMesh);

  // Status ring on floor
  const ringRadius = room.isHub ? 1.95 : 1.15;
  const statusRingGeo = new THREE.RingGeometry(ringRadius - 0.08, ringRadius, 40);
  const statusRingMat = new THREE.MeshBasicMaterial({
    color: STATUS_COLORS.idle,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const statusRing = new THREE.Mesh(statusRingGeo, statusRingMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.set(0, 0.2, room.isHub ? 0 : 0.25);
  group.add(statusRing);

  // Monitor screen material
  const monitorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  // Low frosted-glass partition walls on back (-Z) and left (-X) for specialist rooms
  if (!room.isHub) {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.36,
      roughness: 0.15,
      metalness: 0.1,
    });
    const ledCapMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.6,
    });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 1.05, 0.06), glassMat);
    backWall.position.set(0, 0.72, -depth / 2 + 0.12);
    backWall.castShadow = true;
    group.add(backWall);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.05, 0.08), ledCapMat);
    backCap.position.set(0, 1.26, -depth / 2 + 0.12);
    group.add(backCap);

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, depth * 0.65), glassMat);
    sideWall.position.set(-width / 2 + 0.12, 0.72, -depth * 0.15);
    sideWall.castShadow = true;
    group.add(sideWall);
  }

  // Sculpted humanoid character (placed in world space by OfficeCanvas for cross-room walking)
  const {
    avatarGroup,
    avatarHead,
    avatarTorso,
    avatarLeftArm,
    avatarRightArm,
    avatarLeftLeg,
    avatarRightLeg,
    avatarLeftKnee,
    avatarRightKnee,
  } = room.isHub
    ? createHumanPoAvatar(accentColor)
    : createSpecialistHumanAvatar(room.id, accentColor);

  const isHubAvatar = Boolean(room.isHub);
  let avatarHomePos: THREE.Vector3;
  let avatarHomeRotY: number;

  let hubCore: THREE.Mesh | undefined;
  let hubRingA: THREE.Mesh | undefined;
  let hubRingB: THREE.Mesh | undefined;
  let hubScreens: HubScreenDisplay[] | undefined;
  let specialistScreens: SpecialistScreenDisplay[] | undefined;

  if (room.isHub) {
    // 1. Tiered Titanium Dais with Brushed Aluminum Trim & Recessed Cyan LED Strip
    const daisMat = new THREE.MeshStandardMaterial({
      color: 0x182235,
      roughness: 0.48,
      metalness: 0.38,
    });
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.3,
      metalness: 0.78,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.38,
      metalness: 0.55,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x7c5333,
      roughness: 0.5,
      metalness: 0.08,
    });
    const glassDeskMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.12,
      metalness: 0.5,
    });
    const cyanLedMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
    });

    const dais = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.6, 0.1, 8),
      daisMat,
    );
    dais.position.set(0, 0.22, -0.15);
    dais.rotation.y = Math.PI / 8;
    dais.receiveShadow = true;
    dais.castShadow = true;
    group.add(dais);

    const daisLedRing = new THREE.Mesh(
      new THREE.RingGeometry(2.38, 2.45, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    daisLedRing.rotation.x = -Math.PI / 2;
    daisLedRing.position.set(0, 0.275, -0.15);
    group.add(daisLedRing);

    // 2. Low Tempered-Glass Balustrades on the 2 Rear Edges
    const balustradeGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.15,
    });
    const rearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.5, 0.72, 0.05),
      balustradeGlassMat,
    );
    rearGlass.position.set(0, 0.56, -depth / 2 + 0.14);
    group.add(rearGlass);

    const rearRail = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.4, 0.05, 0.08),
      aluminumMat,
    );
    rearRail.position.set(0, 0.94, -depth / 2 + 0.14);
    rearRail.castShadow = true;
    group.add(rearRail);

    const sideGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.72, depth * 0.62),
      balustradeGlassMat,
    );
    sideGlass.position.set(-width / 2 + 0.14, 0.56, -depth * 0.18);
    group.add(sideGlass);

    const sideRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, depth * 0.62),
      aluminumMat,
    );
    sideRail.position.set(-width / 2 + 0.14, 0.94, -depth * 0.18);
    sideRail.castShadow = true;
    group.add(sideRail);

    // 3. Curved Executive Command Console (3-segment arc desk + walnut inlay + dynamic CanvasTexture monitors)
    const consoleGroup = new THREE.Group();
    const screenKinds: Array<HubScreenDisplay['kind']> = ['waveform', 'radar', 'telemetry'];
    hubScreens = [];

    const arcSegments: Array<{ x: number; z: number; rotY: number; w: number }> = [
      { x: -1.18, z: -0.78, rotY: 0.48, w: 1.25 },
      { x: 0, z: -1.18, rotY: 0, w: 1.45 },
      { x: 1.18, z: -0.78, rotY: -0.48, w: 1.25 },
    ];

    for (let idx = 0; idx < arcSegments.length; idx++) {
      const seg = arcSegments[idx];
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(seg.w, 0.58, 0.52),
        darkMetalMat,
      );
      base.position.set(seg.x, 0.56, seg.z);
      base.rotation.y = seg.rotY;
      consoleGroup.add(base);

      const walnutTrim = new THREE.Mesh(
        new THREE.BoxGeometry(seg.w + 0.04, 0.05, 0.58),
        walnutMat,
      );
      walnutTrim.position.set(seg.x, 0.87, seg.z);
      walnutTrim.rotation.y = seg.rotY;
      consoleGroup.add(walnutTrim);

      const glassTop = new THREE.Mesh(
        new THREE.BoxGeometry(seg.w + 0.02, 0.025, 0.54),
        glassDeskMat,
      );
      glassTop.position.set(seg.x, 0.905, seg.z);
      glassTop.rotation.y = seg.rotY;
      consoleGroup.add(glassTop);

      // Thin-bezel curved telemetry monitor with dynamic CanvasTexture
      const monitorBezel = new THREE.Mesh(
        new THREE.BoxGeometry(seg.w * 0.82, 0.46, 0.035),
        darkMetalMat,
      );
      monitorBezel.position.set(seg.x, 1.22, seg.z - 0.12);
      monitorBezel.rotation.y = seg.rotY;
      consoleGroup.add(monitorBezel);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 144;
      const ctx = canvas.getContext('2d');
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      if (ctx) {
        hubScreens.push({
          canvas,
          ctx,
          texture,
          kind: screenKinds[idx],
        });
      }

      const screenMat = new THREE.MeshBasicMaterial({ map: texture });
      const monitorScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(seg.w * 0.76, 0.4),
        screenMat,
      );
      monitorScreen.position.set(seg.x, 1.22, seg.z - 0.1 + 0.008);
      monitorScreen.rotation.y = seg.rotY;
      consoleGroup.add(monitorScreen);

      const monitorStand = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.18, 0.06),
        aluminumMat,
      );
      monitorStand.position.set(seg.x, 0.98, seg.z - 0.14);
      monitorStand.rotation.y = seg.rotY;
      consoleGroup.add(monitorStand);
    }

    // Angled Touch Control Pad on right wing near PO
    const touchPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.025, 0.28),
      cyanLedMat,
    );
    touchPad.position.set(1.05, 0.93, -0.68);
    touchPad.rotation.set(0.18, -0.48, 0);
    consoleGroup.add(touchPad);

    enableShadows(consoleGroup);
    group.add(consoleGroup);

    // 4. Compact Precision Holo-Core Projector relocated to front-left dais corner (unobstructed screens!)
    const holoX = -1.55;
    const holoZ = 1.35;

    const projectorBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.44, 0.24, 16),
      darkMetalMat,
    );
    projectorBase.position.set(holoX, 0.39, holoZ);
    enableShadows(projectorBase);
    group.add(projectorBase);

    const emitterRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.035, 24),
      cyanLedMat,
    );
    emitterRing.position.set(holoX, 0.52, holoZ);
    group.add(emitterRing);

    const coreGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      wireframe: true,
    });
    hubCore = new THREE.Mesh(coreGeo, coreMat);
    hubCore.position.set(holoX, 1.28, holoZ);
    group.add(hubCore);

    const innerSeed = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.12, 0),
      cyanLedMat,
    );
    hubCore.add(innerSeed);

    hubRingA = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.012, 8, 56),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
      }),
    );
    hubRingA.position.set(holoX, 1.28, holoZ);
    hubRingA.rotation.x = Math.PI / 3;
    group.add(hubRingA);

    hubRingB = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.01, 8, 56),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.65,
      }),
    );
    hubRingB.position.set(holoX, 1.28, holoZ);
    hubRingB.rotation.y = Math.PI / 4;
    group.add(hubRingB);

    // Subtle corner plants for executive polish
    for (const px of [-2.15, 2.15]) {
      const hubPlant = createOfficePlant();
      hubPlant.position.set(px, 0.19, -2.1);
      enableShadows(hubPlant);
      group.add(hubPlant);
    }

    // PO Commander standing cleanly facing the 3-screen console
    avatarHomePos = new THREE.Vector3(
      room.position[0] + 0.45,
      0.21,
      room.position[2] + 1.18,
    );
    avatarHomeRotY = 0.28;
    avatarGroup.position.copy(avatarHomePos);
    avatarGroup.rotation.y = avatarHomeRotY;
  } else {
    // Specialist Workstation angled slightly 3/4 toward camera so we see face + monitors
    const stationGroup = new THREE.Group();
    stationGroup.position.set(-0.2, 0.19, 0);
    stationGroup.rotation.y = 0.28;

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xc69c6d,
      roughness: 0.55,
      metalness: 0.08,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.55,
    });
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.3,
    });

    // Executive desk (placed in front/side so character faces toward camera)
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.92), woodMat);
    deskTop.position.set(0, 0.76, 0.68);
    stationGroup.add(deskTop);

    for (const lx of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.78), metalMat);
      leg.position.set(lx, 0.36, 0.68);
      stationGroup.add(leg);
    }

    // Keyboard & mouse pad on desk
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.2), bezelMat);
    kb.position.set(0, 0.815, 0.52);
    stationGroup.add(kb);

    // Dual angled monitors with dynamic CanvasTexture displays
    specialistScreens = [];
    for (const mx of [-0.46, 0.46]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), metalMat);
      stand.position.set(mx, 0.9, 0.95);
      stationGroup.add(stand);

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.46, 0.04), bezelMat);
      bezel.position.set(mx, 1.08, 0.95);
      bezel.rotation.y = mx < 0 ? 0.16 : -0.16;
      stationGroup.add(bezel);

      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 108;
      const ctx = canvas.getContext('2d');
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      if (ctx) {
        specialistScreens.push({
          canvas,
          ctx,
          texture,
          side: mx < 0 ? 'left' : 'right',
        });
      }

      const screenMat = new THREE.MeshBasicMaterial({ map: texture });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.4, 0.015), screenMat);
      screen.position.set(mx, 1.08, 0.925);
      screen.rotation.y = mx < 0 ? 0.16 : -0.16;
      stationGroup.add(screen);
    }

    // Swivel office chair
    const chairGroup = createSwivelChair(metalMat);
    chairGroup.position.set(0, 0, -0.05);
    stationGroup.add(chairGroup);

    // Compute world home position & rotation for the seated character
    const stationRotY = 0.28;
    const localSeatX = 0;
    const localSeatZ = -0.05;
    const cosR = Math.cos(stationRotY);
    const sinR = Math.sin(stationRotY);
    avatarHomePos = new THREE.Vector3(
      room.position[0] - 0.2 + localSeatX * cosR + localSeatZ * sinR,
      0.21,
      room.position[2] - localSeatX * sinR + localSeatZ * cosR,
    );
    avatarHomeRotY = stationRotY;
    avatarGroup.position.copy(avatarHomePos);
    avatarGroup.rotation.y = avatarHomeRotY;

    enableShadows(stationGroup);
    group.add(stationGroup);

    // Role-specific furniture prop + office plant on the right/back corner
    const propGroup = createRoleProp(room.id, accentColor, monitorMat);
    propGroup.position.set(width * 0.34, 0.19, -depth * 0.24);
    enableShadows(propGroup);
    group.add(propGroup);

    const plant = createOfficePlant();
    plant.position.set(-width * 0.36, 0.19, depth * 0.3);
    enableShadows(plant);
    group.add(plant);
  }

  // Invisible raycast hitbox
  const hitGeo = new THREE.BoxGeometry(width + 0.2, 2.8, depth + 0.2);
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 1.4;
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
    avatarHomePos,
    avatarHomeRotY,
    isHubAvatar,
    avatarHead,
    avatarTorso,
    avatarLeftArm,
    avatarRightArm,
    avatarLeftLeg,
    avatarRightLeg,
    avatarLeftKnee,
    avatarRightKnee,
    hubCore,
    hubRingA,
    hubRingB,
    hubScreens,
    specialistScreens,
    accentColor,
    labelAnchor: new THREE.Vector3(
      room.position[0],
      room.isHub ? 2.55 : 2.25,
      room.position[2],
    ),
  };
}

function createSwivelChair(metalMat: THREE.Material): THREE.Group {
  const chair = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.15,
  });

  // Base stem & 5-star legs
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 10), metalMat);
  stem.position.y = 0.22;
  chair.add(stem);

  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.32), metalMat);
    leg.position.set(Math.sin(angle) * 0.16, 0.05, Math.cos(angle) * 0.16);
    leg.rotation.y = angle;
    chair.add(leg);
  }

  // Seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), fabricMat);
  seat.position.y = 0.42;
  chair.add(seat);

  // Backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.07), fabricMat);
  back.position.set(0, 0.7, -0.22);
  back.rotation.x = -0.12;
  chair.add(back);

  return chair;
}

function createOfficePlant(): THREE.Group {
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.32, 12),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
  );
  pot.position.y = 0.16;
  plant.add(pot);

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.65,
  });
  const bushA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), leafMat);
  bushA.position.set(0, 0.45, 0);
  plant.add(bushA);

  const bushB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), leafMat);
  bushB.position.set(0.1, 0.58, 0.06);
  plant.add(bushB);

  return plant;
}

function createRoleProp(
  roomId: RoomId,
  accentColor: THREE.Color,
  monitorMat: THREE.Material,
): THREE.Group {
  const prop = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.35,
  });

  if (roomId === 'backend' || roomId === 'qa-tester') {
    // Server / Test rack with glowing LEDs
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.58), darkMetal);
    rack.position.y = 0.725;
    prop.add(rack);

    for (let i = 0; i < 3; i++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.04), monitorMat);
      led.position.set(0, 0.45 + i * 0.36, 0.3);
      prop.add(led);
    }
  } else if (roomId === 'auditor') {
    // Security Vault Scanner Pillar
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.1, 8), darkMetal);
    base.position.y = 0.55;
    prop.add(base);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.9,
      }),
    );
    beacon.position.y = 1.32;
    prop.add(beacon);
  } else {
    // Whiteboard / Architecture display stand
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.08), darkMetal);
    stand.position.y = 0.625;
    prop.add(stand);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }),
    );
    board.position.set(0, 1.1, 0.04);
    prop.add(board);

    const chart = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.02), monitorMat);
    chart.position.set(0, 1.15, 0.07);
    prop.add(chart);
  }

  return prop;
}

function createHumanPoAvatar(accentColor: THREE.Color) {
  const avatarGroup = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c29b,
    roughness: 0.52,
    metalness: 0.03,
  });
  const blazerMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.14,
  });
  const innerShirtMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.62,
    metalness: 0.08,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.45,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.68,
  });
  const techCyanMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.75,
    roughness: 0.25,
  });

  const hipY = 0.7;

  // Slim-fit trousers & minimalist sneakers/dress shoes with light soles
  const createPoLeg = (lx: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(lx, hipY, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.062, 0.35, 12),
      pantsMat,
    );
    thigh.position.y = -0.175;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.35;
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.048, 0.31, 12),
      pantsMat,
    );
    shin.position.y = -0.155;
    kneePivot.add(shin);

    // Sleek shoe upper + light sole
    const shoeUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.065, 0.2),
      blazerMat,
    );
    shoeUpper.position.set(0, -0.315, 0.04);
    kneePivot.add(shoeUpper);

    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.025, 0.21),
      shoeSoleMat,
    );
    shoeSole.position.set(0, -0.355, 0.04);
    kneePivot.add(shoeSole);

    return { hipPivot, kneePivot };
  };

  const leftLeg = createPoLeg(-0.1);
  const rightLeg = createPoLeg(0.1);
  avatarGroup.add(leftLeg.hipPivot);
  avatarGroup.add(rightLeg.hipPivot);

  // Tailored Navy/Charcoal Blazer Torso (scaled for natural chest depth)
  const avatarTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.165, 0.54, 14),
    blazerMat,
  );
  avatarTorso.scale.set(1, 1, 0.72);
  avatarTorso.position.y = hipY + 0.28;
  avatarGroup.add(avatarTorso);

  // Belt & metallic buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.168, 0.045, 14),
    pantsMat,
  );
  belt.scale.set(1, 1, 0.74);
  belt.position.y = -0.24;
  avatarTorso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.03), frameMat);
  buckle.position.set(0, -0.24, 0.22);
  avatarTorso.add(buckle);

  // Inner minimalist tee/shirt V-front + tailored lapels
  const innerShirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.44, 0.04),
    innerShirtMat,
  );
  innerShirt.position.set(0, 0.03, 0.225);
  avatarTorso.add(innerShirt);

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.34, 0.045),
      blazerMat,
    );
    lapel.position.set(side * 0.075, 0.07, 0.235);
    lapel.rotation.z = side * -0.18;
    avatarTorso.add(lapel);
  }

  // Glowing cyan Tech Executive chest pin on left lapel
  const chestPin = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.025, 0),
    techCyanMat,
  );
  chestPin.position.set(0.085, 0.13, 0.265);
  avatarTorso.add(chestPin);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.06, 0.13, 12),
    skinMat,
  );
  neck.position.y = hipY + 0.59;
  avatarGroup.add(neck);

  // Realistic Oval Human Head + Layered Side-Part Hair + Thin Glasses + Earpiece
  const avatarHead = new THREE.Group();
  avatarHead.position.y = hipY + 0.76;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 20), skinMat);
  cranium.scale.set(0.9, 1.08, 0.95);
  avatarHead.add(cranium);

  // Ears
  for (const ex of [-0.142, 0.142]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.75);
    ear.position.set(ex, -0.01, -0.01);
    avatarHead.add(ear);
  }

  // Subtle nose bridge
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.048, 0.032), skinMat);
  nose.position.set(0, -0.015, 0.145);
  nose.rotation.x = -0.15;
  avatarHead.add(nose);

  // Expressive Eyes (sclera + iris) & Eyebrows
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const side of [-1, 1]) {
    const eyeX = side * 0.052;
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.014), scleraMat);
    sclera.position.set(eyeX, 0.02, 0.138);
    avatarHead.add(sclera);

    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.016), irisMat);
    iris.position.set(eyeX, 0.02, 0.14);
    avatarHead.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.014), hairMat);
    brow.position.set(eyeX, 0.046, 0.14);
    brow.rotation.z = side * -0.08;
    avatarHead.add(brow);
  }

  // Subtle mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.008, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xb97a57, roughness: 0.6 }),
  );
  mouth.position.set(0, -0.068, 0.138);
  avatarHead.add(mouth);

  // Thin-frame Tech Glasses (clear view of eyes!)
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.1,
    metalness: 0.4,
  });
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.034, 0.008), frameMat);
    rim.position.set(side * 0.054, 0.02, 0.156);
    avatarHead.add(rim);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.01), lensMat);
    lens.position.set(side * 0.054, 0.02, 0.157);
    avatarHead.add(lens);
  }
  const glassesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.006, 0.008), frameMat);
  glassesBridge.position.set(0, 0.024, 0.156);
  avatarHead.add(glassesBridge);

  // Multi-layered Side-Part / Undercut Hair
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.18), hairMat);
  hairBack.position.set(0, 0.075, -0.05);
  avatarHead.add(hairBack);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.24), hairMat);
  hairCrown.position.set(0.01, 0.145, -0.005);
  hairCrown.rotation.z = -0.08;
  avatarHead.add(hairCrown);

  const hairSweep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.16), hairMat);
  hairSweep.position.set(0.04, 0.145, 0.06);
  hairSweep.rotation.set(0.15, 0.18, -0.16);
  avatarHead.add(hairSweep);

  const hairSideFade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.12), hairMat);
  hairSideFade.position.set(-0.095, 0.12, 0.045);
  hairSideFade.rotation.z = 0.25;
  avatarHead.add(hairSideFade);

  // One-sided comms earpiece + slim mic boom on left ear
  const earpiece = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 12), frameMat);
  earpiece.rotation.z = Math.PI / 2;
  earpiece.position.set(-0.158, -0.005, -0.005);
  avatarHead.add(earpiece);

  const earLed = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), techCyanMat);
  earLed.position.set(-0.17, -0.005, -0.005);
  avatarHead.add(earLed);

  const micBoom = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.12), frameMat);
  micBoom.position.set(-0.145, -0.045, 0.055);
  micBoom.rotation.y = 0.28;
  avatarHead.add(micBoom);

  avatarGroup.add(avatarHead);

  // Tailored Blazer Arms + Smartwatch + Hologram Tablet in left hand
  const createPoArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.235, hipY + 0.48, 0);

    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.046, 0.26, 10),
      blazerMat,
    );
    upper.position.y = -0.13;
    armPivot.add(upper);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.036, 0.24, 10),
      blazerMat,
    );
    forearm.position.set(0, -0.27, 0.11);
    forearm.rotation.x = -Math.PI / 2.6;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), skinMat);
    hand.position.set(0, -0.31, 0.22);
    armPivot.add(hand);

    if (side === -1) {
      // Smartwatch with glowing cyan display
      const watch = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.022, 0.045),
        techCyanMat,
      );
      watch.position.set(0, -0.28, 0.17);
      armPivot.add(watch);

      // Thin Hologram Command Tablet held in left hand
      const tabletFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.014, 0.32),
        frameMat,
      );
      tabletFrame.position.set(0.04, -0.3, 0.33);
      tabletFrame.rotation.x = 0.35;
      armPivot.add(tabletFrame);

      const tabletScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.016, 0.28),
        techCyanMat,
      );
      tabletScreen.position.set(0.04, -0.295, 0.33);
      tabletScreen.rotation.x = 0.35;
      armPivot.add(tabletScreen);
    }

    return armPivot;
  };

  const avatarLeftArm = createPoArm(-1);
  const avatarRightArm = createPoArm(1);
  avatarGroup.add(avatarLeftArm);
  avatarGroup.add(avatarRightArm);

  enableShadows(avatarGroup);

  return {
    avatarGroup,
    avatarHead,
    avatarTorso,
    avatarLeftArm,
    avatarRightArm,
    avatarLeftLeg: leftLeg.hipPivot,
    avatarRightLeg: rightLeg.hipPivot,
    avatarLeftKnee: leftLeg.kneePivot,
    avatarRightKnee: rightLeg.kneePivot,
  };
}

interface SpecialistStyle {
  gender: 'male' | 'female';
  hairColor: number;
  hairStyle: 'ponytail' | 'swept' | 'bob' | 'natural' | 'long-wave' | 'buzz' | 'bun';
  glasses?: boolean;
  headset?: boolean;
  smartwatch?: boolean;
  headband?: boolean;
  darkOuterCoat?: boolean;
}

const SPECIALIST_STYLES: Record<Exclude<RoomId, 'second-brain'>, SpecialistStyle> = {
  ba: {
    gender: 'female',
    hairColor: 0x5c3a21,
    hairStyle: 'ponytail',
    glasses: true,
  },
  techlead: {
    gender: 'male',
    hairColor: 0x1c1917,
    hairStyle: 'swept',
    smartwatch: true,
  },
  research: {
    gender: 'female',
    hairColor: 0x292524,
    hairStyle: 'bob',
    headset: true,
  },
  backend: {
    gender: 'male',
    hairColor: 0x1e293b,
    hairStyle: 'natural',
    glasses: true,
  },
  frontend: {
    gender: 'female',
    hairColor: 0x3b2314,
    hairStyle: 'long-wave',
    headband: true,
  },
  auditor: {
    gender: 'male',
    hairColor: 0x0f172a,
    hairStyle: 'buzz',
    glasses: true,
    headset: true,
    darkOuterCoat: true,
  },
  'qa-tester': {
    gender: 'female',
    hairColor: 0x451a03,
    hairStyle: 'bun',
  },
};

function createSpecialistHumanAvatar(roomId: RoomId, accentColor: THREE.Color) {
  const style: SpecialistStyle =
    roomId === 'second-brain'
      ? SPECIALIST_STYLES.techlead
      : SPECIALIST_STYLES[roomId];

  const isFemale = style.gender === 'female';
  const avatarGroup = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0xf5cbb0 : 0xf1c29b,
    roughness: 0.52,
    metalness: 0.03,
  });
  const outerMat = new THREE.MeshStandardMaterial({
    color: style.darkOuterCoat ? 0x1e293b : accentColor,
    roughness: 0.52,
    metalness: 0.1,
  });
  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.42,
    metalness: 0.12,
  });
  const innerTopMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0x1e293b : 0x0f172a,
    roughness: 0.65,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.45,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: style.hairColor,
    roughness: 0.68,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.28,
  });

  const hipY = 0.62;

  // Articulated Legs (hip pivot -> thigh -> knee pivot -> shin + shoes)
  const createLeg = (lx: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(lx, hipY, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.064 : 0.07, isFemale ? 0.056 : 0.062, 0.32, 12),
      pantsMat,
    );
    thigh.position.y = -0.16;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.32;
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.054 : 0.06, isFemale ? 0.044 : 0.048, 0.28, 12),
      pantsMat,
    );
    shin.position.y = -0.14;
    kneePivot.add(shin);

    const shoeUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.055, 0.18),
      isFemale ? innerTopMat : pantsMat,
    );
    shoeUpper.position.set(0, -0.285, 0.035);
    kneePivot.add(shoeUpper);

    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.02, 0.19),
      shoeSoleMat,
    );
    shoeSole.position.set(0, -0.315, 0.035);
    kneePivot.add(shoeSole);

    return { hipPivot, kneePivot };
  };

  const legSpacing = isFemale ? 0.09 : 0.105;
  const leftLeg = createLeg(-legSpacing);
  const rightLeg = createLeg(legSpacing);
  avatarGroup.add(leftLeg.hipPivot);
  avatarGroup.add(rightLeg.hipPivot);

  // Sculpted Torso (natural chest depth, male vs female silhouette)
  const avatarTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFemale ? 0.175 : 0.2,
      isFemale ? 0.145 : 0.165,
      0.5,
      14,
    ),
    outerMat,
  );
  avatarTorso.scale.set(1, 1, 0.72);
  avatarTorso.position.y = hipY + 0.26;
  avatarGroup.add(avatarTorso);

  // Inner shirt/blouse front + collar/lapel detail
  const innerFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.38, 0.035),
    innerTopMat,
  );
  innerFront.position.set(0, 0.03, 0.21);
  avatarTorso.add(innerFront);

  if (style.darkOuterCoat) {
    // Auditor high-collar crimson accent trim
    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.09, 12),
      accentTrimMat,
    );
    highCollar.position.set(0, 0.26, 0);
    avatarTorso.add(highCollar);
  } else {
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.3, 0.04),
        outerMat,
      );
      lapel.position.set(side * 0.065, 0.06, 0.22);
      lapel.rotation.z = side * -0.16;
      avatarTorso.add(lapel);
    }
  }

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.054, 0.12, 12),
    skinMat,
  );
  neck.position.y = hipY + 0.55;
  avatarGroup.add(neck);

  // Realistic Oval Human Head
  const avatarHead = new THREE.Group();
  avatarHead.position.y = hipY + 0.71;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 18), skinMat);
  cranium.scale.set(0.9, 1.07, 0.94);
  avatarHead.add(cranium);

  // Ears
  for (const ex of [-0.135, 0.135]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
    ear.scale.set(0.55, 1.05, 0.75);
    ear.position.set(ex, -0.01, -0.01);
    avatarHead.add(ear);
  }

  // Nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.028), skinMat);
  nose.position.set(0, -0.015, 0.138);
  nose.rotation.x = -0.15;
  avatarHead.add(nose);

  // Eyes (sclera + iris) & eyebrows
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const side of [-1, 1]) {
    const eyeX = side * 0.048;
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.012), scleraMat);
    sclera.position.set(eyeX, 0.018, 0.132);
    avatarHead.add(sclera);

    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.014), irisMat);
    iris.position.set(eyeX, 0.018, 0.134);
    avatarHead.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.008, 0.012), hairMat);
    brow.position.set(eyeX, 0.042, 0.134);
    brow.rotation.z = side * -0.06;
    avatarHead.add(brow);
  }

  // Mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.008, 0.01),
    new THREE.MeshStandardMaterial({ color: isFemale ? 0xc9736b : 0xb97a57, roughness: 0.55 }),
  );
  mouth.position.set(0, -0.062, 0.132);
  avatarHead.add(mouth);

  // Optional Thin Glasses
  if (style.glasses) {
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
    });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.007), frameMat);
      rim.position.set(side * 0.05, 0.018, 0.148);
      avatarHead.add(rim);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.009), lensMat);
      lens.position.set(side * 0.05, 0.018, 0.149);
      avatarHead.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.005, 0.007), frameMat);
    bridge.position.set(0, 0.022, 0.148);
    avatarHead.add(bridge);
  }

  // Optional Headset / Security Earpiece
  if (style.headset) {
    for (const ex of [-0.15, 0.15]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 12), frameMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(ex, 0.01, 0);
      avatarHead.add(cup);
    }
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.012, 8, 20, Math.PI),
      frameMat,
    );
    band.position.y = 0.02;
    avatarHead.add(band);
  }

  // Hairstyles by role & gender
  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.23), hairMat);
  hairCrown.position.set(0, 0.135, -0.01);
  avatarHead.add(hairCrown);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.15), hairMat);
  hairBack.position.set(0, 0.055, -0.065);
  avatarHead.add(hairBack);

  if (style.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.26, 10), hairMat);
    tail.position.set(0, -0.02, -0.175);
    tail.rotation.x = 0.35;
    avatarHead.add(tail);
  } else if (style.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), hairMat);
    bun.position.set(0, 0.155, -0.11);
    avatarHead.add(bun);
  } else if (style.hairStyle === 'bob') {
    for (const side of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.16), hairMat);
      sideLock.position.set(side * 0.12, -0.01, -0.01);
      avatarHead.add(sideLock);
    }
  } else if (style.hairStyle === 'long-wave') {
    for (const side of [-1, 1]) {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.15), hairMat);
      wave.position.set(side * 0.125, -0.06, -0.025);
      avatarHead.add(wave);
    }
    const backLong = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.08), hairMat);
    backLong.position.set(0, -0.08, -0.11);
    avatarHead.add(backLong);
  } else if (style.hairStyle === 'swept') {
    const sweep = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.15), hairMat);
    sweep.position.set(0.03, 0.145, 0.045);
    sweep.rotation.set(0.15, 0.15, -0.12);
    avatarHead.add(sweep);
  } else if (style.hairStyle === 'natural') {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.1), hairMat);
    fringe.position.set(0, 0.125, 0.08);
    fringe.rotation.x = 0.25;
    avatarHead.add(fringe);
  }

  if (style.headband) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.152, 0.014, 8, 20, Math.PI),
      accentTrimMat,
    );
    band.position.set(0, 0.04, 0.03);
    band.rotation.x = -0.25;
    avatarHead.add(band);
  }

  avatarGroup.add(avatarHead);

  // Articulated Arms
  const armOffset = isFemale ? 0.205 : 0.23;
  const createArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * armOffset, hipY + 0.44, 0);

    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.044 : 0.05, isFemale ? 0.038 : 0.044, 0.24, 10),
      outerMat,
    );
    upper.position.y = -0.12;
    armPivot.add(upper);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.036 : 0.042, isFemale ? 0.03 : 0.035, 0.22, 10),
      skinMat,
    );
    forearm.position.set(0, -0.24, 0.1);
    forearm.rotation.x = -Math.PI / 2.6;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), skinMat);
    hand.position.set(0, -0.28, 0.2);
    armPivot.add(hand);

    if (side === -1 && style.smartwatch) {
      const watch = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.018, 0.04),
        accentTrimMat,
      );
      watch.position.set(0, -0.25, 0.15);
      armPivot.add(watch);
    }

    return armPivot;
  };

  const avatarLeftArm = createArm(-1);
  const avatarRightArm = createArm(1);
  avatarGroup.add(avatarLeftArm);
  avatarGroup.add(avatarRightArm);

  enableShadows(avatarGroup);

  return {
    avatarGroup,
    avatarHead,
    avatarTorso,
    avatarLeftArm,
    avatarRightArm,
    avatarLeftLeg: leftLeg.hipPivot,
    avatarRightLeg: rightLeg.hipPivot,
    avatarLeftKnee: leftLeg.kneePivot,
    avatarRightKnee: rightLeg.kneePivot,
  };
}

export function lerpAngle(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

export function animateCharacterWalk(rig: RoomRig, walkPhase: number): void {
  const swing = Math.sin(walkPhase);
  // Alternating leg & arm swing
  rig.avatarLeftLeg.rotation.x = swing * 0.55;
  rig.avatarRightLeg.rotation.x = -swing * 0.55;
  rig.avatarLeftKnee.rotation.x = Math.max(0.08, -swing * 0.45);
  rig.avatarRightKnee.rotation.x = Math.max(0.08, swing * 0.45);

  rig.avatarLeftArm.rotation.x = -swing * 0.5;
  rig.avatarRightArm.rotation.x = swing * 0.5;
  rig.avatarTorso.rotation.x = 0.08;
  rig.avatarHead.rotation.y = 0;
  rig.avatarHead.rotation.z = 0;
  // Subtle stride bob
  rig.avatarGroup.position.y = rig.avatarHomePos.y + Math.abs(Math.cos(walkPhase)) * 0.05;
}

export function animateCharacterDeliver(rig: RoomRig, elapsedSec: number): void {
  // Standing upright facing target & raising right arm in handoff gesture
  rig.avatarLeftLeg.rotation.x = 0;
  rig.avatarRightLeg.rotation.x = 0;
  rig.avatarLeftKnee.rotation.x = 0;
  rig.avatarRightKnee.rotation.x = 0;

  rig.avatarTorso.rotation.x = 0.05;
  rig.avatarLeftArm.rotation.x = -0.15;
  rig.avatarRightArm.rotation.x = -0.95 + Math.sin(elapsedSec * 7) * 0.15;
  rig.avatarHead.rotation.y = Math.sin(elapsedSec * 4) * 0.1;
  rig.avatarHead.rotation.z = 0;
  rig.avatarGroup.position.y = rig.avatarHomePos.y;
}

export function animateRoomRig(
  rig: RoomRig,
  state: RoomState,
  elapsedSec: number,
  isSelected: boolean,
  isAtHome = true,
): void {
  const status = state.status;
  const statusHex = STATUS_COLORS[status];
  rig.statusRingMat.color.setHex(statusHex);

  if (status !== 'error') {
    rig.floorMat.emissive.copy(rig.accentColor);
    rig.rimMat.color.copy(rig.accentColor);
    rig.rimMat.emissive.copy(rig.accentColor);
  }

  // Hub core animation (precision wireframe holo-core + orbital rings)
  if (rig.hubCore && rig.hubRingA && rig.hubRingB) {
    const coreSpeed = status === 'working' ? 1.8 : status === 'error' ? 2.6 : 0.65;
    rig.hubCore.rotation.y = elapsedSec * coreSpeed;
    rig.hubCore.rotation.x = Math.sin(elapsedSec * 0.7) * 0.25;
    rig.hubCore.position.y = 1.28 + Math.sin(elapsedSec * 2.1) * 0.05;
    rig.hubRingA.rotation.z = elapsedSec * (coreSpeed * 0.7);
    rig.hubRingB.rotation.x = elapsedSec * (coreSpeed * 0.5);

    const coreMat = rig.hubCore.material as THREE.MeshStandardMaterial;
    if (status === 'error') {
      coreMat.color.setHex(STATUS_COLORS.error);
      coreMat.emissive.setHex(STATUS_COLORS.error);
    } else {
      coreMat.color.setHex(0x38bdf8);
      coreMat.emissive.setHex(0x0ea5e9);
    }
  }

  if (status === 'working') {
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 6);
    rig.floorMat.emissiveIntensity = 0.08 + pulse * 0.08;
    rig.rimMat.opacity = 0.55 + pulse * 0.35;
    rig.monitorMat.emissiveIntensity = 0.8 + pulse * 0.45;
    rig.statusRingMat.opacity = 0.7 + pulse * 0.25;
    rig.statusRing.scale.setScalar(1 + pulse * 0.06);

    if (isAtHome) {
      rig.avatarTorso.rotation.x = 0.1;
      rig.avatarLeftArm.rotation.x = -0.55 + Math.sin(elapsedSec * 14) * 0.22;
      rig.avatarRightArm.rotation.x = -0.55 + Math.cos(elapsedSec * 14) * 0.22;
      rig.avatarHead.rotation.y = Math.sin(elapsedSec * 2.5) * 0.16;
      rig.avatarHead.rotation.z = 0;
    }
  } else if (status === 'waiting') {
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.2);
    rig.floorMat.emissiveIntensity = 0.05 + pulse * 0.05;
    rig.rimMat.opacity = 0.4 + pulse * 0.25;
    rig.monitorMat.emissiveIntensity = 0.55 + pulse * 0.2;
    rig.statusRingMat.opacity = 0.55 + pulse * 0.3;
    rig.statusRing.scale.setScalar(1 + pulse * 0.04);

    if (isAtHome) {
      rig.avatarTorso.rotation.x = 0;
      rig.avatarLeftArm.rotation.x = -0.2;
      rig.avatarRightArm.rotation.x = -0.2;
      rig.avatarHead.rotation.y = Math.sin(elapsedSec * 1.6) * 0.32;
      rig.avatarHead.rotation.z = Math.sin(elapsedSec * 1.2) * 0.06;
    }
  } else if (status === 'error') {
    const strobe = Math.sin(elapsedSec * 14) > 0 ? 1 : 0.2;
    rig.floorMat.emissive.setHex(STATUS_COLORS.error);
    rig.floorMat.emissiveIntensity = 0.16 * strobe;
    rig.rimMat.color.setHex(STATUS_COLORS.error);
    rig.rimMat.emissive.setHex(STATUS_COLORS.error);
    rig.rimMat.opacity = 0.45 + strobe * 0.5;
    rig.monitorMat.emissiveIntensity = 0.4 + strobe * 0.8;
    rig.statusRingMat.opacity = 0.45 + strobe * 0.55;
    rig.statusRing.scale.setScalar(1.04 + strobe * 0.05);

    if (isAtHome) {
      rig.avatarTorso.rotation.x = -0.05;
      rig.avatarLeftArm.rotation.x = -1.65 + Math.sin(elapsedSec * 10) * 0.2;
      rig.avatarRightArm.rotation.x = -1.65 - Math.sin(elapsedSec * 10) * 0.2;
      rig.avatarHead.rotation.z = Math.sin(elapsedSec * 16) * 0.12;
    }
  } else {
    rig.floorMat.emissiveIntensity = isSelected ? 0.08 : 0.02;
    rig.rimMat.opacity = isSelected ? 0.75 : 0.35;
    rig.monitorMat.emissiveIntensity = isSelected ? 0.75 : 0.45;
    rig.statusRingMat.opacity = isSelected ? 0.8 : 0.4;
    rig.statusRing.scale.setScalar(1);

    if (isAtHome) {
      rig.avatarTorso.rotation.x = Math.sin(elapsedSec * 1.6) * 0.02;
      rig.avatarLeftArm.rotation.x = -0.18;
      rig.avatarRightArm.rotation.x = -0.18;
      rig.avatarHead.rotation.y = Math.sin(elapsedSec * 0.7) * 0.1;
      rig.avatarHead.rotation.z = 0;
    }
  }

  if (isAtHome) {
    const hipAngle = rig.isHubAvatar ? 0 : -Math.PI / 2.25;
    const kneeAngle = rig.isHubAvatar ? 0 : Math.PI / 2.25;
    rig.avatarLeftLeg.rotation.x = hipAngle;
    rig.avatarRightLeg.rotation.x = hipAngle;
    rig.avatarLeftKnee.rotation.x = kneeAngle;
    rig.avatarRightKnee.rotation.x = kneeAngle;
  }

  const borderMat = rig.borderLine.material as THREE.LineBasicMaterial;
  borderMat.opacity = isSelected ? 1 : status === 'idle' ? 0.6 : 0.95;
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

export function updateHubScreens(
  rig: RoomRig,
  status: AgentStatus,
  elapsedSec: number,
): void {
  if (!rig.hubScreens || rig.hubScreens.length === 0) return;

  const accentHex =
    status === 'error'
      ? '#ef4444'
      : status === 'waiting'
        ? '#f59e0b'
        : '#38bdf8';

  for (const scr of rig.hubScreens) {
    const { ctx, canvas, kind } = scr;
    const w = canvas.width;
    const h = canvas.height;

    // Deep HUD screen background
    ctx.fillStyle = '#071124';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let gx = 32; gx < w; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 28; gy < h; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    if (kind === 'waveform') {
      // Header bar
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 11px monospace';
      ctx.fillText('NET // SIGNAL STREAM', 10, 16);

      // Animated dual-harmonic waveform
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = 8; x <= w - 8; x += 4) {
        const norm = (x - 8) / (w - 16);
        const amp = status === 'working' ? 24 : 14;
        const y =
          h * 0.52 +
          Math.sin(norm * 10 + elapsedSec * 4.5) * amp +
          Math.cos(norm * 18 - elapsedSec * 2.8) * (amp * 0.35);
        if (x === 8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Secondary purple trace
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 8; x <= w - 8; x += 4) {
        const norm = (x - 8) / (w - 16);
        const y = h * 0.56 + Math.sin(norm * 8 - elapsedSec * 3.2) * 14;
        if (x === 8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Bottom status bars
      for (let i = 0; i < 6; i++) {
        const barW = 24 + Math.sin(elapsedSec * 3 + i * 1.4) * 12;
        ctx.fillStyle = i % 2 === 0 ? accentHex : '#10b981';
        ctx.fillRect(10 + i * 40, h - 18, Math.max(8, barW), 7);
      }
    } else if (kind === 'radar') {
      const cx = w * 0.34;
      const cy = h * 0.54;
      const maxR = 44;

      // Concentric radar circles
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.2;
      for (const r of [16, 30, maxR]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rotating sweep line
      const angle = elapsedSec * (status === 'working' ? 3.2 : 1.6);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
      ctx.stroke();

      // 7 team node blips
      const nodeColors = ['#a855f7', '#f59e0b', '#06b6d4', '#10b981', '#ec4899', '#ef4444', '#84cc16'];
      for (let i = 0; i < 7; i++) {
        const na = (i * Math.PI * 2) / 7 + 0.3;
        const nr = 24 + (i % 2) * 12;
        ctx.fillStyle = nodeColors[i];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(na) * nr, cy + Math.sin(na) * nr, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right-side status banner
      const statusText =
        status === 'working'
          ? 'ORCHESTRATING'
          : status === 'waiting'
            ? 'WAITING'
            : status === 'error'
              ? 'ERROR ALERT'
              : 'STANDBY';

      ctx.fillStyle = accentHex;
      ctx.font = 'bold 12px monospace';
      ctx.fillText('SECOND BRAIN', w * 0.56, 32);

      ctx.fillStyle = status === 'error' ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.16)';
      ctx.fillRect(w * 0.56, 44, 102, 24);
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 11px monospace';
      ctx.fillText(statusText, w * 0.58, 60);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText('7 ROOMS ONLINE', w * 0.56, 88);
      ctx.fillText('SYNC: ACTIVE', w * 0.56, 106);
    } else {
      // Telemetry bar chart + scrolling mini logs
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 11px monospace';
      ctx.fillText('TELEMETRY // OPS', 10, 16);

      for (let i = 0; i < 7; i++) {
        const bh = 18 + Math.abs(Math.sin(elapsedSec * 2.8 + i * 0.9)) * 46;
        ctx.fillStyle = i === 5 && status === 'error' ? '#ef4444' : accentHex;
        ctx.fillRect(14 + i * 16, 90 - bh, 10, bh);
      }

      // Scrolling mini log lines on right half
      const logs = [
        '> hook: PreToolUse',
        '> route: backend',
        '> ws: broadcast ok',
        '> gate: tsc pass',
        '> sync: 60fps',
      ];
      const offset = Math.floor(elapsedSec * 2) % logs.length;
      ctx.font = '10px monospace';
      for (let i = 0; i < 4; i++) {
        const line = logs[(i + offset) % logs.length];
        ctx.fillStyle = i === 0 ? '#34d399' : '#cbd5e1';
        ctx.fillText(line, 136, 38 + i * 20);
      }
    }

    scr.texture.needsUpdate = true;
  }
}

export function updateSpecialistScreens(
  rig: RoomRig,
  status: AgentStatus,
  accentColorHex: string,
  elapsedSec: number,
): void {
  if (!rig.specialistScreens || rig.specialistScreens.length === 0) return;

  const statusColor =
    status === 'error'
      ? '#ef4444'
      : status === 'waiting'
        ? '#f59e0b'
        : status === 'working'
          ? accentColorHex
          : '#64748b';

  const speed = status === 'working' ? 4.2 : status === 'error' ? 6.0 : 1.2;

  for (const scr of rig.specialistScreens) {
    const { ctx, canvas, side } = scr;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#071020';
    ctx.fillRect(0, 0, w, h);

    // Subtle header bar
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(10, 8, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (side === 'left') {
      // Scrolling code / spec / terminal lines
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('TERMINAL // LIVE', 18, 11);

      const lineWidths = [0.72, 0.54, 0.84, 0.42, 0.68, 0.78];
      const scrollStep = Math.floor(elapsedSec * speed * 0.8);
      for (let i = 0; i < 6; i++) {
        const y = 26 + i * 13;
        const barFrac = lineWidths[(i + scrollStep) % lineWidths.length];
        ctx.fillStyle = i % 3 === 0 ? accentColorHex : 'rgba(203, 213, 225, 0.55)';
        ctx.fillRect(12, y, (w - 28) * barFrac, 5);
      }

      // Blinking cursor
      if (Math.sin(elapsedSec * 6) > 0) {
        ctx.fillStyle = statusColor;
        ctx.fillRect(12, h - 14, 7, 7);
      }
    } else {
      // Dynamic telemetry bars + status badge
      const statusLabel =
        status === 'working'
          ? 'ACTIVE'
          : status === 'waiting'
            ? 'WAITING'
            : status === 'error'
              ? 'ERROR'
              : 'STANDBY';

      ctx.fillStyle = statusColor;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(statusLabel, 18, 11);

      // Animated equalizer / progress bars
      for (let i = 0; i < 6; i++) {
        const bh = 12 + Math.abs(Math.sin(elapsedSec * speed + i * 0.85)) * 42;
        ctx.fillStyle = i === 4 && status === 'error' ? '#ef4444' : statusColor;
        ctx.fillRect(14 + i * 18, 76 - bh, 11, bh);
      }

      // Mini progress ring on right
      const cx = w - 34;
      const cy = 54;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();

      const arcStart = elapsedSec * speed * 0.7;
      ctx.strokeStyle = statusColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, arcStart, arcStart + Math.PI * 1.2);
      ctx.stroke();
    }

    scr.texture.needsUpdate = true;
  }
}
