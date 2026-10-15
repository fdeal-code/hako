// HAKO — Carte d'un logement proposé (page Logements)
// Photos à faire défiler, nom, plateforme, prix par personne (séjour et
// nuit), note, qui l'a proposé, qui l'a choisi, et les actions : Mon choix,
// Discuter (commentaires), Voir l'annonce.

import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { LodgingMember, LodgingOption } from '@/types/lodging';
import { formatEuros } from '@/utils/dashboardSummary';
import { perPersonPerNight, stayTotal } from '@/utils/lodgingDecision';
import { LODGING_SITE_LABEL, lodgingSite } from '@/utils/lodgingLinks';

const PHOTO_HEIGHT = 190;
const AVATAR = 26;
const AVATAR_OVERLAP = -8;
const GUTTER = Spacing.md2 * 2;

interface LodgingOptionCardProps {
  option: LodgingOption;
  index: number;
  nights: number;
  pickers: readonly LodgingMember[];
  proposer: LodgingMember | null;
  memberCount: number;
  isMine: boolean;
  isChosen: boolean;
  someoneElseChosen: boolean;
  busy: boolean;
  me: string;
  onPick: () => void;
  onDiscuss: () => void;
  onOpenListing: () => void;
}

export function LodgingOptionCard(p: LodgingOptionCardProps) {
  const { width } = useWindowDimensions();
  const cardWidth = width - GUTTER;
  const [photoIndex, setPhotoIndex] = useState(0);
  const o = p.option;
  const photos = (o.photos && o.photos.length > 0 ? o.photos : o.image_url ? [o.image_url] : []);
  const site = o.link_url ? lodgingSite(o.link_url) : 'other';
  const night = perPersonPerNight(o.price_per_person, p.nights);
  const total = stayTotal(o.price_per_person, p.memberCount);
  const proposerName = p.proposer ? (p.proposer.id === p.me ? 'toi' : p.proposer.nickname) : 'un membre';

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(p.index, Motion.maxStaggerItems) * Motion.stagger).duration(Motion.enter)}
      layout={LinearTransition}
      style={[styles.card, p.isChosen && styles.cardChosen, p.someoneElseChosen && styles.cardFaded]}
    >
      {/* Photos */}
      <View style={styles.photoWrap}>
        {photos.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={e => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / cardWidth))}
          >
            {photos.map(uri => <Image key={uri} source={{ uri }} style={[styles.photo, { width: cardWidth }]} resizeMode="cover" />)}
          </ScrollView>
        ) : (
          <View style={[styles.photo, styles.photoEmpty, { width: cardWidth }]}><Ionicons name="bed-outline" size={36} color={Colors.textOnDark} /></View>
        )}
        <View style={styles.photoTop}>
          {p.isChosen && (
            <View style={styles.ribbon}>
              <Ionicons name={o.booked_at ? 'checkmark-done' : 'trophy'} size={13} color={Colors.white} />
              <Text style={styles.ribbonText}>{o.booked_at ? 'Réservé' : 'Choix du groupe'}</Text>
            </View>
          )}
          {o.price_per_person !== null && (
            <View style={styles.price}><Text style={styles.priceText}>{formatEuros(o.price_per_person)}/pers.</Text></View>
          )}
        </View>
        {photos.length > 1 && (
          <View style={styles.dots}>
            {photos.map((uri, i) => <View key={uri} style={[styles.dot, i === photoIndex && styles.dotOn]} />)}
          </View>
        )}
      </View>

      {/* Infos */}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>{o.title}</Text>
          {o.google_rating ? (
            <View style={styles.rating}><Ionicons name="star" size={12} color={Colors.accent} /><Text style={styles.ratingText}>{String(o.google_rating).replace('.', ',')}</Text></View>
          ) : null}
        </View>
        {total !== null && (
          <View style={styles.totalRow}>
            <Text style={styles.totalAmount}>{formatEuros(total)}</Text>
            <Text style={styles.totalHint}>
              {[`au total pour ${p.memberCount} pers.`, p.nights > 0 ? `${p.nights} nuit${p.nights > 1 ? 's' : ''}` : null, night !== null ? `≈ ${night} €/pers./nuit` : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        )}
        <Text style={styles.meta} numberOfLines={1}>
          {[site !== 'other' ? LODGING_SITE_LABEL[site] : null, `proposé par ${proposerName}`].filter(Boolean).join(' · ')}
        </Text>

        {/* Qui l'a choisi */}
        <View style={styles.pickRow}>
          <View style={styles.avatars}>
            {p.pickers.slice(0, 5).map((m, i) => (
              <View key={m.id} style={i > 0 && styles.overlap}><MemberAvatar member={{ avatar_url: m.avatarUrl, nickname: m.nickname }} size={AVATAR} /></View>
            ))}
          </View>
          <Text style={styles.pickText}>
            {p.pickers.length === 0 ? 'Personne ne l’a encore choisi' : `${p.pickers.length}/${p.memberCount} l’ont choisi`}
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <AnimatedPressable
            style={[styles.pick, p.isMine && styles.pickOn]}
            onPress={p.onPick}
            disabled={p.busy || !!o.booked_at}
            haptic={p.isMine ? 'light' : 'success'}
            accessibilityRole="radio"
            accessibilityState={{ selected: p.isMine }}
            accessibilityLabel={p.isMine ? 'Mon choix' : 'Choisir ce logement'}
          >
            {p.busy ? <ActivityIndicator color={p.isMine ? Colors.white : Colors.accent} /> : (
              <>
                <Animated.View key={String(p.isMine)} entering={p.isMine ? ZoomIn.springify() : undefined}>
                  <Ionicons name={p.isMine ? 'heart' : 'heart-outline'} size={16} color={p.isMine ? Colors.white : Colors.accent} />
                </Animated.View>
                <Text style={[styles.pickLabel, p.isMine && styles.pickLabelOn]}>{p.isMine ? 'Mon choix' : 'Je préfère'}</Text>
              </>
            )}
          </AnimatedPressable>
          <TouchableOpacity style={styles.secondary} onPress={p.onDiscuss} activeOpacity={0.85} accessibilityLabel="Discuter">
            <Ionicons name="chatbubble-outline" size={16} color={Colors.textPrimary} />
            <Text style={styles.secondaryText}>{o.comment_count > 0 ? o.comment_count : 'Discuter'}</Text>
          </TouchableOpacity>
          {o.link_url && (
            <TouchableOpacity style={styles.secondary} onPress={p.onOpenListing} activeOpacity={0.85} accessibilityLabel="Voir l’annonce">
              <Ionicons name="open-outline" size={16} color={Colors.textPrimary} />
              <Text style={styles.secondaryText}>Annonce</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.pill, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadows.card },
  cardChosen: { borderWidth: 2, borderColor: Colors.accent },
  cardFaded: { opacity: 0.6 },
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
  pick: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs + 2,
    paddingVertical: Spacing.sm2 - 2, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.accent,
  },
  pickOn: { backgroundColor: Colors.accent },
  pickLabel: { ...Typography.chip, color: Colors.accent },
  pickLabelOn: { color: Colors.white },
  secondary: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.sm2 - 2, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.borderDark,
  },
  secondaryText: { ...Typography.chip, color: Colors.textPrimary },
});
