import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  SWAY,
  SWAY_SPEED,
  THROWER,
  bottleAt,
  createState,
  step,
  swayAt,
  toss,
  type RingTossState,
} from './game';

/** Lands one ring at (x, y), straight away. */
function landAt(state: RingTossState, x: number, y: number) {
  state.rings.push({ fromX: x, fromY: y, toX: x, toY: y, age: FLIGHT_TIME });
  step(state, 0);
}

describe('ring toss', () => {
  it('starts with every ring and no score', () => {
    const state = createState();
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
    expect(state.bottles.every((b) => !b.ringed)).toBe(true);
  });

  it('uses one ring per toss', () => {
    const state = createState();
    expect(toss(state, 400, 200)).toBe(true);
    expect(state.ringsLeft).toBe(RINGS_PER_ROUND - 1);
    expect(state.rings).toHaveLength(1);
  });

  it('cannot toss once the rings run out', () => {
    const state = createState();
    state.ringsLeft = 0;
    expect(toss(state, 400, 200)).toBe(false);
    expect(state.rings).toHaveLength(0);
  });

  it('never throws a ring behind the thrower', () => {
    const state = createState();
    toss(state, 400, THROWER.y + 100);
    expect(state.rings[0].toY).toBeLessThan(THROWER.y);
  });

  it('pushes the ring sideways by the sway at the moment of the toss', () => {
    const state = createState();
    state.time = Math.PI / 2 / SWAY_SPEED;
    toss(state, 400, 200);
    expect(state.rings[0].toX).toBeCloseTo(400 + SWAY);
  });

  it('keeps the sway within its limit', () => {
    for (let t = 0; t < 10; t += 0.1) {
      expect(Math.abs(swayAt(t))).toBeLessThanOrEqual(SWAY);
    }
  });

  it('scores a ring that lands on a bottle neck and keeps it on the bottle', () => {
    const state = createState();
    const bottle = state.bottles[0];
    landAt(state, bottle.x + NECK_RADIUS - 1, bottle.y);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(true);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    landAt(state, 5, 460);
    expect(state.score).toBe(0);
    expect(state.misses).toHaveLength(1);
  });

  it('does not score a second ring on a bottle that already has one', () => {
    const state = createState();
    const bottle = state.bottles[0];
    landAt(state, bottle.x, bottle.y);
    landAt(state, bottle.x, bottle.y);
    expect(state.score).toBe(bottle.points);
    expect(bottleAt(state, bottle.x, bottle.y)).toBeUndefined();
  });

  it('scores bottles further back higher', () => {
    const state = createState();
    const back = state.bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = state.bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBe(30);
    expect(front.points).toBe(10);
  });

  it('only scores a ring once it lands', () => {
    const state = createState();
    const bottle = state.bottles[0];
    state.rings.push({ fromX: 400, fromY: 470, toX: bottle.x, toY: bottle.y, age: 0 });
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(bottle.points);
  });

  it('ends the round when the rings run out and the last ring has landed', () => {
    const state = createState();
    state.ringsLeft = 0;
    state.rings.push({ fromX: 400, fromY: 470, toX: 5, toY: 460, age: 0 });
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });
});
