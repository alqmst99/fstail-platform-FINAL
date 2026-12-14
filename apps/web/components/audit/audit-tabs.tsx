import Link from 'next/link';

export function AuditTabs({ active }: { active: 'audits' | 'prospecting' }) {
  const tabs = [
    { href: '/audit', label: 'Auditorías', id: 'audits' },
    { href: '/audit/prospecting', label: 'Prospección', id: 'prospecting' },
  ] as const;

  return (
    <nav aria-label="Secciones de auditoría" className="flex gap-1 overflow-x-auto border-b border-surface-700 px-3 sm:gap-2 sm:px-6">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={active === tab.id ? 'page' : undefined}
          className={`shrink-0 border-b-2 px-3 py-3 text-sm transition ${
            active === tab.id
              ? 'border-gold-500 font-medium text-gold-300'
              : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
