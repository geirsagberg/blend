// The weathers over Saltcourt, as plain values. Pick one with ?weather=… or with the keys 1-3.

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

export type WeatherName = keyof typeof WEATHERS;

/** Reads the weather from an address, with a storm unless it names another. */
export function weatherFrom(query: string): WeatherName {
  const asked = new URLSearchParams(query).get("weather") ?? "";
  return asked in WEATHERS ? (asked as WeatherName) : "storm";
}
