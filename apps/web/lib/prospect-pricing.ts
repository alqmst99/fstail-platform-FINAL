export const SERVICE_PACKAGES = [
  { value: 'landing', label: 'Landing / One-page', prices: { usa: [1800, 3500], high: [1200, 2500], volume: [800, 1800] } },
  { value: 'corporate', label: 'Sitio corporativo', prices: { usa: [4000, 8000], high: [2500, 5500], volume: [1800, 4000] } },
  { value: 'core', label: 'Sistema core (cotizador / reservas / portal)', prices: { usa: [6500, 14000], high: [4000, 9000], volume: [3000, 7000] } },
  { value: 'ecommerce', label: 'E-commerce / catálogo avanzado', prices: { usa: [7000, 18000], high: [4500, 12000], volume: [3500, 9000] } },
  { value: 'maintenance', label: 'Mantenimiento / retainer mensual', prices: { usa: [150, 400], high: [100, 280], volume: [80, 220] } },
] as const;

export const PRICE_REGIONS = [
  { key: 'usa', label: 'EE. UU. base' },
  { key: 'high', label: 'LATAM alto' },
  { key: 'volume', label: 'LATAM volumen' },
] as const;

export const COUNTRY_MULTIPLIERS: Record<string, [number, number]> = {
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

export const US_STATE_MULTIPLIERS: Record<string, [number, number]> = {
  Texas: [1.1, 1.25],
  Colorado: [1.1, 1.2],
  Utah: [1.05, 1.15],
  Arizona: [1.05, 1.15],
};

export function getReferenceRange(packageValue: string, country: string, region: string) {
  const servicePackage = SERVICE_PACKAGES.find((item) => item.value === packageValue);
  if (!servicePackage || !country || country === 'Otro país' || country === 'Argentina') return null;

  if (country === 'Estados Unidos') {
    const [minFactor, maxFactor] = US_STATE_MULTIPLIERS[region] ?? [1, 1];
    return servicePackage.prices.usa.map((price, index) =>
      Math.round(price * (index === 0 ? minFactor : maxFactor)),
    ) as [number, number];
  }

  if (['Uruguay', 'Chile', 'Costa Rica', 'Panamá'].includes(country)) {
    const [min, max] = servicePackage.prices.high;
    const [minFactor, maxFactor] = COUNTRY_MULTIPLIERS[country] ?? [1, 1];
    return [Math.round(min * minFactor), Math.round(max * maxFactor)] as [number, number];
  }

  const [min, max] = servicePackage.prices.volume;
  const [minFactor, maxFactor] = COUNTRY_MULTIPLIERS[country] ?? [1, 1];
  return [Math.round(min * minFactor), Math.round(max * maxFactor)] as [number, number];
}

export function formatUsd(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}
