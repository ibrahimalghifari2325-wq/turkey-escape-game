// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// shapes with a warm autumn palette (a turkey, a farmer with a pitchfork, fences, haystacks,
// an oven, falling knives), canvas text for the HUD and the panels. Text that holds a number
// is rebuilt only when the number changes, so a frame allocates nothing.

import {
  ESCAPE_METRES, FARMER, FIELD, FONT, LIVES, PALETTE, STAGES, TURKEY,
} from './config.js';
import {
  KIND_CORN, KIND_CRATE, KIND_FENCE, KIND_GOLDEN, KIND_HAYBALE, KIND_HAYSTACK,
  KIND_KNIFE, KIND_MUD, KIND_OVEN, KIND_PIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 660, top: 140, line: 34, bottom: 72 };
const HEART_SIZE = 24;
const HEART_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.textAlign = align;
    // A dark outline first, so light text still reads on pale skies and kitchen walls.
    context.lineWidth = Math.max(3, size / 6);
    context.lineJoin = 'round';
    context.strokeStyle = 'rgba(46, 28, 8, 0.85)';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  /** The sky and the far scenery for a stage; `scroll` is the distance in pixels, for parallax. */
  function drawBackdrop(stage, scroll) {
    const top = stage === 1 ? PALETTE.barnSkyTop : stage === 2 ? PALETTE.kitchenSkyTop : PALETTE.skyTop;
    const bottom = stage === 1 ? PALETTE.barnSkyBottom : stage === 2 ? PALETTE.kitchenSkyBottom : PALETTE.skyBottom;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    if (stage === 0) {
      // Morning sun and rolling hills, a red barn far away.
      context.fillStyle = PALETTE.sun;
      context.beginPath();
      context.arc(1120, 110, 52, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.hillFar;
      context.beginPath();
      context.moveTo(0, 520);
      for (let x = 0; x <= FIELD.width; x += 80) {
        context.lineTo(x, 500 + Math.sin((x + scroll * 0.2) * 0.004) * 26);
      }
      context.lineTo(FIELD.width, FIELD.height);
      context.lineTo(0, FIELD.height);
      context.closePath();
      context.fill();
      // The barn you are running from.
      const barnX = 980 - ((scroll * 0.3) % 1600);
      context.fillStyle = '#a83c2a';
      context.fillRect(barnX, 400, 150, 120);
      context.fillStyle = '#7a2a1e';
      context.beginPath();
      context.moveTo(barnX - 12, 400);
      context.lineTo(barnX + 75, 340);
      context.lineTo(barnX + 162, 400);
      context.closePath();
      context.fill();
      context.fillStyle = '#fff6e0';
      context.fillRect(barnX + 60, 450, 30, 30);
    } else if (stage === 1) {
      // Barn beams and hanging tools.
      context.fillStyle = PALETTE.barnBeam;
      for (let x = 40; x < FIELD.width; x += 220) {
        context.fillRect(x - ((scroll * 0.5) % 220), 0, 26, FIELD.height);
      }
      context.fillStyle = PALETTE.barnWall;
      context.fillRect(0, 0, FIELD.width, 60);
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.arc(180, 120, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.fillRect(880, 96, 60, 18);
    } else {
      // Kitchen window, cabinets and a checkered wall.
      context.fillStyle = '#fff6e0';
      context.fillRect(90, 70, 220, 180);
      context.fillStyle = '#bfe3f2';
      context.fillRect(104, 84, 192, 152);
      context.fillStyle = PALETTE.sun;
      context.beginPath();
      context.arc(150, 130, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.kitchenWall;
      for (let x = 420; x < FIELD.width; x += 150) {
        context.fillRect(x, 60, 130, 90);
        context.strokeStyle = '#7d5a30';
        context.lineWidth = 3;
        context.strokeRect(x + 3, 63, 124, 84);
        context.fillStyle = '#7d5a30';
        context.fillRect(x + 58, 128, 14, 6);
        context.fillStyle = PALETTE.kitchenWall;
      }
      context.fillStyle = PALETTE.kitchenTileA;
      for (let x = 0; x < FIELD.width; x += 64) {
        for (let y = 300; y < 460; y += 64) {
          if (((x + y) / 64) % 2 === 0) context.fillRect(x, y, 64, 64);
        }
      }
    }
  }

  function drawGround(stage, scroll) {
    if (stage === 0) {
      context.fillStyle = PALETTE.ground;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.dirt;
      context.fillRect(0, FIELD.groundY, FIELD.width, 10);
      // Fence posts scrolling past, and tufts of grass.
      context.fillStyle = PALETTE.fence;
      for (let x = 60 - (scroll % 160); x < FIELD.width; x += 160) {
        context.fillRect(x, FIELD.groundY - 44, 10, 44);
        context.fillRect(x - 20, FIELD.groundY - 34, 60, 8);
      }
      context.fillStyle = PALETTE.grass;
      for (let x = 30 - (scroll % 90); x < FIELD.width; x += 90) {
        context.fillRect(x, FIELD.groundY + 26, 26, 6);
      }
    } else if (stage === 1) {
      context.fillStyle = PALETTE.barnGround;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.barnBeam;
      for (let x = 0; x < FIELD.width; x += 120) {
        context.fillRect(x - (scroll % 120), FIELD.groundY, 4, FIELD.height - FIELD.groundY);
      }
    } else {
      context.fillStyle = PALETTE.kitchenGround;
      context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
      for (let x = 0; x < FIELD.width; x += 80) {
        context.fillStyle = (Math.floor(x / 80) + Math.floor(scroll / 80)) % 2 === 0 ? PALETTE.kitchenTileA : PALETTE.kitchenTileB;
        context.fillRect(x - (scroll % 80), FIELD.groundY, 80, FIELD.height - FIELD.groundY);
      }
    }
  }

  /** The turkey: a flat brown body under a fan of three tail colours, a small head, a red wattle. */
  function drawTurkey(player, cycle) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const legSwing = Math.sin(cycle) * 10;
    // Legs, scrambling.
    context.fillStyle = PALETTE.beak;
    context.fillRect(cx - 12, base - 8, 5, 10 + (player.onGround ? legSwing * 0.4 : 0));
    context.fillRect(cx + 8, base - 8, 5, 10 - (player.onGround ? legSwing * 0.4 : 0));
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.arc(cx, base - 12, player.width * (0.66 - index * 0.13), Math.PI, 0);
      context.fill();
    }
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 14, player.width * 0.34, player.height * 0.72, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping a little when airborne.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 6, base - 18, 16, 10, player.onGround ? -0.3 : -0.9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(cx + 14, base - 52, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 24, base - 54);
    context.lineTo(cx + 36, base - 50);
    context.lineTo(cx + 24, base - 46);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.fillRect(cx + 20, base - 44, 6, 12);
    context.fillStyle = '#241708';
    context.beginPath();
    context.arc(cx + 18, base - 55, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  /** The farmer, running behind the turkey with his pitchfork, or searching with a "?". */
  function drawFarmer(x, searching, cycle) {
    if (x < -90) return;
    const base = FIELD.groundY;
    const legSwing = Math.sin(cycle) * 12;
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x - 16, base - 62, 32, 40);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x - 18, base - 92, 36, 34);
    // Legs.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x - 14, base - 24, 10, 24 + (searching ? 0 : legSwing * 0.3));
    context.fillRect(x + 4, base - 24, 10, 24 - (searching ? 0 : legSwing * 0.3));
    // Head, beard and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x, base - 104, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.arc(x, base - 94, 10, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x - 16, base - 116, 32, 6);
    context.fillRect(x - 10, base - 128, 20, 12);
    // Pitchfork, held high.
    context.strokeStyle = PALETTE.pitchfork;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x + 20, base - 60);
    context.lineTo(x + 30, base - 150);
    context.stroke();
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 24, base - 150);
    context.lineTo(x + 36, base - 150);
    context.moveTo(x + 30, base - 150);
    context.lineTo(x + 30, base - 132);
    context.stroke();
    if (searching) {
      text('?', x + 34, base - 150, 44, PALETTE.text, 'left');
      text('...', x - 30, base - 150, 28, PALETTE.muted, 'left');
    }
  }

  function drawObstacle(item, stage) {
    if (item.kind === KIND_FENCE) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(item.x, item.y + 8, item.width, item.height - 8);
      context.fillRect(item.x - 6, item.y, item.width + 12, 8);
      context.fillRect(item.x - 6, item.y + 22, item.width + 12, 8);
    } else if (item.kind === KIND_HAYBALE) {
      context.fillStyle = PALETTE.hay;
      roundRect(item.x, item.y, item.width, item.height, 12);
      context.fill();
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 6, 0, Math.PI * 2);
      context.stroke();
    } else if (item.kind === KIND_CRATE) {
      context.fillStyle = PALETTE.crate;
      context.fillRect(item.x, item.y, item.width, item.height);
      context.strokeStyle = PALETTE.barnBeam;
      context.lineWidth = 3;
      context.strokeRect(item.x + 3, item.y + 3, item.width - 6, item.height - 6);
      context.beginPath();
      context.moveTo(item.x, item.y);
      context.lineTo(item.x + item.width, item.y + item.height);
      context.moveTo(item.x + item.width, item.y);
      context.lineTo(item.x, item.y + item.height);
      context.stroke();
    } else if (item.kind === KIND_MUD) {
      context.fillStyle = PALETTE.mud;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2 + 4, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#6b4a22';
      context.beginPath();
      context.ellipse(item.x + item.width / 3, item.y + 2, 12, 4, 0, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_OVEN) {
      // A big oven, its door glowing: jump it, never touch it.
      context.fillStyle = PALETTE.oven;
      roundRect(item.x, item.y, item.width, item.height, 8);
      context.fill();
      context.fillStyle = PALETTE.ovenGlow;
      roundRect(item.x + 14, item.y + 26, item.width - 28, 34, 6);
      context.fill();
      context.fillStyle = '#ffd98a';
      context.fillRect(item.x + 20, item.y + 32, item.width - 40, 6);
      context.fillStyle = PALETTE.knife;
      context.fillRect(item.x + 8, item.y + 8, item.width - 16, 8);
      text('HOT', item.x + item.width / 2, item.y - 8, 20, PALETTE.danger, 'center');
    } else if (item.kind === KIND_PIN) {
      context.fillStyle = PALETTE.rollingPin;
      roundRect(item.x, item.y + 4, item.width, item.height - 4, 10);
      context.fill();
      context.fillStyle = PALETTE.barnBeam;
      context.fillRect(item.x - 8, item.y + 8, 10, 6);
      context.fillRect(item.x + item.width - 2, item.y + 8, 10, 6);
    } else if (item.kind === KIND_HAYSTACK) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.moveTo(item.x, item.y + item.height);
      context.quadraticCurveTo(item.x + item.width / 2, item.y - 18, item.x + item.width, item.y + item.height);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.moveTo(item.x + 14 + i * 26, item.y + item.height - 8);
        context.lineTo(item.x + 20 + i * 26, item.y + 18);
        context.stroke();
      }
      if (!item.used) text('HIDE ↓', item.x + item.width / 2, item.y - 10, 18, PALETTE.text, 'center');
    } else if (item.kind === KIND_KNIFE) {
      if (!item.used) {
        // A shadow on the ground marks where it will land: step aside.
        context.fillStyle = 'rgba(36, 23, 8, 0.45)';
        context.beginPath();
        context.ellipse(item.x + item.width / 2, FIELD.groundY + 4, 22, 6, 0, 0, Math.PI * 2);
        context.fill();
        text('!', item.x + item.width / 2, FIELD.groundY - 14, 26, PALETTE.danger, 'center');
      }
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, item.height * 0.35);
      context.fillStyle = PALETTE.knife;
      context.beginPath();
      context.moveTo(item.x, item.y + item.height * 0.35);
      context.lineTo(item.x + item.width, item.y + item.height * 0.35);
      context.lineTo(item.x + item.width / 2, item.y + item.height);
      context.closePath();
      context.fill();
    }
  }

  function drawCornItem(item) {
    const cx = item.x;
    const cy = item.y;
    context.fillStyle = item.golden ? PALETTE.goldenCorn : PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 10, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9a13a';
    for (let i = -1; i <= 1; i += 1) {
      context.fillRect(cx + i * 5 - 1, cy - 12, 2, 24);
    }
    context.fillStyle = '#4a7a2a';
    context.beginPath();
    context.moveTo(cx, cy - 16);
    context.lineTo(cx - 8, cy - 28);
    context.lineTo(cx + 2, cy - 18);
    context.closePath();
    context.fill();
    if (item.golden) {
      context.fillStyle = '#fff3c4';
      context.beginPath();
      context.arc(cx, cy, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawField(state) {
    const stage = state.stage;
    const scroll = state.distance * 25;
    drawBackdrop(stage, scroll);
    drawGround(stage, scroll);

    for (let index = 0; index < state.corn.length; index += 1) {
      const item = state.corn[index];
      if (item.active) drawCornItem(item);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (item.active) drawObstacle(item, stage);
    }

    const player = state.turkey;
    // The farmer runs behind, at a screen distance set by the gap in metres.
    const farmerX = player.x - state.farmerGap * FARMER.pxPerMetre - 40;
    drawFarmer(farmerX, state.farmerSearching > 0, player.runCycle);
    if (player.hidden) {
      // Tucked in a haystack: only tail feathers peek out.
      context.fillStyle = PALETTE.tail[1];
      context.beginPath();
      context.arc(player.x + player.width / 2, player.y + player.height - 6, 14, Math.PI, 0);
      context.fill();
      text('shhh…', player.x + player.width / 2, player.y - 12, 22, PALETTE.text, 'center');
    } else if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, player.runCycle);
    }
    if (state.farmerSpotted && !player.hidden) {
      text('!', player.x + player.width / 2, player.y - 26, 40, PALETTE.danger, 'center');
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score, top left.
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    text('ESCAPE', FIELD.width / 2, 14, 18, PALETTE.muted, 'center');
    // Stage + distance progress, top centre.
    const progress = Math.min(1, state.distance / ESCAPE_METRES);
    const barWidth = 420;
    const barX = FIELD.width / 2 - barWidth / 2;
    context.fillStyle = '#3a2a18';
    roundRect(barX, 40, barWidth, 16, 8);
    context.fill();
    context.fillStyle = PALETTE.corn;
    roundRect(barX, 40, barWidth * progress, 16, 8);
    context.fill();
    // Stage markers on the bar.
    for (let index = 1; index < STAGES.length; index += 1) {
      const markerX = barX + (STAGES[index].from / ESCAPE_METRES) * barWidth;
      context.fillStyle = PALETTE.text;
      context.fillRect(markerX - 1, 38, 2, 20);
    }
    text(distanceLabel(Math.floor(state.distance)), FIELD.width / 2, 62, 20, PALETTE.text, 'center');
    // Lives, top right, as hearts.
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('Lives', firstHeart - 12, 18, 28, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstHeart + life * (HEART_SIZE + HEART_GAP);
      const y = 22;
      context.fillStyle = life < state.lives ? PALETTE.heart : PALETTE.heartEmpty;
      context.beginPath();
      context.arc(x + 6, y + 7, 7, 0, Math.PI * 2);
      context.arc(x + 18, y + 7, 7, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(x, y + 8);
      context.lineTo(x + 12, y + 24);
      context.lineTo(x + 24, y + 8);
      context.closePath();
      context.fill();
    }
    // Dash meter + farmer gap, bottom left.
    text('DASH  [Shift]', 24, FIELD.height - 52, 18, PALETTE.muted, 'left');
    context.fillStyle = '#3a2a18';
    roundRect(24, FIELD.height - 28, 160, 12, 6);
    context.fill();
    context.fillStyle = PALETTE.dash;
    roundRect(24, FIELD.height - 28, 160 * (state.turkey.dashMeter / 100), 12, 6);
    context.fill();
    text('FARMER', 210, FIELD.height - 52, 18, state.farmerGap <= FARMER.closeGap ? PALETTE.danger : PALETTE.muted, 'left');
    context.fillStyle = '#3a2a18';
    roundRect(210, FIELD.height - 28, 160, 12, 6);
    context.fill();
    context.fillStyle = state.farmerGap <= FARMER.closeGap ? PALETTE.danger : PALETTE.safe;
    roundRect(210, FIELD.height - 28, 160 * Math.min(1, state.farmerGap / 14), 12, 6);
    context.fill();
    // Stage name, bottom right.
    text(STAGES[state.stage].name, FIELD.width - 24, FIELD.height - 46, 22, PALETTE.text, 'right');
  }

  /** A panel with a title, wrapped lines and a prompt; lines wrap to the panel width. */
  function drawPanel(title, lines, prompt) {
    const maxWidth = PANEL.width - 56;
    context.font = `21px ${FONT}`;
    const wrapped = [];
    for (const line of lines) {
      if (line === '') { wrapped.push(''); continue; }
      let current = '';
      for (const word of line.split(' ')) {
        const next = current === '' ? word : `${current} ${word}`;
        if (context.measureText(next).width > maxWidth && current !== '') {
          wrapped.push(current);
          current = word;
        } else {
          current = next;
        }
      }
      wrapped.push(current);
    }
    const height = PANEL.top + wrapped.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center');
    for (let index = 0; index < wrapped.length; index += 1) {
      text(wrapped[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming. The farmer wants dinner.',
    'Outrun him from the farmyard to the kitchen — and out the door.',
    'Jump fences and ovens with Space. Dash with Shift. Hide in haystacks with ↓.',
    'Corn is points. Golden corn refills your dash. Three hits and you are dinner.',
    '',
  ];
  const PAUSED_LINES = ['The farmer will wait for you. He is patient. You should not be.'];
  const OVER_LINES = ['', '', 'The farmer is already preheating the oven.'];
  const ESCAPED_LINES = ['', '', 'The farmer is still looking in the haystacks.'];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('TURKEY ESCAPE', TITLE_LINES, 'Press Space or click to run');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('CAUGHT FOR DINNER!', OVER_LINES, 'Press Space or click to run again');
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[0] = finalLabel(state.score);
      ESCAPED_LINES[1] = bestLabel(best);
      drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
