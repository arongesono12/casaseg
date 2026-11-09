# Guía práctica para evitar desbordes en CasasEG

**Proyecto revisado:** Expo SDK 58, React Native 0.88, StyleSheet y Expo Router. Los ejemplos usan esos paquetes; `@shopify/flash-list` es opcional y no está instalado. Esta guía distingue un desborde comprobado en pantalla de un riesgo encontrado al leer estilos.

## 0. Diagnóstico antes de tocar estilos

1. Reproduce la pantalla en **320–360 dp**, en español y francés, con tamaño de fuente normal y grande. Comprueba también teclado abierto, orientación horizontal y datos reales largos.
2. Clasifica el síntoma: contenido cortado abajo, fila que rebasa los lados, imagen que sale de su tarjeta, teclado que tapa el campo o grupo de etiquetas que no cabe.
3. Corrige en el componente que define el espacio. `overflow: 'hidden'` solo sirve para recortar contenido decorativo; no recupera un botón o texto inaccesible.
4. Captura el mismo estado antes y después: dispositivo, ancho, idioma, escala de texto, datos y teclado idénticos. No presentes una maqueta como captura de la app.

## 1. Pantalla completa: `ScrollView`; lista larga: `FlatList`

En una pantalla de contenido finito, sustituye un `View` de altura fija por un `ScrollView`. En CasasEG ya existe este patrón en [`RouteScreen`](../src/components/route-screen.tsx); reutilízalo antes de crear otro contenedor.

```tsx
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export function DetailsScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        <Text>Detalles</Text>
        <View>{/* Secciones de altura variable */}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 }, // Ocupa el espacio disponible, sin fijar altura en píxeles.
  content: { flexGrow: 1, padding: 20, gap: 16 }, // flexGrow permite contenido corto y largo.
});
```

**La línea decisiva para el corte inferior** es `paddingBottom: insets.bottom + 24` en `contentContainerStyle`; el espacio se desplaza junto con el contenido. No coloques un `FlatList` vertical dentro de ese `ScrollView` vertical.

Para resultados, mensajes o cientos de tarjetas, deja que la lista sea el contenedor principal. [`Explorar`](../src/app/(tabs)/explore.tsx) ya usa esta estructura.

```tsx
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Home = { id: string; title: string };

export function HomeResults({ homes }: { homes: Home[] }) {
  const insets = useSafeAreaInsets();

  return (
    <FlatList
      data={homes}
      keyExtractor={(home) => home.id}
      renderItem={({ item }) => <Text>{item.title}</Text>}
      ListHeaderComponent={<View>{/* Filtros y encabezado */}</View>}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24 /* Última tarjeta alcanzable. */ }}
    />
  );
}
```

Si `FlatList` muestra celdas vacías o pierde rendimiento **medido en una compilación de producción**, prueba FlashList 2: `npx expo install @shopify/flash-list`. Cambia el import a `import { FlashList } from '@shopify/flash-list'` y conserva `data`, `keyExtractor`, `renderItem` y `contentContainerStyle`. Para una grilla de muchos elementos usa `numColumns`; reserva `flexWrap` para un conjunto pequeño de etiquetas o botones. FlashList 2 recicla celdas: revisa el estado local de cada ítem y no añadas `key` dentro de `renderItem`.

## 2. Texto largo en una fila

En React Native, el valor inicial de `flexShrink` es `0`. Una fila con icono, título y botón puede desbordarse aunque el padre tenga ancho correcto. Da el espacio restante al bloque de texto y permite que se reduzca. Trunca solo el texto secundario o una etiqueta donde perder parte del contenido sea aceptable.

```tsx
import { StyleSheet, Text, View } from 'react-native';

export function PropertyRow({ title, address }: { title: string; address: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.icon} />
      <View style={styles.copy}>
        <Text numberOfLines={2} ellipsizeMode="tail" style={styles.title}>{title}</Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.address}>{address}</Text>
      </View>
      <Text>›</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, flexShrink: 0 },
  copy: { flex: 1, minWidth: 0 }, // El texto toma solo el espacio que queda en la fila.
  title: { fontSize: 16, fontWeight: '700' },
  address: { fontSize: 14, color: '#61676A' },
});
```

