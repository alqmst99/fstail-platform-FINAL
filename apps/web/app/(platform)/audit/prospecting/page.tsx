'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { AuditTabs } from '../../../../components/audit/audit-tabs';
import { clientsApi, type Client } from '../../../../lib/crm-api';
import { parseProspectingWorkbook, type ProspectWorkbookImport } from '../../../../lib/prospecting-import';

type AuditFilter = 'ALL' | 'AUDITED' | 'NOT_AUDITED';

const PROSPECTING_TOOLS = [
  {
    name: 'BuiltWith',
    url: 'https://builtwith.com',
    purpose: 'Mapeá el stack tecnológico antes de recomendar cambios.',
    steps: ['Ingresá el dominio sin https://.', 'Revisá CMS, frameworks, Analytics, Advertising, Widgets, CDN, Payment y hosting.', 'Anotá versiones y tecnologías abandonadas.'],
    record: 'CMS y versión, analítica, píxeles, chat/CRM/email, CDN, hosting y scripts duplicados.',
    opportunity: 'Consolidar tags en Google Tag Manager, actualizar CMS/plugins viejos, incorporar CDN o diferir scripts innecesarios.',
  },
  {
    name: 'Whois',
    url: 'https://who.is',
    purpose: 'Revisá antigüedad, vencimiento, registrador y configuración del dominio.',
    steps: ['Consultá el dominio sin rutas.', 'Anotá fecha de creación y vencimiento, registrador y nameservers.', 'No copies datos personales del titular al informe comercial.'],
    record: 'Fechas, registrador, nameservers, privacidad del registro y señales de configuración DNS.',
    opportunity: 'Recomendar renovación automática y protección del dominio si vence pronto o depende de una cuenta personal.',
  },
  {
    name: 'SSL Checker',
    url: 'https://www.sslshopper.com/ssl-checker.html',
    purpose: 'Comprobá que la conexión HTTPS y el certificado sean confiables.',
    steps: ['Analizá el hostname público.', 'Verificá emisor, vencimiento, nombres cubiertos y cadena.', 'Probá que el sitio redirija HTTP a HTTPS.'],
    record: 'Estado, vigencia, hostname cubierto y errores de cadena o protocolo.',
    opportunity: 'Corregir certificados próximos a vencer, cobertura incompleta y recursos mixtos.',
  },
  {
    name: 'Security Headers',
    url: 'https://securityheaders.com',
    purpose: 'Revisá las cabeceras HTTP que ayudan a proteger el sitio.',
    steps: ['Ingresá la URL pública.', 'Guardá calificación y cabeceras ausentes o débiles.', 'Revisá CSP, HSTS, X-Content-Type-Options y Referrer-Policy.'],
    record: 'Resultado por cabecera y evidencia; no reportes como explotable una cabecera ausente sin validar el contexto.',
    opportunity: 'Configurar políticas compatibles con recursos reales y probarlas antes de aplicar Content-Security-Policy estricta.',
  },
  {
    name: 'Sucuri SiteCheck',
    url: 'https://sitecheck.sucuri.net',
    purpose: 'Buscá alertas públicas de malware, listas negras y problemas visibles.',
    steps: ['Analizá el dominio.', 'Registrá detecciones y estado de cada lista consultada.', 'Volvé a verificar alertas antes de comunicarlas como hallazgos confirmados.'],
    record: 'Fecha, resultado, URLs o indicadores reportados y evidencia.',
    opportunity: 'Investigar alertas, actualizar CMS/componentes y revisar el sitio con el proveedor de hosting si se confirma una infección.',
  },
  {
    name: 'PageSpeed Insights',
    url: 'https://pagespeed.web.dev',
    purpose: 'Medí performance y Core Web Vitals por separado en móvil y escritorio.',
    steps: ['Probá una página representativa en Mobile y Desktop.', 'Anotá datos de campo cuando existan y resultados de laboratorio.', 'Registrá Performance, LCP, INP, CLS y oportunidades prioritarias.'],
    record: 'URL y fecha de cada prueba, dispositivo, valores y recomendaciones asociadas.',
    opportunity: 'Optimizar imágenes, JavaScript, fuentes, caché y respuesta del servidor según el impacto medido.',
  },
  {
    name: 'Screaming Frog',
    url: 'https://www.screamingfrog.co.uk/seo-spider/',
    purpose: 'Rastreá el sitio para encontrar problemas técnicos de SEO e indexación.',
    steps: ['Ingresá el dominio y ejecutá un crawl apropiado al tamaño del sitio.', 'Revisá códigos HTTP, títulos, metadescripciones, canonicals y enlaces.', 'Comprobá sitemap, robots.txt, redirecciones y contenido duplicado.'],
    record: 'Cantidad de URLs rastreadas, 4xx/5xx, páginas sin títulos/descripción, duplicados y canonicalización.',
    opportunity: 'Corregir enlaces rotos, cadenas de redirección, páginas indexables no deseadas y metadatos faltantes.',
  },
  {
    name: 'WAVE',
    url: 'https://wave.webaim.org',
    purpose: 'Evaluá barreras de accesibilidad en páginas importantes.',
    steps: ['Probá Home, servicios y contacto.', 'Revisá errores, contraste, labels y regiones sin nombre.', 'Comprobá también teclado y lectores de pantalla: el escaneo automático no detecta todo.'],
    record: 'Problema, elemento afectado, criterio aplicable, página y captura.',
    opportunity: 'Mejorar etiquetas, contraste, jerarquía, texto alternativo y foco según WCAG.',
  },
  {
    name: 'Revisión manual',
    url: '',
    purpose: 'Evaluá la experiencia real y la facilidad para convertirse en cliente.',
    steps: ['Recorré Home, servicios, portfolio, contacto, formularios y footer.', 'Probá móvil, tablet, escritorio, navegación y acciones principales.', 'Medí claridad de la oferta, señales de confianza y fricción para contactar.'],
    record: 'Problema, pasos para reproducir, a quién afecta, impacto y recomendación concreta.',
    opportunity: 'Simplificar formularios, mejorar llamados a la acción, explicar la oferta y hacer visibles teléfono, email y confianza.',
  },
];

