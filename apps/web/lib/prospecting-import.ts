import type * as ExcelJS from 'exceljs';
import type { ProspectHighlight, ProspectMetadata } from './crm-api';

export interface ImportedProspect {
  name: string;
  email?: string;
  phone?: string;
  website?: string;
  metadata: ProspectMetadata;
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

function findValue(row: Map<string, string>, ...headers: string[]) {
  for (const header of headers) {
    const value = row.get(normalizeHeader(header));
    if (value) return value;
  }
  return '';
}

function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function looksLikePhone(value: string) {
  return (value.match(/\d/g)?.length ?? 0) >= 7;
}

export async function parseProspectingWorkbook(buffer: ArrayBuffer): Promise<ProspectWorkbookImport> {
  const { Workbook } = await import('exceljs');
  const workbook = new Workbook();
  await workbook.xlsx.load(buffer);

  const prospects: ImportedProspect[] = [];
  const sheetsRead: string[] = [];
  let skippedRows = 0;
  const referenceLinks = new Set<string>();
  const seenNames = new Set<string>();

  for (const sheet of workbook.worksheets) {
    if (sheet.rowCount < 2) continue;

    const headers = new Map<number, string>();
    sheet.getRow(1).eachCell((cell, column) => {
      headers.set(column, normalizeHeader(cellText(cell.value)));
    });

    const companyColumn = [...headers.entries()].find(([, header]) =>
      ['empresa', 'company', 'nombre', 'name'].includes(header),
    )?.[0];
    if (!companyColumn) {
      skippedRows += Math.max(sheet.rowCount - 1, 0);
      continue;
    }

    sheetsRead.push(sheet.name);

    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
      const excelRow = sheet.getRow(rowNumber);
      const row = new Map<string, string>();
      for (const [column, header] of headers) {
        row.set(header, cellText(excelRow.getCell(column).value));
      }

      const name = cellText(excelRow.getCell(companyColumn).value);
      if (!name || normalizeHeader(name) === 'paginadereferencia') {
        let hasContent = false;
        excelRow.eachCell((cell) => {
          if (cellText(cell.value)) hasContent = true;
        });
        if (hasContent) skippedRows += 1;
        continue;
      }

      const industry = findValue(row, 'Rubro', 'Industry', 'Sector');
      const contact = findValue(row, 'Contacto', 'Contact', 'Email');
      const rawWebsite = findValue(row, 'Web', 'Website', 'URL');
      const nonEmptyValues = [...row.values()].filter(Boolean);
      if (
        /^https?:\/\//i.test(name) &&
        nonEmptyValues.every((value) => /^https?:\/\//i.test(value))
      ) {
        for (const value of nonEmptyValues) {
          if (/^https?:\/\//i.test(value)) referenceLinks.add(value);
        }
        continue;
      }

      const nameKey = normalizeName(name);
      if (seenNames.has(nameKey)) {
        skippedRows += 1;
        continue;
      }
      seenNames.add(nameKey);

      const email = looksLikeEmail(contact) ? contact : undefined;
      const phone = !email && looksLikePhone(contact) ? contact : undefined;
      const isNoWebsite = /^(no|no[-\s]?directorio|sin web|sin sitio)$/i.test(rawWebsite);
      const website = !isNoWebsite && /^https?:\/\//i.test(rawWebsite) ? rawWebsite : undefined;
      const auditedValue = findValue(row, 'Auditoría', 'Auditado', 'Audited');
      const channel = findValue(row, 'Canal permitido', 'Allowed channel', 'Canal');
      const contactMethod = !email && !phone ? contact : '';
      const categoryEntry = [...row.entries()].find(([header, value]) =>
        header.startsWith('unnamed') && /^(target|alternative|reference)$/i.test(value),
      );
      const excelHighlight = excelRow.getCell(companyColumn).fill;
      const highlightColor = excelHighlight?.type === 'pattern'
        ? EXCEL_HIGHLIGHT_COLORS[excelHighlight.fgColor?.argb?.toUpperCase() ?? '']
        : undefined;

      prospects.push({
        name,
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
        ...(website ? { website } : {}),
        metadata: {
          industry,
          emailUnavailable: !email,
          digitalPresenceUnavailable: isNoWebsite,
          digitalProductType: website ? 'Sitio web' : '',
          audited: /^auditado|^yes|^si$/i.test(auditedValue),
          detectedProblem: findValue(row, 'Problema detectado', 'Detected problem'),
          possibleService: findValue(row, 'Servicio posible', 'Possible service'),
          allowedChannel: channel || contactMethod,
          prospectState: findValue(row, 'Estado', 'Status'),
          nextAction: findValue(row, 'Próxima acción', 'Proxima accion', 'Next action'),
          market: sheet.name.trim(),
          ...(highlightColor ? { highlightColor } : {}),
          ...(categoryEntry ? { leadCategory: categoryEntry[1] } : {}),
        },
      });
    }
  }

  return { prospects, sheetsRead, skippedRows, referenceLinks: [...referenceLinks] };
}
