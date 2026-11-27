// The game's rules and state, with no drawing and no browser in it: the turkey, the farmer
// on its tail, the obstacles and corn of three stages, hiding in haystacks, the dash, the
// score, the lives and the escape. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (and play sounds) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import {
  CORN, ESCAPE_METRES, FARMER, FIELD, HIDE, KNIFE, LIVES, OBSTACLE, POOL_SIZE, PX_PER_METRE,
  STAGES, STEP, TURKEY,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_HAYBALE = 1;
export const KIND_CRATE = 2;
export const KIND_MUD = 3;
export const KIND_OVEN = 4;
export const KIND_PIN = 5;
export const KIND_HAYSTACK = 6;
export const KIND_KNIFE = 7;
export const KIND_CORN = 8;
export const KIND_GOLDEN = 9;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_HIDE = 16;
export const EVENT_STAGE = 32;
export const EVENT_SPOTTED = 64;
export const EVENT_SLOW = 128;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * The turkey's hitbox is smaller than its drawing (a forgiving box: 44 wide, 50 tall, centred
 * on the body), and an obstacle's is inset 6 px at the sides and 4 px at the top, so a jump
 * that looks clear is clear. Hiding uses the full body, so ducking into a haystack is easy.
 */
function turkeyHitbox(turkey) {
  return { x: turkey.x + 10, y: turkey.y + 8, width: 44, height: 50 };
}

function obstacleHitbox(item) {
  return { x: item.x + 6, y: item.y + 4, width: Math.max(4, item.width - 12), height: Math.max(4, item.height - 4) };
}