`numberOfLines` y `ellipsizeMode="tail"` **recortan texto visible**, no corrigen por sí solos el ancho de la fila. En Android, con más de una línea, `tail` es la opción fiable. Para mensajes, importes o términos legales, permite varias líneas y evita truncar información importante. El componente compartido [`PremiumButton`](../src/components/ui/premium.tsx) merece esta prueba con etiquetas francesas y fuente grande: su fila interna tiene iconos opcionales y la etiqueta no declara reducción de ancho.

## 3. Hijos que salen de tarjetas redondeadas

Aplica el radio y el recorte **en el contenedor** que contiene imagen, degradado o elementos absolutos. Da a la imagen ancho relativo y una proporción; no le impongas un ancho mayor que la pantalla.

```tsx
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

export function PhotoCard({ uri }: { uri: string }) {
  return (
    <View style={styles.card}>
      <Image source={{ uri }} contentFit="cover" style={styles.photo} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden', // Recorta la imagen siguiendo el borde redondeado.
  },
  photo: { width: '100%', aspectRatio: 16 / 9 }, // Evita un ancho absoluto que salga del padre.
});
```

El carrusel de promociones ya usa `borderRadius` y `overflow: 'hidden'` en cada tarjeta. No apliques este recorte al `ScrollView` de una pantalla para esconder un desborde de contenido.

## 4. Formulario con teclado en iOS y Android

Plantilla para una ruta con encabezado nativo de Expo Router. Si el encabezado de esa ruta está oculto y dibujas uno propio, cambia `keyboardVerticalOffset` a `0`. En Expo SDK 58 usa `behavior="padding"` en ambas plataformas y no combines esta solución con `android.softwareKeyboardLayoutMode: 'pan'`, porque puede desplazar dos veces el contenido.

```tsx
import { useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Pressable, ScrollView,
  StyleSheet, Text, TextInput, TouchableWithoutFeedback, View,
} from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function ContactFormScreen({ onSubmit }: { onSubmit: (message: string) => void }) {
  const [message, setMessage] = useState('');
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  return (
    <KeyboardAvoidingView
      behavior={'padding' /* Reserva espacio real cuando aparece el teclado. */}
      keyboardVerticalOffset={headerHeight /* Compensa el header nativo; usa 0 si está oculto. */}
      style={styles.screen}
    >
      <ScrollView
        keyboardShouldPersistTaps={'handled' /* El primer toque en un botón sigue funcionando. */}
        keyboardDismissMode={'on-drag' /* Permite cerrar el teclado al desplazar el formulario. */}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.form}>
            <TextInput placeholder="Nombre" style={styles.input} />
            <TextInput placeholder="Correo" keyboardType="email-address" style={styles.input} />
            <TextInput
              placeholder="Mensaje"
              multiline
              value={message}
              onChangeText={setMessage}
              style={[styles.input, styles.message]}
            />
            <Pressable onPress={() => onSubmit(message)} style={styles.submit}>
              <Text>Enviar mensaje</Text>
            </Pressable>
          </View>
        </TouchableWithoutFeedback>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, padding: 20 }, // El formulario puede desplazarse con el teclado.
  form: { flexGrow: 1, gap: 16 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14 },
  message: { minHeight: 140, paddingTop: 12, textAlignVertical: 'top' },
  submit: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
```

`TouchableWithoutFeedback` tiene un único hijo directo (`View`) para cerrar el teclado al tocar una zona libre del formulario. Para formularios dentro de una hoja o un compositor fijo, prueba `react-native-keyboard-controller` en una compilación de desarrollo: coordina el movimiento con el teclado nativo y requiere su `KeyboardProvider`. [`Contactar`](../src/app/contact.tsx) ya combina `RouteScreen` con el contenedor que evita el teclado; queda pendiente la prueba con el último campo enfocado.

## 5. Etiquetas y botones variables: `flexWrap`

Para pocos chips, permite más de una fila y limita cada chip al ancho de su padre. En React Native, `flexWrap` puede necesitar `alignItems: 'flex-start'` en lugar del valor inicial `stretch`.

```tsx
import { StyleSheet, Text, View } from 'react-native';

export function FeatureTags({ labels }: { labels: string[] }) {
  return (
    <View style={styles.tags}>
      {labels.map((label) => (
        <View key={label} style={styles.tag}>
          <Text style={styles.tagText}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap', // La siguiente etiqueta baja de línea al agotarse el ancho.
    alignItems: 'flex-start',
    gap: 8,
  },
  tag: { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  tagText: { flexShrink: 1 }, // También protege una etiqueta individual muy larga.
});
```

