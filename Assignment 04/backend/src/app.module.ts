import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { StorageModule } from './storage/storage.module';
import { CategoriesModule } from './categories/categories.module';
import { RequestsModule } from './requests/requests.module';
import { ReportsModule } from './reports/reports.module';
import { HttpMiddleware } from './common/http.middleware';
import { ResponseInterceptor } from './common/response.interceptor';
import { AppValidationPipe } from './common/validation';
@Module({imports:[StorageModule,UsersModule,AuthModule,CategoriesModule,RequestsModule,ReportsModule],providers:[
  HttpMiddleware,{provide:APP_INTERCEPTOR,useClass:ResponseInterceptor},{provide:APP_PIPE,useClass:AppValidationPipe}
]})
export class AppModule {}
