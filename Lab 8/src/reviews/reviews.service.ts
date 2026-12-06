import { BadRequestException, Injectable } from '@nestjs/common';
import { StoreService } from '../data/store.service';
import { ProductsService } from '../products/products.service';

@Injectable()
export class ReviewsService {
  constructor(private readonly store: StoreService, private readonly products: ProductsService) {}

  forProduct(productId: number) {
    this.products.findOne(productId);
    return this.store.reviews.filter((r) => r.productId === productId);
  }

  add(productId: number, body: { name?: string; rating?: number; text?: string }) {
    this.products.findOne(productId);
    const errors: string[] = [];
    if (!body.name || body.name.trim().length < 2) errors.push('name is required');
    if (!Number.isInteger(body.rating) || body.rating! < 1 || body.rating! > 5) errors.push('rating must be an integer from 1 to 5');
    if (!body.text || body.text.trim().length < 5) errors.push('text must be at least 5 characters');
    if (errors.length) throw new BadRequestException(errors);
    const review = { id: this.store.newReviewId(), productId, name: body.name!, rating: body.rating!, text: body.text! };
    this.store.reviews.push(review);
    return review;
  }
}
