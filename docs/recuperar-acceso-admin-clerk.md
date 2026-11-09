# Recuperar el acceso del administrador en Clerk

El formulario de CasasEG utiliza Clerk. La clave publicable actual apunta a una instancia **de desarrollo**. El 9 de noviembre de 2026, la consulta pública de Clerk respondió que `arongesono@outlook.es` no existe en esa instancia. Un informe local de migración del 25 de agosto marca esa cuenta como creada con contraseña, pero no identifica la instancia de destino. Ese informe no demuestra que la cuenta siga disponible donde apunta la app.

## Recuperación segura

1. Coloca estas variables en el `.env` local (ignorado por Git), obtenidas de **la misma instancia** de Clerk y del proyecto Supabase que contiene la cuenta original. No pegues secretos en el chat ni uses una clave `EXPO_PUBLIC_` para un secreto.

   ```dotenv
   CLERK_SECRET_KEY=sk_test_...
   SUPABASE_ACCESS_TOKEN=sbp_...
   SUPABASE_PROJECT_REF=...
   ```

2. Comprueba el destino y el acceso a Supabase. El script detiene la migración si la clave secreta de Clerk no corresponde al dominio codificado en `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`.

   ```powershell
   node scripts/migrate-users-to-clerk.mjs --diagnostico
   ```

3. Simula solo la cuenta afectada y revisa que Supabase conserve su rol y un hash de contraseña válido.

   ```powershell
   node scripts/migrate-users-to-clerk.mjs --solo-email arongesono@outlook.es
   ```

4. Si el resumen dice que se crearía la cuenta correcta, impórtala con el hash bcrypt original y el rol guardado en Supabase.

   ```powershell
   node scripts/migrate-users-to-clerk.mjs --solo-email arongesono@outlook.es --aplicar
   ```

5. Verifica la cuenta sin enviar ninguna contraseña al script.

   ```powershell
   node scripts/diagnostico-clerk.mjs arongesono@outlook.es
   ```

El último comando debe mostrar `EXISTE` y el factor `password`. Después, prueba el inicio de sesión en la app. Si el informe de simulación indica `ya migrado` pero el diagnóstico público sigue diciendo `NO EXISTE`, detén la operación y revisa las claves y el dominio de Clerk; no crees una segunda identidad administrativa.
