// HAKO — Bande « Vol trouvé dans ton calendrier » (tableau de bord)
// Même gabarit que la bande Préparatifs, en braise : toucher → l'import
// s'ouvre sur les vols du calendrier ; la croix écarte la proposition.

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { PREP_STRIP_HEIGHT } from '@/components/preparation/PrepParts';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { CalendarFlight } from '@/types/bookingImport';
import { flightLine } from '@/utils/calendarFlights';

export const CALENDAR_STRIP_HEIGHT = PREP_STRIP_HEIGHT;
const ICON = 36;

export function CalendarFlightStrip({ tripId, flights, onDismiss }: { tripId: string; flights: readonly CalendarFlight[]; onDismiss: () => void }) {
  const first = flights[0];
  if (!first) return null;
  const many = flights.length > 1;
  const open = () => router.push({ pathname: '/trip/[id]/import', params: { id: tripId, from: 'calendar' } });

  return (
    <Animated.View entering={FadeInDown} exiting={FadeOut}>
      <AnimatedPressable style={styles.strip} onPress={open} accessibilityRole="button" accessibilityLabel="Ajouter les vols trouvés dans ton calendrier">
        <View style={styles.icon}><Ionicons name="airplane" size={18} color={Colors.accent} /></View>
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>{many ? `${flights.length} VOLS DANS TON CALENDRIER` : 'VOL DANS TON CALENDRIER'}</Text>
          <Text style={styles.sub} numberOfLines={1}>{many ? flights.map(f => f.booking.from_place && f.booking.to_place ? `${f.booking.from_place} → ${f.booking.to_place}` : f.booking.title).join(' · ') : flightLine(first.booking)}</Text>
        </View>
        <View style={styles.add}><Text style={styles.addText}>Ajouter</Text></View>
        <TouchableOpacity onPress={onDismiss} hitSlop={Spacing.sm} accessibilityRole="button" accessibilityLabel="Ignorer">
          <Ionicons name="close" size={18} color={Colors.white} />
        </TouchableOpacity>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: {
    height: CALENDAR_STRIP_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2,
    paddingHorizontal: Spacing.sm2, borderRadius: Radii.pill, backgroundColor: Colors.accent, ...Shadows.md,
  },
  flex: { flex: 1 },
  icon: { width: ICON, height: ICON, borderRadius: Radii.full, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.displayLabel, color: Colors.white },
  sub: { ...Typography.bodySmall, color: Colors.white },
  add: { paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 2, borderRadius: Radii.full, backgroundColor: Colors.background },
  addText: { ...Typography.chip, color: Colors.textPrimary },
});
