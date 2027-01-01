import assert from "node:assert/strict";
import { test } from "node:test";
import { exactTime, seriesTimes } from "../src/time.ts";

test("同じ間を空けた時刻が、指定した回数だけ並ぶ", () => {
  const now = new Date("2027-01-01T12:00:00.000Z");
  const times = seriesTimes(now, 5, 60, 180);
  assert.deepEqual(
    times.map((at) => (at - now.getTime()) / 1000),
    [60, 240, 420, 600, 780],
  );
});

test("ミリ秒は次の秒へ切り上げる", () => {
  const now = new Date("2027-01-01T12:00:00.001Z");
  assert.equal(exactTime(now, 60).toISOString(), "2027-01-01T12:01:01.000Z");
});
