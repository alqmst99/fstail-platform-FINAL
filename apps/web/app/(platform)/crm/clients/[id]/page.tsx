// apps/web/app/(platform)/crm/clients/[id]/page.tsx
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { StatusBadge } from '../../../../../components/ui/status-badge';
import { OsintReportButton } from '../../../../../components/crm/osint-report-button';
import { calculateOsintScore } from '../../../../../lib/osint-research';
import type { Metadata } from 'next';
import { serverApiFetch } from '../../../../../lib/server-api';
import { ArchiveRecordButton } from '../../../../../components/archive-record-button';

async function fetchClient(id: string) {
  const res = await serverApiFetch(`/clients/${id}`);

  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to load client');
  return res.json();
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const client = await fetchClient(params.id);
  return { title: client?.name ?? 'Client' };
}

export default async function ClientDetailPage({ params }: { params: { id: string } }) {
  const client = await fetchClient(params.id);
  if (!client) notFound();

  return (
    <div className="flex h-full flex-col">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-surface-700 px-6 py-4">
        <div className="flex items-center gap-3">
          <Link href="/crm/clients" className="text-surface-300 hover:text-surface-100 text-sm">
            ← Clientes
          </Link>
          <span className="text-surface-400">/</span>
          <h1 className="text-lg font-semibold text-surface-50">{client.name}</h1>
          <StatusBadge status={client.status} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ArchiveRecordButton type="client" id={client.id} redirectTo="/crm/clients" />
          <OsintReportButton clientId={client.id} />
          <Link
            href={`/crm/clients/${client.id}/osint`}
            className="rounded-md border border-gold-500/50 px-3 py-1.5 text-sm font-medium text-gold-200 hover:bg-gold-500/10 transition"
          >
            Abrir investigación OSINT
          </Link>
          <Link
            href={`/crm/clients/${client.id}/edit`}
            className="rounded-md border border-surface-600 px-3 py-1.5 text-sm text-surface-300 hover:bg-surface-800 transition"
          >
            Editar todo
          </Link>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-4xl space-y-6">

          {/* Info card */}
          <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
            <h2 className="mb-4 text-sm font-medium text-surface-200 uppercase tracking-wider">
              Datos de empresa y contacto
            </h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[
                { label: 'Email', value: client.metadata?.emailUnavailable ? 'No tiene email' : client.email },
                { label: 'Phone', value: client.phone },
                { label: 'País', value: client.country || client.metadata?.country },
                { label: 'Estado / provincia', value: client.state || client.metadata?.state },
                { label: 'Ciudad', value: client.city || client.metadata?.city },
                { label: 'Sitio / producto digital', value: client.metadata?.digitalPresenceUnavailable ? 'No tiene web/producto digital' : client.metadata?.digitalProductType || 'Sin tipo registrado' },
                { label: 'URL', value: client.website },
                { label: 'Industria', value: client.industry || client.metadata?.industry },
                {
                  label: 'Auditado',
                  value: client.audited === 'AUDITED'
                    ? 'Auditado'
                    : client.audited === 'NOT_AUDITED'
                      ? 'No Auditado'
                      : client.metadata?.audited
                        ? 'Auditado'
                        : '—',
                },
              ].map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-xs text-surface-300">{label}</dt>
                  <dd className="mt-0.5 text-sm text-surface-100">
                    {value ? (
                      label === 'URL' && /^https?:\/\//i.test(String(value)) ? (
                        <a href={value} target="_blank" rel="noopener noreferrer"
                          className="text-gold-400 hover:text-gold-300">
                          {value}
                        </a>
                      ) : value
                    ) : (
                      <span className="text-surface-400">—</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {client.notes && (
              <div className="mt-4 border-t border-surface-700 pt-4">
                <dt className="text-xs text-surface-300">Notas</dt>
                <dd className="mt-1 text-sm text-surface-300 whitespace-pre-wrap">{client.notes}</dd>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
            <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-surface-300">
              Prospección y seguimiento
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                { label: 'Problema detectado', value: client.detectedProblem || client.metadata?.detectedProblem },
                { label: 'Servicio posible', value: client.possibleService || client.metadata?.possibleService },
                {
                  label: 'Canal permitido',
                  value: client.allowedChannel
                    ? (                    { INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook', CELL_PHONE: 'Teléfono', LINKEDIN: 'LinkedIn · revisar términos', EMAIL: 'Email · revisar reglas', WHATSAPP: 'WhatsApp · solo con opt-in', MANUAL_REVIEW: 'Revisión manual requerida', NONE: 'No contactar' } as Record<string, string>)[client.allowedChannel]
                    : client.metadata?.allowedChannel,
                },
                {
                  label: 'Estado',
                  value: client.prospectState
                    ? ({
                      REJECTED: 'Rejected',
                      ACCEPTED: 'Accepted',
                      FEEDBACK: 'Feedback',
                      NON_RESPONSE: 'Non responce',
                      CONTACTED_1: 'Contacted_1',
                      CONTACTED_2: 'Contacted_2',
                      CONTACTED_3: 'Contacted_3',
                    } as Record<string, string>)[client.prospectState]
                    : client.metadata?.prospectState,
                },
                { label: 'Próxima acción', value: client.nextAction || client.metadata?.nextAction },
                { label: 'Mercado', value: client.metadata?.market },
                {
                  label: 'Categoría',
                  value: client.classification
                    ? ({
                      TARGET: 'Target',
                      ALTERNATIVE: 'Alternative',
                      REFERENCE: 'Reference',
                      UNCLASSIFIED: 'Sin clasificar',
                    } as Record<string, string>)[client.classification]
                    : client.metadata?.leadCategory,
                },
              ].map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-xs text-surface-300">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-surface-200">
                    {value ? String(value) : '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
            <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-surface-200">
              Evidencia OSINT pública
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'Razón social pública', value: client.metadata?.legalName },
                { label: 'Nombre comercial', value: client.metadata?.tradeName },
                { label: 'Dominio', value: client.metadata?.domain },
                { label: 'Fuente primaria', value: client.metadata?.sourceName },
                { label: 'Fecha de captura', value: client.metadata?.sourceDate },
                {
                  label: 'Puntaje de cobertura OSINT',
                  value: calculateOsintScore(client.metadata?.osintResearch) === null
                    ? 'Sin iniciar'
                    : `${calculateOsintScore(client.metadata?.osintResearch)}/100`,
                },
                { label: 'Retención hasta', value: client.metadata?.retentionUntil },
                { label: 'Confianza', value: client.metadata?.confidenceScore == null ? null : `${client.metadata.confidenceScore}/100` },
                { label: 'Email negocio verificado', value: client.metadata?.businessEmailVerified ? 'Sí' : 'No verificado' },
                { label: 'Google Business', value: client.metadata?.googleBusinessUrl },
                { label: 'Reseñas', value: client.metadata?.reviewsScore == null ? null : `${client.metadata.reviewsScore}/5 · ${client.metadata.reviewsCount ?? 0}` },
                { label: 'WhatsApp público', value: client.metadata?.publicWhatsApp },
                { label: 'Licencia profesional', value: client.metadata?.professionalLicense },
                { label: 'Permisos recientes', value: client.metadata?.recentPermits },
                { label: 'Stack visible', value: client.metadata?.detectedStack },
                { label: 'PageSpeed', value: client.metadata?.pageSpeedScore == null ? null : `${client.metadata.pageSpeedScore}/100` },
                { label: 'SSL visible', value: client.metadata?.sslOk == null ? 'Sin revisar' : client.metadata.sslOk ? 'Válido' : 'Problema visible' },
                { label: 'Formulario / reserva visible', value: client.metadata?.visibleLeadForm == null ? 'Sin revisar' : client.metadata.visibleLeadForm ? 'Sí' : 'No' },
                { label: 'Decisor publicado por empresa', value: client.metadata?.publicDecisionMaker },
                { label: 'Fuente del nombre público', value: client.metadata?.decisionMakerSource },
              ].map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-xs text-surface-300">{label}</dt>
                  <dd className="mt-1 break-words text-sm text-surface-100">
                    {value ? (
                      (label === 'Google Business' || label === 'Fuente del nombre público') && /^https?:\/\//i.test(String(value))
                        ? <a href={String(value)} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2">{String(value)}</a>
                        : String(value)
                    ) : '—'}
                  </dd>
                </div>
              ))}
            </dl>
            {client.metadata?.fieldCitations && (
              <div className="mt-4 border-t border-surface-700 pt-4">
                <dt className="text-xs text-surface-300">Citas por campo</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-surface-100">{client.metadata.fieldCitations}</dd>
              </div>
            )}
            {client.metadata?.optOut && (
              <p className="mt-4 rounded-lg border border-red-400/40 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                No contactar{client.metadata.optOutDate ? ` · desde ${client.metadata.optOutDate}` : ''}
              </p>
            )}
          </div>

          {/* Projects */}
          <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-surface-200 uppercase tracking-wider">
                Proyectos ({client.projects.length})
              </h2>
              <Link
                href={`/crm/projects/new?clientId=${client.id}`}
                className="text-xs text-gold-500 hover:text-gold-400"
              >
                + Agregar proyecto
              </Link>
            </div>
            {client.projects.length === 0 ? (
              <p className="text-sm text-surface-300">Todavía no hay proyectos.</p>
            ) : (
              <div className="space-y-2">
                {client.projects.map((p: any) => (
                  <Link
                    key={p.id}
                    href={`/crm/projects/${p.id}`}
                    className="flex items-center justify-between rounded-md border border-surface-700 px-3 py-2 hover:bg-surface-700/50 transition"
                  >
                    <span className="text-sm text-surface-100">{p.title}</span>
                    <StatusBadge status={p.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent audits */}
          <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-surface-200 uppercase tracking-wider">
                Auditorías recientes
              </h2>
              <Link
                href={`/audit/new?clientId=${client.id}`}
                className="text-xs text-gold-500 hover:text-gold-400"
              >
                + Nueva auditoría
              </Link>
            </div>
            {client.audits.length === 0 ? (
              <p className="text-sm text-surface-300">Todavía no hay auditorías.</p>
            ) : (
              <div className="space-y-2">
                {client.audits.map((a: any) => (
                  <Link
                    key={a.id}
                    href={`/audit/${a.id}`}
                    className="flex items-center justify-between rounded-md border border-surface-700 px-3 py-2 hover:bg-surface-700/50 transition"
                  >
                    <span className="text-sm text-surface-100">{a.title}</span>
                    <div className="flex items-center gap-3">
                      {a.finalScore !== null && (
                        <span className="text-sm font-mono font-bold text-gold-400">
                          {Math.round(a.finalScore * 10)}/100
                        </span>
                      )}
                      <StatusBadge status={a.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
