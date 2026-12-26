// What a frame costs, pass by pass.
import type * as THREE from "three";

/** Averages per frame. `script` is the milliseconds that the processor works, and `saves` how much faster a frame is without the pass. */
export type Cost = { pass: string; script: number; draws: number; triangles: number; saves?: number };

export function createCosts(renderer: THREE.WebGLRenderer) {
  const { render } = renderer.info;
  let sums = new Map<string, Cost>();
  let frames = 0;
  let open: { pass: string; since: number } | null = null;

  const end = () => {
    if (!open) return;
    const sum = sums.get(open.pass) ?? { pass: open.pass, script: 0, draws: 0, triangles: 0 };
    sum.script += performance.now() - open.since;
    sum.draws += render.calls;
    sum.triangles += render.triangles;
    sums.set(open.pass, sum);
    open = null;
  };
  const costs = {
    on: false,
    /** A pass to leave out, to see what it costs. */
    without: "",
    /** Everything from here to the next pass counts as this one. Returns whether to draw it. */
    pass(pass: string) {
      if (costs.on) {
        end();
        renderer.info.reset();
        open = { pass, since: performance.now() };
      }
      return pass !== costs.without;
    },
    endFrame() {
      if (!costs.on) return;
      end();
      frames++;
    },
    /** The averages since the last time. */
    take(): Cost[] {
      const [taken, count] = [sums, frames];
      [sums, frames] = [new Map(), 0];
      return [...taken.values()].map(({ pass, script, draws, triangles }) => ({ pass, script: script / count, draws: draws / count, triangles: triangles / count }));
    },
  };

  // The renderer makes the shadow map in the middle of drawing the world.
  const { shadowMap } = renderer;
  const shadows = shadowMap.render.bind(shadowMap);
  shadowMap.render = (...scene) => {
    if (!shadowMap.needsUpdate) return;
    if (costs.pass("shadows")) shadows(...scene);
    costs.pass("world");
  };
  return costs;
}

export function costTable(costs: Cost[]) {
  const sum = (key: "script" | "draws" | "triangles") => costs.reduce((all, cost) => all + cost[key], 0);
  const row = (cells: string[]) => cells.map((cell, i) => (i ? cell.padStart(11) : cell.padEnd(8))).join("");
  return [
    row(["", "script", "draws", "triangles", ...(costs.some(({ saves }) => saves !== undefined) ? ["saves"] : [])]),
    ...[...costs, { pass: "all", script: sum("script"), draws: sum("draws"), triangles: sum("triangles") } as Cost].map(({ pass, script, draws, triangles, saves }) =>
      row([pass, `${script.toFixed(1)} ms`, draws.toFixed(0), `${(triangles / 1000).toFixed(0)}k`, ...(saves === undefined ? [] : [`${saves.toFixed(1)} ms`])]),
    ),
  ].join("\n");
}
