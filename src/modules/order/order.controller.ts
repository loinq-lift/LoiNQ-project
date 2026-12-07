import { OrderService } from './order.service';

export class OrderController {
  constructor(private readonly service: OrderService) {}

  show(id: string) {
    return this.service.get(id) ?? { error: 'NOT_FOUND' };
  }
}
