import { IsInt, IsNumber, IsOptional, Min } from 'class-validator';

export class AddVisitServiceDto {
  @IsInt()
  serviceId: number;

  @IsOptional()
  @IsInt()
  doctorId?: number;

  /** Set when the performer is a specialist: the doctor who also gets a cut of this service. */
  @IsOptional()
  @IsInt()
  supervisingDoctorId?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceOverride?: number;
}
