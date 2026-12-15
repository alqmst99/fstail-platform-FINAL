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
  getMarketLocation,
  parseProspectingCsv,
  parseProspectingWorkbook,
  type ImportedProspect,
  type ProspectWorkbookImport,
} from '../../../../lib/prospecting-import';
import { calculateOsintScore, hasOsintEvidence } from '../../../../lib/osint-research';
import { useAuth } from '../../../../lib/use-auth';

type AuditFilter = 'ALL' | 'AUDITED' | 'NOT_AUDITED';
type ClientUpdate = Parameters<typeof clientsApi.update>[1];
type SelectOption = { value: string; label: string };

const INDUSTRIES = ['Roofing', 'HVAC', 'physical therapy'];
type ProspectColumnId =
  | 'name'
  | 'city'
  | 'locationState'
  | 'industry'
  | 'website'
  | 'audited'
  | 'osintScore'
  | 'contact'
  | 'problem'
  | 'service'
  | 'channel'
  | 'state'
  | 'nextAction'
  | 'classification'
  | 'sourceName'
  | 'sourceDate'
  | 'confidenceScore'
  | 'fieldCitations';

const COLUMN_GROUPS: {
  label: string;
  columns: { id: ProspectColumnId; label: string; width: number }[];
}[] = [
  {
    label: 'Datos de la empresa',
    columns: [
      { id: 'name', label: 'Empresa', width: 190 },
      { id: 'city', label: 'Ciudad', width: 150 },
      { id: 'locationState', label: 'Estado / provincia', width: 150 },
      { id: 'industry', label: 'Rubro', width: 130 },
    ],
  },
  {
    label: 'Auditoría web',
    columns: [
      { id: 'website', label: 'Web', width: 220 },
      { id: 'audited', label: 'Auditado', width: 120 },
      { id: 'problem', label: 'Problema detectado', width: 210 },
      { id: 'service', label: 'Servicio posible', width: 200 },
    ],
  },
  {
    label: 'Contacto',
    columns: [
      { id: 'contact', label: 'Contacto', width: 170 },
      { id: 'channel', label: 'Canal permitido', width: 135 },
    ],
  },
  {
    label: 'Evidencia OSINT',
    columns: [
      { id: 'osintScore', label: 'OSINT /100', width: 140 },
      { id: 'sourceName', label: 'Fuente primaria', width: 180 },
      { id: 'sourceDate', label: 'Fecha fuente', width: 115 },
      { id: 'confidenceScore', label: 'Confianza / 100', width: 110 },
      { id: 'fieldCitations', label: 'Citas por campo', width: 240 },
    ],
  },
  {
    label: 'Seguimiento',
    columns: [
      { id: 'state', label: 'Estado de prospección', width: 145 },
      { id: 'nextAction', label: 'Próxima acción', width: 205 },
      { id: 'classification', label: 'Clasificación', width: 145 },
    ],
  },
];

const DEFAULT_COLUMNS: ProspectColumnId[] = [
  'name',
  'city',
  'locationState',
  'industry',
  'website',
  'osintScore',
  'state',
  'nextAction',
];

const AUDIT_OPTIONS: SelectOption[] = [
  { value: '', label: '—' },
  { value: 'AUDITED', label: 'Auditado' },
  { value: 'NOT_AUDITED', label: 'No Auditado' },
];

const CHANNEL_OPTIONS: SelectOption[] = [
  { value: '', label: '—' },
  { value: 'MANUAL_REVIEW', label: 'Revisión manual requerida' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'LINKEDIN', label: 'LinkedIn · revisar términos' },
  { value: 'EMAIL', label: 'Email · revisar reglas y opt-out' },
  { value: 'WHATSAPP', label: 'WhatsApp · solo con opt-in' },
  { value: 'NONE', label: 'No contactar' },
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
  TARGET: '#fef3c7',
  ALTERNATIVE: '#dbeafe',
  REFERENCE: '#dcfce7',
  UNCLASSIFIED: null,
};

