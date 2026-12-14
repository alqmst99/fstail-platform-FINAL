'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { clientsApi, type Client, type ProspectChannel, type ProspectMetadata } from '../../lib/crm-api';
import { LEGACY_SERVICE_PACKAGES, SERVICE_PACKAGES, formatUsd, getReferenceRange } from '../../lib/prospect-pricing';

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

const INDUSTRIES = [
  'Contadores e impuestos',
  'Abogados (PYME/corporativo)',
  'Consultoras RR. HH.',
  'Seguros (agencias)',
  'MedSpas / estética',
  'Dentistas',
  'Fisioterapia',
  'Quiroprácticos',
  'Veterinarias',
  'Gimnasios / estudios',
  'Roofing',
  'HVAC',
  'Plomería / electricistas',
  'Remodelación / general contractors',
  'Paisajismo',
  'Piscinas',
  'Energía solar',
  'Control de plagas',
  'Limpieza comercial',
  'Mudanzas',
  'Self-storage',
  'Inmobiliarias',
  'Inspectores de vivienda',
  'Hoteles boutique / turismo',
  'Wedding planners / venues',
  'Academias / educación privada',
  'Guarderías',
  'Retail local',
  'Gastronomía / food trucks',
  'Logística / 3PL',
  'Proveedores industriales',
  'Talleres / auto repair',
];

const COUNTRIES = [
  'Argentina',
  'Bolivia',
  'Chile',
  'Colombia',
  'Costa Rica',
  'Cuba',
  'Ecuador',
  'El Salvador',
  'Estados Unidos',
  'Guatemala',
  'Honduras',
  'México',
  'Nicaragua',
  'Panamá',
  'Paraguay',
  'Perú',
  'República Dominicana',
  'Uruguay',
  'Venezuela',
  'Otro país',
];

const PROSPECT_CHANNEL_VALUES = new Set<string>([
  'INSTAGRAM',
  'FACEBOOK',
  'CELL_PHONE',
  'LINKEDIN',
  'EMAIL',
  'WHATSAPP',
  'MANUAL_REVIEW',
  'NONE',
]);

