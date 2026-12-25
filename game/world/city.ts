// Lays out the city around the route as plain data: terraces on tall piers, stepped homes up the valley sides, brick streets
// and steam mains below. Everything stands on something: `floorAt` finds what is under a pier. What is laid out here is both
// drawn and solid, so nothing can look firm and give way. No rendering here.
import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { type Box, STAIRS, STREET, TRACK_LENGTH, alongTrack, beams, route } from "./level";
import { type Spot, boxAt, matrixAt, random } from "./place";
import { SHAPES } from "./shapes";

const AMBER = [1, 0.55, 0.22];
const PALE = [1, 0.74, 0.46];
/** A light that shines on what is near it. */
/** A place under the railway that Pom can hold, and the way across the track. */
export type Hold = { point: Vector3; side: Vector3 };
export type Vent = { at: Vector3; size: number; rise: number };
export type Lamp = { at: Vector3; reach: number; color: Vector3 };

/** The lower city lies on this, and the estuary laps at its quay. */
export const GROUND = STREET - 2;
export const WATER = GROUND - 3;
export const QUAY = -470;
/** The valley sides start here and climb 0.8 m for every meter. */
const FOOT = 114;
const SLOPE = 0.8;
const FLOOR = 3.2;


const track = Array.from({ length: Math.round(TRACK_LENGTH / 6) }, (_, i) => {
  const at = alongTrack(i * 6, new Vector3());
  return { at, next: alongTrack(i * 6 + 6, new Vector3()) };
});
const clearOfTrack = (x: number, z: number, gap: number) => track.every(({ at }) => Math.hypot(at.x - x, at.z - z) > gap);

