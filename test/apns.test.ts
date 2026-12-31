import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";
import { buildPush, createJwt } from "../tools/apns.mjs";

const NOW = Date.UTC(2026, 11, 29, 13, 0, 0, 250);

test("静かに届き、拡張が動く形の通知になる", () => {
  const { headers, payload } = buildPush({ now: NOW, seconds: [90] });

  assert.equal(headers["apns-push-type"], "alert");
  assert.equal(headers["apns-collapse-id"], "alarm-sync");
  assert.equal(payload.aps["interruption-level"], "passive");
  assert.equal(payload.aps["mutable-content"], 1);
  assert.equal("sound" in payload.aps, false);
});

test("時刻はちょうどの秒に切り上げる", () => {
  const { payload } = buildPush({ now: NOW, seconds: [90] });

  assert.equal(payload.sync.alarms[0].at, Date.UTC(2026, 11, 29, 13, 1, 31));
});

test("別の時刻で送り直しても、同じ番号のアラームは id が変わらない", () => {
  const before = buildPush({ now: NOW, seconds: [90, 300] });
  const after = buildPush({ now: NOW + 5000, seconds: [120, 300] });

  const ids = ({ payload }: typeof before) =>
    payload.sync.alarms.map(({ id }: { id: string }) => id);
  assert.deepEqual(ids(before), ids(after));
  assert.equal(new Set(ids(before)).size, 2);
});

test("アラームがなければ、空の一覧を送る（すべて取り消す）", () => {
  const { payload } = buildPush({ now: NOW, seconds: [] });

  assert.deepEqual(payload.sync, { sentAt: NOW, alarms: [], cancel: [] });
});

test("署名は鍵で確かめられる", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const key = privateKey.export({ type: "pkcs8", format: "pem" });

  const jwt = createJwt({ key, keyId: "KEY", teamId: "TEAM", now: NOW });

  const [header, claims, signature] = jwt.split(".");
  assert.equal(
    verify(
      "sha256",
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    ),
    true,
  );
});
