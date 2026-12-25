// What decides the art style, as plain values. Pick a pair with ?weather=…&finish=… or with the keys 1-3 and 4-6.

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
    sun: { around: 28, up: 9, color: [1.0, 0.5, 0.27], power: 2.4 },
    haze: 0.65, steam: 0.6, rain: 0, wet: 0.5, lamps: 1.1, exposure: 1.0,
  },
} satisfies Record<string, Weather>;

/** The hand that draws what the light shows. */
export type Finish = {
  /** Size of the brush in pixels at 900 lines, near and far. 0 keeps the picture as it is. */
  brush: [number, number];
  /** Strength of the drawn lines. */
  ink: number;
  saturation: number;
  contrast: number;
};

export const FINISHES = {
  photo: { brush: [0, 0], ink: 0, saturation: 1, contrast: 1.08 },
  painted: { brush: [6, 3], ink: 0, saturation: 1.08, contrast: 1.12 },
  drawn: { brush: [3, 4.5], ink: 0.75, saturation: 1.12, contrast: 1.16 },
} satisfies Record<string, Finish>;

export type Style = { weather: keyof typeof WEATHERS; finish: keyof typeof FINISHES };
export const STYLE: Style = { weather: "storm", finish: "photo" };

/** Reads a style from an address, and falls back to the default for anything it does not name. */
export function styleFrom(query: string): Style {
  const asked = new URLSearchParams(query);
  const weather = asked.get("weather") ?? "";
  const finish = asked.get("finish") ?? "";
  return { weather: weather in WEATHERS ? (weather as Style["weather"]) : STYLE.weather, finish: finish in FINISHES ? (finish as Style["finish"]) : STYLE.finish };
}
