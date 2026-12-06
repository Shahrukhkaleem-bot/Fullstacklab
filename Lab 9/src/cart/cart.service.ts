import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { StoreService } from '../data/store.service';
import { ProductsService } from '../products/products.service';

@Injectable()
export class CartService {
  constructor(private readonly store: StoreService, private readonly products: ProductsService) {}

  view() {
    const items = this.store.cart.map((line) => {
      const p = this.products.findOne(line.productId);
      return { productId: p.id, name: p.name, price: p.price, qty: line.qty, lineTotal: p.price * line.qty };
    });
    return { items, count: items.reduce((n, i) => n + i.qty, 0), subtotal: items.reduce((s, i) => s + i.lineTotal, 0) };
  }

  add(productId: number, qty = 1) {
    if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty < 1) {
      throw new BadRequestException('productId and qty must be positive integers');
    }
    const product = this.products.findOne(productId);
    const line = this.store.cart.find((l) => l.productId === productId);
    const newQty = (line?.qty ?? 0) + qty;
    if (newQty > product.stock) throw new BadRequestException(`Only ${product.stock} of "${product.name}" in stock`);
    if (line) line.qty = newQty;
    else this.store.cart.push({ productId, qty });
    return this.view();
  }

  setQty(productId: number, qty: number) {
    const line = this.store.cart.find((l) => l.productId === productId);
    if (!line) throw new NotFoundException('That product is not in the cart');
    if (!Number.isInteger(qty) || qty < 1) throw new BadRequestException('qty must be a positive integer');
    const product = this.products.findOne(productId);
    if (qty > product.stock) throw new BadRequestException(`Only ${product.stock} of "${product.name}" in stock`);
    line.qty = qty;
    return this.view();
  }

  remove(productId: number) {
    if (!this.store.cart.some((l) => l.productId === productId)) throw new NotFoundException('That product is not in the cart');
    this.store.cart = this.store.cart.filter((l) => l.productId !== productId);
    return this.view();
  }

  clear() {
    this.store.cart = [];
  }
}
