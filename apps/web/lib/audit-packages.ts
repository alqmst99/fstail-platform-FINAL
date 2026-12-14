import type { AuditSection } from './audit-api';

export type AuditPackageId = 'free' | 'express' | 'pro' | 'technical';

export interface AuditPackageField {
  key: string;
  label: string;
  hint: string;
  kind?: 'textarea' | 'checkbox';
  required?: boolean;
}

export interface AuditResource {
  label: string;
  url: string;
  note?: string;
}

export interface AuditPackage {
  id: AuditPackageId;
  label: string;
  price: string;
  description: string;
  deliverable: string;
  sectionKeys: string[];
  fields: AuditPackageField[];
  resources: AuditResource[];
  authorizationRequired?: boolean;
}

export const AUDIT_DETAILED_GUIDE_URL = '/guides/planes-precios-alcance-entrega.pdf#page=11';

const FREE_RESOURCES: AuditResource[] = [
  {
    label: 'BuiltWith · stack y tecnologías',
    url: 'https://builtwith.com/',
    note: 'Consulta individual; verificá límites de la cuenta gratis y no cargues listas.',
  },
  {
    label: 'ICANN Lookup · datos del dominio',
    url: 'https://lookup.icann.org/en',
    note: 'Registra solo los datos públicos relevantes; algunos registros ocultan información personal.',
  },
  {
    label: 'Google PageSpeed Insights',
    url: 'https://pagespeed.web.dev/',
    note: 'Consultá una URL por vez y guardá fecha, dispositivo y resultado.',
  },
  {
    label: 'WAVE · accesibilidad visible',
    url: 'https://wave.webaim.org/',
    note: 'Solo URLs públicas; el análisis se procesa en un servicio externo y no es una certificación.',
  },
  {
    label: 'Google Maps',
    url: 'https://maps.google.com/',
    note: 'Revisión manual de la ficha y datos comerciales públicos.',
  },
  {
    label: 'Chrome DevTools: modo dispositivo',
    url: 'https://developer.chrome.com/docs/devtools/device-mode/',
    note: 'Simulación visual manual; no reemplaza pruebas en dispositivos reales.',
  },
];

const EXPRESS_RESOURCES: AuditResource[] = [
  ...FREE_RESOURCES,
  {
    label: 'WebAIM · verificador de contraste',
    url: 'https://webaim.org/resources/contrastchecker/',
  },
  {
    label: 'Google Rich Results Test',
    url: 'https://search.google.com/test/rich-results',
  },
  {
    label: 'Nu Html Checker · validar una página',
    url: 'https://validator.w3.org/nu/',
    note: 'Revisión individual de una URL pública; no uses rastreo recursivo.',
  },
  {
    label: 'Schema.org · validador',
    url: 'https://validator.schema.org/',
  },
  {
    label: 'Chrome · comprobar HTTPS visible',
    url: 'https://support.google.com/chrome/answer/95617',
    note: 'Observación del indicador y certificado en el navegador; no es una prueba de seguridad.',
  },
  {
    label: 'Wappalyzer · consulta gratuita con cuenta',
    url: 'https://www.wappalyzer.com/lookup/',
    note: 'Consulta individual; evitá cargar listas o hacer búsquedas masivas.',
  },
];

