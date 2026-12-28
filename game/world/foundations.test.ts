import { expect, test } from "bun:test";
import { DoubleSide, Matrix4, Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LAND, ground, isOurs } from "../places/weir/weir";
import { city } from "./city";
import { groundAt, HILL_SHAPES } from "./hills";
import { fronts } from "./houses";
import { type Box, GROUND } from "./level";
import { solids } from "./solids";

test("The lower walls meet paving or rock all along the street", () => {
  const floors = [...city.built.values()].flat().filter(({ center, half, turn }) =>
    center.y + half.y >= GROUND - 0.001 && center.y - half.y < GROUND && Math.abs(turn.w) > 0.9999);
  const gaps: Vector3[] = [];
  for (const { corners: [a, b] } of fronts) {
    if (a.y !== GROUND || b.y !== GROUND) continue;
    for (let i = 0; i <= 16; i++) {
      const point = a.clone().lerp(b, i / 16);
      const { x, z } = point;
      if (groundAt(x, z) >= GROUND) continue;
      if (!floors.some(({ center, half }) => Math.abs(x - center.x) <= half.x + 0.01 && Math.abs(z - center.z) <= half.z + 0.01)) gaps.push(point);
    }
  }
  expect(gaps).toEqual([]);
});

test("The stone under each hillside home reaches the slope along every wall", async () => {
  const gaps: string[] = [];
  for (const [name, [body]] of Object.entries(HILL_SHAPES)) {
    const file = Bun.file(new URL(`../../models/${name}.glb`, import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
    const stone: Mesh[] = [];
    scene.traverse((mesh) => {
      if (mesh instanceof Mesh && mesh.material.name === "drystone") {
        mesh.material.side = DoubleSide;
        stone.push(mesh);
      }
    });
    const { half } = body(new Matrix4());
    for (const frame of city.spots.get(name) ?? []) {
      let gap = 0;
      for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) {
        const t = i / 8 - 1;
        for (const [u, v] of [[s, t], [t, s]]) {
          // The render extends a metre below the floor and overlaps the stone.
          const foot = new Vector3(u * half.x, -1, (v - 1) * half.z);
          const ray = new Raycaster(foot, new Vector3(0, -1, 0));
          const bottom = ray.intersectObjects(stone).at(-1)?.point ?? foot;
          bottom.applyMatrix4(frame);
          gap = Math.max(gap, bottom.y - groundAt(bottom.x, bottom.z));
        }
      }
      if (gap > 0.02) gaps.push(`${name} ${frame.elements.slice(12, 15).map(Math.round)} ${gap.toFixed(2)}`);
    }
  }
  expect(gaps).toEqual([]);
});

test("Every pier, house and terrace stands on something", () => {
  const inside = ({ center, half, turn }: Box, at: Vector3) => {
    const { x, y, z } = at.clone().sub(center).applyQuaternion(turn.clone().invert());
    return Math.abs(x) <= half.x + 0.02 && Math.abs(y) <= half.y + 0.02 && Math.abs(z) <= half.z + 0.02;
  };
  const hanging: string[] = [];
  for (const box of solids) {
    const { center, half, turn, surface } = box;
    if (!["boards", "cast", "dressed", "house"].includes(surface) || Math.min(half.x, half.z) < 1.5 || half.y < 1.6 || Math.abs(turn.x) + Math.abs(turn.z) > 0.01) continue;
    const near = solids.filter((other) => other !== box && other.center.distanceTo(center) < other.half.length() + half.length() + 1);
    // Points just under its edge, all the way around.
    const edge = [-1, 1].flatMap((s) => [-1, -0.5, 0, 0.5, 1].flatMap((t) => [[s, t], [t, s]]))
      .map(([u, v]) => new Vector3(u * (half.x - 0.15), -half.y - 0.3, v * (half.z - 0.15)).applyQuaternion(turn).add(center));
    const open = edge.filter((at) => groundAt(at.x, at.z) < at.y && !near.some((other) => inside(other, at)));
    if (open.length > edge.length * 0.45) hanging.push(`${surface} ${center.toArray().map(Math.round)}`);
  }
  expect(hanging).toEqual([]);
});

test("Every corner of every tunnel wing reaches the ground", async () => {
  const file = Bun.file(new URL("../../models/tunnel-mouth.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const feet = new Map<string, Vector3>();
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || mesh.material.name !== "tunnel_stone") return;
    const vertices = mesh.geometry.getAttribute("position");
    for (let i = 0; i < vertices.count; i++) {
      const p = new Vector3().fromBufferAttribute(vertices, i);
      if (Math.abs(p.x) < 5 || p.y > -3.1) continue;
      const key = `${p.x},${p.z}`;
      if (p.y < (feet.get(key)?.y ?? Infinity)) feet.set(key, p);
    }
  });
  expect(feet.size).toBe(32);
  for (const frame of city.spots.get("tunnel-mouth")!) for (const foot of feet.values()) {
    const { x, y, z } = foot.clone().applyMatrix4(frame);
    const overWeir = x >= LAND.x[0] && x <= LAND.x[1] && z >= LAND.z[0] && z <= LAND.z[1] && isOurs(x, z);
    expect(y).toBeLessThanOrEqual(overWeir ? ground(x, z) : groundAt(x, z));
  }
});

