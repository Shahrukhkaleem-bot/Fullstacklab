import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard, RolesGuard } from './guards';
@Module({
  imports:[UsersModule,JwtModule.registerAsync({useFactory:() => {
    const secret=process.env.JWT_SECRET;
    const expiresIn=Number(process.env.JWT_EXPIRES_IN_SECONDS ?? '3600');
    if(!secret || secret.length < 32 || secret.startsWith('replace-with-')) throw new Error('Set JWT_SECRET to a unique secret of at least 32 characters');
    if(!Number.isSafeInteger(expiresIn) || expiresIn < 1) throw new Error('JWT_EXPIRES_IN_SECONDS must be a positive integer');
    // Restarting discards all accounts and can reuse numeric IDs. Bind tokens to this server lifetime.
    const issuer=`fixflow:${randomUUID()}`;
    return {secret,signOptions:{algorithm:'HS256' as const,expiresIn,issuer},verifyOptions:{issuer,algorithms:['HS256' as const]}};
  }})],
  controllers:[AuthController],providers:[AuthService,{provide:APP_GUARD,useClass:JwtAuthGuard},{provide:APP_GUARD,useClass:RolesGuard}],exports:[JwtModule]
})
export class AuthModule {}
