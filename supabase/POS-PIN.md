# Activación del acceso por PIN

La pantalla envía el rol y el PIN a `pos-login` mediante HTTPS. La función valida
un hash bcrypt en un esquema privado y emite una sesión normal de Supabase Auth.
No se guardan PIN ni claves de servidor en el frontend. Las sesiones se guardan
con el cliente habitual de Supabase, y Cerrar sesión sigue invalidándolas.

Los accesos son cuentas compartidas: Administrador (`admin`), Almacén
(`inventario`) y Cajero (`ventas`). No permiten identificar a empleados individuales.
Cinco errores consecutivos bloquean ese rol durante 15 minutos, incluso si se
recarga o se cambia de equipo. Hay además un máximo de 20 verificaciones por rol
por minuto. El bloqueo global también puede impedir temporalmente el acceso a
otros usuarios de la misma cuenta; es una limitación de las cuentas compartidas.

## Instalación

1. Ejecutar `014_pos_pin.sql` en el proyecto de destino.
2. Completar `web/.env.pos.local` (ignorado por Git) con `POS_SUPABASE_URL`,
   `POS_SERVICE_ROLE_KEY`, `POS_ADMIN_PIN`, `POS_ALMACEN_PIN`, `POS_CAJERO_PIN`.
   Usar la clave `service_role` solo en ese archivo administrativo, nunca en
   una variable `VITE_*`. El script no imprime claves, PIN ni tokens.
3. Desde `web`, ejecutar:

   ```powershell
   node --env-file=.env.pos.local scripts/configure-pos.mjs
   ```

   Crea exclusivamente tres cuentas nuevas de POS, con contraseñas aleatorias
   largas; no cambia las contraseñas de usuarios existentes. Los correos bajo
   `mrmarket.invalid` son identificadores internos, no reciben mensajes.
   Repetir el script actualiza los PIN de estas cuentas.
4. Con la CLI autenticada, desde la raíz:

   ```powershell
   npx supabase functions deploy pos-login --remote=jplmaxhnopdywsrtgpay --no-verify-jwt --use-api --yes
   ```

   `verify_jwt = false` solo se aplica a este endpoint de login. Su autorización
   se realiza con el PIN antes de emitir tokens. `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` los proporciona Supabase en las Edge Functions.
5. Probar cada rol, un PIN incorrecto, cerrar sesión y volver a ingresar.

## Alcance de permisos

Esta migración configura autenticación, no una matriz de permisos de negocio.
Las políticas existentes permiten acceso amplio a usuarios autenticados. Antes
de limitar acciones de Almacén o Cajero, hay que definir y aplicar RLS por operación
y revisar las funciones SQL del inventario. Ocultar opciones del menú no reemplaza
esa autorización en la base de datos.

## Verificación

Las pruebas de la migración se hacen en una transacción revertida: PIN válido,
inválido, bloqueo al quinto error, rechazo durante el bloqueo y ausencia de acceso
de `anon`/`authenticated` al esquema y a las funciones administrativas.

Para comprobar el servicio publicado desde la raíz, sin alterar datos del negocio:

```powershell
node --env-file=web/.env --env-file=web/.env.pos.local web/scripts/verify-pos.mjs
```

El 3 de noviembre de 2026 se verificaron los tres accesos en MrMarketErp:
rechazo de PIN incorrecto, sesión válida, perfil del rol, consultas del dashboard,
renovación y cierre de sesión. La función `pos-login` está publicada.

Referencias: [generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink),
[verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp),
[seguridad de Edge Functions](https://supabase.com/docs/guides/functions/auth).