test("Every railway pier and its solid shaft face along the track", () => {
  // The walk runs on where a turnout lays the bed.
  const bays = [...city.spots.get("rail-bay")!, ...city.spots.get("rail-walk")!];
  const feet = city.spots.get("rail-foot")!;
  expect(feet.length).toBeGreaterThan(0);
  for (const foot of feet) {
    const base = new Vector3().setFromMatrixPosition(foot);
    const here = (p: Vector3) => Math.hypot(p.x - base.x, p.z - base.z) < 0.03;
    const bay = bays.find((m) => here(new Vector3(0, 0, 3).applyMatrix4(m)))!;
    const across = new Vector3().setFromMatrixColumn(bay, 0);
    expect(new Vector3().setFromMatrixColumn(foot, 0).dot(across)).toBeCloseTo(1, 6);
    const shaft = solids.find(({ center, surface, half }) => here(center) && surface === "boards" && Math.abs(half.x - 1) < 0.01)!;
    expect(new Vector3(1, 0, 0).applyQuaternion(shaft.turn).dot(across)).toBeCloseTo(1, 6);
  }
});

test("The whole foot of every arch rib goes into the ledge of a corbel from above", () => {
  const ledges = solids.filter(({ surface, half }) => surface === "boards" && half.x > 1.5 && half.y < 1);
  /** The underside of a rib, `z` along the arch. */
  const under = (z: number) => -3.55 - 7.6 * (z / 14.4) ** 2;
  const loose: string[] = [];
  for (const arch of city.spots.get("viaduct-arch")!) for (const s of [-1, 1]) for (const x of [-1.49, -1.01, 1.01, 1.49]) {
    const from = (ledge: Box, y: number, z: number) => new Vector3(x, y, s * z).applyMatrix4(arch).sub(ledge.center).applyQuaternion(ledge.turn.clone().invert());
    const holds = ledges.some((ledge) => {
      const { half } = ledge;
      const [low, high] = [under(14.4), under(14.4) + 0.52].map((y) => from(ledge, y, 14.4));
      if (low.y < -half.y || high.y > half.y) return false;
      // Follow the rib out until it is clear of the ledge.
      for (let z = 14.4; z > 12; z -= 0.05) {
        const at = from(ledge, under(z), z);
        if (at.y > half.y) return true;
        if (Math.abs(at.x) > half.x || Math.abs(at.z) > half.z) return false;
      }
      return false;
    });
    if (!holds) loose.push(`${new Vector3(x, -10.8, s * 14.4).applyMatrix4(arch).toArray().map(Math.round)}`);
  }
  expect(loose).toEqual([]);
});
