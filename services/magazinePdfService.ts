// HAKO — PDF du magazine : polices intégrées, fichier A4, partage
// Le HTML A4 (utils/magazineHtml.ts) devient un PDF avec expo-print ; les
// polices Bricolage sont intégrées au fichier (pas de dépendance au réseau
// pour le texte). Le PDF est gratuit ; c'est aussi le fichier d'impression.
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { serviceError, ServiceResult } from '@/services/tripService';
import { PAGE_H, PAGE_W } from '@/utils/magazineHtml';

const FONTS = [
  { weight: 400, module: require('@expo-google-fonts/bricolage-grotesque/400Regular/BricolageGrotesque_400Regular.ttf') },
  { weight: 500, module: require('@expo-google-fonts/bricolage-grotesque/500Medium/BricolageGrotesque_500Medium.ttf') },
  { weight: 600, module: require('@expo-google-fonts/bricolage-grotesque/600SemiBold/BricolageGrotesque_600SemiBold.ttf') },
  { weight: 700, module: require('@expo-google-fonts/bricolage-grotesque/700Bold/BricolageGrotesque_700Bold.ttf') },
  { weight: 800, module: require('@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf') },
] as const;

/** iOS imprime 1 px CSS = 1 point ; Android compte 96 px par pouce (×4/3). */
export const PRINT_SCALE = Platform.OS === 'android' ? 4 / 3 : 1;

let fontCssCache: string | null = null;

/** Les @font-face de Bricolage Grotesque, fichiers intégrés en base64. */
export async function embeddedFontCss(): Promise<string> {
  if (fontCssCache) return fontCssCache;
  const faces = await Promise.all(FONTS.map(async f => {
    const asset = await Asset.fromModule(f.module).downloadAsync();
    const base64 = await new File(asset.localUri ?? asset.uri).base64();
    return `@font-face{font-family:'Bricolage Grotesque';font-weight:${f.weight};font-style:normal;src:url(data:font/ttf;base64,${base64}) format('truetype')}`;
  }));
  fontCssCache = faces.join('');
  return fontCssCache;
}

function safeName(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voyage';
}

/** Fabrique le PDF A4 du magazine. Renvoie l'adresse locale du fichier. */
export async function createMagazinePdf(html: string, tripName: string, issue: number): Promise<ServiceResult<string>> {
  try {
    const { uri } = await Print.printToFileAsync({ html, width: PAGE_W, height: PAGE_H });
    const target = new File(Paths.cache, `HAKO-${safeName(tripName)}-N${String(issue).padStart(2, '0')}.pdf`);
    if (target.exists) target.delete();
    await new File(uri).move(target);
    return { data: target.uri, error: null };
  } catch (e) {
    return serviceError(e instanceof Error ? e.message : 'Le PDF n’a pas pu être créé.');
  }
}

/** Ouvre la feuille de partage (Enregistrer dans Fichiers, AirDrop, WhatsApp…). */
export async function shareMagazinePdf(uri: string): Promise<ServiceResult<true>> {
  if (!(await Sharing.isAvailableAsync())) return serviceError('Le partage n’est pas disponible sur cet appareil.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Votre magazine HAKO' });
  return { data: true, error: null };
}
