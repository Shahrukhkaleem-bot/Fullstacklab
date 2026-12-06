import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { flow } from '../common/flow-log';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('products/:productId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  async list(@Param('productId', ParseIntPipe) productId: number) {
    flow('5 Controller', `ReviewsController.list(${productId})`);
    return { data: await this.reviews.forProduct(productId) };
  }

  @Post()
  async add(@Param('productId', ParseIntPipe) productId: number, @Body() body: CreateReviewDto) {
    flow('5 Controller', `ReviewsController.add(${productId})`);
    return { message: 'Review added', data: await this.reviews.add(productId, body) };
  }
}