export const AUDIT_PACKAGES: AuditPackage[] = [
  {
    id: 'free',
    label: 'Diagnóstico gratis · 1 página',
    price: 'Gratis',
    description: 'Nota de 0 a 100, tres hallazgos con captura, velocidad pública y ficha de Google. Sin llamada ni acceso a sistemas.',
    deliverable: 'Informe breve de una página; no se descuenta de un proyecto.',
    sectionKeys: ['mobileResponsive', 'performance', 'contactConversion', 'businessProfile', 'builtwith', 'whois', 'accessibility', 'uxConversion'],
    fields: [
      { key: 'scoreAndDate', label: 'Puntaje (0–100) y fecha', hint: 'Anotá cómo se obtuvo la nota y cuándo se revisó.' },
      { key: 'mobileFirstScreen', label: 'Primera pantalla en celular', hint: '¿El encabezado tapa el servicio o la acción principal? Describí lo visible.' },
      { key: 'publicSpeed', label: 'Velocidad pública', hint: 'URL evaluada, dispositivo y resultado de PageSpeed.' },
      { key: 'googleProfile', label: 'Ficha de Google', hint: 'URL pública y coherencia visible de nombre, ubicación y sitio.' },
      { key: 'topFindings', label: 'Tres hallazgos con evidencia', hint: 'Un hallazgo por línea: URL, observación, impacto y referencia a captura.' },
      { key: 'recommendedPlan', label: 'Plan de lista sugerido', hint: 'Nombre del plan y rango publicado; no inventes una cotización.' },
    ],
    resources: FREE_RESOURCES,
  },
  {
    id: 'express',
    label: 'Estándar · Express · USD 350–750',
    price: 'USD 350–750',
    description: 'PDF de 5–8 páginas, revisión únicamente pública. El importe se descuenta al 100% si firman un proyecto dentro de 30 días.',
    deliverable: 'Portada, capturas, hallazgos priorizados, SEO básico, HTTPS visible, contacto y plan sugerido.',
    sectionKeys: [
      'mobileResponsive', 'performance', 'sslPublic', 'contactConversion', 'businessProfile',
      'seoBasics', 'accessibilityPublic', 'pageIntegrity', 'analyticsVisible', 'stackPublic',
      'builtwith', 'whois', 'accessibility', 'uxConversion',
    ],
    fields: [
      { key: 'mobileHeader', label: 'Experiencia móvil y encabezado', hint: 'URL y captura; anotá si el servicio o CTA queda tapado.' },
      { key: 'performance', label: 'PageSpeed', hint: 'URL, fecha, móvil/escritorio y puntajes visibles.' },
      { key: 'businessProfile', label: 'Google Business y datos locales', hint: 'URL de Maps; compara nombre, teléfono, ubicación y sitio publicados.' },
      { key: 'seoBasics', label: 'SEO on-page básico', hint: 'Páginas seleccionadas: title, H1, sitemap si está enlazado y consistencia NAP.' },
      { key: 'httpsAndContact', label: 'HTTPS y contacto visible', hint: 'Estado HTTPS en navegador; formulario, reserva o teléfono visibles. No envíes el formulario.' },
      { key: 'findings', label: 'Hallazgos y capturas', hint: 'URL, evidencia, impacto alto/medio/bajo y recomendación por cada hallazgo.' },
      { key: 'recommendedPlan', label: 'Plan sugerido y rango', hint: 'Indica qué plan de lista resuelve los hallazgos y su rango vigente.' },
    ],
    resources: EXPRESS_RESOURCES,
  },
  {
    id: 'pro',
    label: 'Profesional · Pro · USD 1.200–2.500',
    price: 'USD 1.200–2.500',
    description: 'Incluye Express, comparación manual con 2–3 competidores, accesibilidad visible del formulario, plan de cuatro semanas y llamada de 45 minutos.',
    deliverable: 'PDF comparativo, acciones priorizadas a 30 días y llamada de entrega. Sigue sin acceso al servidor.',
    sectionKeys: [
      'mobileResponsive', 'performance', 'sslPublic', 'contactConversion', 'businessProfile',
      'seoBasics', 'accessibilityPublic', 'pageIntegrity', 'analyticsVisible', 'stackPublic',
      'builtwith', 'whois', 'accessibility', 'uxConversion',
    ],
    fields: [
      { key: 'mobileHeader', label: 'Experiencia móvil y encabezado', hint: 'URL y captura; anotá si el servicio o CTA queda tapado.' },
      { key: 'performance', label: 'PageSpeed', hint: 'URL, fecha, móvil/escritorio y puntajes visibles.' },
      { key: 'businessProfile', label: 'Google Business y datos locales', hint: 'URL de Maps; compara datos públicos con el sitio.' },
      { key: 'seoBasics', label: 'SEO on-page básico', hint: 'Páginas seleccionadas: title, H1, sitemap si está enlazado y consistencia NAP.' },
      { key: 'httpsAndContact', label: 'HTTPS y contacto visible', hint: 'Estado HTTPS en navegador; formulario, reserva o teléfono visibles. No envíes el formulario.' },
      { key: 'findings', label: 'Hallazgos y capturas', hint: 'URL, evidencia, impacto alto/medio/bajo y recomendación por cada hallazgo.' },
      { key: 'competitorComparison', label: 'Comparación con 2–3 competidores', hint: 'URLs públicas y comparación manual de propuesta, contacto y experiencia móvil.' },
      { key: 'formAccessibility', label: 'Accesibilidad visible del formulario', hint: 'Etiquetas, instrucciones, foco y contraste. No completes ni envíes formularios.' },
      { key: 'fourWeekPlan', label: 'Plan de cuatro semanas', hint: 'Acción, prioridad, semana sugerida y responsable propuesto.' },
      { key: 'debriefCall', label: 'Llamada de entrega (45 min)', hint: 'Fecha, asistentes y acuerdos; si no se realizó, dejarlo indicado.' },
    ],
    resources: EXPRESS_RESOURCES,
  },
  {
    id: 'technical',
    label: 'Técnica · USD 2.500–6.000 · NDA + autorización',
    price: 'USD 2.500–6.000',
    description: 'Solo con acuerdo de confidencialidad y autorización escrita que delimite exactamente los activos y métodos permitidos.',
    deliverable: 'Informe limitado al alcance autorizado; registra accesos utilizados y su revocación. No incluir claves en el PDF.',
    sectionKeys: [
      'mobileResponsive', 'performance', 'sslPublic', 'contactConversion', 'seoBasics',
      'accessibilityPublic', 'pageIntegrity', 'analyticsVisible', 'stackPublic', 'technicalSeo',
      'builtwith', 'whois', 'ssl', 'accessibility', 'uxConversion',
    ],
    authorizationRequired: true,
    fields: [
      { key: 'authorizationConfirmed', label: 'Confirmo que hay NDA y autorización escrita vigentes', hint: 'No iniciar trabajo técnico sin confirmación documental.', kind: 'checkbox', required: true },
      { key: 'ndaReference', label: 'Referencia del NDA / autorización', hint: 'ID o nombre del documento; no adjuntes ni pegues secretos.' },
      { key: 'authorizedScope', label: 'Alcance autorizado', hint: 'Activos, repositorios o ambientes expresamente incluidos y excluidos.', required: true },
      { key: 'allowedWindow', label: 'Ventana y métodos permitidos', hint: 'Registra límites definidos en la autorización; no amplíes el alcance.' },
      { key: 'codeAndDependencies', label: 'Código y dependencias proporcionados', hint: 'Anota referencia del material del cliente y resultados documentados; no pegues credenciales.' },
      { key: 'headersAndServerEvidence', label: 'Cabeceras y rendimiento del servidor', hint: 'Registra solo evidencia entregada o obtenida dentro del alcance autorizado; sin carga ni sondeos.' },
      { key: 'technicalSeo', label: 'SEO técnico autorizado', hint: 'Indexación o errores graves únicamente si la carta los incluye.' },
      { key: 'accessRevocation', label: 'Accesos usados y revocación', hint: 'Describe el cierre y deja constancia; nunca incluyas claves o tokens.' },
    ],
    resources: [
      ...EXPRESS_RESOURCES,
      {
        label: 'LibreCrawl · crawler SEO gratuito y open source',
        url: 'https://github.com/PhialsBasement/LibreCrawl',
        note: 'Reemplazo gratuito de Screaming Frog. Solo en sitios propios o autorizados; respeta robots.txt y límites, sin rastreos masivos.',
      },
      {
        label: 'Google Lighthouse · documentación',
        url: 'https://developer.chrome.com/docs/lighthouse/overview/',
        note: 'Alternativa gratuita para revisar una página seleccionada; no rastrea el sitio completo.',
      },
      {
        label: 'SSLShopper · SSL Checker',
        url: 'https://www.sslshopper.com/ssl-checker.html',
        note: 'Verificación puntual de certificado; úsalo solo sobre dominios propios o autorizados. No es una auditoría de seguridad.',
      },
      {
        label: 'Security Headers',
        url: 'https://securityheaders.com/',
        note: 'Solo sobre un dominio con autorización escrita; no ejecutes comprobaciones en lote ni lo presentes como pentest.',
      },
      {
        label: 'Sucuri SiteCheck',
        url: 'https://sitecheck.sucuri.net/',
        note: 'Solo con autorización del titular. Es un análisis remoto limitado; un resultado limpio no demuestra que el sitio esté libre de malware.',
      },
      {
        label: 'OWASP ASVS · estándar de requisitos',
        url: 'https://asvs.owasp.org/',
        note: 'Referencia documental; no es una herramienta para escanear sitios.',
      },
      {
        label: 'MDN · referencia de cabeceras HTTP',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers',
      },
      {
        label: 'npm · auditoría de dependencias',
        url: 'https://docs.npmjs.com/auditing-package-dependencies-for-security-vulnerabilities',
        note: 'Solo con autorización: npm transmite metadatos de dependencias al registry configurado. No subas código privado ni secretos.',
      },
    ],
  },
];

