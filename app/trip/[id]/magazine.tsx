// HAKO — Magazine du voyage (maquette « Magazine · défilement complet »,
// remplace « Album imprimé »). Les vraies pages pré-assemblées par HAKO
// (photos, phrases cultes, trophées), le format, les exemplaires par membre
// (−10 % dès 4) et le total. « Modifier les pages » ouvre l'éditeur ; toucher
// une vignette ouvre l'éditeur de cette page (photos, textes, modèle).
// « Télécharger le PDF » (gratuit) fabrique le numéro en A4 et ouvre le
// partage. La commande (impression Prodigi + paiement) ouvre à l'étape
// suivante : en attendant, « Commander » enregistre l'envie.
// Deux façons de le faire : « HAKO le crée tout seul » (le numéro proposé) ou
// « Partir de zéro, avec de l'aide » (éditeur, `start=blank`).

import { useEffect } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
import { COPIES_DISCOUNT_FROM, MAGAZINE_FORMATS, MagazineFormatId } from '@/utils/magazine';

const THUMB_W = 178;
const PREVIEW_PAGES = 3;
const MEMBER = 46;
const CHECK = 18;
const STEP_BTN = 36;
const RADIO = 20;

export default function MagazineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const m = useMagazine(tripId);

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

  const startBlank = () => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId, start: 'blank' } });
  const backToHako = () => Alert.alert('Revenir au magazine proposé par HAKO ?', 'Les modifications du groupe seront remplacées.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Revenir', style: 'destructive', onPress: () => { void m.resetSpecs().then(err => { if (err) Alert.alert('Oups', err); }); } },
  ]);
  const ways = [
    { key: 'hako', on: !m.isCustom, icon: 'sparkles-outline' as const, title: 'HAKO le crée tout seul', detail: 'Photos, récits, phrases cultes et trophées : tout est déjà mis en page.', onPress: m.isCustom ? backToHako : undefined },
    { key: 'blank', on: m.isCustom, icon: 'create-outline' as const, title: 'Partir de zéro, avec de l’aide', detail: m.isCustom ? 'Votre version, montée par le groupe. Touchez pour la modifier.' : 'Une couverture, puis HAKO te conseille chaque page.', onPress: m.isCustom ? () => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId } }) : startBlank },
  ];

  const breakdown = `${m.copies} × ${formatEuros(m.unit)}${m.price.discount > 0 ? ' − 10 %' : ''} · livraison incluse`;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Text style={styles.title}>Votre voyage, en magazine</Text>
          <Text style={styles.sub}>
            {m.pages.length > 0 ? `${m.pages.length} pages` : 'Des pages'} mises en page avec vos photos, vos phrases cultes et vos trophées. Tout est modifiable.
          </Text>
        </View>

        {/* Comment le faire : HAKO tout seul, ou à la main avec de l'aide */}
        {!m.loading && (
          <View style={styles.block}>
            <SectionLabel>VOTRE MAGAZINE</SectionLabel>
            {ways.map(w => (
              <AnimatedPressable
                key={w.key}
                style={[styles.format, w.on && styles.formatOn]}
                onPress={w.onPress}
                disabled={!w.onPress}
                scaleTo={Motion.pressScale}
                accessibilityRole="radio"
                accessibilityState={{ selected: w.on }}
              >
                <View style={[styles.radio, w.on && styles.radioOn]}>{w.on && <View style={styles.radioDot} />}</View>
                <View style={styles.flex}>
                  <Text style={styles.formatTitle}>{w.title}</Text>
                  <Text style={styles.formatSub}>{w.detail}</Text>
                </View>
                <Ionicons name={w.icon} size={22} color={w.on ? Colors.accent : Colors.textMuted} />
              </AnimatedPressable>
            ))}
          </View>
        )}

        {/* Aperçu des premières pages */}
        {m.loading ? (
          <ActivityIndicator color={Colors.accent} style={styles.loader} />
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.thumbsScroll} contentContainerStyle={styles.thumbs}>
            {m.pages.slice(0, PREVIEW_PAGES).map((pg, i) => (
              <TouchableOpacity
                key={pg.id}
                activeOpacity={0.9}
                onPress={() => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId, page: String(i) } })}
                style={styles.thumb}
                accessibilityLabel={`Modifier la page ${i + 1}`}
              >
                <MagazinePageView html={m.previewHtml([i])} width={THUMB_W} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <AnimatedPressable
          style={styles.edit}
          onPress={() => router.push({ pathname: '/trip/[id]/magazine-edit', params: { id: tripId } })}
          accessibilityRole="button"
        >
          <Ionicons name="grid-outline" size={18} color={Colors.textPrimary} />
          <Text style={styles.editText}>Modifier les pages</Text>
        </AnimatedPressable>

        <TouchableOpacity style={styles.pdf} onPress={() => { void downloadPdf(); }} disabled={m.loading || m.exporting} activeOpacity={0.8} accessibilityRole="button">
          {m.exporting ? <ActivityIndicator color={Colors.accent} /> : <Ionicons name="download-outline" size={18} color={Colors.accent} />}
          <Text style={styles.pdfText}>{m.exporting ? 'Préparation du PDF…' : 'Télécharger le PDF · gratuit'}</Text>
        </TouchableOpacity>

        {/* Format */}
        <View style={styles.block}>
          <SectionLabel>FORMAT</SectionLabel>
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
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                <View style={styles.flex}>
                  <Text style={styles.formatTitle}>{fmt.title}</Text>
                  <Text style={styles.formatSub}>{f === 'magazine' && m.pages.length > 0 ? `${m.pages.length} pages · ${fmt.detail}` : fmt.detail}</Text>
                </View>
                <Text style={[styles.formatPrice, on && styles.formatPriceOn]}>{formatEuros(fmt.price)}</Text>
              </AnimatedPressable>
            );
          })}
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
                <Text style={styles.formatTitle}>{m.copies === m.members.length ? 'Un pour chacun' : `${m.copies} exemplaire${m.copies > 1 ? 's' : ''}`}</Text>
                <Text style={styles.discount}>−10 % dès {COPIES_DISCOUNT_FROM} exemplaires</Text>
              </View>
              <TouchableOpacity style={styles.stepBtn} onPress={m.less} accessibilityLabel="Un exemplaire de moins"><Ionicons name="remove" size={20} color={Colors.textPrimary} /></TouchableOpacity>
              <Text style={styles.count}>{m.copies}</Text>
              <TouchableOpacity style={[styles.stepBtn, styles.stepBtnDark]} onPress={m.more} accessibilityLabel="Un exemplaire de plus"><Ionicons name="add" size={20} color={Colors.textInverted} /></TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Total */}
        <View style={styles.totalRow}>
          <View style={styles.flex}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.formatSub}>{breakdown}</Text>
          </View>
          <Text style={styles.totalAmount}>{formatEuros(m.price.total)}</Text>
        </View>
        <Text style={styles.note}>Imprimé à la demande et livré en 5 à 7 jours. La commande en ligne ouvre très bientôt.</Text>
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
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, gap: Spacing.lg },
  head: { gap: Spacing.sm },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  sub: { ...Typography.body, color: Colors.textMuted },
  loader: { marginVertical: Spacing.xxl },
  thumbsScroll: { marginHorizontal: -Spacing.md2 },
  thumbs: { gap: Spacing.sm2, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.sm },
  thumb: { borderRadius: Radii.sm / 2, overflow: 'hidden', ...Shadows.card },
  edit: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.md, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary,
  },
  editText: { ...Typography.button, color: Colors.textPrimary },
  pdf: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, marginTop: -Spacing.sm, paddingVertical: Spacing.sm },
  pdfText: { ...Typography.button, color: Colors.accent },
  block: { gap: Spacing.sm2 },
  format: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.md2,
    borderRadius: Radii.lg, backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.surface, ...Shadows.card,
  },
  formatOn: { borderColor: Colors.accent },
  radio: { width: RADIO, height: RADIO, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.textTertiary, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Colors.accent },
  radioDot: { width: RADIO / 2, height: RADIO / 2, borderRadius: Radii.full, backgroundColor: Colors.accent },
  formatTitle: { ...Typography.cardTitle, color: Colors.textPrimary },
  formatSub: { ...Typography.body, color: Colors.textMuted },
  formatPrice: { ...Typography.cardTitle, color: Colors.textPrimary },
  formatPriceOn: { color: Colors.accent },
  card: { padding: Spacing.md, gap: Spacing.md, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card },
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
  discount: { ...Typography.bodySmall, color: Colors.accent },
  stepBtn: { width: STEP_BTN, height: STEP_BTN, borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepBtnDark: { backgroundColor: Colors.primary },
  count: { ...Typography.displayValue, color: Colors.textPrimary, minWidth: Spacing.lg, textAlign: 'center' },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  totalLabel: { ...Typography.cardTitle, color: Colors.textPrimary },
  totalAmount: { ...Typography.displayTitle, color: Colors.textPrimary },
  note: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
});
