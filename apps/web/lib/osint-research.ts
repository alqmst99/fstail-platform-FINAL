export type OsintSectionId =
  | 'companyIdentity'
  | 'digitalPresence'
  | 'localReputation'
  | 'publicSignals'
  | 'crossCheck';

export type OsintConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface OsintResearchSection {
  findings: string;
  sourceUrls: string;
  confidence: OsintConfidence | '';
}

export interface OsintResearch {
  objective: string;
  sections: Record<OsintSectionId, OsintResearchSection>;
  updatedAt?: string;
}

export interface OsintClientContext {
  name: string;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  website?: string | null;
  domain?: string | null;
}

export interface OsintSourceLink {
  name: string;
  url: string;
  note: string;
}

export const OSINT_CONFIDENCE_OPTIONS: { value: OsintConfidence; label: string }[] = [
  { value: 'HIGH', label: 'Alta · fuente oficial o confirmación independiente' },
  { value: 'MEDIUM', label: 'Media · fuente pública fiable, falta contraste' },
  { value: 'LOW', label: 'Baja · indicio indirecto o dato no confirmado' },
];

export const OSINT_SECTIONS: {
  id: OsintSectionId;
  title: string;
  objective: string;
  steps: string[];
}[] = [
  {
    id: 'companyIdentity',
    title: 'Identidad y registro comercial',
    objective: 'Contrastar el nombre comercial, razón social pública y estado de registro de la empresa.',
    steps: [
      'Buscá primero el registro oficial de empresas de la jurisdicción.',
      'Compará el nombre y estado con el sitio oficial; registrá diferencias sin inferir irregularidades.',
      'No cargues identificadores personales, domicilios particulares ni datos detrás de login.',
    ],
  },
  {
    id: 'digitalPresence',
    title: 'Sitio web y presencia digital',
    objective: 'Documentar lo que la empresa publica en su sitio y canales digitales.',
    steps: [
      'Revisá manualmente páginas públicas: servicios, ubicación, contacto y experiencia móvil.',
      'Usá PageSpeed, WAVE o BuiltWith como referencias puntuales; anotá fecha y URL analizada.',
      'No rastrees el sitio en lote ni intentes acceder a cuentas o áreas privadas.',
    ],
  },
  {
    id: 'localReputation',
    title: 'Perfil local y reputación pública',
    objective: 'Reunir señales comerciales públicas como ficha local, reseñas y datos de contacto publicados.',
    steps: [
      'Registrá la URL pública del perfil y la fecha de consulta.',
      'Separá hechos observables de opiniones; anotá el número de reseñas y el promedio mostrado.',
      'No recopiles datos de clientes, autores de reseñas ni información personal.',
    ],
  },
  {
    id: 'publicSignals',
    title: 'Noticias y señales corporativas públicas',
    objective: 'Encontrar publicaciones empresariales relevantes en medios y fuentes institucionales.',
    steps: [
      'Buscá comunicados, noticias y certificaciones que mencionen a la empresa.',
      'Preferí la publicación original y corroborá fechas y contexto.',
      'No conviertas una mención o resultado de búsqueda en una conclusión legal.',
    ],
  },
  {
    id: 'crossCheck',
    title: 'Contraste y hallazgos',
    objective: 'Comparar los datos publicados por la empresa con fuentes públicas independientes.',
    steps: [
      'Cuando sea posible, verifica cada afirmación importante con dos fuentes independientes.',
      'Anotá coincidencias, diferencias y limitaciones, con la URL específica de cada fuente.',
      'Incluí solo hechos relacionados con el objeto comercial de la investigación.',
    ],
  },
];

const FLORIDA_SUNBIZ_SOURCE: OsintSourceLink = {
  name: 'Florida Sunbiz · registro corporativo',
  url: 'https://search.sunbiz.org/Inquiry/CorporationSearch/ByName',
  note: 'Registro oficial de Florida. Usá la búsqueda por nombre y contrastá la ficha original.',
};

