export interface LoginButtonLike {
  disabled: boolean;
  addEventListener(type: "click", listener: () => void | Promise<void>): void;
}

/**
 * Gắn hành vi cho nút login: bấm thì gọi `onLogin`.
 * Nút bị khóa trong lúc `onLogin` chạy để không bấm trùng, và được mở lại
 * kể cả khi `onLogin` ném lỗi.
 */
export function bindLoginButton(
  button: LoginButtonLike,
  onLogin: () => void | Promise<void>,
): void {
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      await onLogin();
    } finally {
      button.disabled = false;
    }
  });
}
