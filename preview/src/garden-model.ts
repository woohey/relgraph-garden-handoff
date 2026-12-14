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
  ground: "#c9bfac",
  garden: "#919d73",
  estate: "#d0c4ae",
  lane: "#e0d7c7",
  laneEdge: "#c5b58f",
  court: "#c5bbab",
  stone: "#afa99e",
  timber: "#753728",
  beam: "#93513b",
  plaster: "#e7dcca",
  darkTile: "#292d36",
  roof: "#505661",
  quietTile: "#85827b",
  bank: "#606e61",
  water: "#395d63",
  railing: "#873f2e",
};

function matte(color: string) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.89 });
  if (
    [
      MATERIALS.stone,
      MATERIALS.timber,
      MATERIALS.beam,
      "#e7dcc5",
      "#a59b89",
      MATERIALS.court,
      MATERIALS.lane,
    ].includes(color)
  ) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 patina;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvec4 pat=vec4(transformed,1.);\n#ifdef USE_INSTANCING\npat=instanceMatrix*pat;\n#endif\npatina=(modelMatrix*pat).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 patina;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nfloat grit=fract(sin(dot(floor(patina*136.),vec3(17.7,83.1,7.2)))*1276.4);diffuseColor.rgb*=.924+.082*grit+.037*sin(patina.x*12.+sin(patina.y*33.)+patina.z*8.)-.095*(1.-smoothstep(.1,.34,patina.y));",
        );
    };
  }
  return mat;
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
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distanceToSegment(
  [x, z]: ScenePoint,
  [ax, az]: ScenePoint,
  [bx, bz]: ScenePoint,
) {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz;
  const ratio =
    length > 0
      ? THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / length, 0, 1)
      : 0;
  return Math.hypot(x - ax - ratio * dx, z - az - ratio * dz);
}

function distanceToLine(point: ScenePoint, points: readonly ScenePoint[]) {
  let distance = Infinity;
  for (let i = 1; i < points.length; i++) {
    distance = Math.min(
      distance,
      distanceToSegment(point, points[i - 1], points[i]),
    );
  }
  return distance;
}

function shapePath<T extends THREE.Path>(
  shape: T,
  points: readonly ScenePoint[],
): T {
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
      indices.push(
        start,
        start + 1,
        start + 2,
        start + 1,
        start + 3,
        start + 2,
      );
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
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

function scaleOutline(
  points: readonly ScenePoint[],
  center: ScenePoint,
  factor: number,
): ScenePoint[] {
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
  const height = Math.min(
    rocky ? 1.05 : 1.58,
    Math.sqrt((extent.maxX - extent.minX) * (extent.maxZ - extent.minZ)) * 0.19,
  );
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
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(position, 3),
    );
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
    if (contour.height > height && contains(point, contour.points))
      height = contour.height;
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
    {
      width: width * 0.52,
      depth: depth * 0.48,
      height: rise * 0.22,
      corner: rise * 0.05,
    },
    {
      width: width * 0.42,
      depth: depth * 0.25,
      height: rise * 0.62,
      corner: 0,
    },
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
      roofPositions.push(
        ...lower[i],
        ...upper[i],
        ...lower[j],
        ...lower[j],
        ...upper[i],
        ...upper[j],
      );
    }
  }
  roofPositions.push(
    ...rings[3][0],
    ...rings[3][4],
    ...rings[3][2],
    ...rings[3][0],
    ...rings[3][6],
    ...rings[3][4],
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(roofPositions, 3),
  );
  geometry.computeVertexNormals();
  const roof = new THREE.Mesh(geometry, tile);
  roof.position.y = eaveHeight;
  roof.castShadow = true;
  roof.receiveShadow = true;
  parent.add(roof);

  const edgePositions: number[] = [];
  const caps: number[] = [];
  for (const sign of [-1, 1])
    for (const layer of [0, 1])
      for (let i = 0; i < 48; i++) {
        const pt = (j: number, y: number) => {
          const u = j / 24 - 1;
          return [
            u * profiles[0].width,
            profiles[0].corner * Math.abs(u) - layer * 0.021 + y,
            sign * (profiles[0].depth + 0.012 - layer * 0.01),
          ];
        };
        caps.push(
          ...pt(i, 0),
          ...pt(i, -0.016),
          ...pt(i + 1, -0.016),
          ...pt(i, 0),
          ...pt(i + 1, -0.016),
          ...pt(i + 1, 0),
        );
      }
  const lip = new THREE.BufferGeometry();
  lip.setAttribute("position", new THREE.Float32BufferAttribute(caps, 3));
  lip.computeVertexNormals();
  const fascia = new THREE.Mesh(
    lip,
    new THREE.MeshStandardMaterial({
      color: "#383b40",
      side: THREE.DoubleSide,
    }),
  );
  fascia.position.y = eaveHeight;
  fascia.castShadow = fascia.receiveShadow = true;
  parent.add(fascia);
  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.02, width * 0.635, 8),
    tile,
  );
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = eaveHeight + rise + 0.012;
  ridge.castShadow = true;
  parent.add(ridge);
  const ribs: number[] = [];
  for (const sign of [-1, 1])
    for (let j = -12; j <= 12; j++)
      for (let k = 0; k < 3; k++) {
        const pt = (i: number, dx: number) => {
          const p = profiles[i],
            u = j / 13;
          return [
            u * p.width + dx,
            p.height + p.corner * Math.abs(u) + 0.006 + (dx === 0 ? 0.009 : 0),
            sign * p.depth,
          ];
        };
        for (const d of [-0.009, 0.009])
          ribs.push(
            ...pt(k, d),
            ...pt(k, 0),
            ...pt(k + 1, 0),
            ...pt(k, d),
            ...pt(k + 1, 0),
            ...pt(k + 1, d),
          );
      }
  const channels = new THREE.BufferGeometry();
  channels.setAttribute("position", new THREE.Float32BufferAttribute(ribs, 3));
  channels.computeVertexNormals();
  const rolls = new THREE.Mesh(channels, tile);
  rolls.position.y = eaveHeight;
  rolls.receiveShadow = true;
  parent.add(rolls);
  rings[0].forEach((point, i) =>
    edgePositions.push(...point, ...rings[0][(i + 1) % rings[0].length]),
  );
  for (const corner of [0, 2, 4, 6]) {
    for (let ring = 1; ring < rings.length; ring++) {
      edgePositions.push(...rings[ring - 1][corner], ...rings[ring][corner]);
    }
  }
  edgePositions.push(...rings[3][0], ...rings[3][2]);
  for (const side of [-1, 1]) {
    for (const fraction of Array.from(
      { length: 25 },
      (_, i) => (i - 12) / 13,
    )) {
      for (let ring = 1; ring < profiles.length; ring++) {
        const before = profiles[ring - 1];
        const after = profiles[ring];
        edgePositions.push(
          fraction * before.width,
          before.height + 0.012,
          side * (before.depth + 0.012),
          fraction * after.width,
          after.height + 0.012,
          side * (after.depth + 0.012),
        );
      }
    }
  }
  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(edgePositions, 3),
  );
  const tiles = new THREE.LineSegments(edgeGeometry, edge);
  tiles.position.y = eaveHeight;
  parent.add(tiles);
}

