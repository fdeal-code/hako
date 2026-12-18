// HAKO — Magazine du voyage, façon « Travel Book » (Polarsteps) :
// 1) la couverture en grand, comme un vrai livre : toucher = feuilleter
//    (magazine-pages.tsx, une page à la fois) ; « Personnaliser » ouvre
//    l'éditeur ; 2) « Créé en un clic » : ce que HAKO a mis dedans (photos,
//    chapitres, phrases cultes, trophées, trajet…), avec en lien discret
//    « partir de zéro, avec de l'aide » (magazine-start.tsx) ou revenir à la
//    version de HAKO ; 3) le style (format), les exemplaires par membre
//    (−10 % dès 4), livraison offerte, PDF gratuit ; 4) Commander en bas.
// La commande (impression Prodigi + paiement) ouvre à l'étape suivante :
// en attendant, « Commander » enregistre l'envie.

import { ComponentProps, useEffect } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { SectionLabel, StepActions, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { useMagazine } from '@/hooks/useMagazine';
import { track } from '@/services/telemetryService';
import { formatEuros } from '@/utils/dashboardSummary';
import { COPIES_DISCOUNT_FROM, HighlightKey, MAGAZINE_FORMATS, MagazineFormatId, monthYear } from '@/utils/magazine';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const COVER_RATIO = 0.6;   // largeur de la couverture / largeur de l'écran
const MEMBER = 46;
const CHECK = 18;
const STEP_BTN = 36;
const ICON_BOX = 36;

const HIGHLIGHT_ICON: Record<HighlightKey, IoniconName> = {
  photos: 'images-outline', story: 'book-outline', quotes: 'chatbubble-ellipses-outline', awards: 'trophy-outline',
  crew: 'people-outline', route: 'map-outline', budget: 'wallet-outline',
};
const FORMAT_ICON: Record<MagazineFormatId, IoniconName> = { magazine: 'newspaper-outline', book: 'book-outline' };

export default function MagazineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const m = useMagazine(tripId);
  const coverW = Math.round(width * COVER_RATIO);

  useEffect(() => { if (tripId) track('magazine_viewed', undefined, tripId); }, [tripId]);

  const order = () => {
    track('magazine_order_intent', { format: m.format, copies: m.copies, total: m.price.total }, tripId);
    Alert.alert(
      'Presque prêt !',
      'L’impression et le paiement en ligne ouvrent très bientôt. On a noté ton envie : on te prévient dès que tu peux commander.',
    );
  };

  const downloadPdf = async () => {
    const error = await m.exportPdf();
    if (error) Alert.alert('Oups', error);
  };

  const flip = () => router.push({ pathname: '/trip/[id]/magazine-pages', params: { id: tripId } });
  const customize = () => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId } });
  const startBlank = () => router.push({ pathname: '/trip/[id]/magazine-start', params: { id: tripId } });
  const backToHako = () => Alert.alert('Revenir au magazine proposé par HAKO ?', 'Les modifications du groupe seront remplacées.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Revenir', style: 'destructive', onPress: () => { void m.resetSpecs().then(err => { if (err) Alert.alert('Oups', err); }); } },
  ]);

  const breakdown = `${m.copies} × ${formatEuros(m.unit)}${m.price.discount > 0 ? ' − 10 %' : ''}`;
  const meta = m.source ? `N°01 · ${m.pages.length} pages · ${monthYear(m.source.trip.startDate)}` : '';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        {/* La couverture, comme un vrai livre */}
        <View style={styles.hero}>
          {m.loading ? <ActivityIndicator color={Colors.accent} style={styles.loader} /> : (
            <TouchableOpacity onPress={flip} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel="Feuilleter le magazine">
              <View style={styles.book}>
                <MagazinePageView html={m.previewHtml([0])} width={coverW} />
                <View style={styles.spine} />
              </View>
            </TouchableOpacity>
          )}
          <Text style={styles.title} numberOfLines={2}>{m.tripName || 'Votre magazine'}</Text>
          <Text style={styles.meta}>{meta}</Text>
          <View style={styles.heroActions}>
            <AnimatedPressable style={styles.ghost} onPress={flip} disabled={m.loading} accessibilityRole="button">
              <Ionicons name="book-outline" size={18} color={Colors.textPrimary} />
              <Text style={styles.ghostText}>Feuilleter</Text>
            </AnimatedPressable>
            <AnimatedPressable style={styles.ghost} onPress={customize} disabled={m.loading} accessibilityRole="button">
              <Ionicons name="brush-outline" size={18} color={Colors.textPrimary} />
              <Text style={styles.ghostText}>Personnaliser</Text>
            </AnimatedPressable>
          </View>
        </View>

        {/* Créé en un clic : ce que HAKO a mis dedans */}
        {!m.loading && (
          <View style={styles.block}>
            <SectionLabel>{m.isCustom ? 'VOTRE VERSION' : 'CRÉÉ EN UN CLIC'}</SectionLabel>
            <View style={styles.card}>
              <Text style={styles.cardLead}>
                {m.isCustom ? 'Monté par le groupe, avec :' : 'HAKO a tout mis en page pour vous :'}
              </Text>
              {m.highlights.map(h => (
                <View key={h.key} style={styles.highlight}>
                  <View style={styles.hIcon}><Ionicons name={HIGHLIGHT_ICON[h.key]} size={18} color={Colors.accent} /></View>
                  <Text style={styles.hText}>{h.label}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity onPress={m.isCustom ? backToHako : startBlank} style={styles.linkRow} accessibilityRole="button">
              <Text style={styles.linkText}>
                {m.isCustom ? 'Revenir à la version de HAKO' : 'Envie de le faire vous-mêmes ? Partir de zéro, avec de l’aide'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Style */}
        <View style={styles.block}>
          <SectionLabel>CHOISIS UN STYLE</SectionLabel>
          <View style={styles.formats}>
            {(Object.keys(MAGAZINE_FORMATS) as MagazineFormatId[]).map(f => {
              const fmt = MAGAZINE_FORMATS[f];
              const on = m.format === f;
              return (
                <AnimatedPressable
                  key={f}
                  style={[styles.format, on && styles.formatOn]}
                  onPress={() => m.setFormat(f)}
                  scaleTo={Motion.pressScale}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Ionicons name={FORMAT_ICON[f]} size={24} color={on ? Colors.accent : Colors.textMuted} />
                  <Text style={styles.formatTitle}>{fmt.title}</Text>
                  <Text style={styles.formatSub}>{f === 'magazine' && m.pages.length > 0 ? `${m.pages.length} pages · ${fmt.detail}` : fmt.detail}</Text>
                  <Text style={[styles.formatPrice, on && styles.formatPriceOn]}>{formatEuros(fmt.price)}</Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        {/* Exemplaires */}
        <View style={styles.block}>
          <SectionLabel>EXEMPLAIRES</SectionLabel>
          <View style={styles.card}>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.members}>
              {m.members.map(mb => {
                const on = m.recipients.some(r => r.userId === mb.userId);
                return (
                  <TouchableOpacity key={mb.userId} style={styles.member} onPress={() => m.toggleRecipient(mb.userId)} activeOpacity={0.8} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                    <View style={!on && styles.memberOff}>
                      <MemberAvatar member={{ avatar_url: mb.avatarUrl, nickname: mb.nickname }} size={MEMBER} />
                      {on && <View style={styles.check}><Ionicons name="checkmark" size={12} color={Colors.textInverted} /></View>}
                    </View>
                    <Text style={styles.memberName} numberOfLines={1}>{mb.userId === m.me ? 'Toi' : mb.nickname}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={styles.sep} />
            <View style={styles.copiesRow}>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{m.copies === m.members.length ? 'Un pour chacun' : `${m.copies} exemplaire${m.copies > 1 ? 's' : ''}`}</Text>
                <Text style={styles.discount}>−10 % dès {COPIES_DISCOUNT_FROM} exemplaires</Text>
              </View>
              <TouchableOpacity style={styles.stepBtn} onPress={m.less} accessibilityLabel="Un exemplaire de moins"><Ionicons name="remove" size={20} color={Colors.textPrimary} /></TouchableOpacity>
              <Text style={styles.count}>{m.copies}</Text>
              <TouchableOpacity style={[styles.stepBtn, styles.stepBtnDark]} onPress={m.more} accessibilityLabel="Un exemplaire de plus"><Ionicons name="add" size={20} color={Colors.textInverted} /></TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Rassurance */}
        <View style={styles.perks}>
          <View style={styles.perk}><Ionicons name="cube-outline" size={18} color={Colors.textMuted} /><Text style={styles.perkText}>Livraison offerte, chez chacun</Text></View>
          <View style={styles.perk}><Ionicons name="time-outline" size={18} color={Colors.textMuted} /><Text style={styles.perkText}>Imprimé à la demande, reçu en 5 à 7 jours</Text></View>
          <TouchableOpacity style={styles.perk} onPress={() => { void downloadPdf(); }} disabled={m.loading || m.exporting} accessibilityRole="button">
            {m.exporting ? <ActivityIndicator color={Colors.accent} /> : <Ionicons name="download-outline" size={18} color={Colors.accent} />}
            <Text style={[styles.perkText, styles.perkLink]}>{m.exporting ? 'Préparation du PDF…' : 'Télécharger le PDF · gratuit'}</Text>
          </TouchableOpacity>
        </View>

        {/* Total */}
        <View style={styles.totalRow}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Total</Text>
            <Text style={styles.formatSub}>{breakdown}</Text>
          </View>
          <Text style={styles.totalAmount}>{formatEuros(m.price.total)}</Text>
        </View>
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={order}
        label={`Commander · ${formatEuros(m.price.total)}`}
        icon="bag-outline"
        variant="accent"
        disabled={m.loading || m.copies === 0}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.md2, gap: Spacing.lg },
  hero: {
    alignItems: 'center', gap: Spacing.sm, marginHorizontal: -Spacing.md2,
    paddingTop: Spacing.lg, paddingBottom: Spacing.lg, paddingHorizontal: Spacing.md2, backgroundColor: Colors.surfaceAlt,
  },
  loader: { marginVertical: Spacing.xxl },
  book: { borderRadius: Radii.sm / 4, overflow: 'hidden', marginBottom: Spacing.sm, ...Shadows.card },
  spine: { position: 'absolute', left: Spacing.xs, top: 0, bottom: 0, width: 1, backgroundColor: Colors.line },
  title: { ...Typography.displayTitle, color: Colors.textPrimary, textAlign: 'center' },
  meta: { ...Typography.body, color: Colors.textMuted },
  heroActions: { flexDirection: 'row', gap: Spacing.sm2, marginTop: Spacing.sm, alignSelf: 'stretch' },
  ghost: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.md, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary, backgroundColor: Colors.background,
  },
  ghostText: { ...Typography.button, color: Colors.textPrimary },
  block: { gap: Spacing.sm2 },
  card: { padding: Spacing.md, gap: Spacing.sm2, borderRadius: Radii.lg, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line },
  cardLead: { ...Typography.body, color: Colors.textMuted },
  highlight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 },
  hIcon: { width: ICON_BOX, height: ICON_BOX, borderRadius: Radii.full, backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  hText: { ...Typography.cardTitle, color: Colors.textPrimary, flex: 1 },
  linkRow: { alignSelf: 'center', paddingVertical: Spacing.xs },
  linkText: { ...Typography.chip, color: Colors.textMuted, textDecorationLine: 'underline', textAlign: 'center' },
  formats: { flexDirection: 'row', gap: Spacing.sm2 },
  format: {
    flex: 1, gap: Spacing.xs, padding: Spacing.md, borderRadius: Radii.lg,
    backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.line,
  },
  formatOn: { borderColor: Colors.accent },
  formatTitle: { ...Typography.cardTitle, color: Colors.textPrimary, marginTop: Spacing.xs },
  formatSub: { ...Typography.body, color: Colors.textMuted },
  formatPrice: { ...Typography.displayValue, color: Colors.textPrimary, marginTop: Spacing.xs },
  formatPriceOn: { color: Colors.accent },
  members: { gap: Spacing.md },
  member: { alignItems: 'center', gap: Spacing.xs + 2, maxWidth: MEMBER + Spacing.md },
  memberOff: { opacity: 0.35 },
  check: {
    position: 'absolute', right: -2, bottom: -2, width: CHECK, height: CHECK, borderRadius: Radii.full,
    backgroundColor: Colors.accent, borderWidth: 2, borderColor: Colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  memberName: { ...Typography.body, color: Colors.textPrimary },
  sep: { height: 1, backgroundColor: Colors.line },
  copiesRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 },
  rowTitle: { ...Typography.cardTitle, color: Colors.textPrimary },
  discount: { ...Typography.bodySmall, color: Colors.accent },
  stepBtn: { width: STEP_BTN, height: STEP_BTN, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepBtnDark: { backgroundColor: Colors.primary },
  count: { ...Typography.displayValue, color: Colors.textPrimary, minWidth: Spacing.lg, textAlign: 'center' },
  perks: { gap: Spacing.sm2 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 },
  perkText: { ...Typography.body, color: Colors.textMuted },
  perkLink: { color: Colors.accent },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  totalAmount: { ...Typography.displayTitle, color: Colors.textPrimary },
});
