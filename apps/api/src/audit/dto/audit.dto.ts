// src/audit/dto/audit.dto.ts
import {
  IsString,
  IsOptional,
  IsIn,
  IsUUID,
  IsInt,
  IsBoolean,
  IsArray,
  ValidateNested,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsUrl,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PartialType, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
type AuditStatus = 'DRAFT' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED';
const AUDIT_STATUSES: AuditStatus[] = ['DRAFT', 'IN_PROGRESS', 'DONE', 'ARCHIVED'];
import { PaginationDto } from '../../common/dto/pagination.dto';

// ── Section input ─────────────────────────────────────────────────────

export class AuditSectionDto {
  @ApiProperty({ example: 'performance' })
  @IsString()
  key!: string;

  @ApiPropertyOptional({ example: 'Header & Hero' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiProperty({ example: 7, minimum: 0, maximum: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  score?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  observations?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  @MaxLength(500, { each: true })
  evidenceUrls?: string[];
}

// ── General info ─────────────────────────────────────────────────────

export class AuditGeneralInfoDto {
  @ApiPropertyOptional({ enum: ['free', 'express', 'pro', 'technical'] })
  @IsOptional()
  @IsIn(['free', 'express', 'pro', 'technical'])
  auditPackageId?: string;

  @ApiPropertyOptional({ description: 'JSON-encoded package-specific audit fields' })
  @IsOptional()
  @IsString()
  @MaxLength(500000)
  auditChecklistJson?: string;

  @ApiPropertyOptional({ example: 'https://acme.com' })
  @IsOptional()
  @IsUrl()
  websiteUrl?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  digitalPresenceUnavailable?: string;

  @ApiPropertyOptional({ description: 'Public business social profile URLs, one per line' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  socialLinks?: string;

  @ApiPropertyOptional({ example: 'E-commerce, B2C' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  industry?: string;

  @ApiPropertyOptional({ example: 'Improve conversion rate and Core Web Vitals' })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  objective?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  context?: string;

  @ApiPropertyOptional({ example: 'Revisión de información pública, no es auditoría de seguridad' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  disclaimer?: string;
}

// ── Create audit ─────────────────────────────────────────────────────

export class CreateAuditDto {
  @ApiProperty({ example: 'Web Audit — Acme Corp Q1 2025' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @Transform(({ value }) => value === '' ? undefined : value)
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clientId?: string | null;

  @Transform(({ value }) => value === '' ? undefined : value)
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @Transform(({ value }) => value === '' ? undefined : value)
  @ApiPropertyOptional({ description: 'Use null for default template' })
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiPropertyOptional({ type: AuditGeneralInfoDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AuditGeneralInfoDto)
  generalInfo?: AuditGeneralInfoDto;
}

// ── Update sections ───────────────────────────────────────────────────

export class UpdateAuditSectionsDto {
  @ApiProperty({ type: [AuditSectionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AuditSectionDto)
  sections!: AuditSectionDto[];

  @ApiProperty({
    description: 'Optimistic lock version — must match current DB version',
    example: 1,
  })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({
    description: 'Allows only package section enablement changes on completed audits',
  })
  @IsOptional()
  @IsBoolean()
  configurationOnly?: boolean;
}

export class DeleteAuditSectionDto {
  @ApiProperty({ description: 'Key of a custom section to remove' })
  @IsString()
  @MaxLength(120)
  key!: string;

  @ApiProperty({ description: 'Optimistic lock version — must match current DB version' })
  @IsInt()
  @Min(1)
  version!: number;
}

// ── Update metadata ───────────────────────────────────────────────────

export class UpdateAuditDto extends PartialType(CreateAuditDto) {
  @ApiPropertyOptional({ enum: ['DRAFT', 'IN_PROGRESS', 'DONE', 'ARCHIVED'] })
  @IsOptional()
  @IsIn(AUDIT_STATUSES)
  status?: AuditStatus;

  @Transform(({ value }) => value === '' ? undefined : value)
  @ApiPropertyOptional({ description: 'Set to null to unlink the client' })
  @IsOptional()
  @IsUUID()
  override clientId?: string | null;

  @Transform(({ value }) => value === '' ? undefined : value)
  @ApiPropertyOptional({ description: 'Set to null to unlink the project' })
  @IsOptional()
  @IsUUID()
  override projectId?: string | null;
}

// ── Query ─────────────────────────────────────────────────────────────

export class QueryAuditsDto extends PaginationDto {
  @ApiPropertyOptional({ type: Boolean, description: 'List soft-deleted audits' })
  @Transform(({ value }) => value === true || value === 'true')
  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({ enum: ['DRAFT', 'IN_PROGRESS', 'DONE', 'ARCHIVED'] })
  @IsOptional()
  @IsIn(AUDIT_STATUSES)
  status?: AuditStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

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
}
