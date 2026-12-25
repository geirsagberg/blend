// Reads the places from their page in `concepts/places`, so that agents, people and the map share one source.
import text from "../../concepts/places/README.md" with { type: "text" };

export type Painting = { title: string; path: string };
export type Entry = { name: string; slug: string; area: number[]; remember: string; light: string; about: string; paintings: Painting[] };

const numbers = (cell: string) => (cell.replaceAll("−", "-").match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const paintingsIn = (cell: string): Painting[] => [...cell.matchAll(/\[([^\]]+)\]\(([^)]+\.webp)\)/g)].map(([, title, path]) => ({ title, path: new URL(path, "http://x/concepts/places/").pathname.slice(1) }));
const rows = (text as unknown as string).split("\n").filter((line) => /^\| .*\d.*\|$/.test(line)).map((line) => line.slice(2, -2).split(" | "));

/** Four numbers are a place's ground: x from and to, then z from and to. */
export const places: Entry[] = rows.filter(([, where]) => numbers(where).length === 4).map(([link, where, remember, light, follow]) => {
  const name = link.replace(/\[|\].*/g, "");
  const [x0, x1, z0, z1] = numbers(where);
  const about = (text as unknown as string).split(`\n## ${name}\n`)[1]?.split("\n## ")[0].trim() ?? "";
  return { name, slug: name.toLowerCase().replaceAll(" ", "-"), area: [x0, x1, Math.min(z0, z1), Math.max(z0, z1)], remember, light, about, paintings: paintingsIn(follow) };
});
/** Two numbers are a spot on the route. */
export const spots: Entry[] = rows.filter(([, where]) => numbers(where).length === 2).map(([name, where, remember, follow]) => {
  return { name, slug: name.toLowerCase().replaceAll(" ", "-"), area: numbers(where), remember, light: "", about: "", paintings: paintingsIn(follow) };
});
