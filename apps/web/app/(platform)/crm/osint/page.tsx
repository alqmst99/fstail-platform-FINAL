'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { request } from '../../../../lib/api';
import { useAuth } from '../../../../lib/use-auth';
import { OSINT_REFERENCE_SOURCES } from '../../../../lib/osint-research';

type ReviewFlag = 'MANUAL_REVIEW' | 'REVIEWED_PUBLIC' | 'RESTRICTED';
interface Source {
  id: string;
  country: string;
  region: string | null;
  sourceName: string;
  url: string | null;
  dataType: string;
  frequency: string | null;
  legalLimits: string | null;
  robotsTosFlag: ReviewFlag;
  cacheTtlDays: number | null;
  rateLimit: string | null;
  lastVerifiedAt: string | null;
  notes: string | null;
  isActive: boolean;
}
type SourceForm = Omit<Source, 'id' | 'lastVerifiedAt'> & { id?: string; lastVerifiedAt: string };

const EMPTY_FORM: SourceForm = {
  country: '',
  region: '',
  sourceName: '',
  url: '',
  dataType: '',
  frequency: 'Consulta manual, según necesidad',
  legalLimits: 'Revisar términos y normativa local antes de cada consulta. No automatizar.',
  robotsTosFlag: 'MANUAL_REVIEW',
  cacheTtlDays: null,
  rateLimit: 'Sin definir; no automatizar hasta revisar políticas oficiales.',
  lastVerifiedAt: '',
  notes: '',
  isActive: true,
};
const INPUT = 'min-h-10 w-full rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 placeholder:text-surface-400 outline-none focus:border-gold-500';
const FLAG_LABEL: Record<ReviewFlag, string> = {
  MANUAL_REVIEW: 'Revisión pendiente',
  REVIEWED_PUBLIC: 'Revisada · pública',
  RESTRICTED: 'Restringida',
};

