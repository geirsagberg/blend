import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { drawWeir } from "../places/weir/draw";
import { drawHills } from "./hills.draw";
import { TUNNEL_ENDS, TUNNELS, branch } from "./level";

/** Raycasting sees even the fragments cut away by DUG in the slope shader. */
const cutAway = (point: Vector3, object: Mesh, side: number) => [object.material].flat()[side].defines?.DUG !== undefined && TUNNEL_ENDS.some(({ at, out }) => {
  const p = point.clone().sub(at);
  const along = p.dot(out.clone().setY(0));
  return Math.abs(along) < 9 && p.y > -0.5 && Math.hypot(p.x * out.z - p.z * out.x, Math.max(0, p.y - 4.5)) < (along < 0 && p.y < 3 ? 4.4 : 3.6);
});
const slopes = async () => [...drawHills().children, ...(await drawWeir()).world!.children].filter((mesh): mesh is Mesh => mesh instanceof Mesh && [mesh.material].flat()[0].name === "slope");

test("No hillside cuts across a tunnel as seen from either end", async () => {
  const hills = await slopes();
  for (const [start, end] of TUNNELS) for (let along = start; along < end; along += 3) {
    const a = branch.at(along, new Vector3());
    const b = branch.at(Math.min(end, along + 3), new Vector3());
    const across = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
    for (const [from, to] of [[a, b], [b, a]]) for (const side of [-2.5, 0, 2.5]) for (const up of [1, 4, 6]) {
      const origin = from.clone().addScaledVector(across, side);
      origin.y += up;
      const ray = new Raycaster(origin, to.clone().sub(from).normalize(), 0, a.distanceTo(b));
      for (const { point, object, face } of ray.intersectObjects<Mesh>(hills)) {
        expect(cutAway(point, object, face!.materialIndex), `Land at ${point.toArray()}`).toBe(true);
      }
    }
  }
});

test("No hillside shows inside a niche in a tunnel wall", async () => {
  const hills = await slopes();
  for (const [start, end] of TUNNELS) {
    const rings = Math.ceil((end - start) / 3);
    for (let ring = 5; ring < rings; ring += 12) {
      const [a, b] = [ring, ring + 1].map((i) => branch.at(start + ((end - start) * i) / rings, new Vector3()));
      const across = new Vector3(a.z - b.z, 0, b.x - a.x).normalize();
      const way = b.clone().sub(a).normalize();
      for (const along of [-0.7, -0.35, 0, 0.35, 0.7]) for (const up of [0.6, 1.2, 1.8, 2.4]) {
        const origin = a.clone().lerp(b, 0.5).addScaledVector(across, 3).addScaledVector(way, along);
        origin.y += up;
        for (const { point, object, face } of new Raycaster(origin, across, 0, 1.25).intersectObjects<Mesh>(hills))
          expect(cutAway(point, object, face!.materialIndex), `Land at ${point.toArray()}`).toBe(true);
      }
    }
  }
});
