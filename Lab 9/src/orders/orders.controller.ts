import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { flow } from '../common/flow-log';
import { CheckoutDto } from './dto/checkout.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list() {
    flow('5 Controller', 'OrdersController.list');
    const data = this.orders.list();
    return { total: data.length, data };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    flow('5 Controller', `OrdersController.findOne(${id})`);
    return { data: this.orders.findOne(id) };
  }

  // POST /orders  { shipName, address, city }  - turns the cart into an order
  @Post()
  checkout(@Body() body: CheckoutDto) {
    flow('5 Controller', 'OrdersController.checkout');
    return { message: 'Order placed', data: this.orders.checkout(body) };
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    flow('5 Controller', `OrdersController.cancel(${id})`);
    return { message: 'Order cancelled', data: this.orders.cancel(id) };
  }
}
