import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength, registerDecorator } from 'class-validator';
import { Trim } from '../common/validation';
// bcrypt accepts at most 72 UTF-8 bytes; rejecting avoids silent truncation of Unicode passwords.
function BcryptLength(): PropertyDecorator {
  return (target, propertyKey) => registerDecorator({name:'bcryptLength',target:target.constructor,propertyName:String(propertyKey),
    options:{message:'password must not exceed 72 UTF-8 bytes'},
    validator:{validate:value => typeof value === 'string' && Buffer.byteLength(value,'utf8') <= 72}});
}
export class LoginDto {
  @Transform(({value}) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @Length(8,72) @Matches(/^(?=[\s\S]*[A-Za-z])(?=[\s\S]*[0-9])[\s\S]+$/, {message:'password must contain a letter and a digit'})
  @BcryptLength() password!: string;
}
export class RegisterDto extends LoginDto {
  @Trim() @IsString() @Length(3,80) fullName!: string;
}
