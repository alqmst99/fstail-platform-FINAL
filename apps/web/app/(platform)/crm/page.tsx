import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'CRM',
};

export default function CrmPage() {
  return (
    <div className="space-y-8 p-8">
      <div>
        <h1 className="text-3xl font-semibold text-surface-50">CRM</h1>
        <p className="text-surface-400 mt-2">
          Prospección comercial, seguimiento de empresas y auditorías vinculadas.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/audit/prospecting"
          className="group flex flex-col rounded-3xl border border-surface-700 bg-surface-900 p-8 transition-all duration-200 hover:border-gold-500"
        >
          <div className="mb-4 text-2xl">🎯</div>
          <h2 className="text-xl font-semibold text-surface-100 group-hover:text-gold-400">Prospección + auditorías</h2>
          <p className="mt-2 flex-1 text-surface-400">
            Importá listas Excel, investigá empresas, registrá oportunidades y abrí auditorías para cada prospecto.
          </p>
          <span className="mt-6 text-sm font-medium text-gold-500">Abrir prospección →</span>
        </Link>

        {/* Clientes */}
        <Link
          href="/crm/clients"
          className="group flex flex-col rounded-3xl border border-surface-700 bg-surface-900 p-8 transition-all duration-200 hover:border-gold-500"
        >
          <div className="mb-4 text-2xl">👥</div>
          <h2 className="text-xl font-semibold text-surface-100 group-hover:text-gold-400">Clientes y empresas</h2>
          <p className="mt-2 flex-1 text-surface-400">
            Gestioná tus clientes, contactos y estado de relación.
          </p>
          <span className="mt-6 text-sm font-medium text-gold-500">Ver empresas →</span>
        </Link>

        {/* Proyectos */}
        <Link
          href="/crm/projects"
          className="group flex flex-col rounded-3xl border border-surface-700 bg-surface-900 p-8 transition-all duration-200 hover:border-gold-500"
        >
          <div className="mb-4 text-2xl">📂</div>
          <h2 className="text-xl font-semibold text-surface-100 group-hover:text-gold-400">Proyectos</h2>
          <p className="mt-2 flex-1 text-surface-400">
            Seguimiento de proyectos activos y entregables.
          </p>
          <span className="mt-6 text-sm font-medium text-gold-500">Ver proyectos →</span>
        </Link>

        <Link
          href="/crm/osint"
          className="group flex flex-col rounded-3xl border border-surface-700 bg-surface-900 p-8 transition-all duration-200 hover:border-gold-500"
        >
          <div className="mb-4 text-2xl">⌕</div>
          <h2 className="text-xl font-semibold text-surface-100 group-hover:text-gold-400">Fuentes públicas</h2>
          <p className="mt-2 flex-1 text-surface-400">
            Registro por jurisdicción, enlaces, límites, caché y revisión de términos. Sin scraping automático.
          </p>
          <span className="mt-6 text-sm font-medium text-gold-500">Abrir registro →</span>
        </Link>
      </div>
    </div>
  );
}