'use client';
// apps/web/components/audit/section-editor.tsx
// Interactive section scoring form with auto-save on blur.

import { useState, useCallback, useEffect, useRef } from 'react';
import { auditApi, GRADE_COLORS, type AuditSection, type AuditDetail } from '../../lib/audit-api';
import {
  AUDIT_DETAILED_GUIDE_URL,
  auditSectionsNeedPackageConfig,
  configureAuditSections,
  getAuditPackageSectionKeys,
  isPackageManagedSection,
} from '../../lib/audit-packages';

interface GuidanceResource {
  label: string;
  url: string;
  note?: string;
}

const SECTION_GUIDANCE: Record<string, { purpose: string; steps: string[]; resources?: GuidanceResource[] }> = {
  mobileResponsive: {
    purpose: 'Revisá manualmente cómo se adapta la presencia digital pública a móvil, tablet y escritorio.',
    steps: ['Probá navegación, texto, botones y contenido sin iniciar sesión.', 'Registrá recortes, elementos difíciles de tocar o jerarquía confusa.', 'Adjuntá una captura pública sin datos de consumidores.'],
    resources: [{ label: 'Chrome DevTools · modo dispositivo', url: 'https://developer.chrome.com/docs/devtools/device-mode/', note: 'Simulación visual manual de páginas públicas.' }],
  },
  performance: {
    purpose: 'Documentá el rendimiento que informa PageSpeed Insights para una URL pública.',
    steps: ['Consultá una página pública, manualmente y sin ejecución en lote.', 'Registrá fecha, dispositivo y score mostrado.', 'Anotá las oportunidades relacionadas con carga y experiencia.'],
    resources: [{ label: 'Abrir Google PageSpeed Insights', url: 'https://pagespeed.web.dev/' }],
  },
  sslPublic: {
    purpose: 'Observá si el dominio público presenta HTTPS y un certificado vigente en el navegador.',
    steps: ['Abrí el dominio público con HTTPS.', 'Anotá solo el estado visible del certificado y la fecha.', 'No pruebes configuraciones, puertos ni vulnerabilidades.'],
    resources: [{
      label: 'Chrome · comprobar HTTPS visible',
      url: 'https://support.google.com/chrome/answer/95617',
    }],
  },
  contactConversion: {
    purpose: 'Revisá si un cliente puede solicitar un turno, reserva o consulta desde la página pública.',
    steps: ['Identificá formularios, agenda, cotizador y datos de contacto visibles.', 'Verificá que click-to-call o WhatsApp estén claramente publicados.', 'No envíes información personal ni completes formularios sin autorización.'],
    resources: [{ label: 'Google Maps · perfil comercial público', url: 'https://maps.google.com/', note: 'Contrasta manualmente los canales de contacto que el propio negocio publica.' }],
  },
  businessProfile: {
    purpose: 'Compara la información pública del perfil comercial con la que publica el propio negocio.',
    steps: ['Anotá la URL pública del perfil y fecha de consulta.', 'Compara nombre comercial, ubicación y web; registra reseñas y respuestas visibles.', 'Respetá términos de la plataforma; no automatices extracción de reseñas.'],
    resources: [{ label: 'Google Maps', url: 'https://maps.google.com/' }],
  },
  seoBasics: {
    purpose: 'Revisión manual de señales SEO on-page en páginas públicas seleccionadas.',
    steps: ['Revisá título, descripción, encabezados, enlaces y texto alternativo visibles.', 'Anotá solo ejemplos observados en la página, sin rastreo masivo.', 'Diferenciá observaciones de inferencias y agregá la URL fuente.'],
    resources: [
      { label: 'Google Lighthouse · documentación gratuita', url: 'https://developer.chrome.com/docs/lighthouse/overview/', note: 'Analiza una página seleccionada; no rastrea el sitio completo.' },
      { label: 'Nu Html Checker · validar una página', url: 'https://validator.w3.org/nu/', note: 'Usalo sobre una URL por vez; no actives rastreos recursivos.' },
    ],
  },
  accessibilityPublic: {
    purpose: 'Observá contraste, legibilidad y accesibilidad visible sin afirmar certificación WCAG.',
    steps: ['Probá zoom, foco de teclado, etiquetas y tamaño del texto en páginas seleccionadas.', 'Anotá problemas de contraste o interacción que se puedan reproducir visualmente.', 'Presentá los hallazgos como observaciones, no como certificación.'],
    resources: [
      { label: 'WAVE · evaluación de accesibilidad', url: 'https://wave.webaim.org/', note: 'Solo URLs públicas; el análisis se procesa en un servicio externo.' },
      { label: 'WebAIM · verificador de contraste', url: 'https://webaim.org/resources/contrastchecker/' },
    ],
  },
  pageIntegrity: {
    purpose: 'Revisión limitada a enlaces visibles seleccionados y vigencia aparente del contenido.',
    steps: ['Probá manualmente enlaces principales (contacto, agenda y servicios).', 'Anotá el destino que falla y una captura/URL pública.', 'Observá año de copyright o contenido desactualizado sin rastrear todo el dominio.'],
    resources: [{ label: 'Nu Html Checker · validar una página', url: 'https://validator.w3.org/nu/', note: 'Consulta individual; no uses rastreo recursivo.' }],
  },
  analyticsVisible: {
    purpose: 'Registra si la página HTML pública muestra identificadores de analítica o píxeles.',
    steps: ['Inspeccioná únicamente HTML y scripts cargados públicamente.', 'Anotá el nombre/identificador visible y la URL de referencia.', 'No intentes acceder a cuentas, dashboards ni datos de usuarios.'],
    resources: [{ label: 'BuiltWith · tecnologías y analítica visibles', url: 'https://builtwith.com/', note: 'Consulta individual; no cargues listas ni uses funciones de monitoreo.' }],
  },
  stackPublic: {
    purpose: 'Anotá tecnologías que se identifican en una página pública mediante una interfaz permitida.',
    steps: ['Usá una revisión manual o herramienta con términos revisados.', 'Registra solo tecnología y fuente; evita inferir versiones sensibles.', 'No intentes enumerar endpoints, plugins privados ni rutas protegidas.'],
    resources: [
      { label: 'BuiltWith · stack y tecnologías', url: 'https://builtwith.com/', note: 'Consulta individual; revisá los límites de la cuenta gratis.' },
      { label: 'Wappalyzer · consulta gratuita', url: 'https://www.wappalyzer.com/lookup/', note: 'Requiere cuenta para algunas funciones; evitá consultas masivas.' },
    ],
  },
  builtwith: {
    purpose: 'Mapeá CMS, frameworks, analytics, píxeles, CRM, email, CDN, hosting y tecnologías desactualizadas.',
    steps: ['Ingresá el dominio sin https:// en BuiltWith.', 'Revisá Analytics, Widgets, CDN, Frameworks y Payment.', 'Anotá tecnologías, versiones visibles y scripts redundantes.'],
    resources: [{ label: 'Abrir BuiltWith', url: 'https://builtwith.com/' }],
  },
  whois: {
    purpose: 'Revisá antigüedad, vencimiento, registrador y configuración del dominio.',
    steps: ['Consultá los datos WHOIS del dominio.', 'Registrá fechas, registrador, nameservers y datos públicos.', 'Señalá vencimientos próximos o configuraciones inconsistentes.'],
    resources: [{ label: 'ICANN Lookup · datos del dominio', url: 'https://lookup.icann.org/en' }],
  },
  ssl: {
    purpose: 'Sección heredada; limitate al estado HTTPS y certificado visible en el navegador.',
    steps: ['Anotá si el sitio público carga por HTTPS.', 'No pruebes protocolos, puertos ni vulnerabilidades.', 'No presentes el resultado como auditoría de seguridad.'],
  },
  securityHeaders: {
    purpose: 'Sección heredada de plantillas anteriores; no forma parte de la revisión pública actual.',
    steps: ['No ejecutes escáneres ni hagas claims de seguridad.', 'Marcá como no aplicable en las auditorías nuevas.', 'Usá el campo de disclaimer público si estás revisando una auditoría histórica.'],
  },
  siteCheck: {
    purpose: 'Sección heredada de plantillas anteriores; no realizar escaneo de seguridad.',
    steps: ['No ejecutes análisis de malware, listas negras ni escaneos.', 'No afirmes que la web está segura o libre de malware.', 'No uses esta sección para prospectos nuevos.'],
  },
  technicalSeo: {
    purpose: 'Sección heredada; el flujo actual limita SEO a páginas públicas seleccionadas.',
    steps: ['No ejecutes rastreos masivos ni descargas.', 'Revisá manualmente solo una página pública relevante.', 'Registrá la URL exacta y el hallazgo observable.'],
    resources: [
      {
        label: 'LibreCrawl · alternativa gratuita a Screaming Frog',
        url: 'https://github.com/PhialsBasement/LibreCrawl',
        note: 'Solo en sitios propios o autorizados; respetá robots.txt y límites, sin rastreos masivos.',
      },
      { label: 'Google Lighthouse · documentación gratuita', url: 'https://developer.chrome.com/docs/lighthouse/overview/' },
    ],
  },
  accessibility: {
    purpose: 'Revisión manual de accesibilidad visible; no es certificación WCAG.',
    steps: ['Probá zoom, teclado, legibilidad y contraste en páginas seleccionadas.', 'Anotá observaciones que puedan reproducirse visualmente.', 'No afirmes conformidad normativa sin evaluación especializada.'],
    resources: [
      { label: 'WAVE · evaluación de accesibilidad', url: 'https://wave.webaim.org/' },
      { label: 'WebAIM · verificador de contraste', url: 'https://webaim.org/resources/contrastchecker/' },
    ],
  },
  uxConversion: {
    purpose: 'Evaluá claridad, confianza y fricción en los recorridos principales.',
    steps: ['Recorré Home, servicios, portfolio, contacto, formularios y footer.', 'Probá navegación, responsive y acciones principales en móvil y escritorio.', 'Anotá fricciones, impacto en conversión y recomendaciones concretas.'],
  },
};

