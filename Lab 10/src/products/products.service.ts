import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem } from '../cart/cart-item.entity';
import { Review } from '../reviews/review.entity';
import { Product } from './product.entity';

const P = (name: string, category: string, description: string, price: number, oldPrice: number | null, stock: number, badge: string | null, icon: string) =>
  ({ name, category, description, price, oldPrice, stock, badge, icon });

const SEED = [
  P('Wireless Earbuds Pro', 'Audio', 'Active noise cancellation and 30-hour battery.', 7999, 9999, 25, 'Sale', 'bi-earbuds'),
  P('Smart Watch X2', 'Wearables', 'AMOLED display, heart-rate tracking and GPS.', 14999, null, 12, 'New', 'bi-smartwatch'),
  P('Mechanical Keyboard', 'Accessories', 'Hot-swappable switches and RGB backlight.', 11499, null, 18, null, 'bi-keyboard'),
  P('Gaming Mouse', 'Accessories', '26,000 DPI sensor, 6 programmable buttons.', 4499, null, 40, null, 'bi-mouse'),
  P('Bluetooth Speaker', 'Audio', '360 degree sound and waterproof IP67 body.', 6499, null, 20, null, 'bi-speaker'),
  P('Laptop Backpack', 'Bags', 'Fits 15.6 inch laptops, USB charging port.', 3999, 4999, 30, 'Sale', 'bi-backpack'),
  P('Power Bank 20000mAh', 'Accessories', '22.5 W fast charging, USB-C in/out.', 5499, null, 35, null, 'bi-battery-charging'),
  P('Noise-Cancelling Headphones', 'Audio', 'Over-ear adaptive ANC, 35-hour battery.', 18999, null, 8, 'Best seller', 'bi-headphones')
];

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    @InjectRepository(Product) private readonly repo: Repository<Product>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(CartItem) private readonly cart: Repository<CartItem>
  ) {}

  // first start on an empty database: insert the TechNest catalogue
  async onModuleInit() {
    if ((await this.repo.count()) > 0) return;
    const saved = await this.repo.save(SEED.map((p) => this.repo.create(p)));
    await this.reviews.save([
      this.reviews.create({ productId: saved[0].id, name: 'Hamza A.', rating: 5, text: 'Bass is amazing for the price.' }),
      this.reviews.create({ productId: saved[1].id, name: 'Usman R.', rating: 5, text: 'Battery lasts more than a week.' }),
      this.reviews.create({ productId: saved[2].id, name: 'Bilal N.', rating: 5, text: 'Typing on this feels so good.' })
    ]);
  }

  async findAll(f: { q?: string; category?: string; maxPrice?: string; sort?: string }) {
    const qb = this.repo.createQueryBuilder('p');
    if (f.q) qb.andWhere('(p.name ILIKE :q OR p.description ILIKE :q OR p.category ILIKE :q)', { q: `%${f.q}%` });
    if (f.category) qb.andWhere('LOWER(p.category) = LOWER(:c)', { c: f.category });
    if (f.maxPrice && !isNaN(Number(f.maxPrice))) qb.andWhere('p.price <= :max', { max: Number(f.maxPrice) });
    if (f.sort === 'price-asc') qb.orderBy('p.price', 'ASC');
    else if (f.sort === 'price-desc') qb.orderBy('p.price', 'DESC');
    else if (f.sort === 'name') qb.orderBy('p.name', 'ASC');
    else qb.orderBy('p.id', 'ASC');
    return Promise.all((await qb.getMany()).map((p) => this.withRating(p)));
  }

  async findOne(id: number) {
    const product = await this.repo.findOneBy({ id });
    if (!product) throw new NotFoundException(`Product with id ${id} not found`);
    return product;
  }

  async details(id: number) {
    return this.withRating(await this.findOne(id));
  }

  create(body: Partial<Product>) {
    return this.repo.save(this.repo.create({ description: '', oldPrice: null, badge: null, icon: null, ...body }));
  }

  async update(id: number, body: Partial<Product>) {
    const product = await this.findOne(id);
    delete (body as any).id;
    return this.repo.save(Object.assign(product, body));
  }

  async remove(id: number) {
    const product = await this.findOne(id);
    await this.reviews.delete({ productId: id });
    await this.cart.delete({ productId: id });
    await this.repo.delete(id);
    return product;
  }

  async changeStock(id: number, delta: number) {
    const product = await this.findOne(id);
    if (product.stock + delta < 0) throw new BadRequestException(`Only ${product.stock} of "${product.name}" left in stock`);
    product.stock += delta;
    return this.repo.save(product);
  }

  private async withRating(p: Product) {
    const { avg, n } = await this.reviews
      .createQueryBuilder('r').select('AVG(r.rating)', 'avg').addSelect('COUNT(*)', 'n').where('r.productId = :id', { id: p.id }).getRawOne();
    const count = Number(n);
    return { ...p, inStock: p.stock > 0, rating: count ? Math.round(Number(avg) * 10) / 10 : 0, reviews: count };
  }
}
