import { Platform } from 'react-native';

import { getActiveLocale } from '@/lib/active-locale';
import { loadPrint, loadSharing } from '@/lib/optional-native-modules';

/**
 * - `view`: vista previa del sistema (imprimir / guardar como PDF).
 * - `download`: genera el archivo PDF y abre el menú de compartir, desde donde
 *   se guarda en Archivos/Descargas, se abre con un visor o se envía.
 */
export type PdfAction = 'view' | 'download';

const unavailableMessage = {
  es: 'Este dispositivo no permite compartir archivos. Usa «Abrir» y guárdalo como PDF desde la vista previa.',
  fr: 'Cet appareil ne permet pas de partager des fichiers. Utilisez « Ouvrir » et enregistrez-le en PDF depuis l’aperçu.',
  en: 'This device cannot share files. Use “Open” and save it as PDF from the preview.',
} as const;

/** Nombre de archivo seguro en cualquier sistema: minúsculas, sin acentos ni símbolos. */
export function pdfFileName(...parts: (string | null | undefined)[]): string {
  const base = parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'documento'}.pdf`;
}

/**
 * Da al PDF generado un nombre legible. `printToFileAsync` lo deja en caché con
 * un UUID, que es lo que vería el usuario al guardarlo. Si el renombrado falla
 * se comparte igualmente con el nombre original: el documento es lo que importa.
 */
function withReadableName(uri: string, fileName: string): string {
  try {
    /* eslint-disable-next-line @typescript-eslint/no-require-imports */
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const target = new File(Paths.cache, fileName);
    new File(uri).moveSync(target, { overwrite: true });
    return target.uri;
  } catch {
    return uri;
  }
}

export async function exportPdf(html: string, action: PdfAction, fileName: string, dialogTitle?: string): Promise<void> {
  const Print = await loadPrint();

  // En web no hay archivo local que compartir: el diálogo del navegador ya
  // permite «Guardar como PDF».
  if (action === 'view' || Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const Sharing = await loadSharing();
  if (!(await Sharing.isAvailableAsync())) throw new Error(unavailableMessage[getActiveLocale()]);

  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(withReadableName(uri, fileName), {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle,
  });
}
