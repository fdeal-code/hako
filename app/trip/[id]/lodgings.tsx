// HAKO — Logements : comparer et décider ensemble, étape par étape
// Pour chaque étape : les logements proposés côte à côte (photos, prix par
// personne, note), « Mon choix » (un seul par personne), et le choix du
// groupe à la majorité. Discuter ouvre les commentaires de l'envie ; une fois
// choisi, « J'ai réservé » crée le check-in au planning et la dépense.
// Paramètre stop : l'étape à ouvrir.

import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { CreateTripHeader, StepActions, StepTitle, createCardStyles, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { LodgingOptionCard } from '@/components/lodging/LodgingOptionCard';
import { FilterButton } from '@/components/ui/FilterButton';
import { useLodgingBoard } from '@/hooks/useLodgingBoard';
import { openLodgingListing, openPartner } from '@/services/partnerService';
import { partnerLinks } from '@/utils/affiliateLinks';
import { lodgingPerNight } from '@/utils/tripBudget';

const ICON = 40;
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`;
}

export default function LodgingsScreen() {
  const { id, stop: stopParam } = useLocalSearchParams<{ id: string; stop?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const b = useLodgingBoard(tripId, stopParam ?? null);
  const board = b.board;
  const stop = b.stop;
  const needed = Math.floor(b.memberCount / 2) + 1;
  const budgetNight = b.budgetPerPerson ? lodgingPerNight(b.budgetPerPerson, b.tripNights) : null;

  const searches = stop ? partnerLinks('lodging', {
    city: stop.place_name, checkin: stop.start_date, checkout: stop.end_date,
    travelers: b.memberCount, maxPerNightPerPerson: budgetNight,
  }) : [];

  const propose = () => router.push({ pathname: '/trip/[id]/lodging-new', params: stop ? { id: tripId, stop: stop.id } : { id: tripId } });
  const openWish = (wishId: string, comments = false) => router.push({
    pathname: '/trip/[id]/option',
    params: comments ? { id: tripId, wish: wishId, focus: 'comments' } : { id: tripId, wish: wishId },
  });
  const chosen = board?.candidates.find(c => c.id === board.chosenId) ?? null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Logements" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <StepTitle title="Où dort-on ?" subtitle="Proposez des logements, chacun choisit son préféré : la majorité l’emporte." />

        {/* Étapes */}
        {b.stops.length > 1 && (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stops} style={styles.stopsScroll}>
            {b.stops.map(s => {
              const st = b.byStop.get(s.id);
              const suffix = st?.status === 'booked' ? ' · réservé' : st?.status === 'chosen' ? ' · choisi' : st && st.candidates.length > 0 ? ` · ${st.candidates.length}` : ' · à trouver';
              return <FilterButton key={s.id} label={`${s.place_name}${suffix}`} active={stop?.id === s.id} onPress={() => b.setStopId(s.id)} />;
            })}
          </ScrollView>
        )}

        {stop && (
          <Text style={styles.stopInfo}>
            {stop.place_name} · du {shortDay(stop.start_date)} au {shortDay(stop.end_date)} · {b.nights} nuit{b.nights > 1 ? 's' : ''} · {b.memberCount} voyageur{b.memberCount > 1 ? 's' : ''}
            {budgetNight ? ` · budget ≈ ${budgetNight} €/pers./nuit` : ''}
          </Text>
        )}

        {/* Où en est la décision */}
        {board && board.status !== 'none' && (
          <Animated.View entering={FadeIn} style={[styles.decision, board.status === 'debate' ? styles.decisionDebate : styles.decisionDone]}>
            <Ionicons
              name={board.status === 'booked' ? 'checkmark-done' : board.status === 'chosen' ? 'trophy' : 'people-outline'}
              size={20}
              color={board.status === 'debate' ? Colors.textPrimary : Colors.white}
            />
            <View style={styles.flex}>
              <Text style={[styles.decisionTitle, board.status !== 'debate' && styles.onDark]}>
                {board.status === 'booked' ? `Réservé : ${chosen?.title ?? ''}`
                  : board.status === 'chosen' ? `Choisi par le groupe : ${chosen?.title ?? ''}`
                    : board.myPickId ? 'Ton choix est fait' : 'Choisis ton préféré'}
              </Text>
              <Text style={[styles.decisionSub, board.status !== 'debate' && styles.onDarkMuted]}>
                {board.status === 'booked' ? 'Le check-in est au planning.'
                  : board.status === 'chosen' ? 'Il ne reste plus qu’à réserver.'
                    : `Il faut ${needed} voix sur ${b.memberCount} pour décider.`}
              </Text>
            </View>
            {board.status === 'chosen' && chosen && (
              <TouchableOpacity style={styles.bookBtn} onPress={() => openWish(chosen.id)} activeOpacity={0.85}>
                <Text style={styles.bookText}>Réserver</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        )}

        {/* Les options */}
        {board?.candidates.map((o, i) => (
          <LodgingOptionCard
            key={o.id}
            option={o}
            index={i}
            nights={b.nights}
            pickers={(board.picks[o.id] ?? []).map(uid => b.member(uid)).filter((m): m is NonNullable<typeof m> => m !== null)}
            proposer={b.member(o.added_by)}
            memberCount={b.memberCount}
            isMine={board.myPickId === o.id}
            isChosen={board.chosenId === o.id}
            someoneElseChosen={!!board.chosenId && board.chosenId !== o.id}
            busy={b.busyId === o.id}
            me={b.me}
            onPick={() => { void b.pick(o); }}
            onDiscuss={() => openWish(o.id, true)}
            onOpen={() => openWish(o.id)}
            onOpenListing={() => {
              if (o.link_url && stop) openLodgingListing(o.link_url, tripId, 'lodging_board', { checkin: stop.start_date, checkout: stop.end_date, guests: b.memberCount });
            }}
          />
        ))}

        {/* Chercher des idées (toujours dispo, en avant quand il n'y a rien) */}
        {stop && (
          <View style={[styles.searchBlock, board?.status === 'none' && styles.searchBlockEmpty]}>
            <Text style={styles.searchTitle}>
              {board?.status === 'none' ? `Rien de proposé à ${stop.place_name} pour l’instant` : 'Chercher d’autres options'}
            </Text>
            <Text style={styles.searchSub}>Dates et voyageurs déjà remplis. Copie le lien d’une annonce, puis « Proposer un logement ».</Text>
            {searches.map(link => (
              <TouchableOpacity
                key={link.id}
                style={[createCardStyles.whiteCard, styles.search]}
                onPress={() => openPartner(link.url, link.id, 'lodging_board', tripId)}
                activeOpacity={0.85}
                accessibilityRole="link"
              >
                <View style={styles.icon}><Ionicons name={link.icon} size={20} color={Colors.textInk} /></View>
                <View style={styles.flex}>
                  <Text style={styles.searchName}>{link.name}</Text>
                  <Text style={styles.searchSub}>{link.tagline}</Text>
                </View>
                <Ionicons name="open-outline" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {b.error ? <Text style={styles.error}>{b.error}</Text> : null}
        {!stop && !b.loading && <Text style={styles.searchSub}>Ajoute d’abord les étapes du voyage (Itinéraire).</Text>}
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={propose}
        label="Proposer un logement"
        icon="add"
        variant="accent"
        disabled={!stop}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.xl, paddingBottom: Spacing.xl, gap: Spacing.md },
  stopsScroll: { marginHorizontal: -Spacing.md2 },
  stops: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
  stopInfo: { ...Typography.bodySmall, color: Colors.textMuted },
  decision: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.md, borderRadius: Radii.lg },
  decisionDebate: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderDark },
  decisionDone: { backgroundColor: Colors.primary, ...Shadows.md },
  decisionTitle: { ...Typography.rowTitle, color: Colors.textInk },
  decisionSub: { ...Typography.bodySmall, color: Colors.textMuted },
  onDark: { color: Colors.white },
  onDarkMuted: { color: Colors.textOnDark },
  bookBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.accent },
  bookText: { ...Typography.chip, color: Colors.white },
  searchBlock: { gap: Spacing.sm, marginTop: Spacing.sm },
  searchBlockEmpty: { padding: Spacing.md, borderRadius: Radii.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.accent },
  searchTitle: { ...Typography.cardTitle, color: Colors.textInk },
  searchSub: { ...Typography.bodySmall, color: Colors.textMuted },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2 },
  icon: { width: ICON, height: ICON, borderRadius: Radii.full, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  searchName: { ...Typography.rowTitle, color: Colors.textInk },
  error: { ...Typography.body, color: Colors.negative },
});
