import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { LaboratoryStatus } from '../entities/laboratory.entity';

export class CreateLaboratoryDto {
  @IsString({ message: 'Laboratory code must be a string' })
  @IsNotEmpty({ message: 'Laboratory code is required' })
  @MaxLength(50, { message: 'Laboratory code cannot exceed 50 characters' })
  laboratoryCode: string;

  @IsString({ message: 'Name must be a string' })
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(120, { message: 'Name cannot exceed 120 characters' })
  name: string;

  @IsString({ message: 'Location must be a string' })
  @IsNotEmpty({ message: 'Location is required' })
  @MaxLength(100, { message: 'Location cannot exceed 100 characters' })
  location: string;

  @Type(() => Number)
  @IsInt({ message: 'Capacity must be an integer' })
  @Min(1, { message: 'Capacity must be a positive integer (at least 1)' })
  capacity: number;

  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  description?: string;

  @IsOptional()
  @IsEnum(LaboratoryStatus, {
    message: 'Status must be one of: AVAILABLE, MAINTENANCE, INACTIVE',
  })
  status?: LaboratoryStatus;
}
