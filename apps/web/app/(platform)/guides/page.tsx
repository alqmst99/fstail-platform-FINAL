import Link from 'next/link';
import { SERVICE_PACKAGES, formatUsd } from '../../../lib/prospect-pricing';
import { AUDIT_DETAILED_GUIDE_URL, AUDIT_PACKAGES } from '../../../lib/audit-packages';

const DOCUMENTS = [
  {
    title: 'Guía de búsqueda, keywords y acceso — Florida',
    description: 'Búsquedas, palabras clave y accesos de referencia para trabajar Florida.',
    href: '/guides/guia-busqueda-keywords-acceso-florida.pdf',
    download: 'guia-busqueda-keywords-acceso-florida.pdf',
  },
  {
    title: 'Informe operativo y comercial — Florida (Ene-Feb)',
    description: 'Estrategia comercial y secuencia operativa para el período indicado.',
    href: '/guides/informe-operativo-comercial-florida-ene-feb.pdf',
    download: 'informe-operativo-comercial-florida-ene-feb.pdf',
  },
  {
    title: 'Planes y precios de lista — alcance y entrega',
    description: 'Planes, alcance de trabajo y entregables por servicio.',
    href: '/guides/planes-precios-alcance-entrega.pdf',
    download: 'planes-precios-alcance-entrega.pdf',
  },
  {
    title: 'Planes y precios por mercado',
    description: 'Referencia de precios organizada por mercado.',
    href: '/guides/planes-precios-por-mercado.pdf',
    download: 'planes-precios-por-mercado.pdf',
  },
];

