import * as THREE from "three";

import type { GardenMap, MapPoint } from "./garden-map";

type ScenePoint = [number, number];
type RaisedOutline = { points: ScenePoint[]; height: number };

const GROUND = 0.08;
const WATER = 0.12;
const ROAD = 0.17;
const MATERIALS = {
  plinth: "#b09a78",
  rim: "#d7c8a7",
  ground: "#d4c4a0",
  garden: "#aab590",
  estate: "#cbb995",
  lane: "#ede0bd",
  laneEdge: "#c5b58f",
  court: "#d7ccae",
  stone: "#b0ae98",
  timber: "#7e4d39",
  beam: "#8f593f",
  plaster: "#e0cba8",
  darkTile: "#334742",
  roof: "#465752",
  quietTile: "#81816d",
  bank: "#698a77",
  water: "#749e9b",
  railing: "#a39b82",
};

function matte(color: string) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
}

export function toScenePoint(point: MapPoint): ScenePoint {
  return [(point[0] - 550) * 0.065, (point[1] - 725) * 0.065];
}

function bounds(points: readonly ScenePoint[]) {
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

function contains(point: ScenePoint, polygon: readonly ScenePoint[]): boolean {
  const [x, z] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distanceToSegment([x, z]: ScenePoint, [ax, az]: ScenePoint, [bx, bz]: ScenePoint) {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz;
  const ratio = length > 0 ? THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / length, 0, 1) : 0;
  return Math.hypot(x - ax - ratio * dx, z - az - ratio * dz);
}

function distanceToLine(point: ScenePoint, points: readonly ScenePoint[]) {
  let distance = Infinity;
  for (let i = 1; i < points.length; i++) {
    distance = Math.min(distance, distanceToSegment(point, points[i - 1], points[i]));
  }
  return distance;
}

function shapePath<T extends THREE.Path>(shape: T, points: readonly ScenePoint[]): T {
  points.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  return shape;
}

function polygonMesh(
  parent: THREE.Group,
  points: readonly ScenePoint[],
  height: number,
  material: THREE.Material,
  holes: readonly ScenePoint[][] = [],
) {
  const shape = shapePath(new THREE.Shape(), points);
  shape.holes = holes.map((hole) => shapePath(new THREE.Path(), hole));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = height;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRibbon(
  parent: THREE.Group,
  points: readonly ScenePoint[],
  width: number,
  height: number,
  material: THREE.Material,
) {
  const positions: number[] = [];
  const indices: number[] = [];
  points.forEach(([x, z], i) => {
    const before = points[Math.max(i - 1, 0)];
    const after = points[Math.min(i + 1, points.length - 1)];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
    const sideX = ((after[1] - before[1]) / length) * width * 0.5;
    const sideZ = ((before[0] - after[0]) / length) * width * 0.5;
    positions.push(x + sideX, height, z + sideZ, x - sideX, height, z - sideZ);
    if (i > 0) {
      const start = 2 * (i - 1);
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function shapeCenter(points: readonly ScenePoint[]): ScenePoint {
  const extent = bounds(points);
  return [(extent.minX + extent.maxX) / 2, (extent.minZ + extent.maxZ) / 2];
}

function scaleOutline(points: readonly ScenePoint[], center: ScenePoint, factor: number): ScenePoint[] {
  return points.map(([x, z]) => [
    center[0] + (x - center[0]) * factor,
    center[1] + (z - center[1]) * factor,
  ]);
}

function addHill(
  parent: THREE.Group,
  points: ScenePoint[],
  colors: readonly THREE.Material[],
  rocky: boolean,
): RaisedOutline[] {
  const center = shapeCenter(points);
  const extent = bounds(points);
  const height = Math.min(rocky ? 1.05 : 1.58, Math.sqrt((extent.maxX - extent.minX) * (extent.maxZ - extent.minZ)) * 0.19);
  const scales = [1, 0.86, 0.66, 0.41, 0.19];
  const rises = [0, 0.32, 0.65, 0.88, 1];
  const contours = scales.map((scale, i) => ({
    points: scaleOutline(points, center, scale),
    height: GROUND + rises[i] * height,
  }));

  for (let i = 1; i < contours.length; i++) {
    const outer = contours[i - 1];
    const inner = contours[i];
    const position: number[] = [];
    for (let j = 0; j < points.length; j++) {
      const next = (j + 1) % points.length;
      const a = [outer.points[j][0], outer.height, outer.points[j][1]];
      const b = [outer.points[next][0], outer.height, outer.points[next][1]];
      const c = [inner.points[next][0], inner.height, inner.points[next][1]];
      const d = [inner.points[j][0], inner.height, inner.points[j][1]];
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.computeVertexNormals();
    const slope = new THREE.Mesh(geometry, colors[i - 1]);
    slope.receiveShadow = true;
    slope.castShadow = true;
    parent.add(slope);
  }
  const top = contours[contours.length - 1];
  polygonMesh(parent, top.points, top.height, colors[colors.length - 1]);
  return contours;
}

function terrainHeight(point: ScenePoint, contours: readonly RaisedOutline[]) {
  let height = GROUND;
  for (const contour of contours) {
    if (contour.height > height && contains(point, contour.points)) height = contour.height;
  }
  return height;
}

function addRoof(
  parent: THREE.Group,
  width: number,
  depth: number,
  eaveHeight: number,
  rise: number,
  tile: THREE.Material,
  edge: THREE.Material,
) {
  // Wider eaves and raised corner tiles give the roof its curved silhouette.
  const profiles = [
    { width: width * 0.61, depth: depth * 0.65, height: 0, corner: rise * 0.2 },
    { width: width * 0.52, depth: depth * 0.48, height: rise * 0.22, corner: rise * 0.05 },
    { width: width * 0.42, depth: depth * 0.25, height: rise * 0.62, corner: 0 },
    { width: width * 0.31, depth: 0.025, height: rise, corner: rise * 0.05 },
  ];
  const rings = profiles.map((profile) => [
    [-profile.width, profile.height + profile.corner, -profile.depth],
    [0, profile.height, -profile.depth],
    [profile.width, profile.height + profile.corner, -profile.depth],
    [profile.width, profile.height, 0],
    [profile.width, profile.height + profile.corner, profile.depth],
    [0, profile.height, profile.depth],
    [-profile.width, profile.height + profile.corner, profile.depth],
    [-profile.width, profile.height, 0],
  ]);
  const roofPositions: number[] = [];
  for (let ring = 1; ring < rings.length; ring++) {
    const lower = rings[ring - 1];
    const upper = rings[ring];
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      roofPositions.push(...lower[i], ...upper[i], ...lower[j], ...lower[j], ...upper[i], ...upper[j]);
    }
  }
  roofPositions.push(...rings[3][0], ...rings[3][4], ...rings[3][2], ...rings[3][0], ...rings[3][6], ...rings[3][4]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(roofPositions, 3));
  geometry.computeVertexNormals();
  const roof = new THREE.Mesh(geometry, tile);
  roof.position.y = eaveHeight;
  roof.castShadow = true;
  roof.receiveShadow = true;
  parent.add(roof);

  const edgePositions: number[] = [];
  rings[0].forEach((point, i) => edgePositions.push(...point, ...rings[0][(i + 1) % rings[0].length]));
  for (const corner of [0, 2, 4, 6]) {
    for (let ring = 1; ring < rings.length; ring++) {
      edgePositions.push(...rings[ring - 1][corner], ...rings[ring][corner]);
    }
  }
  edgePositions.push(...rings[3][0], ...rings[3][2]);
  for (const side of [-1, 1]) {
    for (const fraction of [-0.68, -0.44, -0.22, 0, 0.22, 0.44, 0.68]) {
      for (let ring = 1; ring < profiles.length; ring++) {
        const before = profiles[ring - 1];
        const after = profiles[ring];
        edgePositions.push(
          fraction * before.width, before.height + 0.012, side * (before.depth + 0.012),
          fraction * after.width, after.height + 0.012, side * (after.depth + 0.012),
        );
      }
    }
  }
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
  const tiles = new THREE.LineSegments(edgeGeometry, edge);
  tiles.position.y = eaveHeight;
  parent.add(tiles);
}

function footprintFrame(points: readonly ScenePoint[]) {
  let angle = 0;
  if (points.length === 4) {
    const one = Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]);
    const two = Math.hypot(points[2][0] - points[1][0], points[2][1] - points[1][1]);
    const axis = one >= two ? 0 : 1;
    angle = Math.atan2(points[axis + 1][1] - points[axis][1], points[axis + 1][0] - points[axis][0]);
  }
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const projected: ScenePoint[] = points.map(([x, z]) => [x * cosine + z * sine, -x * sine + z * cosine]);
  const extent = bounds(projected);
  const [x, z] = shapeCenter(projected);
  return {
    center: [x * cosine - z * sine, x * sine + z * cosine] as ScenePoint,
    width: extent.maxX - extent.minX,
    depth: extent.maxZ - extent.minZ,
    angle: -angle,
  };
}

function addPavilion(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  colors: ReturnType<typeof createBuildingMaterials>,
  footprint: { center: ScenePoint; width: number; depth: number; angle?: number; elevation?: number },
  heightScale = 1,
  restrained = false,
) {
  const { center, width, depth, angle = 0, elevation = 0 } = footprint;
  const building = new THREE.Group();
  building.position.set(center[0], elevation, center[1]);
  building.rotation.y = angle;
  parent.add(building);

  const body = THREE.MathUtils.clamp(Math.min(width, depth) * 0.32, 0.48, 1.75) * heightScale;
  const base = 0.18 + body * 0.15;
  const full = base + body;
  box(building, geometry, colors.stone, width * 1.1, base, depth * 1.12, 0, GROUND + base / 2, 0);
  box(building, geometry, restrained ? colors.stone : colors.plaster, width * 0.90, body, depth * 0.89, 0, GROUND + base + body / 2, 0);
  box(building, geometry, restrained ? colors.stone : colors.beam, width * 1.03, body * 0.13, depth * 1.04, 0, GROUND + full - body * 0.06, 0);

  if (!restrained) {
    const columnWidth = THREE.MathUtils.clamp(width * 0.034, 0.08, 0.17);
    for (const side of [-1, 1]) {
      const z = depth * 0.467 * side;
      for (const column of [-0.47, -0.23, 0, 0.23, 0.47]) {
        box(building, geometry, colors.timber, columnWidth, body, columnWidth, width * column, GROUND + base + body / 2, z);
      }
      for (const bay of [-0.345, -0.115, 0.115, 0.345]) {
        box(building, geometry, colors.beam, width * 0.145, body * 0.51, 0.044, width * bay, GROUND + base + body * 0.61, z);
      }
    }
    box(building, geometry, colors.stone, width * 0.4, base * 0.49, depth * 0.22, 0, GROUND + base * 0.245, depth * 0.58);
  }

  const roofRise = THREE.MathUtils.clamp(Math.min(width, depth) * 0.26, 0.32, 1.32) * heightScale;
  addRoof(building, width, depth, GROUND + full + body * 0.03, roofRise, restrained ? colors.quietRoof : colors.roof, colors.edges);
  return building;
}

function createBuildingMaterials() {
  const tile = (color: string) => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  return {
    stone: matte(MATERIALS.stone),
    plaster: matte(MATERIALS.plaster),
    timber: matte(MATERIALS.timber),
    beam: matte(MATERIALS.beam),
    roof: tile(MATERIALS.roof),
    quietRoof: tile(MATERIALS.quietTile),
    edges: new THREE.LineBasicMaterial({ color: MATERIALS.darkTile, transparent: true, opacity: 0.66 }),
    court: matte(MATERIALS.court),
    border: matte("#bdb193"),
  };
}

function addLongWall(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  cap: THREE.Material,
  [ax, az]: ScenePoint,
  [bx, bz]: ScenePoint,
  height: number,
) {
  const midpointX = (ax + bx) / 2;
  const midpointZ = (az + bz) / 2;
  const length = Math.hypot(bx - ax, bz - az);
  const rotation = -Math.atan2(bz - az, bx - ax);
  const skin = box(parent, geometry, material, length, height, 0.17, midpointX, GROUND + height / 2, midpointZ);
  skin.rotation.y = rotation;
  const top = box(parent, geometry, cap, length + 0.035, 0.075, 0.23, midpointX, GROUND + height + 0.02, midpointZ);
  top.rotation.y = rotation;
}

function addCourtyard(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  colors: ReturnType<typeof createBuildingMaterials>,
  frame: ReturnType<typeof footprintFrame>,
  factor = 1,
) {
  const courtyard = new THREE.Group();
  courtyard.position.set(frame.center[0], 0, frame.center[1]);
  courtyard.rotation.y = frame.angle;
  parent.add(courtyard);
  const halfW = frame.width * 0.47;
  const halfD = frame.depth * 0.47;
  const width = halfW * 2;
  const depth = halfD * 2;
  box(courtyard, geometry, colors.court, width, 0.045, depth, 0, GROUND, 0);
  for (const x of [-halfW, halfW]) {
    addLongWall(courtyard, geometry, colors.border, colors.quietRoof, [x, -halfD], [x, halfD], 0.56);
  }
  addLongWall(courtyard, geometry, colors.border, colors.quietRoof, [-halfW, -halfD], [halfW, -halfD], 0.56);
  addLongWall(courtyard, geometry, colors.border, colors.quietRoof, [-halfW, halfD], [-width * 0.12, halfD], 0.56);
  addLongWall(courtyard, geometry, colors.border, colors.quietRoof, [width * 0.12, halfD], [halfW, halfD], 0.56);
  addPavilion(courtyard, geometry, colors, {
    center: [0, -depth * 0.22],
    width: width * 0.66,
    depth: depth * 0.38,
  }, factor);

  if (width > 4.2 && depth > 5.1) {
    for (const side of [-1, 1]) {
      addPavilion(courtyard, geometry, colors, {
        center: [side * width * 0.30, depth * 0.18],
        width: depth * 0.38,
        depth: width * 0.22,
        angle: Math.PI / 2,
      }, 0.68);
    }
  }
  return courtyard;
}

function addBridge(
  parent: THREE.Group,
  geometry: THREE.BoxGeometry,
  materials: { stone: THREE.Material; railing: THREE.Material },
  from: ScenePoint,
  to: ScenePoint,
  major: boolean,
) {
  const bridge = new THREE.Group();
  bridge.position.set((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2);
  bridge.rotation.y = -Math.atan2(to[1] - from[1], to[0] - from[0]);
  parent.add(bridge);

  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const width = major ? 0.94 : 0.52;
  const rise = major ? 0.37 : 0.22;
  const heightAt = (position: number) => ROAD + 0.04 + Math.sin(Math.PI * position) * rise;
  const profile = new THREE.Shape();
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const x = (t - 0.5) * length;
    if (i === 0) profile.moveTo(x, heightAt(t));
    else profile.lineTo(x, heightAt(t));
  }
  for (let i = 6; i >= 0; i--) {
    const t = i / 6;
    profile.lineTo((t - 0.5) * length, heightAt(t) - 0.15);
  }
  profile.closePath();
  const deckGeometry = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false });
  deckGeometry.translate(0, 0, -width / 2);
  const deck = new THREE.Mesh(deckGeometry, materials.stone);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  for (const side of [-1, 1]) {
    const z = width * 0.45 * side;
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      box(bridge, geometry, materials.railing, 0.085, 0.25, 0.085, length * (t - 0.5), heightAt(t) + 0.12, z);
    }
    for (let i = 1; i < 5; i++) {
      const a = i / 6;
      const b = (i + 1) / 6;
      const rail = box(bridge, geometry, materials.railing, length / 6 + 0.02, 0.055, 0.055,
        length * ((a + b) / 2 - 0.5), (heightAt(a) + heightAt(b)) / 2 + 0.23, z);
      rail.rotation.z = Math.atan2(heightAt(b) - heightAt(a), length / 6);
    }
  }
}

function addWaterLines(parent: THREE.Group, outlines: readonly { points: ScenePoint[]; holes: ScenePoint[][] }[]) {
  const lines: number[] = [];
  for (const { points, holes } of outlines) {
    const extent = bounds(points);
    for (let z = extent.minZ + 0.56; z < extent.maxZ; z += 0.98) {
      for (let x = extent.minX + 0.45; x < extent.maxX; x += 0.96) {
        const offsetX = x + Math.sin(z * 11.4 + x * 2.8) * 0.31;
        const sample: ScenePoint = [offsetX, z];
        const end: ScenePoint = [offsetX + 0.33, z + 0.025];
        const isWater = (point: ScenePoint) => contains(point, points) && !holes.some((hole) => contains(point, hole));
        if (isWater(sample) && isWater(end)) {
          lines.push(sample[0], WATER + 0.006, sample[1], end[0], WATER + 0.006, end[1]);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  parent.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: "#d4e0c9",
    transparent: true,
    opacity: 0.36,
  })));
}

function addVegetation(
  parent: THREE.Group,
  garden: ScenePoint[],
  occupied: readonly ScenePoint[][],
  water: readonly ScenePoint[][],
  paths: readonly ScenePoint[][],
  contours: readonly RaisedOutline[],
) {
  const extent = bounds(garden);
  let seed = 19721;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const treePositions: { point: ScenePoint; size: number; bamboo: boolean }[] = [];
  const canPlant = (point: ScenePoint) => contains(point, garden)
    && !occupied.some((outline) => contains(point, outline) || distanceToLine(point, [...outline, outline[0]]) < 0.29)
    && !water.some((outline) => contains(point, outline) || distanceToLine(point, [...outline, outline[0]]) < 0.38)
    && !paths.some((path) => distanceToLine(point, path) < 0.56);

  const grove = toScenePoint([359, 925]);
  for (let i = 0; i < 50; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 1.7 + random() * 2.7;
    const point: ScenePoint = [grove[0] + Math.cos(angle) * radius, grove[1] + Math.sin(angle) * radius];
    if (canPlant(point) && !treePositions.some((tree) => Math.hypot(tree.point[0] - point[0], tree.point[1] - point[1]) < 0.40)) {
      treePositions.push({ point, size: 0.61 + random() * 0.42, bamboo: true });
    }
  }
  for (let z = extent.minZ + 0.8; z < extent.maxZ; z += 1.22) {
    for (let x = extent.minX + 0.8; x < extent.maxX; x += 1.22) {
      const point: ScenePoint = [x + (random() - 0.5) * 0.92, z + (random() - 0.5) * 0.92];
      if (random() < 0.64 && canPlant(point) && !treePositions.some((tree) => Math.hypot(tree.point[0] - point[0], tree.point[1] - point[1]) < 0.72)) {
        treePositions.push({ point, size: 0.50 + random() * 0.58, bamboo: false });
      }
    }
  }

  const bark = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 5), matte("#77624c"), treePositions.length);
  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), matte("#ffffff"), treePositions.length * 2);
  const tree = new THREE.Object3D();
  const greens = ["#5d744d", "#71835a", "#7b8c59", "#8f985d", "#576a56", "#687b66"];
  treePositions.forEach(({ point, size, bamboo }, i) => {
    const [x, z] = point;
    const height = terrainHeight(point, contours);
    const trunk = size * (bamboo ? 1.39 : 0.84);
    tree.position.set(x, height + trunk * 0.5, z);
    tree.scale.set(bamboo ? 0.52 : size, trunk, bamboo ? 0.52 : size);
    tree.rotation.set(0, 0, 0);
    tree.updateMatrix();
    bark.setMatrixAt(i, tree.matrix);
    for (let layer = 0; layer < 2; layer++) {
      tree.position.set(x + layer * size * 0.23, height + trunk + size * (layer ? 0.49 : 0.25), z - layer * size * 0.20);
      const spread = size * (bamboo ? 0.29 : 0.63) * (layer ? 0.74 : 1);
      tree.scale.set(spread, size * (bamboo ? 0.68 : 0.60) * (layer ? 0.74 : 1), spread);
      tree.rotation.set(0, random() * Math.PI, bamboo ? -0.18 : 0);
      tree.updateMatrix();
      const index = i * 2 + layer;
      canopy.setMatrixAt(index, tree.matrix);
      canopy.setColorAt(index, new THREE.Color(greens[Math.floor(random() * greens.length)]));
    }
  });
  bark.castShadow = true;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  parent.add(bark, canopy);
}

