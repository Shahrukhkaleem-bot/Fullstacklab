import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';
import { Review } from './review.entity';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly repo: Repository<Review>,
    private readonly products: ProductsService
  ) {}

  async forProduct(productId: number) {
    await this.products.findOne(productId); // 404 if the product does not exist
    return this.repo.find({ where: { productId }, order: { id: 'DESC' } });
  }

  async add(productId: number, body: { name: string; rating: number; text: string }) {
    await this.products.findOne(productId);
    return this.repo.save(this.repo.create({ productId, name: body.name, rating: body.rating, text: body.text }));
  }
}
