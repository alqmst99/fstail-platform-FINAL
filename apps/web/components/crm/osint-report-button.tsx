'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientsApi } from '../../lib/crm-api';
import { reportsApi, type ReportBlock } from '../../lib/reports-api';
import { calculateOsintScore, OSINT_SECTIONS, parseOsintResearch, parsePublicSourceUrls } from '../../lib/osint-research';

interface ProfileField {
  label: string;
  value: string;
}

interface Citation {
  label: string;
  url: string;
}

export function OsintReportButton({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function createReport() {
    setCreating(true);
    setError('');
    try {
      const client = await clientsApi.get(clientId);
      const metadata = client.metadata ?? {};
      const research = parseOsintResearch(metadata.osintResearch);
      const osintScore = calculateOsintScore(research);
      const fields: ProfileField[] = [
        { label: 'Empresa', value: client.name },
        { label: 'Razón social', value: metadata.legalName ?? '' },
        { label: 'Nombre comercial', value: metadata.tradeName ?? '' },
        { label: 'País', value: client.country ?? '' },
        { label: 'Estado / provincia', value: client.state ?? '' },
        { label: 'Ciudad', value: client.city ?? '' },
        { label: 'Rubro', value: client.industry ?? '' },
        { label: 'Sitio web', value: client.website ?? '' },
        { label: 'Dominio', value: metadata.domain ?? '' },
        { label: 'Email de negocio verificado', value: metadata.businessEmailVerified ? client.email ?? '' : '' },
        { label: 'Google Business', value: metadata.googleBusinessUrl ?? '' },
        {
          label: 'Reseñas públicas',
          value: metadata.reviewsScore == null
            ? ''
            : `${metadata.reviewsScore}/5 · ${metadata.reviewsCount ?? 0} reseñas`,
        },
        { label: 'Licencia profesional pública', value: metadata.professionalLicense ?? '' },
        { label: 'Permisos recientes públicos', value: metadata.recentPermits ?? '' },
        { label: 'Tecnología visible', value: metadata.detectedStack ?? '' },
        { label: 'PageSpeed', value: metadata.pageSpeedScore == null ? '' : `${metadata.pageSpeedScore}/100` },
        { label: 'HTTPS visible', value: metadata.sslOk == null ? '' : metadata.sslOk ? 'Sí' : 'No' },
        { label: 'Formulario / reserva visible', value: metadata.visibleLeadForm == null ? '' : metadata.visibleLeadForm ? 'Sí' : 'No' },
        { label: 'WhatsApp comercial público', value: metadata.publicWhatsApp ?? '' },
        {
          label: 'Decisor publicado por la empresa',
          value: metadata.decisionMakerSource && isPublicUrl(metadata.decisionMakerSource)
            ? metadata.publicDecisionMaker ?? ''
            : '',
        },
        {
          label: 'Fuente del decisor',
          value: metadata.decisionMakerSource && isPublicUrl(metadata.decisionMakerSource)
            ? metadata.decisionMakerSource
            : '',
        },
        { label: 'Fuente primaria', value: metadata.sourceName ?? '' },
        { label: 'Fecha de captura', value: metadata.sourceDate ?? '' },
        { label: 'Confianza', value: metadata.confidenceScore == null ? '' : `${metadata.confidenceScore}/100` },
      ].filter((field) => field.value.trim().length > 0);

      const blocks: ReportBlock[] = [
        {
          id: crypto.randomUUID(),
          type: 'heading',
          data: { text: 'Ficha de investigación OSINT pública', level: 1 },
        },
        {
          id: crypto.randomUUID(),
          type: 'text',
          data: {
            text: `Empresa: ${client.name}\nGenerado: ${new Date().toLocaleDateString('es-AR')}\nSolo información comercial pública; no es una auditoría de seguridad.`,
          },
        },
        {
          id: crypto.randomUUID(),
          type: 'company_profile',
          data: {
            fields,
            citations: [
              ...parseCitations(String(metadata.fieldCitations ?? '')),
              ...OSINT_SECTIONS.flatMap((section) =>
                parsePublicSourceUrls(research.sections[section.id].sourceUrls)
                  .map((url, index) => ({ label: `${section.title} · fuente ${index + 1}`, url })),
              ),
            ],
            sourceName: metadata.sourceName ?? '',
            sourceDate: metadata.sourceDate ?? '',
            confidenceScore: metadata.confidenceScore ?? null,
            disclaimer: 'Revisión de información pública, no es auditoría de seguridad.',
          },
        },
        {
          id: crypto.randomUUID(),
          type: 'heading',
          data: { text: 'Metodología y cobertura OSINT', level: 2 },
        },
        {
          id: crypto.randomUUID(),
          type: 'text',
          data: {
            text: [
              `Objetivo: ${research.objective.trim() || 'No especificado.'}`,
              `Puntaje de cobertura documentada: ${osintScore === null ? 'Sin iniciar' : `${osintScore}/100`}.`,
              'El puntaje refleja hallazgos, URLs públicas citadas y nivel de confianza por bloque; no califica a la empresa.',
              'La investigación se limita a fuentes comerciales públicas y consultas manuales.',
            ].join('\n'),
          },
        },
        ...OSINT_SECTIONS.map((section) => {
          const entry = research.sections[section.id];
          const urls = parsePublicSourceUrls(entry.sourceUrls);
          return {
            id: crypto.randomUUID(),
            type: 'text',
            data: {
              text: [
                section.title,
                `Confianza: ${entry.confidence || 'Sin evaluar'}`,
                entry.findings.trim() || 'Sin hallazgos documentados.',
                urls.length ? `Fuentes:\n${urls.join('\n')}` : 'Fuentes: ninguna URL registrada.',
              ].join('\n'),
            },
          };
        }),
      ];

      const report = await reportsApi.create({
        title: `Informe OSINT — ${metadata.tradeName || client.name}`,
        blocks,
      });
      router.push(`/reports/${report.id}`);
    } catch (createError: unknown) {
      setError(createError instanceof Error ? createError.message : 'No se pudo crear el informe OSINT.');
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void createReport()}
        disabled={creating}
        className="rounded-md bg-gold-500 px-3 py-1.5 text-sm font-semibold text-surface-950 hover:bg-gold-400 disabled:cursor-wait disabled:opacity-60"
      >
        {creating ? 'Generando informe…' : 'Crear informe OSINT'}
      </button>
      {error && <p role="alert" className="max-w-64 text-right text-xs text-red-300">{error}</p>}
    </div>
  );
}

function parseCitations(value: string): Citation[] {
  return value.split(/\r?\n/).flatMap((line): Citation[] => {
    const separator = line.indexOf(':');
    if (separator <= 0) return [];
    const label = line.slice(0, separator).trim();
    const url = line.slice(separator + 1).trim();
    return label && isPublicUrl(url) ? [{ label, url }] : [];
  });
}

function isPublicUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}
