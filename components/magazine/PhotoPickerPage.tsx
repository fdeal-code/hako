// HAKO — Éditeur de page · choisir une photo (page plein écran blanche)
// En haut, les emplacements photo de la page (on choisit lequel changer) ;
// en dessous, toutes les photos de l'album : en toucher une la met à
// l'emplacement choisi et revient à la page.

import { FlatList, Image, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { BACK_ICON } from '@/components/ui/NavButton';
import { MagazinePhoto } from '@/types/magazine';

const COLUMNS = 3;
const ROUND = 48;
const SLOT_W = 44;
const SLOT_H = 58;
const CHECK = 22;

interface PhotoPickerPageProps {
  photos: readonly MagazinePhoto[];
  slots: { photo: MagazinePhoto | null; url: string | null }[];
  slot: number;
  onSlot: (slot: number) => void;
  onPick: (photoId: string) => void;
  onClose: () => void;
}

export function PhotoPickerPage({ photos, slots, slot, onSlot, onPick, onClose }: PhotoPickerPageProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tile = (width - Spacing.md2 * 2 - Spacing.xs * (COLUMNS - 1)) / COLUMNS;
  const current = slots[slot]?.photo?.id ?? null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <AnimatedPressable style={[styles.round, styles.back]} onPress={onClose} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name={BACK_ICON} size={22} color={Colors.textPrimary} />
        </AnimatedPressable>
        <Text style={styles.title}>Choisir une photo</Text>
        <View style={styles.round} />
      </View>

      {slots.length > 1 && (
        <View style={styles.slotsBlock}>
          <Text style={styles.label}>Emplacement {slot + 1} sur {slots.length}</Text>
          <View style={styles.slots}>
            {slots.map((sl, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => onSlot(i)}
                style={[styles.slot, i === slot && styles.slotOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: i === slot }}
                accessibilityLabel={`Emplacement ${i + 1}`}
              >
                {sl.url ? <Image source={{ uri: sl.url }} style={styles.fill} /> : <Ionicons name="image-outline" size={16} color={Colors.textTertiary} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {photos.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="images-outline" size={32} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Pas encore de photo dans l’album du voyage.</Text>
        </View>
      ) : (
        <FlatList
          data={photos as MagazinePhoto[]}
          keyExtractor={p => p.id}
          numColumns={COLUMNS}
          columnWrapperStyle={styles.row}
          contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + Spacing.lg }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => onPick(item.id)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Choisir cette photo">
              <Image source={{ uri: item.url }} style={[styles.tile, { width: tile, height: tile }, item.id === current && styles.tileOn]} />
              {item.id === current && (
                <View style={styles.check}><Ionicons name="checkmark" size={14} color={Colors.textInverted} /></View>
              )}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: Colors.surface },
  head: { height: ROUND + Spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md2 },
  round: {
    width: ROUND, height: ROUND, borderRadius: Radii.full, alignItems: 'center', justifyContent: 'center',
  },
  back: { borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.background, ...Shadows.card },
  title: { ...Typography.cardTitle, color: Colors.textPrimary },
  slotsBlock: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.sm, paddingBottom: Spacing.md, gap: Spacing.sm },
  label: { ...Typography.chip, color: Colors.textMuted },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  slot: {
    width: SLOT_W, height: SLOT_H, borderRadius: Radii.sm / 4, overflow: 'hidden', backgroundColor: Colors.line,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.surface,
  },
  slotOn: { borderColor: Colors.accent },
  fill: { width: '100%', height: '100%' },
  grid: { paddingHorizontal: Spacing.md2, gap: Spacing.xs },
  row: { gap: Spacing.xs },
  tile: { borderRadius: Radii.sm / 4, backgroundColor: Colors.line },
  tileOn: { borderWidth: 3, borderColor: Colors.accent },
  check: {
    position: 'absolute', top: Spacing.xs, right: Spacing.xs, width: CHECK, height: CHECK, borderRadius: Radii.full,
    backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl },
  emptyText: { ...Typography.body, color: Colors.textMuted, textAlign: 'center' },
});
