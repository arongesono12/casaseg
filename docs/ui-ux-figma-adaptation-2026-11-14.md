# CasaSeg: revisión de interfaz y adaptación de la referencia inmobiliaria

## Alcance y referencia

Se revisó la arquitectura de rutas, el sistema visual y los flujos de búsqueda, guardado y detalle. El archivo público de Airbnb se pudo abrir como panorámica, pero `get_design_context` y `get_screenshot` del nodo `3:26` devolvieron el límite MCP del plan Starter. Por ello, esta adaptación usa los principios visibles de búsqueda y fotografía inmobiliaria, sin atribuir medidas o capas concretas al nodo ni reutilizar activos de Airbnb.

La revisión de las rutas que no se pudieron ejecutar es estática. Las capturas existentes en `docs/app-captures-redesign-2026-11-06/` muestran un estado anterior de la interfaz, por lo que no se tomaron como prueba visual de los cambios actuales.

## Fuente de verdad de CasaSeg

| Área | Implementación actual |
| --- | --- |
| Marca y tema | `src/constants/brand.ts`: azul de acción `#1769AA`, azul oscuro `#102D4A`, fondo claro `#F7F9FC`, paletas clara y oscura. |
| Texto y medidas | `src/constants/theme.ts` y `mobile-scale.ts`: Inter 400–700, escala tipográfica, radios, espaciado y controles de 44–56 px. |
| Iconografía | `src/components/ui/icons.ts`: Hugeicons y glifos de marca centralizados. |
| Componentes | `src/components/ui/premium.tsx`, `property-card.tsx`, `filter-sheet.tsx` y `property-gallery.tsx`. |
| Datos y estado | Expo Router; React Query para viviendas y favoritos; `useExplorerStore` para filtros; React Hook Form y Zod en la hoja de filtros. |

`docs/colores.md` contiene valores de una iteración anterior. Para cualquier cambio posterior, prevalece `src/constants/brand.ts`.

## Revisión por flujo

| Flujo | Hallazgo | Decisión |
| --- | --- | --- |
| Explorar | La cabecera y los filtros ocupaban dos filas en ciertos anchos; todos los accesos rápidos abrían el inicio de la misma hoja. | Filtros en una fila desplazable y apertura de la sección elegida. La tecla Buscar cierra el teclado y el desplazamiento de resultados también lo oculta. Se conservan la búsqueda con debounce, el mapa y la lista virtualizada. |
| Tarjetas y Guardados | La variante horizontal en teléfono comprimía la fotografía de la vivienda. | Mantener la información debajo de la foto. Explorar muestra dos columnas en teléfono, sin borde ni relleno exterior, con imagen cuadrada y radio de esquina del 20% de su lado; Guardados conserva la tarjeta vertical ancha. El precio queda debajo de la foto y el distintivo aparece sobre ella cuando la verificación de propiedad está aprobada y el estado legal es verificado. Ambas rutas comparten `PropertyCard`. |
| Filtros | Ubicación, precio, tipo y opciones adicionales ya estaban validados, pero requerían recorrer manualmente la hoja. | Mantener el esquema, el recuento y la aplicación de filtros; desplazarse al bloque correspondiente. |
| Detalle y galería | La galería ofrecía miniaturas y contador, pero la tira no seguía la imagen activa; sin fotos quedaba un lienzo vacío. | Centrar la miniatura activa al deslizar, anunciar su posición a lectores de pantalla y mostrar un estado explícito sin fotos. Se conservan la reserva, el contacto y las fotos dinámicas. |
| Mapa, mensajes, perfil y acceso | Son flujos con navegación y estado propios. | No se alteró su lógica; siguen tomando los colores, fuentes e iconos compartidos. Requieren validación visual con el proyecto ejecutable antes de cualquier rediseño adicional. |
| Propietario, pagos y administración | Comparten componentes de tema, pero incluyen formularios y permisos específicos. | Mantenerlos fuera de este cambio de descubrimiento inmobiliario para preservar sus operaciones. Su auditoría visual queda pendiente de capturas de los estados autenticados. |

## Verificación

- `npm run typecheck`: correcto.
- ESLint de Explorar, tarjeta, filtros y galería: correcto.
- Pruebas focalizadas de filtros, mapeo, cuadrícula y paleta: 29 correctas. Bun imprimió un aviso `EPERM` al intentar leer un directorio externo, pero el proceso terminó con código 0 y ninguna prueba fallida.
- La revisión visual de la versión actual no pudo completarse: Metro anunció el servidor Expo local, pero la ruta no respondió dentro del tiempo de espera, incluso al comprobarla fuera de la restricción de red del entorno. La exportación web tampoco terminó en un tiempo razonable y se detuvo.

Cuando vuelva el acceso al nodo de Figma, cotejar proporciones, espaciados y estados contra su captura antes de dar por cerrada la fidelidad visual de la referencia.
