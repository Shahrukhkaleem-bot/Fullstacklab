import { Module } from '@nestjs/common';
import { StoreModule } from './data/store.module';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [StoreModule, ProductsModule, ReviewsModule, CartModule, OrdersModule]
})
export class AppModule {}
