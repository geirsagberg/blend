import { breathe } from "./loading";
import { startPreload } from "./preload";

// Put the cover on screen before importing the game, which lays out the city.
document.querySelector("progress")!.value = 0.02;
startPreload();
await breathe();
await import("./main");
