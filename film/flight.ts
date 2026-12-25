// Pim's route, simulated once: run, leap, swing, fly, swing, fly, land on the train.
// Work in x (right), y (up) and d (distance down the canyon, which is -z). The starting roof is y = 0.
import * as THREE from "three";

export const FPS = 60;
export const DURATION = 10;
export const EYE_HEIGHT = 1.62;
/** Where Pim's left palm meets the wall during the vault. */
export const WALL = new THREE.Vector3(-0.3, 1.16, -13.05);

export const VIADUCT = { d: 56, rail: 22.6 };
export const TRACK = { x: 17, rail: -4, speed: 18 };
export const TRAIN_ROOF = TRACK.rail + 3.75;
const LANDING = 8.72;
export const trainNose = (t: number) => 196 + TRACK.speed * (t - LANDING);

export const ANCHORS = [
  { point: new THREE.Vector3(0.6, VIADUCT.rail - 3.15, -VIADUCT.d), fire: 2.42, hit: 2.68, release: 0 },
  { point: new THREE.Vector3(8.5, 21, -112), fire: 5.12, hit: 5.38, release: 0 },
];

const STEP = 1 / 480;
const GRAVITY = 17;

export const TIMES = { vault: 0, leap: 0, land: 0 };

type Sample = { position: THREE.Vector3; velocity: THREE.Vector3 };

function simulate(): Sample[] {
  const samples: Sample[] = [];
  const p = new THREE.Vector3(0, EYE_HEIGHT, -4.2);
  const v = new THREE.Vector3(0, 0, -10);
  let phase = 0;
  let rope = 0;
  for (let i = 0; i <= DURATION / STEP; i++) {
    const t = i * STEP;
    const d = -p.z;
    if (phase === 0) {
      const over = THREE.MathUtils.clamp((d - 11.2) / 4.2, 0, 1);
      // The palm takes Pim's weight, so the vault slows before the push-off.
      v.z = -(10 + Math.min(2.6, t * 1.5)) * (1 - 0.5 * Math.sin(Math.min(1, over * 1.5) * Math.PI));
      p.addScaledVector(v, STEP);
      if (over > 0 && !TIMES.vault) TIMES.vault = t;
      p.y = EYE_HEIGHT + Math.sin(over * Math.PI) ** 1.4 * 0.46 - Math.sin(Math.min(1, over * 3.2) * Math.PI) * 0.13;
      if (d > 25.3) {
        phase = 1;
        TIMES.leap = t;
        v.set(0, 5.2, -13.5);
      }
    } else if (phase === 1 || phase === 3) {
      const anchor = ANCHORS[(phase - 1) / 2];
      v.y -= GRAVITY * STEP;
      p.addScaledVector(v, STEP);
      const gap = p.distanceTo(anchor.point);
      if (t > anchor.hit + 0.16 && v.y < (phase === 1 ? -7 : 1)) {
        phase++;
        rope = gap;
      }
    } else if (phase === 2 || phase === 4) {
      const anchor = ANCHORS[phase / 2 - 1];
      const out = p.clone().sub(anchor.point).normalize();
      v.y -= GRAVITY * STEP;
      v.addScaledVector(out, -v.dot(out));
      // Pom reels in a little, which keeps the speed up.
      v.addScaledVector(v.clone().normalize(), 2.6 * STEP);
      rope -= 0.9 * STEP;
      p.addScaledVector(v, STEP);
      p.sub(anchor.point).setLength(rope).add(anchor.point);
      const angle = Math.atan2(anchor.point.z - p.z, anchor.point.y - p.y);
      if (angle > (phase === 2 ? 0.86 : 0.74)) {
        anchor.release = t;
        phase++;
        if (phase === 3) v.set(0.5, 12.5, -20);
        else {
          // Aim the last flight so it meets the train roof at the landing time.
          const flight = LANDING - t;
          const drop = TRAIN_ROOF + EYE_HEIGHT - p.y;
          v.set((TRACK.x - p.x) / flight, drop / flight + (GRAVITY * flight) / 2, -19.5);
        }
      }
    } else if (phase === 5) {
      v.y -= GRAVITY * STEP;
      p.addScaledVector(v, STEP);
      if (p.y < TRAIN_ROOF + EYE_HEIGHT && v.y < 0) {
        phase = 6;
        TIMES.land = t;
        v.set(0, v.y, v.z);
      }
    } else {
      // Knees soak up the landing, then Pim rides the train.
      const s = t - TIMES.land;
      p.x = TRACK.x;
      v.x = 0;
      v.y = 0;
      v.z = THREE.MathUtils.lerp(-19.5, -TRACK.speed, Math.min(1, s * 2));
      p.z += v.z * STEP;
      p.y = TRAIN_ROOF + EYE_HEIGHT - 1.08 * Math.sin(Math.min(1, s / 0.72) ** 0.62 * Math.PI);
    }
    samples.push({ position: p.clone(), velocity: v.clone() });
  }
  return soften(samples);
}

