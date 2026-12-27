import { expect, test } from "bun:test";
import { DoubleSide, Matrix4, Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { city } from "./city";
import { groundAt, HILL_SHAPES } from "./hills";
import { fronts } from "./houses";
import { GROUND } from "./level";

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
