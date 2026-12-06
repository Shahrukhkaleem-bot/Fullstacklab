import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartService } from '../cart/cart.service';
import { ProductsService } from '../products/products.service';
import { Order, OrderItem } from './order.entity';

@Injectable()
export class OrdersService {
  private nextNo = 0;

  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    private readonly cart: CartService,
    private readonly products: ProductsService
  ) {}

  list() {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string) {
    const order = await this.repo.findOneBy({ id });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  async checkout(body: { shipName: string; address: string; city: string }) {
    const cart = await this.cart.view();
    if (!cart.items.length) throw new BadRequestException('Your cart is empty');

    // check every line first, then take the stock
    for (const i of cart.items) {
      const p = await this.products.findOne(i.productId);
      if (i.qty > p.stock) throw new BadRequestException(`Only ${p.stock} of "${p.name}" left in stock`);
    }
    for (const i of cart.items) await this.products.changeStock(i.productId, -i.qty);

    const order = this.repo.create({
      id: await this.newId(),
      status: 'pending',
      total: cart.subtotal,
      shipName: body.shipName,
      address: body.address,
      city: body.city,
      items: cart.items.map(({ productId, name, price, qty }) => Object.assign(new OrderItem(), { productId, name, price, qty }))
    });
    const saved = await this.repo.save(order);
    await this.cart.clear();
    return saved;
  }

  async cancel(id: string) {
    const order = await this.findOne(id);
    if (order.status !== 'pending') throw new BadRequestException(`A ${order.status} order cannot be cancelled`);
    order.status = 'cancelled';
    await this.repo.save(order);
    for (const i of order.items) {
      try { await this.products.changeStock(i.productId, i.qty); } catch { /* product was deleted */ }
    }
    return order;
  }

  // TN-1001, TN-1002 ... continues after a restart because it starts from the count in the database
  private async newId() {
    if (!this.nextNo) this.nextNo = 1001 + (await this.repo.count());
    return `TN-${this.nextNo++}`;
  }
}
