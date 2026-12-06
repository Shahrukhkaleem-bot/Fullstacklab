import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

// every field of CreateProductDto, but all optional (PUT sends only what changes)
export class UpdateProductDto extends PartialType(CreateProductDto) {}
