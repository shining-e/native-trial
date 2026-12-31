import { PushNotifications } from "@capacitor/push-notifications";

function waitForToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const start = async () => {
      await PushNotifications.addListener("registration", ({ value }) =>
        resolve(value),
      );
      await PushNotifications.addListener("registrationError", ({ error }) =>
        reject(new Error(error)),
      );
      await PushNotifications.register();
    };
    start().catch(reject);
  });
}

/** 通知の宛先（デバイストークン）を取る。無料の Apple ID の署名では失敗する。 */
export async function showPushToken(): Promise<string> {
  const { receive } = await PushNotifications.requestPermissions();
  if (receive !== "granted") return `通知の許可がありません（${receive}）`;
  try {
    return `通知の宛先: ${await waitForToken()}`;
  } finally {
    await PushNotifications.removeAllListeners();
  }
}
