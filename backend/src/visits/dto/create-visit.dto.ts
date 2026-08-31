import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

class NewPatientDto {
  @IsString()
  @MinLength(1)
  firstName: string;

  @IsString()
  @MinLength(1)
  lastName: string;

  @IsOptional()
  @IsInt()
  birthYear?: number;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  phone?: string;
}

export class CreateVisitDto {
  @IsOptional()
  @IsInt()
  patientId?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => NewPatientDto)
  patient?: NewPatientDto;

  @IsInt()
  doctorId: number;

  @IsInt()
  serviceId: number;

  /** Set when `doctorId` is a specialist: the doctor who also gets a cut of this service. */
  @IsOptional()
  @IsInt()
  supervisingDoctorId?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceOverride?: number;
}
