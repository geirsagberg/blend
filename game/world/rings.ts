// The iron rings around tall chimneys, which Pom holds on to from any side. `swing_ring` in `models/kit.py` draws them.
import { Vector3 } from "three";

/** A chimney that Pim has to swing past: where it stands, how high it reaches and how far out its brick is.
 * `foot` is the top of a foot that stands out further, which the line keeps Pim clear of. */
export type Chimney = { x: number; z: number; top: number; radius: number; foot?: number };

/** The holds on the ring of a chimney, `y` high and `radius` out from its axis. All of them are on one beam. */
export const ringHolds = (chimney: Chimney, y: number, radius: number, beam: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return { point: new Vector3(chimney.x + Math.cos(a) * radius, y, chimney.z + Math.sin(a) * radius), beam, chimney };
  });
