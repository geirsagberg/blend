// What moves on Graft Quay: the airship, and the sail that folds to let it pass.
import { Group, Matrix4, Quaternion, Vector3 } from "three";
import { scatter } from "../../world/models";
import type { Drawing } from "../place";
import { blades } from "./sail";
import { drawShip } from "./ship.draw";

export async function drawGraftQuay(): Promise<Drawing> {
  const [ship, sail] = await Promise.all([drawShip(), scatter("graft-quay-blade", blades.map(() => new Matrix4()))]);
  const at = new Vector3(), turn = new Quaternion(), size = new Vector3(1, 1, 1), place = new Matrix4();
  const turnBlades = (time: number) => blades.forEach(({ course }, i) => {
    course(time, at, turn);
    sail.move(i, place.compose(at, turn, size));
  });
  turnBlades(0);
  sail.stay(12);
  return { world: new Group().add(ship.world!, sail.group), update(time, eye, camera) {
    ship.update?.(time, eye, camera);
    turnBlades(time);
  } };
}
