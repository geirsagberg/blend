// How a place changes the weather in its streets.
import { placeAt } from "../places";
import { STEAM } from "../world/level";
import { mix, mixed } from "./weather";

/** What a deep street does to the weather, as factors: how bright the sky is, what color its light takes in the haze and the steam,
 * how much light the walls throw back, how thick the haze is, and how bright the lamps and the picture are.
 * The sky has no color here, since a tint turns the warm clouds of an evening green. */
export type Mood = { sky: number; air: [number, number, number]; bounce: number; haze: number; lamps: number; exposure: number };
const OPEN: Mood = { sky: 1, air: [1, 1, 1], bounce: 1, haze: 1, lamps: 1, exposure: 1 };
/** The mood at a spot. It comes on over the first meters into a place, and below its roofs. */
export function moodAt({ x, y, z }: { x: number; y: number; z: number }): Mood {
  const place = placeAt(x, z);
  if (!place?.mood) return OPEN;
  const { area: [x0, x1, z0, z1], mood } = place;
  const ease = (t: number) => Math.max(0, Math.min(1, t)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, t)));
  const deep = ease(Math.min(x - x0, x1 - x, z - z0, z1 - z) / (place.edge ?? 16)) * ease((STEAM - 2 - y) / 20);
  const part = (key: "sky" | "bounce" | "haze" | "lamps" | "exposure") => mix(1, mood[key], deep);
  return { sky: part("sky"), air: mixed(OPEN.air, mood.air, deep), bounce: part("bounce"), haze: part("haze"), lamps: part("lamps"), exposure: part("exposure") };
}