export function getAuditPackage(id: string | undefined): AuditPackage | undefined {
  return AUDIT_PACKAGES.find((auditPackage) => auditPackage.id === id);
}

export function getAuditPackageSectionKeys(id: string | undefined): Set<string> | undefined {
  const auditPackage = getAuditPackage(id);
  return auditPackage ? new Set(auditPackage.sectionKeys) : undefined;
}

const EXISTING_AUDIT_SECTION_FIELDS = new Set([
  'scoreAndDate',
  'mobileFirstScreen',
  'mobileHeader',
  'publicSpeed',
  'performance',
  'googleProfile',
  'businessProfile',
  'topFindings',
  'findings',
  'httpsAndContact',
  'seoBasics',
  'formAccessibility',
  'technicalSeo',
]);

const PACKAGE_MANAGED_SECTION_KEYS = new Set([
  'mobileResponsive',
  'performance',
  'sslPublic',
  'contactConversion',
  'businessProfile',
  'seoBasics',
  'accessibilityPublic',
  'pageIntegrity',
  'analyticsVisible',
  'stackPublic',
  'builtwith',
  'whois',
  'ssl',
  'securityHeaders',
  'siteCheck',
  'technicalSeo',
  'accessibility',
  'uxConversion',
]);

const PACKAGE_ONLY_SECTION_LABELS: Record<string, string> = {
  builtwith: 'BuiltWith — Stack y tecnologías',
  whois: 'Whois — Dominio',
  ssl: 'SSL Checker — Seguridad básica',
  technicalSeo: 'SEO técnico autorizado',
  accessibility: 'WAVE — Accesibilidad',
  uxConversion: 'Revisión manual — UX y conversión',
};

