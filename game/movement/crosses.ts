// For tests: whether Pim went through something.
import { Vector3 } from "three";
import { HILL } from "../world/solids";
import { BODY } from "./player";
import { raycast } from "./solid";

/** The solid that stands still and that the middle of the body went into on its way between two places of the feet, or -1. */
export function crosses(from: Vector3, to: Vector3) {
  const way = to.clone().sub(from), far = way.length(), hit = { box: -1 };
  if (far < 1e-6) return -1;
  way.divideScalar(far);
  for (const height of BODY) if (raycast(from.clone().setY(from.y + height), way, far, hit) < far && hit.box < HILL) return hit.box;
  return -1;
}
