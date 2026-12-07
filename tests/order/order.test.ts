import { OrderService } from '../../src/modules/order/order.service';

const svc = new OrderService();
const o = svc.create('A1', 100);
console.assert(svc.get('A1')?.id === o.id, 'order should exist');
