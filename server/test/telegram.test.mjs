import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { validateInitData } from "../telegram.js";

const TOKEN = "123456:TEST-TOKEN";

function signInitData(fields, token = TOKEN) {
  const params = new URLSearchParams(fields);
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const hash = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

const user = { id: 777, first_name: "Ali", last_name: "Valiyev", username: "ali" };

test("valid initData is accepted and returns the user", () => {
  const initData = signInitData({
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: "AAH",
    user: JSON.stringify(user),
  });
  const result = validateInitData(initData, TOKEN);
  assert.ok(result);
  assert.equal(result.id, 777);
  assert.equal(result.name, "Ali Valiyev");
});

test("tampered initData or wrong token is rejected", () => {
  const initData = signInitData({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify(user),
  });
  assert.equal(validateInitData(initData, "999:OTHER"), null);
  assert.equal(validateInitData(initData.replace("Ali", "Hacker"), TOKEN), null);
  assert.equal(validateInitData("", TOKEN), null);
  assert.equal(validateInitData(initData, ""), null);
});

test("stale auth_date is rejected", () => {
  const old = Math.floor(Date.now() / 1000) - 8 * 24 * 60 * 60;
  const initData = signInitData({ auth_date: String(old), user: JSON.stringify(user) });
  assert.equal(validateInitData(initData, TOKEN), null);
});
