import { afterEach, expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { raycast } from "../movement/solid";
import type { Tools } from "./city";
import { groundAt, layOutHills } from "./hills";
import type { Box } from "./level";
import { PLACES, placeAt } from "../places";

const plain = (x: number) => -25.5 + 0.8 * (Math.abs(x) - 116);
const area: [number, number, number, number] = [-200, -104, -170, -20];
const settle = () => PLACES.push({ name: "test", area, views: {}, layOut() {} });
const before = PLACES.length;
afterEach(() => void PLACES.splice(before));

test("The ground returns to the plain slope within 12 m of a place", () => {
  settle();
  for (let x = -200; x <= -118; x += 4) for (const z of [-182, -170, -20, -8]) expect(groundAt(x, z)).toBeCloseTo(plain(x), 5);
  for (let z = -170; z <= -20; z += 10) for (const x of [-200, -212]) expect(groundAt(x, z)).toBeCloseTo(plain(x), 5);
});

test("The hills take over from the land of a place that has its own", () => {
  PLACES.push({ name: "test", area, views: {}, ground: () => 7, layOut() {} });
  for (const z of [-182, -95, -8]) expect(groundAt(-150, z)).toBe(7);
  expect(groundAt(-150, 40)).not.toBe(7);
});

test("Nothing on the hills stands inside a place", () => {
  settle();
  const spots: Matrix4[] = [];
  const boxes: Box[] = [];
  const tools = { build: (_: string, ...b: Box[]) => boxes.push(...b), trim: (_: string, ...b: Box[]) => boxes.push(...b), put: (_: string, { x, y, z }: Vector3) => spots.push(new Matrix4().setPosition(x, y, z)), solid: boxes };
  layOutHills(tools as unknown as Tools, groundAt);
  expect(spots.length).toBeGreaterThan(1000);
  const inside = (x: number, z: number) => x > area[0] + 3 && x < area[1] - 3 && z > area[2] + 3 && z < area[3] - 3;
  expect(spots.filter(({ elements: e }) => inside(e[12], e[14]))).toHaveLength(0);
  expect(boxes.filter(({ center }) => inside(center.x, center.z))).toHaveLength(0);
});

test("The hills are solid close to where they are drawn", () => {
  const down = new Vector3(0, -1, 0);
  let [checked, off] = [0, 0];
  for (const side of [-1, 1]) for (let out = 126; out < 180; out += 5.3) for (let z = 150; z > -640; z -= 7.7) {
    const [x, y] = [side * out, groundAt(side * out, z)];
    // A place brings its own land.
    if (y < -20 || placeAt(x, z)) continue;
    // From high up, whatever is hit first is the ground or something that stands on it.
    const top = y + 40 - raycast(new Vector3(x, y + 40, z), down, 80);
    expect(top).toBeGreaterThan(y - 7);
    checked++;
    if (top < y - 1.5) off++;
  }
  expect(off / checked).toBeLessThan(0.06);
});

test("The wall along the foot of the hills keeps one height, and its grass runs on without seams", () => {
  const drawn: Record<string, Box[]> = {};
  const trim: Tools["trim"] = (surface, ...boxes) => void (drawn[surface] ??= []).push(...boxes);
  layOutHills({ build: trim, trim, put() {}, solid: [] } as unknown as Tools, groundAt);
  const grass = drawn.hillside;
  expect(grass.length).toBeGreaterThan(50);
  expect(new Set(grass.map(({ center }) => center.y)).size).toBe(1);
  for (const [i, a] of grass.entries()) for (const b of grass.slice(i + 1)) if (a.center.x === b.center.x) {
    const gap = Math.abs(a.center.z - b.center.z) - a.half.z - b.half.z;
    expect(Math.abs(gap) < 1e-6 || gap > 1).toBe(true);
  }
});
