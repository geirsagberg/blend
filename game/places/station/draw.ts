import { shared } from "../../look/paint";
import type { Drawing } from "../place";
import { BACK, at } from "./station";

export async function drawStation(): Promise<Drawing> {
  const mouth = at(-2, -1, 0);
  const out = at(-2, -1, 1).sub(mouth);
  shared.uHall.value.set(mouth.x, mouth.y, mouth.z, 14);
  shared.uHallOut.value.set(out.x, out.z, 11, -BACK);
  return {};
}
