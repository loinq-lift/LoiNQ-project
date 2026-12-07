export function findUserByEmail(
  db: { query: (sql: string, params?: string[]) => unknown },
  email: string,
) {
  return db.query("SELECT id FROM users WHERE email = ?", [email]);
}
