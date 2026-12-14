// apps/web/app/(platform)/audit/new/page.tsx

'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { clientsApi, projectsApi, type Client, type Project } from '../../../../lib/crm-api';
import { auditApi } from '../../../../lib/audit-api';
import { parseAuditImport, type AuditImportDraft } from '../../../../lib/audit-import';
import {
  AUDIT_DETAILED_GUIDE_URL,
  AUDIT_PACKAGES,
  auditSectionsNeedPackageConfig,
  configureAuditSections,
  getAuditPackageAdditionalFields,
  getAuditPackage,
  selectAuditChecklistFields,
  type AuditPackageId,
} from '../../../../lib/audit-packages';

const AUDIT_IMPORT_EXAMPLE = {
  title: 'Revisión pública de presencia web',
  clientName: 'Nombre del cliente en el CRM',
  domain: 'https://cliente.com',
  date: '2026-12-04',
  tools: [
    { name: 'Diseño adaptable y experiencia móvil', status: 'COMPLETADO', category: 'Experiencia pública', notes: 'Revisión manual de páginas públicas seleccionadas.' },
    { name: 'Rendimiento público (PageSpeed)', status: 'COMPLETADO', category: 'Rendimiento', notes: 'Anotá fecha, dispositivo, score y fuente.' },
    { name: 'Certificado SSL visible', status: 'COMPLETADO', category: 'Estado HTTPS visible', notes: 'Anotá el estado observado; no hagas pruebas intrusivas.' },
    { name: 'Formulario, reserva y contacto visible', status: 'COMPLETADO', category: 'Conversión', notes: 'Registrá solo los elementos públicos; no envíes formularios.' },
    { name: 'Google Business y reseñas públicas', status: 'COMPLETADO', category: 'Presencia local', notes: 'Cita la URL pública y fecha; no automatices extracción.' },
    { name: 'SEO on-page básico', status: 'COMPLETADO', category: 'Contenido público', notes: 'Revisión manual, sin rastreo masivo.' },
    { name: 'Contraste y accesibilidad visible', status: 'COMPLETADO', category: 'Accesibilidad', notes: 'Observaciones visibles; no certificación WCAG.' },
    { name: 'Enlaces visibles y vigencia del contenido', status: 'COMPLETADO', category: 'Contenido público', notes: 'Prueba manual de enlaces principales seleccionados.' },
    { name: 'Analytics visibles en HTML público', status: 'COMPLETADO', category: 'Tecnología visible', notes: 'Sin acceder a cuentas ni datos de usuarios.' },
    { name: 'Stack tecnológico visible', status: 'COMPLETADO', category: 'Tecnología visible', notes: 'Registra solo lo visible en páginas públicas.' },
  ],
};

function normalizeClientName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase();
}

function normalizeDomain(value: string) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./i, '').toLocaleLowerCase();
  } catch {
    return normalizeClientName(value);
  }
}

