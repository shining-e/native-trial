import { registerPlugin } from "@capacitor/core";
import { Alarm } from "@capawesome/capacitor-alarm";
import { findBlocker, scheduleAt } from "./alarm";
import { exactTime, seriesTimes } from "./time";

interface SeriesAlarmPlugin {
  schedule(options: { times: number[]; alternate?: boolean }): Promise<void>;
  list(): Promise<{ alarms: { at?: number; state: string }[] }>;
  events(): Promise<{ events: string[] }>;
}

/** アプリのターゲットに置いたプラグイン（ios/App/App/SeriesAlarm.swift）。 */
const SeriesAlarm = registerPlugin<SeriesAlarmPlugin>("SeriesAlarm");

const SERIES_COUNT = 5;
const FIRST_DELAY_SECONDS = 60;
const INTERVAL_SECONDS = 180;
const DAY_SECONDS = 86_400;
/** 上限が無いときに止める数。 */
const PROBE_MAX = 500;
/** 試験の途中で鳴らないよう、遠い先に入れる。 */
const PROBE_START_DAYS = 30;

const formatDateTime = (ms: number): string =>
  new Date(ms).toLocaleString("ja-JP");

export async function scheduleSeries(): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const times = seriesTimes(
    new Date(),
    SERIES_COUNT,
    FIRST_DELAY_SECONDS,
    INTERVAL_SECONDS,
  );
  await SeriesAlarm.schedule({ times });
  const clock = times.map((at) => new Date(at).toLocaleTimeString("ja-JP"));
  return `3 分おきに ${SERIES_COUNT} 回: ${clock.join("、")}`;
}

/** 1 分鳴る → 2 分無音 → 1 分鳴る → 無音。アプリが閉じていても音が止まるかを見る。 */
export async function scheduleAutoQuiet(): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const now = new Date();
  const times = [60, 120, 240, 300].map((seconds) =>
    exactTime(now, seconds).getTime(),
  );
  await SeriesAlarm.schedule({ times, alternate: true });
  const clock = times.map(
    (at, index) =>
      `${new Date(at).toLocaleTimeString("ja-JP")} ${index % 2 === 0 ? "鳴る" : "無音"}`,
  );
  return `自動で止まるか: ${clock.join("、")}`;
}

export async function showEvents(): Promise<string> {
  const { events } = await SeriesAlarm.events();
  return events.length === 0
    ? "押した記録: なし"
    : `押した記録: ${[...events].reverse().join(" ／ ")}`;
}

export async function showAlarms(): Promise<string> {
  const { alarms } = await SeriesAlarm.list();
  if (alarms.length === 0) return "予約（日付つき）: なし";
  const items = alarms.map(
    ({ at, state }) =>
      `${at === undefined ? "時・分の予約" : formatDateTime(at)}（${state}）`,
  );
  return `予約（日付つき）${alarms.length} 件: ${items.join("、")}`;
}

/** 何件まで予約できるかを数え、入れた分だけを消す。 */
export async function probeLimit(): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const before = (await SeriesAlarm.list()).alarms.length;
  const start = exactTime(new Date(), PROBE_START_DAYS * DAY_SECONDS).getTime();
  const ids: string[] = [];
  let reason = `${PROBE_MAX} 件で打ち切り（上限に届かず）`;
  try {
    while (ids.length < PROBE_MAX) {
      ids.push(await scheduleAt(new Date(start + ids.length * 60_000)));
    }
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }
  const results = await Promise.allSettled(
    ids.map((id) => Alarm.cancelAlarm({ id })),
  );
  const failed = results.filter(({ status }) => status === "rejected").length;
  const after = (await SeriesAlarm.list()).alarms.length;
  return `上限: 前からの ${before} 件＋${ids.length} 件まで入った。理由: ${reason}。消せなかった物 ${failed} 件・今の予約 ${after} 件`;
}

/** 無料の署名が切れる 7 日を過ぎてから鳴るかを見る。 */
export async function scheduleAfterExpiry(): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const at = exactTime(new Date(), 8 * DAY_SECONDS);
  await scheduleAt(at);
  return `8 日後に予約: ${formatDateTime(at.getTime())}`;
}
