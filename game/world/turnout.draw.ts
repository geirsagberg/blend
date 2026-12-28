// Draws the blades of the turnouts and their rods, and throws them for whichever train comes next.
import * as THREE from "three";
import { paint } from "../look/paint";
import { SWITCHES, switchSet } from "./level";
import { instances, partsOf } from "./models";
import { blades, reach } from "./turnout";

export async function drawTurnouts() {
  const still = new THREE.Matrix4();
  const lot = async (name: string, most: number) =>
    (await partsOf(name)).parts.map(({ geometry, local, surface }) => {
      const mesh = instances(geometry, paint(surface, { own: true }), Array.from({ length: most }, () => still), local);
      mesh.name = name;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return { mesh, local };
    });
  const sizes = SWITCHES.map((_, end) => blades(end, 0).rails.reduce((sum, rail) => sum + rail.length - 1, 0));
  const [rails, tips, rods] = await Promise.all([
    lot("rail-length", sizes.reduce((sum, n) => sum + n)),
    lot("rail-blade", SWITCHES.length * 2),
    lot("rail-cross", SWITCHES.length),
  ]);
  const world = [...rails, ...tips, ...rods].map(({ mesh }) => mesh);
  const place = (lot: typeof rails, at: number, matrix: THREE.Matrix4) => {
    for (const { mesh, local } of lot) mesh.setMatrixAt(at, still.multiplyMatrices(matrix, local));
  };
  const set = SWITCHES.map(() => -1);
  const update = (time: number) => {
    const next = SWITCHES.map((_, end) => switchSet(end, time));
    if (next.every((value, end) => value === set[end])) return;
    let at = 0;
    next.forEach((value, end) => {
      set[end] = value;
      const moving = blades(end, value);
      moving.rails.forEach((rail, side) => rail.forEach(([a, b], i) => {
        if (i === 0) place(tips, end * 2 + side, reach(a, b));
        else place(rails, at++, reach(a, b));
      }));
      place(rods, end, reach(...moving.rod).scale(new THREE.Vector3(0.55, 0.38, 1)));
    });
    for (const mesh of world) mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { world, update };
}
