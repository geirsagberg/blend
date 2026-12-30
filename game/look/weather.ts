// The weathers over Saltcourt, as plain values, and how they follow each other along the route.
import type { Player } from "../movement/player";
import { PYLONS, STEAM } from "../world/level";
import { placeAt } from "../places";
import { FIRST_CAR } from "../world/solids";

/** Where each sky picture in `textures/sky-*.avif` has its bright part, from 0 to 1 left to right. */
export const SKY_BRIGHT = {
  storm: 0.469,
  afternoon: 0.638,
  dusk: 0.653,
  ebb: 0.704,
  lilac: 0.579,
  spray: 0.603,
  harvest: 0.607,
} as const;
export type SkyName = keyof typeof SKY_BRIGHT;

/** How far to turn a weather's sky picture so its bright part meets `sun.around`. */
export const skyTurn = ({ sky, sun }: Pick<Weather, "sky" | "sun">) => (((SKY_BRIGHT[sky] - sun.around / 360 - 0.5) % 1) + 1.5) % 1 - 0.5;

/** The sky, the light and the air. */
export type Weather = {
  /** A sky from `textures/pack.py`. Turned automatically by `skyTurn` so its bright part meets the sun. */
  sky: SkyName;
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
  /** How high the sea runs. 0 is a mirror and 1 a heavy swell with foam on its crests. */
  sea: number;
  /** Which way the tide runs: 1 is the flood coming in, and −1 the ebb going out. */
  tide: number;
  /** 0 is bone dry, 1 is standing water. */
  wet: number;
  lamps: number;
  exposure: number;
  /** How far the sky reaches down into the streets, from 0 to 1. The eyes need not get used to the dark where it does. */
  open?: number;
  /** How much more soft light the sky gives than its picture shows. */
  fill?: number;
  /** How many meters of clear air there are before the haze begins, and the color it has instead of the one of the sky. */
  veil?: { from: number; color: [number, number, number] };
  /** The color and strength of the lit windows of the city. */
  windows?: [number, number, number];
  /** How many more rooms than usual have a light on, as a factor. */
  awake?: number;
  /** How thick the mist lies in the streets of the lower city. Roofs and towers stand up out of it. */
  mist?: number;
  /** How bright the sun's disc is. Without it the disc fades with the sun, as behind clouds. */
  disc?: number;
};

/** A clear evening by the falling water. Little light and a long exposure keep the low sun from flooding the picture. */
const spray: Weather = {
  sky: "spray", skyColor: [1, 1, 1], skyPower: 0.13, drama: 1.25,
  sun: { around: -36, up: 12, color: [1, 0.55, 0.21], power: 0.9 },
  haze: 0.07, steam: 0, sea: 0.7, tide: 0.5, rain: 0, wet: 0.5, lamps: 0.2, exposure: 3.1, disc: 0.04,
};

