// Runs through the places, played by a bot. They are for clips and tests, and the game only plays one that `?tour=` names.
import type { Input, Player } from "../../movement/player";
import { baths } from "../../places/baths/tour";
import { fanTour } from "../../places/fan-works/tour";
import { firstDeckTour, liftCourtTour, theaterTour } from "../../places/first-deck/tour";
import { graftQuay, underGraftQuay } from "../../places/graft-quay/tour";
import { harborTour, shoreTour } from "../../places/harbor/tour";
import { hillsideHomes } from "../../places/hillside-homes/tour";
import { marketStreet } from "../../places/market-street/tour";
import { crateSwing, orchards, orchardsPier } from "../../places/orchards/tour";
import { station } from "../../places/station/tour";
import { aroundWashSteps, underWashSteps, washSteps } from "../../places/wash-steps/tour";
import { weirTour } from "../../places/weir/tour";
import { archSwing, underArches } from "./arches";
import { combs, fanLamps, lamps } from "./floats";
import { sailSwing } from "./sails";
import { train } from "./train";

/** Where a run starts, how long it is in seconds, and who plays it. */
export type Tour = { start: [number, number, number]; length: number; createBot(): (player: Player) => Input };
export const TOURS: Record<string, Tour> = {
  "market-street": marketStreet,
  "hillside-homes": hillsideHomes,
  orchards,
  "orchards-pier": orchardsPier,
  "crate-swing": crateSwing,
  baths,
  weir: weirTour,
  station,
  "fan-works": fanTour,
  "first-deck": firstDeckTour,
  "lift-court": liftCourtTour,
  theater: theaterTour,
  harbor: harborTour,
  "harbor-shore": shoreTour,
  "wash-steps": washSteps,
  "under-wash-steps": underWashSteps,
  "around-wash-steps": aroundWashSteps,
  "graft-quay": graftQuay,
  "under-graft-quay": underGraftQuay,
  "under-arches": underArches,
  "arch-swing": archSwing,
  combs,
  lamps,
  "fan-lamps": fanLamps,
  "sail-swing": sailSwing,
  train,
};
