export interface LoginValues {
  email: string;
  password: string;
}

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;

/** Phần giao diện mà form cần: tách khỏi DOM để logic test được. */
export interface LoginFormView {
  getValues(): LoginValues;
  showErrors(errors: LoginErrors): void;
  setBusy(busy: boolean): void;
  onSubmit(handler: () => void | Promise<void>): void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin(values: LoginValues): LoginErrors {
  const errors: LoginErrors = {};
  const email = values.email.trim();
  if (!email) {
    errors.email = "Vui lòng nhập email";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Email không hợp lệ";
  }
  if (!values.password) {
    errors.password = "Vui lòng nhập mật khẩu";
  }
  return errors;
}

/**
 * Gắn hành vi cho form login: kiểm tra dữ liệu, rồi gọi `onLogin`.
 * Dữ liệu sai thì hiện lỗi và không gọi `onLogin`. Trong lúc `onLogin` chạy,
 * form bị khóa để không gửi trùng, và được mở lại kể cả khi `onLogin` ném lỗi.
 */
export function bindLoginForm(
  view: LoginFormView,
  onLogin: (values: LoginValues) => void | Promise<void>,
): void {
  let busy = false;
  view.onSubmit(async () => {
    if (busy) return;
    const values = view.getValues();
    const errors = validateLogin(values);
    view.showErrors(errors);
    if (Object.keys(errors).length > 0) return;

    busy = true;
    view.setBusy(true);
    try {
      await onLogin({ email: values.email.trim(), password: values.password });
    } finally {
      busy = false;
      view.setBusy(false);
    }
  });
}

/** Nối form HTML thật (`login-form.html`) vào `LoginFormView`. */
export function createLoginFormView(form: HTMLFormElement): LoginFormView {
  const field = (name: keyof LoginValues) =>
    form.elements.namedItem(name) as HTMLInputElement;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  return {
    getValues: () => ({
      email: field("email").value,
      password: field("password").value,
    }),
    showErrors(errors) {
      for (const name of ["email", "password"] as const) {
        const target = form.querySelector(`[data-error-for="${name}"]`);
        if (target) target.textContent = errors[name] ?? "";
      }
    },
    setBusy(busy) {
      if (submit) submit.disabled = busy;
    },
    onSubmit(handler) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        return handler();
      });
    },
  };
}
