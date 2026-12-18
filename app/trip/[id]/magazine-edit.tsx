// HAKO — Éditeur des pages du magazine (maquettes « Magazine · Éditeur des
// pages » et « Magazine · Ajouter une page »). Le numéro pré-assemblé par
// HAKO : on réordonne, on change le style d'une page, on la supprime, on
// ajoute un modèle de la bibliothèque (grisé s'il manque des données), on
// écrit un texte libre. « Valider » enregistre pour tout le groupe ; le
// numéro reste un multiple de 4 (pages photo ajoutées à la fin).
// Toucher une page ouvre l'éditeur de page (components/magazine/PageEditor) :
// ses photos, ses textes, son modèle. Le paramètre `page` l'ouvre directement
// (vignettes de l'écran Magazine) ; « Terminé » enregistre pour le groupe.
// `start=blank` : partir de zéro (couverture + sommaire) avec le « coup de
// main » de HAKO (components/magazine/GuideCard) qui conseille la suite.

import { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { GuideCard } from '@/components/magazine/GuideCard';
import { PageEditor } from '@/components/magazine/PageEditor';
import { PageRow } from '@/components/magazine/PageRow';
import { TemplateTile } from '@/components/magazine/TemplateTile';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { BACK_ICON } from '@/components/ui/NavButton';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useMagazineEditor } from '@/hooks/useMagazineEditor';
import { PageSpec } from '@/types/magazine';
import { specLabel, specStyles, TemplateInfo } from '@/utils/magazine';

type Mode = 'list' | 'add' | 'preview';
const FAMILIES: TemplateInfo['family'][] = ['Photo', 'Récit', 'Groupe', 'Données'];
const ROUND = 64;

