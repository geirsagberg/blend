// Saltcourt from above, drawn from what the game itself is built of, with the places and their paintings on top.
import { Vector3 } from "three";
import { SURFACES } from "../look/surfaces";
import { city } from "../world/city";
import { landAt, xs, zs } from "../world/land";
import { type Box, GROUND, STEAM, TRACK_LENGTH, WATER, alongTrack, branch, orchardLine, route } from "../world/level";
import { PLACES } from "../places";
import { type Entry, type Painting, places, spots } from "./places";

/** What the sheet covers, in meters. The sea is at the top. */
const [LEFT, RIGHT, TOP, BOTTOM] = [-262, 262, -660, 110];
const sheet = document.querySelector<HTMLElement>("#sheet")!;
const canvas = document.querySelector("canvas")!;
const pen = canvas.getContext("2d")!;
const aside = document.querySelector("aside")!;
const picture = ({ path }: Painting) => `../${path}`;

type Shape = { outline: [number, number][]; top: number; bottom: number; surface: string };
const corner = new Vector3();
/** The outline of a box seen from above. */
function flatten({ center, half, turn, surface }: Box): Shape {
  const corners = Array.from({ length: 8 }, (_, i) => corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z).applyQuaternion(turn).add(center).toArray());
  const flat = corners.map(([x, , z]) => [x, z] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (points: [number, number][]) => {
    const line: [number, number][] = [];
    for (const p of points) {
      while (line.length > 1 && (line.at(-1)![0] - line.at(-2)![0]) * (p[1] - line.at(-2)![1]) <= (line.at(-1)![1] - line.at(-2)![1]) * (p[0] - line.at(-2)![0])) line.pop();
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return { outline: [...side(flat), ...side([...flat].reverse())], top: Math.max(...corners.map((c) => c[1])), bottom: Math.min(...corners.map((c) => c[1])), surface };
}
/** The land lies under everything, however high its hills reach. */
const isLand = ({ surface }: Shape) => surface === "hillside" || surface === "ground";
const hills = zs.slice(1).flatMap((z1, k) => xs.slice(1).flatMap((x1, i): Shape[] => {
  const [x0, z0] = [xs[i], zs[k]];
  const top = landAt((x0 + x1) / 2, (z0 + z1) / 2);
  if (x1 < LEFT || x0 > RIGHT || z1 < TOP || z0 > BOTTOM || !(top > WATER)) return [];
  // The squares overlap a little, so that no seams show.
  return [{ outline: [[x0, z0], [x1 + 0.4, z0], [x1 + 0.4, z1 + 0.4], [x0, z1 + 0.4]], top, bottom: top, surface: "hillside" }];
}));
const shapes = [...hills, ...[...route, ...city.solid].map(flatten)].sort((a, b) => Number(isLand(b)) - Number(isLand(a)) || a.top - b.top);
const trees = [...city.spots].filter(([name]) => /tree|bush|oak|wood/.test(name)).flatMap(([name, all]) => all.map(({ elements: e }) => ({ x: e[12], y: e[13], z: e[14], size: name === "bush" ? 0.9 : 2.6 })));

const shade = (color: string, light: number) => {
  const n = parseInt(color.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.min(255, Math.round(c * light))).join()})`;
};

let below = false;
function draw() {
  const box = document.querySelector("#map")!.getBoundingClientRect();
  const scale = Math.min(box.width / (RIGHT - LEFT), box.height / (BOTTOM - TOP));
  const [wide, high] = [(RIGHT - LEFT) * scale, (BOTTOM - TOP) * scale];
  sheet.style.width = `${wide}px`;
  sheet.style.height = `${high}px`;
  canvas.width = wide * devicePixelRatio;
  canvas.height = high * devicePixelRatio;
  const k = scale * devicePixelRatio;
  pen.setTransform(k, 0, 0, k, -LEFT * k, -TOP * k);
  const sea = pen.createLinearGradient(0, TOP, 0, -380);
  sea.addColorStop(0, "#0e1b1c");
  sea.addColorStop(0.35, "#17393d");
  sea.addColorStop(1, "#1d474a");
  pen.fillStyle = sea;
  pen.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
  const trace = (points: Iterable<[number, number]>, dx = 0, dz = 0) => {
    pen.beginPath();
    for (const [x, z] of points) pen.lineTo(x + dx, z + dz);
  };
  for (const shape of shapes) {
    const { outline, top, bottom, surface } = shape;
    const land = isLand(shape);
    if (below && bottom > STEAM && !land) continue;
    if (!land) {
      // The sun stands to the right, over the sea, and high things throw long shadows.
      const long = Math.min(26, (top - Math.max(bottom, GROUND)) * 0.22);
      pen.fillStyle = "#08121340";
      trace(outline, -long, long * 0.7);
      pen.fill();
    }
    pen.fillStyle = shade((SURFACES[surface] ?? SURFACES.concrete).color, land ? 0.95 : 0.75 + Math.max(0, Math.min(1, (top + 24) / 80)) * 0.85);
    trace(outline);
    pen.fill();
  }
  for (const { x, y, z, size } of trees) {
    if (below && y > STEAM) continue;
    pen.fillStyle = shade(SURFACES.leaf.color, 0.65 + ((x * 7 + z * 13) % 1) * 0.3);
    pen.beginPath();
    pen.arc(x, z, size, 0, 7);
    pen.fill();
  }
  const line = (length: number, at: (d: number, out: Vector3) => Vector3, color: string, wide: number) => {
    const points = Array.from({ length: 401 }, (_, i) => at((i / 400) * length, new Vector3()));
    pen.lineJoin = pen.lineCap = "round";
    for (const [style, width] of [["#0e1b1c", wide + 2], [color, wide]] as const) {
      pen.strokeStyle = style;
      pen.lineWidth = width;
      trace(points.map((p) => [p.x, p.z] as [number, number]));
      pen.stroke();
    }
  };
  line(TRACK_LENGTH - 0.01, alongTrack, "#c23a30", 2.6);
  line(branch.length, branch.at, "#c23a30", 2.6);
  line(orchardLine.ride.length, orchardLine.ride.at, "#e2ab52", 1.8);
  for (const { node, entry } of buttons) {
    const [x0, x1, z0, z1] = entry.area.length === 4 ? entry.area : [entry.area[0], entry.area[0], entry.area[1], entry.area[1]];
    node.style.left = `${(x0 - LEFT) * scale}px`;
    node.style.top = `${(z0 - TOP) * scale}px`;
    if (entry.area.length !== 4) continue;
    node.style.width = `${(x1 - x0) * scale}px`;
    node.style.height = `${(z1 - z0) * scale}px`;
  }
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: (Node | string)[]) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...inside);
  return node;
};
const isBuilt = (entry: Entry) => PLACES.some(({ name }) => name === entry.slug);
const buttons = [...places, ...spots].map((entry) => {
  const isPlace = entry.area.length === 4;
  const node = make("button", { className: isPlace ? "place" : "spot", onclick: () => choose(entry) }, make("span", {}, entry.name));
  if (isPlace) node.style.backgroundImage = `url("${picture(entry.paintings[0])}")`;
  sheet.append(node);
  return { node, entry };
});

function choose(entry: Entry) {
  for (const button of buttons) button.node.classList.toggle("chosen", button.entry === entry);
  history.replaceState(null, "", `#${entry.slug}`);
  const play = isBuilt(entry) ? [make("a", { className: "play", href: `../?place=${entry.slug}` }, "Start here")] : [];
  aside.replaceChildren(
    make("h1", {}, entry.name),
    make("p", { className: "remember" }, entry.remember),
    ...play,
    ...entry.paintings.map((painting) => make("figure", {}, make("img", { src: picture(painting), alt: painting.title }), make("figcaption", {}, painting.title))),
    ...(entry.about ? [make("p", {}, entry.about)] : []),
    ...(entry.light ? [make("p", {}, `Light: ${entry.light[0].toLowerCase()}${entry.light.slice(1)}.`)] : []),
  );
  aside.scrollTop = 0;
}

const layers = document.querySelectorAll<HTMLButtonElement>("#layers button");
layers.forEach((button, i) => {
  button.onclick = () => {
    below = i === 2;
    sheet.classList.toggle("bare", i > 0);
    layers.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    draw();
  };
});
new ResizeObserver(draw).observe(document.querySelector("#map")!);
choose(buttons.find(({ entry }) => `#${entry.slug}` === location.hash)?.entry ?? places[0]);
