import { test } from "node:test";
import assert from "node:assert/strict";
import { bindLoginButton } from "../../src/modules/auth/login-button.ts";

function fakeButton() {
  let click: () => void | Promise<void> = () => {};
  return {
    disabled: false,
    addEventListener(_type: "click", listener: () => void | Promise<void>) {
      click = listener;
    },
    press: () => click(),
  };
}

test("bấm nút thì gọi onLogin và khóa nút trong lúc chờ", async () => {
  const button = fakeButton();
  let calls = 0;
  let release: () => void = () => {};
  bindLoginButton(button, () => {
    calls++;
    return new Promise<void>((resolve) => (release = resolve));
  });

  button.press();
  assert.equal(calls, 1);
  assert.equal(button.disabled, true);

  button.press();
  assert.equal(calls, 1, "bấm lần hai khi đang chờ thì bị bỏ qua");

  release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(button.disabled, false);
});

test("onLogin lỗi thì nút vẫn được mở lại", async () => {
  const button = fakeButton();
  bindLoginButton(button, async () => {
    throw new Error("login failed");
  });
  await assert.rejects(button.press(), /login failed/);
  assert.equal(button.disabled, false);
});