export default function MagazineEditScreen() {
  const { id, page, start } = useLocalSearchParams<{ id: string; page?: string; start?: string }>();
  const tripId = id ?? '';
  const direct = page !== undefined && Number.isFinite(Number(page)); // ouvert sur une page précise
  const [pageIndex, setPageIndex] = useState<number | null>(direct ? Number(page) : null);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const blank = start === 'blank';
  const ed = useMagazineEditor(tripId, { blank });
  const [guided, setGuided] = useState(blank);
  const [mode, setMode] = useState<Mode>('list');
  const [editingText, setEditingText] = useState<number | null>(null);
  const keyboard = useKeyboardHeight();

  const leave = () => {
    if (mode !== 'list') { setMode('list'); return; }
    if (!ed.dirty) { router.back(); return; }
    Alert.alert('Abandonner les modifications ?', 'Elles ne seront pas enregistrées.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const validate = async () => {
    const error = await ed.save();
    if (error) Alert.alert('Oups', error);
    else router.back();
  };

  /* ── Éditeur de page ── */
  const closePage = () => { if (direct) leave(); else setPageIndex(null); };
  const donePage = async () => {
    const error = ed.dirty ? await ed.save() : null;
    if (error) { Alert.alert('Oups', error); return; }
    if (direct) router.back(); else setPageIndex(null);
  };

  const chooseStyle = (index: number, spec: PageSpec) => {
    const options = specStyles(spec);
    Alert.alert('Changer le style', undefined, [
      ...options.map(o => ({ text: o.label, onPress: () => ed.replace(index, o.spec) })),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  const confirmReset = () => Alert.alert('Revenir au magazine proposé par HAKO ?', 'Les modifications du groupe seront remplacées.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Revenir', style: 'destructive', onPress: () => { void ed.reset().then(err => { if (err) Alert.alert('Oups', err); }); } },
  ]);

  const confirmBlank = () => Alert.alert('Repartir de zéro ?', 'Il ne restera que la couverture et le sommaire. Rien n’est enregistré avant « Valider ».', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Repartir de zéro', style: 'destructive', onPress: () => { ed.startBlank(); setGuided(true); } },
  ]);

  const total = ed.placed.length;

  if (pageIndex !== null && !ed.loading && total > 0) {
    return (
      <View style={styles.root}>
        <PageEditor ed={ed} index={Math.min(pageIndex, total - 1)} onIndex={setPageIndex} onBack={closePage} onDone={() => { void donePage(); }} />
      </View>
    );
  }
  const padded = ed.placed.filter(pl => pl.spec === null && pl.page.kind !== 'back').length;

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior="padding">
      {/* En-tête */}
      <View style={styles.head}>
        <View style={styles.headRow}>
          <Text style={styles.title}>{mode === 'add' ? 'Ajouter une page' : 'Les pages'}</Text>
          {mode === 'list' && (
            <TouchableOpacity onPress={() => setMode('preview')} hitSlop={Spacing.sm}><Text style={styles.link}>Aperçu</Text></TouchableOpacity>
          )}
        </View>
        <Text style={styles.sub}>
          {mode === 'add'
            ? 'Choisis un modèle, HAKO le remplit avec vos données.'
            : guided
              ? `Ajoute tes pages une à une, HAKO te conseille la suite. ${total} pages pour l’instant${padded > 0 ? `, dont ${padded} de photos pour arriver à un multiple de 4` : ''}.`
              : `${total} pages · toujours un multiple de 4 pour l’impression${padded > 0 ? ` (${padded} ajoutée${padded > 1 ? 's' : ''} par HAKO)` : ''}`}
        </Text>
      </View>

      {ed.loading ? <ActivityIndicator color={Colors.accent} style={styles.loader} /> : mode === 'preview' ? (
        <MagazinePageView html={ed.previewHtml()} width={width} height={height - insets.top - stepActionsSpace(insets.bottom)} scroll />
      ) : mode === 'add' ? (
        <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
          {FAMILIES.map(family => (
            <View key={family} style={styles.family}>
              <Text style={styles.familyTitle}>{family.toUpperCase()}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.tilesScroll} contentContainerStyle={styles.tiles}>
                {ed.library.filter(t => t.family === family).map(t => (
                  <TemplateTile key={t.id} info={t} onPress={() => { ed.add(t.id); setMode('list'); }} />
                ))}
              </ScrollView>
            </View>
          ))}
        </ScrollView>
      ) : (
        <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {guided && ed.suggestions.length > 0 && (
            <GuideCard suggestions={ed.suggestions} pageCount={ed.specs.length} onAdd={ed.add} onClose={() => setGuided(false)} />
          )}
          {ed.placed.map((pl, i) => {
            const spec = pl.spec !== null ? ed.specs[pl.spec] : undefined;
            const specIndex = pl.spec;
            if (!spec || specIndex === null || !ed.source) {
              return (
                <PageRow
                  key={pl.page.id}
                  number={i + 1}
                  page={pl.page}
                  title={pl.page.kind === 'back' ? 'Quatrième de couverture' : pl.page.kind === 'notes' ? 'Nos notes' : 'Photos'}
                  detail={pl.page.kind === 'back' ? 'Toujours en dernière page' : 'Ajoutée pour l’impression'}
                  locked
                  onPress={pl.page.kind === 'photo' ? () => setPageIndex(i) : undefined}
                />
              );
            }
            const label = specLabel(ed.source, spec);
            const isCover = spec.t === 'cover';
            const styleAction = specStyles(spec).length > 0 ? { label: 'changer', onPress: () => chooseStyle(specIndex, spec) } : null;
            const textAction = spec.t === 'text' ? { label: editingText === specIndex ? 'fermer' : 'modifier', onPress: () => setEditingText(editingText === specIndex ? null : specIndex) } : null;
            return (
              <View key={pl.page.id} style={styles.rowWrap}>
                <PageRow
                  number={i + 1}
                  page={pl.page}
                  title={label.title}
                  detail={label.detail}
                  action={styleAction ?? textAction}
                  canUp={specIndex > 1}
                  canDown={specIndex < ed.specs.length - 1}
                  onUp={isCover ? undefined : () => ed.move(specIndex, -1)}
                  onDown={isCover ? undefined : () => ed.move(specIndex, 1)}
                  onRemove={isCover ? undefined : () => ed.remove(specIndex)}
                  onPress={() => setPageIndex(i)}
                />
                {spec.t === 'text' && editingText === specIndex && (
                  <View style={styles.textEdit}>
                    <TextInput
                      style={styles.textTitle}
                      value={spec.title}
                      onChangeText={title => ed.replace(specIndex, { ...spec, title })}
                      placeholder="Titre de la page"
                      placeholderTextColor={Colors.textTertiary}
                      maxLength={60}
                    />
                    <TextInput
                      style={styles.textBody}
                      value={spec.body}
                      onChangeText={body => ed.replace(specIndex, { ...spec, body })}
                      placeholder="Raconte ce qu’on retiendra du voyage…"
                      placeholderTextColor={Colors.textTertiary}
                      multiline
                      maxLength={2000}
                    />
                  </View>
                )}
              </View>
            );
          })}
          <View style={styles.resets}>
            {(ed.isCustom || ed.dirty) && (
              <TouchableOpacity onPress={confirmReset} style={styles.reset}><Text style={styles.resetText}>Revenir au magazine proposé par HAKO</Text></TouchableOpacity>
            )}
            {!guided && (
              <TouchableOpacity onPress={confirmBlank} style={styles.reset}><Text style={styles.resetText}>Repartir de zéro, avec de l’aide</Text></TouchableOpacity>
            )}
          </View>
        </ScrollView>
      )}

      {/* Barre du bas : retour · Ajouter une page · Valider (cachée pendant la saisie) */}
      {keyboard === 0 && <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        <AnimatedPressable style={styles.round} onPress={leave} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name={BACK_ICON} size={24} color={Colors.textPrimary} />
        </AnimatedPressable>
        {mode === 'list' && (
          <>
            <AnimatedPressable style={styles.addBtn} onPress={() => setMode('add')} accessibilityRole="button">
              <Ionicons name="add" size={20} color={Colors.textPrimary} />
              <Text style={styles.addText}>Ajouter</Text>
            </AnimatedPressable>
            <AnimatedPressable style={[styles.validate, (!ed.dirty || ed.saving) && styles.disabled]} onPress={() => { void validate(); }} disabled={!ed.dirty || ed.saving} haptic="success" accessibilityRole="button">
              {ed.saving ? <ActivityIndicator color={Colors.textInverted} /> : <Text style={styles.validateText}>Valider</Text>}
            </AnimatedPressable>
          </>
        )}
      </View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  head: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, paddingBottom: Spacing.sm2, gap: Spacing.xs },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  link: { ...Typography.button, color: Colors.accent },
  sub: { ...Typography.body, color: Colors.textMuted },
  loader: { marginTop: Spacing.xxl },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.xs, gap: Spacing.sm2 },
  rowWrap: { gap: Spacing.sm },
  textEdit: { gap: Spacing.sm, padding: Spacing.md, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card },
  textTitle: { ...Typography.cardTitle, color: Colors.textPrimary, paddingVertical: Spacing.xs },
  textBody: { ...Typography.body, color: Colors.textPrimary, minHeight: Spacing.xxl * 3, textAlignVertical: 'top' },
  resets: { alignItems: 'center', paddingTop: Spacing.sm },
  reset: { alignSelf: 'center', padding: Spacing.sm2 },
  resetText: { ...Typography.chip, color: Colors.textMuted, textDecorationLine: 'underline' },
  family: { gap: Spacing.sm2, marginBottom: Spacing.sm },
  familyTitle: { ...Typography.displayLabel, color: Colors.textPrimary },
  tilesScroll: { marginHorizontal: -Spacing.md2 },
  tiles: { gap: Spacing.md, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.sm },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingTop: Spacing.md, paddingHorizontal: Spacing.md2,
  },
  round: {
    width: ROUND, height: ROUND, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  addBtn: {
    flex: 1, height: ROUND, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs,
    borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary, backgroundColor: Colors.background, ...Shadows.card,
  },
  addText: { ...Typography.button, color: Colors.textPrimary },
  validate: { flex: 1, height: ROUND, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', ...Shadows.card },
  validateText: { ...Typography.button, color: Colors.textInverted },
  disabled: { opacity: 0.4 },
});
