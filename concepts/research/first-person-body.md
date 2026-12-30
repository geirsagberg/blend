# Looking down at a running body

Research for report `2026-12-30-12-40-18`: “Running animation really doesn't look right when looking down.” It covers why Blend looks as it does, how that compares with a captured run, how other games and mods handle it, and what to do.

**Recommendation: option 2.** Keep Pim's hips over the feet when they look down, and take the stride and the arm swing from motion capture of a real run. It stays inside `game/body`, and a rough version already reads as running.

## What the report shows

- The picture shows Pim standing still. `report.json` has zero velocity, and in the replay Pim stops 0.3 seconds before the end. The stiff legs and wide arms in it are the standing pose.
- The complaint is still about running. For most of the last 12 seconds of the replay, Geir ran while looking 50–86° down, often at the full 10.5 m/s.

So the running pose was judged from the replay, filmed step for step, and not from the report's `again` command, which can only show Pim standing.

## Why Blend looks wrong

Pim's body is posed by code. `Body.update` in [`legs.ts`](../../game/body/legs.ts) places the trunk and legs, `gait` moves the feet, and `pump` in [`body.ts`](../../game/body/body.ts) swings the arms. The models come from `build_body` in [`pim.py`](../../models/pim.py). There is no head or neck to hide.

Pim was measured at 10.5 m/s on the real `Body`. The captured runs are five clips named “run” from Carnegie Mellon's motion capture library [13], imported in Blender and scaled to Pim's legs.

| | Pim, looking ahead | Pim, looking 83° down | Captured runs, 3.4 m/s |
|---|---|---|---|
| Hips behind the eyes | 21 cm | 35 cm | about 9–16 cm |
| Thigh behind straight down | 18° | never, 4° ahead at the least | 34–41° |
| Thigh ahead of straight down | 79° | 92° | 38–46° |
| Wrist ahead of the shoulder, at most | about 50 cm | about 50 cm | 12–21 cm |
| Wrist below the shoulder, at its highest | above it | about 9 cm | 25–29 cm |
| Turn of the shoulders with each stride | 5° each way | 5° each way | 5–16° each way |
| Stride with the toe behind or level with its own knee, seen from above | | 75% | 81–85% |

The eyes in the captured runs are assumed to sit 8 cm ahead of the head joint, and the wrist figures for Pim are the poses `pump` aims for.

1. **The hips slide back and the feet don't.** To keep the collar out of view, `chestAt` moves the chest up to 14 cm back as Pim looks down, and the hips hang from the chest. The feet stay in place. The thigh then never passes behind the hip, so Pim runs as if sitting on a chair. Both thighs stay in view side by side, and only get longer and shorter. This is the main fault.
2. **The stride leans forward even when Pim looks ahead.** The thigh goes half as far back as a real one, and much further forward. Some of that is right for a sprint, which lifts the knees higher than these runs do.
3. **The arms reach too far.** The fists swing more than twice as far forward as a runner's, and higher, close to the eyes. That brings them into view when Pim looks ahead. Looking down, the checkered sleeve and Pom become the largest and brightest things in view.

Two things look odd but are right. The feet hide behind the knees in a real run as well. And the feet look far below the hands because the eyes are 1.64 m up, with a vertical field of view of 70°.

## How others do it

A camera fixed to the head of a motion capture failed for both DICE and Star Citizen. What works is to animate for the eyes or steady the camera. To see past the chest, games then move the camera forward, or the chest back.

| | Body | Camera | Looking down | Hidden parts and tricks |
|---|---|---|---|---|
| **Mirror's Edge** | Its own first-person arms and legs on one skeleton, with their own animations [1] | On an eye joint of that skeleton [1] | A “swan neck”: past 15° the camera slides forward and down over the chest, 23 cm and 16 cm at 83°. The body stays put. [2] | Arms have their own field of view, which blends into the world's as you look down, so arms and legs meet at the waist [1] |
| **Mirror's Edge Catalyst** | Motion capture | Camera on the actor's head during capture, checking that each move reads from there [3] | Not described | “You need to see what is happening” [3] |
| **Skyrim: Immersive First Person View** | Third-person body, with first-person arms when a weapon is out [4] | Starts at the head. By default it takes none of the head's own movement, and smooths over 0.3 s. | From 30°, moves the camera 10 units forward and 10 down, about 14 cm each [4] | Hides head and helmet. Brings the near plane closer when looking down. |
| **Skyrim: Improved Camera**, successor to Enhanced Camera | Third-person body with first-person arms [5] | Keeps the game's camera, and moves the body to fit it unless head bob is on | Near plane goes from 15 to 4 units past 69° down [5] | Shrinks the unused arms, and the head if set to, to a thousandth. World at 80°, hands at 65°. |
| **Halo ports** | Third-person body from the waist down, or with a chest | The game's own | One moved the body back as the view tilted, and the feet slid 38 cm. It now leans the chest back and leaves hips and feet alone. [6] | Folds away what the near plane would cut |
| **Cyberpunk 2077** | Body with separate first-person visibility for each part | No source found | Legs can be seen, and clothes can lose them when a weapon is drawn [7] | Parts can be marked `invisible_in_fpp` |
| **Dying Light** | Shows “two arms, and sometimes his feet” [8] | No source found | No source found | Limb movement had to be perfected, or the player felt like “a floating camera” [8] |
| **Star Citizen** | One body for first and third person | First tried on the head, which bounced. Then the eyes, and finally the head, were steadied. [9] | Not described | |
| **Half-Life: Alyx** | Hands only | The headset | Nothing to see | Playtesters didn't miss the arms, and disliked them blocking the view [10] |

