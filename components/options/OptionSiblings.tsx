// HAKO — « Les autres options » sur la fiche d'un logement ou d'une activité
// Petites cartes à faire défiler (photo, nom, prix pour le groupe, voix)
// pour comparer sans quitter la fiche, et « Tout comparer ».

import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { ActivityOption } from '@/types/activity';
import { formatEuros } from '@/utils/dashboardSummary';
import { stayTotal } from '@/utils/lodgingDecision';

const CARD_WIDTH = 168;
const PHOTO_HEIGHT = 104;

interface OptionSiblingsProps {
  title: string;
  options: readonly ActivityOption[];
  memberCount: number;
  isLodging: boolean;
  /** Choix du groupe (logement) */
  chosenId: string | null;
  onOpen: (id: string) => void;
  onCompare: () => void;
}

export function OptionSiblings(p: OptionSiblingsProps) {
  if (p.options.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.label}>{p.title}</Text>
        <TouchableOpacity onPress={p.onCompare} hitSlop={10}>
          <Text style={styles.action}>Tout comparer</Text>
        </TouchableOpacity>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.list}>
        {p.options.map(o => {
          const cover = o.photos?.[0] ?? o.image_url;
          const total = o.price_per_person ? stayTotal(o.price_per_person, p.memberCount) : null;
          const ups = (o.wish_votes ?? []).filter(v => v.vote === 'up').length;
          const done = p.isLodging ? o.id === p.chosenId || !!o.booked_at : o.status === 'validated' || !!o.booked_at;
          return (
            <TouchableOpacity key={o.id} style={[styles.card, done && styles.cardDone]} onPress={() => p.onOpen(o.id)} activeOpacity={0.85}>
              {cover
                ? <Image source={{ uri: cover }} style={styles.photo} />
                : <View style={[styles.photo, styles.photoEmpty]}><Ionicons name={p.isLodging ? 'bed-outline' : 'ticket-outline'} size={24} color={Colors.textOnDark} /></View>}
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={2}>{o.title}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {[total !== null ? formatEuros(total) : null, p.isLodging ? `${ups} choix` : `${ups} partant${ups > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { ...Typography.displayLabel, color: Colors.textMuted },
  action: { ...Typography.chip, color: Colors.accent },
  scroll: { marginHorizontal: -Spacing.md2 },
  list: { gap: Spacing.sm2, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.xs },
  card: { width: CARD_WIDTH, borderRadius: Radii.sm, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadows.card },
  cardDone: { borderWidth: 2, borderColor: Colors.accent },
  photo: { width: CARD_WIDTH, height: PHOTO_HEIGHT, backgroundColor: Colors.line },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  body: { padding: Spacing.sm2, gap: Spacing.xs },
  name: { ...Typography.rowTitle, color: Colors.textInk },
  meta: { ...Typography.bodySmall, color: Colors.textMuted },
});
