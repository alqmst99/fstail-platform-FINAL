// apps/web/lib/reports-api.ts
import { request } from './api';

export interface ReportBlock {
  type: string;
  id: string;
  data: Record<string, unknown>;
}

export interface ReportSummary {
  id: string;
  title: string;
  portalToken: string | null;
  portalTokenExpiresAt: string | null;
  portalActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; displayName: string };
}

export interface ReportDetail extends ReportSummary {
  content: { blocks: ReportBlock[]; version: number };
  workspace: { name: string };
}

export interface PublishResult {
  id: string;
  title: string;
  portalToken: string;
  portalTokenExpiresAt: string;
  portalUrl: string;
  expiresAt: string;
}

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

export const reportsApi = {
  list: (params: { page?: number; search?: string; archived?: boolean } = {}) =>
    api<{ data: ReportSummary[]; total: number; totalPages: number }>(
      `/reports${qs(params)}`,
    ),

  get: (id: string) => api<ReportDetail>(`/reports/${id}`),

  create: (data: {
    title: string;
    auditIds?: string[];
    applicationReport?: boolean;
    blocks?: ReportBlock[];
  }) => api<ReportSummary>('/reports', { method: 'POST', body: data }),

  update: (id: string, data: { title?: string; blocks?: ReportBlock[] }) =>
    api<ReportDetail>(`/reports/${id}`, {
      method: 'PATCH',
      body: data,
    }),

  publish: (id: string, ttlDays = 30) =>
    api<PublishResult>(`/reports/${id}/publish`, {
      method: 'POST',
      body: { ttlDays },
    }),

  unpublish: (id: string) =>
    api<void>(`/reports/${id}/unpublish`, { method: 'POST' }),

  delete: (id: string) =>
    api<void>(`/reports/${id}`, { method: 'DELETE' }),
  restore: (id: string) =>
    api<void>(`/reports/${id}/restore`, { method: 'POST' }),

  // Public portal — no auth cookie needed
  getPortal: (token: string) =>
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/reports/portal/${token}`)
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 403 ? 'expired' : 'not_found');
        return r.json() as Promise<ReportDetail>;
      }),
};
