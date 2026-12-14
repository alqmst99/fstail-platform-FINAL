// apps/web/components/reports/block-renderer.tsx
'use client';

import { GRADE_COLORS, GRADE_LABELS, type Grade } from '../../lib/audit-api';
import type { ReportBlock } from '../../lib/reports-api';
import { getAuditPackage, getAuditPackageAdditionalFields, parseAuditChecklist } from '../../lib/audit-packages';

interface BlockRendererProps {
  blocks: ReportBlock[];
  isPortal?: boolean;
}

export function BlockRenderer({ blocks, isPortal = false }: BlockRendererProps) {
  if (!blocks || blocks.length === 0) {
    return (
      <p className="text-sm text-surface-500 italic">
        This report has no content yet.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {blocks.map((block) => (
        <BlockItem key={block.id} block={block} isPortal={isPortal} />
      ))}
    </div>
  );
}

function BlockItem({ block, isPortal }: { block: ReportBlock; isPortal: boolean }) {
  switch (block.type) {
    case 'heading':
      return <HeadingBlock data={block.data} />;
    case 'text':
      return <TextBlock data={block.data} />;
    case 'audit_summary':
      return <AuditSummaryBlock data={block.data} isPortal={isPortal} />;
    case 'audit_comparison':
      return <AuditComparisonBlock data={block.data} />;
    case 'application_summary':
      return <ApplicationSummaryBlock data={block.data} />;
    case 'company_profile':
      return <CompanyProfileBlock data={block.data} />;
    case 'recommendations':
      return <RecommendationsBlock data={block.data} />;
    case 'divider':
      return <hr className="border-surface-700" />;
    default:
      return null;
  }
}

// ── Block components ──────────────────────────────────────────────────

function HeadingBlock({ data }: { data: Record<string, unknown> }) {
  const text = String(data['text'] ?? '');
  const level = Number(data['level'] ?? 2);
  const classes = [
    '',
    'text-2xl font-bold text-surface-50',
    'text-xl font-semibold text-surface-50',
    'text-lg font-semibold text-surface-100',
  ][Math.min(level, 3)] ?? 'text-base font-semibold text-surface-100';

  return <p className={classes}>{text}</p>;
}

function TextBlock({ data }: { data: Record<string, unknown> }) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-surface-300">
      {String(data['text'] ?? '')}
    </p>
  );
}

