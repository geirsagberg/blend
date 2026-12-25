// The weathers over Saltcourt, as plain values, and how they follow each other along the route.
import type { Player } from "../movement/player";
import { PYLONS, STEAM } from "../world/level";
import { placeAt } from "../world/places";
import { FIRST_CAR } from "../world/solids";

/** The sky, the light and the air. */
export type Weather = {
  /** A sky from `textures/pack.py`, and how far to turn it so its bright part meets the sun. */
  sky: string;
  turn: number;
  skyColor: [number, number, number];
  /** How much light the sky gives, and how hard its clouds stand out. */
  skyPower: number;
  drama: number;
  /** Compass angle and height of the sun in degrees. 0 is straight down the route, 90 is to the right. */
  sun: { around: number; up: number; color: [number, number, number]; power: number };
  /** How quickly distance fades into the sky. */
  haze: number;
  /** How thick the steam lies between the two cities. */
  steam: number;
  rain: number;
  /** 0 is bone dry, 1 is standing water. */
  wet: number;
  lamps: number;
  exposure: number;
  /** How far the sky reaches down into the streets, from 0 to 1. The eyes need not get used to the dark where it does. */
  open?: number;
};

export const WEATHERS = {
  storm: {
    sky: "storm", turn: 0.1, skyColor: [0.65, 0.96, 1.02], skyPower: 0.5, drama: 2.1,
    sun: { around: 35, up: 38, color: [0.75, 0.95, 0.95], power: 0.35 },
    haze: 0.75, steam: 0.6, rain: 1, wet: 1, lamps: 1.25, exposure: 1.1,
  },
  afternoon: {
    sky: "afternoon", turn: 0.0, skyColor: [1.0, 0.97, 0.95], skyPower: 0.8, drama: 1,
    sun: { around: 52, up: 24, color: [1.0, 0.76, 0.5], power: 3.6 },
    haze: 0.5, steam: 0.5, rain: 0, wet: 0.12, lamps: 0.8, exposure: 0.8,
  },
  dusk: {
    sky: "dusk", turn: 0.0, skyColor: [1.05, 0.9, 1.0], skyPower: 0.55, drama: 1.1,
    sun: { around: 28, up: 9, color: [1.0, 0.5, 0.25], power: 3.3 },
    haze: 0.65, steam: 0.6, rain: 0, wet: 0.2, lamps: 1.1, exposure: 1.0,
  },
  /** Low tide in the evening, after the rain. The air over the harbor is clear. */
  ebb: {
    sky: "ebb", turn: 0.0, skyColor: [1.0, 1.0, 1.0], skyPower: 0.21, drama: 1.1,
    sun: { around: 28, up: 11, color: [1.0, 0.46, 0.17], power: 3.4 },
    haze: 0.08, steam: 0.06, rain: 0, wet: 0.35, lamps: 1.1, exposure: 1.0, open: 1,
  },
} satisfies Record<string, Weather>;

export type WeatherName = keyof typeof WEATHERS;
export type Forecast = { from: WeatherName; to: WeatherName; blend: number };

/** The weather that ?weather=… asks to keep. Without one it changes along the route. */
export function weatherFrom(query: string): WeatherName | undefined {
  const asked = new URLSearchParams(query).get("weather") ?? "";
  return asked in WEATHERS ? (asked as WeatherName) : undefined;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How hard it rains right now, from 0 to 1. */
export const rainIn = ({ from, to, blend }: Forecast) => mix(WEATHERS[from].rain, WEATHERS[to].rain, blend);
const mixed = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t)) as [number, number, number];
/** Everything between two weathers but their skies, which are blended as pictures. */
export function between(a: Weather, b: Weather, t: number): Required<Omit<Weather, "sky" | "turn" | "skyColor" | "skyPower" | "drama">> {
  return {
    sun: { around: mix(a.sun.around, b.sun.around, t), up: mix(a.sun.up, b.sun.up, t), color: mixed(a.sun.color, b.sun.color, t), power: mix(a.sun.power, b.sun.power, t) },
    haze: mix(a.haze, b.haze, t),
    steam: mix(a.steam, b.steam, t),
    rain: mix(a.rain, b.rain, t),
    wet: mix(a.wet, b.wet, t),
    lamps: mix(a.lamps, b.lamps, t),
    exposure: mix(a.exposure, b.exposure, t),
    open: mix(a.open ?? 0, b.open ?? 0, t),
  };
}

/** The storm rolls in over the later terraces, so that it is there for the leap. */
const STORM_LINE = -30;
/** It clears on the way up, by train through the steam, which hides most of the change, or along the orchard line. */
const CLEARING = STEAM - 16;
/** Seconds from one weather to the next. */
const CHANGE = 9;

/** Afternoon on the terraces, storm in the streets, and dusk on the way home. The next lap comes back up to an afternoon.
 * A place can have a weather of its own. */
export function createForecast() {
  let clear: WeatherName = "afternoon";
  let since = CHANGE;
  const now: Forecast = { from: clear, to: clear, blend: 1 };
  const turnTo = (next: WeatherName) => {
    now.from = now.to;
    now.to = next;
    since = 0;
  };
  return {
    now,
    /** Holds one weather from here on. */
    keep(name: WeatherName) {
      now.from = now.to = name;
      since = CHANGE;
      now.blend = 1;
    },
    step({ car, position, rope }: Player, elapsed: number) {
      const riding = car >= FIRST_CAR || (rope?.run?.way ?? 1) < 0;
      if (since >= CHANGE) {
        // The orchard line runs out over the streets, into the weather of the place it leads to.
        const { x, z } = rope?.run ? PYLONS[PYLONS.length - 1] : position;
        const own = riding ? undefined : placeAt(x, z)?.weather;
        if (own) {
          if (now.to !== own) turnTo(own);
        } else if (now.to !== "storm" && !riding && (position.z < STORM_LINE || position.y < CLEARING)) turnTo("storm");
        else if (now.to !== clear && riding && position.y > CLEARING) turnTo((clear = clear === "dusk" ? "afternoon" : "dusk"));
      }
      since += elapsed;
      const t = Math.min(1, since / CHANGE);
      now.blend = t * t * (3 - 2 * t);
    },
  };
}