function layOut() {
  const roll = random(5);
  const lamps: Lamp[] = [];
  const vents: Vent[] = [];
  /** Where people stand and talk, and how much room they keep between them. */
  const crowds: { at: Vector3; room: number }[] = [];
  const gather = (x: number, y: number, z: number, room = 0.55) => crowds.push({ at: new Vector3(x, y, z), room });
  const light = (x: number, y: number, z: number, reach: number, color: number[], power = 1) =>
    lamps.push({ at: new Vector3(x, y, z), reach, color: new Vector3(...color).multiplyScalar(power) });

  /** Everything Pim can touch, apart from the route itself. */
  const solid: Box[] = [];
  const spots = new Map<string, Matrix4[]>();
  const place = (name: string, matrix: Matrix4) => {
    const places = spots.get(name);
    if (places) places.push(matrix);
    else spots.set(name, [matrix]);
    solid.push(...(SHAPES[name] ?? []).map((shape) => shape(matrix)));
  };
  const put = (name: string, spot: Spot) => place(name, matrixAt(spot));

  // Boxes are gathered by what they are made of and drawn together.
  const built = new Map<string, Box[]>();
  /** Draws boxes that Pim passes through or that only dress a solid one. */
  const trim = (surface: string, ...boxes: Box[]) => {
    built.set(surface, [...(built.get(surface) ?? []), ...boxes]);
  };
  /** Draws boxes and makes them solid. */
  const build = (surface: string, ...boxes: Box[]) => {
    trim(surface, ...boxes);
    solid.push(...boxes.map((box) => ({ ...box, surface })));
  };
  const of = (...surfaces: string[]) => route.filter((b) => surfaces.includes(b.surface));
  trim("terrace", ...of("terrace"));
  trim("wall", ...of("wall", "planter"));
  for (const { center, half } of of("pitch")) {
    const top = center.y + half.y;
    trim("pitch", boxAt(center.x, top, center.z, half.x * 2 - 0.5, 0.3, half.z * 2 - 0.5));
    trim("wall", boxAt(center.x, top - 0.02, center.z, half.x * 2, half.y * 2 - 0.02, half.z * 2));
  }
  trim("street", ...of("street"));
  trim("slab", ...of("bridge"));
  for (const { center, half } of of("fence")) {
    const [x, top, z] = [center.x, center.y + half.y, center.z];
    const long = half.z > half.x;
    trim("net", boxAt(x, top, z, long ? 0.02 : half.x * 2, half.y * 2, long ? half.z * 2 : 0.02));
    for (const down of [0, 1.95, 3.6]) trim("steel", boxAt(x, top - down, z, long ? 0.07 : half.x * 2, 0.07, long ? half.z * 2 : 0.07));
    const posts = Math.round(Math.max(half.x, half.z) / 1.5);
    for (let i = 0; i <= posts; i++) {
      const at = (i / posts) * 2 - 1;
      trim("steel", boxAt(x + (long ? 0 : at * half.x), top + 0.08, z + (long ? at * half.z : 0), 0.11, half.y * 2 + 0.3, 0.11));
    }
  }
  trim("facade", ...of("tower"));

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
    [...route, ...blocks].reduce((best, { center, half }) => {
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
        place("hall-bay", matrixAt({ ...spot, y: top - HALL, turn }).scale(new Vector3(long / bays / 7, 1, 1)));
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
  for (const [x, y, z] of [[5.8, 40, 7], [-5, 40, -13], [11, 40, -12], [-6.8, 39, -44], [5.5, 41, -56]]) gather(x, y, z);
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
      place("beam-bay", matrixAt({ x: at.x, y: at.y, z: at.z, turn }).scale(new Vector3(length / bays / 4, 1, 1)));
    }
    const low = a.y < 25;
    for (const end of [a, b]) pier(low ? "steel" : "concrete", end.x, end.y + (low ? 1.7 : 1.9), end.z, low ? 0.9 : 1.7);
    if (bridge) {
      // A footbridge from house to house.
      const flat = (surface: string, side: number, up: number, wide: number, thick: number) => {
        const middle = a.clone().add(b).multiplyScalar(0.5);
        const box = boxAt(middle.x - (side * along.z) / length, a.y + up, middle.z + (side * along.x) / length, length + 4, thick, wide);
        build(surface, { ...box, turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn) });
      };
      for (const side of [-1.2, 1.2]) {
        for (const up of [2.6, 3.15]) flat("steel", side, up, 0.06, 0.06);
        for (let i = 0; i <= bays * 2; i++) {
          const at = a.clone().addScaledVector(along, i / (bays * 2));
          build("steel", boxAt(at.x - (side * along.z) / length, a.y + 3.15, at.z + (side * along.x) / length, 0.06, 1.15, 0.06));
        }
      }
      for (const k of [0.3, 0.72]) gather(a.x + along.x * k, a.y + 2.05, a.z + along.z * k, 0.35);
      return;
    }
    // The others carry a main. It comes up from the streets at one end and goes back down at the other.
    for (let i = 0; i < bays; i++) {
      const at = a.clone().addScaledVector(along, (i + 0.5) / bays);
      place("truss-main", matrixAt({ x: at.x, y: at.y, z: at.z, turn }).scale(new Vector3(length / bays / 4, 1, 1)));
    }
    for (const [end, way, facing] of [[a, -1, turn + Math.PI], [b, 1, turn]] as const) {
      put("truss-main-end", { x: end.x, y: end.y, z: end.z, turn: facing });
      const [x, z] = [end.x + (way * 2.1 * along.x) / length, end.z + (way * 2.1 * along.z) / length];
      const foot = floorAt(x, z, end.y);
      for (let y = end.y - 4; y > foot - 4; y -= 4) put("main-drop", { x, y, z, turn: facing });
      build("concrete_dark", boxAt(x, foot + 0.4, z, 2, 0.6, 2));
    }
    if (low) for (const k of [0.25, 0.75]) light(MathUtils.lerp(a.x, b.x, k), a.y - 0.6, MathUtils.lerp(a.z, b.z, k), 15, AMBER, 0.4);
  });
  const arched = new Set<number>();
  track.forEach(({ at, next }, i) => {
    const m = new Matrix4().lookAt(next, at, new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationY(Math.PI));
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
    for (let k = 0; k < 5; k++) arched.add(i + k);
    const arch = new Matrix4().lookAt(span.at, at, new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationY(Math.PI));
    place("viaduct-arch", arch.scale(new Vector3(1, 1, at.distanceTo(span.at) / 30)).setPosition(middle));
  });

  // Pom can hold on along the whole underside of the line, except right by a pier.
  const holds: Hold[] = [];
  track.forEach(({ at, next }, i) => {
    const side = new Vector3(at.z - next.z, 0, next.x - at.x).normalize();
    for (const k of [0, 0.5]) {
      const along = ((i % 5) + k) * 6 - 15;
      if (Math.abs(along) > 11.5) continue;
      const point = at.clone().lerp(next, k);
      point.y -= arched.has(i) ? 3.55 + 7.6 * (along / 14.4) ** 2 : 2.1;
      holds.push({ point, side });
    }
  });

  // ---------------------------------------------------------------- the street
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
    vents.push({ at: new Vector3(center.x + 4.3, top + 2.8, center.z - 6.5), size: 5, rise: 13 });
    if (hall) for (const dz of [-7, 0, 7]) light(face - side * 1.7, STREET + 3.6, center.z + dz, 13, AMBER, 1.1);
    else for (const dz of [-6, 6]) light(face - side * 1.6, STREET + 2.4, center.z + dz, 13, PALE, 0.7);
  }
  // A main runs the length of the street beside the stalls, and dives under it at both ends.
  for (let z = -166; z > -380; z -= 12) put("main-run", { x: -15.6, y: STREET, z });
  put("main-end", { x: -15.6, y: STREET, z: -160, turn: Math.PI });
  put("main-end", { x: -15.6, y: STREET, z: -376 });
  vents.push({ at: new Vector3(-15.6, STREET + 0.6, -159), size: 4, rise: 8 }, { at: new Vector3(-15.6, STREET + 0.6, -377), size: 4, rise: 8 });

  const stalls = ["stall-red", "stall-gold", "stall-purple"];
  for (const [i, box] of of("stall").entries()) {
    const { x, z } = box.center;
    // Every row faces open ground: the lane, the swing or the track.
    const way = x < -5 || (x > 3 && x < 20) ? 1 : -1;
    put(stalls[i % 3], { x, y: STREET, z, turn: (way * Math.PI) / 2 });
    light(x + way * 2.4, STREET + 2.3, z, 13, AMBER, 0.7);
    if (i % 2) continue;
    if (x < 3) gather(x + way * 4.5, STREET, z + roll() * 5);
    vents.push({ at: new Vector3(x, STREET + 3.4, z), size: 2.6, rise: 6 });
  }

  // ---------------------------------------------------------------- the station
  // A brick hall whose roof is level with the roofs of the trains.
  for (const { center, half } of of("stop")) {
    const top = center.y + half.y;
    const [wide, high, deep] = [half.x * 2, half.y * 2, half.z * 2];
    const face = center.x - half.x;
    if (high < 1.5) {
      trim("slab", boxAt(center.x, top, center.z, wide, 0.3, deep));
      trim("concrete", boxAt(center.x, top - 0.3, center.z, wide - 0.3, high - 0.3, deep - 0.3));
      for (let z = center.z - half.z + 1.5; z < center.z + half.z; z += 7.2) pier("concrete", center.x, top - 1, z, 1);
      continue;
    }
    trim("slab", boxAt(center.x, top, center.z, wide + 0.6, 0.35, deep));
    trim("brick", boxAt(center.x, top - 0.35, center.z, wide - 0.3, high - 0.35, deep));
    for (const k of [-1, 0, 1]) place("hall-bay", matrixAt({ x: face - 0.3, y: STREET, z: center.z + (k * deep) / 3, turn: -Math.PI / 2 }).scale(new Vector3(deep / 21, 1, 1)));
    for (let k = 0; k < 8; k++) place("arch-bay", matrixAt({ x: face - 0.09, y: STREET + 10.2, z: center.z + ((k - 3.5) * deep) / 8, turn: -Math.PI / 2 }).scale(new Vector3(deep / 24, 1, 1)));
    for (const k of [-1, 0, 1]) light(face - 1.7, STREET + 3.6, center.z + (k * deep) / 3, 13, AMBER, 1.1);
  }
  const PLATFORM = STAIRS[1].top;
  for (let z = -326; z > -348; z -= 5) {
    // Waiting rooms behind the platform, with a lamp over each door.
    trim("window", boxAt(14.4, PLATFORM + 2.2, z, 0.08, 1.4, 2.4));
    trim("steel", boxAt(14.42, PLATFORM + 2.3, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 0.82, z, 0.12, 0.1, 2.6), boxAt(14.42, PLATFORM + 2.2, z, 0.12, 1.4, 0.07));
    light(15.6, PLATFORM + 2.1, z - 2.5, 9, PALE, 0.8);
    trim("lamp", boxAt(14.6, PLATFORM + 2.2, z - 2.5, 0.3, 0.16, 0.3));
  }
  trim("cream", boxAt(16.95, PLATFORM + 0.015, -337.75, 0.22, 0.03, 28.5));
  for (const z of [-327, -334, -343]) gather(15.5, PLATFORM, z);
  // Stairs on solid brick, with windows under the higher part.
  of("stair").forEach(({ center, half, turn }, i) => {
    const { x, wide, top, head, foot } = STAIRS[i];
    const [rise, run] = [top - STREET, head - foot];
    const steps = Math.round(rise / 0.18);
    for (let k = 0; k < steps; k++) {
      const [y, z] = [top - (rise * (k + 0.5)) / steps, head - (run * (k + 0.5)) / steps];
      trim("slab", boxAt(x, y, z, wide, 0.1, Math.abs(run) / steps));
      trim("brick", boxAt(x, y - 0.1, z, wide - 0.1, y - 0.1 - STREET, Math.abs(run) / steps));
    }
    for (const s of [-1, 1]) {
      const rail = (surface: string, up: number, thick: number) => build(surface, { center: center.clone().add(new Vector3(s * (half.x + 0.05), 0.5 + up, 0)), half: new Vector3(thick / 2, thick / 2, half.z), turn, surface: "stair" });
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
  // ---------------------------------------------------------------- the land
  for (const side of [-1, 1]) {
    // The hill the homes are cut into, just under their floors.
    const long = 170 - QUAY + 190;
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), side * Math.atan(SLOPE));
    const center = new Vector3(side * 86, -20, 0).applyQuaternion(turn).add(new Vector3(side * (FOOT + 2), GROUND - 1.5, 170 - long / 2));
    build("hillside", { center, half: new Vector3(86, 20, long / 2), turn, surface: "hillside" });
  }
  return { built, spots, lamps, vents, crowds, holds, solid };
}

export const city = layOut();
