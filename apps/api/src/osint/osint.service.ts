import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateSourceRegistryDto,
  QuerySourceRegistryDto,
  UpdateSourceRegistryDto,
} from './dto/source-registry.dto';

@Injectable()
export class OsintService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query: QuerySourceRegistryDto) {
    return this.prisma.sourceRegistry.findMany({
      where: {
        ...(query.country && { country: query.country }),
        ...(query.region && { region: query.region }),
      },
      orderBy: [{ country: 'asc' }, { region: 'asc' }, { sourceName: 'asc' }],
    });
  }

  create(dto: CreateSourceRegistryDto) {
    const data = {
      ...dto,
      ...(dto.lastVerifiedAt && { lastVerifiedAt: new Date(dto.lastVerifiedAt) }),
    };
    return this.prisma.sourceRegistry.create({ data });
  }

  async update(id: string, dto: UpdateSourceRegistryDto) {
    const source = await this.prisma.sourceRegistry.findUnique({ where: { id }, select: { id: true } });
    if (!source) throw new NotFoundException(`Source ${id} not found`);
    const data = {
      ...dto,
      ...(dto.lastVerifiedAt !== undefined && {
        lastVerifiedAt: dto.lastVerifiedAt ? new Date(dto.lastVerifiedAt) : null,
      }),
    };
    return this.prisma.sourceRegistry.update({ where: { id }, data });
  }
}
