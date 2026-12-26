// What places draw in their own way: things that move, and shapes that are not models or boxes.
import { drawHarbor } from "./harbor.draw";
import type { Object3D, Vector3 } from "three";
import { drawFanWorks } from "./fan-works.draw";
import { drawMarketStreet } from "./market-street.draw";
import { drawBaths } from "./baths.draw";
import { drawWeir } from "./weir.draw";
import { drawOrchards } from "./orchards.draw";

/** `world` is lit and solid to look at. `air` holds steam, spray and other things to see through. */
export type Drawing = { world?: Object3D; air?: Object3D; update?(time: number, eye: Vector3): void };

const DRAWINGS: (() => Promise<Drawing>)[] = [
  drawMarketStreet,
  drawOrchards,
  drawBaths,
  drawWeir,
  drawFanWorks,
  drawHarbor,
];
export const drawPlaces = () => Promise.all(DRAWINGS.map((draw) => draw()));
