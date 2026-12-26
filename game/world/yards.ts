// The ground between the ordinary houses: pavements, drains, steam mains along the walls and what people leave outside. Here are also
// the backs of the houses on the market street, and the long house that closes the city towards the quay. The models come from `models/yards.py`.
import { Matrix4, Vector3 } from "three";
import { BAYS, CORNER, FRONTS, baysIn } from "../look/houses";
import type { Tools } from "./city";
import { BRICKS, type Look, around, coped, dressing, fronts, mossy, props, upright } from "./houses";
import { type Box, GROUND, STREET, route } from "./level";
import { AMBER, COVER, GRATE, boxAt, matrixAt, random } from "./place";
import { type Shape, part } from "./shapes";

/** The solid parts of the models. They have to match `models/yards.py`. */
const SHAPES: Record<string, Shape[]> = {
  "yard-crates": [part("wood", -0.02, 0.43, 0.63, 2.5, 0.85, 0.95), part("wood", -0.5, 1.2, 0.62, 1, 0.7, 0.8), part("wood", 1.75, 0.3, 0.7, 0.9, 0.6, 0.9)],
  "yard-barrels": [part("wood", -0.09, 0.48, 0.46, 2.1, 0.95, 0.7), part("wood", -0.4, 0.48, 1.1, 0.68, 0.95, 0.68)],
  "yard-coal": [part("wood", 0, 0.45, 0.95, 3.1, 0.9, 1.9)],
  "yard-cart": [part("wood", 0, 0.6, 0.95, 1.6, 1.2, 2)],
  "yard-spares": [part("ceramic", 0, 0.32, 0.87, 3.5, 0.62, 1.6), part("ceramic", 0, 0.82, 0.87, 3.5, 0.5, 1.02)],
  "yard-run": [part("ceramic", 0, 0.53, 0.5, 4, 1.06, 0.7)],
  "yard-run-end": [part("ceramic", 0.6, 0.53, 0.55, 1.2, 1.06, 0.7)],
  "yard-run-start": [part("ceramic", -0.6, 0.53, 0.55, 1.2, 1.06, 0.7)],
  "yard-arch": [
    part("brick", 0, 6.95, 0, 8.4, 2.9, 16),
    ...[-1, 1].flatMap((s) => [part("brick", s * 3.85, 1.75, 0, 0.7, 7.5, 16), part("brick", s * 2.95, 4.85, 0, 1.3, 1.3, 16)]),
  ],
};
/** What stands against the walls: how wide it is, and how far it reaches out. */
const THINGS: [name: string, wide: number, out: number][] = [["yard-crates", 3.6, 1.3], ["yard-barrels", 2.3, 1.6], ["yard-coal", 3.4, 2.6], ["yard-cart", 1.8, 3.4], ["yard-spares", 3.8, 1.9]];
const PAVED = 1.7;
const CURB = GROUND + 0.14;

