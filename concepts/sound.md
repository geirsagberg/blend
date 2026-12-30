# Sound

How to decide what is heard, how to make it, and what Geir has turned down.

**Movement plays the music.** It is off until the player presses M. Every step, catch and landing is a note. An eighth note lasts one stride at a sprint, so the feet fall on the beat. In flight a voice rises and falls with Pim. One song plays through both cities: below the steam its bells turn into warm keys, and the same notes land on a darker bass.

## Before you add a sound

**Don't give a thing a synthetic sound because it's there, or because it moves.** Filtered noise and struck tones soon turn into sharp clicks and whooshes, and they tire the ear when they repeat. Silence is the default.

1. **What does it tell the player?** A step, a catch, a landing and the speed of the wind do. A gear that turns in the background doesn't.
2. **Did Geir ask for it?** If not, suggest it and leave it out.
3. **Is it something real that goes on by itself**, such as water, wood, a machine or an animal? Then look for a recording. The sea at the harbor is one: it replaced noise that sounded periodic and unreal.
4. **Let Geir hear a short sample** before it goes into the game. An agent can measure a sound, but Geir decides if it's pleasant.

A recording must be free to use, preferably CC0. Name it in [Credits](../CREDITS.md).

## Where things are

| File | What it does |
| --- | --- |
| [`sound.ts`](../game/sound/sound.ts) | Everything Pim hears. `hear` answers the events of the movement, and `update` moves the steady sounds. |
| [`synth.ts`](../game/sound/synth.ts) | The building blocks: `tone`, `strike`, `burst`, `stream`, `hold` and `room`. |
| [`music.ts`](../game/sound/music.ts) | The song that the movement plays. |
| [`shore.ts`](../game/sound/shore.ts) | The recording of the sea, and how loud it is. |

A place says where its sounds come from in `shore` of its [`Place`](../game/places/place.ts).

## Listening

- `bun run capture --tour <name> --quiet --from 5 --to 12 --out clip.mp4` films with the sounds of the city and no music.
- `bun run capture --solo city --stand=-7.8,-22,-172 --to 12 --out city.wav` records one sound alone, with Pim standing still at the spot. The names are `SOUNDS` in `sound.ts`.
- Look for sharp sounds: a sudden peak above 1 kHz that stands far over the sound around it. Listen also to what happens when a sound repeats, and when Pim passes its source quickly.
- Astra can hear a clip that is attached to its thread. A path to the file isn't enough.
- Start every sound from silence, with an `attack`, or it clicks.

## Turned down

| Sound | Why |
| --- | --- |
| Whoosh as the view passes through the steam | Sharp, and it came at every crossing |
| Slosh in the washery | Sounded like a sharp whoosh |
| Clicks of the reel as the line takes up slack | Geir took it out along with the other sharp sounds |
| Clicks of the gear that folds the sail at Graft Quay | Sharp and repeated, also after Pim had let go |
| Engine and creaking ropes of the airship | Geir didn't want them |
| Noise and bursts for the sea | Periodic and unreal. A recording replaced them |
| Creaking wood at the harbor | Geir took it out |
| Sheets snapping in the wind at the wash steps | Geir took it out |
| Crowd at the market stalls | Geir took it out |
| Taps running into the tubs at the wash steps | Geir took it out |
