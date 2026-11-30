import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How far from the middle of a bottle's neck a ring can land and still score. */
export const NECK_RADIUS = 12;
/** The aim sways side to side by up to this many pixels. */
export const SWAY = 40;
/** Radians per second of sway. */
export const SWAY_SPEED = 2.2;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const BOTTLES_PER_ROW = 5;
/** Back row first. Bottles further back are smaller and score more. */
const ROWS = [
  { y: 130, spacing: 110, scale: 0.7, points: 30 },
  { y: 210, spacing: 130, scale: 0.85, points: 20 },
  { y: 300, spacing: 150, scale: 1, points: 10 },
];

export interface Bottle {
  x: number;
  /** Where the neck's top is, which is where a ring has to land. */
  y: number;
  scale: number;
  points: number;
  ringed: boolean;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since it was thrown. */
  age: number;
}

export interface Miss {
  x: number;
  y: number;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  rings: Ring[];
  misses: Miss[];
  ringsLeft: number;
  score: number;
  /** Seconds since the round started; drives the sway. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: WIDTH / 2 + (i - (BOTTLES_PER_ROW - 1) / 2) * row.spacing,
      y: row.y,
      scale: row.scale,
      points: row.points,
      ringed: false,
    })),
  );
  return {
    bottles,
    rings: [],
    misses: [],
    ringsLeft: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the aim has swayed sideways at `time` seconds. */
export function swayAt(time: number): number {
  return SWAY * Math.sin(time * SWAY_SPEED);
}

/** The bottle a ring landing at (x, y) goes over, if any. Ringed bottles don't take another. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find(
    (bottle) => !bottle.ringed && Math.hypot(x - bottle.x, y - bottle.y) <= NECK_RADIUS,
  );
}

/** Throws one ring at the aim point, pushed sideways by the sway. Returns false if nothing was thrown. */
export function toss(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.ringsLeft === 0) return false;
  state.rings.push({
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + swayAt(state.time),
    toY: Math.min(aimY, THROWER.y - 1),
    age: 0,
  });
  state.ringsLeft -= 1;
  return true;
}

/** Where a ring is in the air, and how high above the ground it is. */
export function ringPosition(ring: Ring): { x: number; y: number; lift: number } {
  const t = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t,
    lift: Math.sin(t * Math.PI) * 80,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const flying: Ring[] = [];
  for (const ring of state.rings) {
    ring.age += dt;
    if (ring.age < FLIGHT_TIME) {
      flying.push(ring);
      continue;
    }
    const bottle = bottleAt(state, ring.toX, ring.toY);
    if (bottle) {
      bottle.ringed = true;
      state.score += bottle.points;
    } else {
      state.misses.push({ x: ring.toX, y: ring.toY, age: 0 });
    }
  }
  state.rings = flying;

  for (const miss of state.misses) miss.age += dt;
  state.misses = state.misses.filter((m) => m.age < 0.5);

  if (state.ringsLeft === 0 && state.rings.length === 0) state.phase = 'over';
}

function drawBottle(ctx: CanvasRenderingContext2D, bottle: Bottle) {
  const { colors } = theme;
  const s = bottle.scale;
  const neckWidth = 10 * s;
  const neckHeight = 22 * s;
  const bodyWidth = 30 * s;
  const bodyHeight = 50 * s;
  const top = bottle.y;

  ctx.fillStyle = colors.water;
  ctx.fillRect(bottle.x - neckWidth / 2, top, neckWidth, neckHeight);
  ctx.fillRect(bottle.x - bodyWidth / 2, top + neckHeight, bodyWidth, bodyHeight);
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(bottle.x - bodyWidth / 2, top + neckHeight + bodyHeight * 0.4, bodyWidth, 8 * s);

  if (bottle.ringed) drawRing(ctx, bottle.x, top + neckHeight * 0.6, s);
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.ellipse(x, y, 18 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // A shelf under each row of bottles.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(40, row.y + 72 * row.scale, WIDTH - 80, 8);
  }

  for (const bottle of state.bottles) drawBottle(ctx, bottle);

  ctx.strokeStyle = colors.danger;
  ctx.lineWidth = 2;
  for (const miss of state.misses) {
    ctx.globalAlpha = 1 - miss.age / 0.5;
    ctx.beginPath();
    ctx.ellipse(miss.x, miss.y, 18, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const ring of state.rings) {
    const { x, y, lift } = ringPosition(ring);
    drawRing(ctx, x, y - lift, 1);
  }

  // Where the next ring will land, sway included.
  if (state.phase === 'playing' && state.ringsLeft > 0) {
    const x = aim.x + swayAt(state.time);
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, aim.y);
    ctx.lineTo(x + 10, aim.y);
    ctx.moveTo(x, aim.y - 10);
    ctx.lineTo(x, aim.y + 10);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.ringsLeft}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        toss(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