export default function OsintSourcesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const [sources, setSources] = useState<Source[]>([]);
  const [country, setCountry] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<SourceForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await request<Source[]>(`/osint/sources${country ? `?country=${encodeURIComponent(country)}` : ''}`);
      setSources(result);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el registro de fuentes.');
    } finally {
      setLoading(false);
    }
  }, [country]);

  useEffect(() => { void load(); }, [load]);

  async function saveSource(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');
    setNotice('');
    const { id, ...values } = form;
    const payload = {
      ...values,
      region: form.region || undefined,
      url: form.url || undefined,
      frequency: form.frequency || undefined,
      legalLimits: form.legalLimits || undefined,
      cacheTtlDays: form.cacheTtlDays === null ? undefined : Number(form.cacheTtlDays),
      rateLimit: form.rateLimit || undefined,
      lastVerifiedAt: form.lastVerifiedAt || undefined,
      notes: form.notes || undefined,
    };
    try {
      if (id) {
        await request(`/osint/sources/${id}`, { method: 'PATCH', body: payload });
      } else {
        await request('/osint/sources', { method: 'POST', body: payload });
      }
      setForm(null);
      setNotice('Fuente guardada.');
      await load();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la fuente.');
    } finally {
      setSaving(false);
    }
  }

  const countries = Array.from(new Set(sources.map((source) => source.country))).sort();
  const visibleSources = sources.filter((source) =>
    `${source.sourceName} ${source.region ?? ''} ${source.dataType} ${source.country}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-700 px-5 py-5 sm:px-8">
        <div>
          <Link href="/crm" className="text-sm text-surface-300 hover:text-surface-100">CRM / Fuentes públicas</Link>
          <h1 className="mt-2 text-2xl font-semibold text-surface-50">Registro de fuentes</h1>
          <p className="mt-1 max-w-3xl text-sm text-surface-300">
            Inventario para investigación manual de empresas. Las fuentes permanecen en revisión hasta validar su acceso, ToS, robots y límites.
          </p>
        </div>
        {isAdmin && <button type="button" onClick={() => setForm({ ...EMPTY_FORM })} className="min-h-10 rounded-lg bg-gold-500 px-4 text-sm font-semibold text-surface-950 hover:bg-gold-400">+ Agregar fuente</button>}
      </header>

      <main className="flex-1 overflow-auto p-5 sm:p-8">
        <div className="mb-5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-100">
          Este registro no constituye aprobación legal. No recolectar datos privados, credenciales, información detrás de login o datos de filtraciones. No realizar scraping masivo, escaneo intrusivo ni automatización sin una revisión documentada.
        </div>
        <section aria-labelledby="osint-reference-heading" className="mb-6">
          <div className="mb-3">
            <h2 id="osint-reference-heading" className="text-lg font-semibold text-surface-50">Fuentes recomendadas</h2>
            <p className="mt-1 text-sm text-surface-300">
              Accesos directos para consultas manuales. Confirmá los datos en su fuente original y revisá términos, límites y jurisdicción.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {OSINT_REFERENCE_SOURCES.map((source) => (
              <li key={source.url} className="rounded-xl border border-surface-700 bg-surface-900/80 p-4">
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-sky-300 underline underline-offset-2 hover:text-sky-200">
                  {source.name} ↗
                </a>
                <p className="mt-2 text-sm leading-relaxed text-surface-300">{source.note}</p>
              </li>
            ))}
          </ul>
        </section>
        {notice && <p role="status" className="mb-4 text-sm text-emerald-300">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}

        {form && isAdmin && (
          <form onSubmit={saveSource} className="mb-6 grid gap-3 rounded-2xl border border-gold-500/40 bg-surface-900 p-5 md:grid-cols-2 xl:grid-cols-3">
            <h2 className="md:col-span-2 xl:col-span-3 text-lg font-semibold text-surface-50">{form.id ? 'Editar fuente' : 'Nueva fuente'}</h2>
            <label className="text-xs font-medium text-surface-300">País / código<input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className={`${INPUT} mt-1`} placeholder="US, MX, AR o GLOBAL" /></label>
            <label className="text-xs font-medium text-surface-300">Estado / región<input value={form.region ?? ''} onChange={(e) => setForm({ ...form, region: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300">Nombre de fuente<input required value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300">URL pública<input type="url" value={form.url ?? ''} onChange={(e) => setForm({ ...form, url: e.target.value })} className={`${INPUT} mt-1`} placeholder="Vacío si todavía no está verificada" /></label>
            <label className="text-xs font-medium text-surface-300">Tipo de dato<input required value={form.dataType} onChange={(e) => setForm({ ...form, dataType: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300">Frecuencia<input value={form.frequency ?? ''} onChange={(e) => setForm({ ...form, frequency: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300">Estado ToS / robots<select value={form.robotsTosFlag} onChange={(e) => setForm({ ...form, robotsTosFlag: e.target.value as ReviewFlag })} className={`${INPUT} mt-1`}><option value="MANUAL_REVIEW">Revisión pendiente</option><option value="REVIEWED_PUBLIC">Revisada · pública</option><option value="RESTRICTED">Restringida</option></select></label>
            <label className="text-xs font-medium text-surface-300">Caché (días)<input type="number" min="0" max="3650" value={form.cacheTtlDays ?? ''} onChange={(e) => setForm({ ...form, cacheTtlDays: e.target.value === '' ? null : Number(e.target.value) })} className={`${INPUT} mt-1`} placeholder="No definido" /></label>
            <label className="text-xs font-medium text-surface-300">Última verificación<input type="date" value={form.lastVerifiedAt ? form.lastVerifiedAt.slice(0, 10) : ''} onChange={(e) => setForm({ ...form, lastVerifiedAt: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300 md:col-span-2">Límites legales / acceso<textarea rows={2} value={form.legalLimits ?? ''} onChange={(e) => setForm({ ...form, legalLimits: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300">Rate limit<textarea rows={2} value={form.rateLimit ?? ''} onChange={(e) => setForm({ ...form, rateLimit: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="text-xs font-medium text-surface-300 md:col-span-2">Notas<textarea rows={2} value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={`${INPUT} mt-1`} /></label>
            <label className="flex items-center gap-2 text-sm text-surface-200"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="accent-gold-500" />Fuente activa</label>
            <div className="flex gap-2 md:col-span-2 xl:col-span-3">
              <button disabled={saving} className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-semibold text-surface-950 disabled:opacity-50">{saving ? 'Guardando…' : 'Guardar fuente'}</button>
              <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-surface-600 px-4 py-2 text-sm text-surface-100 hover:bg-surface-800">Cancelar</button>
            </div>
          </form>
        )}

        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(10rem,16rem)]">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar fuente o tipo de dato" className={INPUT} />
          <select value={country} onChange={(e) => setCountry(e.target.value)} className={INPUT}><option value="">Todas las jurisdicciones</option>{countries.map((value) => <option key={value} value={value}>{value}</option>)}</select>
        </div>

        {loading ? <p className="text-sm text-surface-300">Cargando fuentes…</p> : (
          <>
            <p className="mb-3 text-xs text-surface-300">{visibleSources.length} fuentes · {visibleSources.filter((source) => source.robotsTosFlag === 'MANUAL_REVIEW').length} pendientes de revisión</p>
            <div className="overflow-x-auto rounded-2xl border border-surface-700 bg-surface-900/80">
              <table className="min-w-[900px] w-full border-collapse text-left text-sm">
                <thead className="bg-surface-800 text-xs uppercase tracking-wide text-surface-200">
                  <tr>{['Jurisdicción', 'Fuente / tipo', 'Acceso y límites', 'Frecuencia / caché', 'Estado', ''].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-surface-700">
                  {visibleSources.map((source) => (
                    <tr key={source.id} className={`${source.isActive ? '' : 'opacity-60'} align-top hover:bg-surface-800/60`}>
                      <td className="px-4 py-4 font-medium text-surface-100">{source.country}{source.region ? <span className="block mt-1 text-xs font-normal text-surface-300">{source.region}</span> : null}</td>
                      <td className="px-4 py-4"><div className="font-medium text-surface-50">{source.sourceName}</div>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-1 block max-w-xs truncate text-xs text-sky-300 underline decoration-sky-300/30 underline-offset-2">{source.url}</a> : <span className="mt-1 block text-xs text-surface-300">URL pendiente de validar</span>}<p className="mt-2 text-xs text-surface-300">{source.dataType}</p></td>
                      <td className="max-w-sm px-4 py-4 text-xs leading-relaxed text-surface-200">{source.legalLimits || source.notes || 'Sin condiciones documentadas.'}{source.lastVerifiedAt && <span className="mt-2 block text-surface-300">Verificada: {new Date(source.lastVerifiedAt).toLocaleDateString()}</span>}</td>
                      <td className="px-4 py-4 text-xs leading-relaxed text-surface-200">{source.frequency || 'Sin definir'}<span className="mt-1 block text-surface-300">Caché: {source.cacheTtlDays === null ? 'No definida' : `${source.cacheTtlDays} días`}</span><span className="mt-1 block text-surface-300">Límite: {source.rateLimit || 'No definido'}</span></td>
                      <td className="px-4 py-4"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${source.robotsTosFlag === 'RESTRICTED' ? 'border-red-400/40 bg-red-500/10 text-red-200' : source.robotsTosFlag === 'REVIEWED_PUBLIC' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-100'}`}>{FLAG_LABEL[source.robotsTosFlag]}</span></td>
                      <td className="px-4 py-4">{isAdmin && <button type="button" onClick={() => setForm({ ...source, lastVerifiedAt: source.lastVerifiedAt ?? '' })} className="text-xs font-semibold text-gold-300 hover:text-gold-200">Editar</button>}</td>
                    </tr>
                  ))}
                  {visibleSources.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-surface-300">No hay fuentes para esos filtros.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
