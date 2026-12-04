'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { clientsApi, type Client, type ProspectMetadata } from '../../lib/crm-api';

const STATUS_OPTIONS = [
  { value: 'LEAD', label: 'Prospecto' },
  { value: 'ACTIVE', label: 'Activo' },
  { value: 'INACTIVE', label: 'Inactivo' },
  { value: 'ARCHIVED', label: 'Archivado' },
] as const;

const PRODUCT_TYPES = [
  'Sitio web',
  'Aplicación web',
  'Aplicación móvil',
  'Aplicación de escritorio',
  'Debugging / servicio técnico',
  'Otro',
];

function getProductType(value: unknown) {
  const saved = String(value ?? '');
  return PRODUCT_TYPES.includes(saved) ? saved : saved ? 'Otro' : 'Sitio web';
}

interface ClientEditorFormProps {
  initialClient?: Client;
}

export function ClientEditorForm({ initialClient }: ClientEditorFormProps) {
  const router = useRouter();
  const metadata = initialClient?.metadata ?? {};
  const [form, setForm] = useState({
    name: initialClient?.name ?? '',
    email: initialClient?.email ?? '',
    phone: initialClient?.phone ?? '',
    website: initialClient?.website ?? '',
    status: initialClient?.status ?? 'LEAD',
    notes: initialClient?.notes ?? '',
    emailUnavailable: metadata.emailUnavailable === true,
    digitalPresenceUnavailable: metadata.digitalPresenceUnavailable === true,
    digitalProductType: getProductType(metadata.digitalProductType),
    digitalProductOther: metadata.digitalProductType && !PRODUCT_TYPES.includes(String(metadata.digitalProductType))
      ? String(metadata.digitalProductType)
      : '',
    audited: metadata.audited === true,
    industry: String(metadata.industry ?? ''),
    detectedProblem: String(metadata.detectedProblem ?? ''),
    possibleService: String(metadata.possibleService ?? ''),
    allowedChannel: String(metadata.allowedChannel ?? ''),
    prospectState: String(metadata.prospectState ?? ''),
    nextAction: String(metadata.nextAction ?? ''),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const editing = Boolean(initialClient);

  function set<K extends keyof typeof form>(field: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');

    const updatedMetadata: ProspectMetadata = {
      ...metadata,
      emailUnavailable: form.emailUnavailable,
      digitalPresenceUnavailable: form.digitalPresenceUnavailable,
      digitalProductType: form.digitalPresenceUnavailable
        ? ''
        : form.digitalProductType === 'Otro'
          ? form.digitalProductOther.trim() || 'Otro'
          : form.digitalProductType,
      audited: form.audited,
      industry: form.industry.trim(),
      detectedProblem: form.detectedProblem.trim(),
      possibleService: form.possibleService.trim(),
      allowedChannel: form.allowedChannel.trim(),
      prospectState: form.prospectState.trim(),
      nextAction: form.nextAction.trim(),
    };

    try {
      const client = initialClient
        ? await clientsApi.update(initialClient.id, {
            name: form.name.trim(),
            email: form.emailUnavailable ? null : form.email.trim() || null,
            phone: form.phone.trim() || null,
            website: form.digitalPresenceUnavailable ? null : form.website.trim() || null,
            status: form.status,
            notes: form.notes.trim() || null,
            metadata: updatedMetadata,
          })
        : await clientsApi.create({
            name: form.name.trim(),
            email: form.emailUnavailable ? undefined : form.email.trim() || undefined,
            phone: form.phone.trim() || undefined,
            website: form.digitalPresenceUnavailable ? undefined : form.website.trim() || undefined,
            status: form.status,
            notes: form.notes.trim() || undefined,
            metadata: updatedMetadata,
          });
      router.push(`/crm/clients/${client.id}`);
    } catch (submitError: unknown) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo guardar el prospecto.');
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-surface-700 px-6 py-4">
        <Link href="/crm/clients" className="text-sm text-surface-500 hover:text-surface-300">
          ← CRM
        </Link>
        <span className="text-surface-600">/</span>
        <h1 className="text-lg font-semibold text-surface-50">
          {editing ? 'Editar prospecto' : 'Nuevo prospecto'}
        </h1>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Empresa *">
              <input required minLength={2} maxLength={120} value={form.name} onChange={(event) => set('name', event.target.value)} className={INPUT} />
            </Field>
            <Field label="Rubro / industria">
              <input maxLength={200} value={form.industry} onChange={(event) => set('industry', event.target.value)} className={INPUT} placeholder="Roofing, HVAC…" />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email de contacto">
              <input
                type="email"
                value={form.email}
                disabled={form.emailUnavailable}
                onChange={(event) => set('email', event.target.value)}
                className={INPUT}
                placeholder="contacto@empresa.com"
              />
              <Toggle
                checked={form.emailUnavailable}
                onChange={(checked) => set('emailUnavailable', checked)}
                label="No tiene email disponible"
              />
            </Field>
            <Field label="Teléfono">
              <input value={form.phone} onChange={(event) => set('phone', event.target.value)} className={INPUT} placeholder="+1…" />
            </Field>
          </div>

          <section className="rounded-lg border border-surface-700 bg-surface-900/60 p-4">
            <Toggle
              checked={form.digitalPresenceUnavailable}
              onChange={(checked) => set('digitalPresenceUnavailable', checked)}
              label="No tiene web ni producto digital"
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Tipo de presencia digital">
                <select
                  value={form.digitalProductType}
                  disabled={form.digitalPresenceUnavailable}
                  onChange={(event) => set('digitalProductType', event.target.value)}
                  className={INPUT}
                >
                  {PRODUCT_TYPES.map((type) => <option key={type}>{type}</option>)}
                </select>
              </Field>
              {form.digitalProductType === 'Otro' && (
                <Field label="Especificá el tipo">
                  <input
                    value={form.digitalProductOther}
                    disabled={form.digitalPresenceUnavailable}
                    onChange={(event) => set('digitalProductOther', event.target.value)}
                    className={INPUT}
                    placeholder="Portal, debugging, SaaS…"
                  />
                </Field>
              )}
              <Field label={form.digitalProductType === 'Sitio web' ? 'URL del sitio' : 'URL o referencia digital'}>
                <input
                  type="url"
                  value={form.website}
                  disabled={form.digitalPresenceUnavailable}
                  maxLength={2048}
                  onChange={(event) => set('website', event.target.value)}
                  className={INPUT}
                  placeholder="https://empresa.com"
                />
              </Field>
            </div>
          </section>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Servicio posible">
              <input value={form.possibleService} onChange={(event) => set('possibleService', event.target.value)} className={INPUT} placeholder="Rediseño, optimización…" />
            </Field>
            <Field label="Canal permitido">
              <input value={form.allowedChannel} onChange={(event) => set('allowedChannel', event.target.value)} className={INPUT} placeholder="Email, teléfono, Facebook…" />
            </Field>
          </div>

          <Field label="Problema detectado">
            <textarea rows={4} maxLength={50000} value={form.detectedProblem} onChange={(event) => set('detectedProblem', event.target.value)} className={INPUT} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Estado de prospección">
              <input value={form.prospectState} onChange={(event) => set('prospectState', event.target.value)} className={INPUT} placeholder="Por contactar, contactado…" />
            </Field>
            <Field label="Próxima acción">
              <input value={form.nextAction} onChange={(event) => set('nextAction', event.target.value)} className={INPUT} placeholder="Enviar mensaje, llamar…" />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Estado del cliente">
              <select value={form.status} onChange={(event) => set('status', event.target.value as typeof form.status)} className={INPUT}>
                {STATUS_OPTIONS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
            </Field>
            <div className="space-y-3">
              <Toggle checked={form.audited} onChange={(checked) => set('audited', checked)} label="Sitio / producto auditado" />
              {initialClient && initialClient._count.audits > 0 && (
                <p className="text-xs text-surface-500">
                  Tiene {initialClient._count.audits} auditoría(s) registrada(s) en la plataforma.
                </p>
              )}
            </div>
          </div>

          <Field label="Notas y contexto">
            <textarea rows={6} maxLength={50000} value={form.notes} onChange={(event) => set('notes', event.target.value)} className={INPUT} placeholder="Información útil para el seguimiento comercial…" />
          </Field>

          {error && <p role="alert" className="rounded-md bg-red-950 px-3 py-2 text-sm text-red-300">{error}</p>}

          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="rounded-md bg-gold-500 px-4 py-2 text-sm font-semibold text-surface-900 hover:bg-gold-400 disabled:opacity-60">
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear prospecto'}
            </button>
            <Link href="/crm/clients" className="rounded-md border border-surface-600 px-4 py-2 text-sm text-surface-300 hover:bg-surface-800">
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <label className="mt-2 flex items-center gap-2 text-xs text-surface-400">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="accent-gold-500" />
      {label}
    </label>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-surface-300">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

const INPUT = 'w-full rounded-md border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-50 placeholder-surface-500 outline-none focus:border-gold-500 disabled:cursor-not-allowed disabled:opacity-50';
