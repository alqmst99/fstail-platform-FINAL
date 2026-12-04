// apps/web/app/(platform)/audit/new/page.tsx

'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { clientsApi, projectsApi, type Client, type Project } from '../../../../lib/crm-api';
import { auditApi } from '../../../../lib/audit-api';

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
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const requestedClientId = searchParams.get('clientId');
    if (requestedClientId) setClientId(requestedClientId);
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

  async function createAudit(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setError('');

    try {
      const generalInfo = Object.fromEntries(
        Object.entries({ websiteUrl, industry, objective, context })
          .filter(([, value]) => value.trim()),
      );
      const audit = await auditApi.create({
        title,
        clientId: clientId || undefined,
        projectId: projectId || undefined,
        generalInfo,
      });

      router.push(`/audit/${audit.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-8">

      <h1 className="mb-2 text-2xl font-bold text-surface-50">Nueva auditoría web</h1>
      <p className="mb-6 text-sm text-surface-400">
        Completá los datos del cliente y luego seguí el checklist guiado de las nueve herramientas.
      </p>

      <form onSubmit={createAudit} className="space-y-5">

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

        {error && (
          <div className="rounded bg-red-950 p-3 text-red-300">
            {error}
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