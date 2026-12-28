import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { drawWeir } from "../places/weir/draw";
import { drawHills } from "./hills.draw";
import { TUNNEL_ENDS, TUNNELS, branch } from "./level";

test("No hillside cuts across a tunnel as seen from either end", async () => {
  const hills = [...drawHills().children, ...(await drawWeir()).world!.children].filter((mesh): mesh is Mesh => mesh instanceof Mesh && [mesh.material].flat()[0].name === "slope");
  for (const [start, end] of TUNNELS) for (let along = start; along < end; along += 3) {
    const a = branch.at(along, new Vector3());
    const b = branch.at(Math.min(end, along + 3), new Vector3());
    const across = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
    for (const [from, to] of [[a, b], [b, a]]) for (const side of [-2.5, 0, 2.5]) for (const up of [1, 4, 6]) {
      const origin = from.clone().addScaledVector(across, side);
      origin.y += up;
      const ray = new Raycaster(origin, to.clone().sub(from).normalize(), 0, a.distanceTo(b));
      for (const { point, object, face } of ray.intersectObjects<Mesh>(hills)) {
        // Raycasting sees even the fragments cut away by DUG in the slope shader.
        const material = [object.material].flat()[face!.materialIndex];
        const cut = material.defines?.DUG !== undefined && TUNNEL_ENDS.some(({ at, out }) => {
          const p = point.clone().sub(at);
          return Math.abs(p.dot(out)) < 9 && p.y > -0.5 && Math.hypot(p.x * out.z - p.z * out.x, Math.max(0, p.y - 4.5)) < 3.6;
        });
        expect(cut, `Land at ${point.toArray()}`).toBe(true);
      }
    }
  }
});
