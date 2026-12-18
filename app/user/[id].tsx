// HAKO — Profil d'un autre voyageur (page plein écran)
// Son passeport — seulement ce que vous avez vécu ensemble : vos voyages
// communs, leurs pays et kilomètres —, le bouton d'amitié (Ajouter en ami,
// Demande envoyée, Accepter, Amis ✓) et vos voyages ensemble en cartes photo.
// On ouvre son propre profil ? On renvoie vers l'onglet Profil.

import { useEffect } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Spacing, Typography } from '@/constants/theme';
import { BackBar, CreateTripHeader, SectionLabel, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { PassportCard } from '@/components/profile/PassportCard';
import { TripTile } from '@/components/profile/TripTile';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { FriendAction, useUserProfile } from '@/hooks/useUserProfile';
import { tripBadge } from '@/utils/passport';

const TILE_H = 128;
const TILES_VISIBLE = 2.6;

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const u = useUserProfile(id ?? '');
  const tileW = (width - Spacing.md2 - Spacing.sm2 * Math.floor(TILES_VISIBLE)) / TILES_VISIBLE;

  useEffect(() => {
    if (u.isMe) router.replace('/(tabs)/profile');
  }, [u.isMe]);

  const run = (action: FriendAction) => {
    void u.act(action).then(err => { if (err) Alert.alert('Oups', err); });
  };

  const p = u.profile;
  const first = p?.nickname.split(' ')[0] ?? '';
  const confirmRemove = () => {
    if (!p) return;
    Alert.alert(p.nickname, 'Retirer de tes amis ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => run('remove') },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Profil" />
      {!p ? (
        <View style={styles.center}>
          {u.error ? <Text style={styles.muted}>{u.error}</Text> : <ActivityIndicator color={Colors.accent} />}
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(Motion.enter)}>
            <PassportCard
              number={p.passport.number}
              name={p.nickname}
              subtitle={null}
              avatarUrl={p.avatarUrl}
              memberSince={p.passport.memberSince}
              stamps={u.stamps}
              emptyStamps={`Vos tampons communs apparaîtront ici après votre premier voyage ensemble.`}
              counts={[
                { value: p.passport.trips.length, label: p.passport.trips.length === 1 ? 'voyage ensemble' : 'voyages ensemble' },
                { value: u.stamps.length, label: 'pays' },
                { value: u.km, label: 'km' },
              ]}
            />
          </Animated.View>

          {/* Amitié */}
          <Animated.View entering={FadeIn.delay(Motion.stagger)} style={styles.friendArea}>
            {p.friend.status === 'none' && (
              <FriendButton icon="person-add" label="Ajouter en ami" accent busy={u.busy} onPress={() => run('add')} />
            )}
            {p.friend.status === 'sent' && (
              <>
                <FriendButton icon="time-outline" label="Demande envoyée" busy={u.busy} onPress={() => run('remove')} />
                <Text style={styles.hint}>{first} doit l’accepter. Touche pour annuler la demande.</Text>
              </>
            )}
            {p.friend.status === 'received' && (
              <>
                <FriendButton icon="checkmark" label={`Accepter la demande de ${first}`} accent busy={u.busy} onPress={() => run('accept')} />
                <TouchableOpacity onPress={() => run('remove')} hitSlop={Spacing.sm} disabled={u.busy}>
                  <Text style={styles.link}>Refuser</Text>
                </TouchableOpacity>
              </>
            )}
            {p.friend.status === 'friends' && (
              <FriendButton icon="people" label="Vous êtes amis" busy={u.busy} onPress={confirmRemove} />
            )}
          </Animated.View>

          {/* Voyages ensemble */}
          <View style={styles.section}>
            <SectionLabel right={u.trips.length > 0 ? String(u.trips.length) : undefined}>VOS VOYAGES ENSEMBLE</SectionLabel>
            {u.trips.length === 0 ? (
              <Text style={styles.muted}>Pas encore de voyage ensemble. Invite {first} au prochain !</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.tiles}>
                {u.trips.map(t => (
                  <TripTile
                    key={t.id}
                    trip={t}
                    badge={tripBadge(t, u.today)}
                    width={tileW}
                    height={TILE_H}
                    onPress={() => router.push({ pathname: '/trip/[id]/dashboard', params: { id: t.id } })}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </ScrollView>
      )}
      <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />
    </View>
  );
}

function FriendButton({ icon, label, accent = false, busy, onPress }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; accent?: boolean; busy: boolean; onPress: () => void;
}) {
  return (
    <AnimatedPressable
      style={[styles.button, accent && styles.buttonAccent]}
      onPress={onPress}
      disabled={busy}
      scaleTo={Motion.pressScaleSmall}
      haptic="light"
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {busy
        ? <ActivityIndicator color={accent ? Colors.white : Colors.textPrimary} />
        : <Ionicons name={icon} size={18} color={accent ? Colors.white : Colors.textPrimary} />}
      <Text style={[styles.buttonText, accent && styles.buttonTextAccent]} numberOfLines={1}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, gap: Spacing.lg },
  friendArea: { alignItems: 'center', gap: Spacing.sm },
  button: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    height: Spacing.xxl + Spacing.sm, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.surface,
  },
  buttonAccent: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  buttonText: { ...Typography.rowTitle, color: Colors.textPrimary },
  buttonTextAccent: { color: Colors.white },
  hint: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
  link: { ...Typography.chip, color: Colors.textMuted },
  section: { gap: Spacing.sm2 },
  bleed: { marginHorizontal: -Spacing.md2 },
  tiles: { gap: Spacing.sm2 - 2, paddingHorizontal: Spacing.md2 },
  muted: { ...Typography.body, color: Colors.textMuted },
});
