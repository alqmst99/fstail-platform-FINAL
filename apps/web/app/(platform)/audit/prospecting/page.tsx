'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { AuditTabs } from '../../../../components/audit/audit-tabs';
import {
  clientsApi,
  type Client,
  type ProspectAuditStatus,
  type ProspectChannel,
  type ProspectClassification,
  type ProspectState,
} from '../../../../lib/crm-api';
import {
  parseProspectingCsv,
  parseProspectingWorkbook,
  type ImportedProspect,
  type ProspectWorkbookImport,
} from '../../../../lib/prospecting-import';

type AuditFilter = 'ALL' | 'AUDITED' | 'NOT_AUDITED';
type ClientUpdate = Parameters<typeof clientsApi.update>[1];
type SelectOption = { value: string; label: string };

const INDUSTRIES = ['Roofing', 'HVAC', 'physical therapy'];

const AUDIT_OPTIONS: SelectOption[] = [
  { value: '', label: '—' },
  { value: 'AUDITED', label: 'Auditado' },
  { value: 'NOT_AUDITED', label: 'No Auditado' },
];

const CHANNEL_OPTIONS: SelectOption[] = [
  { value: '', label: '—' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'CELL_PHONE', label: 'Cell Phone' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'EMAIL', label: 'Email' },
];

const STATE_OPTIONS: SelectOption[] = [
  { value: '', label: '—' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'FEEDBACK', label: 'Feedback' },
  { value: 'NON_RESPONSE', label: 'Non responce' },
  { value: 'CONTACTED_1', label: 'Contacted_1' },
  { value: 'CONTACTED_2', label: 'Contacted_2' },
  { value: 'CONTACTED_3', label: 'Contacted_3' },
];

const CLASSIFICATION_OPTIONS: SelectOption[] = [
  { value: 'TARGET', label: 'Target' },
  { value: 'ALTERNATIVE', label: 'Alternative' },
  { value: 'REFERENCE', label: 'Reference' },
  { value: 'UNCLASSIFIED', label: 'Sin clasificar' },
];

const CLASSIFICATION_LABELS: Record<ProspectClassification, string> = {
  TARGET: 'Target',
  ALTERNATIVE: 'Alternative',
  REFERENCE: 'Reference',
  UNCLASSIFIED: 'Sin clasificar',
};

const CLASSIFICATION_COLORS: Record<ProspectClassification, string | null> = {
  TARGET: '#F1C232',
  ALTERNATIVE: '#6FA8DC',
  REFERENCE: '#00FF00',
  UNCLASSIFIED: null,
};

const CHANNEL_LABELS: Record<ProspectChannel, string> = {
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  CELL_PHONE: 'Cell Phone',
  LINKEDIN: 'LinkedIn',
  EMAIL: 'Email',
};

const STATE_LABELS: Record<ProspectState, string> = {
  REJECTED: 'Rejected',
  ACCEPTED: 'Accepted',
  FEEDBACK: 'Feedback',
  NON_RESPONSE: 'Non responce',
  CONTACTED_1: 'Contacted_1',
  CONTACTED_2: 'Contacted_2',
  CONTACTED_3: 'Contacted_3',
};

function InlineTextCell({
  value,
  onSave,
  ariaLabel,
  placeholder = '—',
  multiline = false,
  type = 'text',
  disabled = false,
}: {
  value: string;
  onSave: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  multiline?: boolean;
  type?: 'text' | 'url';
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    if (draft !== value) onSave(draft);
  };
  const className = 'w-full min-w-0 border border-transparent bg-transparent px-1.5 py-1 text-[13px] leading-5 text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none disabled:opacity-60';

  if (multiline) {
    return (
      <textarea
        aria-label={ariaLabel}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        placeholder={placeholder}
        rows={1}
        disabled={disabled}
        className={`${className} min-h-8 max-h-48 resize-y whitespace-pre-wrap`}
      />
    );
  }

  return (
    <input
      aria-label={ariaLabel}
      type={type}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
    />
  );
}

