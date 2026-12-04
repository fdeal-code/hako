// HAKO — Grandes photos en haut de la fiche d'un logement ou d'une activité
// Plein écran, à faire défiler, compteur « 2/6 », statut en haut à gauche
// (Choix du groupe, Validée, Réservé…) et dégradé pour la nappe.

import { ComponentProps, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const HERO_HEIGHT = 380;
const GRADIENT_START = 0.55;

interface OptionHeroProps {
  photos: readonly string[];
  emptyIcon: IoniconName;
  status: { icon: IoniconName; label: string; strong: boolean } | null;
  topInset: number;
}

export function OptionHero({ photos, emptyIcon, status, topInset }: OptionHeroProps) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  return (
    <View style={styles.hero}>
      {photos.length > 0 ? (
        <ScrollView keyboardShouldPersistTaps="handled"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        >
          {photos.map(uri => <Image key={uri} source={{ uri }} style={{ width, height: HERO_HEIGHT }} resizeMode="cover" />)}
        </ScrollView>
      ) : (
        <View style={[styles.empty, { width }]}><Ionicons name={emptyIcon} size={56} color={Colors.textOnDark} /></View>
      )}
      <LinearGradient
        pointerEvents="none"
        colors={[Colors.scrimClear, Colors.scrimStrong]}
        locations={[GRADIENT_START, 1]}
        style={StyleSheet.absoluteFill}
      />
      {status && (
        <View style={[styles.status, status.strong ? styles.statusStrong : styles.statusSoft, { top: topInset + Spacing.sm }]}>
          <Ionicons name={status.icon} size={14} color={status.strong ? Colors.white : Colors.textPrimary} />
          <Text style={[styles.statusText, status.strong && styles.statusTextStrong]}>{status.label}</Text>
        </View>
      )}
      {photos.length > 1 && (
        <View style={styles.counter}>
          <Ionicons name="images-outline" size={13} color={Colors.white} />
          <Text style={styles.counterText}>{index + 1}/{photos.length}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: HERO_HEIGHT, backgroundColor: Colors.primary },
  empty: { height: HERO_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  status: {
    position: 'absolute', left: Spacing.md2, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 2, borderRadius: Radii.full,
  },
  statusStrong: { backgroundColor: Colors.accent },
  statusSoft: { backgroundColor: Colors.background },
  statusText: { ...Typography.chip, color: Colors.textPrimary },
  statusTextStrong: { color: Colors.white },
  counter: {
    position: 'absolute', right: Spacing.md2, bottom: Spacing.xl + Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.scrimStrong,
  },
  counterText: { ...Typography.chip, color: Colors.white },
});
