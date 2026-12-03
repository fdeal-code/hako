// HAKO — Ligne de l'éditeur des pages (maquette « Magazine · Éditeur des pages »)
// Numéro, vignette, nom et style de la page (« Style Photo · changer »),
// puis monter / descendre / supprimer. Les pages ajoutées pour l'impression
// et la quatrième de couverture sont grisées, sans actions.

import { ComponentProps } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MagazinePage } from '@/types/magazine';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const THUMB_W = 56;
const THUMB_H = 79; // A4
const ACTION = 32;

const KIND_ICON: Partial<Record<MagazinePage['kind'], IoniconName>> = {
  cover: 'book-outline', toc: 'list-outline', opening: 'flag-outline', story: 'reader-outline', text: 'create-outline',
  quotes: 'chatbubble-ellipses-outline', awards: 'trophy-outline', crew: 'people-outline', stats: 'stats-chart-outline',
  map: 'map-outline', budget: 'wallet-outline', lodging: 'bed-outline', notes: 'document-text-outline', back: 'bookmark-outline',
};

function firstPhoto(page: MagazinePage): string | null {
  if ('photo' in page && page.photo) return page.photo.url;
  if ('photos' in page && page.photos[0]) return page.photos[0].url;
  if (page.kind === 'lodging') return page.lodging.photo;
  return null;
}

interface PageRowProps {
  number: number;
  page: MagazinePage;
  title: string;
  detail: string;
  /** « changer » / « modifier » à côté du détail */
  action?: { label: string; onPress: () => void } | null;
  locked?: boolean;
  canUp?: boolean;
  canDown?: boolean;
  onUp?: () => void;
  onDown?: () => void;
  onRemove?: () => void;
}

export function PageRow(p: PageRowProps) {
  const photo = firstPhoto(p.page);
  const dark = p.page.kind === 'back' || (p.page.kind === 'cover' && p.page.style === 'typo');
  const accent = p.page.kind === 'quotes';
  return (
    <View style={[styles.row, p.locked && styles.locked]}>
      <Text style={styles.num}>{String(p.number).padStart(2, '0')}</Text>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty, dark && styles.thumbDark, accent && styles.thumbAccent]}>
          <Ionicons name={KIND_ICON[p.page.kind] ?? 'image-outline'} size={20} color={dark || accent ? Colors.textInverted : Colors.textMuted} />
        </View>
      )}
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={1}>{p.title}</Text>
        <Text style={styles.detail} numberOfLines={1}>
          {p.detail}
          {p.action ? <Text style={styles.link} onPress={p.action.onPress}>{` · ${p.action.label}`}</Text> : null}
        </Text>
      </View>
      {!p.locked && (
        <View style={styles.actions}>
          {p.onUp && (
            <TouchableOpacity style={styles.action} onPress={p.onUp} disabled={!p.canUp} hitSlop={4} accessibilityLabel="Monter la page">
              <Ionicons name="chevron-up" size={18} color={p.canUp ? Colors.textPrimary : Colors.textTertiary} />
            </TouchableOpacity>
          )}
          {p.onDown && (
            <TouchableOpacity style={styles.action} onPress={p.onDown} disabled={!p.canDown} hitSlop={4} accessibilityLabel="Descendre la page">
              <Ionicons name="chevron-down" size={18} color={p.canDown ? Colors.textPrimary : Colors.textTertiary} />
            </TouchableOpacity>
          )}
          {p.onRemove && (
            <TouchableOpacity style={styles.action} onPress={p.onRemove} hitSlop={4} accessibilityLabel="Supprimer la page">
              <Ionicons name="trash-outline" size={16} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2,
    borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card,
  },
  locked: { opacity: 0.55 },
  num: { ...Typography.chip, color: Colors.textTertiary, width: Spacing.lg },
  thumb: { width: THUMB_W, height: THUMB_H, borderRadius: Radii.sm / 4, backgroundColor: Colors.line },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.line },
  thumbDark: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  thumbAccent: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  title: { ...Typography.cardTitle, color: Colors.textPrimary },
  detail: { ...Typography.body, color: Colors.textMuted },
  link: { color: Colors.accent },
  actions: { flexDirection: 'row', alignItems: 'center' },
  action: { width: ACTION, height: ACTION, alignItems: 'center', justifyContent: 'center' },
});
