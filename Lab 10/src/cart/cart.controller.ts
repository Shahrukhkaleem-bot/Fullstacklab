import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { flow } from '../common/flow-log';
import { CartService } from './cart.service';
import { AddItemDto, SetQtyDto } from './dto/cart.dto';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  async view() {
    flow('5 Controller', 'CartController.view');
    return { data: await this.cart.view() };
  }

  @Post()
  async add(@Body() body: AddItemDto) {
    flow('5 Controller', 'CartController.add');
    return { message: 'Added to cart', data: await this.cart.add(body.productId, body.qty) };
  }

  @Put(':productId')
  async setQty(@Param('productId', ParseIntPipe) productId: number, @Body() body: SetQtyDto) {
    flow('5 Controller', `CartController.setQty(${productId})`);
    return { message: 'Cart updated', data: await this.cart.setQty(productId, body.qty) };
  }

  @Delete(':productId')
  async remove(@Param('productId', ParseIntPipe) productId: number) {
    flow('5 Controller', `CartController.remove(${productId})`);
    return { message: 'Removed from cart', data: await this.cart.remove(productId) };
  }
}
