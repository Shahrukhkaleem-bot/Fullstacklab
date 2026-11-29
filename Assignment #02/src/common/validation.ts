import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform, ValidationPipe } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { ValidateIf } from 'class-validator';
import { traceStage } from './trace';

export const Trim = () => Transform(({value}) => typeof value === 'string' ? value.trim() : value);
export const Optional = () => ValidateIf((_object, value) => value !== undefined);
export const QueryInteger = () => Transform(({value}) => {
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) return Number(value);
  return value;
});
export class EmptyDto {}

@Injectable()
export class PositiveIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) {
      throw new BadRequestException('ID must be a positive integer');
    }
    return Number(value);
  }
}

@Injectable()
export class AppValidationPipe extends ValidationPipe {
  constructor() { super({transform:true,whitelist:true,forbidNonWhitelisted:true,transformOptions:{enableImplicitConversion:false}}); }
  async transform(value: unknown, metadata: ArgumentMetadata): Promise<any> {
    const dto = metadata.metatype && ![String,Boolean,Number,Array,Object].includes(metadata.metatype as never);
    if (metadata.type === 'body') traceStage('pipe:enter');
    try {
      // Actions with no input may omit the body; supplied properties still pass through the whitelist.
      if (metadata.type === 'body' && metadata.metatype === EmptyDto && value === undefined) value = {};
      if (metadata.type === 'body' && dto && (value === null || Array.isArray(value) || typeof value !== 'object')) {
        throw new BadRequestException('Body must be a JSON object');
      }
      // class-transformer silently removes these keys before whitelist validation can see them.
      if (dto && value && typeof value === 'object' && ['constructor','__proto__','prototype'].some(key => Object.hasOwn(value as object,key))) {
        throw new BadRequestException('Body or query contains a prohibited property');
      }
      const result = await super.transform(value,metadata);
      if (metadata.type === 'body') traceStage('pipe:return');
      return result;
    } catch (error) {
      if (metadata.type === 'body') traceStage('pipe:error');
      throw error;
    }
  }
}