Unreal Engine documents the same split: a first-person mesh that includes legs, and a second body that the player can't see but that casts the shadow [11].

DICE's talk on Mirror's Edge tells how they got there. They first fixed the camera to the head of a motion capture, then constrained its aim, and ended up animating by hand. Their rule was “Animate First Person Perception” [12]: draw what a runner notices, not what the body does.

### What this means for Blend

- Separate parts, a steady camera and one lens when looking down are already in place, and match Mirror's Edge.
- The missing part is how the view clears the chest. Halo's fix and Mirror's Edge both keep hips and feet together. Blend pulls them apart.

## Options

All but option 3 were tried as rough patches on the same replay.

### 1. Hips over the feet, arms in

Follows the Halo fix.

- `Body.update`: keep the hips where they are when Pim looks ahead, and let only the chest lean back.
- `pump`: when Pim looks down, keep the fists lower, closer to the body and in a shorter swing.
- `RIGHT.low` and `LEFT.low`: bring the arms in when Pim stands, since that is the picture Geir sent.

**Costs:** a few lines in `legs.ts` and `body.ts`. No change to the camera, movement or models, and nothing more to draw.

**Rough version (probe B):** belt, thighs and shoes read as one body, and the arms stop taking over. It also moved the stride 13 cm forward, which was a mistake: the thigh still never went behind the hip. All 38 tests in `body.test.ts` pass.

### 2. Option 1 with a captured stride (recommended)

Follows Catalyst, which captured real moves and checked how each reads from the head. DICE's first try at plain motion capture failed, so the capture is a start to tune from Pim's eyes, not the finished stride. Blend's camera stays steady and doesn't follow the capture.

- A Blender script imports the captured run, averages it to one clean stride and saves it as a small table of numbers, built like the models. In Blender, raise the knee for a sprint, and compare it with the captures from the side and from Pim's eyes.
- `gait` reads the swing of the foot from the table. It keeps today's rule for a foot on the ground, so that feet stay planted at any speed.
- `pump` and the turn of the chest follow the captured arms and shoulders when Pim looks down.

**Costs:** option 1, one script in `models/`, a table of about 25 rows, and tuning by eye. Sideways and backward steps keep the current `gait`, so the two need a smooth blend. No new model, and nothing more to draw.

**Rough version (probe D):** one knee drives ahead while the other leg passes under the belt, so it reads as running at once. The thigh swings from 21° back to 49° ahead. Still to solve:

- The knee lift is a jog's, and looks low at 10.5 m/s. No free full-body capture near that speed turned up.
- The switch to the table is abrupt. One test fails: “quick changes of direction keep the knees and shoes apart without snapping the hips”.
- The belly fills much of the lower view, since the chest leans back and the hips don't.

If the belly still looks long after tuning, let the eyes slide forward a little as Pim looks down, as Mirror's Edge does. Probe C tried 14 cm on top of probe B, and the belly got shorter. The full Mirror's Edge curve alone (probe A) didn't help: the arms grew, and the belt left the view. A slide moves the camera, so it needs a movement review, and it brings the eyes closer to walls. Pim's body is 34 cm in radius.

### 3. A full body with complete animations

Follows the Skyrim mods and Star Citizen.

- One complete Pim in the world, with whole animations for running, turning, landing and climbing, and a head hidden from the player.

**Costs:** a new rig, a set of animations, and blending to replace `gait` and the poses in `legs.ts`. Feet that stay planted at any speed and direction, which the tests now guarantee, would have to be solved again. It would also give Pim a real shadow, which is on the wish list in [open work](../open-work.md). The rough shadow shapes suggested there are much cheaper.

### Why option 2

Option 1 fixes the largest fault, but its stride is still invented. Option 2 adds real motion for the price of one script. Option 3 replaces planted feet and climbing that already work.

Option 1 is the first step of option 2, so it can go in first and be judged by itself. Judge with film of the report's replay and not a still: one stride at 10.5 m/s, one at the start of a run, and the standing pose.

## Motion to build from

| Source | License | Use |
|---|---|---|
| Carnegie Mellon motion capture [13] | Free, also for commercial projects | The best start. Real runs, as BVH files that Blender opens. Subject 09's runs measure 3.4 m/s on Pim's legs. |
| Quaternius Universal Animation Library [14] | CC0 | A sprint loop with a higher knee, 39° back to 67° ahead. A guide for the sprint. Whether it is captured wasn't checked. |
| 100STYLE [15] | CC BY 4.0, with credit | Not tried |
| LaFAN1 [16] | No commercial use, no changed versions | Don't use |

