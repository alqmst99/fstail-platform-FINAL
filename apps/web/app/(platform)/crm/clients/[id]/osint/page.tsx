import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { OsintResearchWorkspace } from '../../../../../../components/crm/osint-research-workspace';
import type { Client } from '../../../../../../lib/crm-api';
import { serverApiFetch } from '../../../../../../lib/server-api';

async function fetchClient(id: string): Promise<Client | null> {
  const res = await serverApiFetch(`/clients/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to load client');
  return res.json();
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const client = await fetchClient(params.id);
  return { title: client ? `OSINT · ${client.name}` : 'Investigación OSINT' };
}

export default async function ClientOsintPage({ params }: { params: { id: string } }) {
  const client = await fetchClient(params.id);
  if (!client) notFound();

  return <OsintResearchWorkspace client={client} />;
}
