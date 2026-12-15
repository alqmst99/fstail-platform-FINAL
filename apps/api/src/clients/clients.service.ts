// src/clients/clients.service.ts
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { paginate } from '../common/dto/pagination.dto';
import type { CreateClientDto, UpdateClientDto, QueryClientsDto } from './dto/client.dto';
import type { AuthUser } from '@fstail/types';
type Role = 'SUPER_ADMIN' | 'ADMIN' | 'ANALYST' | 'CLIENT';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── List ──────────────────────────────────────────────────────────

  async findAll(workspaceId: string, query: QueryClientsDto) {
    const where = {
      workspaceId,
      deletedAt: query.archived ? { not: null } : null,
      ...(query.status && { status: query.status }),
      ...(query.country && { country: query.country }),
      ...(query.state && { state: query.state }),
      ...(query.city && { city: query.city }),
      ...(query.industry && { industry: query.industry }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' as const } },
          { email: { contains: query.search, mode: 'insensitive' as const } },
          { phone: { contains: query.search, mode: 'insensitive' as const } },
          { country: { contains: query.search, mode: 'insensitive' as const } },
          { state: { contains: query.search, mode: 'insensitive' as const } },
          { city: { contains: query.search, mode: 'insensitive' as const } },
          { industry: { contains: query.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.client.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.pageSize,
        select: {
          id: true,
          name: true,
          country: true,
          state: true,
          city: true,
          email: true,
          phone: true,
          website: true,
          contact: true,
          industry: true,
          audited: true,
          detectedProblem: true,
          possibleService: true,
          allowedChannel: true,
          prospectState: true,
          nextAction: true,
          classification: true,
          status: true,
          notes: true,
          metadata: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { projects: true, audits: true } },
        },
      }),
      this.prisma.client.count({ where }),
    ]);

    return paginate(data, total, query);
  }

  async getFilterOptions(workspaceId: string) {
    const where = { workspaceId, deletedAt: null };
    const [countries, states, cities, industries] = await this.prisma.$transaction([
      this.prisma.client.groupBy({
        by: ['country'],
        where: { ...where, country: { not: null } },
        orderBy: { country: 'asc' },
      }),
      this.prisma.client.groupBy({
        by: ['state'],
        where: { ...where, state: { not: null } },
        orderBy: { state: 'asc' },
      }),
      this.prisma.client.groupBy({
        by: ['city'],
        where: { ...where, city: { not: null } },
        orderBy: { city: 'asc' },
      }),
      this.prisma.client.groupBy({
        by: ['industry'],
        where: { ...where, industry: { not: null } },
        orderBy: { industry: 'asc' },
      }),
    ]);

    return {
      countries: countries.map(({ country }) => country).filter((value): value is string => Boolean(value)),
      states: states.map(({ state }) => state).filter((value): value is string => Boolean(value)),
      cities: cities.map(({ city }) => city).filter((value): value is string => Boolean(value)),
      industries: industries.map(({ industry }) => industry).filter((value): value is string => Boolean(value)),
    };
  }

  // ── Find one ──────────────────────────────────────────────────────

  async findOne(id: string, workspaceId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: {
        _count: { select: { projects: true, audits: true } },
        projects: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            status: true,
            createdAt: true,
          },
        },
        audits: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            id: true,
            title: true,
            status: true,
            finalScore: true,
            createdAt: true,
          },
        },
      },
    });

    if (!client) throw new NotFoundException(`Client ${id} not found`);
    return client;
  }

  // ── Create ────────────────────────────────────────────────────────

  async create(dto: CreateClientDto, workspaceId: string, userId: string) {
    const metadata = (dto.metadata ?? {}) as Record<string, unknown>;
    return this.prisma.client.create({
      data: {
        ...dto,
        country: dto.country ?? this.metadataString(metadata.country),
        state: dto.state ?? this.metadataString(metadata.state),
        city: dto.city ?? this.metadataString(metadata.city),
        workspaceId,
        createdById: userId,
        metadata: metadata as any,
      },
    });
  }

  // ── Update ────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateClientDto, workspaceId: string) {
    const existing = await this.prisma.client.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true, metadata: true },
    });
    if (!existing) throw new NotFoundException(`Client ${id} not found`);

    const currentMetadata =
      existing.metadata !== null &&
      typeof existing.metadata === 'object' &&
      !Array.isArray(existing.metadata)
        ? existing.metadata
        : {};
    const metadata = dto.metadata === undefined
      ? undefined
      : { ...currentMetadata, ...dto.metadata } as Prisma.InputJsonObject;
    const sourceMetadata = metadata ?? currentMetadata;
    const location = {
      ...(dto.country !== undefined || dto.metadata?.country !== undefined
        ? { country: dto.country ?? this.metadataString(sourceMetadata.country) }
        : {}),
      ...(dto.state !== undefined || dto.metadata?.state !== undefined
        ? { state: dto.state ?? this.metadataString(sourceMetadata.state) }
        : {}),
      ...(dto.city !== undefined || dto.metadata?.city !== undefined
        ? { city: dto.city ?? this.metadataString(sourceMetadata.city) }
        : {}),
    };

    return this.prisma.client.update({
      where: { id },
      data: { ...dto, ...location, ...(metadata ? { metadata } : {}) } as any,
    });
  }

  // ── Soft delete ───────────────────────────────────────────────────

  async remove(id: string, workspaceId: string, user: AuthUser) {
    await this.assertExists(id, workspaceId);

    // Only ADMIN+ can delete clients
    if (user.role === 'ANALYST' || user.role === 'CLIENT') {
      throw new ForbiddenException('Insufficient permissions to delete clients');
    }

    return this.prisma.client.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string, workspaceId: string, user: AuthUser) {
    const client = await this.prisma.client.findFirst({
      where: { id, workspaceId, deletedAt: { not: null } },
      select: { id: true },
    });
    if (!client) throw new NotFoundException(`Archived client ${id} not found`);
    if (user.role === 'ANALYST' || user.role === 'CLIENT') {
      throw new ForbiddenException('Insufficient permissions to restore clients');
    }

    return this.prisma.client.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  // ── Stats ─────────────────────────────────────────────────────────

  async getStats(workspaceId: string) {
    const [total, byStatus] = await this.prisma.$transaction([
      this.prisma.client.count({
        where: { workspaceId, deletedAt: null },
      }),
      this.prisma.client.groupBy({
        by: ['status'],
        where: { workspaceId, deletedAt: null },
          orderBy: { status: 'asc' },
          _count: { status: true },
      }),
    ]);

    const statusMap = Object.fromEntries(
        byStatus.map((s: any) => [s.status, s._count?.status ?? 0]),
    );

    return {
      total,
      leads: statusMap['LEAD'] ?? 0,
      active: statusMap['ACTIVE'] ?? 0,
      inactive: statusMap['INACTIVE'] ?? 0,
      archived: statusMap['ARCHIVED'] ?? 0,
    };
  }

  // ── Private ───────────────────────────────────────────────────────

  private async assertExists(id: string, workspaceId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException(`Client ${id} not found`);
    return client;
  }

  private metadataString(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }
}
