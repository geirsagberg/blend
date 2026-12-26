// The places of Saltcourt, mapped in `concepts/places`. Each has a file here that lays it out, and may have one in `draw.ts` for what moves.
import type { Mood, WeatherName } from "../../look/weather";
import type { Vector3 } from "three";
import { harbor } from "./harbor";
import type { Tools } from "../city";
import type { Box } from "../level";
import type { Shape } from "../shapes";
import { fanWorks } from "./fan-works";
import { hillsideHomes } from "./hillside-homes";
import { marketStreet } from "./market-street";
import { baths } from "./baths";
import { weir } from "./weir";
import { orchards } from "./orchards";
import { station } from "./station";

/** A spot to look from. `stand` is where the feet are, and the angles are in radians.
 * `at` is the moment of its picture in seconds, which decides where the trains are. */
export type View = { stand: [number, number, number]; yaw: number; pitch: number; weather: WeatherName; at?: number; fov?: number };
export type Place = {
  name: string;
  /** Its ground on the map: x from and to, then z from and to. The rest of the city stays out of it. */
  area: [number, number, number, number];
  /** The spots its paintings are seen from. `?place=` starts a game at the first. */
  views: Record<string, View>;
  /** How high its land lies, also a little beyond its area, where the hills run on from it. Without this they meet it with a plain slope. */
  ground?(x: number, z: number): number;
  /** Whether the hills run on through it, over the land that `ground` describes. */
  hilly?: boolean;
  /** The weather that comes when Pim arrives on foot or by cable. */
  weather?: WeatherName;
  /** What its streets do to any weather. It gathers on the way down between the houses. */
  mood?: Mood;
  /** How many meters in from its edge the mood is there in full. */
  edge?: number;
  /** Solid boxes that count as part of the route, so that Pim survives a hard landing on them. The place draws them itself. */
  route?: Box[];
  /** Whether it holds up the railway at a spot, instead of the ordinary piers. */
  carries?(at: Vector3): boolean;
  /** Whether it lays the rails at a spot too, on a bed of its own. */
  laysRails?(at: Vector3): boolean;
  /** Where the city leaves out its ground, because the place digs deeper: x from and to, then z from and to. */
  dug?: [number, number, number, number];
  /** Where it builds the ordinary houses itself: x from and to, then z from and to. */
  houses?: [number, number, number, number];
  /** Boxes that piers of the rest of the city may stand on here. */
  floors?: Box[];
  /** The solid parts of its own models. */
  shapes?: Record<string, Shape[]>;
  /** What its shore sounds like: spots on the map where waves lap against stone, the old wood there that creaks, and spots along falling water. */
  shore?: { laps?: [x: number, z: number][]; creaks?: Vector3; falls?: Vector3[] };
  /** Models of its own whose shadows nobody would miss, such as creepers and distant trees. */
  shadowless?: string[];
  layOut(tools: Tools): void;
};

export const PLACES: Place[] = [
  marketStreet,
  hillsideHomes,
  orchards,
  baths,
  weir,
  station,
  fanWorks,
  harbor,
];

/** The place at a spot on the map, or one within `wide` and `deep` of it. */
export const placeAt = (x: number, z: number, wide = 0, deep = 0) =>
  PLACES.find(({ area: [x0, x1, z0, z1] }) => x + wide > x0 && x - wide < x1 && z + deep > z0 && z - deep < z1);
