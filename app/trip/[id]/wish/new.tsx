// HAKO — Nouvelle envie (maquettes « Envie · Nouvelle envie » 711:2841
// et « Envie · Aperçu TikTok » 711:2962). Page plein écran ouverte par le ➕
// des Envies. Trois choix : une activité (page dédiée, comme les logements),
// un logement (page dédiée, voté par étape), une vidéo TikTok / Reel. Le
// bouton « Coller » reconnaît le lien copié et l'aiguille tout seul :
// activité (GetYourGuide, Viator…) → page activité, annonce de logement →
// page logement, vidéo ou autre lien → aperçu + lieu trouvé + ambiances.
// Pas de tâche d'orga ici : elles s'ajoutent depuis les Préparatifs.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, BackHandler, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Spacing, Typography } from '@/constants/theme';
import { BackBar, CreateTripHeader, StepActions, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import {
  KindTile, LinkField, OptionRow, PasteCard, ShareTip, PlaceCard, PlacePhoto, PlaceSearch, SectionTitle, VibeChips, VideoPreview,
} from '@/components/envies/NewWishParts';
import { PriceDurationFields } from '@/components/envies/PriceDurationFields';
import { useAuth } from '@/contexts/AuthContext';
import { useNewWish } from '@/hooks/useNewWish';
import { LINK_SOURCE_META } from '@/types/wishDraft';
import { ACTIVITY_SITE_LABEL, activitySite, isActivityLink } from '@/utils/activityLinks';
import { LODGING_SITE_LABEL, lodgingSite, pastedLinkKind } from '@/utils/lodgingLinks';
import { detectLinkSource, extractUrl, formatStopRange } from '@/utils/wishLinks';


/** « Lien Booking », « Vidéo TikTok »… pour le bouton Coller (iOS ne dit pas ce qui est copié). */
function clipboardLabel(url: string | null): string {
  if (!url) return 'Un lien';
  if (isActivityLink(url)) {
    const site = activitySite(url);
    return site !== 'other' ? `Activité ${ACTIVITY_SITE_LABEL[site]}` : 'Lien d’activité';
  }
  const kind = pastedLinkKind(url);
  if (kind === 'lodging') {
    const site = lodgingSite(url);
    return site !== 'other' ? `Lien ${LODGING_SITE_LABEL[site]}` : 'Lien de logement';
  }
  if (kind === 'video') return `Vidéo ${LINK_SOURCE_META[detectLinkSource(url)].label}`;
  if (kind === 'place') return 'Lieu Google Maps';
  return 'Lien';
}

function Title({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

export default function NewWishScreen() {
  // mode / link : raccourcis depuis la page « Ajouter » (app/trip/[id]/add.tsx)
  const { id, mode, link } = useLocalSearchParams<{ id: string; mode?: string; link?: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const w = useNewWish(tripId, session?.user?.id, mode === 'place' ? 'place' : 'choose');

  const linkRef = useRef<TextInputInstance>(null);
  const [videoHint, setVideoHint] = useState(false);

  /** Aiguille un lien : activité → page activité, annonce de logement → page logement, le reste → aperçu. */
  const openLink = w.openLink;
  const handleLink = useCallback((raw: string) => {
    const url = extractUrl(raw) ?? raw.trim();
    if (!url) return;
    if (isActivityLink(url)) {
      router.replace({ pathname: '/trip/[id]/activity-new', params: { id: tripId, link: url } });
      return;
    }
    if (pastedLinkKind(url) === 'lodging') {
      router.replace({ pathname: '/trip/[id]/lodging-new', params: { id: tripId, link: url } });
      return;
    }
    void openLink(url);
  }, [tripId, openLink]);

  const paste = async () => {
    const url = await w.readClipboardLink();
    if (url) handleLink(url);
    else Alert.alert('Rien à coller', 'Copie d’abord un lien (TikTok, Reel, GetYourGuide, Booking, Airbnb, Google Maps…) puis reviens ici.');
  };

  // Lien déjà collé sur la page « Ajouter » → aiguillé direct
  const linkOpened = useRef(false);
  useEffect(() => {
    if (!link || linkOpened.current) return;
    linkOpened.current = true;
    handleLink(link);
  }, [link, handleLink]);

  // Android : le bouton retour revient au choix avant de fermer la page
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (w.screen === 'choose') return false;
      w.goTo('choose');
      return true;
    });
    return () => sub.remove();
  }, [w]);

  const stopLabel = w.stop
    ? `Étape ${w.stop.place_name} · ${formatStopRange(w.stop.start_date, w.stop.end_date)}`
    : null;

  const onSave = async () => {
    const error = await w.save();
    if (error) Alert.alert('Oups', error);
    else router.back();
  };

  const ctaLabel = 'Ajouter aux envies';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Nouvelle envie" />

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Choix ── */}
          {w.screen === 'choose' && (
            <>
              <Title title="Tu ajoutes quoi ?" subtitle="Une activité, un logement ou une vidéo : le groupe vote." />

              {/* Coller : Hako reconnaît le lien et l'envoie au bon endroit */}
              <PasteCard detected={w.clipboard ? clipboardLabel(w.clipboard.url) : null} onPaste={() => { void paste(); }} />

              <View style={styles.options}>
                <SectionTitle>OU CHOISIS</SectionTitle>
                <View style={styles.tiles}>
                  <KindTile
                    icon="ticket-outline"
                    title="Activité"
                    subtitle="GetYourGuide, visite…"
                    onPress={() => router.replace({ pathname: '/trip/[id]/activity-new', params: { id: tripId } })}
                  />
                  <KindTile
                    icon="bed-outline"
                    title="Logement"
                    subtitle="Booking, Airbnb…"
                    onPress={() => router.replace({ pathname: '/trip/[id]/lodging-new', params: { id: tripId } })}
                  />
                  <KindTile
                    icon="play-circle-outline"
                    title="Vidéo"
                    subtitle="TikTok, Reel…"
                    onPress={() => { setVideoHint(true); linkRef.current?.focus(); }}
                  />
                </View>
              </View>

              <LinkField
                inputRef={linkRef}
                value={w.linkInput}
                onChange={w.setLinkInput}
                onSubmit={() => handleLink(w.linkInput)}
                placeholder="Ou tape un lien ici…"
              />
              {videoHint && (
                <Text style={styles.hint}>Dans TikTok ou Insta : « Partager » puis « Copier le lien », reviens et touche « Coller ».</Text>
              )}

              <OptionRow
                icon="location-outline"
                title="Un lieu"
                subtitle="Resto, bar, plage… via Google Maps"
                onPress={() => w.goTo('place')}
              />
              <OptionRow
                icon="sparkles-outline"
                title="Pas d’idée ?"
                subtitle="Les idées Hako : activités & logements à vos dates"
                onPress={() => router.replace({ pathname: '/trip/[id]/help', params: { id: tripId, tab: 'activities' } })}
              />
              <ShareTip />
            </>
          )}

          {/* ── Aperçu du lien ── */}
          {w.screen === 'link' && (
            <>
              <Title title={w.isVideo ? 'Joli spot !' : 'Bonne idée !'} subtitle="On l’ajoute à vos envies ?" />
              <VideoPreview
                preview={w.preview}
                loading={w.loadingPreview}
                onPlay={() => { if (w.preview) void Linking.openURL(w.preview.url); }}
              />
              {w.editingPlace ? (
                <PlaceSearch query={w.placeQuery} onChange={w.setPlaceQuery} suggestions={w.suggestions} onSelect={s => { void w.choosePlace(s); }} />
              ) : (
                <PlaceCard
                  place={w.place}
                  detected={w.placeDetected}
                  finding={w.findingPlace}
                  stopLabel={stopLabel}
                  onEdit={w.startEditingPlace}
                />
              )}
              <VibeChips selected={w.vibes} onToggle={w.toggleVibe} />
              <PriceDurationFields
                price={w.price}
                duration={w.duration}
                onPriceChange={w.setPrice}
                onDurationChange={w.setDuration}
              />
            </>
          )}

          {/* ── Un lieu ── */}
          {w.screen === 'place' && (
            <>
              <Title title="Quel lieu ?" subtitle="Resto, bar, plage… via Google Maps" />
              {w.place && !w.editingPlace ? (
                <>
                  <PlacePhoto place={w.place} />
                  <PlaceCard place={w.place} detected={false} finding={false} stopLabel={stopLabel} onEdit={w.startEditingPlace} />
                  <VibeChips selected={w.vibes} onToggle={w.toggleVibe} />
                  <PriceDurationFields
                    price={w.price}
                    duration={w.duration}
                    onPriceChange={w.setPrice}
                    onDurationChange={w.setDuration}
                  />
                </>
              ) : (
                <PlaceSearch query={w.placeQuery} onChange={w.setPlaceQuery} suggestions={w.suggestions} onSelect={s => { void w.choosePlace(s); }} />
              )}
            </>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      {w.screen === 'choose' && <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />}
      {w.screen !== 'choose' && (
        <StepActions
          onBack={() => w.goTo('choose')}
          onNext={() => { void onSave(); }}
          label={ctaLabel}
          icon={null}
          disabled={!w.canSave}
          loading={w.saving}
          bottomInset={insets.bottom}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.lg, gap: Spacing.md2 },
  titleBlock: { gap: 6 },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  subtitle: { ...Typography.body, color: Colors.textMuted },
  options: { gap: Spacing.sm + 2 },
  tiles: { flexDirection: 'row', gap: Spacing.sm },
  hint: { ...Typography.bodySmall, color: Colors.textMuted },
});
