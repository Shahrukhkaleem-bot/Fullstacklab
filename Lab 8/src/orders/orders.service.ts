import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Order, StoreService } from '../data/store.service';
import { CartService } from '../cart/cart.service';
import { ProductsService } from '../products/products.service';

@Injectable()
export class OrdersService {
  constructor(
    private readonly store: StoreService,
    private readonly cart: CartService,
    private readonly products: ProductsService
  ) {}

  list() {
    return this.store.orders;
  }

  findOne(id: string) {
    const order = this.store.orders.find((o) => o.id === id);
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  checkout(body: { shipName?: string; address?: string; city?: string }) {
    const errors: string[] = [];
    if (!body.shipName || body.shipName.trim().length < 3) errors.push('shipName is required');
    if (!body.address || body.address.trim().length < 5) errors.push('address is required');
    if (!body.city || body.city.trim().length < 2) errors.push('city is required');
    if (errors.length) throw new BadRequestException(errors);

    const cart = this.cart.view();
    if (!cart.items.length) throw new BadRequestException('Your cart is empty');

    // reduce stock only after every line has been checked
    cart.items.forEach((i) => {
      const p = this.products.findOne(i.productId);
      if (i.qty > p.stock) throw new BadRequestException(`Only ${p.stock} of "${p.name}" left in stock`);
    });
    cart.items.forEach((i) => { this.products.findOne(i.productId).stock -= i.qty; });

    const order: Order = {
      id: this.store.newOrderId(),
      items: cart.items.map(({ productId, name, price, qty }) => ({ productId, name, price, qty })),
      total: cart.subtotal,
      status: 'pending',
      shipName: body.shipName!,
      address: body.address!,
      city: body.city!,
      createdAt: new Date().toISOString()
    };
    this.store.orders.push(order);
    this.cart.clear();
    return order;
  }

  cancel(id: string) {
    const order = this.findOne(id);
    if (order.status !== 'pending') throw new BadRequestException(`A ${order.status} order cannot be cancelled`);
    order.status = 'cancelled';
    order.items.forEach((i) => {
      const p = this.store.products.find((x) => x.id === i.productId);
      if (p) p.stock += i.qty;
    });
    return order;
  }
}
