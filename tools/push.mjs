// 使い方（最後に送った一覧だけが残る。--in を付けなければ、すべて取り消す）
//   node tools/push.mjs <宛先> --in 90            90 秒後に鳴らす
//   node tools/push.mjs <宛先> --in 90 --in 300   2 つ鳴らす
//   node tools/push.mjs <宛先> --cancel <id>      id を指定して消す
//   --level active で普通の通知、--dry-run で送らずに中身だけ見る
// 環境変数: APNS_KEY_PATH・APNS_KEY_ID・APNS_TEAM_ID、TestFlight なら APNS_HOST=api.push.apple.com
import { readFileSync } from "node:fs";
import { connect } from "node:http2";
import { parseArgs } from "node:util";
import { buildPush, createJwt } from "./apns.mjs";

const TIMEOUT_MS = 15_000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    in: { type: "string", multiple: true, default: [] },
    cancel: { type: "string", multiple: true, default: [] },
    level: { type: "string", default: "passive" },
    "dry-run": { type: "boolean", default: false },
  },
});

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`環境変数 ${name} がありません`);
  return value;
}

function send(host, headers, body) {
  return new Promise((resolve, reject) => {
    const client = connect(`https://${host}`);
    const fail = (error) => {
      client.destroy();
      reject(error);
    };
    client.on("error", fail);
    const request = client.request(headers);
    let status = 0;
    let text = "";
    request.setEncoding("utf8");
    request.setTimeout(TIMEOUT_MS, () => fail(new Error("時間切れ")));
    request.on("error", fail);
    request.on("response", (response) => (status = response[":status"]));
    request.on("data", (chunk) => (text += chunk));
    request.on("end", () => {
      client.close();
      resolve({ status, text });
    });
    request.end(body);
  });
}

const [token] = positionals;
if (!token) throw new Error("通知の宛先を指定してください");
const seconds = values.in.map(Number);
if (seconds.some((value) => !(value > 0))) {
  throw new Error("--in には 0 より大きい秒数を指定してください");
}

const now = Date.now();
const { headers, payload } = buildPush({
  now,
  seconds,
  cancel: values.cancel,
  level: values.level,
});
console.log(payload.sync.alarms.map(({ label }) => label).join("\n") || "すべて取り消す");

if (values["dry-run"]) {
  console.log(JSON.stringify({ headers, payload }, null, 2));
} else {
  const jwt = createJwt({
    key: readFileSync(requireEnv("APNS_KEY_PATH"), "utf8"),
    keyId: requireEnv("APNS_KEY_ID"),
    teamId: requireEnv("APNS_TEAM_ID"),
    now,
  });
  const host = process.env.APNS_HOST ?? "api.sandbox.push.apple.com";
  const { status, text } = await send(
    host,
    {
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${jwt}`,
      ...headers,
    },
    JSON.stringify(payload),
  );
  console.log(`APNs の返事: ${status} ${text}`);
  if (status !== 200) process.exitCode = 1;
}
