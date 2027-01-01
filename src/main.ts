import {
  cancelAlarms,
  listAlarms,
  scheduleAlarm,
  scheduleExactAlarm,
  WIDGET_TEST_ID,
} from "./alarm";
import {
  checkSocket,
  refreshToken,
  showUser,
  signInWithGoogle,
  signOut,
} from "./auth";
import { playHaptic, type HapticName } from "./haptics";
import { cancelNotifications, scheduleNotification } from "./notify";
import { setupPullView } from "./pullView";
import { showPushToken } from "./push";
import {
  probeLimit,
  scheduleAfterExpiry,
  scheduleAutoQuiet,
  scheduleSeries,
  showAlarms,
  showEvents,
} from "./series";
import { showRecords, writeRecords } from "./storage";

const LONG_WAIT_MINUTES = 180;

async function haptic(name: HapticName): Promise<string> {
  await playHaptic(name);
  return `触覚: ${name}`;
}

const actions: Record<string, () => Promise<string>> = {
  "alarm-1": () => scheduleAlarm(1),
  "alarm-180": () => scheduleAlarm(LONG_WAIT_MINUTES),
  "exact-90": () => scheduleExactAlarm(90),
  "exact-1500": () => scheduleExactAlarm(1500),
  "exact-widget": () => scheduleExactAlarm(600, WIDGET_TEST_ID),
  "alarm-list": listAlarms,
  "alarm-cancel": cancelAlarms,
  "series-start": scheduleSeries,
  "auto-quiet": scheduleAutoQuiet,
  "series-events": showEvents,
  "series-list": showAlarms,
  "limit-probe": probeLimit,
  "expiry-8d": scheduleAfterExpiry,
  "records-write": writeRecords,
  "records-show": showRecords,
  "notify-1": () => scheduleNotification(1),
  "notify-180": () => scheduleNotification(LONG_WAIT_MINUTES),
  "notify-cancel": cancelNotifications,
  "push-token": showPushToken,
  "auth-sign-in": signInWithGoogle,
  "auth-user": showUser,
  "auth-socket": checkSocket,
  "auth-refresh": refreshToken,
  "auth-sign-out": signOut,
  "haptic-light": () => haptic("light"),
  "haptic-medium": () => haptic("medium"),
  "haptic-heavy": () => haptic("heavy"),
  "haptic-selection": () => haptic("selection"),
  "haptic-success": () => haptic("success"),
  "haptic-warning": () => haptic("warning"),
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

setupPullView(log, describeError);
