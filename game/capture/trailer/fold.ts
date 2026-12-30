// The path for the drawn swing in fold.html, seen from the side: how far along the way Pim flies, and how high.
import { Vector3 } from "three";
import { createPlayer, step } from "../../movement/player";
import { TOURS } from "../tours";

export function foldPath() {
  const tour = TOURS["orchard-fold"], player = createPlayer(new Vector3(...tour.start)), bot = tour.createBot();
  const steps: { t: number; u: number; v: number; hand: number[]; line: number[][] | null }[] = [];
  /** Where the line folds over the edge of the deck, which is where the drawing has its middle. The line slides along the edge, which the side view can't show. */
  const edge = new Vector3(-52, 34.1, -25), way = new Vector3(0.8, 0, -0.6);
  const side = (p: Vector3) => [p.clone().sub(edge).dot(way), p.y];
  let [leap, off, fold] = [0, 0, 0];
  let hook = [0, 0];
  while (player.time < 10) {
    step(player, bot(player));
    const { time: t, rope, position } = player;
    if (!leap && t > 7 && !player.grounded) leap = t;
    if (rope) hook = side(rope.point);
    if (rope?.bends.length && !fold && leap) fold = t;
    if (player.events.some(({ kind }) => kind === "release") && t > 8) off = t;
    const [u, v] = side(position), hand = rope ? side(rope.hand) : [u + 0.5, v + 1.7];
    steps.push({ t, u, v, hand, line: rope && [...rope.bends.map(({ point }) => [0, point.y]).reverse(), hook] });
  }
  const ledge = steps.findLast(({ t }) => t < leap)!;
  return { steps, from: 7.1, to: 9.72, leap, off, fold: (fold + off) / 2, hook, edge: [0, edge.y], sole: 30.4, ledge: [ledge.u, ledge.v] };
}
