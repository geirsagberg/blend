import { Vector3 } from "three";
import { places } from "./map/places";
import { createPlayer } from "./movement/player";
import { PLACES } from "./places";

export function shortcut(code: string) {
  if (!/^Digit\d$/.test(code)) return;
  return places[(Number(code[5]) || 10) - 1];
}

export function startAt(slug: string) {
  const place = PLACES.find(({ name }) => name === slug);
  if (!place) return;
  const { stand, yaw, pitch } = Object.values(place.views)[0];
  return { ...createPlayer(new Vector3(...stand)), yaw, pitch };
}
