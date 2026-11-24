import {
  IsNotEmpty,
  IsString,
  MaxLength,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';
import {
  EquipmentCondition,
  EquipmentAvailabilityStatus,
} from '../entities/equipment.entity';

export class CreateEquipmentDto {
  @IsNotEmpty({ message: 'Asset code is required.' })
  @IsString({ message: 'Asset code must be a string.' })
  @MaxLength(60, { message: 'Asset code must not exceed 60 characters.' })
  assetCode: string;

  @IsNotEmpty({ message: 'Equipment name is required.' })
  @IsString({ message: 'Equipment name must be a string.' })
  @MaxLength(150, { message: 'Equipment name must not exceed 150 characters.' })
  equipmentName: string;

  @IsNotEmpty({ message: 'Category is required.' })
  @IsString({ message: 'Category must be a string.' })
  @MaxLength(80, { message: 'Category must not exceed 80 characters.' })
  category: string;

  @IsOptional()
  @IsInt({ message: 'Laboratory ID must be an integer.' })
  @Min(1, { message: 'Laboratory ID must be greater than or equal to 1.' })
  laboratoryId?: number | null;

  @IsOptional()
  @IsEnum(EquipmentCondition, {
    message: 'Condition must be GOOD, NEEDS_REPAIR, or DAMAGED.',
  })
  condition?: EquipmentCondition;

  @IsOptional()
  @IsEnum(EquipmentAvailabilityStatus, {
    message: 'Availability status must be AVAILABLE, IN_USE, or MAINTENANCE.',
  })
  availabilityStatus?: EquipmentAvailabilityStatus;

  @IsOptional()
  @IsString({ message: 'Description must be a string.' })
  description?: string;
}
