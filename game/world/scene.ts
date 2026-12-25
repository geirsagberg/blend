// Dresses the level: terraces in the sun on tall piers, stepped homes up the valley sides, brick streets and steam mains
// below, and the trains that join them. Everything stands on something: `floorAt` finds what is under a pier.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAMPS } from "../look/air";
import { drifting } from "../look/drift";
import { paint, shared } from "../look/paint";
import { type Box, CARS, FIRST_CAR, STAIRS, STREET, TRACK_LENGTH, TRAINS, alongTrack, beams, placeCar, solids } from "./level";
import { type Spot, load, matrixAt, scatter } from "./models";

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AMBER = [1, 0.55, 0.22];
const PALE = [1, 0.74, 0.46];
type Lamp = { at: THREE.Vector3; reach: number; color: THREE.Vector3 };

/** The lower city lies on this, and the estuary laps at its quay. */
const GROUND = STREET - 2;
const WATER = GROUND - 3;
const QUAY = -470;
/** The valley sides start here and climb 0.8 m for every meter. */
const FOOT = 114;
const SLOPE = 0.8;
const FLOOR = 3.2;

const boxAt = (x: number, top: number, z: number, width: number, height: number, depth: number): Box => ({
  center: new THREE.Vector3(x, top - height / 2, z), half: new THREE.Vector3(width / 2, height / 2, depth / 2), turn: new THREE.Quaternion(), surface: "wall",
});
const boxGeometry = ({ center, half, turn }: Box) => new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2).applyQuaternion(turn).translate(center.x, center.y, center.z);

const track = Array.from({ length: Math.round(TRACK_LENGTH / 6) }, (_, i) => {
  const at = alongTrack(i * 6, new THREE.Vector3());
  return { at, next: alongTrack(i * 6 + 6, new THREE.Vector3()) };
});
const clearOfTrack = (x: number, z: number, gap: number) => track.every(({ at }) => Math.hypot(at.x - x, at.z - z) > gap);

