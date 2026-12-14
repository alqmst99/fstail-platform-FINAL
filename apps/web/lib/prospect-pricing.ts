type PriceRange = readonly [number, number];
type PriceRegion = 'usa' | 'high' | 'volume';

interface ServicePackage {
  value: string;
  label: string;
  prices: Partial<Record<PriceRegion, PriceRange>>;
  billingPeriod?: 'month';
}

export const SERVICE_PACKAGES: ServicePackage[] = [
  { value: 'conversion-basic', label: 'Web de conversión · Básico (5–8 páginas)', prices: { usa: [1800, 2800] } },
  { value: 'conversion-standard', label: 'Web de conversión · Estándar', prices: { usa: [3200, 4800] } },
  { value: 'conversion-premium', label: 'Web de conversión · Premium', prices: { usa: [5500, 8500] } },
  { value: 'booking-basic', label: 'Web + reservas · Básico', prices: { usa: [2800, 4200] } },
  { value: 'booking-standard', label: 'Web + reservas · Estándar', prices: { usa: [4800, 7500] } },
  { value: 'booking-premium', label: 'Web + reservas · Premium', prices: { usa: [8500, 13000] } },
  { value: 'redesign-sprint', label: 'Rediseño · Sprint', prices: { usa: [1200, 2200] } },
  { value: 'redesign-complete', label: 'Rediseño · Completo', prices: { usa: [2500, 4000] } },
  { value: 'audit-express', label: 'Auditoría Express (5–8 páginas)', prices: { usa: [350, 750] } },
  { value: 'audit-plan', label: 'Diagnóstico público breve + plan (crédito ≤30 días)', prices: { usa: [290, 590] } },
  { value: 'urgent-hour', label: 'Hora urgente / fuera de horario', prices: { usa: [90, 180] } },
  { value: 'ecommerce-basic', label: 'Tienda online · Básico', prices: { usa: [3500, 7000] } },
  { value: 'ecommerce-standard', label: 'Tienda online · Estándar', prices: { usa: [7000, 14000] } },
  { value: 'ecommerce-premium', label: 'Tienda online · Premium', prices: { usa: [14000, 30000] } },
  { value: 'portal-basic', label: 'Portal / CRM / automatización · Básico', prices: { usa: [8000, 15000] } },
  { value: 'portal-standard', label: 'Portal / CRM / automatización · Estándar', prices: { usa: [15000, 28000] } },
  { value: 'portal-premium', label: 'Portal / CRM / automatización · Premium', prices: { usa: [28000, 50000] } },
  { value: 'care-basic', label: 'Care plan · Esencial', prices: { usa: [120, 180] }, billingPeriod: 'month' },
  { value: 'care-growth', label: 'Care plan · Crecimiento', prices: { usa: [220, 350] }, billingPeriod: 'month' },
];

export const LEGACY_SERVICE_PACKAGES: ServicePackage[] = [
  { value: 'landing', label: 'Landing / One-page · catálogo anterior', prices: { usa: [1800, 3500], high: [1200, 2500], volume: [800, 1800] } },
  { value: 'corporate', label: 'Sitio corporativo · catálogo anterior', prices: { usa: [4000, 8000], high: [2500, 5500], volume: [1800, 4000] } },
  { value: 'core', label: 'Sistema core · catálogo anterior', prices: { usa: [6500, 14000], high: [4000, 9000], volume: [3000, 7000] } },
  { value: 'ecommerce', label: 'E-commerce / catálogo avanzado · catálogo anterior', prices: { usa: [7000, 18000], high: [4500, 12000], volume: [3500, 9000] } },
  { value: 'maintenance', label: 'Mantenimiento mensual · catálogo anterior', prices: { usa: [150, 400], high: [100, 280], volume: [80, 220] }, billingPeriod: 'month' },
];

export const PRICE_REGIONS = [
  { key: 'usa', label: 'EE. UU. · Florida' },
  { key: 'high', label: 'LATAM alto' },
  { key: 'volume', label: 'LATAM volumen' },
] as const;

const COUNTRY_MULTIPLIERS: Record<string, [number, number]> = {
  Uruguay: [1.4, 1.7],
  Chile: [1.3, 1.6],
  'Costa Rica': [1.25, 1.5],
  Panamá: [1.25, 1.5],
  México: [1.1, 1.3],
  Colombia: [1, 1.2],
  Perú: [0.95, 1.15],
  Ecuador: [0.85, 1.05],
  'República Dominicana': [0.85, 1.05],
  Paraguay: [0.75, 0.95],
  Guatemala: [0.75, 0.95],
};

const US_STATE_MULTIPLIERS: Record<string, [number, number]> = {
  Texas: [1.1, 1.25],
  Colorado: [1.1, 1.2],
  Utah: [1.05, 1.15],
  Arizona: [1.05, 1.15],
};

export function getReferenceRange(packageValue: string, country: string, region: string) {
  const servicePackage = SERVICE_PACKAGES.find((item) => item.value === packageValue);
  if (servicePackage) {
    if (country !== 'Estados Unidos' || region !== 'Florida') return null;
    return servicePackage.prices.usa ?? null;
  }

  const legacyPackage = LEGACY_SERVICE_PACKAGES.find((item) => item.value === packageValue);
  if (!legacyPackage || !country || country === 'Otro país' || country === 'Argentina') return null;

  if (country === 'Estados Unidos') {
    const [minimumFactor, maximumFactor] = US_STATE_MULTIPLIERS[region] ?? [1, 1];
    const range = legacyPackage.prices.usa;
    return range ? scaleRange(range, minimumFactor, maximumFactor) : null;
  }

  const useHighRange = ['Uruguay', 'Chile', 'Costa Rica', 'Panamá'].includes(country);
  const range = legacyPackage.prices[useHighRange ? 'high' : 'volume'];
  if (!range) return null;
  const [minimumFactor, maximumFactor] = COUNTRY_MULTIPLIERS[country] ?? [1, 1];
  return scaleRange(range, minimumFactor, maximumFactor);
}

function scaleRange([minimum, maximum]: PriceRange, minimumFactor: number, maximumFactor: number): [number, number] {
  return [Math.round(minimum * minimumFactor), Math.round(maximum * maximumFactor)];
}

export function formatUsd(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}
