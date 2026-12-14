'use client';
// apps/web/components/audit/audit-detail-client.tsx
// Owns the mutable audit state — score ring updates live as sections are saved.

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SectionEditor } from './section-editor';
import { ScoreDisplay } from './score-display';
import { auditApi, type AuditDetail } from '../../lib/audit-api';
import { useAuth } from '../../lib/use-auth';
import {
  AUDIT_DETAILED_GUIDE_URL,
  AUDIT_PACKAGES,
  auditSectionsNeedPackageConfig,
  configureAuditSections,
  getAuditPackageAdditionalFields,
  getAuditPackage,
  parseAuditChecklist,
  selectAuditChecklistFields,
} from '../../lib/audit-packages';

const PUBLIC_AUDIT_DISCLAIMER = 'revisión de información pública, no es auditoría de seguridad';
const INPUT =
  'w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-300 outline-none focus:border-gold-500';

interface AuditDetailClientProps {
  audit: AuditDetail;
}

export function AuditDetailClient({ audit: initialAudit }: AuditDetailClientProps) {
  const initialChecklist = parseAuditChecklist(initialAudit.generalInfo.auditChecklistJson);
  const [audit, setAudit] = useState<AuditDetail>(initialAudit);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reopening, setReopening] = useState(false);
  const [reopenError, setReopenError] = useState('');
  const [packageError, setPackageError] = useState('');
  const [packageNotice, setPackageNotice] = useState('');
  const [savingPackage, setSavingPackage] = useState(false);
  const [auditPackageId, setAuditPackageId] = useState(initialAudit.generalInfo.auditPackageId ?? '');
  const [websiteUnavailable, setWebsiteUnavailable] = useState(
    initialAudit.generalInfo.digitalPresenceUnavailable === 'true',
  );
  const [websiteUrl, setWebsiteUrl] = useState(initialAudit.generalInfo.websiteUrl ?? '');
  const [socialLinks, setSocialLinks] = useState(initialAudit.generalInfo.socialLinks ?? '');
  const [auditChecklistDraft, setAuditChecklistDraft] = useState<Record<string, string>>(initialChecklist.values);
  const [auditChecklistError, setAuditChecklistError] = useState(initialChecklist.error ?? '');
  const router = useRouter();
  const { user } = useAuth();

  const isDone = audit.status === 'DONE' || audit.status === 'ARCHIVED';
  const canReopen = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const selectedAuditPackage = getAuditPackage(auditPackageId);
  const additionalPackageFields = getAuditPackageAdditionalFields(auditPackageId);

  function exportJson() {
    downloadFile(
      `${exportName(audit.title)}.json`,
      'application/json;charset=utf-8',
      JSON.stringify(audit, null, 2),
    );
  }

  function exportCsv() {
    const info = audit.generalInfo ?? {};
    const auditPackage = getAuditPackage(info.auditPackageId);
    const checklist = parseAuditChecklist(info.auditChecklistJson);
    const rows = [
      ['Auditoría', 'Cliente', 'Sitio web', 'Redes sociales públicas', 'Industria', 'Objetivo', 'Contexto', 'Disclaimer', 'Herramienta', 'Completada', 'Puntaje sobre 10', 'Hallazgos y recomendaciones', 'Evidencias'],
      ...audit.sections.filter((section) => section.enabled !== false).map((section) => [
        audit.title,
        audit.client?.name ?? '',
        info.digitalPresenceUnavailable === 'true' ? 'No tiene página web' : info.websiteUrl ?? '',
        info.socialLinks ?? '',
        info.industry ?? '',
        info.objective ?? '',
        info.context ?? '',
        info.disclaimer ?? PUBLIC_AUDIT_DISCLAIMER,
        section.label,
        section.completed ? 'Sí' : 'No',
        section.score ?? '',
        section.observations,
        (section.evidenceUrls ?? []).join('\n'),
      ]),
      ...(getAuditPackageAdditionalFields(auditPackage?.id).flatMap((field) => {
        const value = checklist.values[field.key];
        if (!value) return [];
        return [[
          audit.title,
          audit.client?.name ?? '',
          info.digitalPresenceUnavailable === 'true' ? 'No tiene página web' : info.websiteUrl ?? '',
          info.socialLinks ?? '',
          info.industry ?? '',
          info.objective ?? '',
          info.context ?? '',
          info.disclaimer ?? PUBLIC_AUDIT_DISCLAIMER,
          auditPackage?.label ?? '',
          '',
          '',
          `${field.label}: ${field.kind === 'checkbox' && value === 'true' ? 'Confirmado' : value}`,
          '',
        ]];
      }) ?? []),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
    downloadFile(`${exportName(audit.title)}.csv`, 'text/csv;charset=utf-8', csv);
  }

  async function exportExcel() {
    const { Workbook } = await import('exceljs');
    const workbook = new Workbook();
    const infoSheet = workbook.addWorksheet('Auditoria');
    infoSheet.columns = [
      { header: 'Campo', key: 'field', width: 30 },
      { header: 'Parte', key: 'part', width: 10 },
      { header: 'Valor', key: 'value', width: 80 },
    ];

    const info = {
      Auditoría: audit.title,
      Cliente: audit.client?.name ?? '',
      Estado: audit.status,
      ...(audit.generalInfo ?? {}),
    };
    for (const [field, rawValue] of Object.entries(info)) {
      if (field === 'auditChecklistJson') continue;
      splitExcelText(String(rawValue ?? '')).forEach((value, index) => {
        infoSheet.addRow({ field, part: index + 1, value });
      });
    }
    const auditPackage = getAuditPackage(audit.generalInfo.auditPackageId);
    const checklist = parseAuditChecklist(audit.generalInfo.auditChecklistJson);
    if (auditPackage) {
      infoSheet.addRow({ field: 'Plan de auditoría', part: 1, value: `${auditPackage.label} · ${auditPackage.price}` });
      for (const field of getAuditPackageAdditionalFields(auditPackage.id)) {
        const value = checklist.values[field.key];
        if (value) {
          infoSheet.addRow({
            field: field.label,
            part: 1,
            value: field.kind === 'checkbox' && value === 'true' ? 'Confirmado' : value,
          });
        }
      }
    }

    const sectionsSheet = workbook.addWorksheet('Secciones');
    sectionsSheet.columns = [
      { header: 'Auditoría', key: 'audit', width: 30 },
      { header: 'Herramienta', key: 'tool', width: 28 },
      { header: 'Clave', key: 'key', width: 20 },
      { header: 'Completada', key: 'completed', width: 14 },
      { header: 'Puntaje', key: 'score', width: 12 },
      { header: 'Campo', key: 'field', width: 24 },
      { header: 'Parte', key: 'part', width: 10 },
      { header: 'Valor', key: 'value', width: 80 },
    ];

    for (const section of audit.sections.filter((item) => item.enabled !== false)) {
      const fields = [
        { field: 'Hallazgos y recomendaciones', value: section.observations },
        ...(section.evidenceUrls ?? []).map((value) => ({ field: 'Evidencia', value })),
      ];
      for (const item of fields) {
        splitExcelText(item.value).forEach((value, index) => {
          sectionsSheet.addRow({
            audit: audit.title,
            tool: section.label,
            key: section.key,
            completed: section.completed ? 'Sí' : 'No',
            score: section.score ?? '',
            field: item.field,
            part: index + 1,
            value,
          });
        });
      }
    }

    infoSheet.getRow(1).font = { bold: true };
    sectionsSheet.getRow(1).font = { bold: true };
    const content = await workbook.xlsx.writeBuffer();
    downloadFile(
      `${exportName(audit.title)}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      content,
    );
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

  async function saveAuditPackage(event: FormEvent) {
    event.preventDefault();
    const packageChanged = auditPackageId !== (audit.generalInfo.auditPackageId ?? '');
    if (auditChecklistError && !packageChanged) {
      setPackageError(auditChecklistError);
      return;
    }
    setPackageError('');
    setPackageNotice('');
    const packageForSave = getAuditPackage(auditPackageId);
    if (
      packageForSave?.authorizationRequired &&
      (auditChecklistDraft.authorizationConfirmed !== 'true' || !auditChecklistDraft.authorizedScope?.trim())
    ) {
      setPackageError('La auditoría técnica requiere confirmar el NDA y completar el alcance autorizado.');
      return;
    }
    setSavingPackage(true);
    let updatedSectionConfiguration = false;
    const updatedGeneralInfo: Record<string, string> = {
      ...audit.generalInfo,
      auditChecklistJson: JSON.stringify(
        packageForSave ? selectAuditChecklistFields(packageForSave, auditChecklistDraft) : {},
      ),
      disclaimer: PUBLIC_AUDIT_DISCLAIMER,
    };
    if (websiteUnavailable) {
      updatedGeneralInfo.digitalPresenceUnavailable = 'true';
      delete updatedGeneralInfo.websiteUrl;
    } else {
      delete updatedGeneralInfo.digitalPresenceUnavailable;
      if (websiteUrl.trim()) updatedGeneralInfo.websiteUrl = websiteUrl.trim();
      else delete updatedGeneralInfo.websiteUrl;
    }
    if (socialLinks.trim()) updatedGeneralInfo.socialLinks = socialLinks.trim();
    else delete updatedGeneralInfo.socialLinks;
    if (auditPackageId) updatedGeneralInfo.auditPackageId = auditPackageId;
    else delete updatedGeneralInfo.auditPackageId;
    const generalInfo = Object.fromEntries(
      Object.entries(updatedGeneralInfo)
        .filter(([, value]) => value.trim()),
    );
    try {
      await auditApi.update(audit.id, { generalInfo });
      let updated = await auditApi.get(audit.id);
      if (packageForSave && packageForSave.id !== audit.generalInfo.auditPackageId) {
        const configuredSections = configureAuditSections(updated.sections, packageForSave.id);
        if (auditSectionsNeedPackageConfig(updated.sections, configuredSections)) {
          updatedSectionConfiguration = true;
          await auditApi.updateSections(
            updated.id,
            configuredSections,
            updated.version,
            isDone ? { configurationOnly: true } : {},
          );
          updated = await auditApi.get(audit.id);
        }
      }
      setAudit(updated);
      setAuditPackageId(updated.generalInfo.auditPackageId ?? '');
      setWebsiteUnavailable(updated.generalInfo.digitalPresenceUnavailable === 'true');
      setWebsiteUrl(updated.generalInfo.websiteUrl ?? '');
      setSocialLinks(updated.generalInfo.socialLinks ?? '');
      const savedChecklist = parseAuditChecklist(updated.generalInfo.auditChecklistJson);
      setAuditChecklistDraft(savedChecklist.values);
      setAuditChecklistError(savedChecklist.error ?? '');
      setPackageNotice(
        isDone && updatedSectionConfiguration
          ? 'Tipo y campos guardados. Las nuevas secciones quedaron pendientes de revisión; el historial no se modificó.'
          : 'Tipo y campos guardados.',
      );
    } catch (err: unknown) {
      setPackageError(err instanceof Error ? err.message : 'No se pudo guardar el tipo de auditoría.');
    } finally {
      setSavingPackage(false);
    }
  }

  async function reopenAudit() {
    if (!confirm('¿Reabrir esta auditoría? Se habilitará la edición de secciones y quedará como En curso.')) return;
    setReopening(true);
    setReopenError('');
    try {
      await auditApi.reopen(audit.id);
      const updated = await auditApi.get(audit.id);
      setAudit(updated);
      setReopenError('');
      router.refresh();
    } catch (err: unknown) {
      setReopenError(err instanceof Error ? err.message : 'No se pudo reabrir la auditoría.');
    } finally {
      setReopening(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col lg:flex-row">

      {/* Left — sections */}
      <div className="order-2 min-w-0 flex-1 overflow-auto p-4 sm:p-6 lg:order-1">
        <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-surface-100">Auditoría web</h2>
              <p className="mt-1 text-sm text-surface-300">
                Exportá los datos completos para compartirlos o trabajarlos en otra herramienta.
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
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
                Descargar CSV
              </button>
              <button
                type="button"
                onClick={exportExcel}
                className="rounded-md border border-surface-600 px-3 py-2 text-xs font-medium text-surface-200 hover:border-gold-500 hover:text-gold-300"
              >
                Descargar Excel
              </button>
            </div>
          </div>

          <details className="rounded-lg border border-gold-500/30 bg-gold-500/5 px-5 py-4 text-sm leading-relaxed text-surface-200">
            <summary className="cursor-pointer font-semibold text-gold-300">Guía de revisión pública</summary>
            <div className="mt-3 space-y-3 leading-relaxed">
              <p><strong className="text-surface-100">1. Limitá el alcance.</strong> Revisá solo páginas y datos comerciales públicos. Sin login, datos privados, scraping masivo, fuzzing, escaneo de puertos ni pruebas de seguridad.</p>
              <p><strong className="text-surface-100">2. Observá la experiencia.</strong> Revisá responsive, contraste, formulario/reserva visible, click-to-call y enlaces principales sin enviar datos por formularios.</p>
              <p><strong className="text-surface-100">3. Consultá fuentes permitidas.</strong> PageSpeed, perfiles públicos y señales visibles solo manualmente y respetando sus términos. Anotá fuente y fecha.</p>
              <p><strong className="text-surface-100">4. Citá cada observación.</strong> Adjuntá URL pública específica, fecha y evidencia que no contenga datos de consumidores.</p>
              <p><strong className="text-surface-100">5. Escribí con cuidado.</strong> Describí lo observable, evitá inferencias difamatorias y separá hallazgos de recomendaciones.</p>
              <p><strong className="text-surface-100">6. Incluí el disclaimer.</strong> “Revisión de información pública, no es auditoría de seguridad”.</p>
            </div>
          </details>

          <form onSubmit={saveAuditPackage} className="space-y-4 rounded-xl border border-surface-700 bg-surface-900/80 p-4 sm:p-5">
            <section className="space-y-3 rounded-lg border border-surface-700 bg-surface-950/60 p-3 sm:p-4">
              <label className="flex items-start gap-2 text-sm font-medium text-surface-200">
                <input
                  type="checkbox"
                  checked={websiteUnavailable}
                  onChange={(event) => setWebsiteUnavailable(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-gold-500"
                />
                <span>No tiene página web</span>
              </label>
              {!websiteUnavailable && (
                <label className="block text-sm font-medium text-surface-200">
                  Sitio web
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(event) => setWebsiteUrl(event.target.value)}
                    maxLength={2048}
                    placeholder="https://empresa.com"
                    className={`${INPUT} mt-1.5`}
                  />
                </label>
              )}
              <label className="block text-sm font-medium text-surface-200">
                Redes sociales públicas del negocio
                <textarea
                  value={socialLinks}
                  onChange={(event) => setSocialLinks(event.target.value)}
                  maxLength={10000}
                  rows={3}
                  placeholder="Una URL pública por línea (Instagram, Facebook, LinkedIn, etc.)"
                  className={`${INPUT} mt-1.5 resize-y`}
                />
                <span className="mt-1 block text-xs font-normal leading-relaxed text-surface-300">
                  Usá perfiles del negocio publicados oficialmente para elegir un canal de contacto; no agregues cuentas personales ni datos privados.
                </span>
              </label>
            </section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <label className="block flex-1 text-sm font-medium text-surface-200">
                Tipo de auditoría
                <select
                  value={auditPackageId}
                  onChange={(event) => {
                    setAuditPackageId(event.target.value);
                    setPackageError('');
                    setPackageNotice('');
                  }}
                  className={`${INPUT} mt-1.5`}
                >
                  <option value="">Sin plan asignado</option>
                  {AUDIT_PACKAGES.map((auditPackage) => <option key={auditPackage.id} value={auditPackage.id}>{auditPackage.label}</option>)}
                </select>
              </label>
              {isDone && canReopen && <button type="button" onClick={() => void reopenAudit()} disabled={reopening} className="rounded-lg border border-amber-400/50 px-3 py-2 text-sm font-medium text-amber-100 hover:bg-amber-500/10 disabled:opacity-50">{reopening ? 'Reabriendo…' : 'Reabrir para editar secciones'}</button>}
              {isDone && !canReopen && <span className="text-sm text-surface-200">Solo un administrador puede reabrir las secciones.</span>}
            </div>
            {packageError && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">{packageError}</p>}
            {reopenError && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">{reopenError}</p>}
            {auditChecklistError && <p role="alert" className="rounded-lg border border-amber-400/40 bg-amber-950/50 px-3 py-2 text-sm text-amber-100">{auditChecklistError}</p>}
            {packageNotice && <p role="status" className="text-sm text-emerald-300">{packageNotice}</p>}
            {selectedAuditPackage && (
              <>
                <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950/70 p-4">
                  <p className="text-sm leading-relaxed text-surface-200">{selectedAuditPackage.description}</p>
                  <p className="text-sm text-gold-200">Entrega: {selectedAuditPackage.deliverable}</p>
                  {selectedAuditPackage.authorizationRequired && (
                    <p className="rounded-md border border-amber-400/50 bg-amber-500/10 p-3 text-sm text-amber-100">
                      Requiere NDA y autorización escrita. No pegues credenciales ni ejecutes pruebas fuera del alcance acordado.
                    </p>
                  )}
                  <details className="pt-1">
                    <summary className="cursor-pointer text-sm font-medium text-surface-100">Herramientas y guía del plan</summary>
                    <ul className="mt-3 space-y-3">
                      {selectedAuditPackage.resources.map((resource) => (
                        <li key={resource.url} className="text-sm">
                          <p className="font-medium text-surface-100">{resource.label}</p>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                            <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">Abrir herramienta ↗</a>
                            <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">Ver guía completa →</a>
                          </div>
                          {resource.note && <p className="mt-1 text-surface-300">{resource.note}</p>}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
                {additionalPackageFields.map((field) => (
                  <label key={field.key} className="block text-sm font-medium text-surface-200">
                    {field.kind === 'checkbox' ? (
                      <span className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={auditChecklistDraft[field.key] === 'true'}
                          onChange={(event) => setAuditChecklistDraft((current) => ({
                            ...current,
                            [field.key]: event.target.checked ? 'true' : 'false',
                          }))}
                          required={field.required}
                          className="mt-0.5 accent-amber-400"
                        />
                        <span>{field.label}</span>
                      </span>
                    ) : (
                      <>
                        {field.label}
                        <textarea
                          value={auditChecklistDraft[field.key] ?? ''}
                          onChange={(event) => setAuditChecklistDraft((current) => ({
                            ...current,
                            [field.key]: event.target.value,
                          }))}
                          maxLength={20000}
                          rows={field.key === 'authorizedScope' || field.key === 'competitorComparison' ? 4 : 3}
                          placeholder={field.hint}
                          className={`${INPUT} mt-1.5 resize-y`}
                        />
                      </>
                    )}
                    {field.kind === 'checkbox' && (
                      <span className="mt-1 block pl-6 text-sm font-normal text-surface-300">{field.hint}</span>
                    )}
                  </label>
                ))}
              </>
            )}
            <button disabled={savingPackage} className="w-full rounded-lg bg-gold-500 px-4 py-2.5 text-sm font-semibold text-surface-950 hover:bg-gold-400 disabled:opacity-50 sm:w-auto">{savingPackage ? 'Guardando…' : isDone ? 'Guardar tipo y campos del informe' : 'Guardar tipo y campos'}</button>
            <p className="text-sm text-surface-200">{PUBLIC_AUDIT_DISCLAIMER}</p>
          </form>

          {/* Section editor */}
          <SectionEditor
            key={`${audit.id}-${audit.status}`}
            audit={audit}
            auditPackageId={auditPackageId}
            onSave={(updated) => setAudit(updated)}
          />

          {/* Submit */}
          {!isDone && (
            <div className="border-t border-surface-700 pt-4">
              {submitError && (
                <p role="alert" className="mb-3 rounded-md border border-red-400/40 bg-red-950 px-3 py-2 text-sm text-red-200">
                  {submitError}
                </p>
              )}
              <button
                onClick={handleSubmit}
                disabled={submitting || audit.scoreResult.scoredSections === 0}
                className="w-full rounded-md bg-gold-500 px-5 py-2.5 text-sm font-semibold text-surface-900 hover:bg-gold-400 disabled:opacity-50 transition sm:w-auto"
              >
                {submitting ? 'Submitting…' : 'Submit audit'}
              </button>
              {audit.scoreResult.scoredSections === 0 && (
                <p className="mt-2 text-sm text-surface-300">
                  Score at least one section before submitting.
                </p>
              )}
              {audit.scoreResult.scoredSections > 0 && !audit.scoreResult.isComplete && (
                <p className="mt-2 text-sm text-surface-300">
                  {audit.scoreResult.totalSections - audit.scoreResult.scoredSections} section(s) not yet scored.
                  You can submit with partial scores.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right sidebar — live score */}
      <aside className="order-1 w-full border-b border-surface-700 bg-surface-950 p-4 sm:p-5 lg:order-2 lg:w-64 lg:flex-shrink-0 lg:border-b-0 lg:border-l">
        <div className="flex flex-col items-start gap-2 lg:block">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-surface-300 lg:mb-4">
            Puntaje
          </h2>
          <ScoreDisplay result={audit.scoreResult} size="lg" />
        </div>

        {/* Section breakdown */}
        {audit.sections.length > 0 && (
          <div className="mt-4 lg:mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-surface-300">
              Desglose por sección
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-1">
              {audit.sections
              .filter((section) => section.enabled !== false)
              .map((s) => (
              <div key={s.key} className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs text-surface-200 lg:text-sm" title={s.label}>
                  {s.label}
                </span>
                {s.score !== null ? (
                  <span className="text-xs font-mono font-bold tabular-nums text-surface-200">
                    {s.score}/10
                  </span>
                ) : (
                  <span className="text-xs text-surface-400">—</span>
                )}
              </div>
            ))}
            </div>
          </div>
        )}

        {/* Template info */}
        {audit.template && (
          <p className="mt-6 text-xs text-surface-300">
            Template: {audit.template.name}
          </p>
        )}
        <p className="mt-1 text-xs text-surface-300">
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

function splitExcelText(value: string) {
  const parts: string[] = [];
  let part = '';
  for (const character of value) {
    if (part.length + character.length > 32767) {
      parts.push(part);
      part = '';
    }
    part += character;
  }
  if (part || parts.length === 0) parts.push(part);
  return parts;
}

function downloadFile(filename: string, type: string, content: BlobPart) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
