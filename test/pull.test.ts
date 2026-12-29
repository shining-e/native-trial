import assert from "node:assert/strict";
import { test } from "node:test";
import {
  holdStepOf,
  IDLE_PULL,
  pullCueOf,
  pullStateOf,
  stretchOf,
  type PullCue,
} from "../src/pull.ts";

/** 指の動きを順に渡し、出た手応えを並べる */
function cuesOf(moves: [number, number][], tickPx = 12): PullCue[] {
  let state = IDLE_PULL;
  return moves.flatMap(([dx, dy]) => {
    const next = pullStateOf(dx, dy, tickPx);
    const cue = pullCueOf(state, next);
    state = next;
    return cue === undefined ? [] : [cue];
  });
}

const DIRECTIONS: [string, number, number][] = [
  ["上", 0, -1],
  ["下", 0, 1],
  ["左", -1, 0],
  ["右", 1, 0],
];

for (const [name, ux, uy] of DIRECTIONS) {
  test(`${name}へ引いて戻すと、決まる位置の先でも、戻りでも刻む`, () => {
    const distances = [12, 24, 36, 48, 36, 30, 20, 10];
    assert.deepEqual(cuesOf(distances.map((d) => [ux * d, uy * d])), [
      "tick",
      "arm",
      "tick",
      "tick",
      "tick",
      "tick",
      "disarm",
      "tick",
    ]);
  });
}

test("一気に引くと、決まる手応えだけが出る", () => {
  assert.deepEqual(cuesOf([[60, 0]]), ["arm"]);
});

test("引いたまま別の向きへ回すと、もう一度決まる", () => {
  assert.deepEqual(
    cuesOf([
      [30, 0],
      [30, -35],
    ]),
    ["arm", "arm"],
  );
});

test("間隔を細かくすると、同じ動きで刻みが増える", () => {
  const moves = Array.from({ length: 80 }, (_, i): [number, number] => [i, 0]);
  const ticks = (px: number) =>
    cuesOf(moves, px).filter((cue) => cue === "tick").length;
  assert.ok(ticks(8) > ticks(12));
  assert.ok(ticks(12) > ticks(16));
});

test("伸びが止まった先では刻まない", () => {
  assert.deepEqual(
    cuesOf([
      [96, 0],
      [150, 0],
      [300, 0],
    ]),
    ["arm"],
  );
});

test("長押しの前: 右へ大きく引けば始まり、縦や左に動けばスクロールに任せる", () => {
  assert.equal(holdStepOf(48, 10), "start");
  assert.equal(holdStepOf(30, 5), "wait");
  assert.equal(holdStepOf(2, 3), "wait");
  assert.equal(holdStepOf(0, 12), "cancel");
  assert.equal(holdStepOf(-12, 0), "cancel");
});

test("伸びは指の向きのまま、上限を越えない", () => {
  assert.deepEqual(stretchOf(0, 0), { x: 0, y: 0 });
  const { x, y } = stretchOf(0, -1000);
  assert.equal(Math.abs(x), 0);
  assert.ok(y < 0 && y >= -88);
});
