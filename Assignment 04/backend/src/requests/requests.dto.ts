import { IsEnum, IsInt, IsString, Length, Max, Min } from 'class-validator';
import { Optional, QueryInteger, Trim } from '../common/validation';
import { Priority, RequestStatus } from '../storage/models';

export class CreateRequestDto {
  @Trim() @IsString() @Length(5, 100)
  title!: string;

  @Trim() @IsString() @Length(20, 1000)
  description!: string;

  @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER)
  categoryId!: number;

  @Trim() @IsString() @Length(2, 80)
  building!: string;

  @Trim() @IsString() @Length(1, 30)
  room!: string;

  @IsEnum(Priority)
  priority!: Priority;
}

export class UpdateRequestDto {
  @Optional() @Trim() @IsString() @Length(5, 100)
  title?: string;

  @Optional() @Trim() @IsString() @Length(20, 1000)
  description?: string;

  @Optional() @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER)
  categoryId?: number;

  @Optional() @Trim() @IsString() @Length(2, 80)
  building?: string;

  @Optional() @Trim() @IsString() @Length(1, 30)
  room?: string;

  @Optional() @IsEnum(Priority)
  priority?: Priority;
}

export class ListRequestsDto {
  @Optional() @Trim() @IsString() @Length(1, 100)
  search?: string;

  @Optional() @QueryInteger() @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER)
  categoryId?: number;

  @Optional() @IsEnum(RequestStatus)
  status?: RequestStatus;

  @Optional() @IsEnum(Priority)
  priority?: Priority;

  @QueryInteger() @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER)
  page: number = 1;

  @QueryInteger() @IsInt() @Min(1) @Max(50)
  limit: number = 10;
}

export class AssignRequestDto {
  @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER)
  technicianId!: number;
}

export class ResolveRequestDto {
  @Trim() @IsString() @Length(20, 1000)
  resolutionNote!: string;
}

export class ReopenRequestDto {
  @Trim() @IsString() @Length(10, 500)
  reason!: string;
}

export class FeedbackDto {
  @IsInt() @Min(1) @Max(5)
  rating!: number;

  @Optional() @Trim() @IsString() @Length(1, 500)
  comment?: string;
}