export default function GuidesPage() {
  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-7 overflow-auto p-5 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Centro de recursos</p>
          <h1 className="mt-1 text-2xl font-semibold text-surface-50">Guías y precios</h1>
          <p className="mt-2 max-w-3xl text-sm text-surface-300">
            Documentos de trabajo, herramientas de consulta y precios de referencia vigentes en la plataforma.
          </p>
        </div>
        <Link href="/dashboard" className="text-sm font-medium text-gold-300 hover:text-gold-200">Volver al inicio →</Link>
      </header>

      <section aria-labelledby="guide-documents" className="space-y-4">
        <div>
          <h2 id="guide-documents" className="text-lg font-semibold text-surface-100">Documentos y guías</h2>
          <p className="mt-1 text-sm text-surface-300">Abrilos en otra pestaña o descargalos para guardarlos e imprimirlos.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {DOCUMENTS.map((document) => (
            <article key={document.href} className="flex flex-col justify-between gap-4 rounded-xl border border-surface-700 bg-surface-900/80 p-5">
              <div>
                <h3 className="font-semibold text-surface-100">{document.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-surface-300">{document.description}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href={document.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center rounded-lg border border-surface-600 px-3 text-sm font-medium text-surface-100 hover:border-gold-500/60 hover:text-gold-200">
                  Abrir PDF ↗
                </a>
                <a href={document.href} download={document.download} className="inline-flex min-h-10 items-center rounded-lg bg-gold-500 px-3 text-sm font-semibold text-surface-950 hover:bg-gold-400">
                  Descargar
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="quick-workflows" className="space-y-4">
        <div>
          <h2 id="quick-workflows" className="text-lg font-semibold text-surface-100">Accesos directos</h2>
          <p className="mt-1 text-sm text-surface-300">Atajos al flujo de investigación, auditoría y entrega.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickLink href="/crm/osint" title="Fuentes OSINT" description="Abrir el registro de fuentes públicas y sus notas de uso." />
          <QuickLink href="/crm/clients" title="Clientes y fichas OSINT" description="Cargar o corregir ubicación, citas, fecha y confianza." />
          <QuickLink href="/audit/new" title="Nueva auditoría" description="Registrar observaciones públicas y evidencia." />
          <QuickLink href="/reports" title="Informes guardados" description="Abrir, imprimir o guardar los informes como PDF." />
        </div>
        <div className="rounded-xl border border-surface-700 bg-surface-900/70 p-4">
          <h3 className="text-sm font-semibold text-surface-100">Herramientas gratuitas</h3>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <a href="https://pagespeed.web.dev/" target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">Google PageSpeed Insights ↗</a>
            <a href="https://wave.webaim.org/" target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">WAVE ↗</a>
            <a href="https://github.com/PhialsBasement/LibreCrawl" target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">LibreCrawl · open source ↗</a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-surface-300">
            LibreCrawl es para sitios propios o con autorización explícita; no lo uses para rastrear prospectos ni en lote. Revisá siempre términos y robots.txt.
          </p>
        </div>
      </section>

      <section aria-labelledby="audit-tool-links" className="space-y-4">
        <div>
          <h2 id="audit-tool-links" className="text-lg font-semibold text-surface-100">Herramientas por tipo de auditoría</h2>
          <p className="mt-1 text-sm text-surface-300">
            Enlaces y campos alineados con la guía de planes y entregables. Abrí las herramientas individualmente; no hagas rastreos masivos ni envíes formularios de terceros.
          </p>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {AUDIT_PACKAGES.map((auditPackage) => (
            <article key={auditPackage.id} className="rounded-xl border border-surface-700 bg-surface-900/80 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-surface-100">{auditPackage.label}</h3>
                <span className="text-sm font-semibold text-gold-200">{auditPackage.price}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-surface-300">{auditPackage.description}</p>
              <p className="mt-2 text-xs leading-relaxed text-surface-400">{auditPackage.deliverable}</p>
              <ul className="mt-4 space-y-3 border-t border-surface-700 pt-3">
                {auditPackage.resources.map((resource) => (
                  <li key={resource.url}>
                    <p className="text-sm font-medium text-surface-100">{resource.label}</p>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <a href={resource.url} target="_blank" rel="noopener noreferrer" className="text-sm text-sky-300 underline underline-offset-2 hover:text-sky-200">
                        Abrir herramienta ↗
                      </a>
                      <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-surface-300 underline underline-offset-2 hover:text-surface-100">
                        Ver guía completa →
                      </a>
                    </div>
                    {resource.note && <p className="mt-0.5 text-xs text-surface-400">{resource.note}</p>}
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-surface-700 pt-3">
                <p className="text-sm font-medium text-surface-100">Revisión manual · UX & conversión</p>
                <p className="mt-1 text-xs text-surface-400">Recorré páginas públicas seleccionadas; no inicies sesión, no envíes formularios ni hagas rastreos masivos.</p>
                <a href={AUDIT_DETAILED_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-sky-300 underline underline-offset-2 hover:text-sky-200">
                  Ver guía completa →
                </a>
              </div>
              {auditPackage.authorizationRequired && (
                <p className="mt-4 rounded-lg border border-amber-400/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
                  Requiere NDA y autorización escrita con alcance delimitado. Los enlaces son referencias documentales; esta plataforma no ejecuta escaneos técnicos.
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="current-prices" className="space-y-4">
        <div>
          <h2 id="current-prices" className="text-lg font-semibold text-surface-100">Precios de referencia · Florida</h2>
          <p className="mt-1 text-sm text-surface-300">Mismos rangos configurados en Home. Son referencias, no una cotización cerrada.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SERVICE_PACKAGES.map((servicePackage) => {
            const range = servicePackage.prices.usa;
            return (
              <article key={servicePackage.value} className="flex items-start justify-between gap-3 rounded-xl border border-surface-700 bg-surface-900/80 p-4">
                <h3 className="text-sm font-medium leading-relaxed text-surface-100">{servicePackage.label}</h3>
                <p className="shrink-0 text-right text-sm font-semibold text-gold-200">
                  {range ? `${formatUsd(range[0])}–${formatUsd(range[1])}` : 'Cotizar'}
                  {servicePackage.billingPeriod === 'month' && <span className="block text-xs font-normal text-surface-300">por mes</span>}
                </p>
              </article>
            );
          })}
        </div>
        <p className="text-xs text-surface-300">
          Los rangos nuevos corresponden a Florida. Para otros mercados, cotizá localmente; no se extrapolan automáticamente.
        </p>
      </section>
    </div>
  );
}

function QuickLink({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link href={href} className="rounded-xl border border-surface-700 bg-surface-900/80 p-4 hover:border-gold-500/50 hover:bg-surface-800">
      <h3 className="font-medium text-surface-100">{title} →</h3>
      <p className="mt-2 text-sm leading-relaxed text-surface-300">{description}</p>
    </Link>
  );
}
