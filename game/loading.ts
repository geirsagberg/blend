// Fractions of the loading bar reserved for the work between the cover and the first picture.
const stages = {
  wear: [0.13, 0.16],
  people: [0.16, 0.18],
  sea: [0.18, 0.26],
  hills: [0.26, 0.28],
  boxes: [0.28, 0.32],
  models: [0.32, 0.40],
  placement: [0.40, 0.45],
  detail: [0.45, 0.50],
  houses: [0.50, 0.56],
  trains: [0.56, 0.57],
  birds: [0.57, 0.58],
  floats: [0.58, 0.59],
  places: [0.59, 0.66],
  plants: [0.66, 0.68],
  textures: [0.68, 0.69],
  skies: [0.69, 0.71],
  heights: [0.71, 0.73],
  shaders: [0.73, 0.79],
  warmup: [0.79, 0.99],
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