function InlineSelectCell({
  value,
  options,
  onSave,
  ariaLabel,
  disabled = false,
}: {
  value: string;
  options: SelectOption[];
  onSave: (value: string) => void;
  ariaLabel: string;
  disabled?: boolean;
}) {
  const selectOptions = value && !options.some((option) => option.value === value)
    ? [{ value, label: value }, ...options]
    : options;

  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onSave(event.target.value)}
      disabled={disabled}
      className="w-full min-w-0 cursor-pointer border border-transparent bg-transparent px-1.5 py-1 text-[13px] leading-5 text-slate-900 hover:border-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none disabled:opacity-60"
    >
      {selectOptions.map((option) => (
        <option key={`${option.value}-${option.label}`} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}

function normalizeName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

function getClassification(client: Client): ProspectClassification {
  if (client.classification) return client.classification;
  const legacyCategory = String(client.metadata?.leadCategory ?? '').toLowerCase();
  if (legacyCategory === 'target') return 'TARGET';
  if (legacyCategory === 'alternative') return 'ALTERNATIVE';
  if (legacyCategory === 'reference') return 'REFERENCE';
  if (client.metadata?.highlightColor === 'yellow') return 'TARGET';
  if (client.metadata?.highlightColor === 'blue') return 'ALTERNATIVE';
  if (client.metadata?.highlightColor === 'green') return 'REFERENCE';
  return 'UNCLASSIFIED';
}

function getAuditStatus(client: Client): ProspectAuditStatus | null {
  if (client.audited !== null) return client.audited;
  if ((client._count?.audits ?? 0) > 0) return 'AUDITED';
  return null;
}

function getContact(client: Client) {
  return client.contact || client.email || client.phone || '';
}

function getIndustry(client: Client) {
  return client.industry ?? '';
}

function getProblem(client: Client) {
  return client.detectedProblem ?? '';
}

function getPossibleService(client: Client) {
  return client.possibleService ?? '';
}

function getAllowedChannel(client: Client): ProspectChannel | null {
  return client.allowedChannel;
}

function getProspectState(client: Client): ProspectState | null {
  return client.prospectState;
}

function getNextAction(client: Client) {
  return client.nextAction ?? '';
}

function isAudited(client: Client) {
  return getAuditStatus(client) === 'AUDITED' || (client._count?.audits ?? 0) > 0;
}

function isHttpUrl(value: string) {
  return /^https?:\/\//i.test(value);
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function classificationFromValue(value: string): ProspectClassification {
  if (value === 'TARGET' || value === 'ALTERNATIVE' || value === 'REFERENCE' || value === 'UNCLASSIFIED') {
    return value;
  }
  return 'UNCLASSIFIED';
}

function toCsvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportProspectsCsv(clients: Client[]) {
  const headers = [
    'Empresa',
    'Rubro',
    'Auditado',
    'Web',
    'Contacto',
    'Problema detectado',
    'Servicio posible',
    'Canal permitido',
    'Estado',
    'Próxima acción',
    'Clasificación',
  ];
  const rows = clients.map((client) => {
    const auditStatus = getAuditStatus(client);
    const channel = getAllowedChannel(client);
    const state = getProspectState(client);
    return [
      client.name,
      getIndustry(client),
      auditStatus ? (auditStatus === 'AUDITED' ? 'Auditado' : 'No Auditado') : '',
      client.website ?? '',
      getContact(client),
      getProblem(client),
      getPossibleService(client),
      channel ? CHANNEL_LABELS[channel] : '',
      state ? STATE_LABELS[state] : '',
      getNextAction(client),
      CLASSIFICATION_LABELS[getClassification(client)],
    ].map(toCsvCell).join(',');
  });
  const blob = new Blob([`\uFEFF${[headers.map(toCsvCell).join(','), ...rows].join('\r\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'prospectos-mckinney.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function isSameMarket(client: Client, prospect: ImportedProspect) {
  return String(client.metadata?.market ?? '').trim().toLowerCase()
    === String(prospect.metadata.market ?? '').trim().toLowerCase();
}

export default function AuditProspectingPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AuditFilter>('ALL');
  const [marketFilter, setMarketFilter] = useState('McKinney, Texas, USA');
  const [workbook, setWorkbook] = useState<ProspectWorkbookImport | null>(null);
  const [workbookName, setWorkbookName] = useState('');
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [importResult, setImportResult] = useState('');
  const [savingCells, setSavingCells] = useState<Set<string>>(new Set());

  const loadClients = useCallback(async () => {
    setLoadError('');
    try {
      const firstPage = await clientsApi.list({ page: 1, pageSize: 100 });
      const allClients = [...firstPage.data];
      for (let page = 2; page <= firstPage.totalPages; page += 1) {
        const nextPage = await clientsApi.list({ page, pageSize: 100 });
        allClients.push(...nextPage.data);
      }
      setClients(allClients);
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'No se pudieron cargar los prospectos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  const markets = useMemo(
    () => [...new Set(clients.map((client) => String(client.metadata?.market ?? '').trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
    [clients],
  );

  const matchedProspects = useMemo(() => {
    if (!workbook) return new Map<string, Client>();
    const result = new Map<string, Client>();
    for (const prospect of workbook.prospects) {
      const sameName = clients.filter((client) => normalizeName(client.name) === normalizeName(prospect.name));
      const match = sameName.find((client) => isSameMarket(client, prospect))
        ?? (sameName.length === 1 && !String(sameName[0]?.metadata?.market ?? '').trim() ? sameName[0] : undefined);
      if (match) result.set(prospect.name, match);
    }
    return result;
  }, [clients, workbook]);

  const visibleClients = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return clients.filter((client) => {
      const matchesSearch = !needle || [
        client.name,
        getIndustry(client),
        String(client.metadata?.market ?? ''),
        getProblem(client),
        getPossibleService(client),
      ].some((value) => value.toLocaleLowerCase().includes(needle));
      const matchesAudit =
        filter === 'ALL' ||
        (filter === 'AUDITED' ? isAudited(client) : !isAudited(client));
      const matchesMarket =
        marketFilter === 'ALL' || String(client.metadata?.market ?? '').trim() === marketFilter;
      return matchesSearch && matchesAudit && matchesMarket;
    });
  }, [clients, filter, marketFilter, search]);

  async function saveClientUpdate(client: Client, key: string, update: ClientUpdate) {
    const saveKey = `${client.id}:${key}`;
    setSavingCells((current) => new Set(current).add(saveKey));
    setSaveError('');
    try {
      await clientsApi.update(client.id, update);
      const { metadata, ...fields } = update;
      setClients((current) => current.map((item) =>
        item.id === client.id
          ? {
            ...item,
            ...fields,
            ...(metadata ? { metadata: { ...item.metadata, ...metadata } } : {}),
          }
          : item,
      ));
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error
          ? `No se guardó "${client.name}": ${error.message}`
          : `No se guardó "${client.name}".`,
      );
      await loadClients();
    } finally {
      setSavingCells((current) => {
        const next = new Set(current);
        next.delete(saveKey);
        return next;
      });
    }
  }

  function isSaving(client: Client, key: string) {
    return savingCells.has(`${client.id}:${key}`);
  }

  function saveText(client: Client, field: 'name' | 'industry' | 'website' | 'detectedProblem' | 'possibleService' | 'nextAction', value: string) {
    const next = value.trim();
    if (field === 'name' && !next) {
      setSaveError('Empresa es obligatoria y no puede quedar vacía.');
      return;
    }
    const nullableValue = next || null;
    void saveClientUpdate(client, field, {
      [field]: field === 'name' ? next : nullableValue,
    });
  }

  function saveContact(client: Client, value: string) {
    const contact = value.trim();
    void saveClientUpdate(client, 'contact', {
      contact: contact || null,
      email: isEmail(contact) ? contact : null,
      phone: contact && !isEmail(contact) && (contact.match(/\d/g)?.length ?? 0) >= 7 ? contact : null,
    });
  }

  function saveAuditStatus(client: Client, value: string) {
    const audited = value ? value as ProspectAuditStatus : null;
    void saveClientUpdate(client, 'audited', { audited });
  }

  function saveChannel(client: Client, value: string) {
    const allowedChannel = value ? value as ProspectChannel : null;
    void saveClientUpdate(client, 'allowedChannel', { allowedChannel });
  }

  function saveState(client: Client, value: string) {
    const prospectState = value ? value as ProspectState : null;
    void saveClientUpdate(client, 'prospectState', { prospectState });
  }

  function saveClassification(client: Client, value: string) {
    const classification = classificationFromValue(value);
    void saveClientUpdate(client, 'classification', { classification });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setFileError('');
    setImportResult('');
    setWorkbook(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFileError('El archivo supera el límite de 10 MB.');
      return;
    }

    try {
      const lowerName = file.name.toLowerCase();
      const parsed = lowerName.endsWith('.csv')
        ? parseProspectingCsv(await file.text())
        : lowerName.endsWith('.xlsx')
          ? await parseProspectingWorkbook(await file.arrayBuffer())
          : null;
      if (!parsed) {
        setFileError('Seleccioná un archivo .csv o .xlsx.');
        return;
      }
      if (!parsed.prospects.length) {
        setFileError('No encontré empresas para importar en el archivo.');
        return;
      }
      setWorkbook(parsed);
      setWorkbookName(file.name);
    } catch (error: unknown) {
      setFileError(error instanceof Error ? `No se pudo leer el archivo: ${error.message}` : 'No se pudo leer el archivo.');
    }
  }

  async function importWorkbook() {
    if (!workbook?.prospects.length) return;
    setImporting(true);
    setImportResult('');
    setImportProgress({ done: 0, total: workbook.prospects.length });
    const failed: string[] = [];
    let imported = 0;
    let updated = 0;

    for (let index = 0; index < workbook.prospects.length; index += 5) {
      const batch = workbook.prospects.slice(index, index + 5);
      const results = await Promise.all(batch.map(async (prospect) => {
        const existing = matchedProspects.get(prospect.name);
        try {
          if (existing) {
            await clientsApi.update(existing.id, prospect);
            return 'updated' as const;
          }
          await clientsApi.create({ ...prospect, status: 'LEAD' });
          return 'imported' as const;
        } catch (error: unknown) {
          failed.push(`${prospect.name}${error instanceof Error ? ` (${error.message})` : ''}`);
          return 'failed' as const;
        }
      }));
      imported += results.filter((result) => result === 'imported').length;
      updated += results.filter((result) => result === 'updated').length;
      setImportProgress({ done: Math.min(index + batch.length, workbook.prospects.length), total: workbook.prospects.length });
    }

    await loadClients();
    setImporting(false);
    setImportResult(
      `${imported} prospectos nuevos y ${updated} actualizados${failed.length ? `; ${failed.length} errores: ${failed.join(', ')}` : ''}.`,
    );
    setWorkbook(null);
  }

  const unclassifiedCount = visibleClients.filter((client) => getClassification(client) === 'UNCLASSIFIED').length;
  const targetCount = visibleClients.filter((client) => getClassification(client) === 'TARGET').length;
  const alternativeCount = visibleClients.filter((client) => getClassification(client) === 'ALTERNATIVE').length;
  const auditedCount = visibleClients.filter(isAudited).length;

  return (
    <div className="flex h-full flex-col bg-white">
      <header className="border-b border-slate-300 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Prospectos · McKinney, Texas, USA</h1>
            <p className="mt-1 text-sm text-slate-600">Editá las celdas directamente. Los cambios se guardan en la base de datos.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportProspectsCsv(visibleClients)}
              disabled={!visibleClients.length}
              className="border border-slate-500 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              Exportar vista CSV
            </button>
            <Link href="/crm/clients/new" className="border border-slate-800 bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700">
              + Nuevo prospecto
            </Link>
          </div>
        </div>
      </header>

      <AuditTabs active="prospecting" />

      <section className="space-y-3 border-b border-slate-300 bg-slate-50 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
            <span><strong>{clients.length}</strong> prospectos</span>
            <span><strong>{targetCount}</strong> Target</span>
            <span><strong>{alternativeCount}</strong> Alternative</span>
            <span><strong>{unclassifiedCount}</strong> Sin clasificar</span>
            <span><strong>{auditedCount}</strong> auditados</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar en la tabla…"
              aria-label="Buscar prospectos"
              className="w-full max-w-xs border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600"
            />
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as AuditFilter)}
              aria-label="Filtrar por auditoría"
              className="border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">Auditoría: todas</option>
              <option value="AUDITED">Auditado</option>
              <option value="NOT_AUDITED">No Auditado</option>
            </select>
            <select
              value={marketFilter}
              onChange={(event) => setMarketFilter(event.target.value)}
              aria-label="Filtrar por mercado"
              className="border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">Todos los mercados</option>
              {markets.map((market) => <option key={market} value={market}>{market}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-300 pt-3">
          <label className="cursor-pointer border border-slate-500 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-100">
            Importar Excel o CSV
            <input type="file" accept=".xlsx,.csv" onChange={handleFileChange} className="sr-only" />
          </label>
          {workbookName && <span className="text-sm text-slate-600">{workbookName}</span>}
          {workbook && (
            <>
              <span className="text-xs text-slate-700">
                {workbook.prospects.length} filas · {matchedProspects.size} existentes se actualizarán · {workbook.prospects.length - matchedProspects.size} nuevas · {workbook.skippedRows} filas auxiliares/vacías omitidas
              </span>
              <button
                type="button"
                onClick={() => void importWorkbook()}
                disabled={importing}
                className="border border-emerald-800 bg-emerald-800 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {importing ? `Guardando ${importProgress.done}/${importProgress.total}…` : 'Importar / actualizar filas'}
              </button>
              {workbook.referenceLinks.length > 0 && (
                <details className="basis-full text-xs text-slate-700">
                  <summary className="w-fit cursor-pointer py-1 font-medium">
                    Referencias del Excel — no se importan como prospectos ({workbook.referenceLinks.length})
                  </summary>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {workbook.referenceLinks.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline">
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
          {fileError && <p role="alert" className="basis-full text-sm text-red-700">{fileError}</p>}
          {importResult && <p role="status" className="basis-full text-sm text-emerald-800">{importResult}</p>}
        </div>
      </section>

      {(loadError || saveError) && (
        <p role="alert" className="border-b border-red-300 bg-red-50 px-4 py-2 text-sm text-red-800">
          {loadError || saveError}
        </p>
      )}

      <main className="min-h-0 flex-1 p-3 sm:p-4">
        {loading && <p className="mb-2 text-sm text-slate-600">Cargando prospectos…</p>}
        {!loading && !loadError && visibleClients.length === 0 && (
          <div className="border border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            No hay filas para mostrar. Importá el CSV de McKinney o cambiá los filtros.
          </div>
        )}
        <div className="max-h-[calc(100vh-250px)] min-h-[320px] overflow-auto border border-slate-400 bg-white">
          <table className="w-full min-w-[2380px] table-fixed border-collapse text-left text-[13px] text-slate-900">
            <colgroup>
              {[230, 150, 145, 300, 235, 320, 300, 170, 170, 270, 180].map((width, index) => (
                <col key={index} style={{ width }} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-20 bg-slate-200 text-xs font-semibold text-slate-800">
              <tr>
                {[
                  'Empresa',
                  'Rubro',
                  'Auditado',
                  'Web',
                  'Contacto',
                  'Problema detectado',
                  'Servicio posible',
                  'Canal permitido',
                  'Estado',
                  'Próxima acción',
                  'Clasificación',
                ].map((heading, index) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`border border-slate-400 px-2 py-2.5 ${index === 0 ? 'sticky left-0 z-30 bg-slate-200' : ''}`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleClients.map((client, rowIndex) => {
                const classification = getClassification(client);
                const rowColor = CLASSIFICATION_COLORS[classification]
                  ?? (rowIndex % 2 === 0 ? '#FFFFFF' : '#F3F4F6');
                const industry = getIndustry(client);
                const channel = getAllowedChannel(client);
                const state = getProspectState(client);
                const status = getAuditStatus(client);
                const sharedCellStyle = { backgroundColor: rowColor };
                const disabled = (key: string) => isSaving(client, key);

                return (
                  <tr key={client.id} className="align-top">
                    <td className="sticky left-0 z-10 border border-slate-300 p-0" style={sharedCellStyle}>
                      <div className="flex items-start">
                        <div className="min-w-0 flex-1">
                          <InlineTextCell
                            value={client.name}
                            ariaLabel={`Empresa: ${client.name}`}
                            onSave={(value) => saveText(client, 'name', value)}
                            disabled={disabled('name')}
                          />
                          <Link
                            href={`/crm/clients/${client.id}`}
                            className="mb-1 ml-2 inline-block text-[11px] text-blue-800 underline"
                          >
                            ficha
                          </Link>
                        </div>
                        {disabled('name') && <span className="pr-1 pt-2 text-[10px] text-slate-600">…</span>}
                      </div>
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineSelectCell
                        value={industry}
                        options={[{ value: '', label: '—' }, ...INDUSTRIES.map((value) => ({ value, label: value }))]}
                        ariaLabel={`Rubro: ${client.name}`}
                        onSave={(value) => saveText(client, 'industry', value)}
                        disabled={disabled('industry')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineSelectCell
                        value={status ?? ''}
                        options={AUDIT_OPTIONS}
                        ariaLabel={`Auditado: ${client.name}`}
                        onSave={(value) => saveAuditStatus(client, value)}
                        disabled={disabled('audited')}
                      />
                      {client._count.audits > 0 && (
                        <Link
                          href={`/audit/new?clientId=${client.id}`}
                          className="mb-1 ml-2 block text-[11px] text-blue-800 underline"
                        >
                          + auditoría ({client._count.audits})
                        </Link>
                      )}
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <div className="flex items-start gap-1">
                        <div className="min-w-0 flex-1">
                          <InlineTextCell
                            value={client.website ?? ''}
                            ariaLabel={`Web: ${client.name}`}
                            placeholder="URL o texto"
                            onSave={(value) => saveText(client, 'website', value)}
                            disabled={disabled('website')}
                          />
                        </div>
                        {client.website && isHttpUrl(client.website) && (
                          <a
                            href={client.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir web de ${client.name}`}
                            className="px-1 pt-1 text-blue-800 underline"
                          >
                            ↗
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineTextCell
                        value={getContact(client)}
                        ariaLabel={`Contacto: ${client.name}`}
                        onSave={(value) => saveContact(client, value)}
                        disabled={disabled('contact')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineTextCell
                        value={getProblem(client)}
                        ariaLabel={`Problema detectado: ${client.name}`}
                        multiline
                        onSave={(value) => saveText(client, 'detectedProblem', value)}
                        disabled={disabled('detectedProblem')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineTextCell
                        value={getPossibleService(client)}
                        ariaLabel={`Servicio posible: ${client.name}`}
                        multiline
                        onSave={(value) => saveText(client, 'possibleService', value)}
                        disabled={disabled('possibleService')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineSelectCell
                        value={channel ?? ''}
                        options={CHANNEL_OPTIONS}
                        ariaLabel={`Canal permitido: ${client.name}`}
                        onSave={(value) => saveChannel(client, value)}
                        disabled={disabled('allowedChannel')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineSelectCell
                        value={state ?? ''}
                        options={STATE_OPTIONS}
                        ariaLabel={`Estado: ${client.name}`}
                        onSave={(value) => saveState(client, value)}
                        disabled={disabled('prospectState')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineTextCell
                        value={getNextAction(client)}
                        ariaLabel={`Próxima acción: ${client.name}`}
                        multiline
                        onSave={(value) => saveText(client, 'nextAction', value)}
                        disabled={disabled('nextAction')}
                      />
                    </td>
                    <td className="border border-slate-300 p-0" style={sharedCellStyle}>
                      <InlineSelectCell
                        value={classification}
                        options={CLASSIFICATION_OPTIONS}
                        ariaLabel={`Clasificación: ${client.name}`}
                        onSave={(value) => saveClassification(client, value)}
                        disabled={disabled('classification')}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Target amarillo · Alternative azul · Reference verde · Sin clasificar blanco/gris. Editá y salí de la celda para guardar; los desplegables guardan al seleccionarlos.
        </p>
      </main>
    </div>
  );
}
