// The places of Saltcourt, mapped in `concepts/places`. Each has a file here that lays it out, and may have one in `draw.ts` for what moves.
import type { WeatherName } from "../../look/weather";
import type { Tools } from "../city";
import type { Box } from "../level";
import type { Shape } from "../shapes";
import { hillsideHomes } from "./hillside-homes";

/** A spot to look from. `stand` is where the feet are, and the angles are in radians. */
export type View = { stand: [number, number, number]; yaw: number; pitch: number; weather: WeatherName };
export type Place = {
  name: string;
  /** Its ground on the map: x from and to, then z from and to. The rest of the city stays out of it. */
  area: [number, number, number, number];
  /** The spots its paintings are seen from. `?place=` starts a game at the first. */
  views: Record<string, View>;
  /** The weather that comes when Pim arrives on foot or by cable. */
  weather?: WeatherName;
  /** Boxes that piers of the rest of the city may stand on here. */
  floors?: Box[];
  /** The solid parts of its own models. */
  shapes?: Record<string, Shape[]>;
  /** Models of its own whose shadows nobody would miss, such as creepers and distant trees. */
  shadowless?: string[];
  layOut(tools: Tools): void;
};

export const PLACES: Place[] = [hillsideHomes];

/** The place at a spot on the map, or one within `wide` and `deep` of it. */
export const placeAt = (x: number, z: number, wide = 0, deep = 0) =>
  PLACES.find(({ area: [x0, x1, z0, z1] }) => x + wide > x0 && x - wide < x1 && z + deep > z0 && z - deep < z1);
