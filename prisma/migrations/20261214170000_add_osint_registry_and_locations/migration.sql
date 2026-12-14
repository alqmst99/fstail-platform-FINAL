ALTER TYPE "prospect_channel" ADD VALUE IF NOT EXISTS 'WhatsApp';
ALTER TYPE "prospect_channel" ADD VALUE IF NOT EXISTS 'Revisión manual';
ALTER TYPE "prospect_channel" ADD VALUE IF NOT EXISTS 'No permitido';

ALTER TABLE "clients"
  ADD COLUMN "country" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "city" TEXT;

UPDATE "clients"
SET
  "country" = NULLIF(BTRIM("metadata"->>'country'), ''),
  "state" = NULLIF(BTRIM("metadata"->>'state'), ''),
  "city" = NULLIF(BTRIM("metadata"->>'city'), '');

CREATE INDEX "clients_workspace_id_country_state_city_idx"
  ON "clients"("workspace_id", "country", "state", "city");
CREATE INDEX "clients_workspace_id_industry_idx"
  ON "clients"("workspace_id", "industry");

CREATE TABLE "source_registry" (
  "id" TEXT NOT NULL,
  "country" TEXT NOT NULL,
  "region" TEXT,
  "source_name" TEXT NOT NULL,
  "url" TEXT,
  "data_type" TEXT NOT NULL,
  "frequency" TEXT,
  "legal_limits" TEXT,
  "robots_tos_flag" TEXT NOT NULL DEFAULT 'MANUAL_REVIEW',
  "cache_ttl_days" INTEGER,
  "rate_limit" TEXT,
  "last_verified_at" TIMESTAMP(3),
  "notes" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "source_registry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "source_registry_country_region_is_active_idx"
  ON "source_registry"("country", "region", "is_active");

INSERT INTO "source_registry" (
  "id", "country", "region", "source_name", "url", "data_type", "frequency",
  "legal_limits", "robots_tos_flag", "cache_ttl_days", "rate_limit", "notes",
  "is_active", "created_at", "updated_at"
)
SELECT
  'seed-us-' || state_code,
  'US',
  state_name,
  'Secretary of State — registro comercial (URL pendiente de validar)',
  NULL,
  'Registro de empresas',
  'Consulta manual, según necesidad',
  'Identificar el portal oficial del estado y revisar sus términos antes de cada consulta; no automatizar.',
  'MANUAL_REVIEW',
  NULL,
  'Sin definir; no automatizar hasta revisar políticas oficiales.',
  'Entrada de cobertura para completar con el portal y las condiciones vigentes del estado.',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM (VALUES
  ('al', 'Alabama'), ('ak', 'Alaska'), ('az', 'Arizona'), ('ar', 'Arkansas'),
  ('ca', 'California'), ('co', 'Colorado'), ('ct', 'Connecticut'), ('de', 'Delaware'),
  ('fl', 'Florida'), ('ga', 'Georgia'), ('hi', 'Hawaii'), ('id', 'Idaho'),
  ('il', 'Illinois'), ('in', 'Indiana'), ('ia', 'Iowa'), ('ks', 'Kansas'),
  ('ky', 'Kentucky'), ('la', 'Louisiana'), ('me', 'Maine'), ('md', 'Maryland'),
  ('ma', 'Massachusetts'), ('mi', 'Michigan'), ('mn', 'Minnesota'), ('ms', 'Mississippi'),
  ('mo', 'Missouri'), ('mt', 'Montana'), ('ne', 'Nebraska'), ('nv', 'Nevada'),
  ('nh', 'New Hampshire'), ('nj', 'New Jersey'), ('nm', 'New Mexico'), ('ny', 'New York'),
  ('nc', 'North Carolina'), ('nd', 'North Dakota'), ('oh', 'Ohio'), ('ok', 'Oklahoma'),
  ('or', 'Oregon'), ('pa', 'Pennsylvania'), ('ri', 'Rhode Island'), ('sc', 'South Carolina'),
  ('sd', 'South Dakota'), ('tn', 'Tennessee'), ('tx', 'Texas'), ('ut', 'Utah'),
  ('vt', 'Vermont'), ('va', 'Virginia'), ('wa', 'Washington'), ('wv', 'West Virginia'),
  ('wi', 'Wisconsin'), ('wy', 'Wyoming')
) AS states(state_code, state_name);

INSERT INTO "source_registry" (
  "id", "country", "source_name", "data_type", "frequency", "legal_limits",
  "robots_tos_flag", "rate_limit", "notes", "is_active", "created_at", "updated_at"
)
SELECT
  'seed-latam-' || country_code,
  country_code,
  'Registro comercial oficial — portal pendiente de validar',
  'Registro comercial público, sujeto a verificación local',
  'Consulta manual, según necesidad',
  'Confirmar portal oficial, acceso permitido, términos y legislación local antes de consultar.',
  'MANUAL_REVIEW',
  'Sin definir; no automatizar hasta revisar políticas oficiales.',
  'Entrada de cobertura; completar fuente, URL y reglas vigentes antes de usar.',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM (VALUES
  ('MX'), ('CO'), ('CL'), ('PE'), ('UY'), ('CR'), ('PA'),
  ('EC'), ('DO'), ('PY'), ('GT'), ('AR')
) AS countries(country_code);

INSERT INTO "source_registry" (
  "id", "country", "region", "source_name", "url", "data_type", "frequency",
  "legal_limits", "robots_tos_flag", "cache_ttl_days", "rate_limit", "notes",
  "is_active", "created_at", "updated_at"
)
VALUES
  ('seed-us-fl-sunbiz', 'US', 'Florida', 'Florida Sunbiz — búsqueda de entidades',
   'https://search.sunbiz.org/Inquiry/CorporationSearch/ByName', 'Registro de empresas', 'Manual, según necesidad',
   'Verificar términos y límites actuales; usar solo acceso público permitido, sin scraping.', 'MANUAL_REVIEW', NULL,
   'Sin definir; revisar reglas oficiales antes de consultar.', 'Fuente candidata; revisión de ToS/robots pendiente.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-fl-dbpr', 'US', 'Florida', 'Florida DBPR — licencias profesionales',
   'https://www.myfloridalicense.com/', 'Licencias profesionales públicas', 'Manual, según necesidad',
   'Verificar términos y límites actuales; usar solo acceso público permitido, sin scraping.', 'MANUAL_REVIEW', NULL,
   'Sin definir; revisar reglas oficiales antes de consultar.', 'Fuente candidata; revisión de ToS/robots pendiente.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-tx-sos', 'US', 'Texas', 'Texas SOSDirect',
   'https://direct.sos.state.tx.us/', 'Registro de empresas', 'Manual, según necesidad',
   'Confirmar acceso, tarifas y condiciones vigentes antes de usar.', 'MANUAL_REVIEW', NULL,
   'Sin definir; revisar reglas oficiales antes de consultar.', 'Fuente candidata; revisión de ToS/robots pendiente.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-tx-tdlr', 'US', 'Texas', 'Texas TDLR — búsqueda de licencias',
   'https://www.tdlr.texas.gov/', 'Licencias profesionales públicas', 'Manual, según necesidad',
   'Verificar términos y límites actuales; usar solo acceso público permitido, sin scraping.', 'MANUAL_REVIEW', NULL,
   'Sin definir; revisar reglas oficiales antes de consultar.', 'Fuente candidata; revisión de ToS/robots pendiente.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-google-business', 'US', NULL, 'Google Business Profile',
   'https://www.google.com/business/', 'Perfil comercial público', 'Manual, según necesidad',
   'No extraer datos por scraping; respetar los términos de Google y las políticas de APIs aplicables.', 'MANUAL_REVIEW', NULL,
   'Según términos y políticas vigentes de Google.', 'Validar ToS y método permitido antes de cada uso.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-pagespeed', 'US', NULL, 'Google PageSpeed Insights',
   'https://pagespeed.web.dev/', 'Rendimiento web público', 'Manual, por auditoría solicitada',
   'Solo analizar URL pública; revisar términos y límites del servicio antes de automatizar.', 'MANUAL_REVIEW', NULL,
   'Según límites vigentes de Google; no automatizar sin verificar.', 'Fuente candidata para checks públicos, no es un escaneo de seguridad.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-icann-rdap', 'US', NULL, 'ICANN Lookup / RDAP',
   'https://lookup.icann.org/en', 'Datos públicos de dominio', 'Manual, según necesidad',
   'Consultar únicamente información pública; respetar restricciones y políticas del servicio.', 'MANUAL_REVIEW', NULL,
   'Según límites vigentes del servicio.', 'No recolectar datos personales innecesarios.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-census-acs', 'US', NULL, 'U.S. Census / ACS',
   'https://data.census.gov/', 'Estadísticas agregadas por área', 'Según publicación oficial',
   'Usar datos agregados; no inferir atributos personales de individuos.', 'MANUAL_REVIEW', NULL,
   'Según documentación/API oficial vigente.', 'Fuente estadística, no identifica prospectos individuales.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-us-sam', 'US', NULL, 'SAM.gov',
   'https://sam.gov/content/home', 'Registro federal de entidades', 'Manual, según necesidad',
   'Revisar términos y condiciones del portal antes de reutilizar datos.', 'MANUAL_REVIEW', NULL,
   'Según reglas oficiales vigentes.', 'Fuente candidata; revisar permisos de reutilización.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-global-builtwith', 'GLOBAL', NULL, 'BuiltWith',
   'https://builtwith.com/', 'Tecnologías web visibles', 'Manual, por auditoría solicitada',
   'Usar únicamente interfaces permitidas; revisar términos y tarifas vigentes.', 'MANUAL_REVIEW', NULL,
   'Según términos vigentes del proveedor.', 'Fuente externa candidata; no scraping automatizado.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-global-wappalyzer', 'GLOBAL', NULL, 'Wappalyzer',
   'https://www.wappalyzer.com/', 'Tecnologías web visibles', 'Manual, por auditoría solicitada',
   'Usar únicamente interfaces permitidas; revisar términos y tarifas vigentes.', 'MANUAL_REVIEW', NULL,
   'Según términos vigentes del proveedor.', 'Fuente externa candidata; no scraping automatizado.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-global-ssl-labs', 'GLOBAL', NULL, 'Qualys SSL Labs',
   'https://www.ssllabs.com/ssltest/', 'Estado TLS de dominio público', 'Manual, por auditoría solicitada',
   'Solo comprobar dominio público propio o autorizado; no ejecutar pruebas intrusivas.', 'MANUAL_REVIEW', NULL,
   'Según límites vigentes del servicio.', 'Consulta manual; no ejecutar en lote.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-global-opencorporates', 'GLOBAL', NULL, 'OpenCorporates',
   'https://opencorporates.com/', 'Datos de empresas', 'Manual, según necesidad',
   'Revisar licencia, atribución, términos y límites antes de reutilizar.', 'MANUAL_REVIEW', NULL,
   'Según términos/API vigentes.', 'Fuente externa; verificar condiciones de uso y cobertura.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed-global-wayback', 'GLOBAL', NULL, 'Internet Archive Wayback Machine',
   'https://web.archive.org/', 'Historial público de páginas', 'Manual, según necesidad',
   'Respetar exclusiones, derechos y políticas de acceso del archivo.', 'MANUAL_REVIEW', NULL,
   'Según políticas vigentes del servicio.', 'Usar solo para contexto público y minimizar retención.', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE "audit_templates"
SET "is_default" = false, "updated_at" = CURRENT_TIMESTAMP
WHERE "is_default" = true;

INSERT INTO "audit_templates" ("id", "name", "description", "sections", "is_default", "created_at", "updated_at")
VALUES (
  'a0000000-0000-0000-0000-000000000002',
  'Revisión de presencia pública',
  'Revisión manual de información pública del negocio; no es una auditoría de seguridad.',
  '[
    {"key":"mobileResponsive","label":"Diseño adaptable y experiencia móvil","weight":15,"criteria":[]},
    {"key":"performance","label":"Rendimiento público (PageSpeed)","weight":15,"criteria":[]},
    {"key":"sslPublic","label":"Certificado SSL visible","weight":10,"criteria":[]},
    {"key":"contactConversion","label":"Formulario, reserva y contacto visible","weight":15,"criteria":[]},
    {"key":"businessProfile","label":"Google Business y reseñas públicas","weight":10,"criteria":[]},
    {"key":"seoBasics","label":"SEO on-page básico","weight":10,"criteria":[]},
    {"key":"accessibilityPublic","label":"Contraste y accesibilidad visible","weight":10,"criteria":[]},
    {"key":"pageIntegrity","label":"Enlaces visibles y vigencia del contenido","weight":5,"criteria":[]},
    {"key":"analyticsVisible","label":"Analytics visibles en HTML público","weight":5,"criteria":[]},
    {"key":"stackPublic","label":"Stack tecnológico visible","weight":5,"criteria":[]}
  ]'::jsonb,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;
