import { IsBoolean, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateServiceDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsNumber()
  @Min(0)
  price: number;

  /** Percent of the payment a supervising doctor gets when a specialist performs this service. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  doctorSharePercent?: number;

  /** Whether the returning-patient discount may apply to this service. */
  @IsOptional()
  @IsBoolean()
  discountEligible?: boolean;
}
