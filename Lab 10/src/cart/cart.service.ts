import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';
import { CartItem } from './cart-item.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem) private readonly repo: Repository<CartItem>,
    private readonly products: ProductsService
  ) {}

  async view() {
    const lines = await this.repo.find({ order: { productId: 'ASC' } });
    const items = [];
    for (const line of lines) {
      const p = await this.products.findOne(line.productId);
      items.push({ productId: p.id, name: p.name, price: p.price, qty: line.qty, lineTotal: p.price * line.qty });
    }
    return { items, count: items.reduce((n, i) => n + i.qty, 0), subtotal: items.reduce((s, i) => s + i.lineTotal, 0) };
  }

  async add(productId: number, qty = 1) {
    const product = await this.products.findOne(productId);
    const line = await this.repo.findOneBy({ productId });
    const newQty = (line?.qty ?? 0) + qty;
    if (newQty > 10) throw new BadRequestException('You can add at most 10 of one item');
    if (newQty > product.stock) throw new BadRequestException(`Only ${product.stock} of "${product.name}" in stock`);
    await this.repo.save({ productId, qty: newQty });
    return this.view();
  }

  async setQty(productId: number, qty: number) {
    const line = await this.repo.findOneBy({ productId });
    if (!line) throw new NotFoundException('That product is not in the cart');
    const product = await this.products.findOne(productId);
    if (qty > product.stock) throw new BadRequestException(`Only ${product.stock} of "${product.name}" in stock`);
    line.qty = qty;
    await this.repo.save(line);
    return this.view();
  }

  async remove(productId: number) {
    const result = await this.repo.delete({ productId });
    if (!result.affected) throw new NotFoundException('That product is not in the cart');
    return this.view();
  }

  clear() {
    return this.repo.clear();
  }
}
