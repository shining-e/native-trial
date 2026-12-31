import { sign } from "node:crypto";

const TOPIC = "io.github.shininge.nativetrial";
const COLLAPSE_ID = "alarm-sync";

/** 何番目のアラームかで id を決める。同じ番号を別の時刻で送り直すと「変更」になる。 */
export function alarmId(index) {
  return `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
}

/** 静かに届き、一覧で 1 件にまとまる通知を組み立てる。 */
export function buildPush({ now, seconds, cancel = [], level = "passive" }) {
  const alarms = seconds.map((after, index) => {
    const at = Math.ceil((now + after * 1000) / 1000) * 1000;
    const time = new Date(at).toLocaleTimeString("ja-JP");
    return { id: alarmId(index), at, label: `Push ${time}` };
  });
  return {
    headers: {
      "apns-topic": TOPIC,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "apns-collapse-id": COLLAPSE_ID,
    },
    payload: {
      aps: {
        alert: { title: "Native Trial", body: "拡張が動かなかった" },
        "mutable-content": 1,
        "interruption-level": level,
      },
      sync: { sentAt: now, alarms, cancel },
    },
  };
}

/** APNs の鍵（.p8）で署名したトークンを作る。 */
export function createJwt({ key, keyId, teamId, now }) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "ES256", kid: keyId });
  const claims = encode({ iss: teamId, iat: Math.floor(now / 1000) });
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  return `${header}.${claims}.${signature.toString("base64url")}`;
}