function downloadAuditImportExample() {
  const blob = new Blob([JSON.stringify(AUDIT_IMPORT_EXAMPLE, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'plantilla-importar-auditoria.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function NewAuditPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState(searchParams.get('clientId') ?? '');
  const [projectId, setProjectId] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [industry, setIndustry] = useState('');
  const [objective, setObjective] = useState('');
  const [context, setContext] = useState('');
  const [auditPackageId, setAuditPackageId] = useState<AuditPackageId>('free');
  const [auditChecklist, setAuditChecklist] = useState<Record<string, string>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [importedAudit, setImportedAudit] = useState<AuditImportDraft | null>(null);
  const [importingFile, setImportingFile] = useState(false);
  const [createdAuditId, setCreatedAuditId] = useState('');

  useEffect(() => {
    const requestedClientId = searchParams.get('clientId');
    if (requestedClientId) setClientId(requestedClientId);
    const requestedProjectId = searchParams.get('projectId');
    if (requestedProjectId) setProjectId(requestedProjectId);
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      clientsApi.list({ page: 1, pageSize: 100 }),
      projectsApi.list({ page: 1, pageSize: 100 }),
    ]).then(([clientResult, projectResult]) => {
      setClients(clientResult.data);
      setProjects(projectResult.data);
    }).catch(() => setError('No se pudieron cargar clientes y proyectos. Podés crear el audit sin vincularlos.'))
      .finally(() => setLoadingOptions(false));
  }, []);

  useEffect(() => {
    if (!importedAudit?.clientName || clients.length === 0) return;
    const importedName = normalizeClientName(importedAudit.clientName);
    const matchingClient = clients.find((client) =>
      normalizeClientName(client.name) === importedName ||
      Boolean(importedAudit.domain && client.website &&
        normalizeDomain(client.website) === normalizeDomain(importedAudit.domain)),
    );
    if (matchingClient) setClientId(matchingClient.id);
  }, [clients, importedAudit]);

  async function importAuditFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setError('');
    setImportedAudit(null);
    if (!file) return;
    if (!/\.(json|txt)$/i.test(file.name)) {
      setError('Elegí un archivo .json o .txt de auditoría.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('El archivo supera el límite de 10 MB.');
      return;
    }

    setImportingFile(true);
    try {
      const imported = parseAuditImport(await file.text(), file.name);
      setImportedAudit(imported);
      setClientId('');
      setTitle(imported.title);
      setWebsiteUrl(imported.generalInfo.websiteUrl ?? '');
      setIndustry(imported.generalInfo.industry ?? '');
      setObjective(imported.generalInfo.objective ?? '');
      setContext(imported.generalInfo.context ?? '');
    } catch (importError: unknown) {
      setError(importError instanceof Error ? importError.message : 'No se pudo interpretar el informe.');
    } finally {
      setImportingFile(false);
    }
  }

  async function createAudit(e: React.FormEvent) {
    e.preventDefault();

    const auditPackage = getAuditPackage(auditPackageId);
    if (!auditPackage) {
      setError('Seleccioná un tipo de auditoría válido.');
      return;
    }
    if (
      auditPackage.authorizationRequired &&
      (auditChecklist.authorizationConfirmed !== 'true' || !auditChecklist.authorizedScope?.trim())
    ) {
      setError('La auditoría técnica requiere confirmar el NDA y completar el alcance autorizado.');
      return;
    }

    setLoading(true);
    setError('');
    setCreatedAuditId('');

    let newAuditId = '';
    try {
      const generalInfo = Object.fromEntries(
        Object.entries({
          websiteUrl,
          industry,
          objective,
          context,
          auditPackageId: auditPackage.id,
          auditChecklistJson: JSON.stringify(selectAuditChecklistFields(auditPackage, auditChecklist)),
        })
          .filter(([, value]) => value.trim()),
      );
      generalInfo.disclaimer = 'revisión de información pública, no es auditoría de seguridad';
      const audit = await auditApi.create({
        title,
        clientId: clientId || undefined,
        projectId: projectId || undefined,
        generalInfo,
      });

      newAuditId = audit.id;
      if (importedAudit?.sections.length) {
        await auditApi.updateSections(audit.id, importedAudit.sections, audit.version);
      }
      const createdAudit = await auditApi.get(audit.id);
      const configuredSections = configureAuditSections(createdAudit.sections, auditPackage.id);
      if (auditSectionsNeedPackageConfig(createdAudit.sections, configuredSections)) {
        await auditApi.updateSections(audit.id, configuredSections, createdAudit.version);
      }
      router.push(`/audit/${audit.id}`);
    } catch (err: unknown) {
      if (newAuditId) setCreatedAuditId(newAuditId);
      setError(err instanceof Error ? err.message : 'No se pudo crear la auditoría.');
    } finally {
      setLoading(false);
    }
  }

  const selectedAuditPackage = getAuditPackage(auditPackageId);
  const additionalFields = getAuditPackageAdditionalFields(auditPackageId);

  return (
    <div className="mx-auto max-w-2xl p-8">

      <h1 className="mb-2 text-2xl font-bold text-surface-50">Nueva auditoría web</h1>
      <p className="mb-6 text-sm text-surface-400">
        Completá los datos y luego seguí el checklist de revisión pública manual.
      </p>

      <form onSubmit={createAudit} className="space-y-5">

        <section className="rounded-lg border border-surface-700 bg-surface-900 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-surface-100">Importar informe de auditoría</h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-surface-400">
                Acepta JSON de auditoría o un informe .txt. Importá únicamente evidencias de páginas públicas permitidas.
                Los resultados se vinculan al cliente seleccionado; las auditorías importadas conservan sus secciones.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadAuditImportExample}
              className="rounded-md border border-surface-600 px-3 py-2 text-xs text-surface-200 hover:border-gold-500 hover:text-gold-300"
            >
              Descargar plantilla JSON
            </button>
          </div>
          <label className="mt-3 inline-flex cursor-pointer items-center rounded-md border border-surface-600 px-3 py-2 text-sm text-surface-200 hover:border-gold-500">
            {importingFile ? 'Leyendo informe…' : 'Elegir JSON o informe .txt'}
            <input
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={(event) => void importAuditFile(event)}
              className="sr-only"
              disabled={importingFile || loading}
            />
          </label>
          {importedAudit && (
            <div className="mt-3 border-l-2 border-emerald-500 pl-3 text-xs text-surface-300">
              <p>
                {importedAudit.sections.length} herramientas leídas
                {importedAudit.clientName ? ` · Cliente: ${importedAudit.clientName}` : ''}
                {importedAudit.date ? ` · Fecha: ${importedAudit.date}` : ''}
              </p>
              <p className="mt-1 text-surface-400">
                {clientId
                  ? 'Cliente vinculado desde el CRM.'
                  : 'Seleccioná el cliente abajo para vincular esta auditoría; si no, se creará sin cliente.'}
              </p>
            </div>
          )}
        </section>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">
            Título *
          </label>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
            maxLength={200}
            placeholder="Auditoría web — Nombre del cliente"
            className="w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
          />
        </div>

        <div>
          <div>
            <label htmlFor="audit-package" className="mb-1.5 block text-sm font-medium text-surface-300">
              Tipo de auditoría
            </label>
            <select
              id="audit-package"
              value={auditPackageId}
              onChange={(event) => {
                setAuditPackageId(event.target.value as AuditPackageId);
                setError('');
              }}
              className="w-full rounded-md border border-surface-600 bg-surface-950 px-3 py-2 text-sm text-surface-50 outline-none focus:border-gold-500"
            >
              {AUDIT_PACKAGES.map((auditPackage) => (
                <option key={auditPackage.id} value={auditPackage.id}>
                  {auditPackage.label}
                </option>
              ))}
            </select>
            {selectedAuditPackage && (
              <>
                <p className="mt-2 text-xs leading-relaxed text-surface-300">
                  {selectedAuditPackage.description}
                </p>
                <p className="mt-1 text-xs text-gold-200">
                  Entrega: {selectedAuditPackage.deliverable}
                </p>
              </>
            )}
          </div>

          {selectedAuditPackage?.authorizationRequired && (
            <p className="mt-3 rounded-md border border-amber-400/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
              Solo con NDA y autorización escrita del titular, con alcance delimitado. Este formulario no ejecuta escaneos.
              No incluyas contraseñas, tokens ni datos personales en los campos o el PDF.
            </p>
          )}

          {selectedAuditPackage && (
            <details className="mt-3 rounded-lg border border-surface-700 bg-surface-900 px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium text-surface-200">
                Herramientas y guía del plan
              </summary>
              <ul className="mt-3 space-y-3">
                {selectedAuditPackage.resources.map((resource) => (
                <li key={resource.url} className="text-sm">
                  <p className="font-medium text-surface-100">{resource.label}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 underline underline-offset-2 hover:text-sky-200"
                    >
                      Abrir herramienta ↗
                    </a>
                    <a
                      href={AUDIT_DETAILED_GUIDE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-surface-300 underline underline-offset-2 hover:text-surface-100"
                    >
                      Ver guía completa →
                    </a>
                  </div>
                  {resource.note && <p className="mt-0.5 text-xs text-surface-400">{resource.note}</p>}
                </li>
                ))}
              </ul>
              <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-sky-300 underline underline-offset-2 hover:text-sky-200">
                Ver guía completa →
              </a>
            </details>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Cliente (opcional)</label>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} disabled={loadingOptions} className="w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500">
            <option value="">Sin cliente</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Proyecto (opcional)</label>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={loadingOptions} className="w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500">
            <option value="">Sin proyecto</option>
            {projects.filter((project) => !clientId || project.client?.id === clientId).map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Sitio web</label>
          <input
            type="url"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            maxLength={2048}
            placeholder="https://ejemplo.com"
            className="w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Industria</label>
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            maxLength={200}
            placeholder="E-commerce, servicios profesionales, salud…"
            className="w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Objetivo del cliente</label>
          <textarea
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            maxLength={50000}
            rows={5}
            placeholder="Pegá objetivos, métricas de negocio, público y criterios de éxito."
            className="w-full resize-y rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-300">Contexto y antecedentes</label>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            maxLength={50000}
            rows={8}
            placeholder="Pegá antecedentes, requisitos, restricciones, conversaciones y demás información extensa."
            className="w-full resize-y rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
          />
        </div>

        {additionalFields.map((field) => (
          <label key={field.key} className="block text-sm font-medium text-surface-300">
            {field.kind === 'checkbox' ? (
              <span className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={auditChecklist[field.key] === 'true'}
                  onChange={(event) => setAuditChecklist((current) => ({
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
                  value={auditChecklist[field.key] ?? ''}
                  onChange={(event) => setAuditChecklist((current) => ({
                    ...current,
                    [field.key]: event.target.value,
                  }))}
                  required={field.required}
                  maxLength={20000}
                  rows={field.key === 'authorizedScope' || field.key === 'competitorComparison' ? 4 : 3}
                  placeholder={field.hint}
                  className="mt-1.5 w-full resize-y rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm font-normal text-surface-50 placeholder:text-surface-500 outline-none focus:border-gold-500"
                />
              </>
            )}
            {field.kind === 'checkbox' && (
              <span className="mt-1 block pl-6 text-xs font-normal text-surface-400">{field.hint}</span>
            )}
          </label>
        ))}

        {error && (
          <div className="rounded bg-red-950 p-3 text-red-300">
            {error}
            {createdAuditId && (
              <Link href={`/audit/${createdAuditId}`} className="ml-2 underline">
                Abrir auditoría creada y completar importación
              </Link>
            )}
          </div>
        )}

        <button
          disabled={loading}
          className="rounded-md bg-gold-500 px-4 py-2 text-sm font-semibold text-surface-900 hover:bg-gold-400"
        >
          {loading ? 'Creando…' : 'Crear auditoría'}
        </button>

      </form>

    </div>
  );
}