// src/audit/audit.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { paginate } from '../common/dto/pagination.dto';
import { calculateScore, isPackageConfigurationOnly, mergeSections } from './audit.scoring';
type AuditStatus = 'DRAFT' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED';
import type {
  CreateAuditDto,
  UpdateAuditDto,
  UpdateAuditSectionsDto,
  DeleteAuditSectionDto,
  QueryAuditsDto,
} from './dto/audit.dto';

// Manual review of public business information only; scores remain stored on the legacy 0–10 scale.
const DEFAULT_SECTIONS = [
  { key: 'mobileResponsive', label: 'Diseño adaptable y experiencia móvil', weight: 15 },
  { key: 'performance', label: 'Rendimiento público (PageSpeed)', weight: 15 },
  { key: 'sslPublic', label: 'Certificado SSL visible', weight: 10 },
  { key: 'contactConversion', label: 'Formulario, reserva y contacto visible', weight: 15 },
  { key: 'businessProfile', label: 'Google Business y reseñas públicas', weight: 10 },
  { key: 'seoBasics', label: 'SEO on-page básico', weight: 10 },
  { key: 'accessibilityPublic', label: 'Contraste y accesibilidad visible', weight: 10 },
  { key: 'pageIntegrity', label: 'Enlaces visibles y vigencia del contenido', weight: 5 },
  { key: 'analyticsVisible', label: 'Analytics visibles en HTML público', weight: 5 },
  { key: 'stackPublic', label: 'Stack tecnológico visible', weight: 5 },
];

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── List ──────────────────────────────────────────────────────────

  async findAll(workspaceId: string, query: QueryAuditsDto) {
    const where = {
      workspaceId,
      deletedAt: query.archived ? { not: null } : null,
      ...(query.status   && { status:    query.status    }),
      ...(query.clientId && { clientId:  query.clientId  }),
      ...(query.projectId && { projectId: query.projectId }),
      ...((query.country || query.state || query.city) && {
        client: {
          is: {
            ...(query.country && { country: query.country }),
            ...(query.state && { state: query.state }),
            ...(query.city && { city: query.city }),
          },
        },
      }),
      ...(query.search && {
        title: { contains: query.search, mode: 'insensitive' as const },
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.audit.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: query.skip,
        take: query.pageSize,
        select: {
          id: true,
          title: true,
          status: true,
          finalScore: true,
          version: true,
          createdAt: true,
          updatedAt: true,
          client:  {
            select: { id: true, name: true, country: true, state: true, city: true },
          },
          project: { select: { id: true, title: true } },
          createdBy: { select: { id: true, displayName: true } },
        },
      }),
      this.prisma.audit.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  // ── Find one ──────────────────────────────────────────────────────

  async findOne(id: string, workspaceId: string) {
    const audit = await this.prisma.audit.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: {
        client:   { select: { id: true, name: true, status: true } },
        project:  { select: { id: true, title: true, status: true } },
        template: { select: { id: true, name: true, sections: true } },
        createdBy: { select: { id: true, displayName: true } },
      },
    });

    if (!audit) throw new NotFoundException(`Audit ${id} not found`);

    // Attach live score calculation
    const sections = audit.sections as any[];
    const scoreResult = calculateScore(sections);

    return { ...audit, scoreResult };
  }

  // ── Create ────────────────────────────────────────────────────────

  async create(dto: CreateAuditDto, workspaceId: string, userId: string) {
    // Resolve template sections
    let templateSections = DEFAULT_SECTIONS;
    let templateId: string | undefined = dto.templateId;

    if (dto.templateId) {
      const template = await this.prisma.auditTemplate.findUnique({
        where: { id: dto.templateId },
      });
      if (!template) throw new NotFoundException(`Template ${dto.templateId} not found`);
      templateSections = (template.sections as any[]).map((s: any) => ({
        key:    s.key,
        label:  s.label,
        weight: s.weight ?? 0,
      }));
    } else {
      // Try to find the default template
      const defaultTemplate = await this.prisma.auditTemplate.findFirst({
        where: { isDefault: true },
      });
      if (defaultTemplate) templateId = defaultTemplate.id;
    }

    // Validate clientId / projectId belong to this workspace
    if (dto.clientId) {
      await this.assertClientExists(dto.clientId, workspaceId);
    }
    if (dto.projectId) {
      await this.assertProjectExists(dto.projectId, workspaceId);
    }

    const generalInfo = {
      ...(dto.generalInfo ?? {}),
      disclaimer: dto.generalInfo?.disclaimer
        ?? 'revisión de información pública, no es auditoría de seguridad',
    };

    // Initialise empty sections from template
    const sections = templateSections.map((s: {key:string;label:string;weight:number}) => ({
      key:          s.key,
      label:        s.label,
      weight:       s.weight,
      enabled:      true,
      completed:    false,
      score:        null,
      observations: '',
      evidenceUrls: [],
    }));

    const audit = await this.prisma.audit.create({
      data: {
        title:       dto.title,
        workspaceId,
        clientId:    dto.clientId,
        projectId:   dto.projectId,
        templateId,
        generalInfo: generalInfo as any,
        sections:    sections as any,
        status:      'DRAFT' as AuditStatus,
        createdById: userId,
      },
    });

    this.logger.log(`Audit created: ${audit.id} by user ${userId}`);
    return audit;
  }

  // ── Update metadata ───────────────────────────────────────────────

  async update(id: string, dto: UpdateAuditDto, workspaceId: string) {
    const existing = await this.assertAuditExists(id, workspaceId);
    if (dto.clientId) await this.assertClientExists(dto.clientId, workspaceId);
    if (dto.projectId) await this.assertProjectExists(dto.projectId, workspaceId);

    const existingInfo = existing.generalInfo !== null
      && typeof existing.generalInfo === 'object'
      && !Array.isArray(existing.generalInfo)
      ? existing.generalInfo as Record<string, unknown>
      : {};
    const data: Record<string, unknown> = {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.status !== undefined && { status: dto.status }),
      ...(dto.clientId !== undefined && { clientId: dto.clientId }),
      ...(dto.projectId !== undefined && { projectId: dto.projectId }),
      ...(dto.generalInfo !== undefined && {
        generalInfo: {
          ...existingInfo,
          ...dto.generalInfo,
          disclaimer: dto.generalInfo.disclaimer ?? existingInfo['disclaimer']
            ?? 'revisión de información pública, no es auditoría de seguridad',
        },
      }),
    };

    return this.prisma.audit.update({
      where: { id },
      data: { ...data, version: { increment: 1 } } as any,
    });
  }

  async reopen(id: string, workspaceId: string) {
    const audit = await this.assertAuditExists(id, workspaceId);
    if (audit.status !== 'DONE' && audit.status !== 'ARCHIVED') {
      throw new BadRequestException('Only completed or archived audits can be reopened');
    }

    return this.prisma.audit.update({
      where: { id },
      data: { status: 'IN_PROGRESS', version: { increment: 1 } },
    });
  }

  // ── Update sections (with optimistic locking) ─────────────────────

  async updateSections(
    id: string,
    dto: UpdateAuditSectionsDto,
    workspaceId: string,
  ) {
    const audit = await this.assertAuditExists(id, workspaceId);

    const isCompleted = audit.status === 'DONE' as AuditStatus || audit.status === 'ARCHIVED' as AuditStatus;
    if (isCompleted && !dto.configurationOnly) {
      throw new ForbiddenException('Cannot edit a completed or archived audit');
    }
    if (dto.configurationOnly && !isCompleted) {
      throw new BadRequestException('Package-only section changes are reserved for completed audits');
    }

    // Optimistic lock check
    if (audit.version !== dto.version) {
      throw new ConflictException(
        `Audit was modified by someone else. ` +
        `Your version: ${dto.version}, current: ${audit.version}. ` +
        `Please reload and try again.`,
      );
    }

    // Merge incoming section updates with existing stored sections
    const existingSections = (audit.sections as any[]) ?? [];
    if (dto.configurationOnly && !isPackageConfigurationOnly(existingSections, dto.sections)) {
      throw new ForbiddenException('Completed audits only allow changes to package section visibility');
    }
    const merged = mergeSections(existingSections, dto.sections);

    // Recalculate score
    const { finalScoreInt, isComplete } = calculateScore(merged);

    // Auto-advance to IN_PROGRESS on first save
    const newStatus =
      audit.status === 'DRAFT' as AuditStatus ? 'IN_PROGRESS' as AuditStatus : audit.status;

    const updated = await this.prisma.audit.update({
      where: { id },
      data: {
        sections:   merged as any,
        finalScore: finalScoreInt,
        status:     newStatus,
        version:    { increment: 1 }, // bump version
      },
    });

    const scoreResult = calculateScore(merged);
    return { ...updated, scoreResult, isComplete };
  }

  async removeCustomSection(
    id: string,
    dto: DeleteAuditSectionDto,
    workspaceId: string,
  ) {
    const audit = await this.assertAuditExists(id, workspaceId);
    if (audit.status === 'DONE' as AuditStatus || audit.status === 'ARCHIVED' as AuditStatus) {
      throw new ForbiddenException('Cannot edit a completed or archived audit');
    }
    if (audit.version !== dto.version) {
      throw new ConflictException(
        `Audit was modified by someone else. Your version: ${dto.version}, current: ${audit.version}. Please reload and try again.`,
      );
    }
    if (!dto.key.startsWith('custom_')) {
      throw new BadRequestException('Only custom audit sections can be removed');
    }

    const sections = (audit.sections as any[]) ?? [];
    if (!sections.some((section) => section.key === dto.key)) {
      throw new NotFoundException(`Custom section ${dto.key} not found`);
    }
    const remaining = sections.filter((section) => section.key !== dto.key);
    const scoreResult = calculateScore(remaining);
    const updated = await this.prisma.audit.update({
      where: { id },
      data: {
        sections: remaining as any,
        finalScore: scoreResult.finalScoreInt,
        version: { increment: 1 },
      },
    });

    return { ...updated, scoreResult };
  }

  // ── Submit (mark as DONE) ─────────────────────────────────────────

  async submit(id: string, workspaceId: string) {
    const audit = await this.assertAuditExists(id, workspaceId);

    if (audit.status === 'DONE' as AuditStatus) {
      throw new BadRequestException('Audit is already submitted');
    }

    const sections = (audit.sections as any[]) ?? [];
    const { scoredSections, totalSections, finalScoreInt } = calculateScore(sections);

    if (scoredSections === 0) {
      throw new BadRequestException('Cannot submit an audit with no scored sections');
    }

    if (scoredSections < totalSections) {
      this.logger.warn(
        `Audit ${id} submitted with ${scoredSections}/${totalSections} sections scored`,
      );
    }

    return this.prisma.audit.update({
      where: { id },
      data: {
        status:     'DONE' as AuditStatus,
        finalScore: finalScoreInt,
        version:    { increment: 1 },
      },
    });
  }

  // ── Soft delete ───────────────────────────────────────────────────

  async remove(id: string, workspaceId: string) {
    await this.assertAuditExists(id, workspaceId);
    return this.prisma.audit.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string, workspaceId: string) {
    const audit = await this.prisma.audit.findFirst({
      where: { id, workspaceId, deletedAt: { not: null } },
      select: { id: true },
    });
    if (!audit) throw new NotFoundException(`Archived audit ${id} not found`);
    return this.prisma.audit.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  // ── Templates ─────────────────────────────────────────────────────

  async findTemplates() {
    return this.prisma.auditTemplate.findMany({
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
        isDefault: true,
        sections: true,
      },
    });
  }

  // ── Stats ─────────────────────────────────────────────────────────

  async getStats(workspaceId: string) {
    const [total, byStatus, avgScore] = await this.prisma.$transaction([
      this.prisma.audit.count({ where: { workspaceId, deletedAt: null } }),
      this.prisma.audit.groupBy({
        by: ['status'],
        where: { workspaceId, deletedAt: null },
        orderBy: { status: 'asc' },
        _count: { status: true },
      }),
      this.prisma.audit.aggregate({
        where: { workspaceId, deletedAt: null, status: 'DONE' as AuditStatus, finalScore: { not: null } },
        _avg: { finalScore: true },
      }),
    ]);

    const statusMap = Object.fromEntries(
      byStatus.map((s: any) => [s.status, s._count?.status ?? 0]),
    );

    return {
      total,
      draft:      statusMap['DRAFT']       ?? 0,
      inProgress: statusMap['IN_PROGRESS'] ?? 0,
      done:       statusMap['DONE']        ?? 0,
      archived:   statusMap['ARCHIVED']    ?? 0,
      avgScore:   avgScore._avg.finalScore
        ? Math.round(avgScore._avg.finalScore * 10) / 10
        : null,
    };
  }

  // ── Private ───────────────────────────────────────────────────────

  private async assertAuditExists(id: string, workspaceId: string) {
    const audit = await this.prisma.audit.findFirst({
      where: { id, workspaceId, deletedAt: null },
    });
    if (!audit) throw new NotFoundException(`Audit ${id} not found`);
    return audit;
  }

  private async assertClientExists(clientId: string, workspaceId: string) {
    const c = await this.prisma.client.findFirst({
      where: { id: clientId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!c) throw new BadRequestException(`Client ${clientId} not found in this workspace`);
  }

  private async assertProjectExists(projectId: string, workspaceId: string) {
    const p = await this.prisma.project.findFirst({
      where: { id: projectId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!p) throw new BadRequestException(`Project ${projectId} not found in this workspace`);
  }
}