export const OSINT_REFERENCE_SOURCES: OsintSourceLink[] = [
  FLORIDA_SUNBIZ_SOURCE,
  {
    name: 'OpenCorporates · directorio de empresas',
    url: 'https://opencorporates.com/companies',
    note: 'Fuente secundaria para descubrir registros; verificá los datos en el registro oficial.',
  },
  {
    name: 'Google Maps · perfiles públicos',
    url: 'https://www.google.com/maps',
    note: 'Consulta manual de presencia comercial y reseñas públicas.',
  },
  {
    name: 'Google News · noticias',
    url: 'https://news.google.com/',
    note: 'Usá resultados como pistas y revisá la publicación original.',
  },
  {
    name: 'LinkedIn · páginas de empresas',
    url: 'https://www.linkedin.com/search/results/companies/',
    note: 'Revisá solo páginas empresariales accesibles públicamente y sus términos.',
  },
  {
    name: 'ICANN Lookup · datos del dominio',
    url: 'https://lookup.icann.org/en',
    note: 'Los datos pueden estar ocultos o limitados; no busques identificar personas.',
  },
  {
    name: 'Internet Archive · Wayback Machine',
    url: 'https://web.archive.org/',
    note: 'Historial público de páginas; verificá la fecha de cada captura.',
  },
  {
    name: 'PageSpeed Insights',
    url: 'https://pagespeed.web.dev/',
    note: 'Análisis puntual de una URL pública, no un rastreo del sitio.',
  },
  {
    name: 'BuiltWith · tecnologías visibles',
    url: 'https://builtwith.com/',
    note: 'Consulta individual; verificá límites y condiciones del servicio.',
  },
  {
    name: 'WAVE · accesibilidad web',
    url: 'https://wave.webaim.org/',
    note: 'Evaluación puntual de una página pública; no equivale a certificación.',
  },
];

export function emptyOsintResearch(): OsintResearch {
  return {
    objective: '',
    sections: Object.fromEntries(
      OSINT_SECTIONS.map(({ id }) => [id, { findings: '', sourceUrls: '', confidence: '' }]),
    ) as Record<OsintSectionId, OsintResearchSection>,
  };
}

export function parseOsintResearch(value: unknown): OsintResearch {
  const parsed = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const sectionValues = parsed.sections && typeof parsed.sections === 'object' && !Array.isArray(parsed.sections)
    ? parsed.sections as Record<string, unknown>
    : {};
  const defaults = emptyOsintResearch();

  for (const { id } of OSINT_SECTIONS) {
    const raw = sectionValues[id];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const section = raw as Record<string, unknown>;
    const confidence = section.confidence;
    defaults.sections[id] = {
      findings: typeof section.findings === 'string' ? section.findings : '',
      sourceUrls: typeof section.sourceUrls === 'string' ? section.sourceUrls : '',
      confidence: confidence === 'HIGH' || confidence === 'MEDIUM' || confidence === 'LOW'
        ? confidence
        : '',
    };
  }

  defaults.objective = typeof parsed.objective === 'string' ? parsed.objective : '';
  defaults.updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined;
  return defaults;
}

