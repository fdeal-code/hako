// HAKO — Case de la grille de l'album (maquette « Album · Grille »)
// Photo aux coins arrondis, pastille de likes en bas à gauche (cœur plein
// braise si je l'aime) et épingle en haut à droite si elle est épinglée dans
// le magazine. Toucher la pastille aime la photo sans ouvrir la visionneuse.

import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { TripPhoto } from '@/types/pastTrip';

interface PhotoCellProps {
  photo: TripPhoto;
  size: number;
  me: string | null;
  onOpen: () => void;
  onLike: () => void;
}

export function PhotoCell({ photo, size, me, onOpen, onLike }: PhotoCellProps) {
  const liked = !!me && photo.likes.includes(me);
  return (
    <TouchableOpacity onPress={onOpen} activeOpacity={0.85} style={[styles.cell, { width: size, height: size }]} accessibilityRole="imagebutton" accessibilityLabel="Ouvrir la photo">
      <Image source={{ uri: photo.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {photo.pinned && (
        <View style={styles.pin} accessibilityLabel="Épinglée dans le magazine">
          <Ionicons name="bookmark" size={11} color={Colors.textInverted} />
        </View>
      )}
      <TouchableOpacity style={styles.likes} onPress={onLike} hitSlop={Spacing.sm} accessibilityRole="button" accessibilityLabel={liked ? 'Retirer mon cœur' : 'J’aime'}>
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={11} color={liked ? Colors.accent : Colors.textPrimary} />
        <Text style={styles.count}>{photo.likes.length}</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cell: { borderRadius: Radii.sm, overflow: 'hidden', backgroundColor: Colors.line },
  likes: {
    position: 'absolute', left: Spacing.sm, bottom: Spacing.sm,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.background,
  },
  count: { ...Typography.bodySmall, color: Colors.textPrimary },
  pin: {
    position: 'absolute', right: Spacing.sm, top: Spacing.sm,
    padding: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.accent,
  },
});
