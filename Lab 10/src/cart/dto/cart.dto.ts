import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class AddItemDto {
  @IsInt({ message: 'productId must be a whole number' })
  productId: number;

  @IsOptional() @IsInt({ message: 'qty must be a whole number' }) @Min(1, { message: 'qty must be at least 1' }) @Max(10, { message: 'max 10 of one item' })
  qty?: number;
}

export class SetQtyDto {
  @IsInt({ message: 'qty must be a whole number' }) @Min(1, { message: 'qty must be at least 1' }) @Max(10, { message: 'max 10 of one item' })
  qty: number;
}
