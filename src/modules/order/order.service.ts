export interface Order { id: string; status: 'NEW' | 'PAID' | 'CANCELLED'; total: number }

export class OrderService {
  private orders = new Map<string, Order>();

  create(id: string, total: number): Order {
    const order: Order = { id, status: 'NEW', total };
    this.orders.set(id, order);
    return order;
  }

  get(id: string): Order | undefined {
    return this.orders.get(id);
  }
}
