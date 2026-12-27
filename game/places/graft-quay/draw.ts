// What moves on Graft Quay: the airship.
import type { Drawing } from "../place";
import { drawShip } from "./ship.draw";

export const drawGraftQuay = (): Promise<Drawing> => drawShip();
