// three has the simplifier of meshoptimizer, but no types for it.
declare module "three/addons/libs/meshopt_simplifier.module.js" {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** Returns the shorter list of triangles, and how far off it is. */
    simplifyWithAttributes(indices: Uint32Array, positions: Float32Array, stride: number, attributes: Float32Array, attributesStride: number, weights: number[], locked: null, target: number, error: number, flags?: ("ErrorAbsolute" | "Prune")[]): [Uint32Array, number];
    simplify(indices: Uint32Array, positions: Float32Array, stride: number, target: number, error: number, flags?: ("ErrorAbsolute" | "Prune")[]): [Uint32Array, number];
  };
}
