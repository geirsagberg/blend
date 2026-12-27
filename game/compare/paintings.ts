export const scenes = [
  { name: "Crosswind", original: "studies/crosswind", x: 0.70, y: 0.60 },
  { name: "Solar", original: "core/painted/solar", x: 0.33, y: 0.80 },
  { name: "Steam", original: "core/painted/steam", x: 0.205, y: 0.40 },
  { name: "Between", original: "core/painted/between", x: 0.34, y: 0.59 },
];

export const models = ["Seedream 5.5", "Nano Banana 3", "FLUX 3.1", "Krea 3"];

export function painting(scene: typeof scenes[number], model?: string) {
  const path = model ? `repaints/${scene.name}-${model}`.toLowerCase().replaceAll(" ", "-") : scene.original;
  return `concepts/${path}.webp`;
}
