import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { CartService } from './cart.service';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  view() {
    return { data: this.cart.view() };
  }

  @Post()
  add(@Body() body: { productId: number; qty?: number }) {
    return { message: 'Added to cart', data: this.cart.add(body.productId, body.qty) };
  }

  @Put(':productId')
  setQty(@Param('productId', ParseIntPipe) productId: number, @Body() body: { qty: number }) {
    return { message: 'Cart updated', data: this.cart.setQty(productId, body.qty) };
  }

  @Delete(':productId')
  remove(@Param('productId', ParseIntPipe) productId: number) {
    return { message: 'Removed from cart', data: this.cart.remove(productId) };
  }
}
