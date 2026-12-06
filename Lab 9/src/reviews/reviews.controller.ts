import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { flow } from '../common/flow-log';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('products/:productId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Param('productId', ParseIntPipe) productId: number) {
    flow('5 Controller', `ReviewsController.list(${productId})`);
    return { data: this.reviews.forProduct(productId) };
  }

  @Post()
  add(@Param('productId', ParseIntPipe) productId: number, @Body() body: CreateReviewDto) {
    flow('5 Controller', `ReviewsController.add(${productId})`);
    return { message: 'Review added', data: this.reviews.add(productId, body) };
  }
}