const CHANNEL_LABELS: Record<ProspectChannel, string> = {
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  CELL_PHONE: 'Cell Phone',
  LINKEDIN: 'LinkedIn',
  EMAIL: 'Email',
  WHATSAPP: 'WhatsApp · solo con opt-in',
  MANUAL_REVIEW: 'Revisión manual requerida',
  NONE: 'No contactar',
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
  const className = 'w-full min-w-0 truncate border border-transparent bg-transparent px-1.5 py-1 text-[11px] leading-4 text-slate-900 placeholder:text-slate-500 hover:border-slate-400 focus:border-gold-500 focus:bg-white focus:outline-none disabled:opacity-60';

  if (multiline) {
    return (
      <textarea
        aria-label={ariaLabel}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        title={value}
        placeholder={placeholder}
        rows={1}
        disabled={disabled}
        className={`${className} h-7 min-h-7 max-h-7 resize-none overflow-hidden whitespace-nowrap focus:whitespace-pre-wrap`}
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
      title={value}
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
      title={selectOptions.find((option) => option.value === value)?.label}
      className="w-full min-w-0 cursor-pointer truncate border border-transparent bg-transparent px-1.5 py-1 text-[11px] leading-4 text-slate-900 hover:border-slate-400 focus:border-gold-500 focus:bg-white focus:outline-none disabled:opacity-60"
    >
      {selectOptions.map((option) => (
        <option key={`${option.value}-${option.label}`} value={option.value} className="bg-white text-slate-900">{option.label}</option>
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

function normalizeDomain(value: string | null | undefined) {
  if (!value?.trim()) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url.hostname.replace(/^www\./i, '').toLocaleLowerCase();
  } catch {
    return '';
  }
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
  return client.industry ?? String(client.metadata?.industry ?? '');
}

function getCity(client: Client) {
  const market = String(client.metadata?.market ?? '').trim();
  return client.metadata?.city !== undefined
    ? String(client.metadata.city).trim()
    : getMarketLocation(market).city || market;
}

function getLocationState(client: Client) {
  const market = String(client.metadata?.market ?? '').trim();
  return client.metadata?.state !== undefined
    ? String(client.metadata.state).trim()
    : getMarketLocation(market).state;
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
    'Ciudad',
    'Estado / provincia',
    'Rubro',
    'Auditado',
    'Web',
    'Cobertura OSINT /100',
    'Contacto',
    'Problema detectado',
    'Servicio posible',
    'Canal permitido',
    'Estado de prospección',
    'Próxima acción',
    'Clasificación',
  ];
  const rows = clients.map((client) => {
    const auditStatus = getAuditStatus(client);
    const channel = getAllowedChannel(client);
    const state = getProspectState(client);
    return [
      client.name,
      getCity(client),
      getLocationState(client),
      getIndustry(client),
      auditStatus ? (auditStatus === 'AUDITED' ? 'Auditado' : 'No Auditado') : '',
      client.website ?? '',
      String(calculateOsintScore(client.metadata?.osintResearch) ?? ''),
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
  anchor.download = 'prospectos.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function isSameMarket(client: Client, prospect: ImportedProspect) {
  return String(client.metadata?.market ?? '').trim().toLowerCase()
    === String(prospect.metadata.market ?? '').trim().toLowerCase();
}

function getAuditBorderStyle(index: number, columnCount: number, osintComplete: boolean) {
  const start = '#38bdf8';
  const end = '#84cc16';
  const colorAt = osintComplete
    ? blendHexColors(start, end, columnCount > 1 ? index / (columnCount - 1) : 0)
    : '#22c55e';

  return {
    borderTop: `2px solid ${colorAt}`,
    borderBottom: `2px solid ${colorAt}`,
    ...(index === 0 ? { borderLeft: `2px solid ${osintComplete ? start : colorAt}` } : {}),
    ...(index === columnCount - 1 ? { borderRight: `2px solid ${osintComplete ? end : colorAt}` } : {}),
  };
}

function blendHexColors(start: string, end: string, amount: number) {
  const toChannels = (color: string) => [
    Number.parseInt(color.slice(1, 3), 16),
    Number.parseInt(color.slice(3, 5), 16),
    Number.parseInt(color.slice(5, 7), 16),
  ];
  const startChannels = toChannels(start);
  const endChannels = toChannels(end);
  const channels = startChannels.map((channel, index) =>
    Math.round(channel + ((endChannels[index] ?? channel) - channel) * amount),
  );
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export default function AuditProspectingPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AuditFilter>('ALL');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [locationStateFilter, setLocationStateFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [visibleColumns, setVisibleColumns] = useState<Set<ProspectColumnId>>(
    () => new Set(DEFAULT_COLUMNS),
  );
  const [workbook, setWorkbook] = useState<ProspectWorkbookImport | null>(null);
  const [workbookName, setWorkbookName] = useState('');
  const [fileError, setFileError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [importResult, setImportResult] = useState('');
  const [savingCells, setSavingCells] = useState<Set<string>>(new Set());
  const [archivingClientId, setArchivingClientId] = useState<string | null>(null);
  const { user } = useAuth();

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

  const industries = useMemo(
    () => [...new Set([
      ...INDUSTRIES,
      ...clients.map(getIndustry),
      ...(workbook?.prospects.map((prospect) => prospect.industry ?? '') ?? []),
    ].filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
    [clients, workbook],
  );

  const cities = useMemo(
    () => [...new Set(clients.map(getCity).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
    [clients],
  );

  const locationStates = useMemo(
    () => [...new Set(clients.map(getLocationState).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
    [clients],
  );

  const visibleColumnDefinitions = useMemo(
    () => COLUMN_GROUPS.flatMap((group) => group.columns.filter((column) => visibleColumns.has(column.id))),
    [visibleColumns],
  );

  const matchedProspects = useMemo(() => {
    if (!workbook) return new Map<string, Client>();
    const result = new Map<string, Client>();
    for (const prospect of workbook.prospects) {
      const sameName = clients.filter((client) => normalizeName(client.name) === normalizeName(prospect.name));
      const importedDomain = normalizeDomain(prospect.website);
      const match = sameName.find((client) =>
        isSameMarket(client, prospect) &&
        (!importedDomain || normalizeDomain(client.website) === importedDomain),
      ) ?? (!importedDomain && sameName.length === 1 && !String(sameName[0]?.metadata?.market ?? '').trim()
        ? sameName[0]
        : undefined);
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
        getCity(client),
        getLocationState(client),
        String(client.metadata?.market ?? ''),
        client.website ?? '',
        getContact(client),
        getProblem(client),
        getPossibleService(client),
        getNextAction(client),
      ].some((value) => value.toLocaleLowerCase().includes(needle));
      const matchesAudit =
        filter === 'ALL' ||
        (filter === 'AUDITED' ? isAudited(client) : !isAudited(client));
      const matchesMarket =
        marketFilter === 'ALL' || String(client.metadata?.market ?? '').trim() === marketFilter;
      const matchesCity = !cityFilter || getCity(client) === cityFilter;
      const matchesLocationState = !locationStateFilter || getLocationState(client) === locationStateFilter;
      const matchesIndustry = !industryFilter || getIndustry(client) === industryFilter;
      const matchesState = !stateFilter || getProspectState(client) === stateFilter;
      return matchesSearch && matchesAudit && matchesMarket && matchesCity
        && matchesLocationState && matchesIndustry && matchesState;
    });
  }, [cityFilter, clients, filter, industryFilter, locationStateFilter, marketFilter, search, stateFilter]);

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

  async function archiveProspect(client: Client) {
    if (!window.confirm(`¿Mover "${client.name}" a la papelera? Podrás restaurarlo desde Clientes.`)) return;
    setArchivingClientId(client.id);
    setSaveError('');
    try {
      await clientsApi.delete(client.id);
      setClients((current) => current.filter((item) => item.id !== client.id));
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error
          ? `No se pudo archivar "${client.name}": ${error.message}`
          : `No se pudo archivar "${client.name}".`,
      );
    } finally {
      setArchivingClientId(null);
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
    if (field === 'industry') {
      void saveClientUpdate(client, field, {
        industry: nullableValue,
        metadata: { industry: next },
      });
      return;
    }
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
    const allowedChannel = client.metadata.optOut === true
      ? 'NONE'
      : value ? value as ProspectChannel : null;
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

  function renderField(client: Client, column: ProspectColumnId) {
    const disabled = (key: string) => isSaving(client, key);

    switch (column) {
      case 'name':
        return (
          <div className="flex min-w-0 items-center gap-1">
            <InlineTextCell
              value={client.name}
              ariaLabel={`Empresa: ${client.name}`}
              onSave={(value) => saveText(client, 'name', value)}
              disabled={disabled('name')}
            />
            <Link
              href={`/crm/clients/${client.id}`}
              className="shrink-0 px-1 text-[10px] text-sky-800 underline underline-offset-2 hover:text-sky-600"
            >
              ficha
            </Link>
            {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
              <button
                type="button"
                aria-label={`Archivar prospecto ${client.name}`}
                title="Mover a la papelera; se puede restaurar desde Clientes"
                disabled={archivingClientId === client.id || savingCells.has(`${client.id}:name`)}
                onClick={() => void archiveProspect(client)}
                className="shrink-0 px-1 text-[10px] font-medium text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
              >
                {archivingClientId === client.id ? '…' : 'Archivar'}
              </button>
            )}
          </div>
        );
      case 'city':
        return (
          <InlineTextCell
            value={getCity(client)}
            ariaLabel={`Ciudad: ${client.name}`}
            onSave={(value) => saveClientUpdate(client, 'city', { metadata: { city: value.trim() } })}
            disabled={disabled('city')}
          />
        );
      case 'locationState':
        return (
          <InlineTextCell
            value={getLocationState(client)}
            ariaLabel={`Estado o provincia: ${client.name}`}
            onSave={(value) => saveClientUpdate(client, 'locationState', { metadata: { state: value.trim() } })}
            disabled={disabled('locationState')}
          />
        );
      case 'industry':
        return (
          <InlineSelectCell
            value={getIndustry(client)}
            options={[{ value: '', label: '—' }, ...industries.map((value) => ({ value, label: value }))]}
            ariaLabel={`Rubro: ${client.name}`}
            onSave={(value) => saveText(client, 'industry', value)}
            disabled={disabled('industry')}
          />
        );
      case 'website':
        return (
          <div className="flex min-w-0 items-center gap-1">
            <InlineTextCell
              value={client.website ?? ''}
              ariaLabel={`Web: ${client.name}`}
              placeholder="URL o texto"
              onSave={(value) => saveText(client, 'website', value)}
              disabled={disabled('website')}
            />
            {client.website && isHttpUrl(client.website) && (
              <a
                href={client.website}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir web de ${client.name}`}
                title={client.website}
                className="shrink-0 px-1 text-sky-800 underline underline-offset-2 hover:text-sky-600"
              >
                ↗
              </a>
            )}
          </div>
        );
      case 'audited':
        return (
          <>
            <InlineSelectCell
              value={getAuditStatus(client) ?? ''}
              options={AUDIT_OPTIONS}
              ariaLabel={`Auditado: ${client.name}`}
              onSave={(value) => saveAuditStatus(client, value)}
              disabled={disabled('audited')}
            />
            {client._count.audits > 0 && (
              <Link
                href={`/audit/new?clientId=${client.id}`}
                className="block truncate px-2 pb-1 text-[10px] text-sky-800 underline underline-offset-2 hover:text-sky-600"
              >
                + auditoría ({client._count.audits})
              </Link>
            )}
          </>
        );
      case 'osintScore': {
        const score = calculateOsintScore(client.metadata?.osintResearch);
        return (
          <Link
            href={`/crm/clients/${client.id}/osint`}
            aria-label={`Investigación OSINT de ${client.name}: ${score === null ? 'sin iniciar' : `${score} de 100`}`}
            title="Abrir ficha de investigación OSINT"
            className="block truncate px-2 py-1 text-[11px] font-semibold text-sky-800 underline underline-offset-2 hover:text-sky-600"
          >
            {score === null ? 'Sin iniciar · Investigar' : `${score}/100 · Abrir`}
          </Link>
        );
      }
      case 'contact':
        return (
          <InlineTextCell
            value={getContact(client)}
            ariaLabel={`Contacto: ${client.name}`}
            onSave={(value) => saveContact(client, value)}
            disabled={disabled('contact')}
          />
        );
      case 'problem':
        return (
          <InlineTextCell
            value={getProblem(client)}
            ariaLabel={`Problema detectado: ${client.name}`}
            multiline
            onSave={(value) => saveText(client, 'detectedProblem', value)}
            disabled={disabled('detectedProblem')}
          />
        );
      case 'service':
        return (
          <InlineTextCell
            value={getPossibleService(client)}
            ariaLabel={`Servicio posible: ${client.name}`}
            multiline
            onSave={(value) => saveText(client, 'possibleService', value)}
            disabled={disabled('possibleService')}
          />
        );
      case 'channel':
        return (
          <InlineSelectCell
            value={getAllowedChannel(client) ?? ''}
            options={CHANNEL_OPTIONS}
            ariaLabel={`Canal permitido: ${client.name}`}
            onSave={(value) => saveChannel(client, value)}
            disabled={disabled('allowedChannel')}
          />
        );
      case 'state':
        return (
          <InlineSelectCell
            value={getProspectState(client) ?? ''}
            options={STATE_OPTIONS}
            ariaLabel={`Estado: ${client.name}`}
            onSave={(value) => saveState(client, value)}
            disabled={disabled('prospectState')}
          />
        );
      case 'nextAction':
        return (
          <InlineTextCell
            value={getNextAction(client)}
            ariaLabel={`Próxima acción: ${client.name}`}
            multiline
            onSave={(value) => saveText(client, 'nextAction', value)}
            disabled={disabled('nextAction')}
          />
        );
      case 'classification':
        return (
          <InlineSelectCell
            value={getClassification(client)}
            options={CLASSIFICATION_OPTIONS}
            ariaLabel={`Clasificación: ${client.name}`}
            onSave={(value) => saveClassification(client, value)}
            disabled={disabled('classification')}
          />
        );
      case 'sourceName':
      case 'sourceDate':
      case 'confidenceScore':
      case 'fieldCitations': {
        const key = column;
        const value = client.metadata[key];
        return (
          <InlineTextCell
            value={value == null ? '' : String(value)}
            ariaLabel={`${key}: ${client.name}`}
            multiline={key === 'fieldCitations'}
            onSave={(nextValue) => saveClientUpdate(client, key, {
              metadata: { [key]: key === 'confidenceScore' && nextValue.trim() !== '' ? Number(nextValue) : nextValue.trim() },
            })}
            disabled={disabled(key)}
          />
        );
      }
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-surface-950/95 text-surface-100">
      <header className="shrink-0 border-b border-surface-700 bg-surface-900/80 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-surface-50">Prospectos</h1>
            <p className="mt-1 text-sm text-surface-300">Editá las celdas directamente. Los cambios se guardan en la base de datos.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportProspectsCsv(visibleClients)}
              disabled={!visibleClients.length}
              className="rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm font-medium text-surface-100 hover:border-gold-500 disabled:opacity-50"
            >
              Exportar vista CSV
            </button>
            <Link href="/crm/clients/new" className="rounded-lg bg-gold-500 px-3 py-2 text-sm font-semibold text-surface-950 hover:bg-gold-400">
              + Nuevo prospecto
            </Link>
          </div>
        </div>
      </header>

      <div className="shrink-0">
        <AuditTabs active="prospecting" />
      </div>

      <section className="shrink-0 border-b border-surface-700 bg-surface-900/95 px-4 py-3 sm:px-6">
        <div
          className="sticky top-0 z-30 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-surface-700 bg-surface-900 px-4 py-2 sm:-mx-6 sm:px-6"
        >
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-surface-200">
            <span><strong>{clients.length}</strong> prospectos</span>
            <span><strong>{targetCount}</strong> Target</span>
            <span><strong>{alternativeCount}</strong> Alternative</span>
            <span><strong>{unclassifiedCount}</strong> Sin clasificar</span>
            <span><strong>{auditedCount}</strong> auditados</span>
          </div>
          <div className="flex w-full flex-wrap gap-2 lg:w-auto">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar en la tabla…"
              aria-label="Buscar prospectos"
              className="w-full min-w-[180px] flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2.5 py-2 text-xs text-surface-100 outline-none focus:border-gold-500 lg:w-48 lg:flex-none"
            />
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as AuditFilter)}
              aria-label="Filtrar por auditoría"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:flex-none"
            >
              <option value="ALL">Auditoría: todas</option>
              <option value="AUDITED">Auditado</option>
              <option value="NOT_AUDITED">No Auditado</option>
            </select>
            <select
              value={marketFilter}
              onChange={(event) => setMarketFilter(event.target.value)}
              aria-label="Filtrar por mercado"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:max-w-48"
            >
              <option value="ALL">Mercado: todos</option>
              {markets.map((market) => <option key={market} value={market}>{market}</option>)}
            </select>
            <select
              value={cityFilter}
              onChange={(event) => setCityFilter(event.target.value)}
              aria-label="Filtrar por ciudad"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:max-w-40"
            >
              <option value="">Ciudad: todas</option>
              {cities.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
            <select
              value={locationStateFilter}
              onChange={(event) => setLocationStateFilter(event.target.value)}
              aria-label="Filtrar por estado o provincia"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:max-w-44"
            >
              <option value="">Estado/provincia: todos</option>
              {locationStates.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
            <select
              value={industryFilter}
              onChange={(event) => setIndustryFilter(event.target.value)}
              aria-label="Filtrar por rubro"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:max-w-40"
            >
              <option value="">Rubro: todos</option>
              {industries.map((industry) => <option key={industry} value={industry}>{industry}</option>)}
            </select>
            <select
              value={stateFilter}
              onChange={(event) => setStateFilter(event.target.value)}
              aria-label="Filtrar por estado de prospección"
              className="min-w-0 flex-1 rounded-lg border border-surface-600 bg-surface-950 px-2 py-2 text-xs text-surface-100 lg:max-w-44"
            >
              <option value="">Seguimiento: todos</option>
              {STATE_OPTIONS.filter((option) => option.value).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <details className="relative">
              <summary className="cursor-pointer whitespace-nowrap rounded-lg border border-surface-600 bg-surface-950 px-2.5 py-2 text-xs text-surface-100">
                Columnas
              </summary>
              <div className="absolute right-0 z-40 mt-1 max-h-[70vh] w-64 overflow-y-auto rounded-lg border border-surface-600 bg-surface-900 p-3 shadow-lg">
                {COLUMN_GROUPS.map((group) => (
                  <fieldset key={group.label} className="mb-3 last:mb-0">
                    <legend className="mb-1 text-[11px] font-semibold text-surface-200">{group.label}</legend>
                    <div className="space-y-1">
                      {group.columns.map((column) => (
                        <label key={column.id} className="flex cursor-pointer items-center gap-2 text-xs text-surface-200">
                          <input
                            type="checkbox"
                            checked={visibleColumns.has(column.id)}
                            onChange={(event) => {
                              setVisibleColumns((current) => {
                                const next = new Set(current);
                                if (event.target.checked) next.add(column.id);
                                else if (column.id !== 'name') next.delete(column.id);
                                return next;
                              });
                            }}
                            disabled={column.id === 'name'}
                          />
                          {column.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </details>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3">
          <label className="cursor-pointer rounded-lg border border-surface-600 bg-surface-900 px-3 py-2 text-sm text-surface-100 hover:border-gold-500">
            Importar Excel o CSV
            <input type="file" accept=".xlsx,.csv" onChange={handleFileChange} className="sr-only" />
          </label>
          {workbookName && <span className="max-w-xs truncate text-sm text-surface-200" title={workbookName}>{workbookName}</span>}
          {workbook && (
            <>
              <span className="text-xs text-surface-200">
                {workbook.prospects.length} filas · {matchedProspects.size} existentes se actualizarán · {workbook.prospects.length - matchedProspects.size} nuevas · {workbook.skippedRows} filas auxiliares/vacías omitidas
              </span>
              <button
                type="button"
                onClick={() => void importWorkbook()}
                disabled={importing}
                className="rounded-lg border border-emerald-500/50 bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {importing ? `Guardando ${importProgress.done}/${importProgress.total}…` : 'Importar / actualizar filas'}
              </button>
              {workbook.referenceLinks.length > 0 && (
                <details className="basis-full text-xs text-surface-200">
                  <summary className="w-fit cursor-pointer py-1 font-medium">
                    Referencias del Excel — no se importan como prospectos ({workbook.referenceLinks.length})
                  </summary>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {workbook.referenceLinks.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
          {fileError && <p role="alert" className="basis-full text-sm text-red-300">{fileError}</p>}
          {importResult && <p role="status" className="basis-full text-sm text-emerald-300">{importResult}</p>}
        </div>
      </section>

      {(loadError || saveError) && (
        <p role="alert" className="border-b border-red-400/40 bg-red-950/60 px-4 py-2 text-sm text-red-200">
          {loadError || saveError}
        </p>
      )}

      <main className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
        {loading && <p className="mb-2 text-sm text-surface-300">Cargando prospectos…</p>}
        {!loading && !loadError && visibleClients.length === 0 && (
          <div className="rounded-xl border border-surface-700 bg-surface-900 p-8 text-center text-sm text-surface-300">
            No hay filas para mostrar. Importá un archivo CSV o Excel, o cambiá los filtros.
          </div>
        )}
        <div
          role="region"
          aria-label="Tabla de prospectos. Desplazate vertical u horizontalmente para ver más filas y columnas."
          tabIndex={0}
          className="hidden min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain rounded-xl border border-slate-300 bg-white md:block"
        >
          <table className="w-full min-w-[1240px] table-fixed border-separate border-spacing-0 text-left text-xs leading-4 text-slate-900">
            <colgroup>
              {visibleColumnDefinitions.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-20 bg-slate-100 text-[10px] font-semibold text-slate-800">
              <tr>
                {COLUMN_GROUPS.map((group) => {
                  const columns = group.columns.filter((column) => visibleColumns.has(column.id));
                  return columns.length ? (
                    <th
                      key={group.label}
                      colSpan={columns.length}
                      className="border border-slate-300 px-2 py-2 text-left uppercase tracking-wide text-slate-700"
                    >
                      {group.label}
                    </th>
                  ) : null;
                })}
              </tr>
              <tr>
                {visibleColumnDefinitions.map((column, index) => (
                  <th
                    key={column.id}
                    scope="col"
                    className={`border border-slate-300 px-2 py-2 text-slate-800 ${index === 0 ? 'sticky left-0 z-30 bg-slate-100' : ''}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleClients.map((client, rowIndex) => {
                const classification = getClassification(client);
                const classificationColor = CLASSIFICATION_COLORS[classification];
                const rowColor = classificationColor ?? (rowIndex % 2 === 0 ? '#ffffff' : '#f8fafc');
                const audited = isAudited(client);
                const osintComplete = audited && hasOsintEvidence(client.metadata);
                return (
                  <tr key={client.id} className="align-middle" style={{ backgroundColor: rowColor }}>
                    {visibleColumnDefinitions.map((column, index) => (
                      <td
                        key={column.id}
                        className={`border border-slate-200 p-0 ${index === 0 ? 'sticky left-0 z-10' : ''}`}
                        style={audited ? getAuditBorderStyle(index, visibleColumnDefinitions.length, osintComplete) : undefined}
                      >
                        {renderField(client, column.id)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto md:hidden">
          {visibleClients.map((client) => {
            const classification = getClassification(client);
            const classificationColor = CLASSIFICATION_COLORS[classification];
            const rowColor = classificationColor ?? '#ffffff';
            const audited = isAudited(client);
            const osintComplete = audited && hasOsintEvidence(client.metadata);
            return (
              <article
                key={client.id}
                className="rounded-xl border border-slate-300 p-2 text-slate-900"
                style={osintComplete
                  ? {
                    border: '2px solid transparent',
                    backgroundColor: rowColor,
                    backgroundImage: `linear-gradient(${rowColor}, ${rowColor}), linear-gradient(90deg, #38bdf8, #84cc16)`,
                    backgroundOrigin: 'border-box',
                    backgroundClip: 'padding-box, border-box',
                  }
                  : { backgroundColor: rowColor, ...(audited ? { border: '2px solid #22c55e' } : {}) }}
              >
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {DEFAULT_COLUMNS.map((column) => (
                    <div
                      key={column}
                      className={column === 'name' || column === 'nextAction' ? 'col-span-2 min-w-0' : 'min-w-0'}
                    >
                      <div className={`px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide ${column === 'classification' ? 'text-white' : 'text-slate-600'}`}>
                        {COLUMN_GROUPS.flatMap((group) => group.columns).find((item) => item.id === column)?.label}
                      </div>
                      {renderField(client, column)}
                    </div>
                  ))}
                </div>
                <details className="mt-2 border-t border-slate-200 pt-1">
                  <summary className="cursor-pointer text-xs font-medium text-slate-700">Más datos y auditoría</summary>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {COLUMN_GROUPS.map((group) => {
                      const columns = group.columns.filter((column) => !DEFAULT_COLUMNS.includes(column.id));
                      return columns.length ? (
                        <fieldset key={group.label} className="min-w-0 border border-slate-200 p-2">
                          <legend className="px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {group.label}
                          </legend>
                          <div className="space-y-1">
                            {columns.map((column) => (
                              <div
                                key={column.id}
                                className="min-w-0"
                              >
                                <div className={`px-2 pt-1 text-[10px] font-medium ${column.id === 'classification' ? 'text-white' : 'text-slate-600'}`}>{column.label}</div>
                                {renderField(client, column.id)}
                              </div>
                            ))}
                          </div>
                        </fieldset>
                      ) : null;
                    })}
                  </div>
                </details>
              </article>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-surface-300">
          Target amarillo · Alternative azul · Reference verde · Sin clasificar blanco. Borde verde: auditado · Borde degradado celeste/lima: auditado + OSINT. Editá y salí de la celda para guardar; los desplegables guardan al seleccionarlos.
        </p>
      </main>
    </div>
  );
}
