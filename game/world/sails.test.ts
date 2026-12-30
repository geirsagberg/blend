import { expect, test } from "bun:test";
import { Matrix4, Mesh, Quaternion, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { settledOn } from "../look/weather";
import { EYE, type Input, STEP, createPlayer, step } from "../movement/player";
import { raycast } from "../movement/solid";
import { ROUND } from "../places/graft-quay/ship";
import { MAST, blades, openness } from "../places/graft-quay/sail";
import { HOIST } from "../places/wash-steps/wash-steps";
import { city } from "./city";
import { movers, onMover } from "./movers";
import { moveSolids } from "./solids";

/** Sails are compared in layers this many meters high. */
const LAYER = 0.5;

/** How far a sail reaches from its mast in each layer, which holds however it is turned about the mast. */
type Sail = { name: string; x: number; z: number; reach: Map<number, number> };

async function triangles(name: string, surface?: string) {
  const file = Bun.file(new URL(`../../models/${name}.glb`, import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  scene.updateMatrixWorld(true);
  const out: Triangle[] = [];
  scene.traverse((node) => {
    if (!(node instanceof Mesh) || (surface && node.material.name !== surface)) return;
    const { index, attributes: { position } } = node.geometry;
    for (let i = 0; i < index!.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index!.getX(i + k)).applyMatrix4(node.matrixWorld));
      out.push(new Triangle(a, b, c));
    }
  });
  return out;
}

const a = new Vector3(), b = new Vector3(), c = new Vector3(), spot = new Vector3();
function cover(sail: Sail, shape: Triangle[], matrix: Matrix4) {
  for (const triangle of shape) {
    a.copy(triangle.a).applyMatrix4(matrix);
    b.copy(triangle.b).applyMatrix4(matrix).sub(a);
    c.copy(triangle.c).applyMatrix4(matrix).sub(a);
    const steps = Math.max(1, Math.ceil((b.length() + c.length()) / LAYER));
    for (let i = 0; i <= steps; i++) for (let j = 0; i + j <= steps; j++) {
      spot.copy(a).addScaledVector(b, i / steps).addScaledVector(c, j / steps);
      const layer = Math.floor(spot.y / LAYER);
      sail.reach.set(layer, Math.max(sail.reach.get(layer) ?? 0, Math.hypot(spot.x - sail.x, spot.z - sail.z)));
    }
  }
}

async function sails() {
  const out: Sail[] = [];
  for (const name of ["solar-fan", "wash-steps-fan", "orchards-fan", "station-fan"]) {
    const shape = await triangles(name);
    for (const matrix of city.spots.get(name)!) {
      const { x, y, z } = new Vector3().setFromMatrixPosition(matrix);
      const sail = { name: `${name} at ${[x, y, z].map(Math.round)}`, x, z, reach: new Map() };
      cover(sail, shape, matrix);
      out.push(sail);
    }
  }
  // The blades of the folding sail lie behind each other, so they count as one sail, from folded to open.
  const folding = { name: "the folding sail", x: MAST.x, z: MAST.z, reach: new Map() };
  const blade = await triangles("graft-quay-blade");
  const poses = new Map<number, number>();
  for (let time = 0; time < 600; time++) poses.set(Math.round(openness(time) * 8), time);
  const at = new Vector3(), turn = new Quaternion(), size = new Vector3(1, 1, 1);
  for (const time of poses.values()) for (const { course } of blades) {
    course(time, at, turn);
    cover(folding, blade, new Matrix4().compose(at, turn, size));
  }
  return [...out, folding];
}

test("no two solar sails cut into each other, however they are turned", async () => {
  const all = await sails();
  const cuts = all.flatMap((one, i) => all.slice(i + 1).filter((other) => {
    const apart = Math.hypot(one.x - other.x, one.z - other.z);
    return [...one.reach].some(([layer, reach]) => reach + (other.reach.get(layer) ?? -Infinity) >= apart);
  }).map((other) => `${one.name} and ${other.name}`));
  expect(cuts).toEqual([]);
});

/** Pim in the air on the way towards a hold, `away` meters from it on the side that `from` points to, looking at it with the hook held. */
function throwAt(hold: Vector3, from: Vector3, away: number, time = 0) {
  const p = createPlayer(hold.clone().addScaledVector(from, away).setY(hold.y - 6 - EYE));
  Object.assign(p, { time, grounded: false, sinceGround: 9 });
  p.velocity.copy(from).multiplyScalar(-11);
  const { x, y, z } = hold.clone().sub(p.position);
  const input: Input = { move: { x: 0, y: 0 }, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y - EYE, Math.hypot(x, z)), jump: false, hook: true };
  step(p, input);
  return { p, input };
}

