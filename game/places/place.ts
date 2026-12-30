// What a place tells the rest of the city about itself.
import type { Box3, Camera, DataTexture, Material, Object3D, Quaternion, Vector3, WebGLRenderer } from "three";
import type { Surface } from "../look/surface";
import type { Mood } from "../look/mood";
import type { Aim, WeatherName } from "../look/weather";
import type { Lamp, Tools } from "../world/city";
import type { Pose } from "../world/floats";
import type { Box } from "../world/level";
import type { Shape } from "../world/shapes";

/** A spot to look from. `stand` is where the feet are, and the angles are in radians.
 * `at` is the moment of its picture in seconds, which decides where the trains are.
 * `painting` is its concept painting in `concepts/`, when that is not `places/<place>/<view>.webp`. */
export type View = { stand: [number, number, number]; yaw: number; pitch: number; weather: WeatherName; at?: number; fov?: number; painting?: string };
/** Something large that travels over the city on a course of its own. */
export type Mover = {
  /** Where it is at a moment, and which way it is turned. What follows the sun is pointed at `aim`. */
  course(time: number, position: Vector3, turn: Quaternion, aim: Aim): void;
  /** Its solid parts, in its own space. */
  shapes: Shape[];
  /** The square-edged part that moves straight down and guides Pim away if they stand underneath. */
  pushAside?: Shape;
  /** Where Pom can hold on, in its own space. */
  grips: Vector3[];
  /** From how many meters away Pom catches it, and how many meters down Pim may hang from it. */
  reach: number;
  line: number;
  /** Whether propellers push it, which are heard from nearby along with the creak of its ropes. */
  propelled?: boolean;
  /** Whether a toothed gear turns it, which clicks from nearby. */
  geared?: boolean;
};
export type Place = {
  name: string;
  /** Its ground on the map: x from and to, then z from and to. The rest of the city stays out of it. */
  area: [number, number, number, number];
  /** Where it reaches out onto the hills, as circles: x, z and radius. Nothing grows there. */
  outside?: [x: number, z: number, radius: number][];
  /** The spots its paintings are seen from. `?place=` starts a game at the first. */
  views: Record<string, View>;
  /** How high its land lies, also a little beyond its area, where the hills run on from it. Without this they meet it with a plain slope. */
  ground?(x: number, z: number): number;
  /** Whether the hills run on through it, over the land that `ground` describes. */
  hilly?: boolean;
  /** The weather that comes when Pim arrives on foot or by cable. */
  weather?: WeatherName;
  /** What its streets do to any weather. It gathers on the way down between the houses. */
  mood?: Mood;
  /** How many meters in from its edge the mood is there in full. */
  edge?: number;
  /** Solid boxes that count as part of the route, so that Pim survives a hard landing on them. The place draws them itself. */
  route?: Box[];
  /** Whether it holds up the railway at a spot, instead of the ordinary piers. */
  carries?(at: Vector3): boolean;
  /** Whether it lays the rails at a spot too, on a bed of its own. */
  laysRails?(at: Vector3): boolean;
  /** Where the city leaves out its ground, because the place digs deeper: x from and to, then z from and to. */
  dug?: [number, number, number, number];
  /** What the rest of the city lays out in this box is taken away, because the place builds there itself. */
  clears?: Box3;
  /** Where it builds the ordinary houses itself: x from and to, then z from and to. */
  houses?: [number, number, number, number];
  /** Boxes that piers of the rest of the city may stand on here. */
  floors?: Box[];
  /** What it has that travels. The place draws it itself, where `course` says it is. */
  movers?: Mover[];
  /** The solid parts of its own models. */
  shapes?: Record<string, Shape[]>;
  /** How high the ground under its water lies, where that is not the land of the hills. */
  seabed?(x: number, z: number): number | undefined;
  /** Whether rock of its own keeps the sea out of a spot. */
  cliff?(x: number, z: number): boolean;
  /** Where the sea comes in past the line of the quay: x from and to, then z from and to. */
  tide?: [number, number, number, number];
  /** What its shore sounds like: spots on the map where waves reach the shore, the old wood there that creaks, and spots along falling water. */
  shore?: { laps?: [x: number, z: number][]; creaks?: Vector3; falls?: Vector3[] };
  /** Spots along the foot of its falling water, which drives the current of the estuary. */
  plunge?: Vector3[];
  /** The ways its handcarts go, which wear tracks into the ground. */
  carts?: Vector3[][];
  /** What its washing sounds like: tubs with water running into them, and spots where sheets snap in the wind. */
  washing?: { tubs: Vector3[]; sheets: Vector3[] };
  /** What only this place is made of. The names must differ from those of every other surface. */
  surfaces?: Record<string, Surface>;
  /** Models of its own whose shadows nobody would miss, such as creepers and distant trees. */
  shadowless?: string[];
  layOut(tools: Tools): void;
};

/** How swimmers are drawn in the water of a place: the material for the part of `who` that is under water, posed by a table of bones, and when they are drawn. */
export type Swimmers = { underwater(who: string, bones: DataTexture): Material; order: number };
/** What a place draws itself. `world` is lit and solid to look at. `air` holds steam, spray and other things to see through. `ahead` draws pictures that the world shows, before the world itself.
 * `poses` says where each of the `floats` is drawn. */
export type Drawing = { world?: Object3D; air?: Object3D; lamps?: Lamp[]; update?(time: number, eye: Vector3, camera: Camera, poses: Pose[], aim: Aim): void; ahead?(renderer: WebGLRenderer): void; swimmers?: Swimmers };
