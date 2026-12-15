'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { auditApi } from '../lib/audit-api';
import { clientsApi, projectsApi } from '../lib/crm-api';
import { reportsApi } from '../lib/reports-api';
import { useAuth } from '../lib/use-auth';

type RecordType = 'audit' | 'client' | 'project' | 'report';

interface ArchiveRecordButtonProps {
  type: RecordType;
  id: string;
  archived?: boolean;
  redirectTo?: string;
}

const recordNames: Record<RecordType, string> = {
  audit: 'la auditoría',
  client: 'el cliente',
  project: 'el proyecto',
  report: 'el informe',
};

export function ArchiveRecordButton({
  type,
  id,
  archived = false,
  redirectTo,
}: ArchiveRecordButtonProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN') return null;

  async function handleAction() {
    if (!archived && !window.confirm(`¿Querés mover ${recordNames[type]} a la papelera? Podrás restaurarlo después.`)) {
      return;
    }

    setBusy(true);
    setError('');
    try {
      if (archived) {
        await restoreRecord();
      } else {
        await archiveRecord();
      }

      if (redirectTo) {
        router.push(redirectTo);
      } else {
        window.location.reload();
      }
    } catch (actionError: unknown) {
      setError(actionError instanceof Error ? actionError.message : 'No se pudo completar la acción.');
      setBusy(false);
    }
  }

  async function archiveRecord() {
    if (type === 'audit') return auditApi.delete(id);
    if (type === 'client') return clientsApi.delete(id);
    if (type === 'project') return projectsApi.delete(id);
    return reportsApi.delete(id);
  }

  async function restoreRecord() {
    if (type === 'audit') return auditApi.restore(id);
    if (type === 'client') return clientsApi.restore(id);
    if (type === 'project') return projectsApi.restore(id);
    return reportsApi.restore(id);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleAction()}
        className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm font-medium transition disabled:cursor-wait disabled:opacity-50 ${
          archived
            ? 'border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/10'
            : 'border-red-400/40 text-red-200 hover:bg-red-500/10'
        }`}
      >
        {busy ? 'Procesando…' : archived ? 'Restaurar' : 'Archivar'}
      </button>
      {error && <span role="alert" className="max-w-56 text-xs text-red-300">{error}</span>}
    </div>
  );
}