const REGIONS_BY_COUNTRY: Record<string, string[]> = {
  Argentina: ['Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Ciudad Autónoma de Buenos Aires', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán'],
  Bolivia: ['Beni', 'Chuquisaca', 'Cochabamba', 'La Paz', 'Oruro', 'Pando', 'Potosí', 'Santa Cruz', 'Tarija'],
  Chile: ['Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', 'Metropolitana de Santiago', 'O’Higgins', 'Maule', 'Ñuble', 'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'],
  Colombia: ['Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada'],
  'Costa Rica': ['Alajuela', 'Cartago', 'Guanacaste', 'Heredia', 'Limón', 'Puntarenas', 'San José'],
  Cuba: ['Artemisa', 'Camagüey', 'Ciego de Ávila', 'Cienfuegos', 'Granma', 'Guantánamo', 'Holguín', 'La Habana', 'Las Tunas', 'Matanzas', 'Mayabeque', 'Pinar del Río', 'Sancti Spíritus', 'Santiago de Cuba', 'Villa Clara', 'Isla de la Juventud'],
  Ecuador: ['Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Esmeraldas', 'Galápagos', 'Guayas', 'Imbabura', 'Loja', 'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo', 'Orellana', 'Pastaza', 'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsáchilas', 'Sucumbíos', 'Tungurahua', 'Zamora Chinchipe'],
  'El Salvador': ['Ahuachapán', 'Cabañas', 'Chalatenango', 'Cuscatlán', 'La Libertad', 'La Paz', 'La Unión', 'Morazán', 'San Miguel', 'San Salvador', 'San Vicente', 'Santa Ana', 'Sonsonate', 'Usulután'],
  'Estados Unidos': ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawái', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Luisiana', 'Maine', 'Maryland', 'Massachusetts', 'Míchigan', 'Minnesota', 'Misisipi', 'Misuri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregón', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'],
  Guatemala: ['Alta Verapaz', 'Baja Verapaz', 'Chimaltenango', 'Chiquimula', 'El Progreso', 'Escuintla', 'Guatemala', 'Huehuetenango', 'Izabal', 'Jalapa', 'Jutiapa', 'Petén', 'Quetzaltenango', 'Quiché', 'Retalhuleu', 'Sacatepéquez', 'San Marcos', 'Santa Rosa', 'Sololá', 'Suchitepéquez', 'Totonicapán', 'Zacapa'],
  Honduras: ['Atlántida', 'Choluteca', 'Colón', 'Comayagua', 'Copán', 'Cortés', 'El Paraíso', 'Francisco Morazán', 'Gracias a Dios', 'Intibucá', 'Islas de la Bahía', 'La Paz', 'Lempira', 'Ocotepeque', 'Olancho', 'Santa Bárbara', 'Valle', 'Yoro'],
  México: ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'],
  Nicaragua: ['Boaco', 'Carazo', 'Chinandega', 'Chontales', 'Estelí', 'Granada', 'Jinotega', 'León', 'Madriz', 'Managua', 'Masaya', 'Matagalpa', 'Nueva Segovia', 'Río San Juan', 'Rivas'],
  Panamá: ['Bocas del Toro', 'Chiriquí', 'Coclé', 'Colón', 'Darién', 'Herrera', 'Los Santos', 'Panamá', 'Panamá Oeste', 'Veraguas'],
  Paraguay: ['Alto Paraguay', 'Alto Paraná', 'Amambay', 'Asunción', 'Boquerón', 'Caaguazú', 'Caazapá', 'Canindeyú', 'Central', 'Concepción', 'Cordillera', 'Guairá', 'Itapúa', 'Misiones', 'Ñeembucú', 'Paraguarí', 'Presidente Hayes', 'San Pedro'],
  Perú: ['Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'],
  'República Dominicana': ['Azua', 'Bahoruco', 'Barahona', 'Dajabón', 'Distrito Nacional', 'Duarte', 'El Seibo', 'Elías Piña', 'Espaillat', 'Hato Mayor', 'Hermanas Mirabal', 'Independencia', 'La Altagracia', 'La Romana', 'La Vega', 'María Trinidad Sánchez', 'Monseñor Nouel', 'Monte Cristi', 'Monte Plata', 'Pedernales', 'Peravia', 'Puerto Plata', 'Samaná', 'San Cristóbal', 'San José de Ocoa', 'San Juan', 'San Pedro de Macorís', 'Sánchez Ramírez', 'Santiago', 'Santiago Rodríguez', 'Santo Domingo', 'Valverde'],
  Uruguay: ['Artigas', 'Canelones', 'Cerro Largo', 'Colonia', 'Durazno', 'Flores', 'Florida', 'Lavalleja', 'Maldonado', 'Montevideo', 'Paysandú', 'Río Negro', 'Rivera', 'Rocha', 'Salto', 'San José', 'Soriano', 'Tacuarembó', 'Treinta y Tres'],
  Venezuela: ['Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas', 'Bolívar', 'Carabobo', 'Caracas', 'Cojedes', 'Delta Amacuro', 'Falcón', 'Guárico', 'La Guaira', 'Lara', 'Mérida', 'Miranda', 'Monagas', 'Nueva Esparta', 'Portuguesa', 'Sucre', 'Táchira', 'Trujillo', 'Yaracuy', 'Zulia'],
};

function getProductType(value: unknown) {
  const saved = String(value ?? '');
  return PRODUCT_TYPES.includes(saved) ? saved : saved ? 'Otro' : 'Sitio web';
}

function getAllowedChannel(value: unknown) {
  const saved = String(value ?? '').trim().toLowerCase();
  const legacy: Record<string, ProspectChannel> = {
    instagram: 'INSTAGRAM',
    facebook: 'FACEBOOK',
    'cell phone': 'CELL_PHONE',
    linkedin: 'LINKEDIN',
    email: 'EMAIL',
    whatsapp: 'WHATSAPP',
    'manual review': 'MANUAL_REVIEW',
    none: 'NONE',
    'no permitido': 'NONE',
  };
  return legacy[saved] ?? 'MANUAL_REVIEW';
}

function isProspectChannel(value: string): value is ProspectChannel {
  return PROSPECT_CHANNEL_VALUES.has(value);
}

interface ClientEditorFormProps {
  initialClient?: Client;
}

export function ClientEditorForm({ initialClient }: ClientEditorFormProps) {
  const router = useRouter();
  const metadata = initialClient?.metadata ?? {};
  const auditCount = initialClient?._count?.audits ?? 0;
  const initialCountry = String(metadata.country ?? '');
  const initialState = String(metadata.state ?? '');
  const resolvedInitialCountry = COUNTRIES.includes(initialCountry)
    ? initialCountry
    : String(metadata.customCountry ?? initialCountry);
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
    customIndustry: metadata.industry && !INDUSTRIES.includes(String(metadata.industry))
      ? String(metadata.industry)
      : '',
    city: String(metadata.city ?? ''),
    country: String(metadata.country ?? ''),
    customCountry: String(metadata.customCountry ?? (initialCountry && !COUNTRIES.includes(initialCountry) ? initialCountry : '')),
    state: initialState,
    customState: String(metadata.customState ?? (
      initialState && !(REGIONS_BY_COUNTRY[resolvedInitialCountry] ?? []).includes(initialState)
        ? initialState
        : ''
    )),
    detectedProblem: String(metadata.detectedProblem ?? ''),
    possibleService: String(metadata.possibleService ?? ''),
    auditScore: String(metadata.auditScore ?? ''),
    auditFindings: String(metadata.auditFindings ?? ''),
    auditReportUrl: String(metadata.auditReportUrl ?? ''),
    suggestedPackage: String(metadata.suggestedPackage ?? ''),
    estimatedPriceUsd: String(metadata.estimatedPriceUsd ?? ''),
    growthGroup: String(metadata.growthGroup ?? ''),
    consentBasis: String(metadata.consentBasis ?? ''),
    sourceName: String(metadata.sourceName ?? ''),
    sourceDate: String(metadata.sourceDate ?? ''),
    retentionUntil: String(metadata.retentionUntil ?? ''),
    legalName: String(metadata.legalName ?? ''),
    tradeName: String(metadata.tradeName ?? ''),
    domain: String(metadata.domain ?? ''),
    confidenceScore: String(metadata.confidenceScore ?? ''),
    fieldCitations: String(metadata.fieldCitations ?? ''),
    googleBusinessUrl: String(metadata.googleBusinessUrl ?? ''),
    reviewsScore: String(metadata.reviewsScore ?? ''),
    reviewsCount: String(metadata.reviewsCount ?? ''),
    professionalLicense: String(metadata.professionalLicense ?? ''),
    recentPermits: String(metadata.recentPermits ?? ''),
    detectedStack: String(metadata.detectedStack ?? ''),
    pageSpeedScore: String(metadata.pageSpeedScore ?? ''),
    sslOk: metadata.sslOk === true ? 'yes' : metadata.sslOk === false ? 'no' : '',
    visibleLeadForm: metadata.visibleLeadForm === true ? 'yes' : metadata.visibleLeadForm === false ? 'no' : '',
    publicWhatsApp: String(metadata.publicWhatsApp ?? ''),
    publicDecisionMaker: String(metadata.publicDecisionMaker ?? ''),
    decisionMakerSource: String(metadata.decisionMakerSource ?? ''),
    businessEmailVerified: metadata.businessEmailVerified === true,
    auditPaidOffer: String(metadata.auditPaidOffer ?? ''),
    auditFreeCostInternalUsd: String(metadata.auditFreeCostInternalUsd ?? ''),
    contractSigned: String(metadata.contractSigned ?? ''),
    optOut: metadata.optOut === true,
    optOutDate: String(metadata.optOutDate ?? ''),
    language: String(metadata.language ?? ''),
    seasonalWindow: String(metadata.seasonalWindow ?? ''),
    allowedChannel: getAllowedChannel(metadata.allowedChannel),
    prospectState: String(metadata.prospectState ?? ''),
    nextAction: String(metadata.nextAction ?? ''),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const editing = Boolean(initialClient);
  const country = form.country === 'Otro país'
    ? form.customCountry.trim()
    : form.country && !COUNTRIES.includes(form.country)
      ? form.customCountry.trim() || form.country
      : form.country;
  const regions = REGIONS_BY_COUNTRY[country] ?? [];
  const hasCustomRegion = Boolean(form.state && !regions.includes(form.state));
  const region = form.state === 'Otro' || hasCustomRegion
    ? form.customState.trim() || (form.state === 'Otro' ? '' : form.state)
    : form.state;
  const referenceRange = getReferenceRange(form.suggestedPackage, country, region);

  useEffect(() => {
    if (!form.suggestedPackage) return;
    set('estimatedPriceUsd', referenceRange
      ? String(Math.round((referenceRange[0] + referenceRange[1]) / 2))
      : '');
  // The regional suggestion is recalculated when the selected package or location changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.suggestedPackage, country, region]);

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
      industry: (form.industry === 'Otro' ? form.customIndustry : form.industry).trim(),
      city: form.city.trim(),
      country,
      state: region,
      detectedProblem: form.detectedProblem.trim(),
      possibleService: form.possibleService.trim(),
      auditScore: form.auditScore === '' ? null : Number(form.auditScore),
      auditFindings: form.auditFindings.trim(),
      auditReportUrl: form.auditReportUrl.trim(),
      suggestedPackage: form.suggestedPackage,
      estimatedPriceUsd: form.estimatedPriceUsd === '' ? null : Number(form.estimatedPriceUsd),
      growthGroup: form.growthGroup,
      consentBasis: form.consentBasis.trim(),
      language: form.language.trim(),
      seasonalWindow: form.seasonalWindow.trim(),
      allowedChannel: form.optOut ? 'NONE' : form.allowedChannel.trim(),
      prospectState: form.prospectState.trim(),
      nextAction: form.nextAction.trim(),
      sourceName: form.sourceName.trim(),
      sourceDate: form.sourceDate,
      retentionUntil: form.retentionUntil,
      legalName: form.legalName.trim(),
      tradeName: form.tradeName.trim(),
      domain: form.domain.trim(),
      confidenceScore: form.confidenceScore === '' ? null : Number(form.confidenceScore),
      fieldCitations: form.fieldCitations.trim(),
      googleBusinessUrl: form.googleBusinessUrl.trim(),
      reviewsScore: form.reviewsScore === '' ? null : Number(form.reviewsScore),
      reviewsCount: form.reviewsCount === '' ? null : Number(form.reviewsCount),
      professionalLicense: form.professionalLicense.trim(),
      recentPermits: form.recentPermits.trim(),
      detectedStack: form.detectedStack.trim(),
      pageSpeedScore: form.pageSpeedScore === '' ? null : Number(form.pageSpeedScore),
      sslOk: form.sslOk === '' ? null : form.sslOk === 'yes',
      visibleLeadForm: form.visibleLeadForm === '' ? null : form.visibleLeadForm === 'yes',
      publicWhatsApp: form.publicWhatsApp.trim(),
      publicDecisionMaker: form.publicDecisionMaker.trim(),
      decisionMakerSource: form.decisionMakerSource.trim(),
      businessEmailVerified: form.businessEmailVerified,
      auditPaidOffer: form.auditPaidOffer.trim(),
      auditFreeCostInternalUsd: form.auditFreeCostInternalUsd === '' ? null : Number(form.auditFreeCostInternalUsd),
      contractSigned: form.contractSigned.trim(),
      optOut: form.optOut,
      optOutDate: form.optOutDate,
    };

    try {
      const location = { country: country.trim() || null, state: region.trim() || null, city: form.city.trim() || null };
      const client = initialClient
        ? await clientsApi.update(initialClient.id, {
            name: form.name.trim(),
            ...location,
            email: form.emailUnavailable ? null : form.email.trim() || null,
            phone: form.phone.trim() || null,
            website: form.digitalPresenceUnavailable ? null : form.website.trim() || null,
            industry: updatedMetadata.industry || null,
            allowedChannel: form.optOut ? 'NONE' : (form.allowedChannel || null) as ProspectChannel | null,
            status: form.status,
            notes: form.notes.trim() || null,
            metadata: updatedMetadata,
          })
        : await clientsApi.create({
            name: form.name.trim(),
            ...location,
            email: form.emailUnavailable ? undefined : form.email.trim() || undefined,
            phone: form.phone.trim() || undefined,
            website: form.digitalPresenceUnavailable ? undefined : form.website.trim() || undefined,
            industry: updatedMetadata.industry || undefined,
            allowedChannel: form.optOut ? 'NONE' : (form.allowedChannel || undefined) as ProspectChannel | undefined,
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
        <Link href="/crm/clients" className="text-sm text-surface-300 hover:text-surface-100">
          ← CRM
        </Link>
        <span className="text-surface-400">/</span>
        <h1 className="text-lg font-semibold text-surface-50">
          {editing ? 'Editar prospecto' : 'Nuevo prospecto'}
        </h1>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-5">
          <section className="space-y-4 rounded-lg border border-surface-700 bg-surface-900/60 p-4">
            <h2 className="text-sm font-semibold text-surface-100">Empresa y ubicación</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Empresa *">
                <input required minLength={2} maxLength={120} value={form.name} onChange={(event) => set('name', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Rubro / industria">
                <select
                  value={INDUSTRIES.includes(form.industry) ? form.industry : 'Otro'}
                  onChange={(event) => set('industry', event.target.value)}
                  className={INPUT}
                >
                  <option value="">Seleccionar rubro</option>
                  {INDUSTRIES.map((industry) => <option key={industry} value={industry}>{industry}</option>)}
                  <option value="Otro">Otro</option>
                </select>
                {(form.industry === 'Otro' || (Boolean(form.industry) && !INDUSTRIES.includes(form.industry))) && (
                  <input
                    maxLength={200}
                    value={form.customIndustry}
                    onChange={(event) => set('customIndustry', event.target.value)}
                    className={`${INPUT} mt-2`}
                    placeholder="Especificá el rubro"
                  />
                )}
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="País">
                <select
                  value={COUNTRIES.includes(form.country) ? form.country : form.country ? 'Otro país' : ''}
                  onChange={(event) => {
                    set('country', event.target.value);
                    set('state', '');
                    set('customState', '');
                    set('customCountry', '');
                  }}
                  className={INPUT}
                >
                  <option value="">Seleccionar país</option>
                  {COUNTRIES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                {(form.country === 'Otro país' || (Boolean(form.country) && !COUNTRIES.includes(form.country))) && (
                  <input
                    value={form.customCountry}
                    onChange={(event) => set('customCountry', event.target.value)}
                    className={`${INPUT} mt-2`}
                    placeholder="Ingresá el país"
                  />
                )}
              </Field>
              <Field label="Estado / provincia">
                <select
                  value={regions.includes(form.state) ? form.state : form.state ? 'Otro' : ''}
                  disabled={!country}
                  onChange={(event) => {
                    set('state', event.target.value);
                    set('customState', '');
                  }}
                  className={INPUT}
                >
                  <option value="">{country ? 'Seleccionar estado / provincia' : 'Primero seleccioná un país'}</option>
                  {regions.map((item) => <option key={item} value={item}>{item}</option>)}
                  <option value="Otro">Otro / no listado</option>
                </select>
                {(form.state === 'Otro' || hasCustomRegion) && (
                  <input
                    value={form.customState || (form.state === 'Otro' ? '' : form.state)}
                    onChange={(event) => {
                      set('state', 'Otro');
                      set('customState', event.target.value);
                    }}
                    className={`${INPUT} mt-2`}
                    placeholder="Ingresá el estado / provincia"
                  />
                )}
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Ciudad">
                <input maxLength={120} value={form.city} onChange={(event) => set('city', event.target.value)} className={INPUT} placeholder="Ciudad o área metropolitana" />
              </Field>
              <Field label="Idioma de negocio">
                <select value={form.language} onChange={(event) => set('language', event.target.value)} className={INPUT}>
                  <option value="">Seleccionar idioma</option>
                  <option>Español</option>
                  <option>Inglés</option>
                  <option>Bilingüe (ES/EN)</option>
                  <option>Otro</option>
                </select>
              </Field>
            </div>
          </section>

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
              <select value={form.optOut ? 'NONE' : form.allowedChannel} disabled={form.optOut} onChange={(event) => {
                if (isProspectChannel(event.target.value)) set('allowedChannel', event.target.value);
              }} className={INPUT}>
                <option value="MANUAL_REVIEW">Revisión manual requerida</option>
                <option value="EMAIL">Email · validar normativa local y baja</option>
                <option value="LINKEDIN">LinkedIn público · validar términos</option>
                <option value="WHATSAPP">WhatsApp · solo con opt-in</option>
                <option value="NONE">No contactar</option>
              </select>
              <p className="mt-1 text-xs text-surface-400">La selección no verifica la legalidad del canal. Si hay duda, dejá revisión manual.</p>
            </Field>
          </div>

          <Field label="Problema detectado">
            <textarea rows={4} maxLength={50000} value={form.detectedProblem} onChange={(event) => set('detectedProblem', event.target.value)} className={INPUT} />
          </Field>

          <section className="space-y-4 rounded-lg border border-surface-700 bg-surface-900/60 p-4">
            <h2 className="text-sm font-semibold text-surface-100">Auditoría y propuesta</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Score de auditoría (0–100)">
                <input type="number" min={0} max={100} value={form.auditScore} onChange={(event) => set('auditScore', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Link del reporte de auditoría">
                <input type="url" value={form.auditReportUrl} onChange={(event) => set('auditReportUrl', event.target.value)} className={INPUT} placeholder="https://…" />
              </Field>
            </div>
            <Field label="Hallazgos de auditoría">
              <textarea rows={3} maxLength={50000} value={form.auditFindings} onChange={(event) => set('auditFindings', event.target.value)} className={INPUT} placeholder="Un hallazgo por línea" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Paquete sugerido">
                <select value={form.suggestedPackage} onChange={(event) => set('suggestedPackage', event.target.value)} className={INPUT}>
                  <option value="">Seleccionar paquete</option>
                  {SERVICE_PACKAGES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  {LEGACY_SERVICE_PACKAGES.some((item) => item.value === form.suggestedPackage) && (
                    <optgroup label="Paquetes guardados (catálogo anterior)">
                      {LEGACY_SERVICE_PACKAGES.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </Field>
              <Field label="Precio estimado (USD)">
                <input type="number" min={0} step="50" value={form.estimatedPriceUsd} onChange={(event) => set('estimatedPriceUsd', event.target.value)} className={INPUT} placeholder="Se sugiere según región y paquete" />
                {referenceRange && (
                  <span className="mt-1 block text-xs text-surface-300">
                    Rango de referencia para {country}{region ? `, ${region}` : ''}: {formatUsd(referenceRange[0])}–{formatUsd(referenceRange[1])} USD. Referencia interna, no cotización.
                  </span>
                )}
                {form.suggestedPackage && country === 'Argentina' && (
                  <span className="mt-1 block text-xs text-surface-300">La guía indica precio variable en USD para Argentina; definí el importe manualmente.</span>
                )}
                {SERVICE_PACKAGES.some((item) => item.value === form.suggestedPackage) &&
                  country &&
                  !referenceRange && (
                  <span className="mt-1 block text-xs text-surface-300">El catálogo actual sólo tiene precios de lanzamiento para Florida; cotizá manualmente otros mercados.</span>
                )}
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Grupo de crecimiento">
                <select value={form.growthGroup} onChange={(event) => set('growthGroup', event.target.value)} className={INPUT}>
                  <option value="">Sin clasificar</option>
                  <option value="1">Grupo 1</option>
                  <option value="2">Grupo 2</option>
                  <option value="3">Grupo 3</option>
                  <option value="4">Grupo 4</option>
                  <option value="5">Grupo 5</option>
                  <option value="LATAM_HUB">Hub LATAM</option>
                </select>
              </Field>
              <Field label="Ventana / temporada sugerida">
                <input value={form.seasonalWindow} onChange={(event) => set('seasonalWindow', event.target.value)} className={INPUT} placeholder="Ej. Q1–Q2, mar–nov" />
              </Field>
            </div>
            <Field label="Consentimiento o base legal de contacto">
              <input value={form.consentBasis} onChange={(event) => set('consentBasis', event.target.value)} className={INPUT} placeholder="Opt-in, referido, fuente pública lícita, opt-out…" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Oferta de auditoría paga">
                <select value={form.auditPaidOffer} onChange={(event) => set('auditPaidOffer', event.target.value)} className={INPUT}>
                  <option value="">Ninguna / sin definir</option>
                  <option value="EXPRESS">Express</option>
                  <option value="PRO">Pro</option>
                  <option value="TECHNICAL">Técnica</option>
                </select>
              </Field>
              <Field label="Costo interno de auditoría gratis (USD)">
                <input type="number" min={0} step="0.01" value={form.auditFreeCostInternalUsd} onChange={(event) => set('auditFreeCostInternalUsd', event.target.value)} className={INPUT} />
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Contrato firmado / fecha">
                <input value={form.contractSigned} onChange={(event) => set('contractSigned', event.target.value)} className={INPUT} placeholder="No / Sí · AAAA-MM-DD" />
              </Field>
              <Field label="Estado de prospección">
                <input value={form.prospectState} onChange={(event) => set('prospectState', event.target.value)} className={INPUT} placeholder="Por contactar, contactado…" />
              </Field>
            </div>
          </section>

          <section id="osint" aria-labelledby="osint-fields-heading" className="scroll-mt-4 space-y-4 rounded-lg border border-gold-500/40 bg-surface-900/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="osint-fields-heading" className="text-sm font-semibold text-surface-100">Investigación OSINT · completar ficha</h2>
                <p className="mt-1 text-xs text-surface-300">Estos campos se guardan en la ficha del cliente y se pueden convertir en un informe imprimible.</p>
              </div>
              <Link href="/crm/osint" className="text-xs font-medium text-gold-300 hover:text-gold-200">Abrir registro de fuentes →</Link>
            </div>
            <p className="text-xs leading-relaxed text-surface-300">
              Solo datos comerciales visibles sin iniciar sesión. No agregues identificadores oficiales, datos financieros personales, credenciales ni datos de consumidores. La fecha de retención requiere revisión/eliminación manual; el CRM no purga registros automáticamente.
            </p>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Razón social pública">
                <input value={form.legalName} onChange={(event) => set('legalName', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Nombre comercial">
                <input value={form.tradeName} onChange={(event) => set('tradeName', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Dominio">
                <input value={form.domain} onChange={(event) => set('domain', event.target.value)} className={INPUT} placeholder="empresa.com" />
              </Field>
              <Field label="Fuente primaria">
                <input value={form.sourceName} onChange={(event) => set('sourceName', event.target.value)} className={INPUT} placeholder="Ej. sitio oficial / registro público" />
              </Field>
              <Field label="Fecha de captura">
                <input type="date" value={form.sourceDate} onChange={(event) => set('sourceDate', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Revisar / eliminar evidencia antes de">
                <input type="date" value={form.retentionUntil} onChange={(event) => set('retentionUntil', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Confianza (0–100)">
                <input type="number" min={0} max={100} value={form.confidenceScore} onChange={(event) => set('confidenceScore', event.target.value)} className={INPUT} />
              </Field>
            </div>
            <Field label="Citas por campo (un campo y URL pública por línea)">
              <textarea rows={3} value={form.fieldCitations} onChange={(event) => set('fieldCitations', event.target.value)} className={INPUT} placeholder={'Razón social: https://...\nWeb: https://...\nUbicación: https://...'} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Google Business URL">
                <input type="url" value={form.googleBusinessUrl} onChange={(event) => set('googleBusinessUrl', event.target.value)} className={INPUT} />
              </Field>
              <Field label="WhatsApp público del negocio">
                <input value={form.publicWhatsApp} onChange={(event) => set('publicWhatsApp', event.target.value)} className={INPUT} placeholder="Solo si está publicado por la empresa" />
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Score de reseñas (0–5)">
                <input type="number" min={0} max={5} step="0.1" value={form.reviewsScore} onChange={(event) => set('reviewsScore', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Cantidad de reseñas">
                <input type="number" min={0} step="1" value={form.reviewsCount} onChange={(event) => set('reviewsCount', event.target.value)} className={INPUT} />
              </Field>
              <Field label="PageSpeed (0–100)">
                <input type="number" min={0} max={100} value={form.pageSpeedScore} onChange={(event) => set('pageSpeedScore', event.target.value)} className={INPUT} />
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Licencia profesional pública (si aplica)">
                <input value={form.professionalLicense} onChange={(event) => set('professionalLicense', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Permisos recientes publicados">
                <input value={form.recentPermits} onChange={(event) => set('recentPermits', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Stack visible">
                <input value={form.detectedStack} onChange={(event) => set('detectedStack', event.target.value)} className={INPUT} />
              </Field>
              <Field label="Decisor nombrado públicamente por la empresa">
                <input value={form.publicDecisionMaker} onChange={(event) => set('publicDecisionMaker', event.target.value)} className={INPUT} placeholder="Solo nombre publicado en fuente empresarial pública" />
              </Field>
              <Field label="URL pública del decisor">
                <input type="url" value={form.decisionMakerSource} onChange={(event) => set('decisionMakerSource', event.target.value)} className={INPUT} />
              </Field>
              <Field label="SSL">
                <select value={form.sslOk} onChange={(event) => set('sslOk', event.target.value)} className={INPUT}><option value="">Sin revisar</option><option value="yes">Válido</option><option value="no">Problema visible</option></select>
              </Field>
              <Field label="Formulario / reserva visible">
                <select value={form.visibleLeadForm} onChange={(event) => set('visibleLeadForm', event.target.value)} className={INPUT}><option value="">Sin revisar</option><option value="yes">Visible</option><option value="no">No visible</option></select>
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Email de negocio verificado">
                <Toggle checked={form.businessEmailVerified} onChange={(checked) => set('businessEmailVerified', checked)} label="Verificado como contacto del negocio" />
              </Field>
              <Field label="No contactar / opt-out">
                <Toggle checked={form.optOut} onChange={(checked) => set('optOut', checked)} label="Bloquear todo contacto comercial" />
                {form.optOut && <input type="date" value={form.optOutDate} onChange={(event) => set('optOutDate', event.target.value)} className={`${INPUT} mt-2`} aria-label="Fecha de opt-out" />}
              </Field>
            </div>
          </section>

          <div className="grid gap-5 sm:grid-cols-2">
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
              {auditCount > 0 && (
                <p className="text-xs text-surface-300">
                  Tiene {auditCount} auditoría(s) registrada(s) en la plataforma.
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
