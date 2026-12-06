import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { Trim } from '../../common/trim';

export class CreateReviewDto {
  @Trim() @IsString() @Length(2, 40, { message: 'name must be 2 to 40 characters' })
  name: string;

  @IsInt({ message: 'rating must be a whole number' }) @Min(1, { message: 'rating must be 1 to 5' }) @Max(5, { message: 'rating must be 1 to 5' })
  rating: number;

  @Trim() @IsString() @Length(5, 300, { message: 'text must be 5 to 300 characters' })
  text: string;
}
