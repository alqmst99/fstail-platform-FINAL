import { UpdateBanner } from '../../components/update-banner';
import { PlatformAuthGate } from '../../components/auth/platform-auth-gate';
import { PlatformSidebar } from '../../components/layout/platform-sidebar';

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PlatformAuthGate>
      <div className="flex h-screen flex-col bg-surface-900 overflow-hidden print:h-auto print:overflow-visible print:bg-white">
        <div className="print:hidden"><UpdateBanner /></div>
        {/* Pestañas horizontales tipo archivador */}
        <PlatformSidebar />
        <main className="flex-1 overflow-auto border-t border-teal-800/40 print:h-auto print:overflow-visible print:border-0">{children}</main>
      </div>
    </PlatformAuthGate>
  );
}