/** A short moving average rounds off the joins between phases. */
function soften(samples: Sample[]) {
  const reach = Math.round(0.055 / STEP);
  return samples.map((_, i) => {
    const position = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    let total = 0;
    for (let k = -reach; k <= reach; k += 2) {
      const s = samples[i + k];
      if (!s || !samples[i - k]) continue;
      const w = 1 - Math.abs(k) / (reach + 1);
      position.addScaledVector(s.position, w);
      velocity.addScaledVector(s.velocity, w);
      total += w;
    }
    return { position: position.divideScalar(total), velocity: velocity.divideScalar(total) };
  });
}

const samples = simulate();

export function flight(t: number): Sample {
  const f = THREE.MathUtils.clamp(t / STEP, 0, samples.length - 1.001);
  const [a, b] = [samples[Math.floor(f)], samples[Math.floor(f) + 1]];
  return {
    position: a.position.clone().lerp(b.position, f % 1),
    velocity: a.velocity.clone().lerp(b.velocity, f % 1),
  };
}

/** Smooth keyframes: [time, value, value, ...]. Uses a monotone-ish cubic so holds stay still. */
export function keys(track: number[][]) {
  return (t: number) => {
    const n = track.length;
    if (t <= track[0][0]) return track[0].slice(1);
    if (t >= track[n - 1][0]) return track[n - 1].slice(1);
    let i = 0;
    while (track[i + 1][0] < t) i++;
    const [a, b] = [track[i], track[i + 1]];
    const span = b[0] - a[0];
    const s = (t - a[0]) / span;
    const slope = (j: number, c: number) => {
      if (j <= 0 || j >= n - 1) return 0;
      const l = (track[j][c] - track[j - 1][c]) / (track[j][0] - track[j - 1][0]);
      const r = (track[j + 1][c] - track[j][c]) / (track[j + 1][0] - track[j][0]);
      return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
    };
    return a.slice(1).map((from, k) => {
      const c = k + 1;
      const [m0, m1] = [slope(i, c) * span, slope(i + 1, c) * span];
      const s2 = s * s;
      const s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * from + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * b[c] + (s3 - s2) * m1;
    });
  };
}

const { leap, land } = TIMES;
const [first, second] = ANCHORS;

/** Where Pim looks, in degrees: yaw (left is positive), pitch, roll. */
const gaze = keys([
  [0, 0, -3, 0],
  [TIMES.vault - 0.12, 1, -13, 1],
  [TIMES.vault + 0.16, 3, -25, -6],
  [TIMES.vault + 0.42, -1, -8, -3],
  [leap - 0.2, 0, -5, 0],
  [leap + 0.25, 3, -20, 3],
  [first.hit - 0.05, -2, 12, -3],
  [first.hit + 0.5, 2, -10, 5],
  [(first.hit + first.release) / 2 + 0.35, 0, -9, -4],
  [first.release - 0.1, 4, 14, -6],
  [first.release + 0.4, 6, 10, 4],
  [second.hit, -15, 14, 7],
  [second.hit + 0.55, -13, -4, 13],
  [(second.hit + second.release) / 2 + 0.25, -24, -3, 9],
  [second.release - 0.05, -14, 12, -7],
  [second.release + 0.5, 4, -3, -10],
  [land - 0.35, 3, -27, 4],
  [land + 0.13, 2, -22, -3],
  [land + 0.62, 2, 1, 1],
  [DURATION, 2, 3, 0],
]);

export function aim(eye: THREE.PerspectiveCamera, t: number) {
  const { position, velocity } = flight(t);
  const [yaw, pitch, roll] = gaze(t);
  const running = THREE.MathUtils.smoothstep(t, -1, 0) - THREE.MathUtils.smoothstep(t, leap - 0.05, leap + 0.05);
  const grounded = running * (1 - THREE.MathUtils.smoothstep(t, TIMES.vault, TIMES.vault + 0.05) + THREE.MathUtils.smoothstep(t, TIMES.vault + 0.4, TIMES.vault + 0.5));
  const stride = strideAt(t);
  eye.position.copy(position);
  eye.position.y += grounded * (Math.abs(Math.sin(stride)) * 0.085 - 0.05);
  eye.position.x += grounded * Math.sin(stride) * 0.045;
  const shake = Math.exp(-Math.max(0, t - land) * 9) * (t > land ? 1 : 0);
  const rad = THREE.MathUtils.degToRad;
  eye.rotation.set(
    rad(pitch + grounded * Math.sin(stride * 2) * 0.55 - shake * 2.6 * Math.cos((t - land) * 60)),
    rad(yaw),
    rad(roll + grounded * Math.sin(stride) * 1.1 + shake * 2 * Math.sin((t - land) * 47)),
    "YXZ",
  );
  const speed = velocity.length();
  eye.fov = 64 + 15 * THREE.MathUtils.smoothstep(speed, 11, 27);
  eye.updateProjectionMatrix();
}

/** Running phase. Each pi is one footfall. */
export const strideAt = (t: number) => t * Math.PI * 3.5;
