import {
  IsNotEmpty,
  IsString,
  IsEmail,
  IsInt,
  Min,
  Matches,
  IsOptional,
  IsArray,
  MaxLength,
} from 'class-validator';

export class CreateAppointmentDto {
  @IsNotEmpty({ message: 'Laboratory ID is required.' })
  @IsInt({ message: 'Laboratory ID must be an integer.' })
  @Min(1, { message: 'Laboratory ID must be at least 1.' })
  laboratoryId: number;

  @IsNotEmpty({ message: 'Requester name is required.' })
  @IsString({ message: 'Requester name must be a string.' })
  @MaxLength(100, { message: 'Requester name must not exceed 100 characters.' })
  requesterName: string;

  @IsNotEmpty({ message: 'Requester email is required.' })
  @IsEmail({}, { message: 'Requester email must be a valid email address.' })
  @MaxLength(150, { message: 'Requester email must not exceed 150 characters.' })
  requesterEmail: string;

  @IsNotEmpty({ message: 'Appointment date is required.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Appointment date must be formatted as YYYY-MM-DD (e.g. 2026-10-20).',
  })
  appointmentDate: string;

  @IsNotEmpty({ message: 'Start time is required.' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Start time must be formatted as HH:mm in 24-hour military format (e.g. 09:00).',
  })
  startTime: string;

  @IsNotEmpty({ message: 'End time is required.' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'End time must be formatted as HH:mm in 24-hour military format (e.g. 11:00).',
  })
  endTime: string;

  @IsNotEmpty({ message: 'Purpose is required.' })
  @IsString({ message: 'Purpose must be a string.' })
  purpose: string;

  @IsOptional()
  @IsArray({ message: 'Equipment IDs must be provided as an array.' })
  @IsInt({ each: true, message: 'Each equipment ID must be an integer.' })
  @Min(1, { each: true, message: 'Each equipment ID must be at least 1.' })
  equipmentIds?: number[];
}
