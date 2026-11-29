import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from './decorators';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService } from './auth.service';
@Controller('auth')
export class AuthController {
  constructor(private readonly auth:AuthService) {}
  @Public() @Post('register') register(@Body() input:RegisterDto) { return this.auth.register(input); }
  @Public() @Post('login') @HttpCode(200) login(@Body() input:LoginDto) { return this.auth.login(input); }
}
