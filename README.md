# FSTail Platform

Plataforma interna para captar proyectos de desarrollo web en Freelancer, preparar y enviar postulaciones, analizar resultados y documentar auditorías de sitios.

## Módulos

- **Radar**: búsqueda de proyectos, filtros de calidad, precio medio, precio sugerido y generación de propuestas con IA.
- **Postulaciones**: envío real de bids, conversación, estados, adjudicación y análisis de conversión/precio.
- **Auditorías**: plantillas por secciones, score, observaciones, evidencias y archivo de resultados.
- **CRM y operaciones**: clientes, proyectos, reportes, tareas diarias y aplicación de escritorio.

## Prospección y auditorías web

La pestaña **Prospección** es una grilla editable en línea con columnas configurables, incluidas Empresa, Ciudad, Estado/provincia, Rubro, Auditado, Web, Contacto, Problema detectado, Servicio posible, Canal permitido, Estado de prospección, Próxima acción y Clasificación. Ciudad y estado/provincia se importan desde el archivo o se derivan de mercados como `McKinney, Texas, USA`; los filtros de ubicación y rubro se cargan con los valores disponibles. Los rubros incluyen las opciones conocidas y los valores importados. Los cambios de texto se guardan al salir de la celda y los desplegables guardan al seleccionar:

- **Auditado:** Auditado / No Auditado.
- **Rubro:** Roofing / HVAC / physical therapy.
- **Canal permitido:** Instagram / Facebook / Cell Phone / LinkedIn / Email.
- **Estado de prospección:** Rejected / Accepted / Feedback / Non responce / Contacted_1 / Contacted_2 / Contacted_3.
- **Clasificación:** Target (amarillo `#F1C232`), Alternative (azul `#6FA8DC`), Reference (verde `#00FF00`) o Sin clasificar (blanco/gris).

La tabla permite importar `.csv` y `.xlsx`, editar registros existentes y exportar la vista filtrada como CSV compatible con Excel. Se reconocen encabezados de ciudad (Ciudad/City/Municipio/Localidad) y estado/provincia (Estado/Provincia/State/Region); un valor de Estado que coincida con un estado de prospección se conserva como seguimiento, y otros valores se cargan como ubicación. Para el CSV de McKinney se importan las 35 empresas de las filas principales; las seis URLs de referencia se muestran aparte y nunca se crean como prospectos. La clasificación de McKinney se determina por la lista de empresas indicada, no por las columnas auxiliares del CSV.

Los campos de prospección se guardan como columnas tipadas de `clients` (incluidos enums para Auditoría, Canal, Estado y Clasificación); los campos largos usan `TEXT`. Render ejecuta `prisma migrate deploy` antes de iniciar la API. CORS acepta el origen productivo configurado y las URLs preview del proyecto Vercel `fstail-platform-<deployment>-fstailsolution-2686s-projects.vercel.app`.

Desde **Nueva auditoría** se puede importar `.json` estructurado o el informe `.txt` con encabezados `Cliente`, `Dominio`, `Fecha` y bloques `HERRAMIENTA: ... [COMPLETADO]`. El importador asigna cada herramienta a su sección, resume los resultados JSON de PageSpeed/Lighthouse y trata de vincular el cliente por nombre o dominio. La pantalla permite descargar `plantilla-importar-auditoria.json`.

El JSON estructurado usa `tools[]` (también se aceptan `toolResults[]`, `sections[]` y la exportación JSON de la plataforma):

```json
{
  "title": "Auditoría web completa",
  "clientName": "Nombre del cliente",
  "domain": "https://cliente.com",
  "date": "2026-12-04",
  "tools": [
    {
      "name": "BuiltWith",
      "status": "COMPLETADO",
      "category": "Stack & Tecnologías",
      "notes": "Resultado y observaciones de la herramienta.",
      "score": null,
      "evidenceUrls": []
    }
  ]
}
```

## Salud del API

- `GET /` y `HEAD /` responden `200` sin autenticación para comprobaciones de disponibilidad.
- `GET /health` es la ruta configurada como `healthCheckPath` en `render.yaml`.
- Las rutas funcionales mantienen el prefijo `/api` (por ejemplo, `/api/auth/me`). Las rutas inexistentes continúan respondiendo `404`; un `401` en una ruta protegida significa que falta una sesión válida, no que la API esté caída.

## Requisitos

Node.js 20+, npm 10+, Docker Desktop y PostgreSQL/Redis. La instalación completa, variables, OAuth de Freelancer, auditorías y troubleshooting está en [docs/DEVELOPERS.md](docs/DEVELOPERS.md).

## Inicio rápido

```powershell
npm install
docker compose up -d
npm run db:migrate
npm run dev
```

La API queda en `http://localhost:3001` y Swagger en `http://localhost:3001/api/docs`. La web usa el puerto 3000.

## Validación

```powershell
npm run typecheck
npm run build
```

No se versionan secretos, `node_modules`, `.next` ni `dist`. Usá `.env.example` como base y mantené los tokens de Freelancer únicamente en el entorno local o en un secret manager.
