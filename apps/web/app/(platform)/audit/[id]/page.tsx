// apps/web/app/(platform)/audit/[id]/page.tsx
// Server component shell — fetches audit, renders client section editor.

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { StatusBadge } from '../../../../components/ui/status-badge';
import { AuditDetailClient } from '../../../../components/audit/audit-detail-client';
import type { Metadata } from 'next';
import { serverApiFetch } from '../../../../lib/server-api';
import { ArchiveRecordButton } from '../../../../components/archive-record-button';

async function fetchAudit(id: string) {
  const res = await serverApiFetch(`/audits/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to load audit');
  return res.json();
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const audit = await fetchAudit(params.id);
  return { title: audit?.title ?? 'Audit' };
}

export default async function AuditDetailPage({ params }: { params: { id: string } }) {
  const audit = await fetchAudit(params.id);
  if (!audit) notFound();

  const isDone = audit.status === 'DONE' || audit.status === 'ARCHIVED';

  return (
    <div className="flex h-full flex-col">

      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-surface-700 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <Link href="/audit" className="shrink-0 text-sm text-surface-300 hover:text-surface-100">
            ← Auditorías
          </Link>
          <span className="text-surface-400">/</span>
          <h1 className="min-w-0 flex-1 break-words text-base font-semibold text-surface-50 sm:text-lg">{audit.title}</h1>
          <StatusBadge status={audit.status} />
        </div>
        <div className="min-w-0">
          {audit.client && (
            <Link
              href={`/crm/clients/${audit.client.id}`}
              className="block truncate text-xs text-surface-300 hover:text-gold-300"
            >
              {audit.client.name}
            </Link>
          )}
        </div>
        <ArchiveRecordButton type="audit" id={audit.id} redirectTo="/audit" />
      </div>

      {/* Client section editor with live score */}
      <div className="flex-1 overflow-auto">
        <AuditDetailClient audit={audit} />
      </div>
    </div>
  );
}