export function layYards(tools: Tools, blocks: Box[]) {
  const { build, trim, solid, mark } = tools;
  const low = [...route, ...solid].map(around).filter(({ min, max }) => min.y < GROUND + 2.5 && max.y > GROUND + 0.3);
  const put = (name: string, place: Matrix4) => {
    props.push({ name, place });
    solid.push(...(SHAPES[name.split("/")[0]] ?? []).map((shape) => shape(place)));
  };

  for (const { center, half } of blocks) {
    const roll = random(Math.round(center.x * 31 + center.z * 977) + 11);
    const [wide, deep] = [half.x * 2, half.z * 2];
    build("pavement", boxAt(center.x, CURB, center.z, wide + PAVED * 2, 0.3, deep + PAVED * 2));
    trim("kerb", boxAt(center.x, CURB - 0.015, center.z, wide + PAVED * 2 + 0.36, 0.3, deep + PAVED * 2 + 0.36));
    const near = low.filter(({ min, max }) => min.x < center.x + half.x + 5 && max.x > center.x - half.x - 5 && min.z < center.z + half.z + 5 && max.z > center.z - half.z - 5);
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2;
      const [size, out] = side % 2 ? [deep, half.x] : [wide, half.z];
      /** `s` meters along the wall from its middle, and `o` meters out from it. */
      const at = (s: number, o = 0, y = CURB) => matrixAt({ x: center.x + Math.sin(turn) * (out + o) + Math.cos(turn) * s, y, z: center.z + Math.cos(turn) * (out + o) - Math.sin(turn) * s, turn });
      const claim = (s: number, w: number, o: number) => {
        const room = around(part("", 0, 1.3, 0.1 + o / 2, w, 2, o)(at(s)));
        if (near.some((b) => b.min.x < room.max.x && b.max.x > room.min.x && b.min.z < room.max.z && b.max.z > room.min.z && !(b.min.x <= center.x - half.x && b.max.x >= center.x + half.x && b.min.z <= center.z - half.z && b.max.z >= center.z + half.z))) return false;
        near.push(room);
        return true;
      };
      // Rain runs along the curb to a drain, and there is a cover over the pipes.
      const drain = at((roll() - 0.5) * size, PAVED + 0.55, GROUND);
      mark(GRATE, drain.elements[12], GROUND + 0.004, drain.elements[14], 0.6, 0.6, turn, true);
      const cover = at((roll() - 0.5) * size, 1.1);
      if (roll() < 0.5) mark(COVER, cover.elements[12], CURB + 0.004, cover.elements[14], 0.8, 0.8, turn, true);
      // One wall of many a house has a main along it.
      if (roll() < 0.3 && size > 11) {
        const count = Math.floor((size - 5) / 4);
        if (claim(0, count * 4 + 2.6, 1.2)) {
          for (let i = 0; i < count; i++) put("yard-run", at((i - (count - 1) / 2) * 4));
          put("yard-run-end", at(count * 2));
          put("yard-run-start", at(-count * 2));
          continue;
        }
      }
      for (let n = Math.floor(roll() * (1 + size / 7)); n > 0; n--) {
        const [name, w, o] = THINGS[Math.floor(roll() * THINGS.length)];
        const s = (roll() - 0.5) * (size - w - 1);
        // The doors for goods are in the middle.
        if (Math.abs(s) > w / 2 + 1.2 && claim(s, w, o)) put(name, at(s).multiply(new Matrix4().makeRotationY((roll() - 0.5) * 0.08)));
      }
      for (let n = Math.floor(size / 5); n > 0; n--) mossy(at((roll() - 0.5) * size), 0.6 + roll() * 2.4, 0.15 + roll() * 0.35, 0.2 + roll() * 0.5, tools);
    }
  }

  for (const box of route) if (box.surface === "house" && box.half.y > 7) back(tools, put, box);
  longHouse(tools, put);
}

