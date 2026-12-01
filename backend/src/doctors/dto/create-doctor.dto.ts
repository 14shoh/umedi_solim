import { IsArray, IsEnum, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { CommissionMode } from '../../common/enums/commission.enum';
import { StaffType } from '../../common/enums/staff-type.enum';

export class CreateDoctorDto {
  @IsString()
  @MinLength(1)
  fullName: string;

  @IsEnum(StaffType)
  type: StaffType;

  @IsOptional()
  @IsString()
  specialties?: string;

  /** Catalog services this person performs. */
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  serviceIds?: number[];

  @IsOptional()
  @IsString()
  roomNumber?: string;

  @IsOptional()
  @IsEnum(CommissionMode)
  commissionMode?: CommissionMode;

  /** Only meaningful for type=DOCTOR: percent of their total revenue for the period. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  commissionPercent?: number;
}