export const WEATHERS = {
  storm: {
    sky: "storm", skyColor: [0.65, 0.96, 1.02], skyPower: 0.5, drama: 2.1,
    sun: { around: 35, up: 38, color: [0.75, 0.95, 0.95], power: 0.35 },
    haze: 0.75, steam: 0.6, sea: 1, tide: 1, rain: 1, wet: 1, lamps: 1.25, exposure: 1.1,
  },
  afternoon: {
    sky: "afternoon", disc: 0, skyColor: [1.0, 0.97, 0.95], skyPower: 0.8, drama: 1,
    sun: { around: 52, up: 24, color: [1.0, 0.76, 0.5], power: 3.6 },
    haze: 0.5, steam: 0.5, sea: 0.45, tide: 0.5, rain: 0, wet: 0.12, lamps: 0.8, exposure: 0.8,
  },
  dusk: {
    sky: "dusk", skyColor: [1.05, 0.9, 1.0], skyPower: 0.55, drama: 1.1,
    sun: { around: 28, up: 9, color: [1.0, 0.5, 0.25], power: 3.3 },
    haze: 0.65, steam: 0.6, sea: 1, tide: 1, rain: 0, wet: 0.2, lamps: 1.1, exposure: 1.0,
  },
  /** Early afternoon after a shower, with the sun high behind the towers to the south. */
  clear: {
    sky: "harvest", skyColor: [0.68, 0.92, 1.32], skyPower: 0.65, drama: 1.15,
    sun: { around: 200, up: 42, color: [1.0, 0.9, 0.75], power: 4.6 },
    haze: 0.35, steam: 0.1, sea: 0.4, tide: 0.5, rain: 0, wet: 0.25, lamps: 0.9, exposure: 0.9,
  },
  /** Low tide in the evening, after the rain. The air over the harbor is clear. */
  ebb: {
    sky: "ebb", skyColor: [1.0, 1.0, 1.0], skyPower: 0.21, drama: 1.1,
    sun: { around: 28, up: 9, color: [1.0, 0.58, 0.28], power: 3.2 },
    haze: 0.18, steam: 0.02, sea: 0.18, tide: -1, rain: 0, wet: 0.12, lamps: 1.1, exposure: 1.0, fill: 1.6, open: 1,
    veil: { from: 320, color: [0.9, 0.95, 1.25] },
  },
  /** The last sun under broken lilac cloud, straight down the estuary. */
  sunset: {
    sky: "lilac", skyColor: [1.05, 1.0, 1.06], skyPower: 0.26, drama: 1,
    sun: { around: -12, up: 10, color: [1.0, 0.46, 0.13], power: 4.5 },
    haze: 0.6, steam: 0, sea: 0.35, tide: 0.5, rain: 0, wet: 0.35, lamps: 1.2, exposure: 0.85, open: 0.12, fill: 2.6,
    veil: { from: 85, color: [0.27, 0.33, 0.75] }, windows: [5, 2.6, 0.75], awake: 3.5, mist: 0.05, disc: 0,
  },
  spray,
  /** The same evening as the harbor sees it, with the sun out over the sea. */
  swell: { ...spray, skyPower: 0.17, sun: { ...spray.sun, around: 21 } },
  /** The orchards on a clear afternoon: a strong warm sun from the side, a deep blue sky, and the estuary blue in the distance. */
  harvest: {
    sky: "harvest", skyColor: [0.6, 0.86, 1.3], skyPower: 0.4, drama: 1.1,
    sun: { around: 112, up: 50, color: [1.0, 0.78, 0.43], power: 11 },
    haze: 0.1, steam: 0.06, sea: 0.4, tide: 0.5, rain: 0, wet: 0.05, lamps: 0.8, exposure: 1.4, open: 0.4, fill: 0.3,
    veil: { from: 200, color: [1.8, 2.3, 3] }, mist: 0.035,
  },
} satisfies Record<string, Weather>;

export type WeatherName = keyof typeof WEATHERS;
export type Forecast = { from: WeatherName; to: WeatherName; blend: number };

/** What a deep street does to the weather, as factors: how bright the sky is, what color its light takes in the haze and the steam,
 * how much light the walls throw back, how thick the haze is, and how bright the lamps and the picture are.
 * The sky has no color here, since a tint turns the warm clouds of an evening green. */
export type Mood = { sky: number; air: [number, number, number]; bounce: number; haze: number; lamps: number; exposure: number };
const OPEN: Mood = { sky: 1, air: [1, 1, 1], bounce: 1, haze: 1, lamps: 1, exposure: 1 };
/** The mood at a spot. It comes on over the first meters into a place, and below its roofs. */
export function moodAt({ x, y, z }: { x: number; y: number; z: number }): Mood {
  const place = placeAt(x, z);
  if (!place?.mood) return OPEN;
  const { area: [x0, x1, z0, z1], mood } = place;
  const ease = (t: number) => Math.max(0, Math.min(1, t)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, t)));
  const deep = ease(Math.min(x - x0, x1 - x, z - z0, z1 - z) / (place.edge ?? 16)) * ease((STEAM - 2 - y) / 20);
  const part = (key: "sky" | "bounce" | "haze" | "lamps" | "exposure") => mix(1, mood[key], deep);
  return { sky: part("sky"), air: mixed(OPEN.air, mood.air, deep), bounce: part("bounce"), haze: part("haze"), lamps: part("lamps"), exposure: part("exposure") };
}

