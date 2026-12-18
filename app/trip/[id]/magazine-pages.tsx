// HAKO — Feuilleter le magazine (comme le « Preview » d'un Travel Book)
// Une page à la fois, en grand, telle qu'elle sera imprimée : on glisse
// d'une page à l'autre (ou flèches), le compteur suit, « Modifier cette
// page » ouvre l'éditeur sur la page affichée. `page` : page de départ.

import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { BACK_ICON } from '@/components/ui/NavButton';
import { useMagazine } from '@/hooks/useMagazine';
import { PAGE_H, PAGE_W } from '@/utils/magazineHtml';

const ROUND = 56;
const HEAD = 72;  // place de l'en-tête
const BAR = 96;   // place de la barre du bas

export default function MagazinePagesScreen() {
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const m = useMagazine(tripId);
  const first = Math.max(0, Number(page) || 0);
  const [index, setIndex] = useState(first);
  const list = useRef<FlatList<number>>(null);

  const free = height - insets.top - insets.bottom - HEAD - BAR;
  const pageW = Math.min(width - Spacing.lg * 2, (free * PAGE_W) / PAGE_H);
  const total = m.pages.length;
  const go = (to: number) => {
    const next = Math.max(0, Math.min(total - 1, to));
    list.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>{m.tripName}</Text>
        <Text style={styles.sub}>{total > 0 ? `Page ${index + 1} sur ${total}` : ' '}</Text>
      </View>

      {m.loading ? <ActivityIndicator color={Colors.accent} style={styles.loader} /> : (
        <FlatList
          ref={list}
          data={m.pages.map((_, i) => i)}
          keyExtractor={i => String(i)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(first, Math.max(0, total - 1))}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          initialNumToRender={2}
          windowSize={3}
          onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <View style={[styles.slide, { width }]}>
              <View style={styles.sheet}><MagazinePageView html={m.previewHtml([item])} width={pageW} /></View>
            </View>
          )}
        />
      )}

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        <AnimatedPressable style={styles.round} onPress={() => router.back()} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name={BACK_ICON} size={24} color={Colors.textPrimary} />
        </AnimatedPressable>
        <TouchableOpacity style={styles.arrow} onPress={() => go(index - 1)} disabled={index === 0} accessibilityLabel="Page précédente">
          <Ionicons name="chevron-back" size={22} color={index === 0 ? Colors.textTertiary : Colors.textPrimary} />
        </TouchableOpacity>
        <AnimatedPressable
          style={styles.edit}
          onPress={() => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId, page: String(index) } })}
          accessibilityRole="button"
        >
          <Ionicons name="brush-outline" size={18} color={Colors.textInverted} />
          <Text style={styles.editText}>Modifier cette page</Text>
        </AnimatedPressable>
        <TouchableOpacity style={styles.arrow} onPress={() => go(index + 1)} disabled={index >= total - 1} accessibilityLabel="Page suivante">
          <Ionicons name="chevron-forward" size={22} color={index >= total - 1 ? Colors.textTertiary : Colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surfaceAlt },
  head: { height: HEAD, paddingHorizontal: Spacing.md2, justifyContent: 'center', gap: Spacing.xs },
  title: { ...Typography.displayValue, color: Colors.textPrimary },
  sub: { ...Typography.body, color: Colors.textMuted },
  loader: { flex: 1 },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: Radii.sm / 4, overflow: 'hidden', ...Shadows.card },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.md, paddingHorizontal: Spacing.md2 },
  round: { width: ROUND, height: ROUND, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: ROUND * 0.75, height: ROUND, alignItems: 'center', justifyContent: 'center' },
  edit: { flex: 1, height: ROUND, flexDirection: 'row', gap: Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  editText: { ...Typography.button, color: Colors.textInverted },
});
