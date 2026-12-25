// Saltcourt at dawn: two cliff faces, a market bridge, a crossing viaduct and the train to the sea.
import * as THREE from "three";
import { ANCHORS, flight, TIMES, TRACK, VIADUCT, trainNose } from "./flight";
import { paint } from "./look";
import { load, matrixAt, scatter, single, type Spot } from "./models";

const MARKET = { y: -12.9, from: 36, to: 80 };
const SEA = -72;

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const wave = (x: number, seed: number) => Math.sin(x + seed) * 0.5 + Math.sin(x * 2.3 + seed * 2.1) * 0.3 + Math.sin(x * 5.1 + seed * 0.7) * 0.2;

// The canyon's cross-section: seven terraces that step back, then a plateau.
const LEVELS = [-62, -47, -33, -19, -4, 12, 27];
const SETBACK = 8.5;

/** Distance from the canyon's centre line to the cliff at a terrace level. */
function wall(side: number, level: number, d: number) {
  const headland = 24 * Math.max(0, Math.sin(d / 47 + (side > 0 ? 1.9 : 0.2))) ** 2;
  const opening = Math.max(0, d - 200) * (side > 0 ? 0.42 : 0.30);
  const clear = side > 0 ? 38 : 31;
  return clear + level * SETBACK + wave(d / 13 + level * 0.8, side * 3 + level) * 3.2 + opening * (1 - headland / 60) - headland * Math.min(1, Math.max(0, (d - 170) / 60));
}
const crest = (d: number, level: number) => LEVELS[level] - Math.max(0, d - 420) * 0.05 * (level / 6);

function cliff(side: number) {
  const positions: number[] = [];
  const rows: THREE.Vector3[][] = [];
  const jag = random(side + 9);
  for (let d = -60; d <= 760; d += d < 260 ? 2.2 : 5) {
    const row: THREE.Vector3[] = [];
    let below = SEA - 6;
    LEVELS.forEach((_, level) => {
      const top = crest(d, level);
      const x = wall(side, level, d);
      for (let k = 0; k <= 4; k++) {
        const y = below + ((top - below) * k) / 4;
        const rough = k === 4 ? 0 : (jag() - 0.5) * 2.6 + wave(d * 0.9 + k * 0.3, level) * 1.3 + (1 - k / 4) * -1.2;
        row.push(new THREE.Vector3(side * (x + rough), y, -d + (jag() - 0.5) * 1.2));
      }
      row.push(new THREE.Vector3(side * (x + SETBACK * 0.9), top + 0.4, -d));
      below = top;
    });
    row.push(new THREE.Vector3(side * (wall(side, 6, d) + 60), crest(d, 6) + 6 + jag() * 3, -d));
    row.push(new THREE.Vector3(side * (wall(side, 6, d) + 200), crest(d, 6) + 10, -d));
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < rows[i].length - 1; j++) {
      const [a, b, c, e] = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]];
      const quad = side > 0 ? [a, b, c, a, c, e] : [a, c, b, a, e, c];
      for (const p of quad) positions.push(p.x, p.y, p.z);
    }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  const mesh = new THREE.Mesh(geometry, paint("cliff", { grain: 0.35 }));
  mesh.frustumCulled = false;
  return mesh;
}

/** A flat paper-like band that follows a curve, used for steam. */
function ribbon(points: number[][], width: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, d]) => new THREE.Vector3(x, y, -d)));
  const steps = 90;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = curve.getPoint(u);
    const w = width * (0.35 + Math.sin(u * Math.PI) ** 0.7) * (1 + 0.3 * Math.sin(u * 13));
    for (let k = 0; k <= 4; k++) {
      const v = k / 4 - 0.5;
      positions.push(p.x, p.y + v * w, p.z + Math.sin(v * 4) * w * 0.12);
      uvs.push(u, k / 4);
      if (i < steps && k < 4) {
        const a = i * 5 + k;
        index.push(a, a + 5, a + 6, a, a + 6, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, paint("steam"));
  mesh.layers.set(1);
  return mesh;
}

function waterfall(side: number, d: number, level: number, width: number) {
  const top = crest(d, level) + 0.6;
  const x = side * (wall(side, level, d) - 2.4);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, top - SEA, 1, 1), paint("waterfall"));
  mesh.position.set(x, (top + SEA) / 2, -d);
  mesh.rotation.y = -side * 1.15;
  mesh.layers.set(1);
  return mesh;
}

