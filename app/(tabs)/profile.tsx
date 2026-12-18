// HAKO — Onglet Profil (maquette Figma « Profil » 943:4507)
// « Profil » + réglages (bouton rond) ; le passeport (photo, tampons des pays
// visités, voyages · pays · km · amis) ; « Tes voyages » en cartes photo
// (Tout voir → page « Tes voyages » en grandes cartes) ; « Tes amis » en ronds (+ Ajouter, Gérer).
// Réglages, gestion des amis, modifier et ajouter : pages plein écran.

import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { PassportCard } from '@/components/profile/PassportCard';
import { TripTile } from '@/components/profile/TripTile';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { floatingNavSpace } from '@/components/ui/NavButton';
import { useProfile } from '@/hooks/useProfile';
import { tripBadge } from '@/utils/passport';

const ROUND = 48;
const TILE_H = 128;
const TILES_VISIBLE = 2.6; // la carte coupée à droite invite à faire glisser
const FRIEND = 52;
const MAX_FRIENDS = 8;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const p = useProfile();
  const tileW = (width - Spacing.md2 - Spacing.sm2 * Math.floor(TILES_VISIBLE)) / TILES_VISIBLE;
  const pending = p.stats?.pendingRequests ?? 0;
  const friendsCount = p.friends?.length ?? null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: floatingNavSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Text style={styles.pageTitle}>Profil</Text>
          <AnimatedPressable style={styles.round} onPress={() => router.push('/account/settings')} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Réglages">
            <Ionicons name="options-outline" size={22} color={Colors.textPrimary} />
          </AnimatedPressable>
        </View>

        <Animated.View entering={FadeInDown.duration(400)}>
          <PassportCard
            number={p.passport?.number ?? null}
            name={p.nickname}
            subtitle={p.email}
            avatarUrl={p.avatarUrl}
            memberSince={p.passport?.memberSince ?? null}
            stamps={p.stamps}
            emptyStamps="Tes tampons de pays apparaîtront ici après ton premier voyage."
            counts={[
              { value: p.passport ? p.passport.trips.length : null, label: p.passport?.trips.length === 1 ? 'voyage' : 'voyages' },
              { value: p.passport ? p.stamps.length : null, label: 'pays' },
              { value: p.passport ? p.km : null, label: 'km' },
              { value: friendsCount, label: friendsCount === 1 ? 'ami' : 'amis' },
            ]}
            onEdit={() => router.push('/account/edit')}
          />
        </Animated.View>

        {p.error ? <Text style={styles.errorText}>{p.error}</Text> : null}

        {/* Tes voyages */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>TES VOYAGES</Text>
            {p.trips.length > 0 && (
              <TouchableOpacity onPress={() => router.push('/account/trips')} hitSlop={Spacing.sm}><Text style={styles.link}>Tout voir</Text></TouchableOpacity>
            )}
          </View>
          {p.passport && p.trips.length === 0 ? (
            <TouchableOpacity style={styles.emptyTrips} onPress={() => router.push('/trip/create')} activeOpacity={0.85}>
              <Ionicons name="airplane-outline" size={20} color={Colors.textMuted} />
              <Text style={styles.emptyText}>Pas encore de voyage. On en prépare un ?</Text>
            </TouchableOpacity>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.tiles}>
              {p.trips.map(t => (
                <TripTile
                  key={t.id}
                  trip={t}
                  badge={tripBadge(t, p.today)}
                  width={tileW}
                  height={TILE_H}
                  onPress={() => router.push({ pathname: '/trip/[id]/dashboard', params: { id: t.id } })}
                />
              ))}
            </ScrollView>
          )}
        </Animated.View>

        {/* Tes amis */}
        <Animated.View entering={FadeInDown.delay(160).duration(400)} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>TES AMIS{friendsCount ? ` · ${friendsCount}` : ''}</Text>
            <TouchableOpacity onPress={() => router.push('/account/friends')} hitSlop={Spacing.sm}>
              <Text style={styles.link}>{pending > 0 ? `${pending} demande${pending > 1 ? 's' : ''}` : 'Gérer'}</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.friends}>
            <TouchableOpacity style={styles.friend} onPress={() => router.push('/account/add-friend')} activeOpacity={0.85} accessibilityRole="button">
              <View style={styles.addFriend}><Ionicons name="add" size={22} color={Colors.accent} /></View>
              <Text style={[styles.friendName, styles.addText]}>Ajouter</Text>
            </TouchableOpacity>
            {(p.friends ?? []).slice(0, MAX_FRIENDS).map(f => (
              <TouchableOpacity key={f.id} style={styles.friend} onPress={() => router.push({ pathname: '/user/[id]', params: { id: f.id } })} activeOpacity={0.85}>
                <MemberAvatar member={f} size={FRIEND} />
                <Text style={styles.friendName} numberOfLines={1}>{(f.nickname ?? 'Voyageur').split(' ')[0]}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.sm, gap: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageTitle: { ...Typography.displayTitle, color: Colors.textPrimary },
  round: {
    width: ROUND, height: ROUND, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  section: { gap: Spacing.sm2 - 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: Spacing.lg },
  sectionTitle: { ...Typography.displayLabel, letterSpacing: 0.3, color: Colors.textPrimary },
  link: { ...Typography.chip, color: Colors.accent },
  bleed: { marginHorizontal: -Spacing.md2 },
  tiles: { gap: Spacing.sm2 - 2, paddingHorizontal: Spacing.md2 },
  emptyTrips: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md,
    borderRadius: Radii.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.textTertiary,
  },
  emptyText: { ...Typography.body, color: Colors.textMuted, flex: 1 },
  friends: { gap: Spacing.sm2 - 2, paddingHorizontal: Spacing.md2 },
  friend: { alignItems: 'center', gap: Spacing.xs, width: FRIEND },
  addFriend: {
    width: FRIEND, height: FRIEND, borderRadius: Radii.full, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.accent,
    backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  friendName: { ...Typography.caption, color: Colors.textPrimary },
  addText: { fontWeight: '600', color: Colors.accent },
  errorText: { ...Typography.bodySmall, color: Colors.negative },
});
