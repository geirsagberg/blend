// The sea at the shore: a recording of small waves on sand, "Waves On The Beach" by ralph.whitehead (CC0, https://freesound.org/s/470647/).
import file from "./shore.webm";

/** The loop, in seconds. The file runs a tenth of a second past it at both ends, because browsers cut or pad the ends of a file by different amounts. */
const LOOP = { start: 0.1, length: 60.5 };
/** Decibels from a sea like a mirror to a heavy swell. */
const CALM = -9;
const STRONG = 5;
/** Lifts the recording to the other sounds. Much more, and a strong sea clips at the water. */
const LEVEL = 1.4;

/** Needs no sound device, so it can be ready before the player has clicked. */
export async function loadShore() {
  const bytes = await (await fetch(file)).arrayBuffer();
  return new OfflineAudioContext(2, 1, 48000).decodeAudioData(bytes);
}

/** How loud the shore is. `near` goes from 0, out of earshot, to 1 at the water, and `sea` is the one of the weather. */
export const shoreLevel = (near: number, sea: number) => LEVEL * near * 10 ** ((CALM + (STRONG - CALM) * sea) / 20);

/** Plays the shore without end. `from` says where in the loop it starts, from 0 to 1. */
export function playShore(context: BaseAudioContext, recording: AudioBuffer, from: number, out: AudioNode) {
  const source = context.createBufferSource();
  source.buffer = recording;
  source.loop = true;
  source.loopStart = LOOP.start;
  source.loopEnd = LOOP.start + LOOP.length;
  const level = context.createGain();
  level.gain.value = 0;
  const side = context.createStereoPanner();
  source.connect(level).connect(side).connect(out);
  source.start(0, LOOP.start + from * LOOP.length);
  return { level: level.gain, pan: side.pan };
}