function wind() {
  const roll = random(77);
  const count = 300;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), paint("wind"), count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const t = TIMES.leap + 0.7 + roll() * 7.2;
    const { position, velocity } = flight(t);
    const along = velocity.clone().normalize();
    const angle = roll() * Math.PI * 2;
    const reach = 3.2 + roll() * 9;
    const across = new THREE.Vector3(0, 1, 0).cross(along).normalize();
    const up = along.clone().cross(across);
    const offset = across.multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    const at = position.clone().addScaledVector(offset, reach);
    // Quad spans u along the wind and v around the flight path, so its face points at Pim.
    m.makeBasis(along.clone().multiplyScalar(4 + roll() * 9), offset.clone().cross(along).multiplyScalar(0.05 + roll() * 0.12), offset).setPosition(at);
    mesh.setMatrixAt(i, m);
  }
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  return mesh;
}

function lanterns() {
  const group = new THREE.Group();
  const bulbs: THREE.Matrix4[] = [];
  const wires: THREE.Vector3[] = [];
  for (let d = MARKET.from + 3; d < MARKET.to; d += 5.5) {
    const at = (s: number) => new THREE.Vector3(-8.6 + 17.2 * s, MARKET.y + 5.0 - Math.sin(s * Math.PI) * 1.0, -d - s * 2);
    for (let i = 0; i < 20; i++) wires.push(at(i / 20), at((i + 1) / 20));
    for (let i = 1; i < 12; i++) {
      const size = 0.75 + 0.6 * Math.abs(wave(i * 2.7 + d, 3));
      bulbs.push(new THREE.Matrix4().makeTranslation(at((i + 0.3 * wave(i + d, 1)) / 12).add(new THREE.Vector3(0, -0.28 * size, 0))).scale(new THREE.Vector3(size, size * 1.2, size)));
    }
  }
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 12, 8), paint("lamp", { color: new THREE.Color("#ffd592") }), bulbs.length);
  bulbs.forEach((m, i) => lamp.setMatrixAt(i, m));
  const wire = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 4), paint("ink", { color: new THREE.Color("#2a2436") }), wires.length / 2);
  for (let i = 0; i < wires.length; i += 2) wire.setMatrixAt(i / 2, between(wires[i], wires[i + 1]));
  lamp.frustumCulled = wire.frustumCulled = false;
  return group.add(lamp, wire);
}

/** Stretches a unit cylinder between two points. */
export function between(a: THREE.Vector3, b: THREE.Vector3, width = 1) {
  const along = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), turn, new THREE.Vector3(width, along.length(), width));
}

