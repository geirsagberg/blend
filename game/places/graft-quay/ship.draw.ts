// The freight airship on its round.
import { Group, type Material, Matrix4, Mesh, Vector3 } from "three";
import { repaint } from "../../look/paint";
import { load, scatter } from "../../world/models";
import type { Drawing } from "../place";
import { DECK, TUB, TUBS, course } from "./ship";

async function cargo(x: number, kind: number) {
  const root = new Group();
  root.position.set(x, DECK.y + TUB.high, 0);
  const [tree, near] = await Promise.all(["", "near-"].map(async detail => {
    const { group } = await scatter(`orchards-tree-${detail}${kind}`, [new Matrix4()]);
    for (const mesh of group.children as Mesh[]) mesh.castShadow = (mesh.material as Material).name === "orchards_shade";
    root.add(group);
    return group;
  }));
  return { root, tree, near };
}

export async function drawShip(): Promise<Drawing> {
  const [world, trees] = await Promise.all([load("graft-quay-ship"), Promise.all(TUBS.map(cargo))]);
  repaint(world);
  world.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.name = "graft-quay-ship";
    node.frustumCulled = true;
    node.castShadow = ["ship_red", "ship_ivory", "orchards_pine"].includes(node.material.name);
  });
  const lift = world.getObjectByName("lift")!;
  for (const { root } of trees) world.add(root);
  const here = new Vector3();
  return { world, update(time, eye) {
    course(time, world.position, world.quaternion);
    const breath = .004 * Math.sin(time * 1.4);
    lift.scale.y = 1 + breath;
    lift.position.y = -DECK.y * breath;
    for (const { root, tree, near } of trees) {
      const close = here.copy(root.position).applyQuaternion(world.quaternion).add(world.position).distanceToSquared(eye) < 14 * 14;
      near.visible = close;
      tree.visible = !close;
      root.rotation.z = .018 * Math.sin(time * 1.7 + root.position.x);
    }
  } };
}
