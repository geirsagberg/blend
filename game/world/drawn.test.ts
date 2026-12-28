import { expect, test } from "bun:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { raycast } from "../movement/solid";
import { reach } from "../capture/reach";
import { WARES } from "../places/market-street/market-street";
import { city } from "./city";
import { around, dressing, props } from "./houses";
import type { Box } from "./level";
import { boxGeometry } from "./models";
import { plantings } from "./plantings";
import { near, solids } from "./solids";

/** What Pim passes through, by kind. Everything else that is drawn has to be solid. */
const GIVES_WAY: [why: string, surfaces: RegExp][] = [
  ["plants bend, and so do the branches above a solid trunk", /leaf|canopy|foliage|grass|moss|flower|petal|bloom|citrus|orange|wax|shoot|trunk|bark|^(close_)?pine$|^pink$|^greens$/],
  ["ropes and rigging are thin and swing", /rope/],
  ["people never stop Pim", /ink|jacket|skin/],
  ["water is for falling through", /^fall$/],
];
const gives = (surface: string) => GIVES_WAY.some(([, surfaces]) => surfaces.test(surface));

/** Between the knees and the head, in meters above the floor. Lower things are for stepping over. */
const BAND = [0.45, 1.5];
/** How far apart the drawn surfaces are looked at, how far in front of a solid they may lie, and how large a gap may be. */
const FINE = 0.2;
const SKIN = 0.4;
const LARGE = 0.5;

const key = (x: number, z: number) => Math.floor(x) * 4096 + Math.floor(z);
/** Where Pim can stand within a step of each square meter. */
const footings = new Map<number, THREE.Vector3[]>();
for (const { at } of reach()) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
  const k = key(at.x + dx, at.z + dz), here = footings.get(k);
  if (here) here.push(at);
  else footings.set(k, [at]);
}
const touchable = ({ x, y, z }: THREE.Vector3) => footings.get(key(x, z))?.some((floor) => y > floor.y + BAND[0] && y < floor.y + BAND[1]) ?? false;

const from = new THREE.Vector3(), way = new THREE.Vector3();
/** Whether nothing solid stands between a point and somewhere Pim can stand. */
const open = (point: THREE.Vector3) => footings.get(key(point.x, point.z))!.some((floor) => {
  if (point.y <= floor.y + BAND[0] || point.y >= floor.y + BAND[1]) return false;
  const far = way.copy(point).sub(from.copy(floor).setY(point.y)).length();
  return far < 0.01 || raycast(from, way.divideScalar(far), far) > far;
});
const inside = new THREE.Vector3(), back = new THREE.Quaternion();
const covered = (point: THREE.Vector3) => near(point.x, point.z, point.x, point.z, SKIN).some((index) => {
  const { center, half, turn } = solids[index];
  inside.copy(point).sub(center).applyQuaternion(back.copy(turn).invert());
  return Math.abs(inside.x) < half.x + SKIN && Math.abs(inside.y) < half.y + SKIN && Math.abs(inside.z) < half.z + SKIN;
});

type Dot = { at: THREE.Vector3; surface: string };
/** Whether Pim may touch something inside an upright box around it. */
function withinReach({ min, max }: THREE.Box3) {
  for (let x = Math.floor(min.x); x <= max.x; x++) for (let z = Math.floor(min.z); z <= max.z; z++)
    if (footings.get(key(x, z))?.some((floor) => max.y > floor.y + BAND[0] && min.y < floor.y + BAND[1])) return true;
  return false;
}

/** Dots all over a shape, about `FINE` apart. */
function dotsOn(geometry: THREE.BufferGeometry, surface: string, place = new THREE.Matrix4(), found = new Map<number, Dot>()) {
  const at = geometry.getAttribute("position"), index = geometry.index;
  const corners = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(place));
  const add = (x: number, y: number, z: number) => {
    const cell = (Math.round(x / FINE) + 4096) * 2 ** 26 + (Math.round(y / FINE) + 4096) * 2 ** 13 + Math.round(z / FINE) + 4096;
    if (!found.has(cell)) found.set(cell, { at: new THREE.Vector3(x, y, z), surface });
  };
  for (let i = 0; i < (index ?? at).count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corners[index ? index.getX(i + k) : i + k]);
    const steps = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / FINE);
    for (let m = 0; m <= steps; m++) for (let n = 0; n <= steps - m; n++) {
      const [u, v] = [m / steps, n / steps], w = 1 - u - v;
      add(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v);
    }
  }
  return found;
}

