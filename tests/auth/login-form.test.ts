import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bindLoginForm,
  validateLogin,
  type LoginErrors,
  type LoginValues,
} from "../../src/modules/auth/login-form.ts";

function fakeView(initial: LoginValues) {
  let submit: () => void | Promise<void> = () => {};
  const view = {
    values: initial,
    errors: {} as LoginErrors,
    busy: false,
    getValues: () => view.values,
    showErrors: (errors: LoginErrors) => {
      view.errors = errors;
    },
    setBusy: (busy: boolean) => {
      view.busy = busy;
    },
    onSubmit: (handler: () => void | Promise<void>) => {
      submit = handler;
    },
    press: () => submit(),
  };
  return view;
}

test("validateLogin: dữ liệu hợp lệ thì không có lỗi", () => {
  assert.deepEqual(validateLogin({ email: "a@b.vn", password: "x" }), {});
});

test("validateLogin: email rỗng, sai định dạng và mật khẩu rỗng", () => {
  assert.equal(
    validateLogin({ email: "  ", password: "x" }).email,
    "Vui lòng nhập email",
  );
  assert.equal(
    validateLogin({ email: "abc", password: "x" }).email,
    "Email không hợp lệ",
  );
  assert.equal(
    validateLogin({ email: "a@b", password: "x" }).email,
    "Email không hợp lệ",
  );
  assert.equal(
    validateLogin({ email: "a@b.vn", password: "" }).password,
    "Vui lòng nhập mật khẩu",
  );
});

test("dữ liệu sai thì hiện lỗi và không gọi onLogin", async () => {
  const view = fakeView({ email: "abc", password: "" });
  let calls = 0;
  bindLoginForm(view, () => {
    calls++;
  });

  await view.press();

  assert.equal(calls, 0);
  assert.equal(view.errors.email, "Email không hợp lệ");
  assert.equal(view.errors.password, "Vui lòng nhập mật khẩu");
  assert.equal(view.busy, false);
});

test("dữ liệu đúng thì gọi onLogin với email đã cắt khoảng trắng và xóa lỗi cũ", async () => {
  const view = fakeView({ email: "abc", password: "" });
  const received: LoginValues[] = [];
  bindLoginForm(view, (values) => {
    received.push(values);
  });

  await view.press();
  view.values = { email: "  a@b.vn  ", password: "secret" };
  await view.press();

  assert.deepEqual(received, [{ email: "a@b.vn", password: "secret" }]);
  assert.deepEqual(view.errors, {});
});

test("khóa form trong lúc chờ và bỏ qua lần gửi trùng", async () => {
  const view = fakeView({ email: "a@b.vn", password: "secret" });
  let calls = 0;
  let release: () => void = () => {};
  bindLoginForm(view, () => {
    calls++;
    return new Promise<void>((resolve) => (release = resolve));
  });

  const first = view.press();
  assert.equal(view.busy, true);
  await view.press();
  assert.equal(calls, 1, "gửi lần hai khi đang chờ thì bị bỏ qua");

  release();
  await first;
  assert.equal(view.busy, false);
});

test("onLogin lỗi thì form vẫn được mở lại", async () => {
  const view = fakeView({ email: "a@b.vn", password: "secret" });
  bindLoginForm(view, async () => {
    throw new Error("login failed");
  });

  await assert.rejects(view.press(), /login failed/);
  assert.equal(view.busy, false);
});
