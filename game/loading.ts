// Fractions of the loading bar reserved for the work between the cover and the first picture.
const stages = {
  wear: [0.15, 0.19],
  people: [0.19, 0.22],
  sea: [0.22, 0.29],
  hills: [0.29, 0.32],
  boxes: [0.32, 0.35],
  models: [0.35, 0.45],
  placement: [0.45, 0.52],
  detail: [0.52, 0.72],
  houses: [0.72, 0.76],
  trains: [0.76, 0.78],
  birds: [0.78, 0.79],
  floats: [0.79, 0.80],
  places: [0.80, 0.82],
  plants: [0.82, 0.84],
  textures: [0.84, 0.85],
  skies: [0.85, 0.87],
  heights: [0.87, 0.89],
  shaders: [0.89, 0.92],
  warmup: [0.92, 0.99],
} as const;

type Stage = keyof typeof stages;
type Report = (stage: Stage, done?: number) => void;

export const breathe = () => new Promise<void>((next) => setTimeout(next, 0));

export function loading(bar: HTMLProgressElement): Report {
  return (stage, done = 0) => {
    const [from, to] = stages[stage];
    bar.value = from + (to - from) * done;
  };
}

export type Loading = ReturnType<typeof startup>;
export function startup(report?: Report) {
  async function step(stage: Stage, done?: number) {
    if (!report) return;
    report(stage, done);
    await breathe();
  }
  return {
    step,
    report,
    /** Gives long loops a chance to paint and handle input without waiting after every item. */
    batch(stage: Stage, total: number) {
      let next = performance.now() + 16;
      return (done: number) => {
        if (!report || performance.now() < next) return;
        return step(stage, done / total).then(() => { next = performance.now() + 16; });
      };
    },
  };
}
