'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { clientsApi, type Client, type ClientStats } from '../../../../lib/crm-api';
import { ArchiveRecordButton } from '../../../../components/archive-record-button';

const STATUSES = [
  ['LEAD', 'Prospecto'],
  ['ACTIVE', 'Activo'],
  ['INACTIVE', 'Inactivo'],
  ['ARCHIVED', 'Archivado'],
] as const;
const CONTROL =
  'min-h-10 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500/40';

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [stats, setStats] = useState<ClientStats | null>(null);
  const [facets, setFacets] = useState({ countries: [] as string[], states: [] as string[], cities: [] as string[], industries: [] as string[] });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [industry, setIndustry] = useState('');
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
        clientsApi.list({
          page,
          pageSize: 24,
          ...(archivedView ? { archived: true } : {}),
          ...(search ? { search } : {}),
          ...(status ? { status: status as Client['status'] } : {}),
          ...(country ? { country } : {}),
          ...(state ? { state } : {}),
          ...(city ? { city } : {}),
          ...(industry ? { industry } : {}),
        }),
        clientsApi.stats(),
      ]);
      setClients(list.data);
      setTotal(list.total);
      setTotalPages(list.totalPages || 1);
      setStats(currentStats);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar los clientes.');
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, country, state, city, industry, archivedView]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void clientsApi.filterOptions().then(setFacets).catch((loadError: unknown) => {
    setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar los filtros.');
  }); }, []);
  useEffect(() => { setPage(1); }, [search, status, country, state, city, industry, archivedView]);

  function clearFilters() {
    setSearch('');
    setStatus('');
    setCountry('');
    setState('');
    setCity('');
    setIndustry('');
  }

  const hasFilters = Boolean(search || status || country || state || city || industry);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-700 px-5 py-5 sm:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">CRM · relaciones</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-50">Clientes</h1>
          <p className="mt-1 text-sm text-surface-300">
            {archivedView ? `${total} registros en la papelera` : stats ? `${stats.total} registros · ${stats.leads} prospectos · ${stats.active} activos` : 'Empresas y oportunidades'}
          </p>
        </div>
        <Link href="/crm/clients/new" className="inline-flex min-h-10 items-center rounded-lg bg-gold-500 px-4 text-sm font-semibold text-surface-950 shadow-sm hover:bg-gold-400">
          + Nuevo cliente
        </Link>
      </header>

      <section aria-label="Filtros de clientes" className="border-b border-surface-700 bg-surface-900/70 px-5 py-4 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar empresa, web o contacto" className={`${CONTROL} lg:col-span-2`} />
          <select value={country} onChange={(event) => { setCountry(event.target.value); setState(''); setCity(''); }} className={CONTROL}>
            <option value="">Todos los países</option>
            {facets.countries.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select value={state} onChange={(event) => { setState(event.target.value); setCity(''); }} className={CONTROL}>
            <option value="">Todos los estados / provincias</option>
            {facets.states.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select value={city} onChange={(event) => setCity(event.target.value)} className={CONTROL}>
            <option value="">Todas las ciudades</option>
            {facets.cities.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select value={industry} onChange={(event) => setIndustry(event.target.value)} className={CONTROL}>
            <option value="">Todos los rubros</option>
            {facets.industries.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={`${CONTROL} min-h-9 py-1.5`}>
            <option value="">Todos los estados CRM</option>
            {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <span className="text-xs text-surface-300">{total} resultado{total === 1 ? '' : 's'}</span>
          <button type="button" onClick={() => setArchivedView((value) => !value)} className="min-h-9 rounded-lg border border-surface-600 px-3 text-xs font-medium text-surface-100 hover:border-gold-500/60 hover:text-gold-200">
            {archivedView ? 'Volver a clientes' : 'Papelera'}
          </button>
          {hasFilters && <button type="button" onClick={clearFilters} className="text-xs font-medium text-gold-300 hover:text-gold-200">Limpiar filtros</button>}
        </div>
      </section>

      <main className="flex-1 overflow-auto p-5 sm:p-8">
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
        {loading && <p className="text-sm text-surface-300">Cargando clientes…</p>}
        {!loading && !error && clients.length === 0 && (
          <div className="rounded-2xl border border-dashed border-surface-600 bg-surface-900/70 p-10 text-center">
            <h2 className="font-medium text-surface-100">{archivedView ? 'La papelera está vacía' : hasFilters ? 'No hay coincidencias' : 'Todavía no hay clientes'}</h2>
            <p className="mt-1 text-sm text-surface-300">{archivedView ? 'Los clientes que archives aparecerán acá y podrás restaurarlos.' : hasFilters ? 'Probá quitar algún filtro o cambiar la búsqueda.' : 'Creá un registro para organizar la prospección y el seguimiento.'}</p>
            {archivedView
              ? null
              : hasFilters
              ? <button type="button" onClick={clearFilters} className="mt-4 text-sm font-medium text-gold-300">Quitar filtros</button>
              : <Link href="/crm/clients/new" className="mt-4 inline-block text-sm font-medium text-gold-300">Crear cliente →</Link>}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((client) => (
            <article key={client.id} className="group rounded-xl border border-surface-700 bg-surface-900/80 p-4 shadow-sm transition hover:border-gold-500/50 hover:bg-surface-800">
              {archivedView && <span className="mb-2 inline-flex rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-100">En papelera</span>}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-surface-50 group-hover:text-gold-200">{archivedView ? client.name : <Link href={`/crm/clients/${client.id}`}>{client.name}</Link>}</h2>
                  <p className="mt-1 truncate text-sm text-surface-300">{client.industry || 'Rubro sin clasificar'}</p>
                </div>
                <span className="shrink-0 rounded-full border border-surface-600 bg-surface-800 px-2.5 py-1 text-xs font-medium text-surface-100">
                  {STATUSES.find(([value]) => value === client.status)?.[1] ?? client.status}
                </span>
              </div>
              {client.metadata.retentionUntil && new Date(`${client.metadata.retentionUntil}T00:00:00`) <= new Date() && (
                <p className="mt-3 rounded-md border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-100">
                  Revisar retención de evidencia OSINT
                </p>
              )}
              <p className="mt-4 flex min-h-5 items-center gap-1.5 text-sm text-surface-200">
                <span aria-hidden="true">⌖</span>
                {[client.city, client.state, client.country].filter(Boolean).join(', ') || 'Ubicación sin registrar'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-700 pt-3 text-xs text-surface-300">
                <span className="truncate">{client.email || client.website || 'Sin contacto registrado'}</span>
                <span className="shrink-0">{client._count.projects} proyectos · {client._count.audits} auditorías</span>
              </div>
              <div className="mt-3 border-t border-surface-700 pt-3">
                <ArchiveRecordButton type="client" id={client.id} archived={archivedView} />
              </div>
            </article>
          ))}
        </div>
        {totalPages > 1 && (
          <nav aria-label="Paginación" className="mt-6 flex items-center justify-between rounded-xl border border-surface-700 bg-surface-900/70 px-4 py-3 text-sm text-surface-200">
            <span>Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-surface-600 px-3 py-1.5 hover:border-surface-400 disabled:cursor-not-allowed disabled:opacity-40">Anterior</button>
              <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-surface-600 px-3 py-1.5 hover:border-surface-400 disabled:cursor-not-allowed disabled:opacity-40">Siguiente</button>
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}
