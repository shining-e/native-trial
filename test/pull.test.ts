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
function cuesOf(moves: number[]): PullCue[] {
  let state = IDLE_PULL;
  return moves.flatMap((dx) => {
    const next = pullStateOf(dx);
    const cue = pullCueOf(state, next);
    state = next;
    return cue === undefined ? [] : [cue];
  });
}

test("ゆっくり右へ引くと、刻みが 2 回出てから決まる", () => {
  assert.deepEqual(cuesOf([4, 8, 12, 16, 20, 24, 40, 80]), [
    "tick",
    "tick",
    "arm",
  ]);
});

test("左へ引いても同じ", () => {
  assert.deepEqual(cuesOf([-8, -16, -24]), ["tick", "tick", "arm"]);
});

test("一気に引くと、刻みを飛ばして決まる手応えだけが出る", () => {
  assert.deepEqual(cuesOf([60]), ["arm"]);
});

test("決まる位置から戻すと戻った手応えが出て、引き直すとまた決まる", () => {
  assert.deepEqual(cuesOf([30, 20, 30]), ["arm", "disarm", "arm"]);
});

test("右で決まってから左の決まる位置へ飛ぶと、もう一度決まる", () => {
  assert.deepEqual(cuesOf([30, -30]), ["arm", "arm"]);
});

test("長押しの前: 右へ大きく引けば始まり、縦や左に動けばスクロールに任せる", () => {
  assert.equal(holdStepOf(48, 10), "start");
  assert.equal(holdStepOf(30, 5), "wait");
  assert.equal(holdStepOf(2, 3), "wait");
  assert.equal(holdStepOf(0, 12), "cancel");
  assert.equal(holdStepOf(-12, 0), "cancel");
});

test("伸びは上限を越えず、左は負になる", () => {
  assert.equal(stretchOf(0), 0);
  assert.ok(stretchOf(1000) <= 88);
  assert.ok(stretchOf(-50) < 0);
});
