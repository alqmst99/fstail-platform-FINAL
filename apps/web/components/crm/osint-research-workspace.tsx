'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { clientsApi, type Client } from '../../lib/crm-api';
import {
  calculateOsintScore,
  getOsintSourcesForSection,
  OSINT_CONFIDENCE_OPTIONS,
  OSINT_SECTIONS,
  parseOsintResearch,
  parsePublicSourceUrls,
  type OsintResearch,
  type OsintSectionId,
} from '../../lib/osint-research';

type OsintClient = Pick<Client, 'id' | 'name' | 'country' | 'state' | 'city' | 'website' | 'metadata'>;

const INPUT =
  'w-full rounded-lg border border-surface-600 bg-surface-950 px-3 py-2 text-sm text-surface-50 placeholder:text-surface-400 outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500/30';

export function OsintResearchWorkspace({ client }: { client: OsintClient }) {
  const [research, setResearch] = useState<OsintResearch>(
    () => parseOsintResearch(client.metadata.osintResearch),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const score = calculateOsintScore(research);
  const country = client.country ?? String(client.metadata.country ?? '');
  const state = client.state ?? String(client.metadata.state ?? '');
  const city = client.city ?? String(client.metadata.city ?? '');
  const location = [city, state, country].filter(Boolean).join(', ');

  function updateSection(id: OsintSectionId, field: 'findings' | 'sourceUrls' | 'confidence', value: string) {
    setResearch((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [id]: { ...current.sections[id], [field]: value },
      },
    }));
    setNotice('');
  }

  async function saveResearch(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const updatedResearch = { ...research, updatedAt: new Date().toISOString() };

    try {
      const updatedClient = await clientsApi.update(client.id, {
        metadata: { osintResearch: updatedResearch },
      });
      setResearch(parseOsintResearch(updatedClient.metadata.osintResearch));
      setNotice('Investigación OSINT guardada.');
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la investigación OSINT.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-full overflow-auto bg-surface-950 px-4 py-6 text-surface-100 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-surface-700 pb-5">
          <div>
            <Link href={`/crm/clients/${client.id}`} className="text-sm text-surface-300 hover:text-surface-50">
              ← {client.name}
            </Link>
            <h1 className="mt-2 text-2xl font-semibold text-surface-50">Investigación OSINT pública</h1>
            <p className="mt-1 text-sm text-surface-300">
              {location || 'Ubicación sin registrar'} · revisión manual de fuentes comerciales públicas
            </p>
          </div>
          <Link
            href={`/crm/clients/${client.id}/edit#osint`}
            className="rounded-lg border border-surface-600 px-3 py-2 text-sm text-surface-100 hover:border-gold-500"
          >
            Editar ficha del prospecto
          </Link>
        </header>

        <section className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-100">
          Investigación manual y limitada a información comercial pública. No recopiles datos personales,
          credenciales, información detrás de login ni datos de consumidores. Respetá términos, límites y normativa
          de cada fuente; este sistema no ejecuta consultas ni verifica afirmaciones automáticamente.
        </section>

        <section className="grid gap-4 rounded-xl border border-surface-700 bg-surface-900/80 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-surface-50">Cobertura documentada</h2>
            <p className="mt-1 max-w-2xl text-sm text-surface-300">
              Puntaje de completitud, no una calificación de la empresa: cada bloque suma hasta 20 puntos
              por hallazgos, fuentes públicas enlazadas y nivel de confianza documentado.
            </p>
          </div>
          <div className="min-w-32 rounded-lg border border-surface-600 bg-surface-950 px-4 py-3 text-center">
            <div className="text-3xl font-bold tabular-nums text-gold-300">{score === null ? '—' : score}</div>
            <div className="text-xs font-medium text-surface-200">de 100 puntos</div>
          </div>
          <label className="block text-sm font-medium text-surface-200 sm:col-span-2">
            Objetivo / alcance
            <textarea
              rows={2}
              maxLength={5000}
              value={research.objective}
              onChange={(event) => {
                setResearch((current) => ({ ...current, objective: event.target.value }));
                setNotice('');
              }}
              className={`${INPUT} mt-1.5`}
              placeholder="Qué pregunta comercial se busca responder y qué queda fuera del alcance."
            />
          </label>
        </section>

        <form onSubmit={saveResearch} className="space-y-5">
          {OSINT_SECTIONS.map((section) => {
            const data = research.sections[section.id];
            const sourceUrls = parsePublicSourceUrls(data.sourceUrls);
            const complete = Boolean(data.findings.trim() && sourceUrls.length && data.confidence);

            return (
              <section key={section.id} className="space-y-4 rounded-xl border border-surface-700 bg-surface-900/80 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-surface-50">{section.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-surface-300">{section.objective}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${complete ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200' : 'border-surface-600 bg-surface-800 text-surface-200'}`}>
                    {complete ? 'Documentado · 20/20' : `${sourceUrls.length} fuente${sourceUrls.length === 1 ? '' : 's'} válida${sourceUrls.length === 1 ? '' : 's'}`}
                  </span>
                </div>

                <ol className="list-inside list-decimal space-y-1 text-sm leading-relaxed text-surface-200">
                  {section.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>

                <div className="rounded-lg border border-surface-700 bg-surface-950/70 p-4">
                  <h3 className="text-sm font-semibold text-surface-100">Fuentes y búsquedas sugeridas</h3>
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {getOsintSourcesForSection(section.id, {
                      name: client.name,
                      country,
                      state,
                      city,
                      website: client.website,
                      domain: String(client.metadata.domain ?? ''),
                    }).map((source) => (
                      <li key={`${source.name}:${source.url}`} className="rounded-md border border-surface-700 p-3">
                        <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-sky-300 underline underline-offset-2 hover:text-sky-200">
                          {source.name} ↗
                        </a>
                        <p className="mt-1 text-xs leading-relaxed text-surface-300">{source.note}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,0.65fr)]">
                  <label className="block text-sm font-medium text-surface-200">
                    Hallazgos y método utilizado
                    <textarea
                      rows={5}
                      maxLength={20000}
                      value={data.findings}
                      onChange={(event) => updateSection(section.id, 'findings', event.target.value)}
                      className={`${INPUT} mt-1.5 resize-y`}
                      placeholder="Describí datos observables, pasos manuales y límites de la consulta."
                    />
                  </label>
                  <div className="space-y-4">
                    <label className="block text-sm font-medium text-surface-200">
                      Confianza del bloque
                      <select
                        value={data.confidence}
                        onChange={(event) => updateSection(section.id, 'confidence', event.target.value)}
                        className={`${INPUT} mt-1.5`}
                      >
                        <option value="">Sin evaluar</option>
                        {OSINT_CONFIDENCE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-surface-200">
                      URLs públicas consultadas
                      <textarea
                        rows={4}
                        maxLength={10000}
                        value={data.sourceUrls}
                        onChange={(event) => updateSection(section.id, 'sourceUrls', event.target.value)}
                        className={`${INPUT} mt-1.5 resize-y`}
                        placeholder="Una URL completa por línea"
                      />
                    </label>
                    {data.sourceUrls.trim() && sourceUrls.length === 0 && (
                      <p className="text-xs text-amber-200">Ingresá enlaces HTTP o HTTPS completos para que cuenten como fuentes.</p>
                    )}
                  </div>
                </div>
              </section>
            );
          })}

          {error && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
          {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-surface-700 bg-surface-950/95 py-4">
            <p className="text-sm text-surface-300">
              {research.updatedAt ? `Último guardado: ${new Date(research.updatedAt).toLocaleString()}` : 'Aún no se guardó esta investigación.'}
            </p>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold-500 px-5 py-2.5 text-sm font-semibold text-surface-950 hover:bg-gold-400 disabled:opacity-50">
              {saving ? 'Guardando…' : 'Guardar investigación OSINT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
