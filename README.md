# FSTail Platform

Plataforma interna para captar proyectos de desarrollo web en Freelancer, preparar y enviar postulaciones, analizar resultados y documentar auditorías de sitios.

## Módulos

- **Radar**: búsqueda de proyectos, filtros de calidad, precio medio, precio sugerido y generación de propuestas con IA.
- **Postulaciones**: envío real de bids, conversación, estados, adjudicación y análisis de conversión/precio.
- **Auditorías**: plantillas por secciones, score, observaciones, evidencias y archivo de resultados.
- **CRM y operaciones**: clientes, proyectos, reportes, tareas diarias y aplicación de escritorio.

## Prospección y auditorías web

La pestaña **Prospección** usa una grilla tipo hoja de cálculo con las columnas Empresa, Rubro, Auditoría, Web, Contacto, Problema detectado, Servicio posible, Canal permitido, Estado y Próxima acción. Las pestañas de mercado filtran por hoja del Excel. La paleta manual de cada empresa guarda el resaltado en `Client.metadata`; la importación `.xlsx` también reconoce los rellenos verde, amarillo, azul y blanco de la celda Empresa.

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