En CasasEG, [`owner/index.tsx`](../src/app/owner/index.tsx) ya permite que las pestañas de solicitudes pasen de línea. La traducción o una fuente ampliada pueden ocupar una fila adicional sin recortar las etiquetas. `become-owner.tsx` y varios grupos de chips siguen el mismo patrón.

### Cambios concretos que conviene aplicar en CasasEG

Los siguientes cambios ya están aplicados. Son referencias para revisar o reproducir la corrección:

```tsx
// src/app/owner/index.tsx — StyleSheet.create
segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, // Evita que la segunda pestaña salga por la derecha.
segment: {
  maxWidth: '100%', // Permite que una pestaña larga ocupe una fila propia.
  minHeight: controlHeight.sm,
  borderWidth: 1,
  borderRadius: radius.pill,
  paddingHorizontal: 16,
  justifyContent: 'center',
},
segmentText: { ...textSize.sm, fontFamily: fontFamily.semibold, flexShrink: 1, textAlign: 'center' }, // El texto largo puede partirse sin perder alineación.
```

```tsx
// src/components/ui/premium.tsx — StyleSheet.create
buttonShell: { maxWidth: '100%', minHeight: controlHeight.lg, flexShrink: 1 /* demás estilos existentes */ },
buttonContent: { minWidth: 0 /* demás estilos existentes */ },
buttonLabel: {
  color: 'white',
  ...textSize.md,
  fontFamily: fontFamily.semibold,
  flexShrink: 1, // Respeta el espacio reservado para iconos y padding.
  textAlign: 'center',
},
```

En `contact.tsx`, `RouteScreen` ya está dentro de un `KeyboardAvoidingView` con `style={{ flex: 1 }}`, `behavior="padding"` y `keyboardVerticalOffset={0}` porque usa cabecera propia. `RouteScreen` aporta el `ScrollView`, `keyboardShouldPersistTaps="handled"`, cierre al arrastrar y espacio inferior; no necesita otro scroll vertical. La prueba pendiente es enfocar «Mensaje» y comprobar que «Enviar mensaje» queda alcanzable.

## Matriz de revisión del proyecto

| Ruta o componente | Hallazgo al leer el código | Acción | Estado de captura |
|---|---|---|---|
| `owner/index.tsx` | Pestañas en fila sin `flexWrap` | Corregido en código; verificar fuente grande y traducciones | Pendiente de captura real |
| `contact.tsx` + `RouteScreen` | El formulario tiene scroll, pero no evita el teclado | Corregido en código; probar el último campo y el botón con teclado | Pendiente de captura real |
| `ui/premium.tsx` | Etiqueta de `PremiumButton` en fila sin reducción explícita; píldoras y cabecera con ancho rígido | Corregido en código: reducción de texto, ancho máximo y cabecera que puede pasar de línea; probar francés y fuente grande | Pendiente de captura real |
| `explore.tsx` | Ya usa `FlatList` con espacio inferior | Conservar; no envolver en otro `ScrollView` vertical | Sin fallo detectado en código |
| `components/route-screen.tsx` | Ya usa `ScrollView`, `flexGrow` y safe area | Reutilizar; no cambiar todas las rutas a ciegas | Sin fallo detectado en código |

### Auditoría completa de la pantalla de perfil

La ruta [`(tabs)/profile.tsx`](../src/app/(tabs)/profile.tsx) muestra cinco secciones y varios componentes compartidos. Se corrigieron estos riesgos de desborde sin cambiar la paleta, la tipografía ni la jerarquía de CasasEG:

| Zona | Corrección aplicada | Comprobación visual pendiente |
|---|---|---|
| Portada e identidad | Las redes sociales fluyen debajo de la identidad en el perfil propio; nombre, correo, estado y rol pueden ocupar más líneas | Seis redes, correo largo y nombre largo a 320 dp |
| Teléfono y antigüedad | Los datos pasan de dos columnas a una si el ancho es menor de 390 dp o la escala tipográfica supera 1,3 | Francés y texto al 200 % |
| Cinco pestañas | Las etiquetas crecen en altura sin truncarse; la escala tipográfica ampliada activa la grilla de dos columnas | Cambiar entre las cinco pestañas a 320 dp |
| Información personal | Cabecera y botón de editar pueden ocupar dos líneas; los valores largos se contraen dentro de la tarjeta | Correo largo, modo edición y errores de validación |
| Teclado | La ruta usa `KeyboardAvoidingView` con `RouteScreen` y cierra el teclado al arrastrar | Enfocar el último campo social y alcanzar «Guardar cambios» |
| Selector de país | El título y la búsqueda pueden reducirse; la altura del diálogo nunca supera el espacio disponible | Abrir el selector con teclado y en horizontal |
| Cuenta y propietario | La llamada a la acción, la fila de cuenta y «Cerrar sesión» ceden espacio al texto traducido | Roles cliente, propietario y administrador |
| Actividad y contratos | Estados pueden bajar de línea; botones de contrato no imponen un ancho mayor que la tarjeta; estrellas de reseña pasan de línea | Propiedad y contrato con títulos largos |
| Pagos y ajustes | Métodos, importes, estados, acciones, saldo y opciones se ajustan al ancho disponible | Importe grande, francés y texto al 200 % |

El criterio de diseño de `huashu-design` para UI de app prioriza función y ejecución: la información y los controles deben seguir legibles y accionables cuando crecen. Para cada zona, prueba 320 dp y 390 dp, idiomas español/francés/inglés, escala de texto normal/200 %, teclado abierto y cerrado, datos cortos/largos, y tema claro/oscuro. La captura **antes** solo puede recuperarse de una compilación anterior a estos cambios; la captura **después** debe tomarse con la misma configuración. La [auditoría web del 9 de noviembre](./overflow-audit-2026-11-09/README.md) ya cubrió rutas y flujos a 320 px; la comprobación en dispositivo nativo sigue pendiente.

## Capturas antes/después y criterio de cierre

Las capturas de **la app real** deben tomarse antes de aplicar cada cambio y repetirse después, con la misma escala e idioma. Convención sugerida: `docs/overflow-captures/<ruta>-before.png` y `<ruta>-after.png`. Incluye al menos el extremo inferior visible de la pantalla o el chip/texto que antes se salía. Una captura de código o una maqueta no prueba que la pantalla esté corregida.

**Estado de esta auditoría:** Playwright examinó 104 combinaciones de ruta y 24 estados de flujo a 320 × 568; además, repitió 52 rutas al 135 % y 52 rutas más 24 estados al 200 % de tamaño de texto simulado. Encontró desbordes en coordenadas, filas con insignias, valoraciones, registro, textos legales y acciones del formulario. Se corrigieron y las repeticiones terminaron sin desbordes detectados. Las [capturas y mediciones](./overflow-audit-2026-11-09/README.md) son de Expo Web real. El emulador disponible no pudo abrir la compilación nativa, de modo que teclado y escala de texto del sistema aún requieren verificación en dispositivo.

**Verificación del código:** `npm run typecheck`, ESLint de los archivos de UI modificados y `git diff --check` finalizaron sin errores. Estas comprobaciones no sustituyen la prueba visual con teclado, idiomas y tamaño de texto ampliado.

La revisión termina cuando se puede alcanzar el último control con scroll, las filas no sobrepasan el ancho, las imágenes respetan su radio, el input inferior es visible con teclado y los chips caben en nuevas líneas. Repite en 320 dp, texto al 200 %, español y francés.

## Referencias oficiales

- [React Native: ScrollView](https://reactnative.dev/docs/scrollview), [FlatList](https://reactnative.dev/docs/flatlist), [Text](https://reactnative.dev/docs/text) y [Flexbox](https://reactnative.dev/docs/flexbox/).
- [React Native: KeyboardAvoidingView](https://reactnative.dev/docs/keyboardavoidingview), [TouchableWithoutFeedback](https://reactnative.dev/docs/touchablewithoutfeedback) y [Layout Props](https://reactnative.dev/docs/layout-props).
- [Expo: teclado en la app](https://docs.expo.dev/guides/keyboard-handling/) y [FlashList 2: uso y reciclaje](https://shopify.github.io/flash-list/docs/usage/).