export async function buildWorld() {
  const world = new THREE.Scene();
  const air = new THREE.Scene();
  const roll = random(5);
  const lamps: Lamp[] = [];
  const light = (x: number, y: number, z: number, reach: number, color: number[], power = 1) =>
    lamps.push({ at: new THREE.Vector3(x, y, z), reach, color: new THREE.Vector3(...color).multiplyScalar(power) });

  const spots = new Map<string, THREE.Matrix4[]>();
  const place = (name: string, matrix: THREE.Matrix4) => spots.set(name, [...(spots.get(name) ?? []), matrix]);
  const put = (name: string, spot: Spot) => place(name, matrixAt(spot));

  // Boxes are gathered by what they are made of and drawn together.
  const built = new Map<string, Box[]>();
  const build = (surface: string, ...boxes: Box[]) => {
    built.set(surface, [...(built.get(surface) ?? []), ...boxes]);
  };
  // What Pim can touch is drawn from the same boxes that stop them.
  const fixed = solids.slice(0, FIRST_CAR);
  const of = (...surfaces: string[]) => fixed.filter((b) => surfaces.includes(b.surface));
  build("terrace", ...of("terrace"));
  build("wall", ...of("wall", "planter"));
  for (const { center, half } of of("pitch")) {
    const top = center.y + half.y;
    build("pitch", boxAt(center.x, top, center.z, half.x * 2 - 0.5, 0.3, half.z * 2 - 0.5));
    build("wall", boxAt(center.x, top - 0.02, center.z, half.x * 2, half.y * 2 - 0.02, half.z * 2));
  }
  build("street", ...of("street"));
  build("slab", ...of("bridge"));
  for (const { center, half } of of("fence")) {
    const [x, top, z] = [center.x, center.y + half.y, center.z];
    const long = half.z > half.x;
    build("net", boxAt(x, top, z, long ? 0.02 : half.x * 2, half.y * 2, long ? half.z * 2 : 0.02));
    for (const down of [0, 1.95, 3.6]) build("steel", boxAt(x, top - down, z, long ? 0.07 : half.x * 2, 0.07, long ? half.z * 2 : 0.07));
    const posts = Math.round(Math.max(half.x, half.z) / 1.5);
    for (let i = 0; i <= posts; i++) {
      const at = (i / posts) * 2 - 1;
      build("steel", boxAt(x + (long ? 0 : at * half.x), top + 0.08, z + (long ? at * half.z : 0), 0.11, half.y * 2 + 0.3, 0.11));
    }
  }
  build("facade", ...of("tower"));

  // ---------------------------------------------------------------- the lower city
  build("ground", boxAt(0, GROUND, (170 + QUAY) / 2, 2 * FOOT + 30, 8, 170 - QUAY));
  const blocks: Box[] = [];
  const free = (x: number, z: number, wide: number, deep: number) => [...blocks, ...of("tower", "street")].every((b) => Math.abs(b.center.x - x) > b.half.x + wide / 2 + 5 || Math.abs(b.center.z - z) > b.half.z + deep / 2 + 5);
  for (let i = 0; i < 2400; i++) {
    const x = (roll() - 0.5) * 2 * (FOOT - 12);
    const z = 120 - roll() * (105 - QUAY);
    // Large blocks first, then small ones in the gaps between them.
    const large = i < 700;
    const wide = large ? 12 + Math.floor(roll() * 5) * 3 : 9;
    const deep = large ? 12 + Math.floor(roll() * 6) * 3 : 9 + Math.floor(roll() * 3) * 3;
    if (Math.abs(x) + wide / 2 > FOOT - 4 || z - deep / 2 < QUAY + 8 || !clearOfTrack(x, z, 9 + Math.max(wide, deep) * 0.6) || !free(x, z, wide, deep)) continue;
    blocks.push(boxAt(x, GROUND + FLOOR * (3 + Math.floor(roll() * (Math.abs(x) < 50 ? 4 : 8))) + 0.8, z, wide, 60, deep));
  }
  build("facade", ...blocks);
  for (const { center, half } of [...blocks]) {
    const top = center.y + half.y;
    build("roof", boxAt(center.x, top + 0.1, center.z, half.x * 2 - 0.8, 0.3, half.z * 2 - 0.8));
    for (const s of [-1, 1]) build("brick_dark", boxAt(center.x + s * (half.x - 0.2), top + 0.9, center.z, 0.4, 1, half.z * 2), boxAt(center.x, top + 0.9, center.z + s * (half.z - 0.2), half.x * 2, 1, 0.4));
    if (roll() < 0.6) build("brick", boxAt(center.x + (roll() - 0.5) * half.x, top + 2.6, center.z + (roll() - 0.5) * half.z, 3, 2.6, 3.6));
  }

  /** The highest thing under a point, to stand a pier on. */
  const floorAt = (x: number, z: number, under: number) =>
    [...fixed, ...blocks].reduce((best, { center, half }) => {
      const top = center.y + half.y;
      return Math.abs(center.x - x) < half.x && Math.abs(center.z - z) < half.z && top < under - 1 ? Math.max(best, top) : best;
    }, GROUND);
  const pier = (surface: string, x: number, top: number, z: number, width: number) => {
    const foot = floorAt(x, z, top);
    build(surface, boxAt(x, top, z, width, top - foot, width), boxAt(x, foot + 0.5, z, width + 0.9, 0.5, width + 0.9));
    return foot;
  };
  /** A slab on piers, with a beam across each pair. */
  const carry = ({ center, half }: Box) => {
    const under = center.y - half.y;
    const rows = Math.max(2, Math.ceil((half.z * 2 - 5) / 13) + 1);
    for (let i = 0; i < rows; i++) {
      const z = center.z + (half.z - 2.5) * ((i / (rows - 1)) * 2 - 1);
      build("concrete", boxAt(center.x, under, z, half.x * 2 - 1.2, 1.5, 1.7));
      for (const s of half.x > 5 ? [-1, 1] : [0]) if (clearOfTrack(center.x + s * (half.x - 2.6), z, 3)) pier("concrete", center.x + s * (half.x - 2.6), under - 1, z, 1.8);
    }
  };

  // ---------------------------------------------------------------- terraces
  for (const slab of of("terrace", "pitch")) if (slab.half.y > 1.2) carry(slab);
  // Workshops hang between the piers under the decks, on a floor of their own.
  const HALL = 9.6;
  const workshop = (x0: number, x1: number, z0: number, z1: number, top: number, sides: ("left" | "right" | "front")[]) => {
    const [x, z, wide, deep] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    build("brick", boxAt(x, top, z, wide - 1, HALL, deep - 1));
    build("concrete", boxAt(x, top - HALL, z, wide + 0.4, 0.9, deep + 0.4));
    for (const side of sides) {
      const long = side === "front" ? wide : deep;
      const bays = Math.round(long / 7);
      const turn = { left: -Math.PI / 2, right: Math.PI / 2, front: Math.PI }[side];
      for (let i = 0; i < bays; i++) {
        const at = ((i + 0.5) / bays - 0.5) * long;
        const spot = side === "front" ? { x: x + at, z: z0 } : { x: side === "left" ? x0 : x1, z: z + at };
        place("hall-bay", matrixAt({ ...spot, y: top - HALL, turn }).scale(new THREE.Vector3(long / bays / 7, 1, 1)));
      }
    }
  };
  workshop(-8.4, 8.4, -25.5, 33.5, 37, ["left", "right", "front"]);
  workshop(8.4, 13, -20.5, 4.5, 37, ["right", "front"]);
  workshop(-12.4, 12.4, -101.5, -66.5, 35, ["left", "right", "front"]);
  for (const box of of("planter")) {
    const { x, z } = box.center;
    const y = box.center.y + box.half.y;
    put("tree", { x, y, z: z + 0.8, turn: z, scale: 0.8 + 0.2 * roll() });
    for (const at of [-1.7, 0.2, 1.8]) put("bush", { x, y, z: z + at, turn: Math.PI / 2, scale: 0.8 });
  }
  const people = crowd(roll);
  for (const [x, y, z] of [[5.8, 40, 7], [-5, 40, -13], [11, 40, -12], [-6.8, 39, -44], [5.5, 41, -56]]) people.gather(x, y, z);
  people.match(0, 38, -84);
  put("goal", { x: 11.4, y: 38, z: -84, turn: Math.PI / 2 });
  put("goal", { x: -11.4, y: 38, z: -84, turn: -Math.PI / 2 });
  for (const [x, y, z, turn] of [[0, 45.2, -17.5, 0.12], [1, 44.6, -40, -0.2]]) {
    put("washing", { x, y, z, turn, scale: 1.45 });
    // The posts stand where the line ends.
    for (const s of [-1, 1]) {
      const [px, pz] = [x + s * 8.7 * Math.cos(turn), z - s * 8.7 * Math.sin(turn)];
      const foot = floorAt(px, pz, y);
      build("steel", boxAt(px, y + 0.1, pz, 0.12, y + 0.1 - foot, 0.12));
    }
  }
  put("solar-fan", { x: 12, y: 40, z: -16, turn: 0.35, scale: 0.72 });
  // More of the upper city, each deck with a garden and a fan.
  for (const [x, top, z, wide, deep, fan] of [[-40, 33, -34, 24, 30, 1.1], [52, 27, -26, 24, 26, 1], [-40, 27, -118, 22, 34, 1.05], [40, 25, -128, 20, 26, 0.95], [-58, 24, -200, 24, 40, 1.2], [58, 31, 40, 26, 34, 1.1], [-58, 38, 60, 0, 0, 0]]) {
    if (!wide) continue;
    const slab = boxAt(x, top, z, wide, 2.6, deep);
    build("terrace", slab);
    for (const s of [-1, 1]) build("wall", boxAt(x + s * (wide / 2 - 0.2), top + 1.05, z, 0.4, 1.05, deep), boxAt(x, top + 1.05, z + s * (deep / 2 - 0.2), wide, 1.05, 0.4));
    carry(slab);
    put("solar-fan", { x: x * 1.04, y: top, z: z + deep * 0.22, turn: Math.atan2(-x, 120) * 0.6, scale: fan });
    for (let i = 0; i < 9; i++) put("tree", { x: x + (roll() - 0.5) * (wide - 5), y: top, z: z + (roll() - 0.5) * (deep - 5), turn: roll() * 6, scale: 0.8 + roll() * 0.5 });
    for (let i = 0; i < deep / 2 - 1; i++) for (const s of [-1, 1]) put("bush", { x: x + s * (wide / 2 - 0.3), y: top + 1, z: z - deep / 2 + 1.5 + i * 2, turn: (s * Math.PI) / 2, scale: 0.9 + roll() * 0.4 });
  }

  // ---------------------------------------------------------------- homes on the valley sides
  for (const side of [-1, 1]) {
    const turn = (-side * Math.PI) / 2;
    let z = 150;
    while (z > QUAY - 150) {
      const bays = 4 + Math.floor(roll() * 5);
      const back = roll() * 14;
      const rows = 13 + Math.floor(roll() * 13);
      const foot = GROUND + 3 + back * SLOPE;
      for (let r = 0; r < rows; r++) {
        const shift = roll() * 5;
        for (let b = 0; b < bays; b++) {
          // The top floors thin out, so no two roofs end alike.
          if (r > rows - 4 && (b * 7 + r * 3) % 5 < r - rows + 4) continue;
          const at = z - 3 - b * 6 + shift;
          if (roll() < 0.12) {
            put("far-tree", { x: side * (FOOT + 6 + back + (r * FLOOR) / SLOPE), y: foot + r * FLOOR, z: at, turn: roll() * 6, scale: 0.7 });
            continue;
          }
          const x = side * (FOOT + 4 + back + (r * FLOOR) / SLOPE);
          put("home-bay", { x, y: foot + r * FLOOR, z: at, turn });
          if (roll() < 0.7) put("bush", { x: x + side * 0.45, y: foot + r * FLOOR + 0.42, z: at + (roll() - 0.5) * 3, turn, scale: 0.9 + roll() * 0.7 });
          if (r > rows - 5 && roll() < 0.3) put("far-tree", { x: x + side * 4, y: foot + (r + 1) * FLOOR - 0.36, z: at, turn: roll() * 6, scale: 0.7 });
        }
      }
      build("wall", boxAt(side * (FOOT + 7.5 + back), foot - 0.3, z - bays * 3, 7, 14, bays * 6));
      z -= bays * 6;
      for (let i = 0; i < 16; i++) {
        const up = 4 + roll() * 120;
        put("far-tree", { x: side * (FOOT + up), y: GROUND + up * SLOPE - 1.2, z: z - 1 - roll() * 7, turn: roll() * 6, scale: 0.9 + roll() * 0.7 });
      }
      z -= 9;
      // Woods grow over the crest, above the last homes.
      for (let i = 0; i < 44; i++) {
        const up = Math.max((rows + 1) * 4 + back, 134 - roll() ** 2 * 80);
        put("far-tree", { x: side * (FOOT + up), y: GROUND + up * SLOPE - 2.6, z: z + roll() * (bays * 6 + 9), turn: roll() * 6, scale: 1.2 + roll() * 1.3 });
      }
    }
  }

  // ---------------------------------------------------------------- beams and rails
  beams.forEach(({ a, b, bridge }) => {
    const along = b.clone().sub(a);
    const length = along.length();
    const bays = Math.round(length / 4);
    const turn = Math.atan2(-along.z, along.x);
    for (let i = 0; i < bays; i++) {
      const at = a.clone().addScaledVector(along, (i + 0.5) / bays);
      place("beam-bay", matrixAt({ x: at.x, y: at.y, z: at.z, turn }).scale(new THREE.Vector3(length / bays / 4, 1, 1)));
    }
    const low = a.y < 25;
    for (const end of [a, b]) pier(low ? "steel" : "concrete", end.x, end.y + (low ? 1.7 : 1.9), end.z, low ? 0.9 : 1.7);
    if (bridge) {
      // A footbridge from house to house.
      const flat = (surface: string, side: number, up: number, wide: number, thick: number) => {
        const middle = a.clone().add(b).multiplyScalar(0.5);
        const box = boxAt(middle.x - (side * along.z) / length, a.y + up, middle.z + (side * along.x) / length, length + 4, thick, wide);
        build(surface, { ...box, turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn) });
      };
      for (const side of [-1.2, 1.2]) {
        for (const up of [2.6, 3.15]) flat("steel", side, up, 0.06, 0.06);
        for (let i = 0; i <= bays * 2; i++) {
          const at = a.clone().addScaledVector(along, i / (bays * 2));
          build("steel", boxAt(at.x - (side * along.z) / length, a.y + 3.15, at.z + (side * along.x) / length, 0.06, 1.15, 0.06));
        }
      }
      for (const k of [0.3, 0.72]) people.gather(a.x + along.x * k, a.y + 2.05, a.z + along.z * k, 0.35);
      return;
    }
    // The others carry a main. It comes up from the streets at one end and goes back down at the other.
    for (let i = 0; i < bays; i++) {
      const at = a.clone().addScaledVector(along, (i + 0.5) / bays);
      place("truss-main", matrixAt({ x: at.x, y: at.y, z: at.z, turn }).scale(new THREE.Vector3(length / bays / 4, 1, 1)));
    }
    for (const [end, way, facing] of [[a, -1, turn + Math.PI], [b, 1, turn]] as const) {
      put("truss-main-end", { x: end.x, y: end.y, z: end.z, turn: facing });
      const [x, z] = [end.x + (way * 2.1 * along.x) / length, end.z + (way * 2.1 * along.z) / length];
      const foot = floorAt(x, z, end.y);
      for (let y = end.y - 4; y > foot - 4; y -= 4) put("main-drop", { x, y, z, turn: facing });
      build("concrete_dark", boxAt(x, foot + 0.4, z, 2, 0.6, 2));
    }
    if (low) for (const k of [0.25, 0.75]) light(THREE.MathUtils.lerp(a.x, b.x, k), a.y - 0.6, THREE.MathUtils.lerp(a.z, b.z, k), 15, AMBER, 0.4);
  });
  track.forEach(({ at, next }, i) => {
    const m = new THREE.Matrix4().lookAt(next, at, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    place("rail-bay", m.setPosition(at.clone().add(next).multiplyScalar(0.5)));
    if (i % 5) return;
    build("concrete", boxAt(at.x, at.y - 1.75, at.z, 3.6, 0.9, 3.6));
    const foot = pier("concrete", at.x, at.y - 2.5, at.z, 2);
    // High up and where it runs straight, the line is a viaduct.
    const span = track[i + 5];
    if (!span) return;
    const middle = at.clone().add(span.at).multiplyScalar(0.5);
    const strays = track[i + 2].at.clone().add(track[i + 3].at).multiplyScalar(0.5).sub(middle).setY(0).length();
    if (at.y - foot < 15 || strays > 1.3) return;
    const arch = new THREE.Matrix4().lookAt(span.at, at, new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    place("viaduct-arch", arch.scale(new THREE.Vector3(1, 1, at.distanceTo(span.at) / 30)).setPosition(middle));
  });

  // ---------------------------------------------------------------- the street
  const vents: { at: THREE.Vector3; size: number; rise: number }[] = [];
  for (const [i, { center, half }] of of("tower").entries()) {
    const side = Math.sign(center.x - 6);
    const face = center.x - side * half.x;
    const top = center.y + half.y;
    const turn = (-side * Math.PI) / 2;
    const floors = Math.floor((top - STREET) / FLOOR);
    // Every other house has a workshop at the bottom, as tall as three floors.
    const hall = i % 4 === 0 || i % 4 === 3;
    if (hall) for (const dz of [-7, 0, 7]) put("hall-bay", { x: face - side * 0.45, y: STREET, z: center.z + dz, turn });
    for (let floor = hall ? 3 : 0; floor < floors; floor++)
      for (let b = 0; b < 7; b++) {
        const z = center.z + (b - 3) * 3;
        const door = beams.some(({ a, b, bridge }) => bridge && Math.abs((side < 0 ? a : b).z - z) < 1 && Math.abs(a.y + 2.05 - STREET - floor * FLOOR) < 0.5);
        if (door) light(face - side * 1, STREET + floor * FLOOR + 2.6, z, 9, AMBER, 0.7);
        const kind = door ? "door-bay" : floor === 0 ? "shop-bay" : (b * 3 + floor * 5 + i) % 7 === 0 && floor < floors - 1 ? "balcony-bay" : "street-bay";
        put(kind, { x: face - side * 0.24, y: STREET + floor * FLOOR, z, turn });
      }
    build("slab", boxAt(center.x, top + 0.02, center.z, half.x * 2 + 0.9, 0.5, half.z * 2 + 0.9));
    put("roof-top", { x: center.x, y: top, z: center.z });
    vents.push({ at: new THREE.Vector3(center.x + 4.3, top + 2.8, center.z - 6.5), size: 5, rise: 13 });
    if (hall) for (const dz of [-7, 0, 7]) light(face - side * 1.7, STREET + 3.6, center.z + dz, 13, AMBER, 1.1);
    else for (const dz of [-6, 6]) light(face - side * 1.6, STREET + 2.4, center.z + dz, 13, PALE, 0.7);
  }
  // A main runs the length of the street beside the stalls, and dives under it at both ends.
  for (let z = -166; z > -380; z -= 12) put("main-run", { x: -15.6, y: STREET, z });
  put("main-end", { x: -15.6, y: STREET, z: -160, turn: Math.PI });
  put("main-end", { x: -15.6, y: STREET, z: -376 });
  vents.push({ at: new THREE.Vector3(-15.6, STREET + 0.6, -159), size: 4, rise: 8 }, { at: new THREE.Vector3(-15.6, STREET + 0.6, -377), size: 4, rise: 8 });

  const stalls = ["stall-red", "stall-gold", "stall-purple"];
  for (const [i, box] of of("stall").entries()) {
    const { x, z } = box.center;
    // Every row faces open ground: the lane, the swing or the track.
    const way = x < -5 || (x > 3 && x < 20) ? 1 : -1;
    put(stalls[i % 3], { x, y: STREET, z, turn: (way * Math.PI) / 2 });
    light(x + way * 2.4, STREET + 2.3, z, 13, AMBER, 0.7);
    if (i % 2) continue;
    if (x < 3) people.gather(x + way * 4.5, STREET, z + roll() * 5);
    vents.push({ at: new THREE.Vector3(x, STREET + 3.4, z), size: 2.6, rise: 6 });
  }

  // ---------------------------------------------------------------- the station
  // A brick hall whose roof is level with the roofs of the trains.
  for (const { center, half } of of("stop")) {
    const top = center.y + half.y;
    const [wide, high, deep] = [half.x * 2, half.y * 2, half.z * 2];
    const face = center.x - half.x;
    if (high < 1.5) {
      build("slab", boxAt(center.x, top, center.z, wide, 0.3, deep));
      build("concrete", boxAt(center.x, top - 0.3, center.z, wide - 0.3, high - 0.3, deep - 0.3));
      for (let z = center.z - half.z + 1.5; z < center.z + half.z; z += 7.2) pier("concrete", center.x, top - 1, z, 1);
      continue;
    }
    build("slab", boxAt(center.x, top, center.z, wide + 0.6, 0.35, deep));
    build("brick", boxAt(center.x, top - 0.35, center.z, wide - 0.3, high - 0.35, deep));
    for (const k of [-1, 0, 1]) place("hall-bay", matrixAt({ x: face - 0.3, y: STREET, z: center.z + (k * deep) / 3, turn: -Math.PI / 2 }).scale(new THREE.Vector3(deep / 21, 1, 1)));
    for (let k = 0; k < 8; k++) place("arch-bay", matrixAt({ x: face - 0.09, y: STREET + 10.2, z: center.z + ((k - 3.5) * deep) / 8, turn: -Math.PI / 2 }).scale(new THREE.Vector3(deep / 24, 1, 1)));
    for (const k of [-1, 0, 1]) light(face - 1.7, STREET + 3.6, center.z + (k * deep) / 3, 13, AMBER, 1.1);
  }
  const PLATFORM = STAIRS[1].top;
  for (let z = -326; z > -348; z -= 5) {
    // Waiting rooms behind the platform, with a lamp over each door.
    build("window", boxAt(14.4, PLATFORM + 2.2, z, 0.08, 1.4, 2.4));
    build("steel", boxAt(14.42, PLATFORM + 2.3, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 0.82, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 2.2, z, 0.12, 1.4, 0.07));
    light(15.6, PLATFORM + 2.1, z - 2.5, 9, PALE, 0.8);
    build("lamp", boxAt(14.6, PLATFORM + 2.2, z - 2.5, 0.3, 0.16, 0.3));
  }
  build("cream", boxAt(16.95, PLATFORM + 0.015, -337.75, 0.22, 0.03, 28.5));
  for (const z of [-327, -334, -343]) people.gather(15.5, PLATFORM, z);
  // Stairs on solid brick, with windows under the higher part.
  of("stair").forEach(({ center, half, turn }, i) => {
    const { x, wide, top, head, foot } = STAIRS[i];
    const [rise, run] = [top - STREET, head - foot];
    const steps = Math.round(rise / 0.18);
    for (let k = 0; k < steps; k++) {
      const [y, z] = [top - (rise * (k + 0.5)) / steps, head - (run * (k + 0.5)) / steps];
      build("slab", boxAt(x, y, z, wide, 0.1, Math.abs(run) / steps));
      build("brick", boxAt(x, y - 0.1, z, wide - 0.1, y - 0.1 - STREET, Math.abs(run) / steps));
    }
    for (const s of [-1, 1]) {
      const rail = (surface: string, up: number, thick: number) => build(surface, { center: center.clone().add(new THREE.Vector3(s * (half.x + 0.05), 0.5 + up, 0)), half: new THREE.Vector3(thick / 2, thick / 2, half.z), turn, surface: "stair" });
      rail("concrete", 0.05, 0.3);
      rail("steel", 1.15, 0.07);
      rail("steel", 0.65, 0.05);
      const posts = Math.round(Math.abs(run) / 2.6);
      for (let k = 0; k <= posts; k++) build("steel", boxAt(x + s * (half.x + 0.05), top - (rise * k) / posts + 1.15, head - (run * k) / posts, 0.07, 1.2, 0.07));
    }
    for (let k = 0; k < 4; k++) {
      const down = 1.7 + k * 3.1;
      for (let y = STREET + 0.3; y + 4 < top - (rise * (down + 1.5)) / Math.abs(run); y += 3.8) put("arch-bay", { x: x - wide / 2 - 0.19, y, z: head - Math.sign(run) * down, turn: -Math.PI / 2 });
    }
  });

  // ---------------------------------------------------------------- the land around
  for (const side of [-1, 1]) {
    // The hill the homes are cut into, just under their floors.
    const long = 170 - QUAY + 190;
    const hill = new THREE.Mesh(new THREE.BoxGeometry(172, 40, long).translate(86, -20, 0), paint("hillside"));
    if (side < 0) hill.scale.x = -1;
    hill.rotation.z = side * Math.atan(SLOPE);
    hill.position.set(side * (FOOT + 2), GROUND - 1.5, 170 - long / 2);
    hill.receiveShadow = true;
    world.add(hill);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2600).rotateX(-Math.PI / 2).translate(0, WATER, QUAY - 1290), paint("water"));
  world.add(water, ridge(1500, 70, 1), ridge(2100, 190, 2));

  for (const [surface, boxes] of built) {
    const mesh = new THREE.Mesh(mergeGeometries(boxes.map(boxGeometry)), paint(surface));
    mesh.castShadow = mesh.receiveShadow = surface !== "ground" && surface !== "net";
    mesh.receiveShadow = true;
    world.add(mesh);
  }
  world.add(...(await Promise.all([...spots].map(([name, places]) => scatter(name, places)))).map((made) => made.group));

  const plumes = steam(vents);
  air.add(plumes.mesh);

  // ---------------------------------------------------------------- things that move
  const noses = await scatter("train-nose", Array.from({ length: TRAINS }, () => new THREE.Matrix4()), "moves");
  const bodies = await scatter("train-car", Array.from({ length: TRAINS * (CARS - 1) }, () => new THREE.Matrix4()), "moves");
  const birds = await flock();
  world.add(noses.group, bodies.group, birds.mesh, await people.arrive());

  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();
  const headlights = Array.from({ length: TRAINS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 24, color: new THREE.Vector3(1, 0.85, 0.62) }));
  const interiors = Array.from({ length: TRAINS * CARS }, (): Lamp => ({ at: new THREE.Vector3(), reach: 11, color: new THREE.Vector3(1, 0.66, 0.34).multiplyScalar(0.45) }));
  const all = [...lamps, ...headlights, ...interiors];

  return {
    world,
    air,
    update(time: number, eye: THREE.Vector3, speed: number) {
      people.update(time, eye, speed);
      for (let train = 0; train < TRAINS; train++)
        for (let car = 0; car < CARS; car++) {
          placeCar(train, car, time, position, turn);
          matrix.compose(position, turn, one);
          interiors[train * CARS + car].at.set(0, 2.2, 0).applyMatrix4(matrix);
          if (car) bodies.move(train * (CARS - 1) + car - 1, matrix);
          else {
            noses.move(train, matrix);
            headlights[train].at.set(0, 1.6, -12).applyMatrix4(matrix);
          }
        }
      birds.update(time);
      plumes.update(time, eye);
      chooseLamps(all, eye);
    },
  };
}

