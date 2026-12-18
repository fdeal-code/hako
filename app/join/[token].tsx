// HAKO — Invitation reçue (lien WhatsApp) : l'écran d'acquisition clé
// Visible AVANT la création de compte, en carte d'embarquement (Figma
// 945:4513) : qui invite, le voyage, les dates, le budget, qui embarque
// déjà. « Embarquer » → connexion si besoin → voyage.
// Spec : docs/FEATURES.md → « Accueil & invitation ».

import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BoardingPass } from '@/components/invitations/BoardingPass';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useJoinInvite } from '@/hooks/useJoinInvite';

const BAND_HEIGHT = 330;
const INVITER_AVATAR = 40;
const CTA_HEIGHT = 56;
const ICON = 20;
const EMPTY_ICON = 40;

export default function JoinTripScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const insets = useSafeAreaInsets();
  const { preview, loading, joining, join, passenger, signedIn } = useJoinInvite(token);

  const embark = async () => {
    const outcome = await join();
    if (!outcome) return;
    if (outcome.kind === 'login') router.push('/(auth)/login');
    else if (outcome.kind === 'error') Alert.alert('Oups', outcome.message);
    // Nouveau membre : « Comment tu y vas ? » puis le tableau de bord ; déjà membre : tableau de bord
    else if (outcome.joined) router.replace({ pathname: '/trip/[id]/getting-there', params: { id: outcome.tripId, from: 'joined' } });
    else router.replace(`/trip/${outcome.tripId}/dashboard`);
  };

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  if (!preview || !token) {
    return (
      <View style={[styles.root, styles.center, styles.padded]}>
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="link-outline" size={EMPTY_ICON} color={Colors.textTertiary} />
        <Text style={styles.invalidTitle}>Lien expiré</Text>
        <Text style={styles.invalidSub}>Demande un nouveau lien à la personne qui t’a invité.</Text>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.secondaryText}>Retour à l’accueil</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.band} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn} style={styles.inviter}>
          <MemberAvatar member={{ nickname: preview.inviter, avatar_url: preview.inviter_avatar_url }} size={INVITER_AVATAR} />
          <View style={styles.flex}>
            <Text style={styles.inviterTitle} numberOfLines={1}>
              {preview.already_member ? 'Ton billet pour le voyage' : `${preview.inviter} t’invite à embarquer`}
            </Text>
            <Text style={styles.inviterSub}>Ton billet pour le voyage du groupe</Text>
          </View>
        </Animated.View>

        <BoardingPass preview={preview} token={token} passenger={passenger} />
      </ScrollView>

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.cta}
          onPress={() => { void embark(); }}
          disabled={joining}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {joining
            ? <ActivityIndicator color={Colors.white} />
            : (
              <>
                <Ionicons name={preview.already_member ? 'arrow-forward' : 'airplane-outline'} size={ICON} color={Colors.white} />
                <Text style={styles.ctaText}>{preview.already_member ? 'Ouvrir le voyage' : 'Embarquer'}</Text>
              </>
            )}
        </TouchableOpacity>
        {!signedIn && <Text style={styles.note}>Pas encore de compte ? Inscription en 30 secondes.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.sm2 },
  padded: { padding: Spacing.lg },
  band: {
    position: 'absolute', top: 0, left: 0, right: 0, height: BAND_HEIGHT,
    backgroundColor: Colors.accent, borderBottomLeftRadius: Radii.pill, borderBottomRightRadius: Radii.pill,
  },
  content: { paddingHorizontal: Spacing.md2, paddingBottom: Spacing.lg, gap: Spacing.md },
  inviter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 },
  inviterTitle: { ...Typography.cardTitle, fontWeight: '700', color: Colors.white },
  inviterSub: { ...Typography.bodySmall, fontWeight: '500', color: Colors.textInverted },
  actions: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.sm, gap: Spacing.sm2, alignItems: 'center' },
  cta: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    height: CTA_HEIGHT, borderRadius: Radii.full, backgroundColor: Colors.accent, ...Shadows.card,
  },
  ctaText: { ...Typography.button, color: Colors.white },
  note: { ...Typography.chip, fontWeight: '500', color: Colors.textMuted },
  invalidTitle: { ...Typography.section, color: Colors.textPrimary },
  invalidSub: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center' },
  secondaryBtn: {
    marginTop: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm2,
    borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
  },
  secondaryText: { ...Typography.filter, fontWeight: '700', color: Colors.textPrimary },
});
