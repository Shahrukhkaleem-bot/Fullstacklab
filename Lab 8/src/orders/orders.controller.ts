import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list() {
    const data = this.orders.list();
    return { total: data.length, data };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return { data: this.orders.findOne(id) };
  }

  // POST /orders  { shipName, address, city }  - turns the cart into an order
  @Post()
  checkout(@Body() body: any) {
    return { message: 'Order placed', data: this.orders.checkout(body) };
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return { message: 'Order cancelled', data: this.orders.cancel(id) };
  }
}
