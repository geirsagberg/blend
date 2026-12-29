# Pom on the cuff and glove

Pom's design is the **Larger Pom** on the cuff: a 25 mm hood and 20 mm of relief, with the head 15% larger, on a swivel fixed to the glove's cuff at the wrist. No straps cross the back of the hand. In the game the swivel sits on the outside of the cuff, as in **Palm out**, and the right hand moves like the left. Pim's wrist stays straight, the fingers curl loosely, and the elbow turns Pom towards Pim.

[Train](../../train.webp) is painted from **Palm in**. Its swivel sits 3 mm from the wrist joint, on the inside of the cuff, so that Pom faces Pim. [Encore](../encore.webp) is painted from **Larger Pom**.

Use **Frame** for the paint-over of [Train](../../train.webp) or [Encore](../encore.webp). **Side** shows the mount and finger clearance in the same pose, with the mannequin hidden.

| Painting | Mount | Open hand | Fist |
| --- | --- | --- | --- |
| Train | **Palm in** | [Frame](train-palm-in.png) · [Side](train-palm-in-side.png) | — |
| Train | Palm out | [Frame](train-palm-out.png) · [Side](train-palm-out-side.png) | — |
| Encore | **Larger Pom** | [Frame](encore-large-cuff-relaxed.png) · [Side](encore-large-cuff-relaxed-side.png) | — |
| Train | Larger Pom | [Frame](train-large-cuff-relaxed.png) · [Side](train-large-cuff-relaxed-side.png) | — |
| Train | Cuff | [Frame](train-thin-cuff-open.png) · [Side](train-thin-cuff-open-side.png) | [Frame](train-thin-cuff-fist.png) · [Side](train-thin-cuff-fist-side.png) |
| Train | Current | [Frame](train-current-hand-open.png) · [Side](train-current-hand-open-side.png) | [Frame](train-current-hand-fist.png) · [Side](train-current-hand-fist-side.png) |
| Train | Shallow dome | [Frame](train-thin-hand-open.png) · [Side](train-thin-hand-open-side.png) | [Frame](train-thin-hand-fist.png) · [Side](train-thin-hand-fist-side.png) |
| Train | Dish | [Frame](train-dish-hand-open.png) · [Side](train-dish-hand-open-side.png) | [Frame](train-dish-hand-fist.png) · [Side](train-dish-hand-fist-side.png) |
| Encore | Cuff | [Frame](encore-thin-cuff-open.png) · [Side](encore-thin-cuff-open-side.png) | [Frame](encore-thin-cuff-fist.png) · [Side](encore-thin-cuff-fist-side.png) |
| Encore | Current | [Frame](encore-current-hand-open.png) · [Side](encore-current-hand-open-side.png) | [Frame](encore-current-hand-fist.png) · [Side](encore-current-hand-fist-side.png) |
| Encore | Shallow dome | [Frame](encore-thin-hand-open.png) · [Side](encore-thin-hand-open-side.png) | [Frame](encore-thin-hand-fist.png) · [Side](encore-thin-hand-fist-side.png) |
| Encore | Dish | [Frame](encore-dish-hand-open.png) · [Side](encore-dish-hand-open-side.png) | [Frame](encore-dish-hand-fist.png) · [Side](encore-dish-hand-fist-side.png) |

**Current** uses the game model. **Shallow dome** and **Dish** keep the face outline and swivel, with less depth behind the mask. Both sit on the glove straps. **Cuff** puts the shallow dome on a swivel fixed to the forearm and leaves the glove free of straps.

Run from the repository root on a Mac with Metal and uv.

```sh
lockf -k /tmp/blend-capture.lock uv run concepts/studies/pom-pose/render.py
```

The script builds the arms from [pim.py](../../../models/pim.py) as it was at `2f40184`, when Pom sat on straps over the hand. Check out that commit to run it. All mount and shape changes stay in the Blender scene. It checks reach, contact with the support and clearance from the hand, cuff and head before rendering.
