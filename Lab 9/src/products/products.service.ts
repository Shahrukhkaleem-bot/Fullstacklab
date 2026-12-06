import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Product, StoreService } from '../data/store.service';

@Injectable()
export class ProductsService {
  constructor(private readonly store: StoreService) {}

  findAll(filters: { q?: string; category?: string; maxPrice?: string; sort?: string }) {
    let list = [...this.store.products];
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter((p) => (p.name + p.description + p.category).toLowerCase().includes(q));
    }
    if (filters.category) list = list.filter((p) => p.category.toLowerCase() === filters.category!.toLowerCase());
    if (filters.maxPrice) list = list.filter((p) => p.price <= Number(filters.maxPrice));
    if (filters.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (filters.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (filters.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    return list.map((p) => this.withRating(p));
  }

  findOne(id: number) {
    const product = this.store.products.find((p) => p.id === id);
    if (!product) throw new NotFoundException(`Product with id ${id} not found`);
    return product;
  }

  details(id: number) {
    return this.withRating(this.findOne(id));
  }

  create(body: Partial<Product>) {
    this.validate(body, false);
    const product: Product = {
      id: this.store.newProductId(),
      name: body.name!,
      category: body.category!,
      description: body.description ?? '',
      price: body.price!,
      oldPrice: body.oldPrice ?? null,
      stock: body.stock!,
      badge: body.badge ?? null,
      icon: body.icon ?? null
    };
    this.store.products.push(product);
    return product;
  }

  update(id: number, body: Partial<Product>) {
    const product = this.findOne(id);
    this.validate(body, true);
    const { id: _ignored, ...changes } = body;
    return Object.assign(product, changes);
  }

  remove(id: number) {
    const product = this.findOne(id);
    this.store.products = this.store.products.filter((p) => p.id !== id);
    this.store.reviews = this.store.reviews.filter((r) => r.productId !== id);
    this.store.cart = this.store.cart.filter((c) => c.productId !== id);
    return product;
  }

  private withRating(p: Product) {
    const rs = this.store.reviews.filter((r) => r.productId === p.id);
    const rating = rs.length ? Math.round((rs.reduce((s, r) => s + r.rating, 0) / rs.length) * 10) / 10 : 0;
    return { ...p, inStock: p.stock > 0, rating, reviews: rs.length };
  }

  private validate(body: Partial<Product>, partial: boolean) {
    const errors: string[] = [];
    const need = (cond: boolean, msg: string, present: boolean) => {
      if (partial && !present) return;
      if (!cond) errors.push(msg);
    };
    need(typeof body.name === 'string' && body.name.trim().length >= 3, 'name must be at least 3 characters', body.name !== undefined);
    need(typeof body.category === 'string' && body.category.trim().length >= 2, 'category is required', body.category !== undefined);
    need(Number.isInteger(body.price) && body.price! > 0, 'price must be a positive integer', body.price !== undefined);
    need(Number.isInteger(body.stock) && body.stock! >= 0, 'stock must be an integer 0 or more', body.stock !== undefined);
    if (errors.length) throw new BadRequestException(errors);
  }
}
