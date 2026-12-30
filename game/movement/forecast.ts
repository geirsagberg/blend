// How the weathers follow each other along the route. The weather is part of the player's state and moves on with each step, so that a replay has the same one at every moment.
import { CHANGE, type Aim, type Forecast, type WeatherName, settledOn, shining, TURN } from "../look/weather";
import { placeAt } from "../places";
import { PYLONS, STEAM } from "../world/level";
import { FIRST_CAR } from "../world/solids";
import type { Player } from "./player";

/** The storm rolls in as Pim leaves the mirror court for the theater, so that it is there for the leap. */
const STORM_LINE = -36;
/** It clears on the way up, by train through the steam, which hides most of the change, or along the orchard line. */
const CLEARING = STEAM - 16;

/** `since` is how many seconds ago the change began, and `clear` is what it last cleared up to. A `kept` weather stays.
 * `aim` is where the mirrors of the First Deck are pointed. They set out for a new sun when it comes out, and finish one turn before the next. */
export type Sky = { kept: boolean; clear: WeatherName; from: WeatherName; to: WeatherName; since: number; aim: Aim };
/** What a key asks for: a weather to keep, or the ones along the route. */
export type WeatherKey = WeatherName | "route";

/** An afternoon that changes along the route, or one weather to keep. */
export const createSky = (kept?: WeatherName): Sky => {
  const name = kept ?? "afternoon";
  return { kept: !!kept, clear: "afternoon", from: name, to: name, since: CHANGE, aim: settledOn(name) };
};

export function press(sky: Sky, key: WeatherKey) {
  sky.kept = key !== "route";
  if (key === "route") return;
  sky.from = sky.to = key;
  sky.since = CHANGE;
}

export function forecast({ from, to, since }: Sky): Forecast {
  const t = Math.min(1, since / CHANGE);
  return { from, to, blend: t * t * (3 - 2 * t) };
}

/** Afternoon on the First Deck, storm in the streets, and dusk on the way home. The next lap comes back up to an afternoon.
 * A place can have a weather of its own. */
export function stepSky(p: Player, elapsed: number) {
  if (!p.sky.kept) follow(p, elapsed);
  const { sky } = p, { aim } = sky, sun = shining(forecast(sky));
  if (sun !== aim.to && aim.since >= TURN) sky.aim = { from: aim.to, to: sun, since: 0 };
  sky.aim.since += elapsed;
}

function follow({ sky, car, position, rope, grounded }: Player, elapsed: number) {
  const turnTo = (next: WeatherName) => {
    sky.from = sky.to;
    sky.to = next;
    sky.since = 0;
  };
  const riding = car >= FIRST_CAR || (rope?.run?.way ?? 1) < 0;
  // Whoever is carried along over the city keeps the weather they caught hold in.
  if (sky.since >= CHANGE && !rope?.mover) {
    // A place shows its own weather to those who land there, not to those who only swing through. A jump there does not end it.
    // The orchard line runs out over the streets, into the weather of the place it leads to.
    const { x, z } = rope?.run ? PYLONS[PYLONS.length - 1] : position;
    const here = placeAt(x, z)?.weather;
    const own = !riding && (grounded || rope?.run || sky.to === here) ? here : undefined;
    if (own) {
      if (sky.to !== own) turnTo(own);
    } else if (sky.to !== "storm" && !riding && (position.z < STORM_LINE || position.y < CLEARING)) turnTo("storm");
    else if (sky.to !== sky.clear && riding && position.y > CLEARING) turnTo((sky.clear = sky.clear === "dusk" ? "afternoon" : "dusk"));
  }
  sky.since += elapsed;
}
