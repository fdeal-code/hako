// HAKO — Activités : comparer et décider ensemble, étape par étape
// Même principe que les logements, mais on peut en faire plusieurs : pour
// chaque activité proposée (photos, prix pour le groupe et par personne,
// durée, note), chacun dit « Partant » ou « Bof » et la majorité valide.
// Discuter ouvre les commentaires de l'envie ; « Billets » ouvre l'activité
// aux dates de l'étape. Paramètre stop : l'étape à ouvrir.

import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { CreateTripHeader, StepActions, StepTitle, createCardStyles, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { ActivityOptionCard } from '@/components/options/ActivityOptionCard';
import { FilterButton } from '@/components/ui/FilterButton';
import { useActivityBoard } from '@/hooks/useActivityBoard';
import { openActivityListing, openPartner } from '@/services/partnerService';
import { partnerLinks } from '@/utils/affiliateLinks';

const ICON = 40;
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`;
}

export default function ActivitiesScreen() {
  const { id, stop: stopParam } = useLocalSearchParams<{ id: string; stop?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const a = useActivityBoard(tripId, stopParam ?? null);
  const stop = a.stop;
  const board = a.board;
  const needed = Math.floor(a.memberCount / 2) + 1;
  // Recherche chez les partenaires : l'étape choisie, sinon la première
  const searchStop = stop ?? a.stops[0] ?? null;
  const searches = searchStop ? partnerLinks('activities', {
    city: searchStop.place_name, checkin: searchStop.start_date, checkout: searchStop.end_date, travelers: a.memberCount,
  }) : [];

  const propose = () => router.push({ pathname: '/trip/[id]/activity-new', params: stop ? { id: tripId, stop: stop.id } : { id: tripId } });
  const openWish = (wishId: string, comments = false) => router.push({
    pathname: '/trip/[id]/option',
    params: comments ? { id: tripId, wish: wishId, focus: 'comments' } : { id: tripId, wish: wishId },
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Activités" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <StepTitle title="On fait quoi ?" subtitle="Proposez des activités, chacun dit s’il est partant : la majorité valide." />

        {/* Étapes */}
        {a.stops.length > 1 && (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stops} style={styles.stopsScroll}>
            <FilterButton label="Tout le voyage" active={!stop} onPress={() => a.setStopId(null)} />
            {a.stops.map(s => {
              const count = a.countByStop.get(s.id) ?? 0;
              return <FilterButton key={s.id} label={count > 0 ? `${s.place_name} · ${count}` : s.place_name} active={stop?.id === s.id} onPress={() => a.setStopId(s.id)} />;
            })}
          </ScrollView>
        )}

        {stop && (
          <Text style={styles.stopInfo}>
            {stop.place_name} · du {shortDay(stop.start_date)} au {shortDay(stop.end_date)} · {a.memberCount} voyageur{a.memberCount > 1 ? 's' : ''}
          </Text>
        )}

        {/* Où en est le groupe */}
        {board.options.length > 0 && (
          <Animated.View entering={FadeIn} style={[styles.decision, board.toVote === 0 && styles.decisionDone]}>
            <Ionicons name={board.toVote === 0 ? 'checkmark-circle' : 'people-outline'} size={20} color={board.toVote === 0 ? Colors.white : Colors.textPrimary} />
            <View style={styles.flex}>
              <Text style={[styles.decisionTitle, board.toVote === 0 && styles.onDark]}>
                {board.toVote > 0 ? `${board.toVote} activité${board.toVote > 1 ? 's' : ''} à voter pour toi` : 'Tu as donné ton avis partout'}
              </Text>
              <Text style={[styles.decisionSub, board.toVote === 0 && styles.onDarkMuted]}>
                {board.validated > 0 ? `${board.validated} validée${board.validated > 1 ? 's' : ''} par le groupe · ` : ''}Il faut {needed} partants sur {a.memberCount} pour valider.
              </Text>
            </View>
          </Animated.View>
        )}

        {/* Les activités */}
        {board.options.map((o, i) => {
          const oStop = a.stopOf(o.stop_id);
          return (
            <ActivityOptionCard
              key={o.id}
              option={o}
              index={i}
              going={(board.going[o.id] ?? []).map(uid => a.member(uid)).filter((m): m is NonNullable<typeof m> => m !== null)}
              notGoingCount={board.notGoing[o.id]?.length ?? 0}
              proposer={a.member(o.added_by)}
              memberCount={a.memberCount}
              myVote={board.myVotes[o.id] ?? null}
              stopName={!stop && a.stops.length > 1 ? oStop?.place_name ?? null : null}
              busy={a.busyId === o.id}
              me={a.me}
              onVote={vote => { void a.vote(o, vote); }}
              onDiscuss={() => openWish(o.id, true)}
              onOpen={() => openWish(o.id)}
              onOpenListing={() => {
                if (o.link_url) openActivityListing(o.link_url, tripId, 'activity_board', oStop ? { from: oStop.start_date, to: oStop.end_date } : null);
              }}
            />
          );
        })}

        {/* Chercher des idées (toujours dispo, en avant quand il n'y a rien) */}
        {searchStop && (
          <View style={[styles.searchBlock, board.options.length === 0 && styles.searchBlockEmpty]}>
            <Text style={styles.searchTitle}>
              {board.options.length === 0 ? `Rien de proposé${stop ? ` à ${stop.place_name}` : ''} pour l’instant` : 'Chercher d’autres idées'}
            </Text>
            <Text style={styles.searchSub}>
              Activités à {searchStop.place_name}, à vos dates. Copie le lien de celle qui te plaît, puis « Proposer une activité ».
            </Text>
            {searches.map(link => (
              <TouchableOpacity
                key={link.id}
                style={[createCardStyles.whiteCard, styles.search]}
                onPress={() => openPartner(link.url, link.id, 'activity_board', tripId)}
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

        {a.error ? <Text style={styles.error}>{a.error}</Text> : null}
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={propose}
        label="Proposer une activité"
        icon="add"
        variant="accent"
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.xl, gap: Spacing.md },
  stopsScroll: { marginHorizontal: -Spacing.md2 },
  stops: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
  stopInfo: { ...Typography.bodySmall, color: Colors.textMuted },
  decision: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.md, borderRadius: Radii.lg,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.borderDark,
  },
  decisionDone: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  decisionTitle: { ...Typography.rowTitle, color: Colors.textInk },
  decisionSub: { ...Typography.bodySmall, color: Colors.textMuted },
  onDark: { color: Colors.white },
  onDarkMuted: { color: Colors.textOnDark },
  searchBlock: { gap: Spacing.sm, marginTop: Spacing.sm },
  searchBlockEmpty: { padding: Spacing.md, borderRadius: Radii.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.accent },
  searchTitle: { ...Typography.cardTitle, color: Colors.textInk },
  searchSub: { ...Typography.bodySmall, color: Colors.textMuted },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2 },
  icon: { width: ICON, height: ICON, borderRadius: Radii.full, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  searchName: { ...Typography.rowTitle, color: Colors.textInk },
  error: { ...Typography.body, color: Colors.negative },
});