/** The largest group of dots that hang together: its size along the axes of the model, largest first, its middle and what it is made of. */
function largest(dots: Dot[]) {
  const left = new Set(dots);
  let best = { size: [0, 0, 0], middle: new THREE.Vector3(), surfaces: "" };
  for (const first of dots) {
    if (!left.delete(first)) continue;
    const group = [first], box = new THREE.Box3();
    for (const { at } of group) {
      box.expandByPoint(at);
      for (const other of left) if (other.at.distanceToSquared(at) < (FINE * 2) ** 2) { left.delete(other); group.push(other); }
    }
    const size = box.getSize(new THREE.Vector3()).toArray().sort((a, b) => b - a);
    if (size[1] > best.size[1]) best = { size, middle: box.getCenter(new THREE.Vector3()), surfaces: [...new Set(group.map(({ surface }) => surface))].join(", ") };
  }
  return best;
}

test("what looks solid is solid, wherever Pim can touch it", async () => {
  const loose: string[] = [];
  let compared = 0;
  const look = (name: string, dots: Iterable<Dot>, place?: THREE.Matrix4) => {
    const world = new THREE.Vector3();
    const found: Dot[] = [];
    for (const dot of dots) {
      world.copy(dot.at);
      if (place) world.applyMatrix4(place);
      if (!touchable(world)) continue;
      compared++;
      if (!covered(world) && open(world)) found.push(dot);
    }
    const { size, middle, surfaces } = largest(found);
    if (size[1] >= LARGE) loose.push(`${name} (${surfaces})  ${size.map((n) => n.toFixed(1)).join(" x ")}  at ${(place ? middle.applyMatrix4(place) : middle).toArray().map((n) => n.toFixed(1))}`);
  };
  const spot = ({ center, half }: Box) => [...center.toArray(), ...half.toArray()].map((n) => n.toFixed(2)).join();
  const firm = new Set(solids.map(spot));
  for (const [surface, boxes] of [...Map.groupBy(dressing, ({ surface }) => surface), ...city.built]) {
    if (gives(surface)) continue;
    for (const box of boxes) {
      if ([box.half.x, box.half.y, box.half.z].filter((n) => n * 2 >= LARGE).length < 2 || firm.has(spot(box))) continue;
      const { min, max } = around(box);
      if (withinReach(new THREE.Box3(min, max))) look("box", dotsOn(boxGeometry(box), surface).values());
    }
  }

  const spots = new Map<string, THREE.Matrix4[]>();
  const add = (name: string, places: THREE.Matrix4[]) => spots.set(name.split("/")[0], [...(spots.get(name.split("/")[0]) ?? []), ...places]);
  for (const all of [city.spots, plantings, WARES]) for (const [name, places] of all) add(name, places);
  for (const [name, all] of Map.groupBy(props, ({ name }) => name)) add(name, all.map(({ place }) => place));
  for (const [name, places] of spots) {
    // Trains are solid where they are at the moment, and people never stop Pim.
    if (/^train-|-walker/.test(name)) continue;
    const file = Bun.file(new URL(`../../models/${name}.glb`, import.meta.url));
    if (!(await file.exists())) continue;
    const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
    scene.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(scene), here = new THREE.Box3();
    const close = places.filter((place) => withinReach(here.copy(size).applyMatrix4(place)));
    if (!close.length) continue;
    const dots = new Map<number, Dot>();
    scene.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const surface = (part.material as THREE.Material).name;
      if (!gives(surface)) dotsOn(part.geometry, surface, part.matrixWorld, dots);
    });
    for (const place of close) look(name, dots.values(), place);
  }
  expect(loose).toEqual([]);
  // It would also find nothing if it looked at nothing.
  expect(compared).toBeGreaterThan(100_000);
}, 30_000);
