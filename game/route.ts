// Plays a tour in the running game, for debugging, until the player takes over.
import { Vector3 } from "three";
import type { Tour } from "./capture/tours";
import { type Input, type Player, createPlayer } from "./movement/player";

export function createRoute({ start, length, createBot }: Tour) {
  let bot: ReturnType<Tour["createBot"]> | undefined;
  return {
    get running() {
      return !!bot;
    },
    /** Answers Pim at the start, with a new bot to play them. */
    begin() {
      bot = createBot();
      return createPlayer(new Vector3(...start));
    },
    /** Leaves Pim to the player, who holds nothing yet. */
    stop(input: Input) {
      if (!bot) return;
      bot = undefined;
      input.move.x = input.move.y = 0;
      input.jump = input.hook = input.crouch = false;
    },
    /** Puts what the bot holds into `input`. Call it before every step. */
    play(player: Player, input: Input) {
      if (bot && player.time >= length) this.stop(input);
      if (!bot) return;
      const { move, ...rest } = bot(player);
      Object.assign(input, rest);
      Object.assign(input.move, move);
    },
  };
}
