import type { AuditSection } from './audit-api';

export type ImportedAuditSection = Pick<
  AuditSection,
  'key' | 'label' | 'enabled' | 'completed' | 'score' | 'observations' | 'evidenceUrls'
>;

export interface AuditImportDraft {
  title: string;
  clientName: string;
  domain: string;
  date: string;
  generalInfo: Record<string, string>;
  sections: ImportedAuditSection[];
}

interface ToolDefinition {
  key: string;
  label: string;
  aliases: string[];
}

interface JsonBlock {
  start: number;
  end: number;
  value: Record<string, unknown>;
}

const TOOL_DEFINITIONS: ToolDefinition[] = [
  { key: 'builtwith', label: 'BuiltWith — Stack y tecnologías', aliases: ['builtwith', 'stacktecnologias'] },
  { key: 'whois', label: 'Whois — Dominio', aliases: ['whois', 'dominio'] },
  { key: 'ssl', label: 'SSL Checker — Seguridad básica', aliases: ['ssl', 'sslchecker'] },
  { key: 'securityHeaders', label: 'Security Headers — Seguridad', aliases: ['securityheaders', 'headersdeseguridad'] },
  { key: 'siteCheck', label: 'Sucuri SiteCheck — Malware', aliases: ['sucuri', 'sitecheck'] },
  { key: 'performance', label: 'PageSpeed Insights — Performance', aliases: ['pagespeed', 'pagespeedinsights', 'lighthouse', 'performance'] },
  { key: 'technicalSeo', label: 'LibreCrawl — SEO técnico (solo sitios autorizados)', aliases: ['librecrawl', 'screamingfrog', 'technicalseo', 'seotecnico'] },
  { key: 'accessibility', label: 'WAVE — Accesibilidad', aliases: ['wave', 'webaim', 'accessibility', 'accesibilidad'] },
  { key: 'uxConversion', label: 'Revisión manual — UX y conversión', aliases: ['revisionmanual', 'uxconversion', 'ux', 'conversion'] },
];

const LIGHTHOUSE_METRICS: [string, string][] = [
  ['first-contentful-paint', 'FCP'],
  ['largest-contentful-paint', 'LCP'],
  ['speed-index', 'Speed Index'],
  ['total-blocking-time', 'TBT'],
  ['cumulative-layout-shift', 'CLS'],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function toolDefinition(name: string, keyHint = '') {
  const normalizedName = normalize(name);
  const normalizedKey = normalize(keyHint);
  const definition = TOOL_DEFINITIONS.find((item) =>
    item.aliases.some((alias) =>
      normalizedName.includes(alias) || normalizedKey === normalize(item.key),
    ),
  );
  if (definition) return definition;

  const key = keyHint || `imported_${normalizedName || 'tool'}`;
  return { key, label: name || key, aliases: [] };
}

function validScore(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10) return null;
  return Math.round(value <= 1 ? value * 10 : value);
}

function isLighthouse(value: Record<string, unknown>): boolean {
  return isRecord(value.categories) && isRecord(value.audits);
}

function lighthouseSummary(result: Record<string, unknown>) {
  const categories = isRecord(result.categories) ? result.categories : {};
  const audits = isRecord(result.audits) ? result.audits : {};
  const config = isRecord(result.configSettings) ? result.configSettings : {};
  const settings = isRecord(result.settings) ? result.settings : {};
  const device = text(config.formFactor) || text(settings.formFactor) || 'dispositivo no indicado';
  const categoryLines = Object.entries(categories).flatMap(([key, value]) => {
    if (!isRecord(value) || typeof value.score !== 'number') return [];
    const label = text(value.title) || key;
    return [`${label}: ${Math.round(value.score * 100)}%`];
  });
  const metricLines = LIGHTHOUSE_METRICS.flatMap(([key, label]) => {
    const metric = audits[key];
    if (!isRecord(metric) || !text(metric.displayValue)) return [];
    return [`${label}: ${text(metric.displayValue)}`];
  });
  const problemLines = Object.values(audits)
    .filter((audit): audit is Record<string, unknown> =>
      isRecord(audit) && audit.score === 0 && Boolean(text(audit.title)),
    )
    .slice(0, 12)
    .map((audit) => `- ${text(audit.title)}${text(audit.displayValue) ? ` (${text(audit.displayValue)})` : ''}`);
  const url = text(result.finalDisplayedUrl) || text(result.requestedUrl);
  const lines = [
    `PageSpeed / Lighthouse — ${device}`,
    url ? `URL analizada: ${url}` : '',
    categoryLines.length ? `Categorías: ${categoryLines.join(' · ')}` : '',
    metricLines.length ? `Métricas: ${metricLines.join(' · ')}` : '',
    problemLines.length ? `Auditorías con fallo:\n${problemLines.join('\n')}` : '',
  ].filter(Boolean);
  const performance = isRecord(categories.performance) ? categories.performance.score : undefined;
  return {
    summary: lines.join('\n'),
    performanceScore: typeof performance === 'number' ? performance : undefined,
  };
}

