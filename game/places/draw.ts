// What places draw in their own way: things that move, and shapes that are not models or boxes.
import { drawBaths } from "./baths/draw";
import { drawFanWorks } from "./fan-works/draw";
import { drawFirstDeck } from "./first-deck/draw";
import { drawGraftQuay } from "./graft-quay/draw";
import { drawHarbor } from "./harbor/draw";
import { drawMarketStreet } from "./market-street/draw";
import { drawOrchards } from "./orchards/draw";
import { drawStation } from "./station/draw";
import { drawWashSteps } from "./wash-steps/draw";
import { drawWeir } from "./weir/draw";
import type { Drawing } from "./place";

const DRAWINGS: (() => Promise<Drawing>)[] = [
  drawMarketStreet,
  drawOrchards,
  drawBaths,
  drawWeir,
  drawFanWorks,
  drawFirstDeck,
  drawHarbor,
  drawStation,
  drawWashSteps,
  drawGraftQuay,
];
/** Paints whoever swims in the pool of the baths, below its water. */
export { AFTER_WATER, underwater } from "./baths/draw";
export const drawPlaces = () => Promise.all(DRAWINGS.map((draw) => draw()));
