import { registerPlugin } from "@capacitor/core";
import { Alarm } from "@capawesome/capacitor-alarm";
import { exactTime } from "./time";

interface ExactAlarmPlugin {
  /** id を渡すと、同じ id の前の予約を消してから入れる。 */
  schedule(options: {
    at: number;
    label: string;
    id?: string;
  }): Promise<{ id: string }>;
}

/** ウィジェット（ios/App/AlarmWidget）が、一覧に見えなくても消せるかを試す予約の id。 */
export const WIDGET_TEST_ID = "00000000-0000-4000-9000-000000000001";

/** 自作のプラグイン（plugins/exact-alarm）。日時を秒まで指定できる。 */
const ExactAlarm = registerPlugin<ExactAlarmPlugin>("ExactAlarm");

const LABEL = "Native Trial";
const MINUTE_MS = 60_000;

/** プラグインは時・分しか受け取れないので、必ず先の時刻になるよう次の分へ切り上げる。 */
export function alarmTime(now: Date, minutes: number): Date {
  const target = new Date(now.getTime() + minutes * MINUTE_MS);
  if (target.getSeconds() > 0 || target.getMilliseconds() > 0) {
    target.setMinutes(target.getMinutes() + 1, 0, 0);
  }
  return target;
}

/** 予約できない理由。予約できるなら null。 */
export async function findBlocker(): Promise<string | null> {
  const { isAvailable } = await Alarm.isAvailable();
  if (!isAvailable) return "AlarmKit が使えない端末です";

  const { alarms } = await Alarm.requestPermissions();
  return alarms === "granted"
    ? null
    : `アラームの許可がありません（${alarms}）`;
}

/** 許可は呼ぶ側が先に取る。 */
export async function scheduleAt(at: Date): Promise<string> {
  const label = `${LABEL} ${at.toLocaleString("ja-JP")}`;
  return (await ExactAlarm.schedule({ at: at.getTime(), label })).id;
}

export async function scheduleAlarm(minutes: number): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const at = alarmTime(new Date(), minutes);
  await Alarm.createAlarm({
    hour: at.getHours(),
    minute: at.getMinutes(),
    label: LABEL,
  });
  return `アラームを予約: ${at.toLocaleTimeString("ja-JP")}`;
}

export async function scheduleExactAlarm(
  seconds: number,
  fixedId?: string,
): Promise<string> {
  const blocker = await findBlocker();
  if (blocker) return blocker;

  const at = exactTime(new Date(), seconds);
  const time = at.toLocaleTimeString("ja-JP");
  const { id } = await ExactAlarm.schedule({
    at: at.getTime(),
    label: `${LABEL} ${time}`,
    id: fixedId,
  });
  return `秒まで指定して予約: ${time}（id: ${id}）`;
}

export async function listAlarms(): Promise<string> {
  const { alarms } = await Alarm.getAlarms();
  if (alarms.length === 0) return "アラームの予約: なし";
  const times = alarms.map(
    ({ hour, minute }) =>
      `${hour ?? "?"}:${String(minute ?? "?").padStart(2, "0")}`,
  );
  return `アラームの予約: ${times.join("、")}`;
}

export async function cancelAlarms(): Promise<string> {
  const { alarms } = await Alarm.getAlarms();
  await Promise.all(alarms.map(({ id }) => Alarm.cancelAlarm({ id })));
  return `アラームを ${alarms.length} 件消しました`;
}
