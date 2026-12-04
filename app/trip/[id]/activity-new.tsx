// HAKO — Proposer une activité (page plein écran)
// Même parcours que les logements : 1. on cherche chez GetYourGuide ou Viator
// (ville et dates déjà remplies, liens affiliés) ; 2. on colle le lien de
// l'activité trouvée ; 3. nom, prix par personne (total du groupe affiché)
// et durée, pré-remplis en lisant la page (photos comprises), ou le prix lu
// sur une capture quand le site bloque la lecture. Sans lien, le nom suffit.
// L'activité devient une envie que le groupe vote.
// Paramètres : stop (l'étape), link (lien déjà collé sur « Nouvelle envie »).

import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { KEYBOARD_DONE_ID } from '@/components/ui/KeyboardDone';
import { CreateTripHeader, SectionLabel, StepActions, StepTitle, createCardStyles, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { ClipboardBanner } from '@/components/envies/NewWishParts';
import { FilterButton } from '@/components/ui/FilterButton';
import { useActivityProposal } from '@/hooks/useActivityProposal';
import { openPartner } from '@/services/partnerService';
import { ACTIVITY_SITE_LABEL } from '@/utils/activityLinks';
import { formatEuros } from '@/utils/dashboardSummary';
import { DURATION_PRESETS } from '@/utils/wishPriceDuration';

const ICON = 40;
const FIELD_HEIGHT = 56;
const PHOTO_W = 150;
const PHOTO_H = 104;
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${d ?? ''} ${MONTHS[(m ?? 1) - 1] ?? ''}`;
}

export default function ActivityProposalScreen() {
  const { id, stop: stopParam, link: linkParam } = useLocalSearchParams<{ id: string; stop?: string; link?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const a = useActivityProposal(tripId, stopParam ?? null);
  const [error, setError] = useState<string | null>(null);

  // Lien collé sur « Nouvelle envie » : lu dès que l'étape est connue
  const { ready, setLink } = a;
  const linkUsed = useRef(false);
  useEffect(() => {
    if (!linkParam || !ready || linkUsed.current) return;
    linkUsed.current = true;
    setLink(linkParam);
  }, [linkParam, ready, setLink]);

  const findPhotos = async () => {
    setError(null);
    if (!(await a.findPhotos())) setError('Pas trouvé sur Google : vérifie le nom de l’activité ou du lieu.');
  };

  const addScreenshot = async () => {
    setError(null);
    const err = await a.addScreenshot();
    if (err) setError(err);
  };

  const save = async () => {
    setError(null);
    const err = await a.save();
    if (err) { setError(err); return; }
    Alert.alert('Proposée !', 'L’activité est dans les envies : chacun peut dire s’il est partant.');
    router.back();
  };

  const siteLabel = a.site && a.site !== 'other' ? ACTIVITY_SITE_LABEL[a.site] : null;
  const cur = a.currency && a.currency !== 'EUR' ? a.currency : '€';

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior="padding">
      <CreateTripHeader title="Proposer une activité" />
      <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <StepTitle title="On fait quoi ?" subtitle="Trouve une activité, colle son lien ici : chacun dit s’il est partant." />

        {/* Étape du voyage */}
        {a.stops.length > 1 && (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stops}>
            {a.stops.map(s => (
              <FilterButton key={s.id} label={s.place_name} active={a.stop?.id === s.id} onPress={() => a.setStopId(s.id)} />
            ))}
          </ScrollView>
        )}

        {/* 1. Chercher */}
        <View>
          <SectionLabel>{a.url ? 'L’étape' : '1. Cherche une activité'}</SectionLabel>
          {a.stop && (
            <Text style={styles.stopInfo}>
              {a.stop.place_name} · du {shortDay(a.stop.start_date)} au {shortDay(a.stop.end_date)} · {a.travelers} voyageur{a.travelers > 1 ? 's' : ''}
            </Text>
          )}
          {!a.url && (
            <>
              <View style={styles.searches}>
                {a.searches.map(link => (
                  <TouchableOpacity
                    key={link.id}
                    style={[createCardStyles.whiteCard, styles.search]}
                    onPress={() => openPartner(link.url, link.id, 'wish_activity', tripId)}
                    activeOpacity={0.85}
                    accessibilityRole="link"
                  >
                    <View style={styles.icon}><Ionicons name={link.icon} size={20} color={Colors.textInk} /></View>
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle}>{link.name}</Text>
                      <Text style={styles.rowSub}>{link.tagline}</Text>
                    </View>
                    <Ionicons name="open-outline" size={18} color={Colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.hint}>Sur l’activité qui te plaît, touche « Partager » puis « Copier le lien », et reviens ici.</Text>
            </>
          )}
        </View>

        {/* 2. Coller le lien */}
        <View>
          <SectionLabel>2. Colle le lien (facultatif)</SectionLabel>
          {a.clipboard && !a.url && <ClipboardBanner url={a.clipboard.url} onPaste={() => { void a.paste(); }} />}
          <View style={[createCardStyles.whiteCard, styles.field, styles.spaced]}>
            <Ionicons name="link-outline" size={20} color={Colors.textMuted} />
            <TextInput
              style={styles.input}
              value={a.link}
              onChangeText={a.setLink}
              placeholder="https://www.getyourguide.com/…"
              placeholderTextColor={Colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            {siteLabel && <Text style={styles.site}>{siteLabel}</Text>}
          </View>

          {a.reading && (
            <View style={styles.reading}>
              <ActivityIndicator color={Colors.accent} />
              <Text style={styles.hint}>Hako lit l’activité…</Text>
            </View>
          )}

          {a.photos.length > 0 && (
            <>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.photos} contentContainerStyle={styles.photosContent}>
                {a.photos.map(uri => <Image key={uri} source={{ uri }} style={styles.photo} />)}
              </ScrollView>
              <Text style={styles.credit}>
                {a.photosFromGoogle ? 'Photos Google Maps' : `Photos de la page${siteLabel ? ` ${siteLabel}` : ''}`}
                {a.rating ? ` · ★ ${String(a.rating).replace('.', ',')} sur Google` : ''}
              </Text>
            </>
          )}

          {/* Plateforme qui bloque la lecture (ex. GetYourGuide, Viator) : on passe par une capture */}
          {a.blocked && !a.reading && !a.priceText && (
            <View style={styles.notice}>
              <Ionicons name="image-outline" size={20} color={Colors.accent} />
              <View style={styles.flex}>
                <Text style={styles.noticeText}>
                  {siteLabel ?? 'Ce site'} ne laisse pas lire ses prix. Fais une capture d’écran de l’activité avec le prix : Hako le lira.
                </Text>
                <TouchableOpacity onPress={() => { void addScreenshot(); }} style={styles.noticeBtn} hitSlop={8}>
                  <Text style={styles.noticeBtnText}>Ajouter une capture</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* 3. Détails */}
        <View>
          <SectionLabel>3. Les détails</SectionLabel>
          <View style={styles.fields}>
            <View style={[createCardStyles.whiteCard, styles.field]}>
              <Ionicons name="ticket-outline" size={20} color={Colors.textMuted} />
              <TextInput
                style={styles.input}
                value={a.name}
                onChangeText={a.setName}
                placeholder="Nom de l’activité ou du lieu"
                placeholderTextColor={Colors.textSecondary}
                maxLength={80}
              />
            </View>
            <View style={[createCardStyles.whiteCard, styles.field]}>
              <Ionicons name="wallet-outline" size={20} color={Colors.textMuted} />
              <TextInput inputAccessoryViewID={KEYBOARD_DONE_ID}
                style={styles.input}
                value={a.priceText}
                onChangeText={a.setPriceText}
                placeholder="Prix par personne (€), facultatif"
                placeholderTextColor={Colors.textSecondary}
                keyboardType="decimal-pad"
              />
              {a.total !== null && a.travelers > 1 && <Text style={styles.site}>{cur === '€' ? formatEuros(a.total) : `${a.total} ${cur}`} pour {a.travelers}</Text>}
            </View>
            {a.currency && a.currency !== 'EUR' && <Text style={styles.warn}>Prix lu en {a.currency} : convertis-le en euros pour les comptes du groupe.</Text>}
            {a.priceFromScreenshot && <Text style={styles.hint}>Prix lu sur la capture, vérifie-le.</Text>}
            {!a.priceText && !a.blocked && !a.reading && (
              <TouchableOpacity onPress={() => { void addScreenshot(); }} hitSlop={8}>
                <Text style={styles.link}>Lire le prix sur une capture</Text>
              </TouchableOpacity>
            )}

            {/* Durée */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.durations} style={styles.durationsScroll}>
              {DURATION_PRESETS.map(d => (
                <FilterButton key={d.minutes} label={d.label} active={a.duration === d.minutes} onPress={() => a.setDuration(a.duration === d.minutes ? null : d.minutes)} />
              ))}
            </ScrollView>

            {a.address && <Text style={styles.hint}>{a.address}</Text>}
            {a.photos.length === 0 && a.name.trim().length > 2 && !a.reading && (
              <TouchableOpacity onPress={() => { void findPhotos(); }} hitSlop={8}>
                <Text style={styles.link}>Trouver les photos de « {a.name.trim()} »</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={() => { void save(); }}
        label="Proposer au groupe"
        icon="add"
        variant="accent"
        disabled={!a.canSave}
        loading={a.saving}
        bottomInset={insets.bottom}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.xl, gap: Spacing.lg },
  stops: { gap: Spacing.sm, paddingRight: Spacing.md2 },
  stopInfo: { ...Typography.bodySmall, color: Colors.textMuted, marginBottom: Spacing.sm },
  searches: { gap: Spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2 },
  icon: { width: ICON, height: ICON, borderRadius: Radii.full, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { ...Typography.rowTitle, color: Colors.textInk },
  rowSub: { ...Typography.bodySmall, color: Colors.textMuted },
  hint: { ...Typography.bodySmall, color: Colors.textMuted, marginTop: Spacing.sm, marginLeft: Spacing.xs },
  fields: { gap: Spacing.sm },
  field: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, minHeight: FIELD_HEIGHT, paddingHorizontal: Spacing.md },
  spaced: { marginTop: Spacing.sm },
  input: { flex: 1, ...Typography.body, color: Colors.textInk, paddingVertical: Spacing.md },
  site: { ...Typography.chip, color: Colors.textMuted },
  error: { ...Typography.body, color: Colors.negative },
  reading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  photos: { marginTop: Spacing.sm2, marginHorizontal: -Spacing.md2 },
  photosContent: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
  photo: { width: PHOTO_W, height: PHOTO_H, borderRadius: Radii.sm, backgroundColor: Colors.line },
  notice: {
    flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm2, padding: Spacing.sm2,
    borderRadius: Radii.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.accent,
  },
  noticeText: { ...Typography.body, color: Colors.textInk },
  noticeBtn: { alignSelf: 'flex-start', marginTop: Spacing.sm, paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 2, borderRadius: Radii.full, backgroundColor: Colors.accent },
  noticeBtnText: { ...Typography.chip, color: Colors.white },
  warn: { ...Typography.bodySmall, color: Colors.accent, marginLeft: Spacing.xs },
  link: { ...Typography.chip, color: Colors.accent, marginLeft: Spacing.xs },
  credit: { ...Typography.bodySmall, color: Colors.textSecondary, marginTop: Spacing.xs, marginLeft: Spacing.xs },
  durationsScroll: { marginHorizontal: -Spacing.md2 },
  durations: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
});
