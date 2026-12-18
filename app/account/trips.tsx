// HAKO — Tes voyages (page plein écran, « Tout voir » du profil)
// Chaque voyage en grande carte (la même que sur l'accueil : photo, compte à
// rebours, avatars, envies à voter) : à venir et en cours d'abord, puis les
// voyages passés. Toucher une carte ouvre le tableau de bord du voyage.

import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Spacing, Typography } from '@/constants/theme';
import { BackBar, CreateTripHeader, SectionLabel, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { CardTrip, NextTripCard } from '@/components/home/NextTripCard';
import { useProfile } from '@/hooks/useProfile';
import { PassportTrip } from '@/types/profile';

function toCard(t: PassportTrip): CardTrip {
  return { id: t.id, name: t.name, destination: t.destination, cover_url: t.coverUrl ?? undefined, start_date: t.startDate, end_date: t.endDate };
}

export default function TripsScreen() {
  const insets = useSafeAreaInsets();
  const p = useProfile();
  const ahead = p.trips.filter(t => t.endDate.slice(0, 10) >= p.today);
  const past = p.trips.filter(t => t.endDate.slice(0, 10) < p.today);
  const open = (id: string) => router.push({ pathname: '/trip/[id]/dashboard', params: { id } });

  const section = (label: string, list: PassportTrip[], offset: number) => list.length > 0 && (
    <View style={styles.section}>
      <SectionLabel>{label}</SectionLabel>
      {list.map((t, i) => (
        <Animated.View
          key={t.id}
          entering={FadeInDown.delay(Math.min(i + offset, Motion.maxStaggerItems) * Motion.stagger).duration(Motion.enter).reduceMotion(ReduceMotion.System)}
        >
          <NextTripCard trip={toCard(t)} onExpand={() => open(t.id)} />
        </Animated.View>
      ))}
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title={p.passport ? `Tes voyages · ${p.trips.length}` : 'Tes voyages'} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        {!p.passport ? (
          <ActivityIndicator color={Colors.accent} style={styles.loader} />
        ) : p.trips.length === 0 ? (
          <Text style={styles.empty}>Pas encore de voyage. Crée le premier depuis l’accueil !</Text>
        ) : (
          <>
            {section('À VENIR', ahead, 0)}
            {section('PASSÉS', past, ahead.length)}
          </>
        )}
        {p.error ? <Text style={styles.errorText}>{p.error}</Text> : null}
      </ScrollView>
      <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, gap: Spacing.lg },
  section: { gap: Spacing.sm2 },
  loader: { marginTop: Spacing.xxl },
  empty: { ...Typography.body, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.xl },
  errorText: { ...Typography.bodySmall, color: Colors.negative },
});