function scanJsonBlocks(value: string): JsonBlock[] {
  const blocks: JsonBlock[] = [];
  let index = 0;
  while (index < value.length) {
    if (value[index] !== '{') {
      index++;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let matched = false;
    for (let cursor = index; cursor < value.length; cursor++) {
      const character = value[cursor];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === '{') depth++;
      else if (character === '}') {
        depth--;
        if (depth === 0) {
          try {
            const parsed: unknown = JSON.parse(value.slice(index, cursor + 1));
            if (isRecord(parsed)) blocks.push({ start: index, end: cursor + 1, value: parsed });
            index = cursor + 1;
            matched = true;
          } catch {
            index++;
          }
          break;
        }
      }
    }
    if (!matched) index++;
  }
  return blocks;
}

function summarizeText(value: string) {
  const blocks = scanJsonBlocks(value).filter(({ value: block }) => isLighthouse(block));
  if (!blocks.length) return { observations: value.trim(), performanceScore: undefined };

  const firstBlock = blocks[0];
  const lastBlock = blocks[blocks.length - 1];
  if (!firstBlock || !lastBlock) return { observations: value.trim(), performanceScore: undefined };

  const fragments: string[] = [];
  const prefix = value.slice(0, firstBlock.start).trim();
  const suffix = value.slice(lastBlock.end).trim();
  if (prefix) fragments.push(prefix);

  const scores: number[] = [];
  for (const [index, block] of blocks.entries()) {
    const summary = lighthouseSummary(block.value);
    fragments.push(`Resultado ${index + 1}:\n${summary.summary}`);
    if (summary.performanceScore !== undefined) scores.push(summary.performanceScore);
  }
  if (suffix) fragments.push(suffix);

  return {
    observations: fragments.join('\n\n').trim(),
    performanceScore: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : undefined,
  };
}

function safeEvidenceUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== 'string') return [];
    try {
      const url = new URL(item);
      return url.protocol === 'http:' || url.protocol === 'https:' ? [url.href] : [];
    } catch {
      return [];
    }
  });
}

function toImportedSection(item: Record<string, unknown>): ImportedAuditSection {
  const name = text(item.name) || text(item.tool) || text(item.label) || text(item.title);
  const keyHint = text(item.key);
  const definition = toolDefinition(name, keyHint);
  const rawNotes = item.observations ?? item.notes ?? item.findings ?? item.description ?? item.data ?? '';
  let observations = '';
  let performanceScore: number | undefined;

  if (isRecord(rawNotes) && isLighthouse(rawNotes)) {
    const summary = lighthouseSummary(rawNotes);
    observations = summary.summary;
    performanceScore = summary.performanceScore;
  } else {
    const summarized = summarizeText(typeof rawNotes === 'string' ? rawNotes : text(rawNotes));
    observations = summarized.observations;
    performanceScore = summarized.performanceScore;
  }

  const category = text(item.category);
  const status = text(item.status);
  const notes = [
    category ? `Categoría: ${category}` : '',
    status ? `Estado importado: ${status}` : '',
    observations,
  ].filter(Boolean).join('\n\n');
  if (notes.length > 50000) {
    throw new Error(`La sección "${definition.label}" supera el límite de 50.000 caracteres.`);
  }

  const explicitScore = validScore(item.score);
  const score = explicitScore ?? (
    performanceScore === undefined ? null : Math.round(performanceScore * 10)
  );
  const completed = typeof item.completed === 'boolean'
    ? item.completed
    : /complete|completad|done|finalizad/i.test(status) || Boolean(notes);

  return {
    key: definition.key,
    label: definition.label,
    enabled: item.enabled !== false,
    completed,
    score,
    observations: notes,
    evidenceUrls: safeEvidenceUrls(item.evidenceUrls),
  };
}

