// HAKO — Ligne de l'éditeur des pages (maquette « Magazine · Éditeur des pages »)
// Numéro, vignette, nom et style de la page (« Style Photo · changer »),
// puis monter / descendre / supprimer. Les pages ajoutées pour l'impression
// et la quatrième de couverture sont grisées, sans actions. Toucher la ligne
// ouvre l'éditeur de la page (photos, textes).

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MagazinePage } from '@/types/magazine';
import { PageThumb } from './PageThumb';

const THUMB_W = 56;
const ACTION = 32;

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
  /** Toucher la ligne ouvre l'éditeur de la page */
  onPress?: () => void;
}

export function PageRow(p: PageRowProps) {
  return (
    <TouchableOpacity
      style={[styles.row, p.locked && !p.onPress && styles.locked]}
      onPress={p.onPress}
      disabled={!p.onPress}
      activeOpacity={0.8}
      accessibilityRole={p.onPress ? 'button' : undefined}
      accessibilityHint={p.onPress ? 'Modifier la page' : undefined}
    >
      <Text style={styles.num}>{String(p.number).padStart(2, '0')}</Text>
      <PageThumb page={p.page} width={THUMB_W} />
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
      {p.onPress && <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />}
    </TouchableOpacity>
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
  title: { ...Typography.cardTitle, color: Colors.textPrimary },
  detail: { ...Typography.body, color: Colors.textMuted },
  link: { color: Colors.accent },
  actions: { flexDirection: 'row', alignItems: 'center' },
  action: { width: ACTION, height: ACTION, alignItems: 'center', justifyContent: 'center' },
});
