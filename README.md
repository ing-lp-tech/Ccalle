# Ccalle Fábrica · Administración

App instalable (PWA) para administrar la fábrica textil: proveedores, producción, inventario de telas e insumos, stock, costos, ventas y finanzas.

**Stack:** React + Vite + TypeScript + Tailwind + Supabase.

## Sectores

| Sector | Estado |
| --- | --- |
| Dashboard | Listo (proveedores e inventario) |
| Proveedores | Listo: alta, edición, búsqueda, filtro por tipo, WhatsApp/email, tipos de proveedor |
| Inventario Tel/Ins | Listo: tipos de tela e insumo, ingreso masivo por lote, stock disponible por rollo, estados |
| Papelera | Listo: restaurar o borrar definitivamente (proveedores, rollos, insumos) |
| Productos, Producción, Stock Productos, Costos, Ventas, Finanzas, Cupones, Equipo, Configuración | Pendientes |

## Puesta en marcha

1. **Supabase:** creá un proyecto en [supabase.com](https://supabase.com).
2. **Tablas:** en *SQL Editor → New query*, pegá y ejecutá los scripts de `supabase/` en orden: `01_proveedores.sql`, `02_inventario.sql`.
3. **Claves:** completá `.env` con los datos de *Project Settings → API*:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...   (la clave pública "anon", nunca la service_role)
   ```
4. **Usuario:** en *Authentication → Users → Add user*, creá tu email y contraseña con *Auto confirm user* activado.
5. **Correr la app:**
   ```
   npm install
   npm run dev
   ```

## Publicar (Vercel)

Importá el repo en Vercel y cargá las mismas dos variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) en *Settings → Environment Variables*. `vercel.json` ya tiene la configuración.

Una vez publicada, se instala desde el navegador:

- **Chrome/Edge (PC o Android):** botón *Instalar app* del menú.
- **iPhone:** *Compartir → Agregar a inicio*.

## Estructura

```
src/
  config/modules.ts      menú y sectores (marcar "listo: true" al terminar uno)
  services/              acceso a Supabase por sector
  pages/                 una carpeta/archivo por sector
  components/ui.tsx      botones, campos, modales
supabase/                scripts SQL numerados, ejecutarlos en orden
scripts/icons.mjs        regenera logo e íconos desde assets-src/logo-ccalle.png
```

## Agregar un sector nuevo

1. Escribí el SQL en `supabase/02_<sector>.sql`.
2. Creá el servicio en `src/services/` y la página en `src/pages/`.
3. Registrá la página en `PAGINAS` (`src/App.tsx`) y poné `listo: true` en `src/config/modules.ts`.
