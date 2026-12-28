import { breathe } from "./loading";

// Put the cover on screen before importing the game, which lays out the city.
document.querySelector("progress")!.value = 0.02;
await breathe();
await import("./main");