export function createWorld(random) {
  const groundTop = FIELD.groundY - TURKEY.height;
  const turkey = {
    x: TURKEY.x, y: groundTop, width: TURKEY.width, height: TURKEY.height,
    vy: 0, onGround: true, invulnerable: 0, hidden: false, hiddenTime: 0,
    dashTime: 0, dashMeter: 100, slowed: 0, runCycle: 0,
  };
  const obstacles = [];
  const corn = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, vy: 0, used: false });
    corn.push({ active: false, golden: false, x: 0, y: 0, size: CORN.size });
  }
  const state = {
    turkey, obstacles, corn,
    distance: 0, score: 0, cornPoints: 0, lives: LIVES, stage: 0,
    farmerGap: FARMER.startGap, farmerSearching: 0, farmerSpotted: false,
    elapsed: 0, obstacleTimer: 1.2, cornTimer: 0.8, knifeTimer: 1.6, escaped: false, over: false,
  };

  function reset() {
    turkey.y = groundTop;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.invulnerable = 0;
    turkey.hidden = false;
    turkey.hiddenTime = 0;
    turkey.dashTime = 0;
    turkey.dashMeter = 100;
    turkey.slowed = 0;
    turkey.runCycle = 0;
    for (const item of obstacles) item.active = false;
    for (const item of corn) item.active = false;
    state.distance = 0;
    state.score = 0;
    state.cornPoints = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.farmerGap = FARMER.startGap;
    state.farmerSearching = 0;
    state.farmerSpotted = false;
    state.elapsed = 0;
    state.obstacleTimer = 1.2;
    state.cornTimer = 0.8;
    state.knifeTimer = 1.6;
    state.escaped = false;
    state.over = false;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) {
      if (!obstacles[index].active) return obstacles[index];
    }
    return null;
  }

  function freeCorn() {
    for (let index = 0; index < corn.length; index += 1) {
      if (!corn[index].active) return corn[index];
    }
    return null;
  }

  function obstacleSize(kind) {
    switch (kind) {
      case KIND_FENCE: return { width: 34, height: 46 };
      case KIND_HAYBALE: return { width: 56, height: 44 };
      case KIND_CRATE: return { width: 52, height: 52 };
      case KIND_MUD: return { width: 96, height: 12 };
      case KIND_OVEN: return { width: 98, height: 80 };
      case KIND_PIN: return { width: 46, height: 22 };
      case KIND_HAYSTACK: return { width: 88, height: 66 };
      default: return { width: 34, height: 40 };
    }
  }

  function pickObstacleKind() {
    const roll = random();
    if (state.stage === 2) {
      if (roll < 0.3) return KIND_OVEN;
      if (roll < 0.6) return KIND_PIN;
      if (roll < 0.8) return KIND_CRATE;
      return KIND_HAYSTACK;
    }
    if (state.stage === 1) {
      if (roll < 0.35) return KIND_CRATE;
      if (roll < 0.6) return KIND_FENCE;
      if (roll < 0.8) return KIND_HAYBALE;
      return KIND_HAYSTACK;
    }
    if (roll < 0.4) return KIND_FENCE;
    if (roll < 0.6) return KIND_HAYBALE;
    if (roll < 0.75) return KIND_MUD;
    if (roll < 0.9) return KIND_HAYSTACK;
    return KIND_CRATE;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return false;
    // Keep a fair gap between things to jump: never spawn on top of the last one, so a
    // jump always fits between two obstacles.
    for (let index = 0; index < obstacles.length; index += 1) {
      const other = obstacles[index];
      if (other.active && other.x > OBSTACLE.spawnX - OBSTACLE.minGap) return false;
    }
    const kind = pickObstacleKind();
    const size = obstacleSize(kind);
    item.active = true;
    item.kind = kind;
    item.width = size.width;
    item.height = size.height;
    item.x = OBSTACLE.spawnX + random() * 160;
    item.y = FIELD.groundY - size.height;
    item.vy = 0;
    item.used = false;
    return true;
  }

  function spawnKnife() {
    const item = freeObstacle();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.width;
    item.height = KNIFE.height;
    // It falls ahead of the turkey and scrolls with the world, so it lands about where the
    // turkey is running to: step aside to dodge it. Spawned far enough ahead that the fall
    // (about a second) gives the turkey time to move.
    item.x = turkey.x + 350 + random() * 150;
    item.y = -KNIFE.height;
    item.vy = KNIFE.fallSpeed + KNIFE.fallSpeedPerStage * state.stage + random() * 120;
    item.used = false;
  }

  function spawnCorn() {
    const item = freeCorn();
    if (item === null) return;
    const golden = random() < 0.14;
    item.active = true;
    item.golden = golden;
    item.size = CORN.size;
    item.x = OBSTACLE.spawnX + random() * 200;
    // Corn floats at beak height, or up where a jump earns it.
    item.y = random() < 0.55 ? FIELD.groundY - 70 : FIELD.groundY - 170;
  }

  function runSpeed() {
    let speed = TURKEY.runSpeed + TURKEY.speedPerStage * state.stage;
    if (turkey.dashTime > 0) speed *= TURKEY.dashSpeed;
    if (turkey.slowed > 0) speed *= 0.55;
    return speed;
  }

  function hitTurkey(events) {
    if (turkey.invulnerable > 0 || turkey.hidden) return events;
    turkey.invulnerable = TURKEY.invulnerable;
    state.lives -= 1;
    state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitCost);
    events |= EVENT_HIT;
    if (state.lives <= 0 || state.farmerGap <= 0) {
      events |= EVENT_OVER;
      state.over = true;
    }
    return events;
  }

  /**
   * One fixed step. `controls` carries the frame's input: direction -1/0/1, and one-shot
   * jump, dash and hide flags. With `harmless` set (the title screen's backdrop) things
   * scroll but nothing touches the turkey and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;

    const stage = state.distance < STAGES[0].to ? 0 : state.distance < STAGES[1].to ? 1 : 2;
    if (stage !== state.stage) {
      state.stage = stage;
      events |= EVENT_STAGE;
    }

    // Hiding: duck into a haystack while the farmer searches. Moving or jumping ends it.
    if (turkey.hidden) {
      turkey.hiddenTime += dt;
      state.farmerGap = Math.min(14, state.farmerGap + 1.5 * dt);
      if (state.farmerSearching > 0) state.farmerSearching = Math.max(0, state.farmerSearching - dt);
      if (turkey.hiddenTime >= HIDE.maxSeconds || controls.jump || controls.direction !== 0 || !controls.crouch) {
        turkey.hidden = false;
        turkey.hiddenTime = 0;
      }
    } else if (controls.hide && turkey.onGround && !harmless) {
      for (let index = 0; index < obstacles.length; index += 1) {
        const item = obstacles[index];
        if (item.active && item.kind === KIND_HAYSTACK && !item.used && overlaps(turkey, item)) {
          item.used = true;
          turkey.hidden = true;
          turkey.hiddenTime = 0;
          state.farmerSearching = 2.5;
          state.farmerGap = Math.min(14, state.farmerGap + FARMER.hideReward);
          events |= EVENT_HIDE;
          break;
        }
      }
    }

    // Jump and dash, only from the ground and only while not hidden.
    if (!turkey.hidden) {
      if (controls.jump && turkey.onGround) {
        turkey.vy = -TURKEY.jumpVelocity;
        turkey.onGround = false;
      }
      if (controls.dash && turkey.dashTime <= 0 && turkey.dashMeter >= TURKEY.dashCost) {
        turkey.dashTime = TURKEY.dashSeconds;
        turkey.dashMeter -= TURKEY.dashCost;
      }
    }

    const speed = turkey.hidden ? 0 : runSpeed();
    // The turkey runs left and right across the screen (to dodge knives and chase corn);
    // the world scrolls past it at the run speed.
    if (!turkey.hidden) {
      turkey.x = Math.min(TURKEY.maxX, Math.max(TURKEY.minX, turkey.x + controls.direction * TURKEY.moveSpeed * dt));
    }
    if (!turkey.hidden) {
      state.distance += (speed * dt) / PX_PER_METRE;
      turkey.runCycle += dt * speed * 0.02;
    }
    if (turkey.dashTime > 0) turkey.dashTime = Math.max(0, turkey.dashTime - dt);
    if (turkey.slowed > 0) turkey.slowed = Math.max(0, turkey.slowed - dt);
    turkey.dashMeter = Math.min(100, turkey.dashMeter + TURKEY.dashRefillPerSecond * dt);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

    // The farmer: clean running widens the gap, but he gains on you even while you run.
    if (!harmless && !turkey.hidden) {
      state.farmerGap = Math.min(14, state.farmerGap + (FARMER.widenPerSecond - FARMER.passiveGain) * dt);
      if (state.farmerGap <= FARMER.closeGap && !state.farmerSpotted) {
        state.farmerSpotted = true;
        events |= EVENT_SPOTTED;
      } else if (state.farmerGap > FARMER.closeGap + 1) {
        state.farmerSpotted = false;
      }
      if (state.farmerGap <= 0) {
        events |= EVENT_OVER;
        state.over = true;
      }
    }

    // Vertical physics for the turkey.
    if (!turkey.onGround) {
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= groundTop) {
        turkey.y = groundTop;
        turkey.vy = 0;
        turkey.onGround = true;
      }
    }

    // Spawning.
    if (!harmless) {
      state.obstacleTimer -= dt;
      if (state.obstacleTimer <= 0) {
        if (spawnObstacle()) {
          const interval = Math.max(OBSTACLE.minInterval, OBSTACLE.interval * OBSTACLE.intervalScale ** (state.elapsed / 12));
          state.obstacleTimer += interval;
        } else {
          state.obstacleTimer = 0.2; // Too close to the last one: try again shortly.
        }
      }
      state.cornTimer -= dt;
      if (state.cornTimer <= 0) {
        spawnCorn();
        state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
      }
      if (state.stage === 2) {
        state.knifeTimer -= dt;
        if (state.knifeTimer <= 0) {
          spawnKnife();
          const interval = Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.elapsed / 12));
          state.knifeTimer += interval;
        }
      }
    }

    // Move and resolve the obstacles.
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        // Knives fall at a steady speed and scroll with the world: fair and readable.
        item.x -= speed * dt;
        item.y += item.vy * dt;
        if (item.y > FIELD.groundY - 6) {
          item.y = FIELD.groundY - 6;
          item.vy = 0;
          item.used = true; // Stuck in the ground: it stays, harmless, then fades.
        }
        if (item.used) {
          item.x -= speed * dt;
          if (item.x < -80) item.active = false;
        }
      } else if (item.kind === KIND_PIN) {
        item.x -= (speed + 130) * dt; // Rolling pins roll toward you, faster than the scroll.
      } else {
        item.x -= speed * dt;
      }
      if (item.x < -160) {
        item.active = false;
        continue;
      }
      if (harmless || turkey.hidden) continue;
      if (item.kind === KIND_HAYSTACK) continue; // A hiding place, never a hazard.
      const body = turkeyHitbox(turkey);
      const box = obstacleHitbox(item);
      if (item.kind === KIND_MUD) {
        if (overlaps(body, box) && turkey.onGround && turkey.slowed === 0) {
          turkey.slowed = 1.5;
          state.farmerGap = Math.max(0, state.farmerGap - 0.5);
          events |= EVENT_SLOW;
        }
        continue;
      }
      if (item.kind === KIND_KNIFE && item.used) continue; // A stuck knife is scenery.
      if (overlaps(body, box)) {
        item.active = false;
        events = hitTurkey(events);
        if (events & EVENT_OVER) break;
      }
    }

    // Corn: pick it up for points (and dash for the golden kind).
    for (let index = 0; index < corn.length; index += 1) {
      const item = corn[index];
      if (!item.active) continue;
      item.x -= speed * dt;
      if (item.x < -60) {
        item.active = false;
        continue;
      }
      if (harmless || turkey.hidden) continue;
      const box = { x: item.x - item.size / 2, y: item.y - item.size / 2, width: item.size, height: item.size };
      if (overlaps(turkeyHitbox(turkey), box)) {
        item.active = false;
        const points = item.golden ? CORN.goldenPoints : CORN.points;
        state.cornPoints += points;
        if (item.golden) turkey.dashMeter = Math.min(100, turkey.dashMeter + CORN.goldenDash);
        events |= EVENT_CORN;
      }
    }

    state.score = Math.floor(state.distance) + state.cornPoints;
    if (!harmless && !state.escaped && state.distance >= ESCAPE_METRES) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
