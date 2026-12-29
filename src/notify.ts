import { LocalNotifications } from "@capacitor/local-notifications";

const MINUTE_MS = 60_000;

export async function scheduleNotification(minutes: number): Promise<string> {
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== "granted") return `通知の許可がありません（${display}）`;

  const at = new Date(Date.now() + minutes * MINUTE_MS);
  await LocalNotifications.schedule({
    notifications: [
      {
        id: minutes,
        title: "Native Trial",
        body: `予定の時刻: ${at.toLocaleTimeString("ja-JP")}`,
        // 指定しないと無音になる。この名前の音は入れていないので、iOS の標準の通知音が鳴る
        sound: "default",
        schedule: { at },
      },
    ],
  });
  return `通知を予約: ${at.toLocaleTimeString("ja-JP")}`;
}

export async function cancelNotifications(): Promise<string> {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: notifications.map(({ id }) => ({ id })),
    });
  }
  return `通知を ${notifications.length} 件消しました`;
}