function addEstateOverview(
  parent: THREE.Group,
  boxGeometry: THREE.BoxGeometry,
  building: ReturnType<typeof createBuildingMaterials>,
) {
  // Block massing at the footprints visible along the two estate axes on the source map.
  const axes = [
    { x: 385, halls: [[2340, 85, 30], [1984, 62, 31], [1726, 114, 61], [1453, 111, 69], [1252, 79, 43]] },
    { x: 1025, halls: [[2338, 86, 40], [2062, 58, 31], [1899, 127, 60], [1736, 96, 46], [1407, 133, 49]] },
  ];
  const paving = matte("#e4d4b1");
  for (const { x, halls } of axes) {
    const axisPoint = toScenePoint([x, 1760]);
    box(parent, boxGeometry, paving, 3.1, 0.025, 76, axisPoint[0], 0.12, axisPoint[1]);
    for (const [y, width, depth] of halls) {
      const center = toScenePoint([x, y]);
      addPavilion(parent, boxGeometry, building, { center, width: width * 0.065, depth: depth * 0.065 }, 0.72, true);
      for (const side of [-1, 1]) {
        if (y < 2250) {
          const offset = toScenePoint([x + side * (width * 0.5 + 44), y + 29]);
          addPavilion(parent, boxGeometry, building, {
            center: offset, width: 2.8, depth: 1.67, angle: Math.PI / 2,
          }, 0.65, true);
        }
      }
    }
  }
  const blocks: [MapPoint, number, number][] = [
    [[190, 1427], 92, 66], [[384, 1081], 72, 66], [[605, 1369], 105, 84],
    [[585, 1741], 126, 95], [[226, 1792], 73, 58], [[839, 1654], 105, 91],
    [[1040, 841], 84, 65], [[1227, 1529], 101, 65], [[1246, 1842], 88, 68],
  ];
  for (const [point, width, depth] of blocks) {
    addPavilion(parent, boxGeometry, building, { center: toScenePoint(point), width: width * 0.065, depth: depth * 0.065 }, 0.68, true);
  }
}