function isAudited(client: Client) {
  return client.metadata?.audited === true || (client._count?.audits ?? 0) > 0;
}

function normalizeName(name: string) {
  return name.trim().toLocaleLowerCase();
}

function safeHostname(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export default function AuditProspectingPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AuditFilter>('NOT_AUDITED');
  const [workbook, setWorkbook] = useState<ProspectWorkbookImport | null>(null);
  const [workbookName, setWorkbookName] = useState('');
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [importResult, setImportResult] = useState('');

  const loadClients = useCallback(async () => {
    setLoadError('');
    try {
      const firstPage = await clientsApi.list({ page: 1, pageSize: 100 });
      const allClients = [...firstPage.data];
      for (let page = 2; page <= firstPage.totalPages; page++) {
        const nextPage = await clientsApi.list({ page, pageSize: 100 });
        allClients.push(...nextPage.data);
      }
      setClients(allClients);
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'No se pudieron cargar los prospectos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  const clientNames = useMemo(
    () => new Set(clients.map((client) => normalizeName(client.name))),
    [clients],
  );

  const newWorkbookProspects = useMemo(() => {
    if (!workbook) return [];
    const seen = new Set(clientNames);
    return workbook.prospects.filter((prospect) => {
      const normalized = normalizeName(prospect.name);
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }, [workbook, clientNames]);

  const visibleClients = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return clients.filter((client) => {
      const matchesSearch = !needle || [
        client.name,
        String(client.metadata?.industry ?? ''),
        String(client.metadata?.market ?? ''),
        String(client.metadata?.detectedProblem ?? ''),
        String(client.metadata?.possibleService ?? ''),
      ].some((value) => value.toLocaleLowerCase().includes(needle));
      const matchesAudit =
        filter === 'ALL' ||
        (filter === 'AUDITED' ? isAudited(client) : !isAudited(client));
      return matchesSearch && matchesAudit;
    });
  }, [clients, filter, search]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setFileError('');
    setImportResult('');
    setWorkbook(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setFileError('Seleccioná un archivo .xlsx.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError('El archivo supera el límite de 10 MB.');
      return;
    }

    try {
      const parsed = await parseProspectingWorkbook(await file.arrayBuffer());
      if (!parsed.prospects.length) {
        setFileError('No encontré empresas para importar en las hojas del archivo.');
        return;
      }
      setWorkbook(parsed);
      setWorkbookName(file.name);
    } catch (error: unknown) {
      setFileError(error instanceof Error ? `No se pudo leer el Excel: ${error.message}` : 'No se pudo leer el archivo Excel.');
    }
  }

  async function importWorkbook() {
    if (!workbook || !newWorkbookProspects.length) return;
    setImporting(true);
    setImportResult('');
    const candidates = newWorkbookProspects;
    setImportProgress({ done: 0, total: candidates.length });
    const failed: string[] = [];
    let imported = 0;

    for (let index = 0; index < candidates.length; index += 5) {
      const batch = candidates.slice(index, index + 5);
      const results = await Promise.all(batch.map(async (prospect) => {
        try {
          await clientsApi.create({ ...prospect, status: 'LEAD' });
          return true;
        } catch {
          failed.push(prospect.name);
          return false;
        }
      }));
      imported += results.filter(Boolean).length;
      setImportProgress({ done: Math.min(index + batch.length, candidates.length), total: candidates.length });
    }

    await loadClients();
    setImporting(false);
    setImportResult(
      `${imported} prospectos importados${failed.length ? `; ${failed.length} fallaron: ${failed.join(', ')}` : ''}.`,
    );
    setWorkbook(null);
  }

  const unauditedCount = clients.filter((client) => !isAudited(client)).length;
  const auditedCount = clients.length - unauditedCount;

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-700 px-4 py-4 sm:px-6">
        <div>
          <h1 className="text-lg font-semibold text-surface-50">Prospección de auditorías web</h1>
          <p className="mt-1 text-sm text-surface-400">
            Registrá empresas objetivo, identificá oportunidades y convertí un prospecto en auditoría.
          </p>
        </div>
        <Link href="/crm/clients/new" className="rounded-md bg-gold-500 px-3 py-2 text-sm font-semibold text-surface-900 hover:bg-gold-400">
          + Nuevo prospecto
        </Link>
      </header>

      <AuditTabs active="prospecting" />

      <details className="border-b border-surface-700 bg-surface-900/40 px-4 py-3 sm:px-6">
        <summary className="mx-auto max-w-6xl cursor-pointer text-sm font-medium text-gold-300">
          Guía de prospección y herramientas para investigar cada empresa
        </summary>
        <div className="mx-auto mt-3 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROSPECTING_TOOLS.map((tool, index) => (
            <article key={tool.name} className="rounded-md border border-surface-700 bg-surface-900 p-3">
              <h2 className="text-sm font-semibold text-surface-100">{index + 1}. {tool.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-surface-400">{tool.purpose}</p>
              {tool.url && (
                <a href={tool.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-gold-400 hover:underline">
                  Abrir herramienta ↗
                </a>
              )}
              <details className="mt-2 border-t border-surface-800 pt-2">
                <summary className="cursor-pointer text-xs text-surface-400">Cómo usar y qué registrar</summary>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-relaxed text-surface-400">
                  {tool.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
                <p className="mt-2 text-xs leading-relaxed text-surface-300"><strong>Guardar:</strong> {tool.record}</p>
                <p className="mt-1 text-xs leading-relaxed text-surface-300"><strong>Oportunidad:</strong> {tool.opportunity}</p>
              </details>
            </article>
          ))}
          <div className="rounded-md border border-gold-500/20 bg-gold-500/5 p-3 text-xs leading-relaxed text-surface-300">
            <h2 className="mb-1 text-sm font-semibold text-gold-300">Orden de trabajo sugerido</h2>
            <p>Creá el prospecto → investigá tecnologías y dominio → revisá seguridad → medí rendimiento → rastreá SEO → evaluá accesibilidad → revisá UX y conversión → registrá problema, servicio, canal y próxima acción → creá la auditoría vinculada.</p>
          </div>
        </div>
      </details>

      <section className="border-b border-surface-700 bg-surface-900/60 p-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-sm font-semibold text-surface-100">Importar lista desde Excel</h2>
          <p className="mt-1 text-xs text-surface-400">
            Lee todas las pestañas, incluidos rubro, auditoría previa, web, contacto, problema, servicio, canal, estado y próxima acción.
            No crea dos veces una empresa ya registrada. Las URLs de referencia se muestran aparte, no se cargan como empresas.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="cursor-pointer rounded-md border border-surface-600 px-3 py-2 text-sm text-surface-200 hover:border-gold-500">
              Elegir Excel (.xlsx)
              <input type="file" accept=".xlsx" onChange={handleFileChange} className="sr-only" />
            </label>
            {workbookName && <span className="text-xs text-surface-400">{workbookName}</span>}
            {workbook && (
              <button
                type="button"
                onClick={() => void importWorkbook()}
                disabled={importing || newWorkbookProspects.length === 0}
                className="rounded-md bg-gold-500 px-3 py-2 text-sm font-semibold text-surface-900 disabled:opacity-50"
              >
                {importing ? `Importando ${importProgress.done}/${importProgress.total}…` : `Importar ${newWorkbookProspects.length} prospectos`}
              </button>
            )}
          </div>
          {fileError && <p role="alert" className="mt-2 text-sm text-red-300">{fileError}</p>}
          {importResult && <p role="status" className="mt-2 text-sm text-emerald-300">{importResult}</p>}
          {workbook && (
            <div className="mt-4 rounded-md border border-surface-700 bg-surface-950 p-3 text-xs text-surface-300">
              <p>
                Hojas con empresas: {workbook.sheetsRead.join(', ')} · {workbook.prospects.length} filas válidas ·
                {' '}{newWorkbookProspects.length} nuevas · {workbook.prospects.length - newWorkbookProspects.length} duplicadas ·
                {' '}{workbook.skippedRows} filas vacías/referenciales omitidas
              </p>
              {workbook.referenceLinks.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  <span>Referencias de mercado:</span>
                  {workbook.referenceLinks.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-gold-400 underline">
                      {safeHostname(url)}
                    </a>
                  ))}
                </div>
              )}
              {newWorkbookProspects.length > 0 && (
                <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  {newWorkbookProspects.slice(0, 8).map((prospect) => (
                    <li key={`${prospect.metadata.market}-${prospect.name}`}>
                      {prospect.name} — {prospect.metadata.industry || 'sin rubro'} · {String(prospect.metadata.market)}
                    </li>
                  ))}
                  {newWorkbookProspects.length > 8 && <li>y {newWorkbookProspects.length - 8} más…</li>}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-700 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3 text-xs text-surface-400">
          <span>{clients.length} prospectos</span>
          <span>{unauditedCount} pendientes de auditar</span>
          <span>{auditedCount} auditados</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar empresa, rubro, problema…" className="w-full max-w-xs rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder-surface-500 outline-none focus:border-gold-500" />
          <select value={filter} onChange={(event) => setFilter(event.target.value as AuditFilter)} className="rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100">
            <option value="NOT_AUDITED">Pendientes de auditoría</option>
            <option value="AUDITED">Auditados</option>
            <option value="ALL">Todos</option>
          </select>
        </div>
      </section>

      <main className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl">
          {loading && <p className="text-sm text-surface-400">Cargando prospectos…</p>}
          {loadError && <p role="alert" className="mb-3 rounded-md bg-red-950 p-3 text-sm text-red-300">{loadError}</p>}
          {!loading && !loadError && visibleClients.length === 0 && (
            <div className="rounded-lg border border-surface-700 bg-surface-900 p-8 text-center text-sm text-surface-400">
              No hay prospectos para este filtro. Importá un Excel o creá un prospecto.
            </div>
          )}
          <div className="overflow-x-auto rounded-lg border border-surface-700">
            <table className="min-w-[1050px] w-full border-collapse text-left text-sm">
              <thead className="bg-surface-900 text-xs uppercase tracking-wide text-surface-500">
                <tr>
                  <th className="px-3 py-3">Empresa / rubro</th>
                  <th className="px-3 py-3">Presencia digital</th>
                  <th className="px-3 py-3">Contacto / canal</th>
                  <th className="px-3 py-3">Oportunidad</th>
                  <th className="px-3 py-3">Seguimiento</th>
                  <th className="px-3 py-3">Auditoría</th>
                  <th className="px-3 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {visibleClients.map((client) => (
                  <tr key={client.id} className="align-top text-surface-300">
                    <td className="px-3 py-3">
                      <Link href={`/crm/clients/${client.id}`} className="font-medium text-surface-100 hover:text-gold-300">{client.name}</Link>
                      <p className="mt-1 text-xs text-surface-500">{String(client.metadata?.industry || 'Sin rubro')}</p>
                      {client.metadata?.market && <p className="mt-1 text-[11px] text-surface-600">{String(client.metadata.market)}</p>}
                      {client.metadata?.leadCategory && <span className="mt-1 inline-block rounded bg-surface-800 px-1.5 py-0.5 text-[10px] text-gold-300">{String(client.metadata.leadCategory)}</span>}
                    </td>
                    <td className="max-w-56 px-3 py-3">
                      <p className="text-xs text-surface-400">{String(client.metadata?.digitalProductType || (client.metadata?.digitalPresenceUnavailable ? 'No tiene sitio / producto digital' : 'Tipo no registrado'))}</p>
                      {client.website ? <a href={client.website} target="_blank" rel="noopener noreferrer" className="mt-1 block max-w-56 truncate text-xs text-gold-400 hover:underline">{client.website}</a> : <p className="mt-1 text-xs text-surface-600">Sin URL</p>}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {client.metadata?.emailUnavailable ? <p>Sin email</p> : <p>{client.email || 'Email no registrado'}</p>}
                      {client.phone && <p className="mt-1">{client.phone}</p>}
                      {client.metadata?.allowedChannel && <p className="mt-1 text-surface-500">Canal: {String(client.metadata.allowedChannel)}</p>}
                    </td>
                    <td className="max-w-64 px-3 py-3 text-xs">
                      <p className="line-clamp-3">{String(client.metadata?.detectedProblem || 'Problema por investigar')}</p>
                      {client.metadata?.possibleService && <p className="mt-1 text-gold-300">{String(client.metadata.possibleService)}</p>}
                    </td>
                    <td className="max-w-48 px-3 py-3 text-xs">
                      <p>{String(client.metadata?.prospectState || 'Sin estado')}</p>
                      {client.metadata?.nextAction && <p className="mt-1 text-surface-500">Siguiente: {String(client.metadata.nextAction)}</p>}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-[11px] ${isAudited(client) ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'}`}>
                        {isAudited(client) ? 'Auditado' : 'Pendiente'}
                      </span>
                      {client._count?.audits > 0 && <p className="mt-1 text-[11px] text-surface-500">{client._count.audits} en plataforma</p>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-2 text-xs">
                        <Link href={`/audit/new?clientId=${client.id}`} className="text-gold-400 hover:underline">Crear auditoría</Link>
                        <Link href={`/crm/clients/${client.id}/edit`} className="text-surface-400 hover:text-surface-200">Editar prospecto</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
