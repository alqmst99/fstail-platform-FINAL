'use client';
// apps/web/components/audit/audit-detail-client.tsx
// Owns the mutable audit state — score ring updates live as sections are saved.

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SectionEditor } from './section-editor';
import { ScoreDisplay } from './score-display';
import { auditApi, type AuditDetail } from '../../lib/audit-api';
import { clientsApi, projectsApi, type Client, type Project } from '../../lib/crm-api';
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
  'w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500';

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
  const [metadataError, setMetadataError] = useState('');
  const [metadataNotice, setMetadataNotice] = useState('');
  const [savingMetadata, setSavingMetadata] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [titleDraft, setTitleDraft] = useState(initialAudit.title);
  const [clientId, setClientId] = useState(initialAudit.client?.id ?? '');
  const [projectId, setProjectId] = useState(initialAudit.project?.id ?? '');
  const [generalInfoDraft, setGeneralInfoDraft] = useState<Record<string, string>>({
    ...initialAudit.generalInfo,
    websiteUrl: initialAudit.generalInfo.websiteUrl ?? '',
    industry: initialAudit.generalInfo.industry ?? '',
    objective: initialAudit.generalInfo.objective ?? '',
    context: initialAudit.generalInfo.context ?? '',
    disclaimer: initialAudit.generalInfo.disclaimer ?? PUBLIC_AUDIT_DISCLAIMER,
  });
  const [auditChecklistDraft, setAuditChecklistDraft] = useState<Record<string, string>>(initialChecklist.values);
  const [auditChecklistError, setAuditChecklistError] = useState(initialChecklist.error ?? '');
  const router = useRouter();
  const { user } = useAuth();

  const isDone = audit.status === 'DONE' || audit.status === 'ARCHIVED';
  const canReopen = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const selectedAuditPackage = getAuditPackage(generalInfoDraft.auditPackageId);
  const additionalPackageFields = getAuditPackageAdditionalFields(generalInfoDraft.auditPackageId);

  useEffect(() => {
    Promise.all([
      clientsApi.list({ page: 1, pageSize: 100 }),
      projectsApi.list({ page: 1, pageSize: 100 }),
    ]).then(([clientResult, projectResult]) => {
      setClients(clientResult.data);
      setProjects(projectResult.data);
    }).catch((err: unknown) => {
      setMetadataError(err instanceof Error ? err.message : 'No se pudieron cargar clientes y proyectos.');
    });
  }, []);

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
      ['Auditoría', 'Cliente', 'Sitio web', 'Industria', 'Objetivo', 'Contexto', 'Disclaimer', 'Herramienta', 'Completada', 'Puntaje sobre 10', 'Hallazgos y recomendaciones', 'Evidencias'],
      ...audit.sections.filter((section) => section.enabled !== false).map((section) => [
        audit.title,
        audit.client?.name ?? '',
        info.websiteUrl ?? '',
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
          info.websiteUrl ?? '',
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

  async function saveMetadata(event: FormEvent) {
    event.preventDefault();
    if (auditChecklistError) {
      setMetadataError(auditChecklistError);
      return;
    }
    setMetadataError('');
    setMetadataNotice('');
    const packageForSave = getAuditPackage(generalInfoDraft.auditPackageId);
    if (isDone && packageForSave && packageForSave.id !== audit.generalInfo.auditPackageId) {
      setMetadataError('Reabrí la auditoría antes de cambiar el tipo para actualizar el checklist asociado.');
      return;
    }
    if (
      packageForSave?.authorizationRequired &&
      (auditChecklistDraft.authorizationConfirmed !== 'true' || !auditChecklistDraft.authorizedScope?.trim())
    ) {
      setMetadataError('La auditoría técnica requiere confirmar el NDA y completar el alcance autorizado.');
      return;
    }
    setSavingMetadata(true);
    const previousChecklist = parseAuditChecklist(generalInfoDraft.auditChecklistJson);
    const updatedGeneralInfo = {
      ...generalInfoDraft,
      ...(generalInfoDraft.auditPackageId && {
        auditChecklistJson: packageForSave
          ? JSON.stringify({
            ...previousChecklist.values,
            ...selectAuditChecklistFields(packageForSave, auditChecklistDraft),
          })
          : generalInfoDraft.auditChecklistJson,
      }),
      disclaimer: PUBLIC_AUDIT_DISCLAIMER,
    };
    const generalInfo = Object.fromEntries(
      Object.entries(updatedGeneralInfo)
        .filter(([, value]) => value.trim()),
    );
    try {
      await auditApi.update(audit.id, {
        title: titleDraft.trim(),
        clientId: clientId || null,
        projectId: projectId || null,
        generalInfo,
      });
      let updated = await auditApi.get(audit.id);
      if (!isDone && packageForSave && packageForSave.id !== audit.generalInfo.auditPackageId) {
        const configuredSections = configureAuditSections(updated.sections, packageForSave.id);
        if (auditSectionsNeedPackageConfig(updated.sections, configuredSections)) {
          await auditApi.updateSections(updated.id, configuredSections, updated.version);
          updated = await auditApi.get(audit.id);
        }
      }
      setAudit(updated);
      setTitleDraft(updated.title);
      setClientId(updated.client?.id ?? '');
      setProjectId(updated.project?.id ?? '');
      setGeneralInfoDraft({
        ...updated.generalInfo,
        websiteUrl: updated.generalInfo.websiteUrl ?? '',
        industry: updated.generalInfo.industry ?? '',
        objective: updated.generalInfo.objective ?? '',
        context: updated.generalInfo.context ?? '',
        disclaimer: updated.generalInfo.disclaimer ?? PUBLIC_AUDIT_DISCLAIMER,
      });
      const savedChecklist = parseAuditChecklist(updated.generalInfo.auditChecklistJson);
      setAuditChecklistDraft(savedChecklist.values);
      setAuditChecklistError(savedChecklist.error ?? '');
      setMetadataNotice('Cambios guardados.');
      router.refresh();
    } catch (err: unknown) {
      setMetadataError(err instanceof Error ? err.message : 'No se pudieron guardar los datos de la auditoría.');
    } finally {
      setSavingMetadata(false);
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
      setTitleDraft(updated.title);
      setMetadataNotice('Auditoría reabierta para editar.');
      router.refresh();
    } catch (err: unknown) {
      setReopenError(err instanceof Error ? err.message : 'No se pudo reabrir la auditoría.');
    } finally {
      setReopening(false);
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

          <details className="rounded-lg border border-gold-500/30 bg-gold-500/5 px-5 py-4 text-sm text-surface-300">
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

          <form onSubmit={saveMetadata} className="space-y-4 rounded-xl border border-surface-700 bg-surface-900/80 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-surface-100">Datos de auditoría</h2>
                <p className="mt-1 text-xs text-surface-300">Editá título, empresa, proyecto y contexto de la revisión.</p>
              </div>
              {isDone && canReopen && <button type="button" onClick={() => void reopenAudit()} disabled={reopening} className="rounded-lg border border-amber-400/40 px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/10 disabled:opacity-50">{reopening ? 'Reabriendo…' : 'Reabrir para editar secciones'}</button>}
              {isDone && !canReopen && <span className="text-xs text-surface-300">Solo un administrador puede reabrir las secciones.</span>}
            </div>
            {metadataError && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">{metadataError}</p>}
            {reopenError && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-sm text-red-200">{reopenError}</p>}
            {auditChecklistError && <p role="alert" className="rounded-lg border border-amber-400/40 bg-amber-950/50 px-3 py-2 text-sm text-amber-100">{auditChecklistError}</p>}
            {metadataNotice && <p role="status" className="text-sm text-emerald-300">{metadataNotice}</p>}
            <label className="block text-xs font-medium text-surface-300">Título<input required minLength={3} maxLength={200} value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} className={`${INPUT} mt-1.5`} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-surface-300">Cliente<select value={clientId} onChange={(event) => setClientId(event.target.value)} className={`${INPUT} mt-1.5`}><option value="">Sin cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
              <label className="block text-xs font-medium text-surface-300">Proyecto<select value={projectId} onChange={(event) => setProjectId(event.target.value)} className={`${INPUT} mt-1.5`}><option value="">Sin proyecto</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>
            </div>
            <label className="block text-xs font-medium text-surface-300">
              Tipo de auditoría
              <select
                value={generalInfoDraft.auditPackageId ?? ''}
                onChange={(event) => setGeneralInfoDraft((current) => ({ ...current, auditPackageId: event.target.value }))}
                className={`${INPUT} mt-1.5`}
              >
                <option value="">Sin plan asignado</option>
                {AUDIT_PACKAGES.map((auditPackage) => <option key={auditPackage.id} value={auditPackage.id}>{auditPackage.label}</option>)}
              </select>
            </label>
            {selectedAuditPackage && (
              <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950/70 p-3">
                <p className="text-xs leading-relaxed text-surface-300">{selectedAuditPackage.description}</p>
                <p className="text-xs text-gold-200">Entrega: {selectedAuditPackage.deliverable}</p>
                {selectedAuditPackage.authorizationRequired && (
                  <p className="rounded-md border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100">
                    Requiere NDA y autorización escrita. No pegues credenciales ni ejecutes pruebas fuera del alcance acordado.
                  </p>
                )}
                <details className="pt-1">
                  <summary className="cursor-pointer text-xs font-medium text-surface-200">Herramientas y guía del plan</summary>
                  <ul className="mt-2 space-y-2">
                    {selectedAuditPackage.resources.map((resource) => (
                      <li key={resource.url} className="text-xs">
                        <p className="font-medium text-surface-100">{resource.label}</p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">Abrir herramienta ↗</a>
                          <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="text-surface-300 underline underline-offset-2 hover:text-surface-100">Ver guía completa →</a>
                        </div>
                        {resource.note && <p className="mt-0.5 text-surface-400">{resource.note}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-surface-300">Sitio web<input type="url" value={generalInfoDraft.websiteUrl} onChange={(event) => setGeneralInfoDraft((current) => ({ ...current, websiteUrl: event.target.value }))} className={`${INPUT} mt-1.5`} /></label>
              <label className="block text-xs font-medium text-surface-300">Rubro<input value={generalInfoDraft.industry} onChange={(event) => setGeneralInfoDraft((current) => ({ ...current, industry: event.target.value }))} className={`${INPUT} mt-1.5`} /></label>
            </div>
            <label className="block text-xs font-medium text-surface-300">Objetivo<textarea rows={2} value={generalInfoDraft.objective} onChange={(event) => setGeneralInfoDraft((current) => ({ ...current, objective: event.target.value }))} className={`${INPUT} mt-1.5`} /></label>
            <label className="block text-xs font-medium text-surface-300">Contexto<textarea rows={3} value={generalInfoDraft.context} onChange={(event) => setGeneralInfoDraft((current) => ({ ...current, context: event.target.value }))} className={`${INPUT} mt-1.5`} /></label>
            {additionalPackageFields.map((field) => (
              <label key={field.key} className="block text-xs font-medium text-surface-300">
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
                  <span className="mt-1 block pl-6 font-normal text-surface-400">{field.hint}</span>
                )}
              </label>
            ))}
            <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">{PUBLIC_AUDIT_DISCLAIMER}</p>
            <button disabled={savingMetadata} className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-semibold text-surface-950 hover:bg-gold-400 disabled:opacity-50">{savingMetadata ? 'Guardando…' : 'Guardar datos de auditoría'}</button>
          </form>

          {/* Section editor */}
          <SectionEditor
            key={`${audit.id}-${audit.status}`}
            audit={audit}
            auditPackageId={generalInfoDraft.auditPackageId}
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
            {audit.sections
              .filter((section) => section.enabled !== false)
              .map((s) => (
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
