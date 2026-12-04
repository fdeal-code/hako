// HAKO — Visionneuse de l'album (maquette « Album · Photo »)
// La photo en grand (balayage horizontal) et, en bas, un panneau crème :
// qui l'a prise (jour, lieu, heure), qui l'aime, « Épingler dans le
// magazine », puis retour et « J'aime ». On retire ses propres photos.

import { useState } from 'react';
import { FlatList, Image, Modal, StyleSheet, Switch, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { BACK_ICON } from '@/components/ui/NavButton';
import { PastMember, TripPhoto } from '@/types/pastTrip';
import { likersLabel } from '@/utils/album';

const AUTHOR = 40;
const LIKER = 30;
const LIKER_OVERLAP = -10;
const ROUND = 64;
const MAX_LIKERS = 5;

interface PhotoViewerProps {
  photos: readonly TripPhoto[];
  /** Index ouvert, null = fermé */
  index: number | null;
  members: ReadonlyMap<string, PastMember>;
  me: string | null;
  /** « Jour 3 · Plage d'Ostia · 21 h 12 » */
  caption: (photo: TripPhoto) => string;
  onClose: () => void;
  onLike: (photo: TripPhoto) => void;
  onPin: (photo: TripPhoto) => void;
  onDelete: (photo: TripPhoto) => void;
}

export function PhotoViewer({ photos, index, members, me, caption, onClose, onLike, onPin, onDelete }: PhotoViewerProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(0);
  const shown = index ?? 0;
  const photo = photos[current] ?? photos[shown];
  const author = photo ? members.get(photo.uploadedBy) : undefined;
  const liked = !!photo && !!me && photo.likes.includes(me);
  const likers = photo ? photo.likes.filter(u => u !== me).map(u => members.get(u)).filter((m): m is PastMember => !!m) : [];
  const likeLine = photo ? likersLabel(likers.map(m => m.nickname), liked) : null;

  return (
    <Modal visible={index !== null} animationType="fade" onRequestClose={onClose} onShow={() => setCurrent(shown)}>
      <View style={styles.root}>
        <FlatList keyboardShouldPersistTaps="handled"
          style={styles.flex}
          data={photos}
          keyExtractor={item => item.id}
          horizontal
          pagingEnabled
          initialScrollIndex={shown}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={e => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => <Image source={{ uri: item.photoUrl }} style={[styles.photo, { width }]} resizeMode="cover" />}
        />

        {photo && (
          <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
            {/* Qui l'a prise */}
            <View style={styles.author}>
              <MemberAvatar member={{ avatar_url: author?.avatarUrl ?? null, nickname: author?.nickname ?? '?' }} size={AUTHOR} />
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>{author ? (author.userId === me ? 'Toi' : author.nickname) : 'Membre'}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.meta} numberOfLines={1}>{caption(photo)}</Text>
                </View>
              </View>
              {photo.uploadedBy === me && (
                <TouchableOpacity onPress={() => onDelete(photo)} hitSlop={Spacing.sm} accessibilityLabel="Retirer la photo">
                  <Ionicons name="trash-outline" size={20} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Qui l'aime */}
            {likeLine && (
              <View style={styles.likers}>
                <View style={styles.avatars}>
                  {likers.slice(0, MAX_LIKERS).map((m, i) => (
                    <View key={m.userId} style={i > 0 && styles.overlap}>
                      <MemberAvatar member={{ avatar_url: m.avatarUrl, nickname: m.nickname }} size={LIKER} />
                    </View>
                  ))}
                </View>
                <Text style={styles.likersText} numberOfLines={1}>{likeLine}</Text>
              </View>
            )}

            {/* Épingler dans le magazine */}
            <View style={styles.pinCard}>
              <View style={styles.flex}>
                <Text style={styles.pinTitle}>Épingler dans le magazine</Text>
                <Text style={styles.pinSub}>Elle apparaîtra quoi qu’il arrive</Text>
              </View>
              <Switch
                value={photo.pinned}
                onValueChange={() => onPin(photo)}
                trackColor={{ true: Colors.accent, false: Colors.line }}
                thumbColor={Colors.white}
                ios_backgroundColor={Colors.line}
                accessibilityLabel="Épingler dans le magazine"
              />
            </View>

            {/* Retour · J'aime */}
            <View style={styles.actions}>
              <AnimatedPressable style={styles.round} onPress={onClose} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
                <Ionicons name={BACK_ICON} size={24} color={Colors.textPrimary} />
              </AnimatedPressable>
              <AnimatedPressable
                style={[styles.like, liked && styles.likeOn]}
                onPress={() => onLike(photo)}
                haptic={liked ? undefined : 'success'}
                accessibilityRole="button"
                accessibilityState={{ selected: liked }}
              >
                <Ionicons name={liked ? 'heart' : 'heart-outline'} size={20} color={liked ? Colors.accent : Colors.textInverted} />
                <Text style={[styles.likeText, liked && styles.likeTextOn]}>{liked ? 'Tu aimes' : 'J’aime'} · {photo.likes.length}</Text>
              </AnimatedPressable>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },
  flex: { flex: 1 },
  photo: { height: '100%' },
  panel: {
    gap: Spacing.md + 2, paddingTop: Spacing.lg, paddingHorizontal: Spacing.md2,
    marginTop: -Spacing.xl, borderTopLeftRadius: Radii.pill, borderTopRightRadius: Radii.pill, backgroundColor: Colors.background,
  },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 },
  name: { ...Typography.cardTitle, color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  meta: { flex: 1, ...Typography.body, color: Colors.textMuted },
  likers: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: LIKER_OVERLAP },
  likersText: { flex: 1, ...Typography.body, color: Colors.textPrimary },
  pinCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm2 + 2, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card,
  },
  pinTitle: { ...Typography.rowTitle, color: Colors.textPrimary },
  pinSub: { ...Typography.bodySmall, fontWeight: '400', color: Colors.textMuted },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 + 2 },
  round: {
    width: ROUND, height: ROUND, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  like: {
    flex: 1, height: ROUND, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm + 2,
    borderRadius: Radii.full, backgroundColor: Colors.accent, ...Shadows.card,
  },
  likeOn: { backgroundColor: Colors.background, borderWidth: 2, borderColor: Colors.accent },
  likeText: { ...Typography.bodyLarge, fontWeight: '600', color: Colors.textInverted },
  likeTextOn: { color: Colors.accent },
});
