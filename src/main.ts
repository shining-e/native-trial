import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { cancelAlarms, listAlarms, scheduleAlarm } from "./alarm";
import { cancelNotifications, scheduleNotification } from "./notify";

const LONG_WAIT_MINUTES = 180;

async function impact(style: ImpactStyle): Promise<string> {
  await Haptics.impact({ style });
  return `触覚: ${style}`;
}

async function selection(): Promise<string> {
  await Haptics.selectionStart();
  await Haptics.selectionChanged();
  await Haptics.selectionEnd();
  return "触覚: SELECTION";
}

async function result(type: NotificationType): Promise<string> {
  await Haptics.notification({ type });
  return `触覚: ${type}`;
}

const actions: Record<string, () => Promise<string>> = {
  "alarm-1": () => scheduleAlarm(1),
  "alarm-180": () => scheduleAlarm(LONG_WAIT_MINUTES),
  "alarm-list": listAlarms,
  "alarm-cancel": cancelAlarms,
  "notify-1": () => scheduleNotification(1),
  "notify-180": () => scheduleNotification(LONG_WAIT_MINUTES),
  "notify-cancel": cancelNotifications,
  "haptic-light": () => impact(ImpactStyle.Light),
  "haptic-medium": () => impact(ImpactStyle.Medium),
  "haptic-heavy": () => impact(ImpactStyle.Heavy),
  "haptic-selection": selection,
  "haptic-success": () => result(NotificationType.Success),
  "haptic-warning": () => result(NotificationType.Warning),
};

function log(message: string): void {
  const item = document.createElement("li");
  item.textContent = `${new Date().toLocaleTimeString("ja-JP")} ${message}`;
  document.querySelector("#log")?.prepend(item);
}

/** Mac がなく端末のログを覗けないので、失敗の中身はそのまま画面に出す。 */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const code = "code" in error && error.code ? `［${String(error.code)}］` : "";
  return `${code}${error.message}`;
}

for (const button of document.querySelectorAll<HTMLButtonElement>(
  "button[data-action]",
)) {
  const name = button.dataset.action ?? "";
  const run = actions[name];
  if (!run) throw new Error(`Unknown action: ${name}`);
  button.addEventListener("click", () => {
    run().then(log, (error: unknown) =>
      log(`失敗（${name}）: ${describeError(error)}`),
    );
  });
}
