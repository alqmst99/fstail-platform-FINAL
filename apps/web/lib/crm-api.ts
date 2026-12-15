// apps/web/lib/crm-api.ts
// Typed wrappers for the CRM endpoints.
// All calls go through the base request() in api.ts (auth, cookie, refresh handled there).

import { request } from './api';
import type { OsintResearch } from './osint-research';

type ClientStatus = 'LEAD' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ON_HOLD' | 'CANCELLED';

export type ProspectHighlight = 'none' | 'green' | 'yellow' | 'blue' | 'white';
export type ProspectAuditStatus = 'AUDITED' | 'NOT_AUDITED';
export type ProspectChannel =
  | 'INSTAGRAM'
  | 'FACEBOOK'
  | 'CELL_PHONE'
  | 'LINKEDIN'
  | 'EMAIL'
  | 'WHATSAPP'
  | 'MANUAL_REVIEW'
  | 'NONE';
export type ProspectState =
  | 'REJECTED'
  | 'ACCEPTED'
  | 'FEEDBACK'
  | 'NON_RESPONSE'
  | 'CONTACTED_1'
  | 'CONTACTED_2'
  | 'CONTACTED_3';
export type ProspectClassification = 'TARGET' | 'ALTERNATIVE' | 'REFERENCE' | 'UNCLASSIFIED';

export interface ProspectMetadata extends Record<string, unknown> {
  emailUnavailable?: boolean;
  digitalPresenceUnavailable?: boolean;
  digitalProductType?: string;
  audited?: boolean | null;
  industry?: string;
  detectedProblem?: string;
  possibleService?: string;
  allowedChannel?: string;
  prospectState?: string;
  nextAction?: string;
  market?: string;
  city?: string;
  country?: string;
  state?: string;
  sourceName?: string;
  sourceDate?: string;
  retentionUntil?: string;
  legalName?: string;
  tradeName?: string;
  domain?: string;
  confidenceScore?: number | null;
  fieldCitations?: string;
  osintResearch?: OsintResearch;
  googleBusinessUrl?: string;
  reviewsScore?: number | null;
  reviewsCount?: number | null;
  professionalLicense?: string;
  recentPermits?: string;
  detectedStack?: string;
  pageSpeedScore?: number | null;
  sslOk?: boolean | null;
  visibleLeadForm?: boolean | null;
  publicWhatsApp?: string;
  publicDecisionMaker?: string;
  decisionMakerSource?: string;
  businessEmailVerified?: boolean;
  auditPaidOffer?: string;
  auditFreeCostInternalUsd?: number | null;
  contractSigned?: string;
  optOut?: boolean;
  optOutDate?: string;
  auditScore?: number | null;
  auditFindings?: string;
  auditReportUrl?: string;
  suggestedPackage?: string;
  estimatedPriceUsd?: number | null;
  growthGroup?: string;
  consentBasis?: string;
  language?: string;
  seasonalWindow?: string;
  leadCategory?: string;
  highlightColor?: ProspectHighlight;
}

export interface Client {
  id: string;
  name: string;
  country: string | null;
  state: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  contact: string | null;
  industry: string | null;
  audited: ProspectAuditStatus | null;
  detectedProblem: string | null;
  possibleService: string | null;
  allowedChannel: ProspectChannel | null;
  prospectState: ProspectState | null;
  nextAction: string | null;
  classification: ProspectClassification | null;
  status: ClientStatus;
  notes: string | null;
  metadata: ProspectMetadata;
  createdAt: string;
  updatedAt: string;
  _count: { projects: number; audits: number };
}

export interface ClientDetail extends Client {
  projects: { id: string; title: string; status: ProjectStatus; createdAt: string }[];
  audits: { id: string; title: string; status: string; finalScore: number | null; createdAt: string }[];
}

export interface Project {
  id: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
    status: ClientStatus;
    country: string | null;
    state: string | null;
    city: string | null;
  } | null;
  _count: { audits: number };
}

export interface ProjectDetail extends Project {
  audits: { id: string; title: string; status: string; finalScore: number | null; createdAt: string }[];
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ClientStats {
  total: number;
  leads: number;
  active: number;
  inactive: number;
  archived: number;
}

// ── helpers ──────────────────────────────────────────────────────────

type ApiInit = {
  method?: string;
  headers?: HeadersInit;
  body?: unknown;
};

async function api<T>(path: string, init?: ApiInit): Promise<T> {
  return request<T>(path, init as any);
}

function qs(params: Record<string, unknown>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

// ── Clients ───────────────────────────────────────────────────────────

export const clientsApi = {
  list: (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: ClientStatus;
    country?: string;
    state?: string;
    city?: string;
    industry?: string;
    archived?: boolean;
  } = {}) =>
    api<Paginated<Client>>(`/clients${qs(params)}`),

  stats: () => api<ClientStats>('/clients/stats'),
  filterOptions: () => api<{ countries: string[]; states: string[]; cities: string[]; industries: string[] }>('/clients/filters'),

  get: (id: string) => api<ClientDetail>(`/clients/${id}`),

  create: (data: {
    name: string;
    country?: string | null;
    state?: string | null;
    city?: string | null;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    contact?: string | null;
    industry?: string | null;
    audited?: ProspectAuditStatus | null;
    detectedProblem?: string | null;
    possibleService?: string | null;
    allowedChannel?: ProspectChannel | null;
    prospectState?: ProspectState | null;
    nextAction?: string | null;
    classification?: ProspectClassification | null;
    status?: ClientStatus;
    notes?: string | null;
    metadata?: ProspectMetadata;
  }) =>
    api<Client>('/clients', { method: 'POST', body: data }),

  update: (
    id: string,
    data: Partial<{
      name: string;
      country?: string | null;
      state?: string | null;
      city?: string | null;
      email?: string | null;
      phone?: string | null;
      website?: string | null;
      contact?: string | null;
      industry?: string | null;
      audited?: ProspectAuditStatus | null;
      detectedProblem?: string | null;
      possibleService?: string | null;
      allowedChannel?: ProspectChannel | null;
      prospectState?: ProspectState | null;
      nextAction?: string | null;
      classification?: ProspectClassification | null;
      status?: ClientStatus;
      notes?: string | null;
      metadata?: ProspectMetadata;
    }>
  ) =>
    api<Client>(`/clients/${id}`, {
      method: 'PATCH',
      body: data,
    }),
  delete: (id: string) => api<void>(`/clients/${id}`, { method: 'DELETE' }),
  restore: (id: string) => api<void>(`/clients/${id}/restore`, { method: 'POST' }),
};

// ── Projects ──────────────────────────────────────────────────────────

export const projectsApi = {
  list: (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: ProjectStatus;
    clientId?: string;
    country?: string;
    state?: string;
    city?: string;
    archived?: boolean;
  } = {}) =>
    api<Paginated<Project>>(`/projects${qs(params)}`),

  stats: () => api<Record<string, number>>('/projects/stats'),

  get: (id: string) => api<ProjectDetail>(`/projects/${id}`),

  create: (data: { title: string; description?: string; clientId?: string; status?: ProjectStatus }) =>
    api<Project>('/projects', { method: 'POST', body: data }),

  update: (
    id: string,
    data: Partial<{
      title: string;
      description?: string;
      clientId?: string | null;
      status?: ProjectStatus;
    }>
  ) =>
    api<Project>(`/projects/${id}`, {
      method: 'PATCH',
      body: data,
    }),
  delete: (id: string) => api<void>(`/projects/${id}`, { method: 'DELETE' }),
  restore: (id: string) => api<void>(`/projects/${id}/restore`, { method: 'POST' }),
};