/** A line of hills around the estuary. */
function ridge(radius: number, height: number, seed: number) {
  const steps = 260;
  const rise = (a: number) => {
    let h = 0;
    for (let k = 1; k < 7; k++) h += Math.sin(a * (2 ** k + seed) + seed * k * 1.7) / 1.7 ** k;
    return height * Math.max(0.06, 0.45 + 0.55 * h);
  };
  const vertices: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    for (const [out, up] of [[0, 0], [0.12, 0.55], [0.3, 1]]) vertices.push(Math.sin(a) * radius * (1 + out), WATER - 4 + rise(a) * up, -200 - Math.cos(a) * radius * (1 + out));
    if (i < steps) for (const k of [0, 1]) index.push(i * 3 + k, i * 3 + 3 + k, i * 3 + 1 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k);
  }
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3)).setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, paint("rock"));
}

/** The nearest lamps light the scene. Each fades in with distance, so none of them pops. */
function chooseLamps(lamps: Lamp[], eye: THREE.Vector3) {
  const near = lamps
    .map((lamp) => ({ lamp, d: lamp.at.distanceTo(eye) - lamp.reach }))
    .sort((a, b) => a.d - b.d)
    .slice(0, LAMPS + 1);
  const edge = near[LAMPS].d;
  for (let i = 0; i < LAMPS; i++) {
    const { lamp, d } = near[i];
    shared.uLamp.value[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
    shared.uLampColor.value[i].copy(lamp.color).multiplyScalar(THREE.MathUtils.smoothstep(edge - d, 0, 14));
  }
}

/** Puffs that swell as they rise, and always face Pim. */
function steam(vents: { at: THREE.Vector3; size: number; rise: number }[]) {
  const each = 4;
  const { mesh } = drifting("puff", vents.length * each);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    update(time: number, eye: THREE.Vector3) {
      vents.forEach((vent, v) => {
        for (let i = 0; i < each; i++) {
          const life = (time * 0.11 + v * 0.37 + i / each) % 1;
          at.copy(vent.at);
          at.y += life * vent.rise;
          at.x += life * (1.2 + Math.sin(life * 4 + v) * 1.6);
          const size = vent.size * Math.sin(Math.min(1, life * 1.1) * Math.PI) ** 0.6 * (0.4 + life * 1.1);
          matrix.lookAt(eye, at, up).scale(new THREE.Vector3(size, size, size)).setPosition(at);
          mesh.setMatrixAt(v * each + i, matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

async function flock() {
  const roll = random(31);
  const count = 40;
  const birds = Array.from({ length: count }, () => ({ x: (roll() - 0.5) * 40, y: (roll() - 0.5) * 9, z: roll() * 36, beat: roll() * 6 }));
  const model = await load("bird");
  let geometry: THREE.BufferGeometry | undefined;
  model.traverse((node) => {
    if (node instanceof THREE.Mesh) geometry = node.geometry;
  });
  const mesh = new THREE.InstancedMesh(geometry!, paint("ink", { own: true }), count);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time: number) {
      // The flock circles the first terraces.
      const angle = time * 0.13;
      const spin = matrixAt({ x: -4 + Math.sin(angle) * 62, y: 60 + Math.sin(time * 0.3) * 5, z: -70 + Math.cos(angle) * 88, turn: angle + Math.PI / 2 });
      birds.forEach((b, i) => {
        const flap = Math.sin(time * 11 + b.beat);
        mesh.setMatrixAt(i, spin.clone().multiply(matrixAt({ x: b.x, y: b.y + flap * 0.12, z: b.z, scale: 1.7 })).multiply(new THREE.Matrix4().makeScale(1, 1 + flap * 2.6, 1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** People stand and talk, or play football. Those nearby turn to watch Pim go by, and some hop when it was close. */
function crowd(roll: () => number) {
  const KINDS = 6;
  /** Matches the stride drawn for runners, so their feet hold the ground. */
  const RUN = 3.2;
  type Person = { x: number; y: number; z: number; turn: number; now: number; cheer: number; laps?: { radius: number; way: number; start: number } };
  const standing: Person[][] = Array.from({ length: KINDS }, () => []);
  const running: Person[][] = Array.from({ length: KINDS }, () => []);
  const crews: { person: Person; index: number; move: (i: number, place: THREE.Matrix4) => void }[] = [];
  let last = 0;
  return {
    gather(x: number, y: number, z: number, room = 0.55) {
      const count = 3 + Math.floor(roll() * 2);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + roll() * 0.6;
        const r = room + roll() * 0.5;
        const turn = a + (roll() - 0.5);
        standing[Math.floor(roll() * KINDS)].push({ x: x + Math.sin(a) * r, y, z: z + Math.cos(a) * r, turn, now: turn, cheer: 0 });
      }
    },
    match(x: number, y: number, z: number) {
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const laps = { radius: 2.2 + roll() * 1.6, way: roll() < 0.5 ? -1 : 1, start: roll() * 6 };
        running[i % KINDS].push({ x: x + side * (5.2 + roll() * 3), y, z: z + (i - 3.5) * 3.2, turn: 0, now: 0, cheer: 0, laps });
      }
    },
    async arrive() {
      const group = new THREE.Group();
      for (const [set, runs] of [[standing, false], [running, true]] as const)
        for (const [kind, people] of set.entries()) {
          if (!people.length) continue;
          const model = await scatter(`person-${kind}`, people.map((p) => matrixAt(p)), runs ? "runs" : "moves");
          group.add(model.group);
          people.forEach((person, index) => crews.push({ person, index, move: model.move }));
        }
      return group;
    },
    update(time: number, eye: THREE.Vector3, speed: number) {
      const passed = Math.max(0, Math.min(0.1, time - last));
      last = time;
      for (const { person: p, index, move } of crews) {
        const distance = Math.hypot(p.x - eye.x, p.y + 1.6 - eye.y, p.z - eye.z);
        if (distance > 90) continue;
        if (p.laps) {
          const { radius, way, start } = p.laps;
          const a = start + (time * way * RUN) / radius;
          move(index, matrixAt({ x: p.x + Math.sin(a) * radius, y: p.y, z: p.z + Math.cos(a) * radius, turn: Math.atan2(-Math.cos(a) * way, Math.sin(a) * way) }));
          continue;
        }
        const near = distance < 16;
        const wanted = near ? Math.atan2(p.x - eye.x, p.z - eye.z) : p.turn;
        p.now += Math.atan2(Math.sin(wanted - p.now), Math.cos(wanted - p.now)) * Math.min(1, passed * (near ? 7 : 1.5));
        // One in three hops, once for every close pass.
        if (distance > 10) p.cheer = 0;
        else if (p.cheer || (distance < 6 && speed > 7 && index % 3 === 0)) p.cheer = Math.min(1, p.cheer + passed * 2.4);
        move(index, matrixAt({ x: p.x, y: p.y + Math.sin(p.cheer * Math.PI) * 0.14, z: p.z, turn: p.now }));
      }
    },
  };
}
