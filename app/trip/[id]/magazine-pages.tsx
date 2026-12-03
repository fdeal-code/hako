// HAKO — Les pages du magazine (aperçu complet, toutes les pages)
// L'éditeur (réordonner, changer de style, ajouter une page) arrive à
// l'étape suivante ; ici on feuillette le numéro tel qu'il sera imprimé.

import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Spacing, Typography } from '@/constants/theme';
import { BackBar, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { useMagazine } from '@/hooks/useMagazine';

export default function MagazinePagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const m = useMagazine(id ?? '');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <Text style={styles.title}>Les pages</Text>
        <Text style={styles.sub}>{m.pages.length} pages · toujours un multiple de 4 pour l’impression</Text>
      </View>
      {m.loading
        ? <ActivityIndicator color={Colors.accent} style={styles.loader} />
        : <MagazinePageView html={m.previewHtml()} width={width} height={height - insets.top - stepActionsSpace(insets.bottom) / 2} scroll />}
      <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surfaceAlt },
  head: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, paddingBottom: Spacing.sm, gap: Spacing.xs },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  sub: { ...Typography.body, color: Colors.textMuted },
  loader: { marginTop: Spacing.xxl },
});
