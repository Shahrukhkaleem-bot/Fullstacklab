import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { StoreModule } from './data/store.module';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';
import { LoggerMiddleware } from './common/logger.middleware';

@Module({
  imports: [StoreModule, ProductsModule, ReviewsModule, CartModule, OrdersModule]
})
export class AppModule implements NestModule {
  // Stage 1: the logger middleware is attached to every route
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
