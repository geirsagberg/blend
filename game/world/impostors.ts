// The pictures that stand in for far trees: which trees have them, from where they are taken, and the file that holds them.
// Trees on the hills are mostly seen level or from below, so the pictures are taken in rings around the tree and not from all over a half sphere.

/** The trees with impostors. Their round far crowns are not drawn. */
export const IMPOSTORS = ["hill-wood-0", "hill-wood-1", "hill-oak-0", "hill-oak-1", "hill-scrub", "hill-pine", "hill-cypress", "hill-blossom"];
export const impostored = new Set(IMPOSTORS);

/** How many pictures go around a tree, and the rings they are taken from: how many degrees up the lowest one looks from, and how far apart they are. */
export const AROUND = 12;
export const RINGS = { count: 4, from: -30, step: 22 };
/** Meters per pixel of a picture. */
export const TEXEL = 0.09;

/** One tree. Lengths are in meters of the model. */
export type Impostor = {
  name: string;
  /** Pixels in one picture. The normals, depth and openness have half as many each way. */
  size: [number, number];
  /** The middle of the tree, half the width of a picture, and how deep the depth reaches to both sides of the middle. */
  middle: [number, number, number];
  wide: number;
  deep: number;
  /** The lowest and highest point of the tree in the pictures of each ring. */
  rows: [number, number][];
  /** Compressed color and coverage (BC3), largest first, each with all pictures. */
  colors: Uint8Array[];
  /** Normal (x and y in the picture), depth, and how much of the sky shows, for all pictures. */
  shapes: Uint8Array;
};
type Header = { made: string; trees: (Omit<Impostor, "colors" | "shapes"> & { colors: number[]; shapes: number })[] };

/** `made` says what the pictures were taken of. */
export function writeImpostors(made: string, trees: Impostor[]) {
  const header: Header = { made, trees: trees.map((tree) => ({ ...tree, colors: tree.colors.map(({ length }) => length), shapes: tree.shapes.length })) };
  const text = new TextEncoder().encode(JSON.stringify(header));
  const parts = trees.flatMap(({ colors, shapes }) => [...colors, shapes]);
  const out = new Uint8Array(4 + text.length + parts.reduce((sum, { length }) => sum + length, 0));
  new DataView(out.buffer).setUint32(0, text.length, true);
  out.set(text, 4);
  let at = 4 + text.length;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function readImpostors(bytes: Uint8Array): { made: string; trees: Impostor[] } {
  const long = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const { made, trees } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + long))) as Header;
  let at = 4 + long;
  const take = (length: number) => bytes.subarray(at, (at += length));
  return { made, trees: trees.map((tree) => ({ ...tree, colors: tree.colors.map(take), shapes: take(tree.shapes) })) };
}
