import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { UsersService, publicUser } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';
@Injectable()
export class AuthService {
  constructor(private readonly users:UsersService,private readonly jwt:JwtService) {}
  register(input:RegisterDto) { return this.users.register(input); }
  async login(input:LoginDto) {
    const user=this.users.findByEmail(input.email);
    if (!user || !(await compare(input.password,user.passwordHash))) throw new UnauthorizedException('Invalid email or password');
    return {accessToken:await this.jwt.signAsync({sub:user.id}),tokenType:'Bearer',expiresIn:Number(process.env.JWT_EXPIRES_IN_SECONDS ?? '3600'),user:publicUser(user)};
  }
}