function footprintFrame(points: readonly ScenePoint[]) {
  let angle = 0;
  if (points.length === 4) {
    const one = Math.hypot(
      points[1][0] - points[0][0],
      points[1][1] - points[0][1],
    );
    const two = Math.hypot(
      points[2][0] - points[1][0],
      points[2][1] - points[1][1],
    );
    const axis = one >= two ? 0 : 1;
    angle = Math.atan2(
      points[axis + 1][1] - points[axis][1],
      points[axis + 1][0] - points[axis][0],
    );
  }
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const projected: ScenePoint[] = points.map(([x, z]) => [
    x * cosine + z * sine,
    -x * sine + z * cosine,
  ]);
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
  footprint: {
    center: ScenePoint;
    width: number;
    depth: number;
    angle?: number;
    elevation?: number;
  },
  heightScale = 1,
  restrained = false,
) {
  const { center, width, depth, angle = 0, elevation = 0 } = footprint;
  const building = new THREE.Group();
  building.position.set(center[0], elevation, center[1]);
  building.rotation.y = angle;
  parent.add(building);

  const body =
    THREE.MathUtils.clamp(Math.min(width, depth) * 0.32, 0.48, 1.75) *
    heightScale;
  const base = 0.18 + body * 0.15;
  const full = base + body;
  box(
    building,
    geometry,
    colors.stone,
    width * 1.1,
    base,
    depth * 1.12,
    0,
    GROUND + base / 2,
    0,
  );
  box(
    building,
    geometry,
    restrained ? colors.stone : colors.plaster,
    width * 0.9,
    body,
    depth * 0.89,
    0,
    GROUND + base + body / 2,
    0,
  );
  box(
    building,
    geometry,
    restrained ? colors.stone : colors.beam,
    width * 1.03,
    body * 0.13,
    depth * 1.04,
    0,
    GROUND + full - body * 0.06,
    0,
  );

  if (!restrained) {
    const columnWidth = THREE.MathUtils.clamp(width * 0.034, 0.08, 0.17);
    for (const side of [-1, 1]) {
      const z = depth * 0.467 * side;
      for (const column of [-0.47, -0.23, 0, 0.23, 0.47]) {
        box(
          building,
          geometry,
          colors.timber,
          columnWidth,
          body,
          columnWidth,
          width * column,
          GROUND + base + body / 2,
          z,
        );
      }
      for (const bay of [-0.345, -0.115, 0.115, 0.345]) {
        box(
          building,
          geometry,
          colors.beam,
          width * 0.145,
          body * 0.51,
          0.044,
          width * bay,
          GROUND + base + body * 0.61,
          z,
        );
      }
    }
    box(
      building,
      geometry,
      colors.stone,
      width * 0.4,
      base * 0.49,
      depth * 0.22,
      0,
      GROUND + base * 0.245,
      depth * 0.58,
    );
  }

  const roofRise =
    THREE.MathUtils.clamp(Math.min(width, depth) * 0.26, 0.32, 1.32) *
    heightScale;
  addRoof(
    building,
    width,
    depth,
    GROUND + full + body * 0.03,
    roofRise,
    restrained ? colors.quietRoof : colors.roof,
    colors.edges,
  );
  return building;
}

