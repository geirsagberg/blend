import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { TOURS } from "./capture/tours";
import { type Input, createPlayer, step } from "./movement/player";
import { createRoute } from "./route";

const idle = (): Input => ({ move: { x: 0, y: 0 }, yaw: 0, pitch: 0, jump: false, hook: false, crouch: false });

test.each(["wash-steps", "under-wash-steps"])("the route %s takes the same path as the capture, also when it is replayed halfway", (name) => {
  const tour = TOURS[name];
  const bot = tour.createBot();
  const captured = createPlayer(new Vector3(...tour.start));
  const path: number[][] = [];
  while (captured.time < tour.length) {
    step(captured, bot(captured));
    path.push(captured.position.toArray());
  }

  const route = createRoute(tour);
  const player = createPlayer();
  const input = idle();
  const live: number[][] = [];
  const play = () => {
    route.play(player, input);
    if (!route.running) return false;
    step(player, input);
    live.push(player.position.toArray());
    return true;
  };
  Object.assign(player, route.begin());
  while (player.time < tour.length / 2) play();
  Object.assign(player, route.begin());
  live.length = 0;
  while (play());
  expect(live).toEqual(path);
});

test("the player takes over a route with nothing held, looking the same way", () => {
  const route = createRoute(TOURS["wash-steps"]);
  const player = route.begin();
  const input = idle();
  while (!player.rope) {
    route.play(player, input);
    step(player, input);
  }
  const { yaw, pitch } = player;
  route.stop(input);
  route.play(player, input);
  expect(route.running).toBe(false);
  expect(input).toEqual({ ...idle(), yaw, pitch });
  step(player, input);
  expect(player.rope).toBeNull();
});
