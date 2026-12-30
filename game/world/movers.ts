// What travels over the city on a course of its own, such as an airship: where each is, and where a spot on it is. The trains are in `level.ts`.
import { Quaternion, Vector3 } from "three";
import { type Aim, settledOn } from "../look/weather";
import { PLACES } from "../places";

export const movers = PLACES.flatMap((place) => place.movers ?? []);
/** Where each one is at the moment that the solids were last moved to. */
export const poses = movers.map(() => ({ position: new Vector3(), turn: new Quaternion() }));
export const moveMovers = (time: number, aim: Aim) => movers.forEach(({ course }, i) => course(time, poses[i].position, poses[i].turn, aim));
moveMovers(0, settledOn("afternoon"));

/** Where a spot on a mover is. `grip` is how far it is from the middle of the mover, before that is turned. */
export const onMover = (index: number, grip: Vector3, out: Vector3) => out.copy(grip).applyQuaternion(poses[index].turn).add(poses[index].position);