function createBuildingMaterials() {
  const tile = (color: string) =>
    new THREE.MeshStandardMaterial({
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
    edges: new THREE.LineBasicMaterial({
      color: MATERIALS.darkTile,
      transparent: true,
      opacity: 0.66,
    }),
    court: matte(MATERIALS.court),
    border: matte("#dbd1bf"),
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
  const skin = box(
    parent,
    geometry,
    material,
    length,
    height,
    0.17,
    midpointX,
    GROUND + height / 2,
    midpointZ,
  );
  skin.rotation.y = rotation;
  const top = box(
    parent,
    geometry,
    cap,
    length + 0.035,
    0.075,
    0.23,
    midpointX,
    GROUND + height + 0.02,
    midpointZ,
  );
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
    addLongWall(
      courtyard,
      geometry,
      colors.border,
      colors.quietRoof,
      [x, -halfD],
      [x, halfD],
      0.56,
    );
  }
  addLongWall(
    courtyard,
    geometry,
    colors.border,
    colors.quietRoof,
    [-halfW, -halfD],
    [halfW, -halfD],
    0.56,
  );
  addLongWall(
    courtyard,
    geometry,
    colors.border,
    colors.quietRoof,
    [-halfW, halfD],
    [-width * 0.12, halfD],
    0.56,
  );
  addLongWall(
    courtyard,
    geometry,
    colors.border,
    colors.quietRoof,
    [width * 0.12, halfD],
    [halfW, halfD],
    0.56,
  );
  addPavilion(
    courtyard,
    geometry,
    colors,
    {
      center: [0, -depth * 0.22],
      width: width * 0.66,
      depth: depth * 0.38,
    },
    factor,
  );

  if (width > 4.2 && depth > 5.1) {
    for (const side of [-1, 1]) {
      addPavilion(
        courtyard,
        geometry,
        colors,
        {
          center: [side * width * 0.3, depth * 0.18],
          width: depth * 0.38,
          depth: width * 0.22,
          angle: Math.PI / 2,
        },
        0.68,
      );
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
  const rise = major ? 0.52 : 0.31;
  const heightAt = (position: number) =>
    ROAD + 0.04 + Math.sin(Math.PI * position) * rise;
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
  const deckGeometry = new THREE.ExtrudeGeometry(profile, {
    depth: width,
    bevelEnabled: false,
  });
  deckGeometry.translate(0, 0, -width / 2);
  const deck = new THREE.Mesh(deckGeometry, materials.stone);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  for (const side of [-1, 1]) {
    const z = width * 0.45 * side;
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      box(
        bridge,
        geometry,
        materials.railing,
        0.085,
        0.25,
        0.085,
        length * (t - 0.5),
        heightAt(t) + 0.12,
        z,
      );
    }
    for (let i = 1; i < 5; i++) {
      const a = i / 6;
      const b = (i + 1) / 6;
      const rail = box(
        bridge,
        geometry,
        materials.railing,
        length / 6 + 0.02,
        0.055,
        0.055,
        length * ((a + b) / 2 - 0.5),
        (heightAt(a) + heightAt(b)) / 2 + 0.23,
        z,
      );
      rail.rotation.z = Math.atan2(heightAt(b) - heightAt(a), length / 6);
    }
  }
}

function addWaterLines(
  parent: THREE.Group,
  outlines: readonly { points: ScenePoint[]; holes: ScenePoint[][] }[],
) {
  const lines: number[] = [];
  for (const { points, holes } of outlines) {
    const extent = bounds(points);
    for (let z = extent.minZ + 0.56; z < extent.maxZ; z += 0.98) {
      for (let x = extent.minX + 0.45; x < extent.maxX; x += 0.96) {
        const offsetX = x + Math.sin(z * 11.4 + x * 2.8) * 0.31;
        const sample: ScenePoint = [offsetX, z];
        const end: ScenePoint = [offsetX + 0.33, z + 0.025];
        const isWater = (point: ScenePoint) =>
          contains(point, points) &&
          !holes.some((hole) => contains(point, hole));
        if (isWater(sample) && isWater(end)) {
          lines.push(
            sample[0],
            WATER + 0.006,
            sample[1],
            end[0],
            WATER + 0.006,
            end[1],
          );
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  parent.add(
    new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: "#d4e0c9",
        transparent: true,
        opacity: 0.17,
      }),
    ),
  );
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
  const treePositions: { point: ScenePoint; size: number; bamboo: boolean }[] =
    [];
  const canPlant = (point: ScenePoint) =>
    Math.hypot(point[0] + 11.08, point[1] - 12.42) > 4.95 &&
    contains(point, garden) &&
    !occupied.some(
      (outline) =>
        contains(point, outline) ||
        distanceToLine(point, [...outline, outline[0]]) < 0.29,
    ) &&
    !water.some(
      (outline) =>
        contains(point, outline) ||
        distanceToLine(point, [...outline, outline[0]]) < 0.38,
    ) &&
    !paths.some((path) => distanceToLine(point, path) < 0.56);

  const grove = toScenePoint([359, 925]);
  for (let i = 0; i < 50; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 1.7 + random() * 2.7;
    const point: ScenePoint = [
      grove[0] + Math.cos(angle) * radius,
      grove[1] + Math.sin(angle) * radius,
    ];
    if (
      canPlant(point) &&
      !treePositions.some(
        (tree) =>
          Math.hypot(tree.point[0] - point[0], tree.point[1] - point[1]) < 0.4,
      )
    ) {
      treePositions.push({ point, size: 0.61 + random() * 0.42, bamboo: true });
    }
  }
  for (let z = extent.minZ + 0.8; z < extent.maxZ; z += 1.22) {
    for (let x = extent.minX + 0.8; x < extent.maxX; x += 1.22) {
      const point: ScenePoint = [
        x + (random() - 0.5) * 0.92,
        z + (random() - 0.5) * 0.92,
      ];
      if (
        random() < 0.64 &&
        canPlant(point) &&
        !treePositions.some(
          (tree) =>
            Math.hypot(tree.point[0] - point[0], tree.point[1] - point[1]) <
            0.72,
        )
      ) {
        treePositions.push({
          point,
          size: 0.5 + random() * 0.58,
          bamboo: false,
        });
      }
    }
  }

  const bark = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.07, 1, 5),
    matte("#77624c"),
    treePositions.length,
  );
  const canopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    matte("#ffffff"),
    treePositions.length * 2,
  );
  const tree = new THREE.Object3D();
  const sprays = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    matte("#ffffff"),
    treePositions.length * 5,
  );
  sprays.castShadow = sprays.receiveShadow = true;
  parent.add(sprays);
  const greens = [
    "#5d744d",
    "#71835a",
    "#7b8c59",
    "#8f985d",
    "#576a56",
    "#687b66",
  ];
  treePositions.forEach(({ point, size, bamboo }, i) => {
    const [x, z] = point;
    const height = terrainHeight(point, contours);
    const trunk = size * (bamboo ? 1.39 : 0.84 + 0.22 * Math.sin(23 * i));
    for (let k = 0; k < 5; k++) {
      const a = i * 17 + k * 2.4,
        rad = size * (0.29 + 0.17 * Math.sin(a * 2)),
        w = size * (0.24 + 0.09 * Math.sin(a * 3));
      tree.scale.set(w * 1.26, w * (0.82 + 0.36 * Math.sin(i)), w);
      tree.rotation.set(0.32, a, 0.15);
      tree.position.set(
        x + rad * Math.cos(a),
        height + trunk + size * (0.22 + 0.082 * k),
        z + rad * Math.sin(a),
      );
      tree.updateMatrix();
      sprays.setMatrixAt(i * 5 + k, tree.matrix);
      sprays.setColorAt(
        i * 5 + k,
        new THREE.Color(greens[(i + k) % greens.length]).multiplyScalar(
          0.71 + 0.07 * k,
        ),
      );
    }
    tree.position.set(x, height + trunk * 0.5, z);
    tree.scale.set(bamboo ? 0.52 : size, trunk, bamboo ? 0.52 : size);
    tree.rotation.set(0, 0, 0);
    tree.updateMatrix();
    bark.setMatrixAt(i, tree.matrix);
    for (let layer = 0; layer < 2; layer++) {
      tree.position.set(
        x + layer * size * 0.23,
        height + trunk + size * (layer ? 0.49 : 0.25),
        z - layer * size * 0.2,
      );
      const spread = size * (bamboo ? 0.29 : 0.47) * (layer ? 0.74 : 1);
      tree.scale.set(
        spread,
        size * (bamboo ? 0.68 : 0.46) * (layer ? 0.74 : 1),
        spread,
      );
      tree.rotation.set(0, random() * Math.PI, bamboo ? -0.18 : 0);
      tree.updateMatrix();
      const index = i * 2 + layer;
      canopy.setMatrixAt(index, tree.matrix);
      canopy.setColorAt(
        index,
        new THREE.Color(greens[Math.floor(random() * greens.length)]),
      );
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
    {
      x: 385,
      halls: [
        [2340, 85, 30],
        [1984, 62, 31],
        [1726, 114, 61],
        [1453, 111, 69],
        [1252, 79, 43],
      ],
    },
    {
      x: 1025,
      halls: [
        [2338, 86, 40],
        [2062, 58, 31],
        [1899, 127, 60],
        [1736, 96, 46],
        [1407, 133, 49],
      ],
    },
  ];
  const paving = matte("#e4d4b1");
  for (const { x, halls } of axes) {
    const axisPoint = toScenePoint([x, 1760]);
    box(
      parent,
      boxGeometry,
      paving,
      3.1,
      0.025,
      76,
      axisPoint[0],
      0.12,
      axisPoint[1],
    );
    for (const [y, width, depth] of halls) {
      const center = toScenePoint([x, y]);
      addPavilion(
        parent,
        boxGeometry,
        building,
        { center, width: width * 0.065, depth: depth * 0.065 },
        0.72,
        true,
      );
      for (const side of [-1, 1]) {
        if (y < 2250) {
          const offset = toScenePoint([x + side * (width * 0.5 + 44), y + 29]);
          addPavilion(
            parent,
            boxGeometry,
            building,
            {
              center: offset,
              width: 2.8,
              depth: 1.67,
              angle: Math.PI / 2,
            },
            0.65,
            true,
          );
        }
      }
    }
  }
  const blocks: [MapPoint, number, number][] = [
    [[190, 1427], 92, 66],
    [[384, 1081], 72, 66],
    [[605, 1369], 105, 84],
    [[585, 1741], 126, 95],
    [[226, 1792], 73, 58],
    [[839, 1654], 105, 91],
    [[1040, 841], 84, 65],
    [[1227, 1529], 101, 65],
    [[1246, 1842], 88, 68],
  ];
  for (const [point, width, depth] of blocks) {
    addPavilion(
      parent,
      boxGeometry,
      building,
      {
        center: toScenePoint(point),
        width: width * 0.065,
        depth: depth * 0.065,
      },
      0.68,
      true,
    );
  }
}

function instanceBoxes(scene: THREE.Group, geometry: THREE.BoxGeometry) {
  // Preserve the selectable courtyard roots while batching repeated beams, columns and paving.
  const groups = new Map<THREE.Object3D, Map<THREE.Material, THREE.Mesh[]>>();
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    if (
      !(object instanceof THREE.Mesh) ||
      object.geometry !== geometry ||
      Array.isArray(object.material)
    )
      return;
    let parent = object.parent;
    while (parent && parent !== scene && !parent.userData.placeId)
      parent = parent.parent;
    if (!parent) return;
    const batches =
      groups.get(parent) ?? new Map<THREE.Material, THREE.Mesh[]>();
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
      const instances = new THREE.InstancedMesh(
        geometry,
        material,
        meshes.length,
      );
      meshes.forEach((mesh, i) => {
        instances.setMatrixAt(
          i,
          localMatrix.multiplyMatrices(inverse, mesh.matrixWorld),
        );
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
  const regionShapes = data.regions.map((region) => ({
    ...region,
    outline: region.points.map(toScenePoint),
  }));
  const estateBounds = bounds(regionShapes.flatMap((region) => region.outline));
  const estateWidth = estateBounds.maxX - estateBounds.minX;
  const estateDepth = estateBounds.maxZ - estateBounds.minZ;
  const baseX = (estateBounds.minX + estateBounds.maxX) / 2;
  const baseZ = (estateBounds.minZ + estateBounds.maxZ) / 2;
  box(
    scene,
    unitBox,
    matte(MATERIALS.plinth),
    estateWidth + 5.4,
    0.82,
    estateDepth + 5.4,
    baseX,
    -1.04,
    baseZ,
  );
  box(
    scene,
    unitBox,
    matte(MATERIALS.rim),
    estateWidth + 5.9,
    0.34,
    estateDepth + 5.9,
    baseX,
    -0.56,
    baseZ,
  );
  box(
    scene,
    unitBox,
    matte(MATERIALS.ground),
    estateWidth + 4.5,
    0.42,
    estateDepth + 4.5,
    baseX,
    -0.21,
    baseZ,
  );

  const estateMaterial = matte(MATERIALS.estate);
  const gardenMaterial = matte("#8d956c");
  gardenMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 field;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfield=position.xz;",
      );
    shader.fragmentShader =
      "varying vec2 field;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat grain=fract(718.3*sin(dot(floor(field*78.),vec2(37.2,16.9))));float patchy=sin(field.x*3.8+sin(field.y*7.))+cos(field.y*4.6+sin(field.x*3.));diffuseColor.rgb*=.88+.18*grain+.065*patchy+.06*sin(field.y*21.+field.x*13.);",
      );
  };
  const garden = regionShapes.find((region) => region.name.includes("大观园"));
  for (const region of regionShapes) {
    if (region !== garden)
      polygonMesh(scene, region.outline, 0.035, estateMaterial);
  }
  if (garden) polygonMesh(scene, garden.outline, GROUND, gardenMaterial);

  const lakeMaterials = {
    edge: matte(MATERIALS.bank),
    surface: new THREE.MeshStandardMaterial({
      color: MATERIALS.water,
      roughness: 0.48,
      metalness: 0.08,
    }),
  };
  const waters = data.gardenGeometry.water.map((item) => ({
    points: item.points.map(toScenePoint),
    holes: (item.holes ?? []).map((hole) => hole.map(toScenePoint)),
  }));
  for (const { points, holes } of waters) {
    polygonMesh(
      scene,
      scaleOutline(points, shapeCenter(points), 1.025),
      WATER - 0.012,
      lakeMaterials.edge,
      holes,
    );
    polygonMesh(scene, points, WATER, lakeMaterials.surface, holes);
  }
  addWaterLines(scene, waters);
  lakeMaterials.surface.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 lakeXY;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlakeXY=position.xz;",
      );
    shader.fragmentShader =
      "varying vec2 lakeXY;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat swell=sin(74.*lakeXY.y+2.7*sin(lakeXY.x*4.)+sin(lakeXY.x*14.));float ripple=sin(113.*lakeXY.y+lakeXY.x*8.);diffuseColor.rgb*=.95+.085*sin(lakeXY.x*1.7+sin(lakeXY.y*2.2))+.044*swell;diffuseColor.rgb+=vec3(.039,.05,.047)*pow(max(.0,.55*swell+.45*ripple),6.);",
      );
  };
  const shelf = new THREE.MeshStandardMaterial({
    color: "#85a395",
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const w of waters)
    for (const ring of [w.points, ...w.holes])
      addRibbon(scene, [...ring, ring[0]], 0.29, 0.125, shelf);

  const slopeMaterials = (colors: string[]) =>
    colors.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.95,
          flatShading: true,
          side: THREE.DoubleSide,
        }),
    );
  const grass = slopeMaterials(["#a0aa7d", "#a5af82", "#afba8d", "#b6bf94"]);
  const rock = slopeMaterials(["#a49d82", "#ada58f", "#b7b09d", "#c1b7a0"]);
  const terrain = data.gardenGeometry.hills.flatMap((item) => {
    const rocky = item.name.includes("假山");
    return addHill(
      scene,
      item.points.map(toScenePoint),
      rocky ? rock : grass,
      rocky,
    );
  });

  const lane = matte(MATERIALS.lane);
  const laneEdge = matte(MATERIALS.laneEdge);
  const paths = data.gardenGeometry.paths.map((item) =>
    item.points.map(toScenePoint),
  );
  for (const points of paths) {
    addRibbon(scene, points, 0.62, ROAD - 0.014, laneEdge);
    addRibbon(scene, points, 0.48, ROAD, lane);
  }
  addRibbon(
    scene,
    [toScenePoint([85, 2370]), toScenePoint([1326, 2370])],
    1.75,
    ROAD,
    lane,
  );

  const bridges = {
    stone: matte(MATERIALS.stone),
    railing: matte(MATERIALS.railing),
  };
  for (const bridge of data.gardenGeometry.bridges) {
    const points = bridge.points.map(toScenePoint);
    addBridge(
      scene,
      unitBox,
      bridges,
      points[0],
      points[points.length - 1],
      bridge.id === "qinfang-sluice-bridge",
    );
  }

  const building = createBuildingMaterials();
  const blocks: THREE.Matrix4[] = [];
  const peb = new THREE.Object3D();
  for (const w of waters)
    for (const chain of [w.points, ...w.holes])
      chain.forEach((a, i) => {
        const b = chain[(i + 1) % chain.length],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.ceil(L / 0.32);
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n,
            x = a[0] + (b[0] - a[0]) * u,
            z = a[1] + (b[1] - a[1]) * u,
            p: ScenePoint = [x, z];
          const localX = (x + 11.08) * 0.767 + (z - 12.45) * 0.642,
            localZ = -(x + 11.08) * 0.642 + (z - 12.45) * 0.767;
          if (localX > -2.32 && localX < 1.67 && localZ > 1.39 && localZ < 3.81)
            continue;
          if (
            paths.some((r) => distanceToLine(p, r) < 0.41) ||
            data.gardenGeometry.footprints.some((r) =>
              contains(p, r.points.map(toScenePoint)),
            ) ||
            data.gardenGeometry.bridges.some(
              (r) => distanceToLine(p, r.points.map(toScenePoint)) < 0.52,
            )
          )
            continue;
          const v = 0.5 + 0.5 * Math.sin(i * 29 + k * 125);
          peb.position.set(x, 0.104, z);
          peb.rotation.set(
            0.16 * v,
            -Math.atan2(b[1] - a[1], b[0] - a[0]),
            0.32 * v,
          );
          peb.scale.set(0.13 + 0.105 * v, 0.055 + 0.137 * v, 0.105 + 0.078 * v);
          peb.updateMatrix();
          blocks.push(peb.matrix.clone());
        }
      });
  const shore = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1),
    matte("#a39d90"),
    blocks.length,
  );
  blocks.forEach((a, i) => {
    shore.setMatrixAt(i, a);
    shore.setColorAt(
      i,
      new THREE.Color().setScalar(0.67 + 0.29 * Math.abs(Math.sin(i * 23))),
    );
  });
  shore.receiveShadow = shore.castShadow = true;
  scene.add(shore);
  for (const side of [447, 647]) {
    const walk = new THREE.Group();
    scene.add(walk);
    const [x, z] = toScenePoint([side, 535]);
    walk.position.set(x + (side === 447 ? 0.36 : -0.36), 0, z);
    walk.rotation.y = Math.PI / 2;
    for (let i = -8; i <= 8; i++)
      for (const sign of [-1, 1])
        box(
          walk,
          unitBox,
          building.timber,
          0.055,
          0.68,
          0.055,
          i * 0.95,
          0.49,
          sign * 0.27,
        );
    for (let i = -3; i <= 3; i++) {
      const bay = new THREE.Group();
      bay.position.x = i * 2.21;
      walk.add(bay);
      addRoof(bay, 1.84, 0.61, 0.825, 0.214, building.roof, building.edges);
    }
  }
  const footprints = data.gardenGeometry.footprints.map((item) => ({
    ...item,
    outline: item.points.map(toScenePoint),
  }));
  const featured: Record<string, string> = {
    "daguan-hall": "daguan-tower",
    "hengwu-yard": "hengwu",
    "xiaoxiang-yard": "xiaoxiang",
    "yihong-yard": "yihong",
  };
  for (const footprint of footprints) {
    const frame = footprintFrame(footprint.outline);
    if (footprint.id === "xiaoxiang-yard") {
      bambooCourt(scene, unitBox, building, frame);
      continue;
    }
    if (footprint.id === "daguan-hall-compound") {
      polygonMesh(scene, footprint.outline, ROAD - 0.008, building.court);
      const mainPavilions: [MapPoint, number, number, number][] = [
        [[549, 520], 5.04, 3.42, 1.47],
        [[549, 452], 3.68, 2.44, 1.04],
        [[461, 513], 3.4, 1.7, 0.71],
        [[632, 513], 3.4, 1.7, 0.71],
        [[461, 568], 4.1, 1.7, 0.73],
        [[632, 568], 4.1, 1.7, 0.73],
      ];
      for (const [point, width, depth, scale] of mainPavilions) {
        addPavilion(
          scene,
          unitBox,
          building,
          {
            center: toScenePoint(point),
            width,
            depth,
            angle: width >= 4.7 || depth >= 2.6 ? 0 : Math.PI / 2,
          },
          scale,
        );
      }
      for (const [a, b] of [
        [
          [447, 413],
          [647, 413],
        ],
        [
          [447, 413],
          [447, 657],
        ],
        [
          [647, 413],
          [647, 657],
        ],
      ] as [MapPoint, MapPoint][]) {
        addLongWall(
          scene,
          unitBox,
          building.border,
          building.quietRoof,
          toScenePoint(a),
          toScenePoint(b),
          0.69,
        );
      }
    } else if (
      ["hengwu-yard", "longcui-hermitage", "yihong-yard"].includes(footprint.id)
    ) {
      const courtyard = addCourtyard(scene, unitBox, building, frame);
      if (featured[footprint.id])
        courtyard.userData.placeId = featured[footprint.id];
    } else {
      if (footprint.id === "daguan-hall") {
        const loft = addPavilion(
          scene,
          unitBox,
          building,
          { center: frame.center, width: 1.96, depth: 1.61, elevation: 1.63 },
          1.23,
        );
        loft.userData.placeId = "daguan-tower";
      }
      const scale =
        footprint.id === "daguan-hall"
          ? 1.25
          : footprint.id === "daoxiang-village"
            ? 0.63
            : 0.84;
      const elevation =
        footprint.id === "tubi-villa"
          ? terrainHeight(frame.center, terrain) - GROUND
          : 0;
      const buildingFootprint = {
        ...frame,
        width: frame.width * 0.78,
        depth: frame.depth * 0.74,
        elevation,
      };
      const pavilion = addPavilion(
        scene,
        unitBox,
        building,
        buildingFootprint,
        scale,
      );
      if (featured[footprint.id])
        pavilion.userData.placeId = featured[footprint.id];
    }
  }

  addEstateOverview(scene, unitBox, building);
  if (garden) {
    addVegetation(
      scene,
      garden.outline,
      footprints.map((item) => item.outline),
      waters.map((item) => item.points),
      paths,
      terrain,
    );
  }
  instanceBoxes(scene, unitBox);
  return scene;
}