function instanceBoxes(scene: THREE.Group, geometry: THREE.BoxGeometry) {
  // Preserve the selectable courtyard roots while batching repeated beams, columns and paving.
  const groups = new Map<THREE.Object3D, Map<THREE.Material, THREE.Mesh[]>>();
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object.geometry !== geometry || Array.isArray(object.material)) return;
    let parent = object.parent;
    while (parent && parent !== scene && !parent.userData.placeId) parent = parent.parent;
    if (!parent) return;
    const batches = groups.get(parent) ?? new Map<THREE.Material, THREE.Mesh[]>();
    const meshes = batches.get(object.material) ?? [];
    meshes.push(object);
    batches.set(object.material, meshes);
    groups.set(parent, batches);
  });

  const localMatrix = new THREE.Matrix4();
  for (const [parent, batches] of groups) {
    const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    for (const [material, meshes] of batches) {
      if (meshes.length < 2) continue;
      const instances = new THREE.InstancedMesh(geometry, material, meshes.length);
      meshes.forEach((mesh, i) => {
        instances.setMatrixAt(i, localMatrix.multiplyMatrices(inverse, mesh.matrixWorld));
        mesh.removeFromParent();
      });
      instances.castShadow = true;
      instances.receiveShadow = true;
      parent.add(instances);
    }
  }
}

