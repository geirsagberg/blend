import { Vector3 } from "three";
import { places } from "./map/places";
import { createPlayer } from "./movement/player";
import { PLACES } from "./places";

export function shortcut(code: string) {
  if (!/^Digit\d$/.test(code)) return;
  return places[(Number(code[5]) || 10) - 1];
}

/** A place's name, or where the feet are as `x,y,z` with yaw and pitch in radians if wanted. */
export function startAt(slug: string) {
  const [x, y, z, turn = 0, tilt = 0] = slug.split(",").map(Number);
  if (z !== undefined && [x, y, z, turn, tilt].every(Number.isFinite)) return { ...createPlayer(new Vector3(x, y, z)), yaw: turn, pitch: tilt };
  const place = PLACES.find(({ name }) => name === slug);
  if (!place) return;
  const { stand, yaw, pitch } = Object.values(place.views)[0];
  return { ...createPlayer(new Vector3(...stand)), yaw, pitch };
}