function bambooCourt(
  root: THREE.Group,
  g: THREE.BoxGeometry,
  c: ReturnType<typeof createBuildingMaterials>,
  f: ReturnType<typeof footprintFrame>,
) {
  const court = new THREE.Group();
  root.add(court);
  court.name = "有凤来仪";
  court.userData.placeId = "xiaoxiang";
  court.position.set(f.center[0], 0, f.center[1]);
  court.rotation.y = f.angle;
  const b = (
    m: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => box(court, g, m, w, h, d, x, y, z);
  const ink = matte("#394047"),
    paper = matte("#e7dcc5"),
    rock = matte("#86867b"),
    pond = matte("#2a4748"),
    sill = matte("#a19582");
  dayBank(court, g, c, f);
  const outline: ScenePoint[] = [
    [-1.96, -1.55],
    [1.96, -1.55],
    [1.96, 0.55],
    [1.26, 1.55],
    [-1.96, 1.55],
  ];
  polygonMesh(court, outline, 0.19, c.court);
  function wall(a: ScenePoint, d: ScenePoint) {
    const len = Math.hypot(d[0] - a[0], d[1] - a[1]),
      ang = -Math.atan2(d[1] - a[1], d[0] - a[0]);
    for (const [m, h, y, t] of [
      [sill, 0.16, 0.16, 0.118],
      [paper, 0.34, 0.405, 0.095],
      [ink, 0.028, 0.587, 0.15],
      [c.roof, 0.031, 0.615, 0.105],
    ] as const)
      b(
        m,
        len + 0.025,
        h,
        t,
        (a[0] + d[0]) / 2,
        y,
        (a[1] + d[1]) / 2,
      ).rotation.y = ang;
  }
  for (let i = 1; i < 5; i++) wall(outline[i], outline[(i + 1) % 5]);
  wall(outline[0], [0.92, -1.55]);
  wall([1.56, -1.55], outline[1]);
  addRibbon(
    court,
    [
      [1.24, -1.94],
      [1.24, -0.96],
      [1.03, -0.48],
      [0.97, 0.26],
      [0.42, 0.26],
    ],
    0.34,
    0.204,
    sill,
  );
  const stream: ScenePoint[] = [
    [1.73, -1.48],
    [1.71, -0.42],
    [1.55, 0.41],
    [1.1, 1.05],
    [0.72, 0.97],
    [0.62, 0.51],
    [0.63, -0.64],
    [0.29, -0.96],
    [-0.77, -0.94],
    [-1.51, -0.52],
    [-1.72, 0.13],
    [-1.53, 0.84],
    [-1.18, 1.53],
  ];
  addRibbon(court, stream, 0.19, 0.21, rock);
  addRibbon(court, stream, 0.135, 0.217, pond);
  b(c.stone, 0.47, 0.043, 0.28, 0.65, 0.26, 0.26);
  for (let i = 0; i < 6; i++)
    b(c.stone, 0.29, 0.019, 0.135, 1.24, 0.221, -1.77 + i * 0.15);
  function house(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    angle: number,
    gate = false,
  ) {
    const q = new THREE.Group();
    court.add(q);
    q.position.set(x, 0.195, z);
    q.rotation.y = angle;
    const block = (
      m: THREE.Material,
      W: number,
      H: number,
      D: number,
      X: number,
      Y: number,
      Z: number,
    ) => box(q, g, m, W, H, D, X, Y, Z);
    const rubbed = matte("#a59b89");
    block(rubbed, w + 0.109, 0.036, d + 0.126, 0, 0.011, 0);
    for (const side of [-1, 1]) {
      block(c.timber, w * 1.09, 0.035, 0.032, 0, h - 0.049, side * d * 0.52);
      block(c.beam, w * 1.17, 0.025, 0.036, 0, h - 0.009, side * d * 0.594);
      for (let j = -8; j <= 8; j++)
        block(
          c.beam,
          0.021,
          0.023,
          d * 0.22,
          j * w * 0.064,
          h - 0.027,
          side * d * 0.534,
        );
      for (const j of [-0.44, 0.44]) {
        block(c.stone, 0.076, 0.069, 0.076, j * w, 0.101, side * d * 0.45);
        block(c.timber, 0.132, 0.045, 0.104, j * w, h - 0.083, side * d * 0.45);
        block(c.beam, 0.086, 0.045, 0.086, j * w, h - 0.122, side * d * 0.45);
      }
    }
    if (!gate)
      for (let j = 0; j < 3; j++)
        block(
          j === 1 ? rubbed : c.stone,
          w * 0.323,
          0.028 * (3 - j),
          0.082,
          0,
          0.014 * (3 - j),
          d / 2 + 0.086 + j * 0.078,
        );
    else {
      for (const side of [-1, 1]) {
        block(
          c.timber,
          0.046,
          h - 0.08,
          d * 0.89,
          side * w * 0.44,
          h * 0.5 + 0.04,
          0,
        );
        block(c.beam, 0.055, h * 0.79, d * 0.64, side * w * 0.389, h * 0.49, 0);
        for (let k = 0; k < 4; k++)
          block(
            c.timber,
            0.018,
            0.017,
            d * 0.68,
            side * w * 0.35,
            0.156 + k * 0.069,
            0,
          );
      }
      block(c.timber, 0.33, 0.084, 0.021, 0, h - 0.083, -d * 0.5);
    }
    block(c.stone, w + 0.07, 0.082, d + 0.085, 0, 0.041, 0);
    block(c.beam, w + 0.045, 0.053, d + 0.03, 0, h - 0.026, 0);
    if (!gate) block(paper, w * 0.88, h - 0.12, d * 0.78, 0, h / 2 + 0.025, 0);
    for (const s of [-1, 1]) {
      for (const u of gate ? [-0.44, 0.44] : [-0.46, -0.16, 0.16, 0.46])
        block(
          c.timber,
          0.042,
          h - 0.08,
          0.042,
          u * w,
          h / 2 + 0.04,
          s * d * 0.45,
        );
      if (!gate) {
        for (const k of [-0.31, 0, 0.31]) {
          block(
            c.timber,
            w * 0.27,
            h * 0.52,
            0.019,
            k * w,
            h * 0.57,
            s * d * 0.402,
          );
          block(
            sill,
            w * 0.226,
            h * 0.398,
            0.018,
            k * w,
            h * 0.59,
            s * d * 0.422,
          );
          for (let j = -2; j <= 2; j++)
            block(
              c.beam,
              0.009,
              h * 0.41,
              0.012,
              w * (k + j * 0.041),
              h * 0.59,
              s * d * 0.44,
            );
          for (const j of [0.52, 0.66])
            block(c.beam, w * 0.23, 0.011, 0.014, k * w, h * j, s * d * 0.44);
        }
        block(c.timber, 0.018, h * 0.6, d * 0.81, s * w * 0.45, h * 0.55, 0);
        for (let j = -3; j <= 3; j++)
          block(
            paper,
            0.012,
            h * 0.34,
            d * 0.075,
            s * w * 0.462,
            h * 0.605,
            j * d * 0.099,
          );
        block(c.beam, 0.025, 0.02, d * 0.8, s * w * 0.47, h * 0.61, 0);
      }
    }
    addRoof(q, w, d, h, h * 0.48, c.roof, c.edges);
  }
  house(-0.02, 0.19, 1.84, 0.88, 0.735, Math.PI / 2);
  house(-1.35, -1.09, 0.91, 0.625, 0.563, 0);
  house(1.24, -1.48, 0.69, 0.46, 0.531, 0, true);
  for (let i = 0; i < 7; i++) {
    const x = -0.57 - 0.101 * i;
    b(c.stone, 0.112, 0.067, 0.283, x, 0.241, -1.185);
    if (i % 3 === 0) b(c.timber, 0.031, 0.363, 0.031, x, 0.45, -1.04);
  }
  const t = new THREE.Group();
  t.position.set(-0.8, 0, -1.19);
  court.add(t);
  addRoof(t, 0.75, 0.26, 0.625, 0.091, c.roof, c.edges);
  let seed = 912;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const geo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 21; i++) {
    const m = new THREE.Mesh(geo, i % 2 ? rock : sill);
    m.position.set(-1.13 + rand() * 0.46, 0.22, 0.17 + rand() * 0.7);
    m.rotation.set(rand(), rand(), rand());
    m.scale.set(
      0.09 + rand() * 0.16,
      0.08 + rand() * 0.36,
      0.11 + rand() * 0.13,
    );
    m.castShadow = m.receiveShadow = true;
    court.add(m);
  }
  const blades: number[] = [],
    colors: number[] = [];
  const cane = matte("#80834a");
  for (const [cx, cz, H] of [
    [-2.09, -0.62, 1.28],
    [-2.11, 0.11, 1.46],
    [-2.03, 0.86, 1.15],
    [-1.8, 1.51, 0.88],
    [-0.45, -1.72, 1.13],
    [-0.04, -1.76, 1.16],
    [2.13, -0.73, 1.11],
    [2.14, -0.12, 1.49],
    [1.94, 0.72, 1.1],
    [1.54, 1.29, 0.94],
    [0.98, 1.74, 0.71],
    [-1.33, 0.21, 0.78],
  ]) {
    for (
      let j = 0;
      j < 6 + Math.floor(7 * Math.abs(Math.sin(4 * cx + cz)));
      j++
    ) {
      const x = cx + (rand() - 0.5) * 0.36,
        z = cz + (rand() - 0.5) * 0.44,
        h = H * (0.62 + 0.46 * rand()),
        lean = (rand() - 0.5) * 0.25;
      b(cane, 0.008, h, 0.008, x, 0.095 + h / 2, z).rotation.z = lean;
      for (let k = 0; k < 30; k++) {
        const t = rand() * 0.46 + 0.53,
          a = rand() * 6.283,
          l = 0.105 + rand() * 0.169,
          X = x - (t - 0.5) * h * Math.sin(lean),
          Z = z,
          Y = 0.095 + t * h,
          dx = l * Math.cos(a),
          dz = l * Math.sin(a),
          u = (rand() - 0.42) * 0.28,
          co = new THREE.Color(
            ["#556639", "#7b8848", "#a1a95b", "#455b3d"][k % 4],
          );
        blades.push(
          X,
          Y,
          Z,
          X + 0.42 * dx - 0.067 * dz,
          Y + 0.6 * u + 0.047,
          Z + 0.42 * dz + 0.067 * dx,
          X + dx,
          Y + u - 0.07,
          Z + dz,
          X,
          Y,
          Z,
          X + dx,
          Y + u - 0.07,
          Z + dz,
          X + 0.42 * dx + 0.067 * dz,
          Y + 0.6 * u + 0.047,
          Z + 0.42 * dz - 0.067 * dx,
        );
        for (let n = 0; n < 6; n++) colors.push(co.r, co.g, co.b);
      }
    }
  }
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute("position", new THREE.Float32BufferAttribute(blades, 3));
  leaf.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  leaf.computeVertexNormals();
  const leaves = new THREE.Mesh(
    leaf,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.94,
    }),
  );
  leaves.castShadow = leaves.receiveShadow = true;
  court.add(leaves);
}

