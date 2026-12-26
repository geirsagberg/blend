// Runs through the places, played by a bot. They are for clips and tests, and the game does not load them.
import { harborTour } from "./harbor";
import type { Input, Player } from "../../movement/player";
import { combs, lamps } from "./floats";
import { fanTour } from "./fan-works";
import { hillsideHomes } from "./hillside-homes";
import { marketStreet } from "./market-street";
import { orchards } from "./orchards";
import { baths } from "./baths";
import { station } from "./station";
import { weirTour } from "./weir";

/** Where a run starts, how long it is in seconds, and who plays it. */
export type Tour = { start: [number, number, number]; length: number; createBot(): (player: Player) => Input };
export const TOURS: Record<string, Tour> = {
  "market-street": marketStreet,
  "hillside-homes": hillsideHomes,
  orchards,
  baths,
  weir: weirTour,
  station,
  "fan-works": fanTour,
  harbor: harborTour,
  combs,
  lamps,
};