/** The weather that ?weather=… asks to keep. Without one it changes along the route. */
export function weatherFrom(query: string): WeatherName | undefined {
  const asked = new URLSearchParams(query).get("weather") ?? "";
  return asked in WEATHERS ? (asked as WeatherName) : undefined;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How hard it rains right now, from 0 to 1. */
export const rainIn = ({ from, to, blend }: Forecast) => mix(WEATHERS[from].rain, WEATHERS[to].rain, blend);
/** How high the sea runs right now, from 0 to 1. */
export const seaIn = ({ from, to, blend }: Forecast) => mix(WEATHERS[from].sea, WEATHERS[to].sea, blend);
const mixed = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t)) as [number, number, number];
/** A weak sun is one behind clouds, so its disc fades much faster than its light. */
const discOf = ({ disc, sun }: Weather) => disc ?? Math.min(1, ((sun.power * (sun.color[0] + sun.color[1] + sun.color[2])) / 3) ** 3);
/** Everything between two weathers but their skies, which are blended as pictures.
 * A sun that moved this fast would sweep every shadow across the city, so one fades behind the clouds before the other comes out. */
export function between(a: Weather, b: Weather, t: number) {
  const shining = t < 0.5 ? a : b;
  const clear = (1 - 2 * t) ** 2;
  return {
    sun: { ...shining.sun, power: shining.sun.power * clear },
    haze: mix(a.haze, b.haze, t),
    steam: mix(a.steam, b.steam, t),
    rain: mix(a.rain, b.rain, t),
    sea: mix(a.sea, b.sea, t),
    tide: mix(a.tide, b.tide, t),
    wet: mix(a.wet, b.wet, t),
    lamps: mix(a.lamps, b.lamps, t),
    exposure: mix(a.exposure, b.exposure, t),
    open: mix(a.open ?? 0, b.open ?? 0, t),
    fill: mix(a.fill ?? 1, b.fill ?? 1, t),
    veil: { from: mix(a.veil?.from ?? 0, b.veil?.from ?? 0, t), color: (b.veil ?? a.veil)?.color ?? [1, 1, 1], much: mix(a.veil ? 0.8 : 0, b.veil ? 0.8 : 0, t) },
    windows: mixed(a.windows ?? [1, 1, 1], b.windows ?? [1, 1, 1], t),
    awake: mix(a.awake ?? 1, b.awake ?? 1, t),
    mist: mix(a.mist ?? 0, b.mist ?? 0, t),
    disc: discOf(shining) * clear,
  };
}

/** The storm rolls in as Pim leaves the mirror court for the theater, so that it is there for the leap. */
const STORM_LINE = -36;
/** It clears on the way up, by train through the steam, which hides most of the change, or along the orchard line. */
const CLEARING = STEAM - 16;
/** Seconds from one weather to the next. */
const CHANGE = 9;

/** Afternoon on the First Deck, storm in the streets, and dusk on the way home. The next lap comes back up to an afternoon.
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
    step({ car, position, rope, grounded }: Player, elapsed: number) {
      const riding = car >= FIRST_CAR || (rope?.run?.way ?? 1) < 0;
      // Whoever is carried along over the city keeps the weather they caught hold in.
      if (since >= CHANGE && !rope?.mover) {
        // A place shows its own weather to those who land there, not to those who only swing through. A jump there does not end it.
        // The orchard line runs out over the streets, into the weather of the place it leads to.
        const { x, z } = rope?.run ? PYLONS[PYLONS.length - 1] : position;
        const here = placeAt(x, z)?.weather;
        const own = !riding && (grounded || rope?.run || now.to === here) ? here : undefined;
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
