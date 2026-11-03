# ERP + DSS

Sistema ERP con soporte de decisiones (PC, app web) + app móvil de escaneo (PWA), compartiendo una sola base de datos en la nube (Supabase).

Ver la ficha técnica completa (arquitectura, módulos, hoja de ruta) en el documento del proyecto.

## Estructura

```
supabase/   → esquema de la base de datos (SQL)
web/        → app web del ERP/DSS (HTML, CSS y JavaScript + Vite)
```

## Cómo levantar el proyecto

1. **Base de datos**: crea un proyecto gratis en [supabase.com](https://supabase.com), abre el **SQL Editor** y pega el contenido completo de `supabase/schema.sql`, luego dale a **Run**.
2. **Variables de entorno**: dentro de `web/`, copia `.env.example` a `.env` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (los encuentras en tu proyecto de Supabase, en Project Settings → API).
3. **Instalar dependencias** (ya hecho la primera vez):
   ```bash
   cd web
   npm install
   ```
4. **Correr en desarrollo**:
   ```bash
   npm run dev
   ```

## Estado actual

### Acceso con Supabase

El software requiere una cuenta real y las variables de Supabase configuradas
en `web/.env`. Inicia sesión con el correo y la contraseña de tu cuenta del
sistema; la contraseña administrativa de PostgreSQL no sirve para este login.
Los módulos consultan y guardan datos en el proyecto configurado.

Fase 1 en curso: esquema de base de datos + módulos centrales (inventario, ventas, compras, contabilidad).

Existe una versión previa funcional en PHP + MySQL local (WAMP) que fue reemplazada por esta arquitectura en la nube — ver la ficha técnica para el detalle de por qué.
