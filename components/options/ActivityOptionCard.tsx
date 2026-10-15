// HAKO — Carte d'une activité proposée (page Activités)
// Photos à faire défiler, nom, plateforme, prix pour le groupe et par
// personne, durée, note, qui est partant, et les actions : Partant, Bof,
// Discuter (commentaires), Billets.

import { ActivityIndicator, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { OptionPhotos } from '@/components/options/OptionPhotos';
import { ActivityOption } from '@/types/activity';
import { LodgingMember } from '@/types/lodging';
import { ACTIVITY_SITE_LABEL, activitySite } from '@/utils/activityLinks';
import { ActivityVote } from '@/utils/activityDecision';
import { formatEuros } from '@/utils/dashboardSummary';
import { stayTotal } from '@/utils/lodgingDecision';
import { formatMinutes, formatPrice } from '@/utils/wishPriceDuration';

const AVATAR = 26;
const AVATAR_OVERLAP = -8;

interface ActivityOptionCardProps {
  option: ActivityOption;
  index: number;
  going: readonly LodgingMember[];
  notGoingCount: number;
  proposer: LodgingMember | null;
  memberCount: number;
  myVote: ActivityVote | null;
  /** Nom de l'étape, en vue « tout le voyage » */
  stopName: string | null;
  busy: boolean;
  me: string;
  onVote: (vote: ActivityVote) => void;
  onDiscuss: () => void;
  /** Ouvre la fiche complète */
  onOpen: () => void;
  onOpenListing: () => void;
}

export function ActivityOptionCard(p: ActivityOptionCardProps) {
  const o = p.option;
  const photos = (o.photos && o.photos.length > 0 ? o.photos : o.image_url ? [o.image_url] : []);
  const site = o.link_url ? activitySite(o.link_url) : 'other';
  const done = o.status === 'validated' || !!o.booked_at;
  const total = o.price_per_person ? stayTotal(o.price_per_person, p.memberCount) : null;
  const proposerName = p.proposer ? (p.proposer.id === p.me ? 'toi' : p.proposer.nickname) : 'un membre';
  const going = p.going.length;

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(p.index, Motion.maxStaggerItems) * Motion.stagger).duration(Motion.enter)}
      layout={LinearTransition}
      style={[styles.card, done && styles.cardDone]}
    >
      <Pressable onPress={p.onOpen} accessibilityRole="button" accessibilityLabel={`Voir ${o.title}`}>
        <OptionPhotos
          photos={photos}
          emptyIcon="ticket-outline"
          ribbon={done ? { icon: o.booked_at ? 'checkmark-done' : 'trophy', label: o.booked_at ? 'Réservé' : 'Validée par le groupe' } : null}
          priceLabel={o.price_per_person !== null ? (o.price_per_person === 0 ? 'Gratuit' : `${formatPrice(o.price_per_person)}/pers.`) : null}
        />
      </Pressable>

      <View style={styles.body}>
        <Pressable style={styles.titleRow} onPress={p.onOpen}>
          <Text style={styles.title} numberOfLines={2}>{o.title}</Text>
          {o.google_rating ? (
            <View style={styles.rating}><Ionicons name="star" size={12} color={Colors.accent} /><Text style={styles.ratingText}>{String(o.google_rating).replace('.', ',')}</Text></View>
          ) : null}
        </Pressable>

        {total !== null && (
          <View style={styles.totalRow}>
            <Text style={styles.totalAmount}>{formatEuros(total)}</Text>
            <Text style={styles.totalHint}>
              {[`pour le groupe (${p.memberCount} pers.)`, o.duration_minutes ? formatMinutes(o.duration_minutes) : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        )}
        <Text style={styles.meta} numberOfLines={1}>
          {[
            p.stopName,
            total === null && o.duration_minutes ? formatMinutes(o.duration_minutes) : null,
            site !== 'other' ? ACTIVITY_SITE_LABEL[site] : null,
            `proposé par ${proposerName}`,
          ].filter(Boolean).join(' · ')}
        </Text>

        {/* Qui est partant */}
        <View style={styles.pickRow}>
          <View style={styles.avatars}>
            {p.going.slice(0, 5).map((m, i) => (
              <View key={m.id} style={i > 0 && styles.overlap}><MemberAvatar member={{ avatar_url: m.avatarUrl, nickname: m.nickname }} size={AVATAR} /></View>
            ))}
          </View>
          <Text style={styles.pickText}>
            {going === 0 && p.notGoingCount === 0 ? 'Personne n’a encore voté'
              : [going > 0 ? `${going}/${p.memberCount} partant${going > 1 ? 's' : ''}` : null, p.notGoingCount > 0 ? `${p.notGoingCount} pas chaud${p.notGoingCount > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ')}
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <AnimatedPressable
            style={[styles.vote, p.myVote === 'up' && styles.voteUpOn]}
            onPress={() => p.onVote('up')}
            disabled={p.busy}
            haptic={p.myVote === 'up' ? 'light' : 'success'}
            accessibilityRole="button"
            accessibilityState={{ selected: p.myVote === 'up' }}
            accessibilityLabel="Partant"
          >
            {p.busy ? <ActivityIndicator color={p.myVote === 'up' ? Colors.white : Colors.accent} /> : (
              <>
                <Animated.View key={String(p.myVote === 'up')} entering={p.myVote === 'up' ? ZoomIn.springify() : undefined}>
                  <Ionicons name={p.myVote === 'up' ? 'thumbs-up' : 'thumbs-up-outline'} size={16} color={p.myVote === 'up' ? Colors.white : Colors.accent} />
                </Animated.View>
                <Text style={[styles.voteLabel, p.myVote === 'up' && styles.voteLabelOn]}>Partant</Text>
              </>
            )}
          </AnimatedPressable>
          <AnimatedPressable
            style={[styles.secondary, p.myVote === 'down' && styles.voteDownOn]}
            onPress={() => p.onVote('down')}
            disabled={p.busy}
            accessibilityRole="button"
            accessibilityState={{ selected: p.myVote === 'down' }}
            accessibilityLabel="Pas pour moi"
          >
            <Ionicons name={p.myVote === 'down' ? 'thumbs-down' : 'thumbs-down-outline'} size={16} color={p.myVote === 'down' ? Colors.white : Colors.textPrimary} />
            <Text style={[styles.secondaryText, p.myVote === 'down' && styles.voteLabelOn]}>Bof</Text>
          </AnimatedPressable>
          <TouchableOpacity style={styles.secondary} onPress={p.onDiscuss} activeOpacity={0.85} accessibilityLabel="Discuter">
            <Ionicons name="chatbubble-outline" size={16} color={Colors.textPrimary} />
            {o.comment_count > 0 && <Text style={styles.secondaryText}>{o.comment_count}</Text>}
          </TouchableOpacity>
          {o.link_url && (
            <TouchableOpacity style={styles.secondary} onPress={p.onOpenListing} activeOpacity={0.85} accessibilityLabel="Voir les billets">
              <Ionicons name="ticket-outline" size={16} color={Colors.textPrimary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.pill, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadows.card },
  cardDone: { borderWidth: 2, borderColor: Colors.accent },
  body: { padding: Spacing.md, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  title: { flex: 1, ...Typography.cardTitle, color: Colors.textInk },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingText: { ...Typography.chip, color: Colors.textInk },
  meta: { ...Typography.bodySmall, color: Colors.textMuted },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: Spacing.sm },
  totalAmount: { ...Typography.displayValue, color: Colors.textPrimary },
  totalHint: { ...Typography.bodySmall, color: Colors.textSecondary, flexShrink: 1 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: AVATAR_OVERLAP },
  pickText: { ...Typography.bodySmall, color: Colors.textMuted },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  vote: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs + 2,
    paddingVertical: Spacing.sm2 - 2, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.accent,
  },
  voteUpOn: { backgroundColor: Colors.accent },
  voteDownOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  voteLabel: { ...Typography.chip, color: Colors.accent },
  voteLabelOn: { color: Colors.white },
  secondary: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.sm2 - 2, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.borderDark,
  },
  secondaryText: { ...Typography.chip, color: Colors.textPrimary },
});
