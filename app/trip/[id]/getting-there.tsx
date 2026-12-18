// HAKO — « Comment vous y allez ? » (page plein écran)
// Juste après la création du voyage (?from=created) ou après avoir rejoint
// un voyage par invitation (?from=joined), et plus tard depuis les réglages :
// d'où l'on part (pour tout le groupe ou juste moi), en quoi, et si c'est déjà
// réservé → on ajoute le billet (import : e-mail, calendrier, à la main) ;
// pas encore réservé → billets proposés chez les partenaires (liens affiliés).
// Après création / invitation, toutes les sorties mènent au tableau de bord du voyage.
// Le départ apparaît sur la carte (trajet aller/retour).

import { ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Spacing, Typography } from '@/constants/theme';
import { CreateTripHeader, SectionLabel, StepActions, StepTitle, createCardStyles as card, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { useTripDeparture } from '@/hooks/useTripDeparture';
import { DEPARTURE_MODES } from '@/types/departure';
import { canHaveTicket } from '@/utils/departures';
import { formatStopRange } from '@/utils/wishLinks';

const FIELD_HEIGHT = 60;
const ICON = 20;
const MIN_QUERY_LENGTH = 2;

export default function GettingThereScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const joined = from === 'joined';
  const justCreated = from === 'created';
  const onboarding = joined || justCreated; // arrivée dans le voyage → tableau de bord ensuite
  const d = useTripDeparture(tripId, { joined });
  const ticketQuestion = !!d.mode && canHaveTicket(d.mode);

  /** Sortie : tableau de bord du voyage (création / invitation), sinon retour. */
  const leave = () => {
    if (onboarding) router.replace({ pathname: '/trip/[id]/dashboard', params: { id: tripId } });
    else router.back();
  };
  const importTicket = () => router.replace({
    pathname: '/trip/[id]/import',
    params: onboarding ? { id: tripId, next: 'dashboard' } : { id: tripId },
  });

  const finish = async () => {
    Keyboard.dismiss();
    const { error, next } = await d.save();
    if (error) { Alert.alert('Oups', error); return; }
    if (next === 'import') importTicket();
    else if (next === 'done') leave();
    // 'offers' : l'écran affiche les billets proposés
  };

  // ─── Pas encore réservé : billets proposés ─────────────────────────────────
  if (d.offer) {
    const o = d.offer;
    const dates = o.returnDate ? formatStopRange(o.departDate, o.returnDate) : formatStopRange(o.departDate, o.departDate);
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <CreateTripHeader title={justCreated ? 'Voyage créé !' : 'Billets'} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
          <StepTitle title="On te trouve ton billet ?" subtitle="La recherche est déjà faite avec tes villes et tes dates." />
          <Animated.View entering={FadeInDown.duration(Motion.enter)} style={[card.whiteCard, styles.route]}>
            <Text style={card.cardTitle} numberOfLines={1}>{o.from} → {o.to}</Text>
            <Text style={card.cardSub}>{dates} · {o.passengers} voyageur{o.passengers > 1 ? 's' : ''} · aller-retour</Text>
          </Animated.View>
          <View style={styles.section}>
            {o.links.map((link, i) => (
              <Animated.View key={link.id} entering={FadeInDown.delay((i + 1) * Motion.stagger).duration(Motion.enter)}>
                <AnimatedPressable style={[card.whiteCard, styles.field]} onPress={() => d.openOffer(link)}>
                  <View style={styles.partnerIcon}><Ionicons name={link.icon} size={ICON} color={Colors.white} /></View>
                  <View style={styles.flex}>
                    <Text style={card.cardTitle}>{link.name}</Text>
                    <Text style={card.cardSub} numberOfLines={1}>{link.tagline}</Text>
                  </View>
                  <Ionicons name="open-outline" size={18} color={Colors.textMuted} />
                </AnimatedPressable>
              </Animated.View>
            ))}
          </View>
          <TouchableOpacity style={[card.whiteCard, styles.field]} onPress={importTicket} activeOpacity={0.85}>
            <Ionicons name="ticket-outline" size={ICON} color={Colors.textInk} />
            <View style={styles.flex}>
              <Text style={card.cardTitle}>C’est réservé ?</Text>
              <Text style={card.cardSub}>Ajoute le billet : e-mail, calendrier ou à la main</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
          <Text style={styles.hint}>Liens partenaires : Hako peut toucher une petite commission, sans frais en plus pour toi.</Text>
        </ScrollView>
        <StepActions
          onBack={leave}
          onNext={leave}
          label={onboarding ? 'Aller au voyage' : 'Terminé'}
          variant="accent"
          icon={null}
          bottomInset={insets.bottom}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior="padding">
      <CreateTripHeader title={justCreated ? 'Voyage créé !' : joined ? 'Bienvenue à bord !' : 'Départ'} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <StepTitle
          title="Comment vous y allez ?"
          subtitle={justCreated
            ? 'Dernière petite question : d’où vous partez et en quoi. Tu pourras changer plus tard.'
            : joined
              ? 'D’où pars-tu, et en quoi ? Le trajet apparaîtra sur la carte du voyage.'
              : 'D’où vous partez et en quoi. Le trajet apparaît sur la carte.'}
        />

        {/* D'où ? */}
        <View style={styles.section}>
          <SectionLabel>D’où partez-vous ?</SectionLabel>
          {d.place ? (
            <Animated.View entering={FadeIn} style={[card.whiteCard, styles.field]}>
              <Ionicons name="flag" size={ICON} color={Colors.accent} />
              <View style={styles.flex}>
                <Text style={card.cardTitle} numberOfLines={1}>{d.place.name}</Text>
                {d.place.detail ? <Text style={card.cardSub} numberOfLines={1}>{d.place.detail}</Text> : null}
              </View>
              <TouchableOpacity onPress={d.clearPlace} hitSlop={Spacing.sm} accessibilityLabel="Changer de ville">
                <Text style={styles.link}>Changer</Text>
              </TouchableOpacity>
            </Animated.View>
          ) : (
            <>
              <View style={[card.whiteCard, styles.field]}>
                {d.searching
                  ? <ActivityIndicator size="small" color={Colors.textMuted} />
                  : <Ionicons name="search" size={ICON} color={Colors.textInk} />}
                <TextInput
                  style={styles.input}
                  placeholder="Ta ville de départ"
                  placeholderTextColor={Colors.textMuted}
                  value={d.query}
                  onChangeText={d.search}
                  autoCorrect={false}
                  selectionColor={Colors.accent}
                  clearButtonMode="while-editing"
                />
              </View>
              {d.query.trim().length >= MIN_QUERY_LENGTH && d.suggestions.map(city => (
                <TouchableOpacity
                  key={city.place_id}
                  style={[card.whiteCard, styles.field]}
                  onPress={() => { Keyboard.dismiss(); d.pick(city); }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="location" size={ICON} color={Colors.textInk} />
                  <View style={styles.flex}>
                    <Text style={card.cardTitle} numberOfLines={1}>{city.structured_formatting.main_text}</Text>
                    <Text style={card.cardSub} numberOfLines={1}>{city.structured_formatting.secondary_text}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* Pour qui ? */}
          <View style={styles.segment}>
            <Choice label="Tout le groupe" icon="people" on={d.scope === 'group'} onPress={() => d.setScope('group')} grow />
            <Choice label="Juste moi" icon="person" on={d.scope === 'me'} onPress={() => d.setScope('me')} grow />
          </View>
          <Text style={styles.hint}>
            {d.scope === 'group'
              ? 'Le même départ pour tout le monde (chacun peut mettre le sien ensuite).'
              : d.groupDeparture
                ? `Le groupe part de ${d.groupDeparture.placeName} ; toi, tu pars d’ailleurs.`
                : 'Ton départ à toi, les autres mettront le leur.'}
          </Text>
        </View>

        {/* En quoi ? */}
        <View style={styles.section}>
          <SectionLabel>En quoi ?</SectionLabel>
          <View style={styles.wrap}>
            {DEPARTURE_MODES.map(m => (
              <Choice key={m.mode} label={m.label} icon={m.icon} on={d.mode === m.mode} onPress={() => d.chooseMode(m.mode)} />
            ))}
          </View>
        </View>

        {/* Déjà réservé ? */}
        {ticketQuestion && (
          <Animated.View entering={FadeInDown.duration(Motion.enter)} layout={LinearTransition} style={styles.section}>
            <SectionLabel>C’est déjà réservé ?</SectionLabel>
            <View style={styles.segment}>
              <Choice label="Oui, j’ajoute le billet" icon="ticket" on={d.booked === true} onPress={() => d.setBooked(true)} grow />
              <Choice label="Pas encore" icon="time-outline" on={d.booked === false} onPress={() => d.setBooked(false)} grow />
            </View>
            {d.booked === true && (
              <Text style={styles.hint}>Juste après, tu pourras l’ajouter depuis l’e-mail, ton calendrier ou à la main.</Text>
            )}
            {d.booked === false && (
              <Text style={styles.hint}>On te montre juste après où trouver ton billet, déjà cherché à tes dates.</Text>
            )}
          </Animated.View>
        )}

        {onboarding && (
          <TouchableOpacity style={styles.later} onPress={leave} activeOpacity={0.7}>
            <Text style={styles.laterText}>Je verrai plus tard</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <StepActions
        onBack={leave}
        onNext={() => { void finish(); }}
        label={ticketQuestion && d.booked ? 'Ajouter le billet' : ticketQuestion && d.booked === false ? 'Voir les billets' : onboarding ? 'C’est parti' : 'Enregistrer'}
        variant="accent"
        icon={null}
        disabled={!d.canSave}
        loading={d.saving}
        bottomInset={insets.bottom}
      />
    </KeyboardAvoidingView>
  );
}

function Choice({ label, icon, on, onPress, grow = false }: {
  label: string; icon: keyof typeof Ionicons.glyphMap; on: boolean; onPress: () => void; grow?: boolean;
}) {
  return (
    <AnimatedPressable
      style={[styles.choice, grow && styles.flex, on && styles.choiceOn]}
      onPress={onPress}
      scaleTo={Motion.pressScaleSmall}
      haptic="selection"
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
    >
      <Ionicons name={icon} size={16} color={on ? Colors.white : Colors.textPrimary} />
      <Text style={[styles.choiceText, on && styles.choiceTextOn]} numberOfLines={1}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.lg, gap: Spacing.lg },
  section: { gap: Spacing.sm2 - 2 },
  field: { minHeight: FIELD_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingHorizontal: Spacing.md2 },
  input: { flex: 1, fontSize: 16, fontWeight: '600', color: Colors.textInk },
  link: { ...Typography.chip, color: Colors.accent },
  segment: { flexDirection: 'row', gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm2, borderRadius: Radii.full,
    borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.surface,
  },
  choiceOn: { backgroundColor: Colors.primary },
  choiceText: { ...Typography.chip, color: Colors.textPrimary },
  choiceTextOn: { color: Colors.white },
  hint: { ...Typography.bodySmall, color: Colors.textMuted },
  route: { paddingHorizontal: Spacing.md2, paddingVertical: Spacing.md, gap: Spacing.xs },
  partnerIcon: { width: Spacing.xl, height: Spacing.xl, borderRadius: Radii.full, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  later: { alignSelf: 'center', paddingVertical: Spacing.sm },
  laterText: { ...Typography.bodySmall, color: Colors.textMuted, textDecorationLine: 'underline' },
});
