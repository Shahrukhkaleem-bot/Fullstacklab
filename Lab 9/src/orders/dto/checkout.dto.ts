import { IsString, Length } from 'class-validator';
import { Trim } from '../../common/trim';

export class CheckoutDto {
  @Trim() @IsString() @Length(3, 60, { message: 'shipName must be 3 to 60 characters' })
  shipName: string;

  @Trim() @IsString() @Length(5, 120, { message: 'address must be 5 to 120 characters' })
  address: string;

  @Trim() @IsString() @Length(2, 40, { message: 'city must be 2 to 40 characters' })
  city: string;
}
