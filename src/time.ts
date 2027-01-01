const SECOND_MS = 1_000;

/** ずれを目で比べやすいよう、ミリ秒を切り上げてちょうどの秒にする。 */
export function exactTime(now: Date, seconds: number): Date {
  const target = now.getTime() + seconds * SECOND_MS;
  return new Date(Math.ceil(target / SECOND_MS) * SECOND_MS);
}

/** 1 回目の時刻から、同じ間を空けた時刻の並び。 */
export function seriesTimes(
  now: Date,
  count: number,
  firstDelay: number,
  interval: number,
): number[] {
  return Array.from({ length: count }, (_, index) =>
    exactTime(now, firstDelay + interval * index).getTime(),
  );
}
