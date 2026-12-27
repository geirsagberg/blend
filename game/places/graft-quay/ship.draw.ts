// The freight airship on its round.
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Matrix4, Mesh, type BufferGeometry } from "three";
import { paint } from "../../look/paint";
import { scatter } from "../../world/models";
import type { Drawing } from "../place";
import { BAG, DECK, RAIL, TUB, TUBS, course } from "./ship";

export async function drawShip(): Promise<Drawing> {
  const world = new Group(), ship = new Group();
  const add = (surface: string, shape: BufferGeometry) => {
    const mesh = new Mesh(shape, paint(surface));
    mesh.castShadow = mesh.receiveShadow = true;
    ship.add(mesh);
  };
  const box = (surface: string, x: number, y: number, z: number, wide: number, high: number, deep: number) => add(surface, new BoxGeometry(wide, high, deep).translate(x, y, z));
  add("rail", new CylinderGeometry(.07, .07, RAIL.half * 2, 12).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) box("steel", s * RAIL.half, DECK.y / 2 - .3, 0, .12, DECK.y - .5, .12);
  box("livery", 0, DECK.y - .3, 0, DECK.long, .6, DECK.wide);
  for (const s of [-1, 1]) {
    box("livery", 0, DECK.y + 1.05, s * (DECK.wide / 2 - .05), DECK.long, .08, .08);
    box("livery", s * (DECK.long / 2 - .05), DECK.y + 1.05, 0, .08, .08, DECK.wide);
    for (const x of [-6.5, 6.5]) box("steel", x, (DECK.y + BAG.y - 3) / 2, s * 2.3, .08, BAG.y - 3 - DECK.y, .08);
  }
  for (const x of TUBS) box("wood", x, DECK.y + TUB.high / 2, 0, TUB.wide, TUB.high, TUB.wide);
  add("cream", new CapsuleGeometry(BAG.radius, BAG.long - BAG.radius * 2, 12, 32).rotateZ(Math.PI / 2).translate(0, BAG.y, 0));
  world.add(ship);

  const spots = TUBS.map((x) => new Matrix4().makeTranslation(x, DECK.y + TUB.high, 0));
  const trees = await scatter("orchards-tree-near-0", spots);
  world.add(trees.group);
  const place = new Matrix4();
  return { world, update(time) {
    course(time, ship.position, ship.quaternion);
    ship.updateMatrixWorld();
    spots.forEach((spot, i) => trees.move(i, place.multiplyMatrices(ship.matrixWorld, spot)));
  } };
}
