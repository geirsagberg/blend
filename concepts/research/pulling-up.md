# Pulling up onto a ledge

Research for report `2026-12-30-13-58-15`: “pulling up looks like Pim just gliding up while holding arms forward, not like actually pulling up. Look at other games and blender animations. is inverse kinematics feasible?”

**Recommendation: option 2.** Yes, inverse kinematics is feasible, and Pim's arms already use it. What is wrong is where the hands are told to go. Lock them to the wall and the edge, bring the chest in to them, and give the climb a catch, a pull and a push. A rough version already reads as a pull-up. It makes the climb about 0.2 seconds longer, which Geir should judge by playing.

## What is wrong now

The report's picture is taken near the end of a pull-up, when the arms have already left the view. The replay holds two pull-ups onto the same 2.6 m wall, so both were filmed and measured step for step. `climb` in [`player.ts`](../../game/movement/player.ts) moves Pim, `update` in [`body.ts`](../../game/body/body.ts) aims the hands, and `Body.update` in [`legs.ts`](../../game/body/legs.ts) places the trunk and legs.

The first pull-up lasts 0.93 seconds:

| Time | Body and camera | Hands |
|---|---|---|
| 0–0.43 s | Rise about 1.1 m up the wall, at 3 m/s in the end, until the eyes are level with the edge | Held at eye height, palms forward. They slide up the wall with Pim. |
| 0.43–0.65 s | Rise another 0.9 m without slowing | On the edge |
| 0.65–0.93 s | Rise the last 0.7 m and move in over the ledge | Dragged off the edge, already below the view |