export function parsePublicSourceUrls(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter((line) => {
    try {
      const url = new URL(line);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  });
}

export function calculateOsintScore(value: unknown): number | null {
  const research = parseOsintResearch(value);
  const hasContent = Boolean(research.objective.trim()) || OSINT_SECTIONS.some(({ id }) => {
    const section = research.sections[id];
    return Boolean(section.findings.trim() || section.sourceUrls.trim() || section.confidence);
  });
  if (!hasContent) return null;

  const points = OSINT_SECTIONS.reduce((total, { id }) => {
    const section = research.sections[id];
    return total
      + (section.findings.trim() ? 8 : 0)
      + (parsePublicSourceUrls(section.sourceUrls).length > 0 ? 8 : 0)
      + (section.confidence ? 4 : 0);
  }, 0);
  return points;
}

export function hasOsintEvidence(metadata: Record<string, unknown>): boolean {
  if ((calculateOsintScore(metadata.osintResearch) ?? 0) > 0) return true;
  return [
    metadata.sourceName,
    metadata.sourceDate,
    metadata.fieldCitations,
    metadata.legalName,
    metadata.tradeName,
    metadata.googleBusinessUrl,
    metadata.confidenceScore,
  ].some((value) => value !== null && value !== undefined && String(value).trim() !== '');
}

export function getOsintSourcesForSection(
  sectionId: OsintSectionId,
  client: OsintClientContext,
): OsintSourceLink[] {
  const location = [client.city, client.state, client.country].filter(Boolean).join(' ');
  const query = encodeURIComponent(`"${client.name}" ${location}`.trim());
  const search = (suffix = '') => `https://www.google.com/search?q=${encodeURIComponent(`"${client.name}" ${location} ${suffix}`.trim())}`;
  const website = normalizePublicUrl(client.website);
  const domain = client.domain?.trim() || (website ? new URL(website).hostname : '');
  const isFlorida = ['fl', 'florida'].includes((client.state ?? '').trim().toLowerCase())
    && (!client.country || ['us', 'usa', 'united states', 'united states of america'].includes(client.country.trim().toLowerCase()));
  const businessRegistrySource: OsintSourceLink = isFlorida
    ? FLORIDA_SUNBIZ_SOURCE
    : {
      name: 'Buscar registro oficial de empresas',
      url: search('registro oficial de empresas'),
      note: 'Localizá el registro público de la jurisdicción y verificá la ficha original.',
    };
  const links: Record<OsintSectionId, OsintSourceLink[]> = {
    companyIdentity: [
      { name: 'Buscar en Google', url: search('empresa registro oficial'), note: 'Usá resultados para localizar el registro oficial; no como única prueba.' },
      businessRegistrySource,
      { name: 'OpenCorporates', url: `https://opencorporates.com/companies?q=${query}`, note: 'Directorio secundario: confirmá el resultado en el sitio oficial.' },
    ],
    digitalPresence: [
      ...(website ? [{ name: 'Abrir sitio oficial', url: website, note: 'Inspección manual de páginas públicas; no iniciar sesión.' }] : []),
      { name: 'Buscar páginas empresariales en LinkedIn', url: `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(client.name)}`, note: 'Revisá únicamente perfiles de empresa públicos.' },
      { name: 'PageSpeed Insights', url: website ? `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(website)}` : 'https://pagespeed.web.dev/', note: 'Consulta puntual de una URL pública.' },
      { name: 'WAVE', url: website ? `https://wave.webaim.org/report#/${encodeURIComponent(website)}` : 'https://wave.webaim.org/', note: 'Resultados de una página pública, no certificación.' },
      ...(domain ? [
        { name: 'BuiltWith', url: `https://builtwith.com/${encodeURIComponent(domain)}`, note: 'Consulta individual; tratá el resultado como indicio.' },
        { name: 'ICANN Lookup', url: `https://lookup.icann.org/en/lookup?name=${encodeURIComponent(domain)}`, note: 'No intentes identificar personas ni completar datos ocultos.' },
        { name: 'Wayback Machine', url: `https://web.archive.org/web/*/${encodeURIComponent(domain)}`, note: 'Compará capturas por fecha.' },
      ] : []),
    ],
    localReputation: [
      { name: 'Buscar en Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${client.name} ${location}`.trim())}`, note: 'Perfil comercial y reseñas públicas.' },
      { name: 'Google News', url: `https://news.google.com/search?q=${query}`, note: 'Verificá cada nota en la publicación original.' },
      { name: 'Buscar reseñas y menciones públicas', url: search('reseñas opiniones'), note: 'No recopiles datos de autores o consumidores.' },
    ],
    publicSignals: [
      { name: 'Buscar noticias sobre la empresa', url: `https://news.google.com/search?q=${query}`, note: 'Revisá autoría, fecha, fuente original y contexto.' },
      { name: 'Buscar comunicados y certificaciones', url: search('comunicado certificación empresa'), note: 'Preferí la fuente institucional que publicó el dato.' },
      { name: 'Buscar perfiles de empresa', url: `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(client.name)}`, note: 'No extraigas información personal de empleados.' },
    ],
    crossCheck: [
      { name: 'Buscar menciones independientes', url: search(), note: 'Contrastá nombre, ubicación y actividad con fuentes separadas.' },
      { name: 'Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${client.name} ${location}`.trim())}`, note: 'Compará solo datos comerciales publicados.' },
      ...(domain ? [{ name: 'Wayback Machine', url: `https://web.archive.org/web/*/${encodeURIComponent(domain)}`, note: 'Documentá fechas y cambios observables.' }] : []),
    ],
  };
  return links[sectionId];
}

function normalizePublicUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}
