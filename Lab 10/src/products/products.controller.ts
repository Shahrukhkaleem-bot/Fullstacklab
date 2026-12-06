import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../common/admin.guard';
import { flow } from '../common/flow-log';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  // GET /products?q=&category=&maxPrice=&sort=price-asc
  @Get()
  async findAll(@Query() query: { q?: string; category?: string; maxPrice?: string; sort?: string }) {
    flow('5 Controller', 'ProductsController.findAll');
    const data = await this.products.findAll(query);
    return { total: data.length, data };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    flow('5 Controller', `ProductsController.findOne(${id})`);
    return { data: await this.products.details(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  async create(@Body() body: CreateProductDto) {
    flow('5 Controller', 'ProductsController.create');
    return { message: 'Product created', data: await this.products.create(body) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateProductDto) {
    flow('5 Controller', `ProductsController.update(${id})`);
    return { message: 'Product updated', data: await this.products.update(id, body) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @HttpCode(200)
  async remove(@Param('id', ParseIntPipe) id: number) {
    flow('5 Controller', `ProductsController.remove(${id})`);
    return { message: 'Product deleted', data: await this.products.remove(id) };
  }
}