function importedGeneralInfo(value: unknown, domain: string, date: string): Record<string, string> {
  const source = isRecord(value) ? value : {};
  const generalInfo: Record<string, string> = {};
  const websiteUrl = text(source.websiteUrl) || domain;
  if (websiteUrl) {
    try {
      generalInfo.websiteUrl = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`).href;
    } catch {
      throw new Error('El dominio del informe no es una URL válida.');
    }
  }
  for (const key of ['industry', 'objective', 'context'] as const) {
    const valueText = text(source[key]);
    if (valueText) generalInfo[key] = valueText;
  }
  if (date && !generalInfo.context?.includes(date)) {
    generalInfo.context = [generalInfo.context, `Fecha del informe importado: ${date}`].filter(Boolean).join('\n\n');
  }
  return generalInfo;
}

function auditFromJson(raw: unknown): AuditImportDraft {
  if (!isRecord(raw)) throw new Error('El JSON debe contener un objeto de auditoría.');

  const lighthouseResult = isRecord(raw.lighthouseResult) ? raw.lighthouseResult : undefined;
  const rawItems = Array.isArray(raw.tools)
    ? raw.tools
    : Array.isArray(raw.toolResults)
      ? raw.toolResults
      : Array.isArray(raw.sections)
        ? raw.sections
        : lighthouseResult || isLighthouse(raw)
          ? [{ name: 'PageSpeed Insights', data: lighthouseResult ?? raw, status: 'COMPLETADO' }]
          : [];
  const sections = rawItems.filter(isRecord).map(toImportedSection);
  if (!sections.length) {
    throw new Error('El JSON debe incluir una lista "tools" o "sections", o ser un resultado Lighthouse.');
  }

  const client = isRecord(raw.client) ? raw.client : {};
  const generalInfo = isRecord(raw.generalInfo) ? raw.generalInfo : {};
  const domain = text(raw.domain) ||
    text(raw.websiteUrl) ||
    text(generalInfo.websiteUrl) ||
    text(lighthouseResult?.requestedUrl) ||
    text(raw.requestedUrl) ||
    text(raw.finalUrl);
  const date = text(raw.date) || text(raw.auditDate) || text(raw.createdAt);
  const clientName = text(raw.clientName) || text(client.name) || text(raw.client);
  const title = text(raw.title) || `Auditoría web${clientName ? ` — ${clientName}` : ''}`;
  if (title.length < 3 || title.length > 200) {
    throw new Error('El título del JSON debe tener entre 3 y 200 caracteres.');
  }

  return {
    title,
    clientName,
    domain,
    date,
    generalInfo: importedGeneralInfo(generalInfo, domain, date),
    sections,
  };
}

function auditFromText(value: string): AuditImportDraft {
  const matches = [...value.matchAll(/^\s*HERRAMIENTA:\s*([^\[\r\n]+?)(?:\s*\[([^\]]+)\])?\s*$/gim)];
  if (!matches.length) {
    throw new Error('El texto no coincide con un informe con secciones "HERRAMIENTA:".');
  }

  const clientName = value.match(/^\s*Cliente:\s*(.+)\s*$/im)?.[1]?.trim() ?? '';
  const domain = value.match(/^\s*Dominio:\s*(.+)\s*$/im)?.[1]?.trim() ?? '';
  const date = value.match(/^\s*Fecha:\s*(.+)\s*$/im)?.[1]?.trim() ?? '';
  const sourceTitle = value.split(/\r?\n/, 1)[0]?.trim() ?? '';
  const sections = matches.map((match, index) => {
    const toolName = match[1]?.trim();
    if (!toolName) throw new Error('Una sección del informe no tiene nombre de herramienta.');
    const start = match.index ?? 0;
    const end = matches[index + 1]?.index ?? value.length;
    const block = value.slice(start, end);
    const category = block.match(/^\s*Categoría:\s*(.+)\s*$/im)?.[1]?.trim() ?? '';
    const notesStart = block.indexOf('Notas del auditor:');
    let notes = notesStart >= 0 ? block.slice(notesStart + 'Notas del auditor:'.length) : '';
    notes = notes.replace(/\r\n/g, '\n').replace(/\n-{5,}\s*$/, '').trim();
    return toImportedSection({
      name: toolName,
      status: match[2]?.trim() ?? '',
      category,
      notes,
    });
  });

  const title = [sourceTitle || 'Auditoría web', clientName, date].filter(Boolean).join(' — ');
  return {
    title: title.slice(0, 200),
    clientName,
    domain,
    date,
    generalInfo: importedGeneralInfo({}, domain, date),
    sections,
  };
}

export function parseAuditImport(contents: string, filename = ''): AuditImportDraft {
  const trimmed = contents.trim();
  if (!trimmed) throw new Error('El archivo está vacío.');
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{')) {
    try {
      return auditFromJson(JSON.parse(trimmed) as unknown);
    } catch (error: unknown) {
      if (filename.toLowerCase().endsWith('.json')) {
        throw new Error(error instanceof Error ? `JSON inválido: ${error.message}` : 'El archivo JSON no es válido.');
      }
    }
  }
  return auditFromText(contents);
}
