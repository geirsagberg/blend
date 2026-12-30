// What moves on Graft Quay: the airship, the sail that folds to let it pass, and the leaves of the trees.
import { Group, Matrix4, Quaternion, Vector3 } from "three";
import { scatter } from "../../world/models";
import { matrixAt } from "../../world/place";
import type { Drawing } from "../place";
import { QUAY, TREES } from "./graft-quay";
import { blades } from "./sail";
import { drawShip } from "./ship.draw";

/** From this close, a tree has all its leaves and sways. */
const NEAR = 14;
/** One of the trees on the deck. */
async function grown([x, z, turn, scale, kind]: (typeof TREES)[number]) {
  const spot = matrixAt({ x, y: QUAY.top + 1.2, z, turn: turn * 2, scale });
  const [full, plain] = await Promise.all([scatter(`orchards-tree-near-${kind}`, [spot]), scatter(`orchards-tree-${kind}`, [spot])]);
  full.stay(1);
  const place = new Matrix4(), bend = new Matrix4();
  return { group: new Group().add(full.group, plain.group), update(time: number, eye: Vector3) {
    const near = Math.hypot(eye.x - x, eye.y - QUAY.top - 2, eye.z - z) < NEAR;
    full.group.visible = near;
    plain.group.visible = !near;
    if (near) full.move(0, place.copy(spot).multiply(bend.makeRotationZ(0.018 * Math.sin(time * 1.7 + x + z * 0.6))));
  } };
}

export async function drawGraftQuay(): Promise<Drawing> {
  const [ship, sail, trees] = await Promise.all([drawShip(), scatter("graft-quay-blade", blades.map(() => new Matrix4())), Promise.all(TREES.map(grown))]);
  const at = new Vector3(), turn = new Quaternion(), size = new Vector3(1, 1, 1), place = new Matrix4();
  const turnBlades = (time: number) => blades.forEach(({ course }, i) => {
    course(time, at, turn);
    sail.move(i, place.compose(at, turn, size));
  });
  turnBlades(0);
  sail.stay(12);
  return { world: new Group().add(ship.world!, sail.group, ...trees.map(({ group }) => group)), update(time, eye, ...rest) {
    ship.update?.(time, eye, ...rest);
    turnBlades(time);
    for (const tree of trees) tree.update(time, eye);
  } };
}
