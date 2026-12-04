import { cookies } from 'next/headers';

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

export function serverApiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const cookieHeader = cookies()
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join('; ');

  if (cookieHeader) headers.set('cookie', cookieHeader);

  return fetch(`${API_ORIGIN}/api${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
}
