// HAKO — Modèle de la bibliothèque (maquette « Magazine · Ajouter une page »)
// Une petite page schématique, le nom du modèle et, s'il est grisé, la
// raison (« 1 seule ville »).

import { ComponentProps } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { TemplateInfo } from '@/utils/magazine';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const W = 84;
const H = 119; // A4

export const TEMPLATE_ICON: Record<TemplateInfo['id'], IoniconName> = {
  'photo-full': 'image-outline', 'photo-duo': 'albums-outline', 'photo-trio': 'grid-outline', 'photo-grid6': 'apps-outline', 'photo-grid9': 'keypad-outline',
  day: 'sunny-outline', stop: 'flag-outline', lodging: 'bed-outline', text: 'create-outline',
  crew: 'people-outline', quotes: 'chatbubble-ellipses-outline', awards: 'trophy-outline',
  stats: 'stats-chart-outline', map: 'map-outline', budget: 'wallet-outline',
};

export function TemplateTile({ info, onPress }: { info: TemplateInfo; onPress: () => void }) {
  const off = info.disabledReason !== null;
  const accent = info.id === 'quotes';
  return (
    <TouchableOpacity style={[styles.tile, off && styles.off]} onPress={onPress} disabled={off} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Ajouter : ${info.label}`} accessibilityState={{ disabled: off }}>
      <View style={[styles.page, accent && styles.pageAccent]}>
        <Ionicons name={TEMPLATE_ICON[info.id]} size={26} color={accent ? Colors.textInverted : Colors.textMuted} />
      </View>
      <Text style={styles.label} numberOfLines={1}>{info.label}</Text>
      {off && <Text style={styles.reason} numberOfLines={2}>{info.disabledReason}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tile: { width: W, gap: Spacing.xs + 2 },
  off: { opacity: 0.45 },
  page: {
    width: W, height: H, borderRadius: Radii.sm / 4, backgroundColor: Colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  pageAccent: { backgroundColor: Colors.accent },
  label: { ...Typography.body, color: Colors.textPrimary },
  reason: { ...Typography.bodySmall, color: Colors.textMuted },
});