1. **The hands follow the eyes, not the wall.** Until the edge comes level with the eyes, `edge.y` is capped at the height of the head. For about 0.2 seconds the hands stand still on the screen while the wall slides past them. That is the glide. Then the hold itself lasts only about 0.25 seconds.
2. **The arms do little work.** The shoulders stay 35–44 cm behind the hands all the way up, so the arms point forward. The elbows bend 82–96° at the most.
3. **The body sits instead of hanging.** The trunk leans forward with the hips far from the wall and the knees up, as [`side-view.png`](#pictures) shows.
4. **The rhythm has no effort in it.** Pim passes the edge at 3 m/s and speeds up. Nothing gives when the hands catch. The camera sinks up to 20 cm and comes back in one smooth curve over the whole climb.

## How a real one moves

Two clips from Carnegie Mellon's motion capture library [1] show the two halves, scaled to Pim's arms. The table follows the left arm. The elbow is 0° when straight.

| | Shoulder above the hand | Shoulder behind or ahead of the hand | Elbow |
|---|---|---|---|
| Hanging, `01_12` at 4.2 s | −45 cm | 17 cm | 55° |
| Half way up | −25 cm | 23 cm | 103° |
| Shoulders level with the hands | 0 cm | 26 cm | 125° |
| Top of the pull-up, 5.5 s | +12 cm | 17 cm | 138° |
| Pressing up, `01_09` at 20.5 s | +34 cm | 9 cm | 100° |
| Top of the press, 22.3 s | +45 cm | 10 cm | 65° |

- The hands stay put. The elbows fold as the chest comes up, and open again as the hands push down.
- During the pull the shoulders stay within 27 cm of the hands, measured along the ground, against 35–44 cm for Pim.
- Between the two halves the wrists roll over, so that the forearms come above the hands [2].
- The pull alone takes about a second. These are people on playground bars, so they give the shape of the move and not a runner's speed.

The library lists no whole mantle onto a wall. A guide from a motion capture vendor lists the same parts: hang, chin-up, leg over, push up, stand [3].

## How others do it

| | What the player sees | How it is made |
|---|---|---|
| **Mirror's Edge** | On the way up single palms push off the wall in turn. Then both hands lock to the edge with the forearms in view, and the edge and the hands move through the view together. (Own look at footage [4], where the hang is clear and the pull-up after it is dark) | An animation, `HangHeaveUp`, of 1.5 s [5]. Hand IK on ledges, in native code [5]. While Faith hangs, the player can look only 18° down, and looking down slides the camera further forward than usual [5][6]. |
| **Dying Light** | “Two arms, and sometimes his feet”. Without perfected movement, “you'd just feel like your character was a floating camera” [7]. | Finds climbable edges in real time [7]. No source found on its hands. |
| **Titanfall 2** | Both hands come up beside the view for a moment, and the gun is soon back. (Own look at one clip of a mantle glitch, so weak evidence [8]) | No source found on mantling. The first game tilts the view on wall runs, but its makers warn that moving the view without input can cause motion sickness [9]. |
| **Half-Life: Alyx** | Hands only. The player mantles crates. | Simulates invisible arms from hands to headset, but doesn't draw them [10] |
| **The Climb** | Hands only | Crytek found full-body IK hard to do without arms blocking the view, and ran out of time for it [11] |

The VR games drop the arms because the player's own arms disagree with them. That doesn't apply to Blend.

In third person the usual recipe is the same as in Mirror's Edge: an animation, moved to fit the ledge [12], with two-bone IK that puts the hands on it [3].

### What this means for Blend

- A hand that touches something must stay on it. The view moves past the hand, never with it.
- The pull is sold by the edge and both hands coming down through the view together. At a level view the push happens below the picture, so the camera's rhythm has to carry it.
- Mirror's Edge spends 1.5 seconds on what Pim does in half a second. Blend should stay fast, but it has room for a little more.

## Is inverse kinematics feasible?

Yes, and it costs next to nothing. `Arm.solve` places the elbow with `bendLimb`, the same two-bone solver as the legs, and `pinned` in `Arm.chase` already locks a hand to a spot. The ladder uses both. The missing parts are the targets and a chest that comes along.

- **Reach decides when the hands can catch.** Shoulder to wrist is 53 cm at the most. Pim can take the edge once the eyes are about 20 cm below it, and has to let go when the shoulders are about 50 cm above it. So the hands can hold for roughly one meter of climbing, whatever the animation.
- **The lens matters.** The arms are drawn with a narrower lens than the world. As on the ladder, the climb should blend to the world's lens. Otherwise the arm is solved in a squeezed space and the elbow is wrong.

## Options

Options 1 and 2 were tried as rough patches on the report's replay.

| | `main` | Option 1 (probe A) | Option 2 (probe B) |
|---|---|---|---|
| Climb, first and second | 0.93 and 0.89 s | the same | 1.14 and 1.10 s |
| Hands at the edge | 0.25 s | 0.22 s | 0.30 s |
| Shoulders behind the hands | 35–44 cm | 26–31 cm | 27–32 cm |
| Most bend in the elbows | 82–96° | 111–120° | 110–119° |
| Longest shoulder to wrist | 53 cm | 53 cm | 53 cm |

### 1. Planted hands

Only the body changes. The movement and the camera stay as they are.

- On the way up each palm pushes off one spot on the wall, left and then right, and then reaches for the edge.
- The fingers hook over the edge. The hands stay there while the elbows fold, the wrists roll over and the palms push down until the arms are straight.
- The chest comes in to the hands and the shoulders lift, facing the wall however the player looks.

**Costs:** the climb part of `update` in `body.ts`, and the `climb` mode in `legs.ts`.

**Rough version:** the sliding is gone, and the hands belong to the wall. But the hold passes so quickly that it is easy to miss at full speed.

### 2. Planted hands and a rhythm (recommended)

Option 1, and the climb gets three beats.

- **Catch:** the hands take the edge a little earlier, with the eyes about 10 cm below it instead of level with it, and Pim arrives slower. The eyes give a few centimeters, as they do when the line goes taut.
- **Pull and push:** the rise is slower while the hands hold. Pim still leaves the climb at the same speed.

**Costs:** option 1, plus `PULL`, `hangAt` and `length` in `player.ts`, and a small dip in `Head.step`. The ladder sends the same `grip` event for every rung, so the dip must ask for a climb. Probe B doesn't, and would bob on ladders. The camera moves up and down only, and never turns.

**Rough version:** reads as catch, pull and push, also at full speed. It adds 0.21 seconds to each climb.

If Geir finds it slow, keep the length of today's climb and take the time from the last part, after the hands let go. That wasn't tried.

### 3. A captured or hand-made animation, fitted with IK

What Mirror's Edge does: a pull-up made in Blender, fitted to each ledge, with IK for the hands.

**Costs:** a new animation with elbows, wrists, fingers and hips, a way to play it on Pim's rig, and blending in and out. It has to stretch over every height from 1.4 m to more than 3 m, and stop whenever the player jumps, drops or shuffles sideways. It still needs everything in option 1.

**Not tried.** It would give better hips and wrists. But the arms are almost all that shows, and the captured angles above can be used directly to tune option 2.

### Why option 2

Option 1 removes the fault that Geir describes as gliding. The rhythm is what makes it look like work. Option 1 is the first step of option 2, so it can go in and be judged by itself. Option 3 adds much for what is mostly out of view.

## What must hold

- **Input wins.** Jumping off, dropping, and shuffling sideways work from the first moment. The hands let go at once, and follow along the ledge in a shuffle.
- **Arms stay within 55 cm**, and no fingertip goes through the top of the ledge.
- **The camera never turns.** With the view turned 80° to the left on probe B, both hands still reached the edge.
- **Momentum carries through.** The speed out of the climb stays the same.

## What it would touch

- `update` in `body.ts` and `Body.update` in `legs.ts`.
- For option 2 also `climb`, `vaultOnto` and the constants beside them in `player.ts`, and `Head.step` in `camera.ts`. `hasRoom` checks the whole way up, so a new curve can change which ledges Pim can climb. Run the sweeps.
- Two tests in `body.test.ts`: “in a pull-up both hands hold the edge of the wall with bent elbows” and “Pim climbs with hands in front of the wall, and Pom turns smoothly to the throw”. Add one that a hand on the wall or the edge stays still while Pim rises.
- The sound follows the `vault` and `grip` events, so it moves with them.
- No models, and nothing more to draw. It needs a movement and picture review.

## What the probes leave to solve

- They move only the shoulder joints, up to 18 cm away from the chest. The whole chest and the hips must come along, or the sleeve parts from the jacket when Pim looks down.
- The left hand swings across the view between the wall and the edge, faster than a hand does.
- The hooked fingers look like a claw in the air when seen from above. They need to lie on the stone.
- One test fails with both probes: “Pim climbs with hands in front of the wall…”, because a fingertip is 3 mm too deep in the ledge. The other 59 in `body.test.ts` pass. With probe B, `player.test.ts` and all ten sweeps pass too.
- Only this wall was filmed. Try the lowest and the highest climbs, a thin wall, a railing and a moving train.

## Pictures

On the MacBook, in `~/Movies/Blend/2026-12-30-pull-up-research/`:

- `compare-report.mp4` and `compare-down.mp4`: `main`, probe A and probe B side by side, first at full speed and then four times slower. One looks where Geir looked, the other 34° down. Each has a `.jpg` with stills.
- `side-view.png`: the first pull-up from the side, for all three
- `main-*.mp4`, `probe-a-*.mp4` and `probe-b-*.mp4`: the full clips, as `report`, `level` and `down`
- `mirrors-edge-ledge.jpg` and `mirrors-edge-ledge-slow.mp4`: Mirror's Edge, the wall and the ledge
- `probe-a.diff` and `probe-b.diff`: the rough patches, for reference and not for merging. B includes A.
- `film-replay.ts` with `film-page.diff`, `measure-climb.ts`, `side.py`, `bvh.py` and `mocap_pull.py`: how it was filmed and measured. They use paths in `/tmp`.

## Sources and gaps

1. [Carnegie Mellon's library](https://mocap.cs.cmu.edu/), through [Bruce Hahne's BVH files](https://github.com/una-dinosauria/cmu-mocap). Free, also for commercial projects. Clips 01_09 and 01_12.
2. [Muscle-up](https://en.wikipedia.org/wiki/Muscle-up), Wikipedia. No study that measured a climb-up onto a wall was found.
3. [Climbing Animation for Games](https://mocaponline.com/blogs/mocap-news/climbing-animation-games-guide), MoCap Online. A vendor's blog, about third person.
4. [A Mirror's Edge speed run](https://www.youtube.com/watch?v=p-OUNPqRzII), about 1:07 to 1:11. The downloaded reference video of Mirror's Edge shows no pull-up.
5. [faith-runner's README](https://github.com/jason9075/faith-runner/blob/79e67ef0f1035a410eacc4e32d3ba3145ea310e4/README.md). A fan rebuild that reads the game's own files, so it is close to the source but not DICE's word. It says that the hand IK is in native code and doesn't rebuild it.
6. [`look.rs` in faith-runner](https://github.com/jason9075/faith-runner/blob/79e67ef0f1035a410eacc4e32d3ba3145ea310e4/crates/faith_move/src/look.rs)
7. [The Vaulting Dead](https://www.mcvuk.com/development-news/the-vaulting-dead-implementing-first-person-parkour-in-dying-light/), an interview with Techland
8. [Titanfall 2 mantle glitches](https://www.youtube.com/watch?v=c2DRQJQfQZw)
9. [Getting Titanfall's controls just right](https://www.gamedeveloper.com/design/designer-interview-getting-i-titanfall-i-s-controls-just-right), an interview with Respawn
10. [Valve's answers on Reddit](https://venturebeat.com/ai/half-life-alyx-ama-everything-we-learned), collected by VentureBeat
11. [How The Climb helped Crytek get a firm handhold on VR](https://gamedeveloper.com/design/how-i-the-climb-i-helped-crytek-get-a-firm-handhold-on-vr), and [Crytek's own post](https://www.cryengine.com/news/view/what-no-arms-why-you-climb-with-your-hands-in-the-climb)
12. [Motion Warping](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine), Epic

- Most of the slide text of [DICE's talk on Mirror's Edge](https://www.slideshare.net/DICEStudio/creating-first-person-movement-for-mirrors-edge-3151885) was read. It says little about ledges. The recording wasn't seen, and neither was Techland's [GDC talk on parkour](https://www.youtube.com/watch?v=uikbLyi-cug).
- Pages 3 and 7 to 12, and the talk's slides, were read through a tool that summarizes, so check a quote before using it elsewhere.
- Dying Light 2 footage was looked at too, but showed no clear pull-up.
