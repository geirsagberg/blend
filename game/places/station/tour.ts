// Along the platform, up over the footbridge, down onto the roof of the train that has just come in, and out over the city with it.
import type { Player } from "../../movement/player";
import { at } from "./station";
import type { Tour } from "../../capture/tours";
import { type Leg, follow } from "../../capture/tours/legs";

const look = (x: number, y: number, n: number) => at(x, y, n).toArray();
/** How far a player has come along the platform, and across it. */
const along = ({ position }: Player) => position.clone().sub(at(0, 0, 0)).dot(at(0, 0, 1).sub(at(0, 0, 0)));
const across = ({ position }: Player) => position.clone().sub(at(0, 0, 0)).dot(at(1, 0, 0).sub(at(0, 0, 0)));

const LEGS: Leg[] = [
  { look: look(-5, 3, 12), until: (p) => along(p) > 0 },
  { look: look(-6.1, 3, 9), until: (p) => along(p) > 5 },
  { look: look(-6.1, 4, 14), run: false, until: (p) => p.velocity.length() < 3 },
  { look: look(-6.1, 7.6, 14), until: (p) => along(p) > 11.2 },
  { look: look(4, 7.4, 12.8), run: false, until: (_, since) => since > 0.35 },
  { look: look(4, 7.4, 12.8), until: (p) => across(p) > -1.6 },
  // On the bridge Pim stops to watch the train come in.
  { look: look(0.2, 3, -30), run: false, until: (p) => p.time > 16.3 },
  { look: look(0.2, 5, -20), jump: true, until: (_, since) => since > 0.25 },
  { look: look(0.2, 5, -20), until: (p) => p.grounded && along(p) < 11 },
  { look: look(0, 4.5, -40), until: (p) => along(p) < -15 },
  { look: look(0, 6, 40), run: false, until: (p, since) => since > 1.2 && p.velocity.length() < 1 },
  { look: look(0, 6, 40), until: (p) => along(p) > -6 },
  { look: look(4, 11, 40), run: false, until: () => false },
];

const play = (legs: Leg[]) => () => follow(legs, Math.atan2(at(0, 0, 0).x - at(0, 0, 1).x, at(0, 0, 0).z - at(0, 0, 1).z), 0.12);

export const station: Tour = {
  start: look(-5.2, 0.95, -32),
  length: 40,
  createBot: play(LEGS),
};

/** Out of the station on the roof of the train, and on over the city, with a slow look around. */
export const stationRide: Tour = {
  start: station.start, length: 52,
  createBot: play([
    ...LEGS.slice(0, -1),
    { ...LEGS.at(-1)!, until: (p) => p.time > 36.6 },
    { look: [0, 6, -330], run: false, until: (p) => p.time > 41 },
    { look: [-30, 30, -120], run: false, until: (p) => p.time > 46 },
    { look: [0, 44, -60], run: false, until: () => false },
  ]),
};
