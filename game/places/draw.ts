// What places draw in their own way: things that move, and shapes that are not models or boxes.
import { drawBaths } from "./baths/draw";
import { drawFanWorks } from "./fan-works/draw";
import { drawHarbor } from "./harbor/draw";
import { drawMarketStreet } from "./market-street/draw";
import { drawOrchards } from "./orchards/draw";
import { drawStation } from "./station/draw";
import { drawWeir } from "./weir/draw";
import type { Drawing } from "./place";

const DRAWINGS: (() => Promise<Drawing>)[] = [
  drawMarketStreet,
  drawOrchards,
  drawBaths,
  drawWeir,
  drawFanWorks,
  drawHarbor,
  drawStation,
];
export const drawPlaces = () => Promise.all(DRAWINGS.map((draw) => draw()));