export function getAuditPackageAdditionalFields(id: string | undefined): AuditPackageField[] {
  return getAuditPackage(id)?.fields.filter((field) => !EXISTING_AUDIT_SECTION_FIELDS.has(field.key)) ?? [];
}

export function isPackageManagedSection(key: string): boolean {
  return PACKAGE_MANAGED_SECTION_KEYS.has(key);
}

export function configureAuditSections(
  sections: AuditSection[],
  packageId: string | undefined,
): AuditSection[] {
  const enabledKeys = getAuditPackageSectionKeys(packageId);
  if (!enabledKeys) return sections;
  const configured = sections.map((section) =>
    PACKAGE_MANAGED_SECTION_KEYS.has(section.key)
      ? { ...section, enabled: enabledKeys.has(section.key) }
      : section,
  );
  for (const key of enabledKeys) {
    const label = PACKAGE_ONLY_SECTION_LABELS[key];
    if (label && !configured.some((section) => section.key === key)) {
      configured.push({
        key,
        label,
        weight: 0,
        enabled: true,
        completed: false,
        score: null,
        observations: '',
        evidenceUrls: [],
      });
    }
  }
  return configured;
}

export function auditSectionsNeedPackageConfig(
  sections: AuditSection[],
  configuredSections: AuditSection[],
): boolean {
  return sections.length !== configuredSections.length
    || configuredSections.some((section, index) => section.enabled !== sections[index]?.enabled);
}

export function selectAuditChecklistFields(
  auditPackage: AuditPackage,
  values: Record<string, string>,
): Record<string, string> {
  const selected: Record<string, string> = {};
  for (const field of auditPackage.fields) {
    if (EXISTING_AUDIT_SECTION_FIELDS.has(field.key)) continue;
    const value = values[field.key];
    if (value !== undefined) selected[field.key] = value;
  }
  return selected;
}

export function parseAuditChecklist(value: string | undefined): {
  values: Record<string, string>;
  error: string | null;
} {
  if (!value) return { values: {}, error: null };

  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { values: {}, error: 'Los datos del plan de auditoría no tienen el formato esperado.' };
    }

    const values: Record<string, string> = {};
    for (const [key, fieldValue] of Object.entries(parsed)) {
      if (typeof fieldValue === 'string') values[key] = fieldValue;
    }
    return { values, error: null };
  } catch {
    return { values: {}, error: 'No se pudieron leer los campos guardados del plan de auditoría.' };
  }
}
