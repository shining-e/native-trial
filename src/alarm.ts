import { Alarm } from "@capawesome/capacitor-alarm";

const MINUTE_MS = 60_000;

/** プラグインは時・分しか受け取れないので、必ず先の時刻になるよう次の分へ切り上げる。 */
export function alarmTime(now: Date, minutes: number): Date {
  const target = new Date(now.getTime() + minutes * MINUTE_MS);
  if (target.getSeconds() > 0 || target.getMilliseconds() > 0) {
    target.setMinutes(target.getMinutes() + 1, 0, 0);
  }
  return target;
}

export async function scheduleAlarm(minutes: number): Promise<string> {
  const { isAvailable } = await Alarm.isAvailable();
  if (!isAvailable) return "AlarmKit が使えない端末です";

  const { alarms } = await Alarm.requestPermissions();
  if (alarms !== "granted") return `アラームの許可がありません（${alarms}）`;

  const at = alarmTime(new Date(), minutes);
  await Alarm.createAlarm({
    hour: at.getHours(),
    minute: at.getMinutes(),
    label: "Native Trial",
  });
  return `アラームを予約: ${at.toLocaleTimeString("ja-JP")}`;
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