export async function buildWorld() {
  const world = new THREE.Scene();
  const roll = random(5);
  const spots: Record<string, Spot[]> = {};
  const put = (name: string, spot: Spot) => (spots[name] ??= []).push(spot);

  world.add(cliff(-1), cliff(1));
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), paint("sea"));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, SEA, -2000);
  world.add(sea);

  // Homes and trees along every terrace.
  const houses = ["house-a", "house-b", "house-c", "house-d", "house-e"];
  const trees = ["tree-pine", "tree-pine", "tree-blossom", "tree-cypress"];
  for (const side of [-1, 1])
    for (let level = 1; level < LEVELS.length; level++)
      for (let d = -40 + roll() * 10; d < 640; d += 11 + roll() * 9 + Math.max(0, d - 250) * 0.03) {
        const x = wall(side, level, d);
        const turn = (side * -Math.PI) / 2 + (roll() - 0.5) * 0.3;
        const y = crest(d, level);
        if (roll() < 0.66) put(houses[Math.floor(roll() * 5)], { x: side * (x + 4.4), y: y - 0.5, d, turn, scale: 0.9 + roll() * 0.3 });
        for (let i = 0; i < 2; i++) put(trees[Math.floor(roll() * 4)], { x: side * (x + 0.9 + roll()), y: y - 0.2, d: d + 6 + i * 3 + roll() * 2, turn: roll() * 6, scale: 0.8 + roll() * 0.7 });
      }
  // Solar fans stand on the plateau and lean over the water further out.
  for (const side of [-1, 1])
    for (let d = 30 + (side > 0 ? 26 : 0); d < 700; d += 74 + roll() * 40) put("solar-fan", { x: side * (wall(side, 6, d) + 6 + roll() * 12), y: crest(d, 6), d, turn: side * -0.55 + (roll() - 0.5) * 0.4, scale: 1.25 + roll() * 0.9 });
  for (const [x, y, d, turn, scale] of [[56, 4, 120, -0.6, 1.3], [-58, -20, 268, 0.4, 1.7], [62, -20, 236, -0.4, 1.5], [70, -35, 330, -0.3, 2.0]]) put("solar-fan", { x, y, d, turn, scale });

  for (const [side, d, level] of [[-1, 62, 2], [1, 40, 2], [1, 92, 3], [-1, 148, 3], [1, 190, 2], [-1, 226, 2], [1, 270, 3]])
    put("steam-mains", { x: side * (wall(side, level, d) - 0.5), y: crest(d, level) - 14, d, turn: (side * -Math.PI) / 2, scale: 1.05 });

  // The market bridge under the first swing.
  const planks = Math.ceil((MARKET.to - MARKET.from + 4) / 1.2);
  const deck = new THREE.InstancedMesh(new THREE.BoxGeometry(19, 0.8, 1.17), paint("wood", { color: new THREE.Color("#a27a6d") }), planks);
  for (let i = 0; i < planks; i++) deck.setMatrixAt(i, matrixAt({ x: (roll() - 0.5) * 0.3, y: MARKET.y - 0.4, d: MARKET.from - 2 + i * 1.2 }));
  deck.frustumCulled = false;
  world.add(deck);
  for (const side of [-1, 1])
    ["stall-red", "stall-gold", "stall-red", "stall-purple", "stall-gold", "stall-red", "stall-purple"].forEach((stall, i) =>
      put(side > 0 ? stall : ["stall-gold", "stall-red", "stall-purple"][i % 3], {
        x: side * (6.7 + roll() * 0.9),
        y: MARKET.y,
        d: MARKET.from + 3 + i * 6.3 + (roll() - 0.5) * 1.6,
        turn: (side * -Math.PI) / 2 + (roll() - 0.5) * 0.28,
        scale: 0.82 + roll() * 0.36,
      }),
    );
  for (let i = 0; i < 24; i++) put(["people-a", "people-b", "people-c", "people-d"][i % 4], { x: (i % 3 ? 1 : -1) * (roll() < 0.7 ? 2.6 + roll() * 1.2 : roll() * 1.5), y: MARKET.y, d: MARKET.from + 1 + Math.floor(i / 3) * 5.4 + roll() * 3, turn: roll() * 6, scale: 0.94 + roll() * 0.12 });
  for (const d of [MARKET.from + 6, MARKET.to - 6]) put("pier", { x: 0, y: MARKET.y - 0.8, d, scale: 1.15 });
  world.add(lanterns());

  // The crossing viaduct that holds the first anchor, and the line to the sea.
  for (let i = -4; i <= 4; i++) put("viaduct", { x: i * 24 + 0.6, y: VIADUCT.rail, d: VIADUCT.d, turn: Math.PI / 2 });
  for (const x of [-23.4, 29]) put("pier", { x, y: VIADUCT.rail - 3.1, d: VIADUCT.d, turn: Math.PI / 2, scale: 1.1 });
  for (let d = -48; d < 700; d += 24) {
    put("viaduct", { x: TRACK.x, y: TRACK.rail, d });
    if (d % 48 === 0) put("pier", { x: TRACK.x, y: TRACK.rail - 3.1, d });
  }

  world.add(await single("rooftop", { x: 0, y: 0, d: 0 }));
  const tower = new THREE.Mesh(new THREE.BoxGeometry(12.6, 60, 27.6), paint("concrete", { color: new THREE.Color("#8b7f92") }));
  tower.position.set(0, -43, -11);
  world.add(tower);
  world.add(await single("football-pitch", { x: -22, y: -13, d: 104, turn: Math.PI }));
  world.add(await single("sky-pool", { x: -23, y: 5, d: 90, turn: Math.PI }));
  world.add(await single("canopy-truss", { x: ANCHORS[1].point.x, y: ANCHORS[1].point.y, d: -ANCHORS[1].point.z, turn: Math.PI }));
  world.add(await single("football-pitch", { x: 44, y: -30, d: 285, scale: 1.1 }));

  for (const [x, d, s] of [[-30, 330, 1], [28, 420, 1.3], [-95, 470, 1.4], [90, 560, 1.5], [-20, 620, 1.7], [160, 480, 1.3], [-170, 640, 1.8]]) put("sea-farm", { x, y: SEA, d, scale: s });

  world.add(...[[-1, 74, 5, 6], [1, 128, 4, 7], [-1, 176, 5, 8], [1, 212, 5, 7], [-1, 262, 4, 9], [1, 330, 5, 10]].map(([s, d, l, w]) => waterfall(s, d, l, w)));
  world.add(
    ribbon([[-30, -14, 96], [-14, -20, 104], [4, -14, 120], [14, -20, 142], [34, -13, 160]], 5),
    ribbon([[-60, -18, 250], [-30, -26, 262], [0, -20, 275], [30, -28, 290], [70, -20, 310]], 9),
    ribbon([[90, 34, 330], [50, 44, 345], [5, 34, 360], [-40, 46, 375], [-90, 36, 400]], 8),
    ribbon([[-70, 4, 300], [-30, -10, 330], [20, 0, 350], [60, -14, 390], [110, -4, 420]], 13),
    ribbon([[30, -24, 30], [14, -30, 48], [-6, -25, 66], [-24, -31, 84]], 6),
    wind(),
  );

  for (const [name, places] of Object.entries(spots)) world.add(await scatter(name, places));

  const trains = await buildTrains();
  world.add(...trains.objects);
  const flock = await buildBirds();
  world.add(flock.object);
  return { world, update: (t: number) => (trains.update(t), flock.update(t)) };
}

