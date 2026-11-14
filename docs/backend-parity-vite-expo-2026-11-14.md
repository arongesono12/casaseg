# Paridad de backend: Vite y Expo (14 de noviembre de 2026)

## Alcance y criterio

Se comparó el código actual de esta app Expo con `../CasasEG-V1.5` (React/Vite), sus servicios, llamadas RPC, Edge Functions y migraciones. Los dos repositorios están vinculados al mismo `project-ref` de Supabase (`oxyvtdmlkkirsjntttod`). No se ejecutaron consultas ni cambios en producción: esta revisión prueba los contratos en código, no la presencia de cada función o migración en el servidor remoto.

Una igualdad literal del número de archivos no sería paridad funcional: Vite tiene 31 Edge Functions locales y Expo 2, pero los dos clientes consumen las mismas funciones remotas. El análisis estático encontró 57 nombres RPC literales en el cliente Vite y 38 en Expo tras este cambio; no cuenta los nombres construidos dinámicamente ni indica si una función está conectada a una pantalla. La autenticación Supabase Auth de la web y Clerk de Expo debe seguir siendo distinta; ambas resuelven el UUID de negocio mediante `app_uid()`/`current_profile()`.

## Funciones compartidas comprobadas en código

| Área | Contrato compartido |
| --- | --- |
| Catálogo | `list_public_active_properties_page`, consultas de viviendas, favoritos y vistas. |
| Propietarios | Cupos `get_owner_entitlements`, planes, solicitudes de ascenso/cambio, verificación documental y beneficios. |
| Alquiler | Acuerdos, generación y firma de contratos, chat, pagos y comprobantes bancarios. |
| Cumplimiento | KYC, parte de viajeros, informe fiscal y reseñas verificadas. |
| Administración | Usuarios mediante `admin-users`, revisión de propietario, transferencias y viviendas. |

Los métodos de pago de Expo pasan por `invokePaymentFunction` e `invokeOwnerCheckout`; una búsqueda exclusiva de `supabase.functions.invoke('nombre')` los omite. `followService.ts` existe en Vite, pero no se importa desde una pantalla; no se contó como función de producto activa.

## Diferencias implementadas en esta revisión

1. **Pagos de alquiler para administración.** Expo ya consulta `list_rental_payments_admin` y `get_rental_payments_admin_summary` con el mismo alcance por rol y la misma paginación de Vite. La ruta `/admin/rental-payments` ofrece búsqueda, estados, métricas y resultados paginados de solo lectura. La migración `20261114130000_admin_rental_payments_clerk.sql` conserva las definiciones de la web y sustituye sus seis usos de `auth.uid()` por `app_uid()`. Los JWT de Supabase Auth siguen resolviendo su UUID por `sub`; Clerk lo hace por `external_id`.
2. **Estado de usuarios.** Expo permite enviar `active`, `inactive` o `banned` a `admin-users` con confirmación en la pantalla de usuarios. Antes solo editaba roles y pintaba `inactive`/`banned` como estados activos. Las comprobaciones de permisos, protección de la cuenta propia y último superadmin siguen en la Edge Function.

## Diferencias todavía abiertas

| Diferencia | Evidencia | Trabajo restante |
| --- | --- | --- |
| Checkout Visa de ascenso o cambio de plan | Ambos clientes invocan `owner-upgrade-visa-checkout`, pero esa Edge Function no existe en el árbol local de Vite ni de Expo. `visa-checkout` solo admite `session`/`complete` con token y no sustituye `create`/`confirm`/`cancel`. | Verificar si la función existe en el proyecto remoto; si no, implementar y probar el flujo en el backend compartido antes de habilitar Visa. |
| Editor de vivienda | El editor Expo y `update-property` solo modifican título, descripción, precio y cargos. El servicio Vite acepta también ubicación, categoría, atributos y otros campos, según permisos. | Extender validación, Edge Function y formulario móvil por bloques, respetando contratos y moderación. |
| Operación avanzada de plataforma | Vite tiene servicios de ingresos de plataforma, liquidaciones, verificación de licencias, correo y auditoría que Expo no expone en sus rutas administrativas. | Definir qué operaciones deben ser móviles; revisar cada RPC/Edge Function con Clerk y permisos antes de añadir acciones de dinero o administración. |

La migración nueva está escrita en el repositorio, **sin aplicar**. Hasta aplicarla al Supabase compartido, la nueva pantalla de pagos puede devolver un conjunto vacío para una sesión Clerk porque las funciones anteriores todavía usan `auth.uid()`. También falta una prueba de integración con un administrador real y otra con un usuario sin permisos. No se ha supuesto que el código local de Vite represente exactamente el despliegue remoto.
