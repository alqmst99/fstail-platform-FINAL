'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { clientsApi, projectsApi, type Client, type ProjectDetail } from '../../../../../lib/crm-api';
import { ArchiveRecordButton } from '../../../../../components/archive-record-button';

const INPUT = 'min-h-10 w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500';
const STATUS_OPTIONS = [
  ['ACTIVE', 'Activo'],
  ['ON_HOLD', 'En pausa'],
  ['COMPLETED', 'Completado'],
  ['CANCELLED', 'Cancelado'],
] as const;

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [status, setStatus] = useState<ProjectDetail['status']>('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([projectsApi.get(id), clientsApi.list({ page: 1, pageSize: 100 })])
      .then(([loadedProject, clientResult]) => {
        if (!active) return;
        setProject(loadedProject);
        setClients(clientResult.data);
        setTitle(loadedProject.title);
        setDescription(loadedProject.description ?? '');
        setClientId(loadedProject.client?.id ?? '');
        setStatus(loadedProject.status);
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el proyecto.'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await projectsApi.update(id, {
        title: title.trim(),
        description: description.trim(),
        clientId: clientId || null,
        status,
      });
      setProject(await projectsApi.get(id));
      setNotice('Cambios guardados.');
      router.refresh();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar el proyecto.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-surface-700 px-5 py-4 sm:px-8">
        <Link href="/crm/projects" className="text-sm text-surface-300 hover:text-surface-100">← Proyectos</Link>
        <span className="text-surface-500">/</span>
        <h1 className="truncate text-lg font-semibold text-surface-50">{project?.title ?? 'Proyecto'}</h1>
        <ArchiveRecordButton type="project" id={id} redirectTo="/crm/projects" />
      </header>
      <main className="flex-1 overflow-auto p-5 sm:p-8">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
          <section className="rounded-2xl border border-surface-700 bg-surface-900/80 p-5 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Proyecto · edición</p>
            <h2 className="mt-1 text-xl font-semibold text-surface-50">Detalles y seguimiento</h2>
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
            {notice && <p role="status" className="mt-4 text-sm text-emerald-300">{notice}</p>}
            {loading ? <p className="mt-6 text-sm text-surface-300">Cargando proyecto…</p> : project && (
              <form onSubmit={save} className="mt-6 space-y-5">
                <label className="block text-sm font-medium text-surface-200">Nombre del proyecto<input required minLength={2} maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className={`${INPUT} mt-1.5`} /></label>
                <label className="block text-sm font-medium text-surface-200">Cliente<select value={clientId} onChange={(event) => setClientId(event.target.value)} className={`${INPUT} mt-1.5`}><option value="">Sin cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
                <label className="block text-sm font-medium text-surface-200">Estado<select value={status} onChange={(event) => setStatus(event.target.value as ProjectDetail['status'])} className={`${INPUT} mt-1.5`}>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className="block text-sm font-medium text-surface-200">Descripción<textarea rows={6} maxLength={50000} value={description} onChange={(event) => setDescription(event.target.value)} className={`${INPUT} mt-1.5`} placeholder="Alcance, próximos hitos y notas del proyecto…" /></label>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button disabled={saving} className="rounded-lg bg-gold-500 px-4 py-2.5 text-sm font-semibold text-surface-950 hover:bg-gold-400 disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar cambios'}</button>
                  {project.client && <Link href={`/crm/clients/${project.client.id}`} className="rounded-lg border border-surface-600 px-4 py-2.5 text-sm text-surface-100 hover:bg-surface-800">Ver cliente</Link>}
                </div>
              </form>
            )}
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-surface-700 bg-surface-900/80 p-5">
              <h2 className="font-semibold text-surface-50">Resumen</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-surface-300">Ubicación</dt><dd className="mt-1 text-surface-100">{[project?.client?.city, project?.client?.state, project?.client?.country].filter(Boolean).join(', ') || 'Sin ubicación del cliente'}</dd></div>
                <div><dt className="text-surface-300">Auditorías</dt><dd className="mt-1 text-surface-100">{project?.audits.length ?? 0}</dd></div>
                <div><dt className="text-surface-300">Última actualización</dt><dd className="mt-1 text-surface-100">{project ? new Date(project.updatedAt).toLocaleDateString() : '—'}</dd></div>
              </dl>
            </section>
            <section className="rounded-2xl border border-surface-700 bg-surface-900/80 p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-surface-50">Auditorías vinculadas</h2>{project && <Link href={`/audit/new?projectId=${project.id}${project.client ? `&clientId=${project.client.id}` : ''}`} className="text-xs font-semibold text-gold-300 hover:text-gold-200">+ Nueva</Link>}</div>
              <div className="mt-4 space-y-2">
                {project?.audits.map((audit) => (
                  <Link key={audit.id} href={`/audit/${audit.id}`} className="block rounded-lg border border-surface-700 p-3 hover:border-gold-500/50">
                    <span className="block text-sm font-medium text-surface-100">{audit.title}</span>
                    <span className="mt-1 block text-xs text-surface-300">{audit.status}{audit.finalScore !== null ? ` · ${Math.round(audit.finalScore * 10)}/100` : ''}</span>
                  </Link>
                ))}
                {project && project.audits.length === 0 && <p className="text-sm text-surface-300">Todavía no hay auditorías vinculadas.</p>}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
