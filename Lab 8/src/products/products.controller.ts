import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  // GET /products?q=&category=&maxPrice=&sort=price-asc
  @Get()
  findAll(@Query() query: { q?: string; category?: string; maxPrice?: string; sort?: string }) {
    const data = this.products.findAll(query);
    return { total: data.length, data };
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return { data: this.products.details(id) };
  }

  @Post()
  create(@Body() body: any) {
    return { message: 'Product created', data: this.products.create(body) };
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return { message: 'Product updated', data: this.products.update(id, body) };
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', ParseIntPipe) id: number) {
    return { message: 'Product deleted', data: this.products.remove(id) };
  }
}
