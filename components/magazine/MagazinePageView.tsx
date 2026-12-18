// HAKO — Une ou plusieurs pages du magazine, telles qu'elles seront imprimées
// Le HTML A4 (utils/magazineHtml.ts) affiché dans une WebView, mis à
// l'échelle de la largeur disponible. Dans l'éditeur de page, toucher une
// photo ou un texte le signale à l'app.

import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import { Colors } from '@/constants/theme';
import { PAGE_H, PAGE_W } from '@/utils/magazineHtml';

interface MagazinePageViewProps {
  html: string;
  /** Largeur affichée ; la hauteur suit le format A4 */
  width: number;
  /** Plusieurs pages à faire défiler (aperçu complet) */
  scroll?: boolean;
  height?: number;
  /** Éditeur de page : on touche une photo ou un texte (« photo:0 », « text:title », « none ») */
  onTouchElement?: (key: string) => void;
}

export function MagazinePageView({ html, width, scroll = false, height, onTouchElement }: MagazinePageViewProps) {
  const touchable = scroll || !!onTouchElement;
  const source = useMemo(() => ({ html }), [html]); // même page : pas de rechargement
  return (
    <View style={[styles.wrap, { width, height: height ?? (width * PAGE_H) / PAGE_W }]}>
      <WebView
        source={source}
        originWhitelist={['*']}
        scrollEnabled={scroll}
        showsVerticalScrollIndicator={false}
        style={styles.web}
        pointerEvents={touchable ? 'auto' : 'none'}
        setSupportMultipleWindows={false}
        onMessage={(ev: WebViewMessageEvent) => onTouchElement?.(ev.nativeEvent.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: Colors.line },
  web: { flex: 1, backgroundColor: Colors.scrimClear },
});