function CompanyProfileBlock({ data }: { data: Record<string, unknown> }) {
  const fields = Array.isArray(data['fields']) ? data['fields'].filter(isProfileField) : [];
  const citations = Array.isArray(data['citations']) ? data['citations'].filter(isCitation) : [];

  return (
    <section className="rounded-xl border border-surface-700 bg-surface-800 p-5">
      <dl className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label} className="report-profile-item min-w-0 border-b border-surface-700/70 pb-2">
            <dt className="text-xs font-medium text-surface-400">{field.label}</dt>
            <dd className="mt-1 break-words text-sm text-surface-100">
              {isPublicLinkField(field.label) && isValidHttpUrl(field.value)
                ? <a href={field.value} target="_blank" rel="noopener noreferrer" className="break-all text-sky-300 underline underline-offset-2">{field.value}</a>
                : field.value}
            </dd>
          </div>
        ))}
      </dl>
      {(data['sourceName'] || data['sourceDate'] || data['confidenceScore'] != null) && (
        <p className="mt-4 text-xs text-surface-300">
          Fuente: {String(data['sourceName'] || 'No indicada')} · Fecha: {String(data['sourceDate'] || 'No indicada')} · Confianza: {data['confidenceScore'] == null ? 'No indicada' : `${data['confidenceScore']}/100`}
        </p>
      )}
      {citations.length > 0 && (
        <div className="mt-4 border-t border-surface-700 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-surface-300">Fuentes y citas</h4>
          <ul className="mt-2 space-y-2">
            {citations.map((citation, index) => (
              <li key={`${citation.label}-${index}`} className="report-profile-item min-w-0 text-sm">
                <span className="mr-2 text-surface-300">{citation.label}:</span>
                <a href={citation.url} target="_blank" rel="noopener noreferrer" className="break-all text-sky-300 underline underline-offset-2">{citation.url}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
        {String(data['disclaimer'] ?? 'Revisión de información pública, no es auditoría de seguridad.')}
      </p>
    </section>
  );
}

function isProfileField(value: unknown): value is { label: string; value: string } {
  if (typeof value !== 'object' || value === null) return false;
  const field = value as Record<string, unknown>;
  return typeof field['label'] === 'string' && typeof field['value'] === 'string';
}

function isCitation(value: unknown): value is { label: string; url: string } {
  if (typeof value !== 'object' || value === null) return false;
  const citation = value as Record<string, unknown>;
  return typeof citation['label'] === 'string'
    && typeof citation['url'] === 'string'
    && isValidHttpUrl(citation['url']);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPublicLinkField(label: string): boolean {
  return ['Sitio web', 'Google Business', 'Fuente del decisor'].includes(label);
}

function AuditSummaryBlock({
  data,
  isPortal,
}: {
  data: Record<string, unknown>;
  isPortal: boolean;
}) {
  const grade = data['grade'] as Grade | null;
  const score = data['finalScore'] as number | null;
  const scoreScale = data['scoreScale'] === 100 ? 100 : 10;
  const sections = ((data['sections'] as any[]) ?? []).filter((section) => section.enabled !== false);
  const color = grade ? GRADE_COLORS[grade] : '#64748b';
  const auditPackage = getAuditPackage(typeof data['auditPackageId'] === 'string' ? data['auditPackageId'] : undefined);
  const checklist = parseAuditChecklist(typeof data['auditChecklistJson'] === 'string' ? data['auditChecklistJson'] : undefined);
  const socialLinks = typeof data['socialLinks'] === 'string'
    ? data['socialLinks'].split(/\r?\n/).map((value) => value.trim()).filter(isHttpUrl)
    : [];
  const websiteUrl = typeof data['websiteUrl'] === 'string' ? data['websiteUrl'] : '';
  const websiteUrlIsPublic = isHttpUrl(websiteUrl);

  return (
    <div className="rounded-lg border border-surface-700 bg-surface-800 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-surface-700 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-surface-50">
            {String(data['title'] ?? 'Audit')}
          </h3>
          {Boolean(data['clientName']) && (
  <p className="text-xs text-surface-400 mt-0.5">
    {String(data['clientName'])}
  </p>
)}
        </div>
        <div className="flex items-center gap-4 sm:justify-end">
          {score !== null && (
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums" style={{ color }}>
                {score !== null && scoreScale === 10 ? Math.round(score * 10) : score}
                <span className="text-sm font-normal text-surface-300">/{scoreScale}</span>
              </p>
              {grade && (
                <p className="text-xs" style={{ color }}>
                  {grade} — {GRADE_LABELS[grade]}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="border-b border-surface-700 bg-amber-500/10 px-5 py-3 text-xs text-amber-100">
        {String(data['disclaimer'] ?? 'Revisión de información pública; no es una auditoría de seguridad.')}
      </p>

      {(websiteUrl || data['digitalPresenceUnavailable'] === true || socialLinks.length > 0) && (
        <section className="grid gap-3 border-b border-surface-700 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-surface-400">Presencia web</p>
            {data['digitalPresenceUnavailable'] === true ? (
              <p className="mt-1 text-surface-200">No tiene página web</p>
            ) : websiteUrl && websiteUrlIsPublic ? (
              <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-sky-300 underline underline-offset-2">
                {websiteUrl}
              </a>
            ) : websiteUrl ? (
              <p className="mt-1 break-all text-surface-200">{websiteUrl}</p>
            ) : (
              <p className="mt-1 text-surface-300">Sin URL registrada</p>
            )}
          </div>
          {socialLinks.length > 0 && (
            <div className="min-w-0">
              <p className="text-xs font-medium text-surface-400">Redes sociales públicas del negocio</p>
              <ul className="mt-1 space-y-1">
                {socialLinks.map((url) => (
                  <li key={url} className="break-all">
                    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2">
                      {url}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {auditPackage && (
        <section className="border-b border-surface-700 px-4 py-4 sm:px-5">
          <h4 className="text-sm font-semibold text-surface-100">
            {auditPackage.label} · {auditPackage.price}
          </h4>
          {checklist.error && <p className="mt-2 text-xs text-amber-200">{checklist.error}</p>}
          {!checklist.error && (
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {getAuditPackageAdditionalFields(auditPackage.id).flatMap((field) => {
                const value = checklist.values[field.key];
                if (!value) return [];
                return (
                  <div key={field.key} className="report-profile-item min-w-0 border-b border-surface-700/70 pb-2">
                    <dt className="text-xs font-medium text-surface-400">{field.label}</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-surface-200">
                      {field.kind === 'checkbox' && value === 'true' ? 'Confirmado' : value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </section>
      )}

      {/* Section scores */}
      {sections.length > 0 && (
        <div className="divide-y divide-surface-700/50">
          {sections.map((s: any) => {
            const sScore = s.score as number | null;
            const barPct = sScore !== null ? (sScore / 10) * 100 : 0;
            const barColor =
              sScore === null ? '#334155' :
              sScore >= 7 ? '#10b981' :
              sScore >= 5 ? '#f59e0b' : '#ef4444';

            return (
              <div key={s.key} className="px-5 py-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-surface-300">{s.label}</span>
                  <span className="text-sm font-mono font-bold tabular-nums text-surface-200">
                    {sScore !== null ? `${sScore}/10` : '—'}
                  </span>
                </div>
                {/* Score bar */}
                <div className="h-1.5 w-full rounded-full bg-surface-700">
                  <div
                    className="h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${barPct}%`, backgroundColor: barColor }}
                  />
                </div>
                {/* Observations — show in portal, hide in builder */}
                {isPortal && s.observations && (
                  <p className="mt-1.5 text-xs text-surface-500 leading-relaxed">
                    {s.observations}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AuditComparisonBlock({ data }: { data: Record<string, unknown> }) {
  const scores = (data['scores'] as any[]) ?? [];
  if (scores.length === 0) return null;

  const scoreScale = data['scoreScale'] === 100 ? 100 : 10;
  const max = Math.max(...scores.map((s) => s.score ?? 0), scoreScale);

  return (
    <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
      <h3 className="mb-4 text-sm font-semibold text-surface-300 uppercase tracking-wider">
        Comparison
      </h3>
      <div className="space-y-3">
        {scores.map((s: any) => {
          const normalizedScore = s.score !== null && scoreScale === 10 ? Math.round(s.score * 10) : s.score;
          const pct = normalizedScore !== null ? (normalizedScore / max) * 100 : 0;
          return (
            <div key={s.id}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-surface-300 truncate max-w-xs">{s.title}</span>
                <span className="text-sm font-bold font-mono text-gold-400 tabular-nums ml-3">
                  {normalizedScore ?? '—'}/{scoreScale}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-700">
                <div
                  className="h-2 rounded-full bg-gold-500 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RecommendationsBlock({ data }: { data: Record<string, unknown> }) {
  const items = (data['items'] as string[]) ?? [];

  return (
    <div className="rounded-lg border border-surface-700 bg-surface-800 p-5">
      <h3 className="mb-3 text-sm font-semibold text-surface-300 uppercase tracking-wider">
        Recommendations
      </h3>
      {items.length === 0 ? (
        <p className="text-sm italic text-surface-600">No recommendations added yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-surface-300">
              <span className="mt-0.5 text-gold-500 flex-shrink-0">→</span>
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ApplicationSummaryBlock({ data }: { data: Record<string, unknown> }) {
  const rows = (data['applications'] as any[]) ?? [];
  const metrics: Array<[string, unknown]> = [
    ['Total', data['total']],
    ['Ganadas', data['won']],
    ['Perdidas', data['lost']],
    ['Abiertas', data['open']],
    ['Conversión', `${data['conversionRate'] ?? 0}%`],
    ['Oferta media', `$${data['averageSubmitted'] ?? 0}`],
  ];

  return (
    <div className="rounded-lg border border-surface-700 bg-surface-800 p-5 space-y-4">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-surface-300">Informe de postulaciones</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-md bg-surface-900 p-3">
            <div className="text-xs text-surface-500">{label}</div>
            <div className="mt-1 text-lg font-semibold text-surface-100">{String(value ?? '—')}</div>
          </div>
        ))}
      </div>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-surface-500"><tr><th className="py-2">Proyecto</th><th>Estado</th><th>Oferta</th><th>Ganador</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id} className="border-t border-surface-700"><td className="py-2 text-surface-200">{row.title}</td><td>{row.status}</td><td>${row.submittedPrice}</td><td>{row.winnerBidPrice == null ? '—' : `$${row.winnerBidPrice}`}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
