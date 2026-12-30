// Runs through the places, played by a bot, for clips and tests. The game plays one that `?tour=` names or the pause view picks.
import type { Input, Player } from "../../movement/player";
import { baths, underSwimmers } from "../../places/baths/tour";
import { fanTour } from "../../places/fan-works/tour";
import { firstDeckTour, liftCourtTour, theaterTour } from "../../places/first-deck/tour";
import { graftQuay, underGraftQuay } from "../../places/graft-quay/tour";
import { harborTour, shoreTour } from "../../places/harbor/tour";
import { hillsideHomes } from "../../places/hillside-homes/tour";
import { marketStreet } from "../../places/market-street/tour";
import { crateSwing, orchards, orchardsPier } from "../../places/orchards/tour";
import { station, stationRide } from "../../places/station/tour";
import { aroundWashSteps, underWashSteps, washSteps } from "../../places/wash-steps/tour";
import { weirTour } from "../../places/weir/tour";
import { archSwing, underArches } from "./arches";
import { overStage, throughArches, underDeck, zipline } from "./film";
import { combEnds, combs, fanLamps, lamps, toFan } from "./floats";
import { fold } from "./fold";
import { sailSwing } from "./sails";
import { train } from "./train";

/** Where a run starts, how long it is in seconds, and who plays it. */
export type Tour = { start: [number, number, number]; length: number; createBot(): (player: Player) => Input };
const orchardFold = fold(orchards, { at: 7.903, yaw: -0.686, pitch: 0.451, wait: 0.519, off: 1.11, jump: true, length: 12 });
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
  "orchard-fold": orchardFold,
  "through-arches": throughArches(orchardFold),
  "over-stage": overStage,
  "under-swimmers": underSwimmers,
  "station-ride": stationRide,
  "light-well": underDeck([1.28, 32.73, 64.22], [{ z: 31, from: 69.69, rise: 0.25, aside: -0.23 }, { z: -4.5, from: 35.98, rise: 0.23, aside: -0.2 }, { z: -34, from: -11.76, rise: 0.72, aside: -0.07 }]),
  zipline,
  "comb-ends": combEnds,
  "to-fan": toFan,
  combs,
  lamps,
  "fan-lamps": fanLamps,
  "sail-swing": sailSwing,
  train,
};
