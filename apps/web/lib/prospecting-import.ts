import type * as ExcelJS from 'exceljs';
import type {
  ProspectAuditStatus,
  ProspectChannel,
  ProspectClassification,
  ProspectHighlight,
  ProspectMetadata,
  ProspectState,
} from './crm-api';

export interface ImportedProspect {
  name: string;
  email: string | null;
  phone: string | null;
  contact: string | null;
  website: string | null;
  industry: string | null;
  audited: ProspectAuditStatus | null;
  detectedProblem: string | null;
  possibleService: string | null;
  allowedChannel: ProspectChannel | null;
  prospectState: ProspectState | null;
  nextAction: string | null;
  classification: ProspectClassification;
  metadata: ProspectMetadata;
}

export function getMarketLocation(market: string) {
  const parts = market.split(',').map((part) => part.trim()).filter(Boolean);
  const country = parts[parts.length - 1]?.toLowerCase();
  if (
    parts.length >= 3 &&
    (country === 'usa' || country === 'us' || country === 'united states')
  ) {
    return { city: parts[0] ?? '', state: parts[1] ?? '' };
  }
  return { city: '', state: '' };
}

export interface ProspectWorkbookImport {
  prospects: ImportedProspect[];
  sheetsRead: string[];
  skippedRows: number;
  referenceLinks: string[];
}

const EXCEL_HIGHLIGHT_COLORS: Record<string, ProspectHighlight> = {
  FF00FF00: 'green',
  FFF1C232: 'yellow',
  FF6FA8DC: 'blue',
  FFFFFFFF: 'white',
};

const TARGET_COMPANIES = new Set([
  'Hossroofing',
  'ameritexroofingco',
  'Brinker Construction',
  'lucas aire',
  'overallac',
  'Royal AC Services',
  'truform_physical_therapy',
  'TWIN CREEKS PHYSICAL THERAPY',
].map(normalizeName));

const ALTERNATIVE_COMPANIES = new Set([
  'carsaconstructionroofingdfw',
  'Air care Duct & Dryer Vent Cleaning',
  'A/C Works',
  'Advanced Foot Specialists',
  'The Fit Pelvis I Pelvic Floor PT Dallas + McKinney',
  'innovativefootandanklecare',
].map(normalizeName));

const CHANNELS: Record<string, ProspectChannel> = {
  instagram: 'INSTAGRAM',
  facebook: 'FACEBOOK',
  'cell phone': 'CELL_PHONE',
  linkedin: 'LINKEDIN',
  likedin: 'LINKEDIN',
  email: 'EMAIL',
};

const STATES: Record<string, ProspectState> = {
  rejected: 'REJECTED',
  accepted: 'ACCEPTED',
  feedback: 'FEEDBACK',
  'non responce': 'NON_RESPONSE',
  contacted_1: 'CONTACTED_1',
  contacted_2: 'CONTACTED_2',
  contacted_3: 'CONTACTED_3',
};

function normalizeHeader(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

function normalizeDomain(value: string) {
  if (!value.trim()) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./i, '').toLocaleLowerCase();
  } catch {
    return '';
  }
}

function cellText(value: ExcelJS.CellValue | null | undefined) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  if ('text' in value && typeof value.text === 'string') return value.text.trim();
  if ('richText' in value) return value.richText.map((item) => item.text).join('').trim();
  if ('result' in value) return cellText(value.result);
  return '';
}

function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function looksLikePhone(value: string) {
  return (value.match(/\d/g)?.length ?? 0) >= 7;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  if (quoted) throw new Error('El CSV tiene una celda con comillas sin cerrar.');
  const header = rows[0];
  if (header?.[0]) header[0] = header[0].replace(/^\uFEFF/, '');
  return rows;
}

function getClassification(name: string): ProspectClassification {
  const normalized = normalizeName(name);
  if (TARGET_COMPANIES.has(normalized)) return 'TARGET';
  if (ALTERNATIVE_COMPANIES.has(normalized)) return 'ALTERNATIVE';
  return 'UNCLASSIFIED';
}

function classificationHighlight(classification: ProspectClassification): ProspectHighlight {
  if (classification === 'TARGET') return 'yellow';
  if (classification === 'ALTERNATIVE') return 'blue';
  if (classification === 'REFERENCE') return 'green';
  return 'none';
}

