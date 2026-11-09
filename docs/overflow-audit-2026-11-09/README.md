# Auditoría visual de desbordes · 9 de noviembre de 2026

Se revisó la versión web de Expo en Chromium con Playwright. Las cuentas demo del proyecto permitieron recorrer las vistas de invitado, cliente, propietario y administrador. El análisis combinó mediciones del DOM, capturas y una revisión de estilos de filas, tarjetas, formularios y listas.

**Resultado final: 256 comprobaciones, sin desbordes detectados ni errores de página.**

| Prueba | Cobertura | Resultado después de corregir |
| --- | ---: | ---: |
| Rutas a 320 × 568, español/claro y francés/oscuro | 104 combinaciones de 52 estados de ruta | 0 desbordes detectados; 0 errores de página |
| Onboarding, ocho pasos de publicación y edición del perfil | 24 estados en ambos temas e idiomas | 0 desbordes detectados; 0 errores |
| Texto ampliado al 135 % en francés/oscuro | 52 estados de ruta a 320 × 568 | 0 desbordes detectados; 0 errores |
| Texto ampliado al 200 % en francés/oscuro | 52 estados de ruta a 320 × 568 | 0 desbordes detectados; 0 errores |
| Texto ampliado al 200 % en los flujos | 24 estados en español/claro y francés/oscuro | 0 desbordes detectados; 0 errores |

## Desbordes encontrados y corregidos

1. **Publicación de vivienda, paso «Ubicación».** El campo de longitud terminaba en `x=394` dentro de una pantalla de 320 px, tanto en español claro como en francés oscuro. En [`property-location-picker.web.tsx`](../../src/components/property-location-picker.web.tsx) se añadió `minWidth: 0` a los dos `TextInput` flexibles. [Captura corregida en claro](./wizard-step-2-small-light-es.png) · [Captura corregida en oscuro](./wizard-step-2-small-dark-fr.png).
2. **Panel de propietario con texto ampliado.** La insignia «Professionnel» empujaba el icono de la fila «Abonnement» fuera del lado derecho. En [`owner/index.tsx`](../../src/app/owner/index.tsx) el título y la insignia comparten ahora una columna flexible; la insignia pasa debajo del título. [Captura corregida](./owner-home-small-dark-fr-font135.png).
3. **Texto al 200 % en varias secciones.** Se ajustaron el título y la valoración de las [tarjetas de vivienda](../../src/components/property/property-card.tsx), el bloque de confianza y las [reseñas del detalle](../../src/components/property/detail/property-ratings.tsx), las opciones del [registro](../../src/app/(auth)/register.tsx), la acción de [notificaciones](../../src/app/notifications.tsx) y la cabecera del propietario. Los componentes estrechos pueden reducir texto o apilar su contenido.
4. **Términos y privacidad.** El correo de soporte y las etiquetas del índice podían empujar su fila fuera de 320 px con letra al 200 %. El [componente legal](../../src/components/legal-page.tsx) permite reducir los hijos flexibles y partir palabras largas en web.
5. **Navegación y publicación.** La [barra inferior web](../../src/app/(tabs)/_layout.web.tsx) puede crecer con las etiquetas ampliadas. Las acciones del [formulario de publicación](../../src/app/owner/property/create.tsx) pasan a una columna en pantallas estrechas o con escala tipográfica grande.

Capturas finales al 200 %: [valoraciones](./property-small-dark-fr-font200.png) · [registro](./register-small-dark-fr-font200.png) · [notificaciones](./notifications-small-dark-fr-font200.png) · [texto legal](./legal-privacy-small-dark-fr-font200.png). Las imágenes exploratorias anteriores se guardaron en `diagnostic-pre-fix/`; algunas proceden de una primera simulación de escala que no ajustaba la altura de línea y no se usan como evidencia comparativa.

## Archivos de comprobación

- [Resultados de las 104 rutas](./results.json)
- [Resultados de los 24 estados de flujo](./flow-results.json)
- [Resultados con texto al 135 %](./results-font135.json)
- [Resultados de rutas con texto al 200 %](./results-font200.json)
- [Resultados de flujos con texto al 200 %](./flow-results-font200.json)
- [Script de rutas](../../scripts/audit-overflow-playwright.cjs) y [script de estados de flujo](../../scripts/audit-overflow-flow-states-playwright.cjs)

La prueba de texto ampliado cambia el tamaño CSS y la altura de línea en Chromium para forzar el diseño; **no equivale al ajuste de tamaño de letra del sistema en iOS o Android**. La prueba web tampoco abre el teclado nativo. Las rutas que dependen de datos privados de Supabase pueden mostrar sus estados de carga, vacío o error con las cuentas demo. Queda pendiente comprobar los mismos flujos, el teclado y los datos largos reales en un dispositivo nativo operativo.
