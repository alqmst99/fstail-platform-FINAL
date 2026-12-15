'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { clientsApi, projectsApi, type Project } from '../../../../lib/crm-api';
import { ArchiveRecordButton } from '../../../../components/archive-record-button';

const STATUSES = [
  ['ACTIVE', 'Activo'],
  ['ON_HOLD', 'En pausa'],
  ['COMPLETED', 'Completado'],
  ['CANCELLED', 'Cancelado'],
] as const;
const CONTROL =
  'min-h-10 rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500/40';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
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
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, currentStats] = await Promise.all([
        projectsApi.list({
          page,
          pageSize: 24,
          ...(archivedView ? { archived: true } : {}),
          ...(search ? { search } : {}),
          ...(status ? { status: status as Project['status'] } : {}),
          ...(country ? { country } : {}),
          ...(state ? { state } : {}),
          ...(city ? { city } : {}),
        }),
        projectsApi.stats(),
      ]);
      setProjects(list.data);
      setTotal(list.total);
      setTotalPages(list.totalPages || 1);
      setStats(currentStats);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar los proyectos.');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, country, state, city, archivedView]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void clientsApi.filterOptions().then(({ countries, states, cities }) => setFacets({ countries, states, cities })).catch((loadError: unknown) => {
    setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar los filtros.');
  }); }, []);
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
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-700 px-5 py-5 sm:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">CRM · entregas</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-surface-50">Proyectos</h1>
          <p className="mt-1 text-sm text-surface-300">{archivedView ? `${total} proyectos en la papelera` : stats ? `${stats.total ?? 0} proyectos · ${stats.active ?? 0} activos · ${stats.completed ?? 0} completados` : 'Seguimiento de alcance, estado y auditorías'}</p>
        </div>
        <Link href="/crm/projects/new" className="inline-flex min-h-10 items-center rounded-lg bg-gold-500 px-4 text-sm font-semibold text-surface-950 hover:bg-gold-400">+ Nuevo proyecto</Link>
      </header>

      <section aria-label="Filtros de proyectos" className="border-b border-surface-700 bg-surface-900/70 px-5 py-4 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar proyecto o descripción" className={`${CONTROL} lg:col-span-2`} />
          <select value={country} onChange={(event) => { setCountry(event.target.value); setState(''); setCity(''); }} className={CONTROL}><option value="">Todos los países</option>{facets.countries.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          <select value={state} onChange={(event) => { setState(event.target.value); setCity(''); }} className={CONTROL}><option value="">Todos los estados / provincias</option>{facets.states.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          <select value={city} onChange={(event) => setCity(event.target.value)} className={CONTROL}><option value="">Todas las ciudades</option>{facets.cities.map((value) => <option key={value} value={value}>{value}</option>)}</select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={CONTROL}><option value="">Todos los estados</option>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </div>
        <div className="mt-3 flex items-center gap-3 text-xs text-surface-300">
          <span>{total} resultado{total === 1 ? '' : 's'}</span>
          <button type="button" onClick={() => setArchivedView((value) => !value)} className="min-h-9 rounded-lg border border-surface-600 px-3 text-xs font-medium text-surface-100 hover:border-gold-500/60 hover:text-gold-200">
            {archivedView ? 'Volver a proyectos' : 'Papelera'}
          </button>
          {hasFilters && <button type="button" onClick={clearFilters} className="font-medium text-gold-300 hover:text-gold-200">Limpiar filtros</button>}
        </div>
      </section>

      <main className="flex-1 overflow-auto p-5 sm:p-8">
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
        {loading && <p className="text-sm text-surface-300">Cargando proyectos…</p>}
        {!loading && !error && projects.length === 0 && (
          <div className="rounded-2xl border border-dashed border-surface-600 bg-surface-900/70 p-10 text-center">
            <h2 className="font-medium text-surface-100">{archivedView ? 'La papelera está vacía' : hasFilters ? 'No hay coincidencias' : 'Todavía no hay proyectos'}</h2>
            <p className="mt-1 text-sm text-surface-300">{archivedView ? 'Los proyectos archivados aparecerán acá para que puedas restaurarlos.' : hasFilters ? 'Probá quitar algún filtro.' : 'Creá un proyecto para organizar el trabajo con cada cliente.'}</p>
            {!archivedView && (hasFilters ? <button onClick={clearFilters} className="mt-4 text-sm text-gold-300">Quitar filtros</button> : <Link href="/crm/projects/new" className="mt-4 inline-block text-sm text-gold-300">Crear proyecto →</Link>)}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <article key={project.id} className="group rounded-xl border border-surface-700 bg-surface-900/80 p-4 transition hover:border-gold-500/50 hover:bg-surface-800">
              {archivedView && <span className="mb-2 inline-flex rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-100">En papelera</span>}
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold text-surface-50 group-hover:text-gold-200">{archivedView ? project.title : <Link href={`/crm/projects/${project.id}`}>{project.title}</Link>}</h2>
                <span className="shrink-0 rounded-full border border-surface-600 bg-surface-800 px-2.5 py-1 text-xs text-surface-100">{STATUSES.find(([value]) => value === project.status)?.[1] ?? project.status}</span>
              </div>
              <p className="mt-3 text-sm text-surface-200">{project.client?.name ?? 'Sin cliente vinculado'}</p>
              <p className="mt-1 text-xs text-surface-300">{[project.client?.city, project.client?.state, project.client?.country].filter(Boolean).join(', ') || 'Ubicación sin registrar'}</p>
              {project.description && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-surface-300">{project.description}</p>}
              <div className="mt-4 flex justify-between border-t border-surface-700 pt-3 text-xs text-surface-300"><span>{project._count.audits} auditorías</span><span>{new Date(project.updatedAt).toLocaleDateString()}</span>              </div>
              <div className="mt-3 border-t border-surface-700 pt-3">
                <ArchiveRecordButton type="project" id={project.id} archived={archivedView} />
              </div>
            </article>
          ))}
        </div>
        {totalPages > 1 && <nav aria-label="Paginación" className="mt-6 flex items-center justify-between rounded-xl border border-surface-700 bg-surface-900/70 px-4 py-3 text-sm text-surface-200"><span>Página {page} de {totalPages}</span><div className="flex gap-2"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-surface-600 px-3 py-1.5 disabled:opacity-40">Anterior</button><button disabled={page === totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-surface-600 px-3 py-1.5 disabled:opacity-40">Siguiente</button></div></nav>}
      </main>
    </div>
  );
}
