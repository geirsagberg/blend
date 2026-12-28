import { expect, test } from "bun:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { overlap } from "../movement/overlap";
import { raycast } from "../movement/solid";
import { EYE, type Input, type Player, STEP, createPlayer, step } from "../movement/player";
import { city } from "./city";
import { props } from "./houses";
import type { Chimney } from "./rings";
import { near, solids } from "./solids";

const rings = city.holds.filter((hold) => hold.chimney && !hold.grip);
/** The chimney of the workshop that Geir circled. */
const stack = rings.find(({ chimney }) => Math.hypot(chimney!.x - 64.9, chimney!.z - 81.2) < 0.5)!.chimney!;
const { point: hold } = rings.find(({ chimney }) => chimney === stack)!;
const middle = new THREE.Vector3(stack.x, hold.y, stack.z);
const radius = Math.hypot(hold.x - stack.x, hold.z - stack.z);

const SIDES = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2), 0, Math.sin((i / 8) * Math.PI * 2)));
const still: Input = { move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false };
/** Looks from where Pim is at a spot, and holds the hook. */
function aim(p: Player, at: THREE.Vector3): Input {
  const { x, y, z } = at.clone().sub(p.position);
  return { ...still, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y - EYE, Math.hypot(x, z)), hook: true };
}
/** Pim in the air to one side of the chimney and under its ring, on the way towards it. */
function approach(side: THREE.Vector3) {
  const p = createPlayer(middle.clone().addScaledVector(side, 13).setY(middle.y - 7));
  p.grounded = false;
  p.velocity.copy(side).multiplyScalar(-12);
  return p;
}
/** Whether Pim is against any of the chimney's brick. */
function touches(p: Player) {
  const probe = new THREE.Vector3(), normal = new THREE.Vector3();
  return near(stack.x, stack.z, stack.x, stack.z, 0.1).some((index) => {
    const box = solids[index];
    return Math.hypot(box.center.x - stack.x, box.center.z - stack.z) < 0.1 && [0.34, 0.92, 1.5].some((up) => overlap(box, probe.copy(p.position).setY(p.position.y + up), 0.36, normal) > 0);
  });
}

test("every tall chimney has a ring, and the line ends on the drawn one", async () => {
  const stacks = props.filter(({ name }) => name.startsWith("house-stack"));
  // The workshops' chimneys, and the flue of the boiler house at the wash steps.
  expect(new Set(rings.map(({ beam }) => beam)).size).toBe(stacks.length + 1);
  const drawn: THREE.Vector3[] = [];
  const models = [["house-stack", stacks.map(({ place }) => place)], ["wash-steps-works", city.spots.get("wash-steps-works")!]] as const;
  for (const [name, places] of models) {
    const { scene } = await new GLTFLoader().parseAsync(await Bun.file(`models/${name}.glb`).arrayBuffer(), "");
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.material.name !== "ring_iron") return;
      const { position } = node.geometry.attributes;
      for (const place of places) for (let i = 0; i < position.count; i++) drawn.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).applyMatrix4(place));
    });
  }
  for (const { point } of rings) expect(Math.min(...drawn.map((at) => at.distanceTo(point)))).toBeLessThan(0.22);
});

test("the hook takes the ring from every side", () => {
  for (const side of SIDES) {
    const p = approach(side);
    p.velocity.set(0, 0, 0);
    step(p, aim(p, middle));
    expect(p.rope?.chimney).toEqual(stack);
    // The line does not go through the brick.
    const eye = p.position.clone().setY(p.position.y + EYE), line = p.rope!.point.clone().sub(eye), far = line.length();
    expect(raycast(eye, line.divideScalar(far), far - 0.1)).toBeGreaterThanOrEqual(far - 0.1);
  }
});

test("Pim swings past the chimney without touching it and leaves with speed", () => {
  for (const side of SIDES) {
    const p = approach(side);
    // At the edge of the ring, off to the side.
    const input = aim(p, middle.clone().add(new THREE.Vector3(-side.z, 0, side.x).multiplyScalar(radius)));
    let passed = false;
    for (let t = 0; t < 3 && !passed; t += STEP) {
      step(p, input);
      expect(touches(p)).toBe(false);
      passed = (p.position.x - stack.x) * side.x + (p.position.z - stack.z) * side.z < -3;
    }
    expect(passed).toBe(true);
    step(p, { ...input, hook: false });
    expect(p.rope).toBeNull();
    expect(p.velocity.length()).toBeGreaterThan(8);
    for (let t = 0; t < 0.5; t += STEP) {
      step(p, still);
      expect(touches(p)).toBe(false);
    }
  }
});
