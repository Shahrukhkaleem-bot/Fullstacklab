import { INestApplication } from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { BodyPipe } from './common/body.pipe';
import { TimingInterceptor } from './common/timing.interceptor';

/** Global parts of the request flow; shared by main.ts and the tests. */
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.useGlobalInterceptors(new TimingInterceptor()); // stages 3 + 6
  app.useGlobalPipes(new BodyPipe());                 // stage 4
  app.useGlobalFilters(new AllExceptionsFilter());    // stage 7
}
