import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PartialType, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const REVIEW_FLAGS = ['MANUAL_REVIEW', 'REVIEWED_PUBLIC', 'RESTRICTED'] as const;

export class CreateSourceRegistryDto {
  @ApiProperty({ example: 'US' })
  @IsString()
  @MaxLength(120)
  country!: string;

  @ApiPropertyOptional({ example: 'Florida' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  region?: string;

  @ApiProperty({ example: 'Florida Sunbiz' })
  @IsString()
  @MaxLength(200)
  sourceName!: string;

  @ApiPropertyOptional({ example: 'https://search.sunbiz.org/' })
  @IsOptional()
  @IsUrl({ require_tld: true })
  @MaxLength(2000)
  url?: string;

  @ApiProperty({ example: 'Registro de empresas' })
  @IsString()
  @MaxLength(200)
  dataType!: string;

  @ApiPropertyOptional({ example: 'Manual, según necesidad' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  frequency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  legalLimits?: string;

  @ApiPropertyOptional({ enum: REVIEW_FLAGS, default: 'MANUAL_REVIEW' })
  @IsOptional()
  @IsIn(REVIEW_FLAGS)
  robotsTosFlag?: (typeof REVIEW_FLAGS)[number];

  @ApiPropertyOptional({ minimum: 0, maximum: 3650 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3650)
  cacheTtlDays?: number;

  @ApiPropertyOptional({ example: 'Una consulta manual cada 24 horas' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rateLimit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string;

  @ApiPropertyOptional({ example: '2026-12-14' })
  @IsOptional()
  @IsDateString()
  lastVerifiedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSourceRegistryDto extends PartialType(CreateSourceRegistryDto) {}

export class QuerySourceRegistryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  region?: string;
}