test("Pim swings from every solar sail that stands, and leaves with speed", async () => {
  const stuck: string[] = [];
  let count = 0;
  for (const [name, high] of [["solar-fan", 14], ["wash-steps-fan", 14], ["orchards-fan", 10], ["station-fan", 12.4]] as const) {
    const shape = await triangles(name);
    for (const matrix of city.spots.get(name)!) {
      const middle = new Vector3(0, high, 0).applyMatrix4(matrix), across = new Vector3(1, 0, 0).transformDirection(matrix), way = new Vector3(0, 0, 1).transformDirection(matrix);
      const back = matrix.clone().invert();
      const drawn = (point: Vector3) => (a.copy(point).applyMatrix4(back), shape.some((triangle) => triangle.a.distanceToSquared(a) < 16 && triangle.closestPointToPoint(a, b).distanceTo(a) < 0.25));
      const grips = city.holds.filter(({ point, grip }) => !grip && point.distanceTo(middle) < 22 * matrix.getMaxScaleOnAxis() && drawn(point)).map(({ point }) => point);
      // The sails of the station are bowls with one rim all around. The others have a rib on each side, and the low one at the wash steps gives a hold only on its side over the street.
      for (const side of name === "station-fan" ? [0] : name === "wash-steps-fan" ? [-1] : [-1, 1]) {
        const on = grips.filter((point) => !side || side * spot.subVectors(point, middle).dot(across) > 4);
        // Somewhere along it, from the front or from behind, there is a clean swing.
        const swings = on.some((grip) => [-1, 1].some((s) => {
          const { p, input } = throwAt(grip, way.clone().multiplyScalar(s), 11);
          if (!p.rope || p.rope.point.distanceTo(grip) > 0.01) return false;
          for (let t = 0; t < 2.5 && p.rope; t += STEP) {
            step(p, { ...input, hook: s * spot.subVectors(p.position, grip).dot(way) > -4 });
            if (p.grounded || p.wall.lengthSq() || p.rope?.bends.length) return false;
          }
          return !p.rope && p.velocity.length() > 11;
        }));
        if (!swings) stuck.push(`${name} at ${middle.toArray().map(Math.round)}, side ${side}, ${on.length} holds`);
        count++;
      }
    }
  }
  expect(stuck).toEqual([]);
  expect(count).toBe(17);
});

test("the ribs of the terrace sails leave room below for the line", () => {
  const down = new Vector3(0, -1, 0);
  for (const matrix of city.spots.get("solar-fan")!) {
    const back = matrix.clone().invert();
    const ribs = city.holds.filter(({ point, grip }) => !grip && Math.abs(spot.copy(point).applyMatrix4(back).x) < 18 && Math.abs(spot.y - 12.5) < 1.5 && spot.z > 0 && spot.z < 5);
    expect(ribs.length).toBeGreaterThan(12);
    for (const { point } of ribs) expect(raycast(point, down, 9)).toBeGreaterThan(9);
  }
});

