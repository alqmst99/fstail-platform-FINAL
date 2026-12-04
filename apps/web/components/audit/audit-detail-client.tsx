'use client';
// apps/web/components/audit/audit-detail-client.tsx
// Owns the mutable audit state — score ring updates live as sections are saved.

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SectionEditor } from './section-editor';
import { ScoreDisplay } from './score-display';
import { auditApi, type AuditDetail } from '../../lib/audit-api';

interface AuditDetailClientProps {
  audit: AuditDetail;
}

export function AuditDetailClient({ audit: initialAudit }: AuditDetailClientProps) {
  const [audit, setAudit] = useState<AuditDetail>(initialAudit);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const router = useRouter();

  const isDone = audit.status === 'DONE' || audit.status === 'ARCHIVED';

  function exportJson() {
    downloadFile(
      `${exportName(audit.title)}.json`,
      'application/json;charset=utf-8',
      JSON.stringify(audit, null, 2),
    );
  }

  function exportCsv() {
    const info = audit.generalInfo ?? {};
    const rows = [
      ['Auditoría', 'Cliente', 'Sitio web', 'Industria', 'Objetivo', 'Contexto', 'Herramienta', 'Completada', 'Puntaje', 'Hallazgos y recomendaciones', 'Evidencias'],
      ...audit.sections.map((section) => [
        audit.title,
        audit.client?.name ?? '',
        info.websiteUrl ?? '',
        info.industry ?? '',
        info.objective ?? '',
        info.context ?? '',
        section.label,
        section.completed ? 'Sí' : 'No',
        section.score ?? '',
        section.observations,
        (section.evidenceUrls ?? []).join('\n'),
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
    downloadFile(`${exportName(audit.title)}.csv`, 'text/csv;charset=utf-8', csv);
  }

  async function handleSubmit() {
    if (!confirm('Mark this audit as complete? This cannot be undone.')) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await auditApi.submit(audit.id);
      router.refresh(); // re-fetch server component to show DONE status
    } catch (err: any) {
      setSubmitError(err.message ?? 'Failed to submit audit');
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-full">

      {/* Left — sections */}
      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-2xl space-y-6">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-surface-100">Auditoría web</h2>
              <p className="mt-1 text-xs text-surface-500">
                Exportá los datos completos para compartirlos o trabajarlos en otra herramienta.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={exportJson}
                className="rounded-md border border-surface-600 px-3 py-2 text-xs font-medium text-surface-200 hover:border-gold-500 hover:text-gold-300"
              >
                Descargar JSON
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="rounded-md border border-surface-600 px-3 py-2 text-xs font-medium text-surface-200 hover:border-gold-500 hover:text-gold-300"
              >
                Descargar CSV (Excel)
              </button>
            </div>
          </div>

          <details className="rounded-lg border border-gold-500/30 bg-gold-500/5 px-5 py-4 text-sm text-surface-300">
            <summary className="cursor-pointer font-semibold text-gold-400">Guía rápida para auditar en español</summary>
            <div className="mt-3 space-y-3 leading-relaxed">
              <p><strong className="text-surface-100">1. Prepará la revisión.</strong> Abrí la URL en incógnito, anotá fecha, dispositivo, viewport y objetivo del cliente. No guardes contraseñas, tokens ni datos privados.</p>
              <p><strong className="text-surface-100">2. Recorré el sitio.</strong> Probá Home, navegación, servicios, portfolio, contacto, formularios, footer y responsive en móvil, tablet y escritorio.</p>
              <p><strong className="text-surface-100">3. Medí lo técnico.</strong> Usá PageSpeed/Lighthouse para performance, WAVE para accesibilidad, DevTools para consola y Network, y SecurityHeaders para headers.</p>
              <p><strong className="text-surface-100">4. Capturá y adjuntá evidencia.</strong> Guardá la imagen como <code className="text-gold-300">cliente/AAAA-MM-DD/seccion-hallazgo.png</code>. Subila a la carpeta del cliente en Drive/Cloudinary, elegí acceso de lectura para quien tenga el enlace, copiá el link y pegalo en “Evidencias” dentro de la sección correspondiente, una URL por línea.</p>
              <p><strong className="text-surface-100">5. Escribí el hallazgo.</strong> Indicá qué falla, cómo reproducirlo, a quién afecta, impacto y recomendación. Priorizá alta si bloquea conversión o seguridad, media si degrada la experiencia y baja si es una mejora.</p>
              <p><strong className="text-surface-100">6. Cerrá y archivá.</strong> Revisá que cada score tenga observación y evidencia cuando corresponda. Enviá la auditoría, generá el informe y archivala cuando no tenga acciones pendientes.</p>
            </div>
          </details>

          {/* General info (read-only for now) */}
          {audit.generalInfo && Object.keys(audit.generalInfo).length > 0 && (
            <div className="rounded-lg border border-surface-700 bg-surface-800/50 px-5 py-4">
              <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-surface-400">
                General info
              </h2>
              <dl className="grid grid-cols-2 gap-3">
                {Object.entries(audit.generalInfo).map(([k, v]) => (
                  v ? (
                    <div key={k}>
                      <dt className="text-xs text-surface-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}</dt>
                      <dd className="whitespace-pre-wrap break-words text-sm text-surface-200">{v as string}</dd>
                    </div>
                  ) : null
                ))}
              </dl>
            </div>
          )}

          {/* Section editor */}
          <SectionEditor
            audit={audit}
            onSave={(updated) => setAudit(updated)}
          />

          {/* Submit */}
          {!isDone && (
            <div className="border-t border-surface-700 pt-4">
              {submitError && (
                <p className="mb-3 rounded-md bg-red-950 px-3 py-2 text-sm text-red-400">
                  {submitError}
                </p>
              )}
              <button
                onClick={handleSubmit}
                disabled={submitting || audit.scoreResult.scoredSections === 0}
                className="rounded-md bg-gold-500 px-5 py-2 text-sm font-semibold text-surface-900 hover:bg-gold-400 disabled:opacity-50 transition"
              >
                {submitting ? 'Submitting…' : 'Submit audit'}
              </button>
              {audit.scoreResult.scoredSections === 0 && (
                <p className="mt-2 text-xs text-surface-500">
                  Score at least one section before submitting.
                </p>
              )}
              {audit.scoreResult.scoredSections > 0 && !audit.scoreResult.isComplete && (
                <p className="mt-2 text-xs text-surface-500">
                  {audit.scoreResult.totalSections - audit.scoreResult.scoredSections} section(s) not yet scored.
                  You can submit with partial scores.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right sidebar — live score */}
      <aside className="w-52 flex-shrink-0 border-l border-surface-700 bg-surface-950 p-5">
        <h2 className="mb-4 text-xs font-medium uppercase tracking-wider text-surface-500">
          Score
        </h2>
        <ScoreDisplay result={audit.scoreResult} size="lg" />

        {/* Section breakdown */}
        {audit.sections.length > 0 && (
          <div className="mt-6 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-surface-500">
              Breakdown
            </p>
            {audit.sections.map((s) => (
              <div key={s.key} className="flex items-center justify-between">
                <span className="text-xs text-surface-400 truncate max-w-[100px]" title={s.label}>
                  {s.label}
                </span>
                {s.score !== null ? (
                  <span className="text-xs font-mono font-bold tabular-nums text-surface-200">
                    {s.score}/10
                  </span>
                ) : (
                  <span className="text-xs text-surface-600">—</span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Template info */}
        {audit.template && (
          <p className="mt-6 text-xs text-surface-600">
            Template: {audit.template.name}
          </p>
        )}
        <p className="mt-1 text-xs text-surface-600">
          v{audit.version}
        </p>
      </aside>
    </div>
  );
}

function exportName(title: string) {
  const safeTitle = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `auditoria-${safeTitle || 'web'}`;
}

function csvCell(value: unknown) {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function downloadFile(filename: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
