# CasaSeg — rediseño de interfaz, noviembre de 2026

## Dirección visual

Se adoptó la dirección **B, Decisión rápida** para Explorar: búsqueda real en la cabecera, filtros de acceso inmediato y una fila por vivienda en teléfono. La fotografía de la dirección A guía el detalle y la galería. Se mantienen la marca y los tokens actuales, con azul de acción, superficies claras y tipografía Inter.

El archivo [CasaSeg en Figma](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE) contiene tres alternativas editables para Explorar y los borradores de Filtros y Galería:

| Pantalla | Tablero |
| --- | --- |
| Explorar A | [Fotografía editorial](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE?node-id=11-2) |
| Explorar B | [Decisión rápida](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE?node-id=11-31) |
| Explorar C | [Mapa y contexto](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE?node-id=11-71) |
| Filtros | [Hoja de filtros](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE?node-id=16-2) |
| Galería | [Visor de fotografías](https://www.figma.com/design/ir3ixk7OuBZuSBTTootGrE?node-id=16-42) |

La página Foundations del mismo archivo sincroniza los colores y estilos de texto con `src/constants/brand.ts`, `theme.ts` y `mobile-scale.ts`. Las dos fotos de vivienda utilizadas en los tableros proceden de `assets/images/promotions/`.

## Adaptación al código existente

| Área | Decisión aplicada |
| --- | --- |
| Explorar | Una columna de tarjetas horizontales en teléfono, cuadrícula adaptable en tablet y web; búsqueda de zona con debounce; accesos a precio, tipo y filtros avanzados. |
| Guardados | Reutiliza la misma tarjeta horizontal en teléfono. |
| Filtros | Conserva `FilterSheet`, el esquema Zod y `useExplorerStore`; ordena los campos por frecuencia de uso y usa el espaciado y los controles del tema. |
| Detalle | Conserva consulta, reserva, contacto y confianza; alinea la introducción con la lectura de la fotografía. |
| Galería | Conserva el visor a pantalla completa y añade miniaturas navegables, contador y estado visual de selección. |
| Imágenes | Una utilidad compartida normaliza y deduplica URL para tarjetas, detalle, galería y promociones. |

`PremiumHero`, `LargeTitle`, `PremiumButton` y `RouteScreen` ya expresan la dirección B en las pantallas que los consumen; no se sustituyó su arquitectura ni se tocaron los flujos de negocio de propietarios, pagos y administración.

## Verificación y límites

- `npm run typecheck`: correcto.
- ESLint directo sobre los archivos modificados: correcto.
- Pruebas de filtros, escala móvil y cuadrícula: 16 correctas.
- Metro compiló el bundle web; la exportación final no pudo persistir los archivos por `EPERM` al crear la carpeta de salida.
- El navegador integrado no pudo conectarse al servidor Expo local, así que falta una revisión visual en dispositivo o navegador con acceso al servidor.
- El cupo de llamadas del asiento Figma Starter se agotó. Los tableros de Filtros y Galería quedaron creados, pero no se pudo obtener una captura final por MCP ni ampliar el archivo a todas las rutas.

## Siguiente cobertura de diseño

Al restablecerse el acceso de Figma, completar y revisar las pantallas principales restantes: onboarding y acceso, mapa, mensajes y chat, perfil y ajustes, publicación y gestión del propietario, pagos, administración y estados vacíos o de error. Para cada flujo, vincular sus componentes a las variables y estilos de Foundations y contrastar el resultado en iOS, Android y web antes de extenderlo al código.
