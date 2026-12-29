import { expect, test } from "bun:test";
import { Matrix4, Mesh, Quaternion, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MAST, blades, openness } from "../places/graft-quay/sail";
import { city } from "./city";

/** Sails are compared in layers this many meters high. */
const LAYER = 0.5;

/** How far a sail reaches from its mast in each layer, which holds however it is turned about the mast. */
type Sail = { name: string; x: number; z: number; reach: Map<number, number> };

async function triangles(name: string) {
  const file = Bun.file(new URL(`../../models/${name}.glb`, import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  scene.updateMatrixWorld(true);
  const out: Triangle[] = [];
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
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
  for (const name of ["solar-fan", "orchards-fan", "station-fan"]) {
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
