'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ClientEditorForm } from '../../../../../../components/crm/client-editor-form';
import { clientsApi, type ClientDetail } from '../../../../../../lib/crm-api';

export default function EditClientPage() {
  const params = useParams<{ id: string }>();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    clientsApi.get(params.id)
      .then(setClient)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el prospecto.');
      });
  }, [params.id]);

  if (error) return <p role="alert" className="p-6 text-sm text-red-400">{error}</p>;
  if (!client) return <p className="p-6 text-sm text-surface-400">Cargando prospecto…</p>;
  return <ClientEditorForm initialClient={client} />;
}