async function buildTrains() {
  const cars = 7;
  const make = async () => {
    const train = new THREE.Group();
    const nose = await scatter("train-nose", [{ x: 0, y: 0, d: -9 }]);
    const body = await scatter("train-car", Array.from({ length: cars }, (_, i) => ({ x: 0, y: 0, d: -27.2 - i * 18 })));
    return train.add(nose, body);
  };
  const main = await make();
  const crossing = await make();
  return {
    objects: [main, crossing],
    update(t: number) {
      main.position.set(TRACK.x, TRACK.rail, -trainNose(t));
      // Passes overhead just as the first swing bottoms out.
      crossing.rotation.y = -Math.PI / 2;
      crossing.position.set(-34 + (t - 1.9) * 30, VIADUCT.rail, -VIADUCT.d);
    },
  };
}

async function buildBirds() {
  const roll = random(31);
  const count = 26;
  const birds = Array.from({ length: count }, () => ({ x: (roll() - 0.5) * 46, y: (roll() - 0.5) * 12, d: roll() * 40, beat: roll() * 6 }));
  const model = await load("bird");
  let geometry: THREE.BufferGeometry | undefined;
  model.traverse((node) => {
    if (node instanceof THREE.Mesh) geometry = node.geometry;
  });
  const mesh = new THREE.InstancedMesh(geometry!, paint("ink", { color: new THREE.Color("#2a2436") }), count);
  mesh.frustumCulled = false;
  return {
    object: mesh,
    update(t: number) {
      birds.forEach((b, i) => {
        const flap = Math.sin(t * 11 + b.beat);
        const m = matrixAt({ x: 6 + b.x + t * 2.4, y: 16 + b.y + flap * 0.12, d: 196 + b.d + t * 3, turn: -0.7, scale: 1.9 });
        mesh.setMatrixAt(i, m.multiply(new THREE.Matrix4().makeScale(1, 1 + flap * 2.6, 1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