interface SectionEditorProps {
  audit: AuditDetail;
  auditPackageId?: string;
  onSave: (updated: AuditDetail) => void;
}

export function SectionEditor({ audit, auditPackageId, onSave }: SectionEditorProps) {
  const [sections, setSections] = useState<AuditSection[]>(
    () => audit.status === 'DONE' || audit.status === 'ARCHIVED'
      ? audit.sections
      : configureAuditSections(audit.sections, auditPackageId),
  );
  const [version, setVersion] = useState(audit.version);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const previousPackageId = useRef(auditPackageId);
  const syncedAuditVersion = useRef(audit.version);
  const initialPackageConfigPending = useRef(Boolean(auditPackageId
    && audit.status !== 'DONE'
    && audit.status !== 'ARCHIVED'
    && auditSectionsNeedPackageConfig(
      audit.sections,
      configureAuditSections(audit.sections, auditPackageId),
    )));

  const isDone = audit.status === 'DONE' || audit.status === 'ARCHIVED';

  useEffect(() => {
    if (previousPackageId.current === auditPackageId) return;
    previousPackageId.current = auditPackageId;
    if (auditPackageId) {
      setSections((current) => configureAuditSections(current, auditPackageId));
    }
  }, [auditPackageId]);

  const updateSection = useCallback((key: string, field: keyof AuditSection, value: unknown) => {
    setSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, [field]: value } : s)),
    );
  }, []);

  const save = useCallback(async (updatedSections?: AuditSection[]) => {
    const toSave = (updatedSections ?? sections).map((section) => ({
      key: section.key,
      label: section.label,
      enabled: section.enabled !== false,
      completed: section.completed === true,
      score: section.score,
      observations: section.observations,
      evidenceUrls: section.evidenceUrls,
    }));

    setSaving(true);
    setError('');

    try {
      await auditApi.updateSections(audit.id, toSave, version);
      const updated = await auditApi.get(audit.id);
      setVersion(updated.version);
      setLastSaved(new Date());
      onSave(updated);
    } catch (err: any) {
      if (err.message?.includes('409') || err.message?.includes('conflict')) {
        setError('Otro usuario guardó esta auditoría. Por favor recargá la página.');
      } else {
        setError(err.message ?? 'Error al guardar');
      }
    } finally {
      setSaving(false);
    }
  }, [audit.id, sections, version, onSave]);

  useEffect(() => {
    if (!initialPackageConfigPending.current) return;
    initialPackageConfigPending.current = false;
    if (!isDone) {
      void save(configureAuditSections(audit.sections, auditPackageId));
    }
  }, [audit.sections, auditPackageId, isDone, save]);

  useEffect(() => {
    if (syncedAuditVersion.current === audit.version) return;
    syncedAuditVersion.current = audit.version;
    setVersion(audit.version);
    setSections(audit.sections);
  }, [audit.version, audit.sections]);

  const updateAndSaveSection = useCallback((key: string, field: keyof AuditSection, value: unknown) => {
    const updatedSections = sections.map((section) =>
      section.key === key ? { ...section, [field]: value } : section,
    );
    setSections(updatedSections);
    void save(updatedSections);
  }, [save, sections]);

  const removeCustomSection = useCallback(async (key: string) => {
    if (!window.confirm('¿Eliminar esta sección personalizada y todo su contenido? Esta acción no se puede deshacer.')) {
      return;
    }

    setSaving(true);
    setError('');
    try {
      const updated = await auditApi.removeCustomSection(audit.id, key, version);
      setSections(updated.sections);
      setVersion(updated.version);
      setLastSaved(new Date());
      onSave(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la sección.');
    } finally {
      setSaving(false);
    }
  }, [audit.id, onSave, version]);

  const packageSectionKeys = getAuditPackageSectionKeys(auditPackageId);
  const visibleSections = sections.filter((section) =>
    !packageSectionKeys || !isPackageManagedSection(section.key) || packageSectionKeys.has(section.key),
  );
  const activeSections = sections.filter((s) => s.enabled !== false);
  const activeProgress = activeSections.filter((s) => s.score !== null).length;
  const completedCount = activeSections.filter((section) => section.completed).length;
  const progressPct = activeSections.length > 0 ? (completedCount / activeSections.length) * 100 : 0;

  function addCustomSection() {
    const section: AuditSection = {
      key: `custom_${Date.now()}`,
      label: 'Otra sección',
      weight: 0,
      enabled: true,
      completed: false,
      score: null,
      observations: '',
      evidenceUrls: [],
    };
    const next = [...sections, section];
    setSections(next);
    void save(next);
  }

  return (
    <div className="space-y-4">

      {/* Progress summary */}
      <div className="rounded-xl border border-surface-700 bg-gradient-to-br from-surface-900 to-surface-950 p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-surface-300">Progreso de revisión</p>
            <p className="mt-1 text-sm text-surface-100">
              <span className="font-semibold tabular-nums">{completedCount}/{activeSections.length}</span> herramientas completadas
            </p>
          </div>
          <span className="rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-medium text-gold-200">
            {activeProgress} puntuadas
          </span>
        </div>
        <div
          className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-700"
          role="progressbar"
          aria-label="Herramientas completadas"
          aria-valuemin={0}
          aria-valuemax={Math.max(activeSections.length, 1)}
          aria-valuenow={completedCount}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-gold-500 to-amber-300 transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-surface-300">
          <span>{Math.round(progressPct)}% completado</span>
          {saving && <span role="status">Guardando…</span>}
          {lastSaved && !saving && (
            <span role="status">Guardado {lastSaved.toLocaleTimeString()}</span>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-400/40 bg-red-950 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="border-b border-surface-700 pb-2">
        <h2 className="text-base font-semibold uppercase tracking-wider text-surface-50">Checklist de herramientas web</h2>
        <p className="mt-1 text-sm leading-relaxed text-surface-300">Seguí la guía de cada herramienta, pegá resultados extensos, adjuntá evidencia y marcá la revisión como completada.</p>
      </div>

      {/* Sections */}
      {visibleSections.map((section) => (
        <SectionCard
          key={section.key}
          section={section}
          guidance={SECTION_GUIDANCE[section.key]}
          disabled={isDone}
          saving={saving}
          onChange={(field, value) => updateSection(section.key, field, value)}
          onChangeAndSave={(field, value) => updateAndSaveSection(section.key, field, value)}
          onBlur={() => save()}
          onRemove={() => void removeCustomSection(section.key)}
        />
      ))}

      {!isDone && (
        <button
          type="button"
          onClick={addCustomSection}
          className="w-full rounded-md border border-dashed border-surface-600 px-4 py-3 text-sm text-surface-200 hover:border-gold-500 hover:text-gold-300 transition"
        >
          + Agregar otra sección
        </button>
      )}

      {/* Save button */}
      {!isDone && (
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:gap-3">
          <button
            onClick={() => save()}
            disabled={saving}
            className="rounded-md bg-surface-700 px-4 py-2 text-sm font-medium text-surface-200 hover:bg-surface-600 disabled:opacity-60 transition"
          >
            {saving ? 'Guardando…' : 'Guardar progreso'}
          </button>
          <span className="text-sm text-surface-300">
            También se guarda automáticamente al salir de cada campo.
          </span>
        </div>
      )}
    </div>
  );
}

// ── Individual section card ────────────────────────────────────────────

interface SectionCardProps {
  section: AuditSection;
  guidance?: { purpose: string; steps: string[]; resources?: GuidanceResource[] };
  disabled: boolean;
  saving: boolean;
  onChange: (field: keyof AuditSection, value: unknown) => void;
  onChangeAndSave: (field: keyof AuditSection, value: unknown) => void;
  onBlur: () => void;
  onRemove: () => void;
}

function SectionCard({ section, guidance, disabled, saving, onChange, onChangeAndSave, onBlur, onRemove }: SectionCardProps) {
  const enabled = section.enabled !== false;
  const scored = enabled && section.score !== null;
  const scoreColor =
    !scored ? undefined :
    section.score! >= 9 ? GRADE_COLORS['A'] :
    section.score! >= 7 ? GRADE_COLORS['B'] :
    section.score! >= 5 ? GRADE_COLORS['C'] :
    section.score! >= 3 ? GRADE_COLORS['D'] :
    GRADE_COLORS['F'];

  return (
    <div className={`rounded-lg border bg-surface-800 p-4 transition ${!enabled ? 'border-surface-800 opacity-60' : scored ? 'border-surface-600' : 'border-surface-700'}`}>

      {/* Section header */}
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {section.key.startsWith('custom_') ? (
            <input
              value={section.label}
              disabled={disabled}
              onChange={(e) => onChange('label', e.target.value)}
              onBlur={onBlur}
              className="min-w-0 max-w-full rounded border border-surface-700 bg-surface-900 px-2 py-1 text-sm font-semibold text-surface-100"
              placeholder="Nombre de la sección"
            />
          ) : (
            <h3 className="text-sm font-semibold text-surface-100">{section.label}</h3>
          )}
          {section.weight > 0 && (
            <span className="rounded bg-surface-700 px-1.5 py-0.5 text-xs text-surface-200">
              {section.weight}%
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          {section.key.startsWith('custom_') && !disabled && (
            <button
              type="button"
              onClick={onRemove}
              onMouseDown={(event) => event.preventDefault()}
              disabled={saving}
              className="min-h-9 rounded-md border border-red-400/40 px-2.5 text-xs font-medium text-red-200 hover:bg-red-500/10"
            >
              Eliminar sección
            </button>
          )}
          <label className="flex min-h-9 items-center gap-2 text-xs text-surface-200 sm:text-sm">
            <input
              type="checkbox"
              checked={enabled}
              disabled={disabled}
              onChange={(e) => {
                onChangeAndSave('enabled', e.target.checked);
              }}
              className="h-4 w-4 accent-gold-500"
            />
            <span>{enabled ? 'Incluir sección' : 'Excluir sección'}</span>
          </label>
          {scored && (
            <span className="rounded-lg border border-surface-600 bg-surface-900 px-2.5 py-1 text-sm font-bold tabular-nums sm:text-lg" style={{ color: scoreColor }}>
              {section.score}/10
            </span>
          )}
        </div>
      </div>

      {guidance && (
        <details className="mb-3 rounded-md border border-surface-700 bg-surface-900/70 px-3 py-2 text-sm text-surface-200">
          <summary className="cursor-pointer font-medium text-gold-400">Guía de revisión</summary>
          <p className="mt-2 leading-relaxed">{guidance.purpose}</p>
          <ol className="mt-2 list-inside list-decimal space-y-1">
            {guidance.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          {guidance.resources && (
            <ul className="mt-3 space-y-2 border-t border-surface-700 pt-3">
              {guidance.resources.map((resource) => (
                <li key={resource.url}>
                  <p className="font-medium text-surface-100">{resource.label}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">
                      Abrir herramienta ↗
                    </a>
                    <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="text-surface-300 underline underline-offset-2 hover:text-surface-100">
                      Ver guía completa →
                    </a>
                  </div>
                  {resource.note && <p className="mt-1 text-surface-200">{resource.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}

      <label className="mb-3 flex items-center gap-2 text-sm text-surface-200">
        <input
          type="checkbox"
          checked={section.completed === true}
          disabled={disabled || !enabled}
          onChange={(e) => {
            onChangeAndSave('completed', e.target.checked);
          }}
          className="accent-gold-500"
        />
        Herramienta revisada
      </label>

      {/* Score slider */}
      <div className="mb-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="w-4 text-sm text-surface-300 text-right">0</span>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={section.score ?? 5}
            disabled={disabled || !enabled}
            onChange={(e) => onChange('score', Number(e.target.value))}
            onMouseUp={onBlur}
            onTouchEnd={onBlur}
            className="min-w-0 flex-1 accent-gold-500 disabled:opacity-40"
          />
          <span className="w-4 text-sm text-surface-300">10</span>
          <button
            type="button"
            disabled={disabled || !enabled}
            onClick={() => {
              onChangeAndSave('score', section.score === null ? 5 : null);
            }}
            className="ml-1 text-sm text-surface-300 hover:text-surface-100 disabled:opacity-40"
            title={scored ? 'Clear score' : 'Set score'}
          >
            {scored ? '✕' : 'Score'}
          </button>
        </div>
        {/* Tick marks */}
        <div className="mt-1 grid grid-cols-11 text-center">
          {[0,1,2,3,4,5,6,7,8,9,10].map((n) => (
            <span key={n} className="text-[10px] tabular-nums text-surface-300 sm:text-[11px]">{n}</span>
          ))}
        </div>
      </div>

      {/* Observations */}
      <textarea
        rows={8}
        maxLength={50000}
        placeholder="Pegá resultados, hallazgos, métricas, impacto y recomendaciones. Se admiten textos extensos."
        value={section.observations}
        disabled={disabled || !enabled}
        onChange={(e) => onChange('observations', e.target.value)}
        onBlur={onBlur}
        className="w-full resize-y rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder-surface-400 outline-none transition focus:border-gold-500 focus:ring-1 focus:ring-gold-500 disabled:opacity-50"
      />

      {/* Evidence is stored as portable URLs so screenshots remain available after export. */}
      <textarea
        rows={2}
        placeholder="URLs de capturas, Lighthouse, WAVE o evidencia (una por línea)…"
        value={(section.evidenceUrls ?? []).join('\n')}
        disabled={disabled || !enabled}
        onChange={(e) =>
          onChange(
            'evidenceUrls',
            e.target.value
              .split('\n')
              .map((url) => url.trim())
              .filter(Boolean),
          )
        }
        onBlur={onBlur}
        className="mt-2 w-full resize-y rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder-surface-400 outline-none transition focus:border-gold-500 disabled:opacity-50"
      />
      <p className="mt-1 text-xs leading-relaxed text-surface-300">
        Captura el hallazgo, súbelo a la carpeta del cliente en Drive/Cloudinary, habilita acceso de lectura y pega aquí el enlace compartible. Una URL por línea.
      </p>
    </div>
  );
}
