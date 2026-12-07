// File dùng chung: sửa ở đây ảnh hưởng nhiều module
export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
