import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { Trim } from '../../common/trim';

export class CreateProductDto {
  @Trim() @IsString() @Length(3, 80, { message: 'name must be 3 to 80 characters' })
  name: string;

  @Trim() @IsString() @Length(2, 40, { message: 'category must be 2 to 40 characters' })
  category: string;

  @IsOptional() @Trim() @IsString() @Length(0, 500, { message: 'description can be at most 500 characters' })
  description?: string;

  @IsInt({ message: 'price must be a whole number' }) @Min(1, { message: 'price must be at least 1' })
  price: number;

  @IsOptional() @IsInt({ message: 'oldPrice must be a whole number' }) @Min(1)
  oldPrice?: number;

  @IsInt({ message: 'stock must be a whole number' }) @Min(0, { message: 'stock cannot be negative' })
  stock: number;

  @IsOptional() @Trim() @IsString() @Length(0, 20)
  badge?: string;

  @IsOptional() @Trim() @IsString() @Length(0, 40)
  icon?: string;
}