/** The back of a house on the market street. Its model has bare brick there, so it gets a front in the way of the other houses. */
function back({ light }: Tools, put: (name: string, place: Matrix4) => void, { center, half, turn }: Box) {
  const roll = random(Math.round(center.x * 13 + center.z * 61));
  const place = new Matrix4().compose(center, turn, new Vector3(1, 1, 1)).multiply(new Matrix4().makeRotationY(Math.PI));
  const [foot, head] = [GROUND - center.y, half.y];
  const [wide, tall] = [half.x * 2, head - foot];
  const kind = roll() < 0.45 ? "warehouse" : roll() < 0.5 ? "store" : "homes";
  const brick = Math.floor(roll() * 3);
  const at = (x: number, y: number, z = 0) => new Vector3(x, y, half.z + z).applyMatrix4(place);
  fronts.push({ corners: [at(-half.x, foot, 0.06), at(half.x, foot, 0.06), at(half.x, head, 0.06), at(-half.x, head, 0.06)], at: [[0, 0], [wide, 0], [wide, tall], [0, tall]], size: [wide, tall], front: FRONTS[kind], seed: roll(), brick, awake: 0.12 + roll() * 0.2 });
  const strip = (surface: string, x: number, top: number, w: number, h: number, out: number) => dressing.push(part(surface, x, top - h / 2, half.z + out / 2, w, h, out)(place));
  const bays = kind === "homes" ? 1 : baysIn(FRONTS[kind], wide);
  for (let i = 0; i <= bays; i++) {
    const end = i % bays === 0;
    strip(BRICKS[brick], end ? Math.sign(i - 0.5) * (half.x - 0.4) : (i / bays - 0.5) * (wide - 2 * CORNER), head - 0.3, end ? 0.76 : 0.55, tall - 0.3, 0.24);
  }
  strip("stone_house", 0, foot + BAYS[FRONTS[kind]].ground + 0.12, wide, 0.26, 0.2);
  strip("stone_house", 0, head, wide, 0.3, 0.42);
  strip("lead", half.x - 1.1, head, 0.17, tall, 0.4);
  const against = (x: number, y: number) => place.clone().multiply(matrixAt({ x, y, z: half.z + 0.06 }));
  if (kind !== "homes") for (let y = head - 3.2; y > foot; y -= 3.2) put("house-pipes", against(1.6 - half.x, y));
  put("house-lamp", against(0, foot + 3.3));
  const lamp = at(0, foot + 3, 1);
  light(lamp.x, lamp.y, lamp.z, 13, AMBER, 0.9);
}

