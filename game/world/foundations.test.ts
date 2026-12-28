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
