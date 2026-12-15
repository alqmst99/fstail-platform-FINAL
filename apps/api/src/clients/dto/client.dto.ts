// src/clients/dto/client.dto.ts
import {
  IsString,
  IsEmail,
  IsOptional,
  IsIn,
  IsBoolean,
  MaxLength,
  MinLength,
  IsObject,
} from 'class-validator';
import { PartialType, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

type ClientStatus = 'LEAD' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
const CLIENT_STATUSES: ClientStatus[] = ['LEAD', 'ACTIVE', 'INACTIVE', 'ARCHIVED'];
const PROSPECT_AUDIT_STATUSES = ['AUDITED', 'NOT_AUDITED'] as const;
const PROSPECT_CHANNELS = [
  'INSTAGRAM',
  'FACEBOOK',
  'CELL_PHONE',
  'LINKEDIN',
  'EMAIL',
  'WHATSAPP',
  'MANUAL_REVIEW',
  'NONE',
] as const;
const PROSPECT_STATES = [
  'REJECTED',
  'ACCEPTED',
  'FEEDBACK',
  'NON_RESPONSE',
  'CONTACTED_1',
  'CONTACTED_2',
  'CONTACTED_3',
] as const;
const PROSPECT_CLASSIFICATIONS = ['TARGET', 'ALTERNATIVE', 'REFERENCE', 'UNCLASSIFIED'] as const;
import { PaginationDto } from '../../common/dto/pagination.dto';

export class CreateClientDto {
  @ApiProperty({ example: 'Acme Corp' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ example: 'United States' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  country?: string;

  @ApiPropertyOptional({ example: 'Florida' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  state?: string;

  @ApiPropertyOptional({ example: 'Sarasota' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+54 11 1234-5678' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiPropertyOptional({ example: 'https://acme.com' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  website?: string;

  @ApiPropertyOptional({ description: 'Spreadsheet contact value (email, phone, or text)' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  contact?: string;

  @ApiPropertyOptional({ example: 'Roofing' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  industry?: string;

  @ApiPropertyOptional({ enum: PROSPECT_AUDIT_STATUSES })
  @IsOptional()
  @IsIn(PROSPECT_AUDIT_STATUSES)
  audited?: (typeof PROSPECT_AUDIT_STATUSES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  detectedProblem?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  possibleService?: string;

  @ApiPropertyOptional({ enum: PROSPECT_CHANNELS })
  @IsOptional()
  @IsIn(PROSPECT_CHANNELS)
  allowedChannel?: (typeof PROSPECT_CHANNELS)[number];

  @ApiPropertyOptional({ enum: PROSPECT_STATES })
  @IsOptional()
  @IsIn(PROSPECT_STATES)
  prospectState?: (typeof PROSPECT_STATES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  nextAction?: string;

  @ApiPropertyOptional({ enum: PROSPECT_CLASSIFICATIONS })
  @IsOptional()
  @IsIn(PROSPECT_CLASSIFICATIONS)
  classification?: (typeof PROSPECT_CLASSIFICATIONS)[number];

  @ApiPropertyOptional({ enum: ['LEAD', 'ACTIVE', 'INACTIVE', 'ARCHIVED'], default: 'LEAD' })
  @IsOptional()
  @IsIn(CLIENT_STATUSES)
  status?: ClientStatus;

  @ApiPropertyOptional({ example: 'Met at DevConf 2024' })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Arbitrary key-value metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateClientDto extends PartialType(CreateClientDto) {}

export class QueryClientsDto extends PaginationDto {
  @ApiPropertyOptional({ type: Boolean, description: 'List soft-deleted clients' })
  @Transform(({ value }) => value === true || value === 'true')
  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({ enum: ['LEAD', 'ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  @IsOptional()
  @IsIn(CLIENT_STATUSES)
  status?: ClientStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  industry?: string;
}
