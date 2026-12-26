// Runs through the places, played by a bot. They are for clips and tests, and the game does not load them.
import type { Input, Player } from "../../movement/player";
import { fanTour } from "./fan-works";
import { marketStreet } from "./market-street";

/** Where a run starts, how long it is in seconds, and who plays it. */
export type Tour = { start: [number, number, number]; length: number; createBot(): (player: Player) => Input };
export const TOURS: Record<string, Tour> = { "market-street": marketStreet, "fan-works": fanTour };
