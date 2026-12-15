import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuditService } from '../audit.service';

describe('AuditService.removeCustomSection', () => {
  const storedSections = [
    {
      key: 'performance',
      label: 'Performance',
      weight: 100,
      enabled: true,
      score: 8,
      observations: '',
      evidenceUrls: [],
    },
    {
      key: 'custom_123',
      label: 'Otra sección',
      weight: 0,
      enabled: true,
      score: null,
      observations: '',
      evidenceUrls: [],
    },
  ];

  function createService(status = 'IN_PROGRESS') {
    const audit = {
      id: 'audit-id',
      status,
      version: 3,
      sections: storedSections,
    };
    const prisma = Object.assign(Object.create(null), {
      audit: {
        findFirst: jest.fn().mockResolvedValue(audit),
        update: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ ...audit, ...data, version: 4 }),
        ),
      },
    });
    return {
      service: new AuditService(prisma),
      update: prisma.audit.update,
    };
  }

  it('removes a custom section and recalculates the saved score', async () => {
    const { service, update } = createService();

    const result = await service.removeCustomSection(
      'audit-id',
      { key: 'custom_123', version: 3 },
      'workspace-id',
    );

    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        sections: [storedSections[0]],
        finalScore: 8,
        version: { increment: 1 },
      }),
    }));
    expect(result.scoreResult.finalScore).toBe(8);
  });

  it('rejects removing a built-in section', async () => {
    const { service, update } = createService();

    await expect(service.removeCustomSection(
      'audit-id',
      { key: 'performance', version: 3 },
      'workspace-id',
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects changes to a completed audit', async () => {
    const { service, update } = createService('DONE');

    await expect(service.removeCustomSection(
      'audit-id',
      { key: 'custom_123', version: 3 },
      'workspace-id',
    )).rejects.toBeInstanceOf(ForbiddenException);
    expect(update).not.toHaveBeenCalled();
  });
});
