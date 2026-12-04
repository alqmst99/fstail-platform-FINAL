'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { AuditTabs } from '../../../../components/audit/audit-tabs';
import { clientsApi, type Client, type ProspectHighlight } from '../../../../lib/crm-api';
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

const HIGHLIGHT_OPTIONS: { value: ProspectHighlight; label: string; color: string }[] = [
  { value: 'none', label: 'Sin resaltar', color: '#ffffff' },
  { value: 'green', label: 'Verde', color: '#00ff00' },
  { value: 'yellow', label: 'Amarillo', color: '#f1c232' },
  { value: 'blue', label: 'Azul', color: '#6fa8dc' },
  { value: 'white', label: 'Blanco', color: '#ffffff' },
];

function isAudited(client: Client) {
  return client.metadata?.audited === true || (client._count?.audits ?? 0) > 0;
}

function normalizeName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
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
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [workbook, setWorkbook] = useState<ProspectWorkbookImport | null>(null);
  const [workbookName, setWorkbookName] = useState('');
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [importResult, setImportResult] = useState('');
  const [highlightError, setHighlightError] = useState('');
  const [savingHighlight, setSavingHighlight] = useState<string | null>(null);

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

  const markets = useMemo(
    () => [...new Set(clients.map((client) => String(client.metadata?.market ?? '').trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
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
      const matchesMarket =
        marketFilter === 'ALL' || String(client.metadata?.market ?? '').trim() === marketFilter;
      return matchesSearch && matchesAudit && matchesMarket;
    });
  }, [clients, filter, marketFilter, search]);

  async function setProspectHighlight(client: Client, highlightColor: ProspectHighlight) {
    setSavingHighlight(client.id);
    setHighlightError('');
    try {
      const metadata = { ...client.metadata, highlightColor };
      await clientsApi.update(client.id, { metadata });
      setClients((current) => current.map((item) =>
        item.id === client.id ? { ...item, metadata } : item,
      ));
    } catch (error: unknown) {
      setHighlightError(
        error instanceof Error ? `No se pudo guardar el color: ${error.message}` : 'No se pudo guardar el color.',
      );
    } finally {
      setSavingHighlight(null);
    }
  }

  function highlightCellStyle(color: ProspectHighlight | undefined, firstColumn = false) {
    if (color === 'yellow') return { backgroundColor: '#f1c232' };
    if (color === 'blue') return { backgroundColor: '#6fa8dc' };
    if (firstColumn && color === 'green') return { backgroundColor: '#00ff00' };
    if (firstColumn && color === 'white') return { backgroundColor: '#ffffff' };
    return { backgroundColor: '#ffffff' };
  }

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
            No duplica empresas ya registradas y conserva los colores manuales de la hoja de cálculo. Las URLs de referencia se muestran aparte.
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
                <div className="mt-3 overflow-x-auto border border-slate-300 bg-white">
                  <table className="min-w-[1550px] border-collapse text-left text-xs text-slate-900">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        {['Empresa', 'Rubro', 'Auditoría', 'Web', 'Contacto', 'Problema detectado', 'Servicio posible', 'Canal permitido', 'Estado', 'Próxima acción'].map((heading) => (
                          <th key={heading} className="border border-slate-300 px-2 py-1.5">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {newWorkbookProspects.slice(0, 8).map((prospect) => {
                        const color = prospect.metadata.highlightColor;
                        const backgroundColor = color === 'yellow'
                          ? '#f1c232'
                          : color === 'blue'
                            ? '#6fa8dc'
                            : '#ffffff';
                        const firstCellColor = color === 'green'
                          ? '#00ff00'
                          : color === 'white'
                            ? '#ffffff'
                            : backgroundColor;
                        return (
                          <tr key={`${prospect.metadata.market}-${prospect.name}`}>
                            <td className="border border-slate-300 px-2 py-1.5 font-medium" style={{ backgroundColor: firstCellColor }}>{prospect.name}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.industry || '—'}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.audited ? 'Auditado' : 'Pendiente'}</td>
                            <td className="max-w-56 truncate border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.website || '—'}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.email || prospect.phone || '—'}</td>
                            <td className="max-w-64 truncate border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.detectedProblem || '—'}</td>
                            <td className="max-w-64 truncate border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.possibleService || '—'}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.allowedChannel || '—'}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.prospectState || '—'}</td>
                            <td className="border border-slate-300 px-2 py-1.5" style={{ backgroundColor }}>{prospect.metadata.nextAction || '—'}</td>
                          </tr>
                        );
                      })}
                      {newWorkbookProspects.length > 8 && (
                        <tr>
                          <td colSpan={10} className="border border-slate-300 px-2 py-1.5 text-center text-slate-600">
                            y {newWorkbookProspects.length - 8} prospectos más
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3 border-b border-surface-700 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
        </div>
        {markets.length > 0 && (
          <nav aria-label="Pestañas de mercado" className="flex flex-wrap gap-1 border-b border-surface-700">
            {[{ key: 'ALL', label: 'Todos' }, ...markets.map((market) => ({ key: market, label: market }))].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMarketFilter(tab.key)}
                aria-pressed={marketFilter === tab.key}
                className={`border-b-2 px-3 py-2 text-xs ${
                  marketFilter === tab.key
                    ? 'border-gold-400 text-gold-300'
                    : 'border-transparent text-surface-400 hover:text-surface-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-surface-400">
          <span>Resaltado manual:</span>
          {HIGHLIGHT_OPTIONS.filter((option) => option.value !== 'none').map((option) => (
            <span key={option.value} className="inline-flex items-center gap-1">
              <span className="h-3 w-3 border border-slate-400" style={{ backgroundColor: option.color }} />
              {option.label}
            </span>
          ))}
          {highlightError && <p role="alert" className="basis-full text-red-300">{highlightError}</p>}
        </div>
      </section>

      <main className="min-h-0 flex-1 p-4 sm:p-6">
        {loading && <p className="mb-3 text-sm text-surface-400">Cargando prospectos…</p>}
        {loadError && <p role="alert" className="mb-3 rounded-md bg-red-950 p-3 text-sm text-red-300">{loadError}</p>}
        {!loading && !loadError && visibleClients.length === 0 && (
          <div className="mb-3 border border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No hay prospectos para este filtro. Importá un Excel o creá un prospecto.
          </div>
        )}
        <div className="max-h-[calc(100vh-360px)] min-h-[320px] overflow-auto border border-slate-300 bg-white shadow-sm">
          <table className="w-full min-w-[2310px] table-fixed border-collapse text-left text-[13px] text-slate-900">
            <colgroup>
              <col style={{ width: 250 }} />
              <col style={{ width: 190 }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 260 }} />
              <col style={{ width: 250 }} />
              <col style={{ width: 330 }} />
              <col style={{ width: 300 }} />
              <col style={{ width: 220 }} />
              <col style={{ width: 190 }} />
              <col style={{ width: 300 }} />
            </colgroup>
            <thead className="sticky top-0 z-20 bg-slate-100 text-xs font-semibold text-slate-700">
              <tr>
                {['Empresa', 'Rubro', 'Auditoría', 'Web', 'Contacto', 'Problema detectado', 'Servicio posible', 'Canal permitido', 'Estado', 'Próxima acción'].map((heading, index) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`border border-slate-300 px-2 py-2.5 ${index === 0 ? 'sticky left-0 z-30 bg-slate-100' : ''}`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleClients.map((client) => {
                const color = client.metadata.highlightColor ?? 'none';
                const textCellStyle = highlightCellStyle(color);
                return (
                  <tr key={client.id} className="align-top">
                    <td
                      className="sticky left-0 z-10 border border-slate-300 px-2 py-2"
                      style={highlightCellStyle(color, true)}
                    >
                      <Link href={`/crm/clients/${client.id}`} className="break-words font-semibold text-slate-900 underline decoration-slate-400 underline-offset-2 hover:text-blue-800">
                        {client.name}
                      </Link>
                      {client.metadata.leadCategory && (
                        <p className="mt-1 text-[11px] text-slate-600">{String(client.metadata.leadCategory)}</p>
                      )}
                      <div className="mt-2 flex items-center gap-1" role="group" aria-label={`Resaltar ${client.name}`}>
                        {HIGHLIGHT_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            title={option.label}
                            aria-label={`${option.label}: ${client.name}`}
                            aria-pressed={color === option.value}
                            disabled={savingHighlight === client.id}
                            onClick={() => void setProspectHighlight(client, option.value)}
                            className={`h-4 w-4 rounded-sm border border-slate-500 disabled:opacity-50 ${
                              color === option.value ? 'ring-2 ring-slate-800 ring-offset-1' : ''
                            }`}
                            style={{ backgroundColor: option.color }}
                          />
                        ))}
                        {savingHighlight === client.id && <span className="ml-1 text-[10px] text-slate-500">Guardando…</span>}
                      </div>
                    </td>
                    <td className="border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.industry || '—')}
                    </td>
                    <td className="border border-slate-300 px-2 py-2" style={textCellStyle}>
                      <p className={isAudited(client) ? 'font-medium text-emerald-900' : 'font-medium text-amber-900'}>
                        {isAudited(client) ? 'Auditado' : 'Pendiente'}
                      </p>
                      {client._count.audits > 0 && <p className="mt-1 text-xs">{client._count.audits} en plataforma</p>}
                      <Link href={`/audit/new?clientId=${client.id}`} className="mt-2 inline-block text-xs font-medium text-blue-800 underline hover:text-blue-950">
                        Crear auditoría
                      </Link>
                    </td>
                    <td className="break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {client.website ? (
                        <a href={client.website} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline hover:text-blue-950">
                          {client.website}
                        </a>
                      ) : (
                        <span>{String(client.metadata.digitalProductType || (client.metadata.digitalPresenceUnavailable ? 'Sin presencia digital' : '—'))}</span>
                      )}
                    </td>
                    <td className="break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      <p>{client.metadata.emailUnavailable ? 'Sin email' : client.email || '—'}</p>
                      {client.phone && <p className="mt-1">{client.phone}</p>}
                    </td>
                    <td className="whitespace-pre-wrap break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.detectedProblem || '—')}
                    </td>
                    <td className="whitespace-pre-wrap break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.possibleService || '—')}
                    </td>
                    <td className="whitespace-pre-wrap break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.allowedChannel || '—')}
                    </td>
                    <td className="whitespace-pre-wrap break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.prospectState || client.status)}
                    </td>
                    <td className="whitespace-pre-wrap break-words border border-slate-300 px-2 py-2" style={textCellStyle}>
                      {String(client.metadata.nextAction || '—')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
