'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { clientsApi } from '../../../lib/crm-api';
import { auditApi, type AuditStats, type AuditSummary } from '../../../lib/audit-api';
import { AuditTabs } from '../../../components/audit/audit-tabs';
import { ArchiveRecordButton } from '../../../components/archive-record-button';

const STATUSES = [
  ['DRAFT', 'Borrador'],
  ['IN_PROGRESS', 'En curso'],
  ['DONE', 'Completada'],
  ['ARCHIVED', 'Archivada'],
] as const;
const CONTROL =
  'min-h-10 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500/40';

export default function AuditPage() {
  const [audits, setAudits] = useState<AuditSummary[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [facets, setFacets] = useState({ countries: [] as string[], states: [] as string[], cities: [] as string[] });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [archivedView, setArchivedView] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, currentStats] = await Promise.all([
        auditApi.list({
          page,
          pageSize: 24,
          ...(archivedView ? { archived: true } : {}),
          ...(search ? { search } : {}),
          ...(status ? { status: status as AuditSummary['status'] } : {}),
          ...(country ? { country } : {}),
          ...(state ? { state } : {}),
          ...(city ? { city } : {}),
        }),
        auditApi.stats(),
      ]);
      setAudits(list.data);
      setTotal(list.total);
      setTotalPages(list.totalPages || 1);
      setStats(currentStats);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar las auditorías.');
      setAudits([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, country, state, city, archivedView]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    void clientsApi.filterOptions()
      .then(({ countries, states, cities }) => setFacets({ countries, states, cities }))
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar los filtros.'));
  }, []);
  useEffect(() => { setPage(1); }, [search, status, country, state, city, archivedView]);

  const hasFilters = Boolean(search || status || country || state || city);
  function clearFilters() {
    setSearch('');
    setStatus('');
    setCountry('');
    setState('');
    setCity('');
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-col items-start justify-between gap-4 border-b border-surface-700 px-4 py-4 sm:flex-row sm:items-end sm:px-8 sm:py-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Auditorías · información pública</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-50">Auditorías web</h1>
          <p className="mt-1 text-sm text-surface-300">{archivedView ? `${total} auditorías en la papelera` : stats ? `${stats.total} registros · ${stats.done} completadas${stats.avgScore !== null ? ` · promedio ${Math.round(stats.avgScore * 10)}/100` : ''}` : 'Revisiones documentadas de presencia web'}</p>
        </div>
        <Link href="/audit/new" className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-gold-500 px-4 text-sm font-semibold text-surface-950 hover:bg-gold-400 sm:w-auto">+ Nueva auditoría</Link>
      </header>
      <AuditTabs active="audits" />
      <section aria-label="Filtros de auditorías" className="border-b border-surface-700 bg-surface-900/70 px-5 py-4 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por auditoría" className={`${CONTROL} lg:col-span-2`} />
          <select value={country} onChange={(event) => { setCountry(event.target.value); setState(''); setCity(''); }} className={CONTROL}><option value="">Todos los países</option>{facets.countries.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          <select value={state} onChange={(event) => { setState(event.target.value); setCity(''); }} className={CONTROL}><option value="">Todos los estados / provincias</option>{facets.states.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          <select value={city} onChange={(event) => setCity(event.target.value)} className={CONTROL}><option value="">Todas las ciudades</option>{facets.cities.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-surface-300 sm:gap-3">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={`${CONTROL} min-h-9 w-full py-1.5 sm:w-auto`}><option value="">Todos los estados</option>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <span className="px-1">{total} resultado{total === 1 ? '' : 's'}</span>
          <button type="button" onClick={() => setArchivedView((value) => !value)} className="min-h-9 rounded-lg border border-surface-600 px-3 text-xs font-medium text-surface-100 hover:border-gold-500/60 hover:text-gold-200">
            {archivedView ? 'Volver a auditorías' : 'Papelera'}
          </button>
          {hasFilters && <button type="button" onClick={clearFilters} className="font-medium text-gold-300 hover:text-gold-200">Limpiar filtros</button>}
        </div>
      </section>

      <main className="min-h-0 flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
        {loading && <p className="text-sm text-surface-300">Cargando auditorías…</p>}
        {!loading && !error && audits.length === 0 && (
          <div className="rounded-2xl border border-dashed border-surface-600 bg-surface-900/70 p-10 text-center">
            <h2 className="font-medium text-surface-100">{archivedView ? 'La papelera está vacía' : hasFilters ? 'No hay coincidencias' : 'Todavía no hay auditorías'}</h2>
            <p className="mt-1 text-sm text-surface-300">{archivedView ? 'Las auditorías archivadas aparecerán acá para que puedas restaurarlas.' : hasFilters ? 'Probá limpiar filtros o cambiar la búsqueda.' : 'Creá una revisión pública para documentar hallazgos y próximos pasos.'}</p>
            {!archivedView && (hasFilters ? <button onClick={clearFilters} className="mt-4 text-sm text-gold-300">Quitar filtros</button> : <Link href="/audit/new" className="mt-4 inline-block text-sm text-gold-300">Crear auditoría →</Link>)}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {audits.map((audit) => (
            <article key={audit.id} className="group rounded-xl border border-surface-700 bg-surface-900/80 p-4 transition hover:border-gold-500/50 hover:bg-surface-800">
              {archivedView && <span className="mb-2 inline-flex rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-100">En papelera</span>}
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-semibold text-surface-50 group-hover:text-gold-200">{archivedView ? audit.title : <Link href={`/audit/${audit.id}`}>{audit.title}</Link>}</h2>
                <span className="shrink-0 rounded-full border border-surface-600 bg-surface-800 px-2.5 py-1 text-xs text-surface-100">{STATUSES.find(([value]) => value === audit.status)?.[1] ?? audit.status}</span>
              </div>
              <p className="mt-3 text-sm text-surface-200">{audit.client?.name ?? 'Sin cliente vinculado'}</p>
              <p className="mt-1 text-xs text-surface-300">{[audit.client?.city, audit.client?.state, audit.client?.country].filter(Boolean).join(', ') || 'Ubicación sin registrar'}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-700 pt-3 text-xs text-surface-300">
                <span className="min-w-0 break-words">{audit.project?.title ?? 'Sin proyecto'}</span>
                <span className="shrink-0 rounded-full bg-gold-500/10 px-2.5 py-1 font-semibold text-gold-200">{audit.finalScore === null ? 'Sin puntaje' : `${Math.round(audit.finalScore * 10)}/100`}</span>
              </div>
              <div className="mt-3 border-t border-surface-700 pt-3">
                <ArchiveRecordButton type="audit" id={audit.id} archived={archivedView} />
              </div>
            </article>
          ))}
        </div>
        {totalPages > 1 && <nav aria-label="Paginación" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-700 bg-surface-900/70 px-3 py-3 text-sm text-surface-200 sm:px-4"><span>Página {page} de {totalPages}</span><div className="flex w-full gap-2 sm:w-auto"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="min-h-10 flex-1 rounded-lg border border-surface-600 px-3 py-1.5 disabled:opacity-40 sm:flex-none">Anterior</button><button disabled={page === totalPages} onClick={() => setPage((current) => current + 1)} className="min-h-10 flex-1 rounded-lg border border-surface-600 px-3 py-1.5 disabled:opacity-40 sm:flex-none">Siguiente</button></div></nav>}
      </main>
    </div>
  );
}
