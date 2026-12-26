import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { raycast } from "../movement/solid";
import { STREET, orchardLine } from "./level";

test("The lane stays open through the long house and down to the quay", () => {
  const ahead = new Vector3(0, 0, -1);
  for (const x of [-7.5, -5, -2.5]) for (const high of [0.4, 1.5, 2.4]) expect(raycast(new Vector3(x, STREET + high, -380), ahead, 40)).toBeGreaterThan(33);
});

test("Nothing on the long roof comes within 8 m under the cables", () => {
  const down = new Vector3(0, -1, 0);
  const at = new Vector3();
  for (const cable of [orchardLine.ride, orchardLine.crates])
    for (let along = 0; along < cable.length; along++) if (cable.at(along, at).z < -386 && at.z > -404) expect(raycast(at.clone().setY(at.y - 0.5), down, 60)).toBeGreaterThan(8);
});
