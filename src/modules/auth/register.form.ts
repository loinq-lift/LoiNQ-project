export function validateRegister(form: { email: string; password: string }): string[] {
  const errors: string[] = [];
  if (form.password.length < 8) errors.push('Mật khẩu tối thiểu 8 ký tự');
  return errors;
}
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}
