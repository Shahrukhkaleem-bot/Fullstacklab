import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import 'dotenv/config';
import { CartItem } from './cart/cart-item.entity';
import { CartModule } from './cart/cart.module';
import { LoggerMiddleware } from './common/logger.middleware';
import { Order, OrderItem } from './orders/order.entity';
import { OrdersModule } from './orders/orders.module';
import { Product } from './products/product.entity';
import { ProductsModule } from './products/products.module';
import { Review } from './reviews/review.entity';
import { ReviewsModule } from './reviews/reviews.module';

// DATABASE_URL comes from .env, e.g. the connection string copied from Neon or Supabase.
// Cloud hosts need SSL; a local database (localhost) does not.
const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is missing. Copy .env.example to .env and paste your PostgreSQL connection string.');
}
const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      entities: [Product, Review, CartItem, Order, OrderItem],
      synchronize: true, // creates / updates the tables automatically (fine for a lab)
      dropSchema: process.env.DB_RESET === 'true' // tests only: start from an empty database
    }),
    ProductsModule,
    ReviewsModule,
    CartModule,
    OrdersModule
  ]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
