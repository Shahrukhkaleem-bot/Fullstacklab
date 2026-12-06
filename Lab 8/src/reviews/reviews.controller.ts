import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ReviewsService } from './reviews.service';

@Controller('products/:productId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Param('productId', ParseIntPipe) productId: number) {
    return { data: this.reviews.forProduct(productId) };
  }

  @Post()
  add(@Param('productId', ParseIntPipe) productId: number, @Body() body: any) {
    return { message: 'Review added', data: this.reviews.add(productId, body) };
  }
}
