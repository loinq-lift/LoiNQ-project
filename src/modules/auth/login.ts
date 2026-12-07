export function findUserByEmail(
	db: { query: (sql: string, params?: string[]) => unknown },
	email: string,
) {
	const sql = 'SELECT * FROM users WHERE email = ?';
	return db.query('SELECT id FROM users WHERE email = ?', [email]);
} {
	const sql = 'SELECT * FROM users WHERE email = ?';
}
