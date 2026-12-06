import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { flow } from '../common/flow-log';
import { CartService } from './cart.service';
import { AddItemDto, SetQtyDto } from './dto/cart.dto';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  view() {
    flow('5 Controller', 'CartController.view');
    return { data: this.cart.view() };
  }

  @Post()
  add(@Body() body: AddItemDto) {
    flow('5 Controller', 'CartController.add');
    return { message: 'Added to cart', data: this.cart.add(body.productId, body.qty) };
  }

  @Put(':productId')
  setQty(@Param('productId', ParseIntPipe) productId: number, @Body() body: SetQtyDto) {
    flow('5 Controller', `CartController.setQty(${productId})`);
    return { message: 'Cart updated', data: this.cart.setQty(productId, body.qty) };
  }

  @Delete(':productId')
  remove(@Param('productId', ParseIntPipe) productId: number) {
    flow('5 Controller', `CartController.remove(${productId})`);
    return { message: 'Removed from cart', data: this.cart.remove(productId) };
  }
}