export function buildGardenModel(data: GardenMap): THREE.Group {
  const scene = new THREE.Group();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const regionShapes = data.regions.map((region) => ({ ...region, outline: region.points.map(toScenePoint) }));
  const estateBounds = bounds(regionShapes.flatMap((region) => region.outline));
  const estateWidth = estateBounds.maxX - estateBounds.minX;
  const estateDepth = estateBounds.maxZ - estateBounds.minZ;
  const baseX = (estateBounds.minX + estateBounds.maxX) / 2;
  const baseZ = (estateBounds.minZ + estateBounds.maxZ) / 2;
  box(scene, unitBox, matte(MATERIALS.plinth), estateWidth + 5.4, 0.82, estateDepth + 5.4, baseX, -1.04, baseZ);
  box(scene, unitBox, matte(MATERIALS.rim), estateWidth + 5.9, 0.34, estateDepth + 5.9, baseX, -0.56, baseZ);
  box(scene, unitBox, matte(MATERIALS.ground), estateWidth + 4.5, 0.42, estateDepth + 4.5, baseX, -0.21, baseZ);

  const estateMaterial = matte(MATERIALS.estate);
  const gardenMaterial = matte(MATERIALS.garden);
  const garden = regionShapes.find((region) => region.name.includes("大观园"));
  for (const region of regionShapes) {
    if (region !== garden) polygonMesh(scene, region.outline, 0.035, estateMaterial);
  }
  if (garden) polygonMesh(scene, garden.outline, GROUND, gardenMaterial);

  const lakeMaterials = {
    edge: matte(MATERIALS.bank),
    surface: new THREE.MeshStandardMaterial({ color: MATERIALS.water, roughness: 0.48, metalness: 0.08 }),
  };
  const waters = data.gardenGeometry.water.map((item) => ({
    points: item.points.map(toScenePoint),
    holes: (item.holes ?? []).map((hole) => hole.map(toScenePoint)),
  }));
  for (const { points, holes } of waters) {
    polygonMesh(scene, scaleOutline(points, shapeCenter(points), 1.025), WATER - 0.012, lakeMaterials.edge, holes);
    polygonMesh(scene, points, WATER, lakeMaterials.surface, holes);
  }
  addWaterLines(scene, waters);

  const slopeMaterials = (colors: string[]) => colors.map((color) => new THREE.MeshStandardMaterial({
    color, roughness: 0.95, flatShading: true, side: THREE.DoubleSide,
  }));
  const grass = slopeMaterials(["#a0aa7d", "#a5af82", "#afba8d", "#b6bf94"]);
  const rock = slopeMaterials(["#a49d82", "#ada58f", "#b7b09d", "#c1b7a0"]);
  const terrain = data.gardenGeometry.hills.flatMap((item) => {
    const rocky = item.name.includes("假山");
    return addHill(scene, item.points.map(toScenePoint), rocky ? rock : grass, rocky);
  });

  const lane = matte(MATERIALS.lane);
  const laneEdge = matte(MATERIALS.laneEdge);
  const paths = data.gardenGeometry.paths.map((item) => item.points.map(toScenePoint));
  for (const points of paths) {
    addRibbon(scene, points, 0.62, ROAD - 0.014, laneEdge);
    addRibbon(scene, points, 0.48, ROAD, lane);
  }
  addRibbon(scene, [toScenePoint([85, 2370]), toScenePoint([1326, 2370])], 1.75, ROAD, lane);

  const bridges = { stone: matte(MATERIALS.stone), railing: matte(MATERIALS.railing) };
  for (const bridge of data.gardenGeometry.bridges) {
    const points = bridge.points.map(toScenePoint);
    addBridge(scene, unitBox, bridges, points[0], points[points.length - 1], bridge.id === "qinfang-sluice-bridge");
  }

  const building = createBuildingMaterials();
  const footprints = data.gardenGeometry.footprints.map((item) => ({ ...item, outline: item.points.map(toScenePoint) }));
  const featured: Record<string, string> = {
    "daguan-hall": "daguan-tower",
    "hengwu-yard": "hengwu",
    "xiaoxiang-yard": "xiaoxiang",
    "yihong-yard": "yihong",
  };
  for (const footprint of footprints) {
    const frame = footprintFrame(footprint.outline);
    if (footprint.id === "daguan-hall-compound") {
      polygonMesh(scene, footprint.outline, ROAD - 0.008, building.court);
      const mainPavilions: [MapPoint, number, number, number][] = [
        [[549, 520], 4.8, 3.1, 1.22], [[549, 452], 3.4, 2.6, 0.87],
        [[461, 513], 3.4, 1.7, 0.71], [[632, 513], 3.4, 1.7, 0.71],
        [[461, 568], 4.1, 1.7, 0.73], [[632, 568], 4.1, 1.7, 0.73],
      ];
      for (const [point, width, depth, scale] of mainPavilions) {
        addPavilion(scene, unitBox, building, { center: toScenePoint(point), width, depth, angle: width >= 4.7 || depth >= 2.6 ? 0 : Math.PI / 2 }, scale);
      }
      for (const [a, b] of [
        [[447, 413], [647, 413]], [[447, 413], [447, 657]], [[647, 413], [647, 657]],
      ] as [MapPoint, MapPoint][]) {
        addLongWall(scene, unitBox, building.border, building.quietRoof, toScenePoint(a), toScenePoint(b), 0.69);
      }
    } else if (["hengwu-yard", "longcui-hermitage", "yihong-yard"].includes(footprint.id)) {
      const courtyard = addCourtyard(scene, unitBox, building, frame);
      if (featured[footprint.id]) courtyard.userData.placeId = featured[footprint.id];
    } else {
      const scale = footprint.id === "daguan-hall" ? 1.25 : 0.83;
      const elevation = footprint.id === "tubi-villa" ? terrainHeight(frame.center, terrain) - GROUND : 0;
      const buildingFootprint = { ...frame, width: frame.width * 0.78, depth: frame.depth * 0.74, elevation };
      const pavilion = addPavilion(scene, unitBox, building, buildingFootprint, scale);
      if (featured[footprint.id]) pavilion.userData.placeId = featured[footprint.id];
    }
  }

  addEstateOverview(scene, unitBox, building);
  if (garden) {
    addVegetation(scene, garden.outline, footprints.map((item) => item.outline), waters.map((item) => item.points), paths, terrain);
  }
  instanceBoxes(scene, unitBox);
  return scene;
}