test("nothing gets through the glass of a terrace sail, not even between the panes", async () => {
  const shape = await triangles("solar-fan", "orchards_amber"), middles = shape.map((triangle) => triangle.getMidpoint(new Vector3()));
  expect(middles.length).toBeGreaterThan(1000);
  for (const matrix of city.spots.get("solar-fan")!) {
    const size = matrix.getMaxScaleOnAxis(), back = new Vector3(0, 0, -1).transformDirection(matrix);
    // From in front straight back through every piece of the glass, and no further than just behind it.
    const holes = middles.filter((at) => raycast(new Vector3(at.x, at.y, at.z + 5).applyMatrix4(matrix), back, 5.4 * size) > 5.4 * size);
    expect(holes.map((at) => at.toArray().map((n) => n.toFixed(1)).join())).toEqual([]);
    expect(raycast(new Vector3(-7.7, 21, 10).applyMatrix4(matrix), back, 20)).toBeLessThan(20);
  }
});

test("the hook rides on the blades of the folding sail while they fold", () => {
  const folds = Array.from({ length: Math.floor(ROUND) }, (_, i) => i).find((time) => openness(time) < 0.95 && openness(time + 3) < openness(time) - 0.2)!;
  for (const blade of [blades[0], blades.at(-1)!]) {
    const index = movers.indexOf(blade), tip = blade.grips.at(-1)!;
    moveSolids(folds, settledOn("afternoon"));
    const start = onMover(index, tip, new Vector3());
    // Out over the edge of the deck, where the blades point.
    const { p, input } = throwAt(start, new Vector3(start.x - MAST.x, 0, start.z - MAST.z).normalize(), 6, folds);
    expect(p.rope?.mover?.index).toBe(index);
    let last = p.position.clone();
    for (let t = 0; t < 3 && p.rope; t += STEP) {
      step(p, input);
      if (!p.rope) break;
      expect(p.rope.point.distanceTo(onMover(index, p.rope.mover!.grip, spot))).toBeLessThan(0.1);
      expect(p.position.distanceTo(last)).toBeLessThan(50 * STEP);
      last = p.position.clone();
    }
    expect(p.time - folds).toBeGreaterThan(1.5);
    expect(onMover(index, tip, spot).distanceTo(start)).toBeGreaterThan(0.5);
  }
});

/** Falling from the stage towards the hoist at the wash steps, or looking left of it at the sail of the garden. */
function towardsTheHoist(pitch: number, yaw = Math.atan2(-22.3, 10.2)) {
  const p = createPlayer(new Vector3(14.3, 21.6, -112.6));
  Object.assign(p, { grounded: false, sinceGround: 9 });
  step(p, { move: { x: 0, y: 1 }, yaw, pitch, jump: false, hook: true });
  return p;
}

test("a level throw at the wash steps takes the hoist, not the sail above it", () => {
  for (const pitch of [-0.48, -0.2, 0, 0.1]) {
    const { rope } = towardsTheHoist(pitch);
    expect(rope?.point.y).toBeCloseTo(HOIST.y, 1);
  }
});

test("no level look takes a sail, not even one that is low on the horizon", () => {
  let up = 0;
  for (const matrix of city.spots.get("solar-fan")!) for (const away of [25, 32, 39]) for (let k = 0; k < 8; k++) {
    const hub = new Vector3(0, 14, 0).applyMatrix4(matrix), yaw = (k * Math.PI) / 4;
    const look = (pitch: number) => {
      const p = createPlayer(new Vector3(hub.x + Math.sin(yaw) * away, hub.y - 14, hub.z + Math.cos(yaw) * away));
      Object.assign(p, { grounded: false, sinceGround: 9 });
      step(p, { move: { x: 0, y: 0 }, yaw, pitch, jump: false, hook: false });
      return p.target?.aimed;
    };
    expect(look(0)).toBeUndefined();
    if (look(0.35)) up++;
  }
  expect(up).toBeGreaterThan(50);
});

test("a throw at the wash steps takes the sail when the player looks up at it", () => {
  const rib = city.holds.filter(({ point, aimed }) => aimed && Math.hypot(point.x - 36, point.z + 137) < 18)[4].point;
  const way = rib.clone().sub(new Vector3(14.3, 21.6 + EYE, -112.6));
  const p = towardsTheHoist(Math.atan2(way.y, Math.hypot(way.x, way.z)), Math.atan2(-way.x, -way.z));
  expect(p.rope).toBeTruthy();
  expect(p.target?.aimed).toBe(true);
});
