/** Where long grass grows in drifts across open ground, from 0 where the earth is bare to 1 in the middle of a drift. */
export function driftAt(x: number, z: number) {
  const [a, b] = [x + 2.2 * Math.sin(z * 0.37), z + 2.6 * Math.sin(x * 0.29)];
  return 0.5 + 0.25 * Math.sin(a * 0.61) + 0.25 * Math.sin(b * 0.83 + 1.1 * Math.sin(a * 0.23));
}
/** The same drifts for the ground under them. */
export const DRIFT = /* glsl */ `
float driftAt(vec2 p) {
  vec2 q = p + vec2(2.2, 2.6) * sin(p.yx * vec2(.37, .29));
  return .5 + .25 * sin(q.x * .61) + .25 * sin(q.y * .83 + 1.1 * sin(q.x * .23));
}
`;
