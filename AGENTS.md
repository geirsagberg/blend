# Blend

[README.md](README.md) holds the game's direction. Read it before changing movement, art or sound.

[The art bible](concepts/art-bible.md) decides how Blend looks. Before making art, models or shaders, open its paintings as images. Afterwards, compare the game with the painting from the same spot.

## Workflow

- Commit to `main` and push. Use a branch only when asked for one.
- Agents may publish Blend to GitHub Pages.
- Astra 6.3 reviews movement, picture and sound before they are called done. Give it a captured clip with audio, not only stills.
- Rendered video stays out of Git.

## What good means here

- **Movement comes first.** Carry momentum between running, swinging and landing. Player input always wins over an animation, and the camera never turns on its own.
- **Arms obey anatomy.** Shoulder to wrist never exceeds 55 cm, the elbow bends, and hands touch what they appear to touch. The arms leave the view when nothing needs them.
- **Solar above, steam below.** Every scene shows which of the two it belongs to.
- **The world gives the cues.** Pom's gaze and the shape of the city replace HUD markers.

## Code

- Movement runs at a fixed step with no rendering or browser dependency, so tests and captures replay it exactly.
- Models are generated. Edit the Python in `models/`, then rebuild the `.glb` files.