/** A long, low house that stands between the city and the quay. The cables pass over it, and two arches let the lanes through. */
function longHouse(tools: Tools, put: (name: string, place: Matrix4) => void) {
  const { build, trim, solid, light, vents } = tools;
  const roll = random(1887);
  const [top, z, deep] = [STREET + 8.4, -395, 16];
  const [west, east] = [-73.6, 16];
  const ARCHES = [-46, -5];
  const look: Look = { seed: 0.23, brick: 1, awake: 0.95 };
  const bricks = BRICKS[look.brick];
  const ends = [west, ...ARCHES.flatMap((x) => [x - 4.2, x + 4.2]), east];
  for (let i = 0; i < ends.length; i += 2) {
    const [a, b] = [ends[i], ends[i + 1]];
    const [x, wide] = [(a + b) / 2, b - a];
    upright(x, z, wide, deep, STREET, top, () => FRONTS.warehouse, look);
    solid.push(boxAt(x, top, z, wide, top - GROUND, deep, "brick"));
    // The street lies higher than the quay, so the house stands on a foot of stone.
    build("stone_house", boxAt(x, STREET + 0.1, z, wide + 0.3, 2.4, deep + 0.3));
    const bays = baysIn(FRONTS.warehouse, wide);
    const each = (wide - 2 * CORNER) / bays;
    for (const s of [-1, 1]) {
      for (let k = 0; k <= bays; k += 1) dressing.push(boxAt(k === 0 ? a + 0.38 : k === bays ? b - 0.38 : a + CORNER + k * each, top - 0.3, z + s * (deep / 2 + 0.1), k % bays ? 0.5 : 0.76, top - STREET, 0.2, bricks));
      for (let k = 2; k < bays; k += 4) dressing.push(boxAt(a + CORNER + k * each, top, z + s * (deep / 2 + 0.26), 0.2, top - STREET, 0.16, "lead"), boxAt(a + CORNER + k * each, top - 0.1, z + s * (deep / 2 + 0.26), 0.5, 0.4, 0.34, "lead"));
    }
  }
  for (const x of ARCHES) {
    put(`yard-arch/${bricks}`, matrixAt({ x, y: STREET, z }));
    light(x, STREET + 3.9, z, 15, AMBER, 1.5);
  }
  // The lane goes on through the arch, and down to the quay by a few steps.
  build("pavement", boxAt(-5, STREET + 0.03, -398.6, 7, 2.2, 9.2));
  for (let i = 0; i < 4; i++) build("kerb", boxAt(-5, STREET - 0.4 * (i + 1), -403.5 - i * 0.6, 7, 2 - 0.4 * i, 0.6));

  // ---------------------------------------------------------------- the roof
  const [x, long] = [(west + east) / 2, east - west];
  build("slates", boxAt(x, top + 0.12, z, long - 0.4, 0.3, deep - 0.4));
  const wall = (box: Box) => {
    build(bricks, box);
    coped(boxAt(box.center.x, box.center.y + box.half.y + 0.14, box.center.z, box.half.x * 2 + 0.24, 0.16, box.half.z * 2 + 0.24, "house_coping"), roll, tools);
  };
  for (const s of [-1, 1]) {
    wall(boxAt(x, top + 0.7, z + s * (deep / 2 - 0.2), long, 0.9, 0.4));
    wall(boxAt(x + s * (long / 2 - 0.2), top + 0.7, z, 0.4, 0.9, deep - 0.8));
    dressing.push(boxAt(x, top - 0.1, z + s * (deep / 2 + 0.16), long, 0.3, 0.32, "stone_house"));
    for (let i = 0; i < 26; i++) mossy(matrixAt({ x: west + 1 + roll() * (long - 2), y: top + 0.12, z: z + s * (deep / 2 - 0.4), turn: s > 0 ? Math.PI : 0 }), 0.8 + roll() * 2.6, 0.15 + roll() * 0.3, 0.3 + roll() * 0.8, tools);
  }
  const stand = (name: string, px: number, pz: number, turn = 0, scale = 1) => put(name, matrixAt({ x: px, y: top + 0.12, z: pz, turn, scale }));
  stand("house-tank", -66, -394, 0, 1.8);
  stand(`house-chimney-row/${bricks}`, -31, -397.5, 0, 1.8);
  vents.push({ at: new Vector3(-31, top + 6, -397.5), size: 4.5, rise: 9 });
  for (const [px, pz] of [[-4.5, -396], [9, -396], [-52, -397], [-22.5, -391.5]]) stand("house-skylight", px, pz, Math.PI / 2, 1.6);
  stand(`house-hut/${bricks}`, 11.8, -400, Math.PI);
  stand(`house-chimney/${bricks}`, 4, -401.6);
  for (const [px, pz] of [[-12, -399.5], [-41, -392], [-67, -400]]) stand("house-vent", px, pz);
  stand("house-flue", -37, -390);

  // ---------------------------------------------------------------- the quay behind it
  // Coal and fruit come along a siding by the sea wall. The rails lie level with the setts.
  for (const s of [-0.72, 0.72]) trim("steel", boxAt(-24, GROUND + 0.03, -409.5 + s, 100, 0.06, 0.09), boxAt(-24, GROUND + 0.025, -409.5 + s * 0.86, 100, 0.05, 0.05));
  trim("setts_dark", boxAt(-24, GROUND + 0.012, -409.5, 100, 0.03, 2.3));
  build("wood", boxAt(26.3, GROUND + 1.1, -409.5, 0.5, 0.5, 2.6), ...[-0.72, 0.72].map((s) => boxAt(26.5, GROUND + 0.9, -409.5 + s, 0.3, 0.9, 0.3)));
  for (const [name, px] of [["yard-coal", 24], ["yard-spares", 30], ["yard-crates", 15.5], ["yard-barrels", 36.5], ["yard-crates", 44], ["yard-coal", 52], ["yard-cart", 40.5], ["yard-spares", -38], ["yard-coal", -46], ["yard-barrels", -43], ["yard-crates", -56], ["yard-spares", -66]] as const) put(name, matrixAt({ x: px, y: GROUND, z: -423.9 }));
  for (const [name, px] of [["yard-crates", -64], ["yard-barrels", -33], ["yard-cart", -20], ["yard-coal", 6]] as const) put(name, matrixAt({ x: px, y: GROUND, z: z - deep / 2 - 0.2, turn: Math.PI }));
}