## Pictures

On the MacBook, in `~/Movies/Blend/2026-12-30-running-body-research/`:

- `report-view/2.00.png`: the report's view on `main`
- `replay-running-main.mp4`: the last 12 seconds of the replay on `main`
- `cycle-10.5ms-main.png` and `cycle-start-main.png`: about one stride each, at full speed and while speeding up
- `probe-a-swan-neck.mp4`, `probe-b-stride-and-arms.mp4`, `probe-c-stride-arms-small-swan.mp4`, each with a `cycle-10.5ms-probe-*.png`
- `probe-d-captured-stride.mp4` and `cycle-10.5ms-probe-d.png`: option 2's rough version
- `probe-b.diff`, `probe-c.diff` and `probe-d.diff`: the rough patches, for reference and not for merging
- `measure.py`, `measure-quaternius.py`, `analyze.py` and `table.py`: how the captured runs were measured and averaged. They use paths in `/tmp`.

## Sources and gaps

1. [faith-runner's README](https://github.com/jason9075/faith-runner/blob/79e67ef0f1035a410eacc4e32d3ba3145ea310e4/README.md). A fan rebuild that reads Mirror's Edge's own files and decompiled scripts, so it is close to the source but not DICE's word. It has no license, so copy no code.
2. [`look.rs` in faith-runner](https://github.com/jason9075/faith-runner/blob/79e67ef0f1035a410eacc4e32d3ba3145ea310e4/crates/faith_move/src/look.rs), from the game's `TdSwanNeck`
3. [The World from Faith's Perspective](https://web.archive.org/web/2016/https://www.ea.com/news/the-world-from-faiths-perspective), EA, 2015, archived
4. [`Settings.cs`](https://github.com/Dakraid/ImmersiveFirstPersonView/blob/40b93bb97e057ff2ff6cb67101614e93d9169239/ImmersiveFirstPersonView/Settings.cs) and [`CameraMain.cs`](https://github.com/Dakraid/ImmersiveFirstPersonView/blob/40b93bb97e057ff2ff6cb67101614e93d9169239/ImmersiveFirstPersonView/CameraMain.cs) in a fork of Immersive First Person View. The centimeters assume the usual 1.43 cm per Skyrim unit.
5. [`Default.ini`](https://github.com/ArranzCNL/ImprovedCameraSE-NG/blob/2e441c190e46d96eefb7738a3276308e9c36e939/assets/ImprovedCameraSE/Profiles/Default.ini) and [`ImprovedCameraSE.cpp`](https://github.com/ArranzCNL/ImprovedCameraSE-NG/blob/2e441c190e46d96eefb7738a3276308e9c36e939/ImprovedCamera/source/skyrimse/ImprovedCameraSE.cpp) in Improved Camera
6. [OpenH1 pull request 727](https://github.com/OpenH1/OpenH1/pull/727) and [OpenCE pull request 243](https://github.com/OpenCommunityEdition/OpenCE/pull/243)
7. [First person perspective fixes](https://wiki.redmodding.org/cyberpunk-2077-modding/modding-guides/items-equipment/first-person-perspective-fixes), the Cyberpunk 2077 modders' wiki
8. [The Vaulting Dead](https://www.mcvuk.com/development-news/the-vaulting-dead-implementing-first-person-parkour-in-dying-light/), an interview with Techland
9. [Star Citizen's First-Person View Is Based On Birds](https://kotaku.com/star-citizens-first-person-view-is-based-on-birds-1787021141), Kotaku on a developer video
10. [Valve's answers on Reddit](https://venturebeat.com/ai/half-life-alyx-ama-everything-we-learned), collected by VentureBeat
11. [First Person Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering), Epic
12. [Creating First Person Movement for Mirror's Edge](https://www.slideshare.net/DICEStudio/creating-first-person-movement-for-mirrors-edge-3151885), slides 20–26. Only the slide text was read, not the [recorded talk](https://gdcvault.com/play/1012171/Creating-First-Person-Movement-for).

13. [Carnegie Mellon's library](https://mocap.cs.cmu.edu/), used through [Bruce Hahne's BVH files](https://github.com/una-dinosauria/cmu-mocap), whose [`READMEFIRST.txt`](https://github.com/una-dinosauria/cmu-mocap/blob/master/READMEFIRST.txt) quotes the terms. Clips 09_01, 09_02, 09_03, 09_05 and 09_11.
14. [Universal Animation Library](https://opengameart.org/content/universal-animation-library), Quaternius
15. [The 100STYLE Dataset](https://www.ianxmason.com/100style/), Ian Mason
16. [LaFAN1's license](https://github.com/ubisoft/ubisoft-laforge-animation-dataset/blob/master/license.txt), Ubisoft

- No developer source was found on the body in Titanfall 2, Ghostrunner or Escape from Tarkov, so they are left out.
- Enhanced Camera's own page and source could not be read. Improved Camera stands in for it.
- No footage of the other games was studied. Look at Mirror's Edge from above before tuning.
