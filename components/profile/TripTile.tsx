// HAKO — Carte photo d'un voyage dans le profil (« Tes voyages »)
// Couverture en fond, dégradé encre en bas, nom et mois ; pastille braise
// « J-12 » / « En cours » pour les voyages à venir.

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { PassportTrip } from '@/types/profile';
import { monthYearLabel } from '@/utils/passport';

const TILE_RADIUS = 20;
const FADE_FROM = 0.35;

interface TripTileProps { trip: PassportTrip; badge: string | null; width: number; height: number; onPress: () => void }

export function TripTile({ trip, badge, width, height, onPress }: TripTileProps) {
  return (
    <TouchableOpacity style={[styles.tile, { width, height }]} onPress={onPress} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel={trip.name}>
      {trip.coverUrl ? <Image source={{ uri: trip.coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <LinearGradient colors={[Colors.inkFadeClear, Colors.inkFade]} locations={[FADE_FROM, 1]} style={StyleSheet.absoluteFill} />
      {badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>}
      <View style={styles.bottom}>
        <Text style={styles.name} numberOfLines={1}>{trip.name}</Text>
        <Text style={styles.date}>{monthYearLabel(trip.startDate)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: TILE_RADIUS, overflow: 'hidden', backgroundColor: Colors.primary },
  badge: {
    position: 'absolute', top: Spacing.sm + 2, left: Spacing.sm + 2, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
    borderRadius: Radii.pill, backgroundColor: Colors.accent,
  },
  badgeText: { ...Typography.ticketLabel, letterSpacing: 0, color: Colors.white },
  bottom: { position: 'absolute', left: Spacing.sm2, right: Spacing.sm2, bottom: Spacing.sm2, gap: Spacing.xs / 2 },
  name: { ...Typography.tileTitle, color: Colors.white },
  date: { ...Typography.caption, color: Colors.line },
});