function classificationFromHighlight(highlight: ProspectHighlight | undefined): ProspectClassification {
  if (highlight === 'yellow') return 'TARGET';
  if (highlight === 'blue') return 'ALTERNATIVE';
  if (highlight === 'green') return 'REFERENCE';
  return 'UNCLASSIFIED';
}

function classificationLabel(classification: ProspectClassification) {
  return {
    TARGET: 'Target',
    ALTERNATIVE: 'Alternative',
    REFERENCE: 'Reference',
    UNCLASSIFIED: 'Sin clasificar',
  }[classification];
}

function parseRows(
  rows: string[][],
  sheetName: string,
  excelColors?: Map<number, ProspectHighlight>,
): { prospects: ImportedProspect[]; skippedRows: number; referenceLinks: string[] } {
  if (rows.length < 2) return { prospects: [], skippedRows: 0, referenceLinks: [] };

  const headers = new Map<number, string>();
  const headerRow = rows[0] ?? [];
  headerRow.forEach((value, index) => headers.set(index, normalizeHeader(value)));
  const companyColumn = [...headers.entries()].find(([, header]) =>
    ['empresa', 'company', 'nombre', 'name'].includes(header),
  )?.[0];
  if (companyColumn === undefined) {
    return { prospects: [], skippedRows: rows.length - 1, referenceLinks: [] };
  }

  const prospects: ImportedProspect[] = [];
  const referenceLinks = new Set<string>();
  const seenIdentities = new Set<string>();
  let skippedRows = 0;

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const values = rows[rowIndex] ?? [];
    const row = new Map<string, string>();
    for (const [column, header] of headers) row.set(header, (values[column] ?? '').trim());

    const name = (values[companyColumn] ?? '').trim();
    const populatedValues = values.map((value) => value.trim()).filter(Boolean);
    if (!name || normalizeHeader(name) === 'paginadereferencia') {
      const urls = populatedValues.filter((value) => /^https?:\/\//i.test(value));
      if (urls.length) urls.forEach((url) => referenceLinks.add(url));
      if (populatedValues.length) skippedRows += 1;
      continue;
    }

    if (/^https?:\/\//i.test(name)) {
      populatedValues
        .filter((value) => /^https?:\/\//i.test(value))
        .forEach((url) => referenceLinks.add(url));
      skippedRows += 1;
      continue;
    }

    const normalizedName = normalizeName(name);
    const industry = row.get('rubro') || row.get('industry') || row.get('sector') || '';
    const contact = row.get('contacto') || row.get('contact') || row.get('email') || '';
    const email = looksLikeEmail(contact) ? contact : null;
    const phone = !email && looksLikePhone(contact) ? contact : null;
    const rawWebsite = row.get('web') || row.get('website') || row.get('url') || '';
    const domain = normalizeDomain(rawWebsite);
    const identity = domain
      ? `${normalizedName}::${domain}`
      : `${normalizedName}::${normalizeName(sheetName)}`;
    if (seenIdentities.has(identity)) {
      skippedRows += 1;
      continue;
    }
    seenIdentities.add(identity);
    const auditText = (row.get('auditado') || row.get('auditoria') || row.get('audited') || '').toLowerCase();
    const audited: ProspectAuditStatus | null = /^auditado|^yes|^si$/.test(auditText)
      ? 'AUDITED'
      : /^no auditado|^no$/.test(auditText)
        ? 'NOT_AUDITED'
        : null;
    const allowedChannel = CHANNELS[(row.get('canalpermitido') || row.get('allowedchannel') || row.get('canal') || '').toLowerCase()] ?? null;
    const explicitProspectState = row.get('estadodeprospeccion') || row.get('prospectstate')
      || row.get('status') || '';
    const rawState = explicitProspectState || row.get('estado') || '';
    const prospectState = STATES[rawState.toLowerCase()] ?? null;
    const marketLocation = getMarketLocation(sheetName);
    const ambiguousState = row.get('estado') || '';
    const locationStateFromEstado = STATES[ambiguousState.toLowerCase()] ? '' : ambiguousState;
    const city = row.get('ciudad') || row.get('city') || row.get('municipio') || row.get('localidad')
      || marketLocation.city;
    const locationState = row.get('estadoprovincia') || row.get('stateprovince')
      || row.get('provincia') || row.get('state') || row.get('region')
      || locationStateFromEstado
      || marketLocation.state;
    const mappedClassification = getClassification(name);
    const excelHighlight = excelColors?.get(rowIndex);
    const classification = mappedClassification !== 'UNCLASSIFIED'
      ? mappedClassification
      : classificationFromHighlight(excelHighlight);
    const highlightColor = mappedClassification !== 'UNCLASSIFIED'
      ? classificationHighlight(mappedClassification)
      : excelHighlight ?? 'none';
    const detectedProblem = row.get('problemadetectado') || row.get('detectedproblem') || '';
    const possibleService = row.get('servicioposible') || row.get('possibleservice') || '';
    const nextAction = row.get('proximaaccion') || row.get('nextaction') || '';

    prospects.push({
      name,
      email,
      phone,
      contact: contact || null,
      website: rawWebsite || null,
      industry: industry || null,
      audited,
      detectedProblem: detectedProblem || null,
      possibleService: possibleService || null,
      allowedChannel,
      prospectState,
      nextAction: nextAction || null,
      classification,
      metadata: {
        market: sheetName.trim(),
        ...(city ? { city } : {}),
        ...(locationState ? { state: locationState } : {}),
        industry,
        audited: audited ? audited === 'AUDITED' : null,
        detectedProblem,
        possibleService,
        allowedChannel: row.get('canalpermitido') || row.get('allowedchannel') || row.get('canal') || '',
        prospectState: explicitProspectState || (prospectState ? rawState : ''),
        nextAction,
        leadCategory: classificationLabel(classification),
        highlightColor,
        emailUnavailable: !email,
        digitalPresenceUnavailable: !rawWebsite,
      },
    });
  }

  return { prospects, skippedRows, referenceLinks: [...referenceLinks] };
}

export async function parseProspectingWorkbook(buffer: ArrayBuffer): Promise<ProspectWorkbookImport> {
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook();
  await workbook.xlsx.load(buffer);

  const prospects: ImportedProspect[] = [];
  const sheetsRead: string[] = [];
  const referenceLinks = new Set<string>();
  let skippedRows = 0;

  for (const sheet of workbook.worksheets) {
    if (sheet.rowCount < 2) continue;

    const rows: string[][] = [];
    const excelColors = new Map<number, ProspectHighlight>();
    const companyColumn = Array.from({ length: sheet.columnCount }, (_, index) =>
      cellText(sheet.getRow(1).getCell(index + 1).value),
    ).findIndex((value) => ['empresa', 'company', 'nombre', 'name'].includes(normalizeHeader(value)));
    if (companyColumn < 0) {
      skippedRows += Math.max(sheet.rowCount - 1, 0);
      continue;
    }
    for (let rowNumber = 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const excelRow = sheet.getRow(rowNumber);
      const values = Array.from({ length: sheet.columnCount }, (_, index) =>
        cellText(excelRow.getCell(index + 1).value),
      );
      rows.push(values);
      if (rowNumber > 1) {
        const fill = excelRow.getCell(companyColumn + 1).fill;
        const color = fill?.type === 'pattern'
          ? EXCEL_HIGHLIGHT_COLORS[fill.fgColor?.argb?.toUpperCase() ?? '']
          : undefined;
        if (color) excelColors.set(rowNumber - 1, color);
      }
    }

    const result = parseRows(rows, sheet.name, excelColors);
    if (result.prospects.length) sheetsRead.push(sheet.name);
    prospects.push(...result.prospects);
    skippedRows += result.skippedRows;
    result.referenceLinks.forEach((url) => referenceLinks.add(url));
  }

  return { prospects, sheetsRead, skippedRows, referenceLinks: [...referenceLinks] };
}

export function parseProspectingCsv(
  text: string,
  sourceName = 'McKinney, Texas, USA',
): ProspectWorkbookImport {
  const rows = parseCsvRows(text);
  const parsed = parseRows(rows, sourceName);
  return {
    prospects: parsed.prospects,
    sheetsRead: parsed.prospects.length ? [sourceName] : [],
    skippedRows: parsed.skippedRows,
    referenceLinks: parsed.referenceLinks,
  };
}
