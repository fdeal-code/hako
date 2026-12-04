// HAKO — Fiche d'un logement ou d'une activité (page plein écran)
// Grandes photos, nom, prix pour le groupe (et par personne), étape et
// dates, où en est le groupe, les autres options de l'étape pour comparer,
// infos pratiques, discussion. La barre du bas propose l'action du moment :
//  - logement : « Je préfère celui-ci » (un seul choix par étape), puis
//    « J'ai réservé » quand le groupe l'a choisi ;
//  - activité : « Partant » / « Bof », puis « J'ai réservé » et le planning.
// Paramètres : wish (l'envie), focus=comments (ouvre sur la discussion).

import { useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, type ScrollViewInstance,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { KEYBOARD_DONE_ID } from '@/components/ui/KeyboardDone';
import { stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { OptionActionBar, BarAction, BarSecondary } from '@/components/options/OptionActionBar';
import { OptionComments } from '@/components/options/OptionComments';
import { ActivityDecision, LodgingDecision } from '@/components/options/OptionDecision';
import { OptionHero } from '@/components/options/OptionHero';
import { OptionSiblings } from '@/components/options/OptionSiblings';
import { FilterButton } from '@/components/ui/FilterButton';
import { useWishOption } from '@/hooks/useWishOption';
import { openActivityListing, openLodgingListing, openPartner } from '@/services/partnerService';
import { LodgingMember } from '@/types/lodging';
import { ACTIVITY_SITE_LABEL, activitySite, isActivityLink } from '@/utils/activityLinks';
import { formatEuros } from '@/utils/dashboardSummary';
import { parseAmount } from '@/utils/expenseForm';
import { perPersonPerNight, stayTotal } from '@/utils/lodgingDecision';
import { LODGING_SITE_LABEL, lodgingSite } from '@/utils/lodgingLinks';
import { buildWishVoteReminderUrl } from '@/utils/shareLinks';
import { DURATION_PRESETS, formatMinutes, formatPrice } from '@/utils/wishPriceDuration';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function shortDay(day: string): string {
  const [, m, d] = day.slice(0, 10).split('-').map(Number);
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`;
}

const present = (list: readonly (LodgingMember | null)[]): LodgingMember[] => list.filter((m): m is LodgingMember => m !== null);

export default function OptionScreen() {
  const { id, wish: wishParam, focus } = useLocalSearchParams<{ id: string; wish?: string; focus?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const o = useWishOption(tripId, wishParam ?? '');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focused = useRef(false);
  const [booking, setBooking] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const w = o.option;
  if (!w) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.muted}>{o.error ?? 'Chargement…'}</Text>
        <OptionActionBar bottomInset={insets.bottom} onBack={() => router.back()} secondary={null} main={null} busy={false} amount={null} />
      </View>
    );
  }

  const isLodging = o.isLodging;
  const photos = w.photos && w.photos.length > 0 ? w.photos : w.image_url ? [w.image_url] : [];
  const isBooked = !!w.booked_at;
  const isValidated = w.status === 'validated';
  const lodgingChosenId = o.lodging?.chosenId ?? null;
  const isChosen = isLodging ? lodgingChosenId === w.id : isValidated;
  const isMine = isLodging && o.lodging?.myPickId === w.id;
  const stay = o.stop ? { checkin: o.stop.start_date, checkout: o.stop.end_date, guests: o.memberCount } : null;
  const total = stayTotal(w.price_per_person, o.memberCount);
  const night = isLodging ? perPersonPerNight(w.price_per_person, o.nights) : null;
  const site = w.link_url ? (isLodging ? LODGING_SITE_LABEL[lodgingSite(w.link_url)] : ACTIVITY_SITE_LABEL[activitySite(w.link_url)]) : null;
  const siteLabel = site && site !== 'Lien' ? site : null;
  const proposer = o.member(w.added_by);
  const isAuthor = w.added_by === o.me;

  const status = isBooked ? { icon: 'checkmark-done' as const, label: 'Réservé', strong: true }
    : isChosen ? { icon: 'trophy' as const, label: isLodging ? 'Choix du groupe' : 'Validée par le groupe', strong: true }
      : { icon: 'people-outline' as const, label: isLodging ? 'Le groupe compare' : 'Le groupe vote', strong: false };

  // Logement : qui a choisi celui-ci, et qui n'a encore rien choisi pour l'étape
  const pickedSomewhere = new Set(Object.values(o.lodging?.picks ?? {}).flat());
  const lodgingWaiting = o.members.filter(m => !pickedSomewhere.has(m.id));
  const chosenElsewhere = isLodging && lodgingChosenId && lodgingChosenId !== w.id
    ? o.siblings.find(s => s.id === lodgingChosenId) ?? null : null;
  const waiting = isLodging ? lodgingWaiting : o.waiting;

  const remind = () => {
    void Linking.openURL(buildWishVoteReminderUrl(w.title, waiting.map(m => m.nickname)));
  };

  const openListing = () => {
    if (!w.link_url) return;
    if (isLodging) openLodgingListing(w.link_url, tripId, 'wish_lodging', stay);
    else if (isActivityLink(w.link_url)) openActivityListing(w.link_url, tripId, 'wish_activity', stay ? { from: stay.checkin, to: stay.checkout } : null);
    else openPartner(w.link_url, 'other', 'wish_activity', tripId);
  };

  const openMaps = () => {
    const query = w.latitude !== null && w.longitude !== null ? `${w.latitude},${w.longitude}` : w.address ?? w.title;
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  const plan = () => router.push({ pathname: '/trip/[id]/plan-add', params: { id: tripId, wishId: w.id } });
  const openOption = (wishId: string) => router.replace({ pathname: '/trip/[id]/option', params: { id: tripId, wish: wishId } });
  const compare = () => router.push({
    pathname: isLodging ? '/trip/[id]/lodgings' : '/trip/[id]/activities',
    params: w.stop_id ? { id: tripId, stop: w.stop_id } : { id: tripId },
  });

  const confirmBooking = async (raw: string | null) => {
    const amount = raw === null ? null : parseAmount(raw);
    if (raw !== null && amount === null) { Alert.alert('Montant', 'Entre le montant total payé, ou touche « Passer ».'); return; }
    const res = await o.book(amount);
    if (res.error) { Alert.alert('Oups', res.error); return; }
    setBooking(false);
    const lines = [
      res.planned && o.stop ? `Check-in ajouté au planning le ${shortDay(o.stop.start_date)}.` : null,
      res.expenseCreated && amount !== null ? `${formatEuros(amount)} partagés dans le budget.` : null,
    ].filter(Boolean).join('\n');
    if (isLodging) Alert.alert('C’est réservé !', lines || 'Le groupe voit que c’est réservé.');
    else Alert.alert('C’est réservé !', lines || 'Le groupe voit que c’est réservé.', [
      { text: 'Plus tard', style: 'cancel' },
      { text: 'Choisir le jour', onPress: plan },
    ]);
  };

  const cancelBooking = () => Alert.alert('Annuler la réservation ?', 'Le planning et la dépense restent : tu peux les modifier dans leurs écrans.', [
    { text: 'Non', style: 'cancel' },
    { text: 'Annuler', style: 'destructive', onPress: () => { void o.unbook(); } },
  ]);

  const startPrice = () => {
    // Logement : on saisit le total du séjour ; activité : le prix par personne
    const shown = isLodging ? total : w.price_per_person;
    setPriceInput(shown !== null ? String(shown).replace('.', ',') : '');
    setEditingPrice(true);
  };
  const savePrice = () => {
    const value = parseAmount(priceInput);
    const perPerson = value === null ? null : isLodging ? Math.round((value / o.memberCount) * 100) / 100 : value;
    void o.update({ price_per_person: priceInput.trim() === '' ? null : perPerson ?? w.price_per_person });
    setEditingPrice(false);
  };
  const saveNote = () => {
    void o.update({ description: noteInput.trim() || null });
    setEditingNote(false);
  };

  const confirmArchive = () => Alert.alert('Retirer cette proposition ?', 'Elle disparaît des comparaisons (archivée).', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Retirer', onPress: () => { void o.archive().then(err => { if (err) Alert.alert('Oups', err); else router.back(); }); } },
  ]);
  const confirmDelete = () => Alert.alert('Supprimer définitivement ?', undefined, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { void o.remove().then(err => { if (err) Alert.alert('Oups', err); else router.back(); }); } },
  ]);

  /* ── Barre du bas : l'action du moment ── */
  const listing: BarSecondary | null = w.link_url
    ? { icon: isLodging ? 'open-outline' : 'ticket-outline', label: isLodging ? 'Voir l’annonce' : 'Voir les billets', onPress: openListing }
    : null;
  let secondary: BarSecondary | null = listing;
  let main: BarAction | null = null;
  if (isLodging) {
    if (isBooked) {
      secondary = null;
      main = w.link_url ? { label: 'Voir l’annonce', icon: 'open-outline', variant: 'dark', onPress: openListing } : null;
    } else if (isChosen) main = { label: 'J’ai réservé', icon: 'checkmark', variant: 'accent', onPress: () => setBooking(true) };
    else main = isMine
      ? { label: 'Mon choix', icon: 'heart', variant: 'outlined', onPress: () => { void o.pick(); } }
      : { label: 'Je préfère celui-ci', icon: 'heart-outline', variant: 'accent', onPress: () => { void o.pick(); } };
  } else if (isBooked) {
    main = { label: 'Au planning', icon: 'calendar-outline', variant: 'dark', onPress: plan };
  } else if (isValidated) {
    main = { label: 'J’ai réservé', icon: 'checkmark', variant: 'accent', onPress: () => setBooking(true) };
  } else {
    secondary = { icon: o.myVote === 'down' ? 'thumbs-down' : 'thumbs-down-outline', label: 'Bof', active: o.myVote === 'down', onPress: () => { void o.vote('down'); } };
    main = o.myVote === 'up'
      ? { label: 'Tu es partant', icon: 'thumbs-up', variant: 'outlined', onPress: () => { void o.vote('up'); } }
      : { label: 'Partant !', icon: 'thumbs-up-outline', variant: 'accent', onPress: () => { void o.vote('up'); } };
  }

  const enter = (i: number) => FadeInDown.delay(i * Motion.stagger).duration(Motion.enter);

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <ScrollView keyboardDismissMode="on-drag"
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: stepActionsSpace(insets.bottom) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <OptionHero photos={photos} emptyIcon={isLodging ? 'bed-outline' : 'ticket-outline'} status={status} topInset={insets.top} />

        <View style={styles.sheet}>
          {/* Nom */}
          <Animated.View entering={enter(0)} style={styles.titleBlock}>
            <Text style={styles.kind}>{[isLodging ? 'LOGEMENT' : 'ACTIVITÉ', o.stop?.place_name.toUpperCase()].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.title}>{w.title}</Text>
            <Text style={styles.meta} numberOfLines={2}>
              {[w.google_rating ? `★ ${String(w.google_rating).replace('.', ',')}` : null, siteLabel, `proposé par ${proposer ? (proposer.id === o.me ? 'toi' : proposer.nickname) : 'un membre'}`].filter(Boolean).join(' · ')}
            </Text>
          </Animated.View>

          {/* Prix */}
          <Animated.View entering={enter(1)} style={styles.priceCard}>
            <View style={styles.priceHead}>
              <Text style={styles.priceLabel}>{isLodging ? 'PRIX DU SÉJOUR POUR LE GROUPE' : 'PRIX POUR LE GROUPE'}</Text>
              {!editingPrice && !isBooked && (
                <TouchableOpacity onPress={startPrice} hitSlop={10}><Text style={styles.priceEdit}>{w.price_per_person === null ? 'Ajouter' : 'Modifier'}</Text></TouchableOpacity>
              )}
            </View>
            {editingPrice ? (
              <View style={styles.priceEditRow}>
                <TextInput inputAccessoryViewID={KEYBOARD_DONE_ID}
                  style={styles.priceInput}
                  value={priceInput}
                  onChangeText={setPriceInput}
                  placeholder={isLodging ? 'Total du séjour (€)' : 'Prix par personne (€)'}
                  placeholderTextColor={Colors.textOnDark}
                  keyboardType="decimal-pad"
                  autoFocus
                  onSubmitEditing={savePrice}
                />
                <TouchableOpacity style={styles.priceOk} onPress={savePrice} accessibilityLabel="Enregistrer le prix">
                  <Ionicons name="checkmark" size={20} color={Colors.white} />
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.priceAmount}>
                  {isBooked && w.booked_amount ? formatEuros(w.booked_amount) : w.price_per_person === 0 ? 'Gratuit' : total !== null ? formatEuros(total) : 'À préciser'}
                </Text>
                <Text style={styles.priceSub}>
                  {isBooked
                    ? `Réservé par ${o.member(w.booked_by)?.id === o.me ? 'toi' : o.member(w.booked_by)?.nickname ?? 'un membre'}${w.booked_amount ? ' · montant payé' : ''}`
                    : w.price_per_person
                      ? [`${formatPrice(w.price_per_person)}/pers.`, `${o.memberCount} pers.`, night !== null ? `≈ ${night} €/pers./nuit` : null].filter(Boolean).join(' · ')
                      : isLodging ? 'Ajoute le prix de l’annonce pour comparer.' : 'Ajoute le prix pour que le groupe décide.'}
                </Text>
              </>
            )}
            {isBooked && (
              <TouchableOpacity onPress={cancelBooking} hitSlop={8}><Text style={styles.priceCancel}>Annuler la réservation</Text></TouchableOpacity>
            )}
          </Animated.View>

          {/* Quand */}
          <Animated.View entering={enter(2)} style={styles.chips}>
            {o.stop && (
              <View style={styles.chip}>
                <Ionicons name="calendar-outline" size={15} color={Colors.textInk} />
                <Text style={styles.chipText}>
                  {shortDay(o.stop.start_date)} → {shortDay(o.stop.end_date)}{isLodging && o.nights > 0 ? ` · ${o.nights} nuit${o.nights > 1 ? 's' : ''}` : ''}
                </Text>
              </View>
            )}
            <View style={styles.chip}>
              <Ionicons name="people-outline" size={15} color={Colors.textInk} />
              <Text style={styles.chipText}>{o.memberCount} voyageur{o.memberCount > 1 ? 's' : ''}</Text>
            </View>
            {!isLodging && w.duration_minutes ? (
              <View style={styles.chip}>
                <Ionicons name="time-outline" size={15} color={Colors.textInk} />
                <Text style={styles.chipText}>{formatMinutes(w.duration_minutes)}</Text>
              </View>
            ) : null}
          </Animated.View>

          {/* Le groupe */}
          <Animated.View entering={enter(3)}>
            {isLodging ? (
              <LodgingDecision
                me={o.me}
                memberCount={o.memberCount}
                needed={o.needed}
                waiting={waiting}
                onRemind={remind}
                pickers={present((o.lodging?.picks[w.id] ?? []).map(uid => o.member(uid)))}
                isChosen={isChosen}
                isBooked={isBooked}
                chosenElsewhere={chosenElsewhere ? { id: chosenElsewhere.id, title: chosenElsewhere.title } : null}
                onOpenChosen={() => { if (chosenElsewhere) openOption(chosenElsewhere.id); }}
              />
            ) : (
              <ActivityDecision
                me={o.me}
                memberCount={o.memberCount}
                needed={o.needed}
                waiting={waiting}
                onRemind={remind}
                going={present(o.going.map(uid => o.member(uid)))}
                notGoing={present(o.notGoing.map(uid => o.member(uid)))}
                isValidated={isValidated}
                isBooked={isBooked}
                onPlan={plan}
              />
            )}
          </Animated.View>

          {/* Comparer */}
          <OptionSiblings
            title={`${isLodging ? 'LES AUTRES LOGEMENTS' : 'LES AUTRES ACTIVITÉS'}${o.stop ? ` À ${o.stop.place_name.toUpperCase()}` : ''}`}
            options={o.siblings}
            memberCount={o.memberCount}
            isLodging={isLodging}
            chosenId={lodgingChosenId}
            onOpen={openOption}
            onCompare={compare}
          />

          {/* Infos pratiques */}
          <View style={styles.section}>
            <Text style={styles.label}>INFOS</Text>
            <View style={styles.card}>
              {w.link_url && (
                <TouchableOpacity style={styles.infoRow} onPress={openListing} activeOpacity={0.8}>
                  <View style={styles.infoIcon}><Ionicons name={isLodging ? 'bed-outline' : 'ticket-outline'} size={18} color={Colors.textInk} /></View>
                  <View style={styles.flex}>
                    <Text style={styles.infoTitle}>{isLodging ? 'Voir l’annonce' : 'Voir l’activité'}{siteLabel ? ` sur ${siteLabel}` : ''}</Text>
                    <Text style={styles.infoSub}>{o.stop ? `Aux dates de l’étape · ${shortDay(o.stop.start_date)} → ${shortDay(o.stop.end_date)}` : 'Ouvre la page'}</Text>
                  </View>
                  <Ionicons name="open-outline" size={16} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
              {(w.address || w.latitude !== null) && (
                <TouchableOpacity style={styles.infoRow} onPress={openMaps} activeOpacity={0.8}>
                  <View style={styles.infoIcon}><Ionicons name="location-outline" size={18} color={Colors.textInk} /></View>
                  <View style={styles.flex}>
                    <Text style={styles.infoTitle} numberOfLines={2}>{w.address ?? 'Sur la carte'}</Text>
                    <Text style={styles.infoSub}>Itinéraire dans Maps</Text>
                  </View>
                  <Ionicons name="navigate-outline" size={16} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
              {!isLodging && (
                <View style={styles.infoBlock}>
                  <Text style={styles.infoTitle}>Durée</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.durations}>
                    {DURATION_PRESETS.map(d => (
                      <FilterButton
                        key={d.minutes}
                        label={d.label}
                        active={w.duration_minutes === d.minutes}
                        onPress={() => { void o.update({ duration_minutes: w.duration_minutes === d.minutes ? null : d.minutes }); }}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}
              <View style={styles.infoBlock}>
                <View style={styles.noteHead}>
                  <Text style={styles.infoTitle}>Note</Text>
                  {isAuthor && !editingNote && (
                    <TouchableOpacity onPress={() => { setNoteInput(w.description ?? ''); setEditingNote(true); }} hitSlop={10}>
                      <Text style={styles.priceEditDark}>{w.description ? 'Modifier' : 'Ajouter'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                {editingNote ? (
                  <View style={styles.noteEdit}>
                    <TextInput
                      style={styles.noteInput}
                      value={noteInput}
                      onChangeText={setNoteInput}
                      placeholder="Pourquoi celui-ci ? Les points forts, ce qui est inclus…"
                      placeholderTextColor={Colors.textSecondary}
                      multiline
                      autoFocus
                    />
                    <TouchableOpacity style={styles.noteSave} onPress={saveNote}><Text style={styles.noteSaveText}>Enregistrer</Text></TouchableOpacity>
                  </View>
                ) : (
                  <Text style={w.description ? styles.noteText : styles.muted}>{w.description ?? (isAuthor ? 'Dis au groupe pourquoi tu le proposes.' : 'Pas de note.')}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Discussion */}
          <View onLayout={e => {
            if (focus === 'comments' && !focused.current) {
              focused.current = true;
              const y = e.nativeEvent.layout.y;
              setTimeout(() => scrollRef.current?.scrollTo({ y, animated: true }), Motion.enter);
            }
          }}>
            <OptionComments wishId={w.id} me={o.me} onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), Motion.enter)} />
          </View>

          {/* Retirer */}
          <View style={styles.danger}>
            <TouchableOpacity onPress={confirmArchive} style={styles.dangerBtn} activeOpacity={0.7}>
              <Ionicons name="archive-outline" size={16} color={Colors.textMuted} />
              <Text style={styles.dangerText}>Retirer</Text>
            </TouchableOpacity>
            {isAuthor && (
              <TouchableOpacity onPress={confirmDelete} style={styles.dangerBtn} activeOpacity={0.7}>
                <Ionicons name="trash-outline" size={16} color={Colors.negative} />
                <Text style={[styles.dangerText, styles.dangerRed]}>Supprimer</Text>
              </TouchableOpacity>
            )}
          </View>

          {o.error ? <Text style={styles.error}>{o.error}</Text> : null}
        </View>
      </ScrollView>

      <OptionActionBar
        key={booking ? 'amount' : 'actions'}
        bottomInset={insets.bottom}
        onBack={() => router.back()}
        secondary={secondary}
        main={main}
        busy={o.busy}
        amount={booking ? {
          initial: total !== null ? String(total) : '',
          onConfirm: value => { void confirmBooking(value); },
          onCancel: () => setBooking(false),
        } : null}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  sheet: {
    marginTop: -Spacing.xl, borderTopLeftRadius: Radii.sheet, borderTopRightRadius: Radii.sheet,
    backgroundColor: Colors.background, paddingHorizontal: Spacing.md2, paddingTop: Spacing.lg, gap: Spacing.lg,
  },
  titleBlock: { gap: Spacing.xs },
  kind: { ...Typography.displayLabel, color: Colors.accent },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  meta: { ...Typography.body, color: Colors.textMuted },
  priceCard: { gap: Spacing.xs, padding: Spacing.md2, borderRadius: Radii.lg, backgroundColor: Colors.primary, ...Shadows.md },
  priceHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { ...Typography.displayLabel, color: Colors.textOnDark },
  priceEdit: { ...Typography.chip, color: Colors.accent },
  priceEditDark: { ...Typography.chip, color: Colors.accent },
  priceAmount: { ...Typography.displayTitle, color: Colors.white },
  priceSub: { ...Typography.body, color: Colors.textOnDark },
  priceCancel: { ...Typography.chip, color: Colors.accent, marginTop: Spacing.sm },
  priceEditRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  priceInput: {
    flex: 1, ...Typography.displayValue, color: Colors.white,
    paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.textOnDark,
  },
  priceOk: { width: Spacing.xxl - Spacing.sm, height: Spacing.xxl - Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.surface, ...Shadows.card,
  },
  chipText: { ...Typography.chip, color: Colors.textInk },
  section: { gap: Spacing.sm2 },
  label: { ...Typography.displayLabel, color: Colors.textMuted },
  card: { padding: Spacing.sm, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm },
  infoIcon: { width: Spacing.xl + Spacing.sm, height: Spacing.xl + Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  infoTitle: { ...Typography.rowTitle, color: Colors.textInk },
  infoSub: { ...Typography.bodySmall, color: Colors.textMuted },
  infoBlock: { gap: Spacing.sm, padding: Spacing.sm },
  durations: { gap: Spacing.sm },
  noteHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteText: { ...Typography.body, color: Colors.textInk },
  noteEdit: { gap: Spacing.sm },
  noteInput: {
    ...Typography.body, color: Colors.textInk, minHeight: Spacing.xxl * 2, textAlignVertical: 'top',
    padding: Spacing.sm2, borderRadius: Radii.sm, backgroundColor: Colors.background,
  },
  noteSave: { alignSelf: 'flex-end', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.primary },
  noteSaveText: { ...Typography.chip, color: Colors.white },
  muted: { ...Typography.body, color: Colors.textMuted },
  danger: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg },
  dangerBtn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, padding: Spacing.sm },
  dangerText: { ...Typography.chip, color: Colors.textMuted },
  dangerRed: { color: Colors.negative },
  error: { ...Typography.body, color: Colors.negative, textAlign: 'center' },
});
