// HAKO — Photos d'une option à comparer (logement, activité)
// Photos à faire défiler, ruban (« Choix du groupe », « Validée »…) et
// pastille de prix en haut, points de pagination en bas.

import { ComponentProps, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const PHOTO_HEIGHT = 190;
const GUTTER = Spacing.md2 * 2;

interface OptionPhotosProps {
  photos: readonly string[];
  /** Icône quand il n'y a aucune photo */
  emptyIcon: IoniconName;
  ribbon: { icon: IoniconName; label: string } | null;
  priceLabel: string | null;
}

export function OptionPhotos({ photos, emptyIcon, ribbon, priceLabel }: OptionPhotosProps) {
  const { width } = useWindowDimensions();
  const cardWidth = width - GUTTER;
  const [photoIndex, setPhotoIndex] = useState(0);

  return (
    <View style={styles.photoWrap}>
      {photos.length > 0 ? (
        <ScrollView keyboardShouldPersistTaps="handled"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={e => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / cardWidth))}
        >
          {photos.map(uri => <Image key={uri} source={{ uri }} style={[styles.photo, { width: cardWidth }]} resizeMode="cover" />)}
        </ScrollView>
      ) : (
        <View style={[styles.photo, styles.photoEmpty, { width: cardWidth }]}><Ionicons name={emptyIcon} size={36} color={Colors.textOnDark} /></View>
      )}
      <View style={styles.photoTop}>
        {ribbon && (
          <View style={styles.ribbon}>
            <Ionicons name={ribbon.icon} size={13} color={Colors.white} />
            <Text style={styles.ribbonText}>{ribbon.label}</Text>
          </View>
        )}
        {priceLabel !== null && (
          <View style={styles.price}><Text style={styles.priceText}>{priceLabel}</Text></View>
        )}
      </View>
      {photos.length > 1 && (
        <View style={styles.dots}>
          {photos.map((uri, i) => <View key={uri} style={[styles.dot, i === photoIndex && styles.dotOn]} />)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photoWrap: { height: PHOTO_HEIGHT, backgroundColor: Colors.line },
  photo: { height: PHOTO_HEIGHT },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  photoTop: { position: 'absolute', top: Spacing.sm2, left: Spacing.sm2, right: Spacing.sm2, flexDirection: 'row', justifyContent: 'space-between' },
  ribbon: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.accent },
  ribbonText: { ...Typography.chip, color: Colors.white },
  price: { marginLeft: 'auto', paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.background },
  priceText: { ...Typography.chip, color: Colors.textPrimary },
  dots: { position: 'absolute', bottom: Spacing.sm, alignSelf: 'center', flexDirection: 'row', gap: Spacing.xs },
  dot: { width: Spacing.xs + 2, height: Spacing.xs + 2, borderRadius: Radii.full, backgroundColor: Colors.glassLight, opacity: 0.6 },
  dotOn: { opacity: 1 },
});