// Local X follows the long side of the surveyed quadrilateral. South is +Z.
function dayBank(
  q: THREE.Group,
  g: THREE.BoxGeometry,
  c: ReturnType<typeof createBuildingMaterials>,
  f: ReturnType<typeof footprintFrame>,
) {
  let seed = 101;
  const r = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const stone = ["#9a968c", "#797974", "#b2a897", "#827e76", "#aaa698"].map(
    matte,
  );
  const turf = matte("#808451"),
    shale = new THREE.DodecahedronGeometry(1, 1);
  function rock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const p = new THREE.Mesh(shale, stone[Math.floor(r() * stone.length)]);
    p.scale.set(w, h, d);
    p.position.set(x, y, z);
    p.rotation.set(0.4 * r(), r() * 3, 0.55 * r() - 0.23);
    p.castShadow = p.receiveShadow = true;
    q.add(p);
  }
  // A continuous irregular shelf joins the foot of the plaster wall to the pool.
  function grid(
    nx: number,
    nz: number,
    fn: (u: number, v: number) => number[],
    mat: THREE.Material,
  ) {
    const p: number[] = [],
      ix: number[] = [],
      col: number[] = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const pt = fn(i / nx, j / nz);
        p.push(...pt);
        const k = p.length / 3 - 1,
          l = 0.68 + 0.24 * r() + 0.15 * Math.sin(pt[0] * 7 + pt[2] * 4);
        col.push(l, l, l * 0.96);
        if (i && j) ix.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    mat.side = THREE.DoubleSide;
    mat.vertexColors = true;
    const a = new THREE.Mesh(geo, mat);
    a.receiveShadow = a.castShadow = true;
    q.add(a);
  }
  const lip = (x: number) =>
    2.05 +
    0.12 * Math.sin(6 * x) +
    0.07 * Math.cos(11 * x) +
    0.1 * Math.sin(2 * x);
  grid(
    68,
    12,
    (u, v) => {
      const x = -2.09 + 3.49 * u;
      return [
        x,
        0.183 +
          0.092 *
            Math.sin(v * 3.14) *
            (0.7 + 0.24 * Math.cos(x * 6) + r() * 0.37) -
          0.14 * v ** 4,
        1.49 + (lip(x) - 1.49) * v,
      ];
    },
    turf,
  );
  const inlet: ScenePoint[] = [];
  for (let i = 0; i <= 48; i++) {
    const x = -2.07 + (3.45 * i) / 48;
    inlet.push([x, lip(x) - 0.055]);
    rock(
      x,
      0.112,
      lip(x),
      0.054 + r() * 0.152,
      0.056 + r() * 0.131,
      0.079 + r() * 0.146,
    );
  }
  polygonMesh(
    q,
    [
      ...inlet,
      [1.31, 2.39],
      [1.19, 2.66],
      [0.94, 2.91],
      [0.68, 3.23],
      [0.45, 3.62],
      [-0.61, 3.81],
      [-1.38, 3.76],
      [-2.46, 3.23],
      [-2.35, 2.49],
    ],
    WATER + 0.009,
    new THREE.MeshStandardMaterial({ color: "#355c60", roughness: 0.31 }),
  );
  addRibbon(q, inlet, 0.19, 0.131, matte("#608078"));
  for (let i = 0; i < 35; i++) {
    const x = r() * 2.8 - 1.89,
      z = lip(x) + 0.15 + r() * 0.48;
    const l = 0.036 + 0.21 * r();
    addRibbon(
      q,
      [
        [x, z],
        [x + l * 0.51, z + 0.008],
        [x + l, z - 0.006],
      ],
      0.004 + r() * 0.009,
      0.134,
      new THREE.MeshBasicMaterial({
        color: i % 3 ? "#c5d6bd" : "#213c3f",
        transparent: true,
        opacity: 0.12 + 0.18 * r(),
      }),
    );
  }
  for (let i = 0; i < 28; i++) {
    const x = r() * 3.22 - 2.02;
    rock(
      x,
      0.167,
      1.64 + 0.14 * r(),
      0.036 + r() * 0.11,
      0.046 + r() * 0.08,
      0.073,
    );
  }
  // Tie the outer threshold to the existing southwest walk at (420,853).
  const [a, b] = toScenePoint([420, 853]),
    dx = a - f.center[0],
    dz = b - f.center[1],
    cs = Math.cos(f.angle),
    sn = Math.sin(f.angle);
  const route = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.24, 0, -1.76),
    new THREE.Vector3(1.24, 0, -2.18),
    new THREE.Vector3(1.07, 0, -2.64),
    new THREE.Vector3(0.32, 0, -3.32),
    new THREE.Vector3(dx * cs - dz * sn, 0, dx * sn + dz * cs),
  ]);
  const pts = route.getSpacedPoints(27);
  addRibbon(
    q,
    pts.map((p) => [p.x, p.z] as ScenePoint),
    0.414,
    0.177,
    stone[1],
  );
  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1],
      B = pts[i];
    const slab = box(
      q,
      g,
      i % 3 ? c.stone : stone[2],
      0.378,
      0.041,
      A.distanceTo(B) - 0.004,
      (A.x + B.x) / 2,
      0.161 + 0.003 * r(),
      (A.z + B.z) / 2,
    );
    slab.rotation.y = Math.atan2(B.x - A.x, B.z - A.z);
  }
  for (let i = 0; i < 4; i++)
    box(
      q,
      g,
      stone[i % 2 ? 2 : 4],
      0.572 - i * 0.027,
      0.059 + 0.024 * i,
      0.099,
      1.24,
      0.155 + i * 0.012,
      -2.063 + i * 0.095,
    );
  grid(
    39,
    42,
    (u, v) => {
      const x = 1.53 + 2.9 * u,
        z = -4.23 + 3.98 * v;
      return [
        x,
        0.066 +
          Math.sin(Math.PI * u) ** 1.4 *
            Math.sin(Math.PI * v) ** 1.3 *
            (0.61 + 0.16 * Math.sin(4 * x + z) + 0.044 * r()),
        z,
      ];
    },
    matte("#898d63"),
  );
  for (let i = 0; i < 26; i++) {
    const u = 0.22 + 0.61 * r(),
      v = 0.18 + 0.61 * r(),
      x = 1.53 + 2.9 * u,
      z = -4.23 + 3.98 * v;
    rock(
      x,
      0.06 +
        Math.sin(Math.PI * u) ** 1.4 *
          Math.sin(Math.PI * v) ** 1.3 *
          (0.59 + 0.16 * Math.sin(4 * x + z)),
      z,
      0.1 + 0.18 * r(),
      0.084 + 0.27 * r(),
      0.11 + 0.22 * r(),
    );
  }
  // Low ground cover, clustered at the path shoulders, never across the paving.
  const shrub = new THREE.IcosahedronGeometry(1, 1);
  const palette = ["#485d3c", "#768345", "#556d45", "#889152", "#657848"].map(
    matte,
  );
  const leaves: number[] = [];
  const hues: number[] = [];
  function tuft(x: number, z: number, y: number, size: number) {
    for (let k = 0; k < 8; k++) {
      const a = r() * 6.283,
        h = size * (0.47 + 0.54 * r()),
        X = x + size * Math.cos(a) * r(),
        Z = z + size * Math.sin(a) * r();
      const crown = new THREE.Mesh(shrub, palette[Math.floor(r() * 5)]);
      crown.position.set(X, y + h * 0.25, Z);
      crown.scale.set(h * 0.7, h * 0.52, h * 0.76);
      crown.rotation.y = a;
      crown.castShadow = crown.receiveShadow = true;
      q.add(crown);
      for (let j = 0; j < 42; j++) {
        const t = r() * 6.28,
          b = r() * 0.98,
          dx = Math.cos(t),
          dz = Math.sin(t),
          v = h * 0.63 * b,
          Y = y + h * (0.25 + 0.49 * Math.sqrt(1 - b * b)),
          L = 0.028 + 0.077 * r(),
          u = X + dx * v,
          w = Z + dz * v,
          co = new THREE.Color(
            ["#788a45", "#536d3e", "#a2a659", "#617346"][j % 4],
          );
        leaves.push(
          u,
          Y,
          w,
          u + L * 0.5 * dx - 0.016 * dz,
          Y + 0.032,
          w + L * 0.5 * dz + 0.016 * dx,
          u + L * dx,
          Y + 0.008,
          w + L * dz,
        );
        for (let l = 0; l < 3; l++) hues.push(co.r, co.g, co.b);
      }
    }
  }
  for (const [x, z, y, h] of [
    [-2.4, -1.1, 0.09, 0.4],
    [-2.51, -1.44, 0.1, 0.25],
    [-2.34, 0.35, 0.08, 0.38],
    [-2.18, 1.32, 0.1, 0.31],
    [-1.91, 1.77, 0.18, 0.19],
    [-1.62, 1.78, 0.19, 0.13],
    [-0.79, 1.71, 0.19, 0.12],
    [0.78, 1.71, 0.17, 0.13],
    [1.44, 1.52, 0.09, 0.3],
    [1.84, 1.31, 0.08, 0.39],
    [1.96, 1.73, 0.08, 0.22],
    [1.02, 2.87, 0.08, 0.31],
    [1.24, 2.55, 0.08, 0.2],
    [2.43, 0.16, 0.08, 0.3],
    [2.78, -0.73, 0.26, 0.26],
    [2.13, -2.36, 0.35, 0.26],
    [2.22, -2.76, 0.32, 0.24],
    [2.3, -3.14, 0.22, 0.21],
    [1.5, -2.64, 0.09, 0.2],
    [0.53, -2.26, 0.08, 0.19],
    [-0.33, -2.06, 0.08, 0.32],
    [-0.71, -2.39, 0.08, 0.18],
    [-1.37, -2.14, 0.08, 0.27],
    [-1.43, 0.71, 0.21, 0.14],
    [-1.02, 0.51, 0.23, 0.16],
    [1.32, 0.5, 0.2, 0.121],
  ])
    tuft(x, z, y, h);
  const scatter = new THREE.BufferGeometry();
  scatter.setAttribute("position", new THREE.Float32BufferAttribute(leaves, 3));
  scatter.setAttribute("color", new THREE.Float32BufferAttribute(hues, 3));
  scatter.computeVertexNormals();
  const herbs = new THREE.Mesh(
    scatter,
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
  );
  herbs.receiveShadow = true;
  q.add(herbs);
  // Broken, low-contrast reflections of the wall and dark foliage on the inlet.
  const reflections: number[] = [];
  for (let j = 0; j < 380; j++) {
    const x = r() * 3.06 - 1.86,
      z = lip(x) + 0.08 + r() ** 2 * 0.51,
      d = 0.024 + r() * 0.125;
    reflections.push(
      x,
      0.135,
      z,
      x + d,
      0.135,
      z + 0.009,
      x + 0.036,
      0.135,
      z + 0.014 + r() * 0.017,
    );
  }
  const ref = new THREE.BufferGeometry();
  ref.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(reflections, 3),
  );
  q.add(
    new THREE.Mesh(
      ref,
      new THREE.MeshBasicMaterial({
        color: "#162e2a",
        opacity: 0.23,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  const grass: number[] = [];
  for (let i = 0; i < 350; i++) {
    const x = -2 + 3.25 * r(),
      z = 1.68 + (lip(x) - 1.73) * r();
    for (let j = 0; j < 5; j++) {
      const X = x + 0.048 * r();
      grass.push(
        X,
        0.182,
        z,
        X + 0.021,
        0.182,
        z + 0.01,
        X + 0.13 * r() - 0.065,
        0.235 + 0.145 * r(),
        z + 0.094 * r() - 0.05,
      );
    }
  }
  const blades = new THREE.BufferGeometry();
  blades.setAttribute("position", new THREE.Float32BufferAttribute(grass, 3));
  blades.computeVertexNormals();
  const moss = new THREE.Mesh(
    blades,
    new THREE.MeshStandardMaterial({
      color: "#81884d",
      side: THREE.DoubleSide,
    }),
  );
  moss.receiveShadow = true;
  q.add(moss);
}
