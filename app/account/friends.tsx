// HAKO — Tes amis (page plein écran, « Gérer » du profil)
// Demandes reçues (vers la boîte de réception), la liste des amis — toucher
// un ami ouvre son profil (on peut l'y retirer) — et « Ajouter un ami ».

import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { BackBar, CreateTripHeader, createCardStyles, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { useProfile } from '@/hooks/useProfile';

const AVATAR = 44;
const BADGE = 36;

export default function FriendsScreen() {
  const insets = useSafeAreaInsets();
  const p = useProfile();
  const pending = p.stats?.pendingRequests ?? 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title={p.friends ? `Tes amis · ${p.friends.length}` : 'Tes amis'} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        {pending > 0 && (
          <TouchableOpacity style={styles.requests} onPress={() => router.push('/notifications')} activeOpacity={0.85}>
            <View style={styles.requestsBadge}><Text style={styles.requestsCount}>{pending}</Text></View>
            <Text style={styles.requestsText}>{pending > 1 ? `${pending} demandes d’ami en attente` : '1 demande d’ami en attente'}</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.white} />
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[createCardStyles.whiteCard, styles.add]} onPress={() => router.push('/account/add-friend')} activeOpacity={0.85}>
          <View style={styles.addIcon}><Ionicons name="person-add-outline" size={18} color={Colors.accent} /></View>
          <Text style={[styles.rowTitle, styles.flex]}>Ajouter un ami</Text>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </TouchableOpacity>

        <View style={[createCardStyles.whiteCard, styles.list]}>
          {p.friends === null ? (
            <ActivityIndicator color={Colors.primary} style={styles.loader} />
          ) : p.friends.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={28} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>Pas encore d’amis ici</Text>
              <Text style={styles.emptyText}>Ajoute tes potes pour les inviter en un tap à tes prochains voyages.</Text>
            </View>
          ) : p.friends.map((f, i) => (
            <TouchableOpacity key={f.id} style={[styles.friend, i > 0 && styles.rowBorder]} onPress={() => router.push({ pathname: '/user/[id]', params: { id: f.id } })} activeOpacity={0.85}>
              <MemberAvatar member={f} size={AVATAR} />
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>{f.nickname ?? 'Voyageur'}</Text>
                {f.email ? <Text style={styles.rowSub} numberOfLines={1}>{f.email}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
        {p.error ? <Text style={styles.errorText}>{p.error}</Text> : null}
      </ScrollView>
      <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, gap: Spacing.sm2 },
  requests: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2,
    borderRadius: Radii.lg, backgroundColor: Colors.accent, ...Shadows.md,
  },
  requestsBadge: { minWidth: BADGE, height: BADGE, borderRadius: Radii.full, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  requestsCount: { ...Typography.rowTitle, color: Colors.accent },
  requestsText: { flex: 1, ...Typography.rowTitle, color: Colors.white },
  add: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2 + 2 },
  addIcon: { width: BADGE, height: BADGE, borderRadius: Radii.full, backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: Spacing.md },
  loader: { paddingVertical: Spacing.lg },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  friend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingVertical: Spacing.sm2 },
  rowTitle: { ...Typography.rowTitle, color: Colors.textInk },
  rowSub: { ...Typography.bodySmall, color: Colors.textMuted },
  empty: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.lg },
  emptyTitle: { ...Typography.cardTitle, color: Colors.textInk },
  emptyText: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
  errorText: { ...Typography.bodySmall, color: Colors.negative },
});
