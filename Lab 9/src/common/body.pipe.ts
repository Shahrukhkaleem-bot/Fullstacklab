import { ArgumentMetadata, BadRequestException, Injectable, ValidationPipe } from '@nestjs/common';
import { flow } from './flow-log';

/**
 * Stage 4 - validates request bodies against the DTO classes (class-validator).
 * Strings are trimmed in the DTOs, unknown fields are dropped, and every problem is returned in one 400.
 */
@Injectable()
export class BodyPipe extends ValidationPipe {
  constructor() {
    super({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) => {
        const problems = errors.flatMap((e) => Object.values(e.constraints ?? {}));
        flow('4 Pipe', `BodyPipe rejected the body: ${problems.join('; ')}`);
        return new BadRequestException(problems);
      }
    });
  }

  async transform(value: any, metadata: ArgumentMetadata) {
    if (metadata.type === 'body') flow('4 Pipe', `BodyPipe checking ${metadata.metatype?.name ?? 'body'}`);
    return super.transform(value, metadata);
  }
}
