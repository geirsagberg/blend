// Pom's face. Pom watches what matters, so the player reads the next move from a glance.
import * as THREE from "three";
import { Spring } from "../movement/camera";
import type { Rig } from "./arms";

const { clamp, degToRad, lerp, smoothstep } = THREE.MathUtils;

/** 0 is calm and 1 is full: brows up, brows down, grin, smirk and whoa. */
export type Mood = { raise: number; angry: number; grin: number; smirk: number; whoa: number };
export const CALM: Mood = { raise: 0.15, angry: 0, grin: 0.25, smirk: 0.35, whoa: 0 };

/** How far the hood turns on its seat, in radians. */
const LEAN = 0.6;

export class Pom {
  private head: THREE.Object3D;
  private rest: THREE.Quaternion;
  private gaze = [new Spring(0, 220, 26), new Spring(0, 220, 26)];
  private turn = [new Spring(0, 90, 13), new Spring(0, 90, 13), new Spring(0, 60, 10)];
  private mood = { ...CALM };
  private blinkAt = 2;
  wink = 0;

  constructor(private rig: Rig) {
    this.head = rig.find("pom_face");
    this.rest = rig.find("pom_neck").quaternion.clone();
  }

  reset() {
    for (const spring of [...this.gaze, ...this.turn]) spring.value = spring.velocity = 0;
    this.mood = { ...CALM };
    this.blinkAt = 2;
    this.rig.find("pom_neck").quaternion.copy(this.rest);
    this.rig.find("guide").quaternion.identity();
  }

  /** The hood turns on its seat until the crown leans into the pull. The brass socket swivels the rest of the way. */
  guide(target: THREE.Vector3 | null, dt: number) {
    const neck = this.rig.find("pom_neck");
    const guide = this.rig.find("guide");
    const k = 1 - Math.exp(-dt * 18);
    if (!target) {
      neck.quaternion.slerp(this.rest, k);
      guide.quaternion.slerp(new THREE.Quaternion(), k);
      return;
    }
    // In the bone frame +Y runs up the hood, +Z out of the mask.
    const seat = neck.parent!.getWorldQuaternion(new THREE.Quaternion()).multiply(this.rest);
    const pull = target.clone().sub(neck.getWorldPosition(new THREE.Vector3())).normalize().applyQuaternion(seat.invert());
    const lean = clamp(Math.atan2(-pull.x, Math.max(0, pull.y) + 0.45), -LEAN, LEAN);
    neck.quaternion.slerp(this.rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean)), k);
    const local = guide.parent!.worldToLocal(target.clone()).sub(guide.position).normalize();
    guide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), local);
  }

  private morph(name: string, weights: Partial<Mood>) {
    this.rig.find(name).traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.morphTargetDictionary) return;
      for (const [key, value] of Object.entries(weights)) node.morphTargetInfluences![node.morphTargetDictionary[key]] = value;
    });
  }

  /** `look` is the direction on screen from Pom to what Pom watches; zero looks at Pim. */
  update(look: { x: number; y: number }, mood: Mood, time: number, dt: number) {
    const x = this.gaze[0].step(clamp(look.x, -1, 1), dt);
    const y = this.gaze[1].step(clamp(look.y, -1, 1), dt);
    const yaw = this.turn[0].step(look.x * 7, dt);
    const nod = this.turn[1].step(-look.y * 4 + Math.sin(time * 7.3) * 1.3, dt);
    const tilt = this.turn[2].step(look.x * -4 + Math.sin(time * 1.1) * 4, dt);
    this.head.rotation.set(degToRad(nod), degToRad(tilt), degToRad(-yaw), "ZXY");
    for (const key of Object.keys(mood) as (keyof Mood)[]) this.mood[key] += (mood[key] - this.mood[key]) * Math.min(1, dt * 11);
    if (time > this.blinkAt + 0.16) this.blinkAt = time + 1.6 + ((time * 7.77) % 1) * 3;
    const blink = smoothstep(time, this.blinkAt, this.blinkAt + 0.05) * (1 - smoothstep(time, this.blinkAt + 0.08, this.blinkAt + 0.16));
    const { raise, angry, grin, smirk, whoa } = this.mood;
    const lids = 1 + whoa * 0.18 - angry * 0.2;
    for (const letter of ["l", "r"]) {
      this.rig.find(`pom_eye_${letter}`).rotation.set(degToRad(-y * 13), 0, degToRad(-x * 19));
      const open = lids * (1 - Math.min(1, blink + (letter === "r" ? this.wink : 0)));
      this.rig.find(`pom_lid_${letter}`).rotation.set(degToRad(lerp(28, -34, open)), 0, 0);
      this.morph(`pom_brow_${letter}`, { raise: raise * (letter === "l" ? 1 : 0.6) - (letter === "r" ? this.wink * 0.5 : 0), angry });
    }
    this.morph("pom_mouth", { grin, smirk, whoa });
  }
}
