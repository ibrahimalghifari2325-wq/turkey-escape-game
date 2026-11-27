// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot (jump the
// next obstacle, step away from a falling knife, hide in a haystack when the farmer is close,
// chase the nearest corn), so the frame is what a real game looks like and the same seed
// always gives the same frame.

import { FIELD, STEP, TURKEY } from './config.js';
import {
  EVENT_ESCAPED, EVENT_OVER, KIND_CRATE, KIND_FENCE, KIND_HAYBALE, KIND_HAYSTACK,
  KIND_KNIFE, KIND_MUD, KIND_OVEN, KIND_PIN,
} from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 18;
const KITCHEN_METRES = 850;
const LIMIT_SECONDS = 300;
const JUMPABLE = new Set([KIND_FENCE, KIND_HAYBALE, KIND_CRATE, KIND_MUD, KIND_OVEN, KIND_PIN]);

/** The nearest thing ahead that the turkey must jump, or null. */
function nextJumpable(state) {
  const turkey = state.turkey;
  let best = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || !JUMPABLE.has(item.kind)) continue;
    if (item.x + item.width < turkey.x - 10) continue;
    if (best === null || item.x < best.x) best = item;
  }
  return best;
}

/** A knife falling close above the turkey's x, or null. */
function fallingKnife(state) {
  const turkey = state.turkey;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.kind !== KIND_KNIFE || item.used) continue;
    if (item.y < turkey.y && Math.abs(item.x + item.width / 2 - (turkey.x + turkey.width / 2)) < 200) return item;
  }
  return null;
}

/** Where a falling knife will land, in screen x: it scrolls with the world while it falls. */
function knifeLandingX(item, stage) {
  const speed = TURKEY.runSpeed + TURKEY.speedPerStage * stage;
  const fallTime = Math.max(0, (FIELD.groundY - item.y) / Math.max(1, item.vy));
  return item.x + item.width / 2 - speed * fallTime;
}

/**
 * The safest screen x for the turkey right now: among a few spots around it, the one whose
 * nearest falling knife lands farthest away. Keeps the turkey from being herded into a corner.
 */
function safestSpot(state) {
  const turkey = state.turkey;
  const landings = [];
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.kind !== KIND_KNIFE || item.used || item.y >= turkey.y) continue;
    landings.push(knifeLandingX(item, state.stage));
  }
  if (landings.length === 0) return turkey.x;
  const spots = [turkey.x - 140, turkey.x - 70, turkey.x, turkey.x + 70, turkey.x + 140];
  let bestSpot = turkey.x;
  let bestRoom = -1;
  for (const spot of spots) {
    const clamped = Math.min(TURKEY.maxX - turkey.width, Math.max(TURKEY.minX, spot));
    const centre = clamped + turkey.width / 2;
    let room = Infinity;
    for (const landing of landings) room = Math.min(room, Math.abs(centre - landing));
    if (room > bestRoom) {
      bestRoom = room;
      bestSpot = clamped;
    }
  }
  return bestSpot;
}

/** A haystack the turkey is touching, or null. */
function touchingHaystack(state) {
  const turkey = state.turkey;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active || item.kind !== KIND_HAYSTACK || item.used) continue;
    if (item.x < turkey.x + turkey.width && item.x + item.width > turkey.x) return item;
  }
  return null;
}

/** The autopilot's one frame of input for the state it sees. */
function autopilot(state) {
  const turkey = state.turkey;
  const controls = { direction: 0, jump: false, dash: false, hide: false, crouch: false };
  if (turkey.hidden) {
    // Stay tucked until the farmer has lost the trail, then pop out and run.
    controls.crouch = turkey.hiddenTime < 2;
    return controls;
  }
  const centre = turkey.x + turkey.width / 2;
  // 1. Step aside from a falling blade, toward the spot the knives land farthest from.
  if (fallingKnife(state) !== null) {
    const spot = safestSpot(state);
    if (spot > turkey.x + 10) controls.direction = 1;
    else if (spot < turkey.x - 10) controls.direction = -1;
  }
  // 2. Jump the next obstacle when it is close — even while dodging a knife: an oven
  // in the way is a sure hit, a knife only a possible one.
  const obstacle = nextJumpable(state);
  if (obstacle !== null && turkey.onGround && obstacle.x - (turkey.x + turkey.width) < 180) {
    controls.jump = true;
  }
  if (state.farmerGap < 4 && touchingHaystack(state) !== null) {
    controls.hide = true;
    controls.crouch = true;
    return controls;
  }
  // 3. Only chase corn or drift back to the middle when nothing is close: never run into an oven.
  if (controls.direction === 0) {
    const near = obstacle !== null && obstacle.x - (turkey.x + turkey.width) < 320;
    let corn = null;
    for (let index = 0; index < state.corn.length; index += 1) {
      const item = state.corn[index];
      if (item.active && (corn === null || item.x < corn.x)) corn = item;
    }
    if (corn !== null && !near) {
      if (corn.x > centre + 40) controls.direction = 1;
      else if (corn.x < centre - 40) controls.direction = -1;
    } else if (!near) {
      if (centre < 290) controls.direction = 1;
      else if (centre > 350) controls.direction = -1;
    }
  }
  return controls;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { direction: 0, jump: false, dash: false, hide: false, crouch: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = LIMIT_SECONDS / STEP;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & EVENT_ESCAPED) break;
    if (events & EVENT_OVER) break;
    if (name === 'play' && world.state.elapsed >= PLAY_SECONDS) break;
    if (name === 'kitchen' && world.state.distance >= KITCHEN_METRES) break;
  }
  const state = world.state;
  const over = state.lives === 0 || state.farmerGap <= 0;
  const screen = state.escaped ? SCREEN_ESCAPED : over ? SCREEN_OVER : SCREEN_PLAY;
  return { screen, best: state.score };
}
