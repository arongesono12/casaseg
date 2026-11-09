# Sistema visual de CasasEG

La interfaz conserva el logotipo y la iconografía existentes. Los colores de uso, las medidas y las paletas de tema están centralizados en `src/constants/brand.ts`, `src/constants/mobile-scale.ts` y `src/constants/theme.ts`.

| Elemento | Valor |
| --- | --- |
| Azul primario | `#1769AA` |
| Azul oscuro | `#102D4A` |
| Fondo claro | `#F7F9FC` |
| Superficie | `#FFFFFF` |
| Tipografía | Inter 400, 500, 600 y 700 |
| Radio de tarjeta | 18–20 px |
| Botón principal | 56 px; botón medio 52 px |
| Campo de entrada | 52 px como mínimo |
| Margen horizontal habitual | 20 px |

## Componentes compartidos

- `PremiumButton`, `SurfaceCard`, `StatusPill`, `PremiumHero`, `LargeTitle` y `PremiumEmptyState` viven en `src/components/ui/premium.tsx`.
- `FormField` usa el control nativo de Expo UI en iOS y Android cuando sus propiedades lo permiten; el resto usa el control de React Native con las mismas medidas.
- `RouteScreen` aporta fondo y espaciado comunes a las rutas de detalle y formularios.
- La barra inferior se mantiene en las rutas de pestañas; las pantallas de propietario y administración usan sus permisos y navegación existentes.

Los datos de producción siguen saliendo de Supabase. Las capturas automatizadas usan las cuentas demo del proyecto y muestran los estados de carga, vacío o error cuando el servicio remoto no está disponible. Las cifras de la referencia visual no se usan como datos de la aplicación.
