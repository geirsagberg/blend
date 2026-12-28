// The places of Saltcourt, mapped in `concepts/places`. Each has a folder here, and may have one line in `draw.ts` for what moves.
import { baths } from "./baths/baths";
import { fanWorks } from "./fan-works/fan-works";
import { firstDeck } from "./first-deck/first-deck";
import { graftQuay } from "./graft-quay/graft-quay";
import { harbor } from "./harbor/harbor";
import { hillsideHomes } from "./hillside-homes/hillside-homes";
import { marketStreet } from "./market-street/market-street";
import { orchards } from "./orchards/orchards";
import { station } from "./station/station";
import { washSteps } from "./wash-steps/wash-steps";
import { weir } from "./weir/weir";
import type { Place } from "./place";

/** A place inside the area of another comes before it. */
export const PLACES: Place[] = [
  washSteps,
  graftQuay,
  marketStreet,
  hillsideHomes,
  orchards,
  baths,
  weir,
  station,
  fanWorks,
  harbor,
  firstDeck,
];

/** The place at a spot on the map, or one within `wide` and `deep` of it. */
export const placeAt = (x: number, z: number, wide = 0, deep = 0) =>
  PLACES.find(({ area: [x0, x1, z0, z1] }) => x + wide > x0 && x - wide < x1 && z + deep > z0 && z - deep < z1);
