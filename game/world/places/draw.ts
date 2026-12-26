// What places draw in their own way: things that move, and shapes that are not models or boxes.
import { drawHarbor } from "./harbor.draw";
import type { Object3D, Vector3, WebGLRenderer } from "three";
import { drawFanWorks } from "./fan-works.draw";
import { drawMarketStreet } from "./market-street.draw";
import { drawBaths } from "./baths.draw";
import { drawWeir } from "./weir.draw";
import { drawOrchards } from "./orchards.draw";
import { drawStation } from "./station.draw";

/** `world` is lit and solid to look at. `air` holds steam, spray and other things to see through. `ahead` draws pictures that the world shows, before the world itself. */
export type Drawing = { world?: Object3D; air?: Object3D; update?(time: number, eye: Vector3): void; ahead?(renderer: WebGLRenderer): void };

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
