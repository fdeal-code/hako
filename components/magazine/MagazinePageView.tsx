// HAKO — Une ou plusieurs pages du magazine, telles qu'elles seront imprimées
// Le HTML A4 (utils/magazineHtml.ts) affiché dans une WebView, mis à
// l'échelle de la largeur disponible.

import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Colors } from '@/constants/theme';
import { PAGE_H, PAGE_W } from '@/utils/magazineHtml';

interface MagazinePageViewProps {
  html: string;
  /** Largeur affichée ; la hauteur suit le format A4 */
  width: number;
  /** Plusieurs pages à faire défiler (aperçu complet) */
  scroll?: boolean;
  height?: number;
}

export function MagazinePageView({ html, width, scroll = false, height }: MagazinePageViewProps) {
  return (
    <View style={[styles.wrap, { width, height: height ?? (width * PAGE_H) / PAGE_W }]}>
      <WebView
        source={{ html }}
        originWhitelist={['*']}
        scrollEnabled={scroll}
        showsVerticalScrollIndicator={false}
        style={styles.web}
        pointerEvents={scroll ? 'auto' : 'none'}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: Colors.line },
  web: { flex: 1, backgroundColor: Colors.scrimClear },
});
