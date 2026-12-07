// Module thanh toán: nhạy cảm, chỉ chủ module được sửa
export function charge(orderId: string, amount: number): boolean {
  if (amount <= 0) return false;
  console.log(`charge ${orderId}: ${amount}`);
  return true;
}
