// HAKO — Éditeur d'une page du magazine (maquette « Magazine · Éditeur de
// page », Figma 948:5016). La page en grand : on touche une photo ou un
// texte pour le changer (contour pointillé braise). Dessous : Modèle (style
// de la page), Photos, Textes, supprimer ; la bande de toutes les pages pour
// passer de l'une à l'autre ; « Terminé ».
// Les photos et textes s'ouvrent en pages plein écran blanches.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, LayoutChangeEvent, ScrollView, StyleSheet, Text, TouchableOpacity, View, type ScrollViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { PageTextsPage } from '@/components/magazine/PageTextsPage';
import { PageThumb } from '@/components/magazine/PageThumb';
import { PhotoPickerPage } from '@/components/magazine/PhotoPickerPage';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { BACK_ICON } from '@/components/ui/NavButton';
import { useMagazineEditor } from '@/hooks/useMagazineEditor';
import { PageTextKey } from '@/types/magazine';
import { specStyles } from '@/utils/magazine';
import { PAGE_H, PAGE_W, pageTextFields, photoSlots } from '@/utils/magazineHtml';

type Editor = ReturnType<typeof useMagazineEditor>;
type Panel = { kind: 'photos'; slot: number } | { kind: 'texts'; focus: PageTextKey | null } | null;

const ROUND = 48;
const CHIP = 40;
const CTA = 56;
const STRIP_W = 50;
const MAX_PAGE_W = 300;

interface PageEditorProps {
  ed: Editor;
  index: number;
  onIndex: (index: number) => void;
  onBack: () => void;
  onDone: () => void;
}

export function PageEditor({ ed, index, onIndex, onBack, onDone }: PageEditorProps) {
  const insets = useSafeAreaInsets();
  // Ce qu'on a touché sur la page (« photo:0 », « text:title ») ; oublié en changeant de page
  const [selection, setSelection] = useState<{ index: number; key: string } | null>(null);
  const selected = selection?.index === index ? selection.key : null;
  const setSelected = (key: string | null) => setSelection(key ? { index, key } : null);
  const [panel, setPanel] = useState<Panel>(null);
  const [band, setBand] = useState({ width: 0, height: 0 });
  const strip = useRef<ScrollViewInstance>(null);

  const pl = ed.placed[index];
  const total = ed.placed.length;
  const spec = pl && pl.spec !== null ? ed.specs[pl.spec] : undefined;
  const slots = pl && ed.source ? photoSlots(ed.source, pl.page) : [];
  const fields = pl && ed.source && spec ? pageTextFields(ed.source, pl.page) : [];
  const styles_ = spec ? specStyles(spec) : [];
  const padded = !!pl && pl.spec === null && pl.page.kind === 'photo';
  // La sélection est dessinée dans la page elle-même : le HTML ne change qu'avec la page
  const { pageHtml } = ed;
  const html = useMemo(() => pageHtml(index, null), [pageHtml, index]);
  const locked = !spec;

  // Nouvelle page : on centre sa vignette dans la bande
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, index * (STRIP_W + Spacing.sm) - STRIP_W * 2), animated: true });
  }, [index]);

  if (!pl || !ed.source) return null;

  // La page en grand : aussi large que possible dans la nappe sable, au format A4
  const pageW = Math.min(MAX_PAGE_W, band.width - Spacing.xl * 2, ((band.height - Spacing.md2 * 2) * PAGE_W) / PAGE_H);

  const touch = (key: string) => {
    if (locked) return;
    if (key.startsWith('photo:')) {
      const slot = Number(key.slice(6));
      setSelected(key);
      setPanel({ kind: 'photos', slot: Number.isFinite(slot) ? slot : 0 });
    } else if (key.startsWith('text:')) {
      setSelected(key);
      setPanel({ kind: 'texts', focus: key.slice(5) as PageTextKey });
    } else {
      setSelected(null);
    }
  };

  const openPhotos = () => {
    const slot = selected?.startsWith('photo:') ? Number(selected.slice(6)) : 0;
    setPanel({ kind: 'photos', slot });
  };

  const chooseStyle = () => {
    if (!spec || pl.spec === null) return;
    const specIndex = pl.spec;
    Alert.alert('Changer le modèle', undefined, [
      ...styles_.map(o => ({ text: o.label, onPress: () => ed.replace(specIndex, o.spec) })),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  const remove = () => {
    if (pl.spec === null || pl.spec === 0) return;
    const specIndex = pl.spec;
    Alert.alert('Supprimer cette page ?', 'Tu pourras la rajouter avec « Ajouter ».', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => { ed.remove(specIndex); onIndex(Math.max(0, index - 1)); } },
    ]);
  };

  const keep = () => {
    if (!ed.adopt(index)) return;
    // La page gardée prend la place de la première page ajoutée par HAKO
    const first = ed.placed.findIndex(p => p.spec === null);
    if (first >= 0) onIndex(first);
  };

  const pickPhoto = (photoId: string) => {
    if (panel?.kind !== 'photos') return;
    ed.setPhoto(index, panel.slot, photoId);
    setPanel(null);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* En-tête : retour · Page 6 / 10 */}
      <View style={styles.head}>
        <AnimatedPressable style={styles.back} onPress={onBack} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name={BACK_ICON} size={22} color={Colors.textPrimary} />
        </AnimatedPressable>
        <Text style={styles.counter}>Page {index + 1} / {total}</Text>
        <View style={styles.spacer} />
      </View>

      {/* La page, touchable */}
      <View style={styles.band} onLayout={(ev: LayoutChangeEvent) => setBand(ev.nativeEvent.layout)}>
        {pageW > 0 && (
          <View style={styles.page}>
            <MagazinePageView html={html} width={pageW} onTouchElement={touch} />
          </View>
        )}
        <Text style={styles.hint}>
          {padded ? 'Page ajoutée par HAKO pour l’impression' : locked ? 'Cette page est toujours la dernière' : 'Touche une photo ou un texte pour le changer'}
        </Text>
      </View>

      {/* Modèle · Photos · Textes · supprimer — ou « Garder cette page » */}
      {padded ? (
        <View style={styles.tools}>
          <AnimatedPressable style={[styles.chip, styles.chipOn, styles.keep]} onPress={keep} accessibilityRole="button">
            <Ionicons name="create-outline" size={16} color={Colors.textInverted} />
            <Text style={[styles.chipText, styles.chipTextOn]}>Garder cette page pour la modifier</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <View style={styles.tools}>
          <Chip icon="document-text-outline" label="Modèle" disabled={styles_.length === 0} onPress={chooseStyle} />
          <Chip icon="image-outline" label="Photos" on={!!selected?.startsWith('photo:')} disabled={locked || slots.length === 0} onPress={openPhotos} />
          <Chip icon="pencil-outline" label="Textes" on={!!selected?.startsWith('text:')} disabled={fields.length === 0} onPress={() => setPanel({ kind: 'texts', focus: null })} />
          <AnimatedPressable
            style={[styles.trash, (locked || pl.spec === 0) && styles.disabled]}
            onPress={remove}
            disabled={locked || pl.spec === 0}
            scaleTo={Motion.pressScaleSmall}
            accessibilityRole="button"
            accessibilityLabel="Supprimer la page"
          >
            <Ionicons name="trash-outline" size={20} color={Colors.textPrimary} />
          </AnimatedPressable>
        </View>
      )}

      {/* Toutes les pages */}
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={styles.stripScroll} contentContainerStyle={styles.strip}>
        {ed.placed.map((p, i) => (
          <TouchableOpacity
            key={p.page.id}
            onPress={() => onIndex(i)}
            activeOpacity={0.85}
            style={[styles.thumb, i === index && styles.thumbOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: i === index }}
            accessibilityLabel={`Page ${i + 1}`}
          >
            <PageThumb page={p.page} width={STRIP_W} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        <AnimatedPressable style={[styles.cta, ed.saving && styles.disabled]} onPress={onDone} disabled={ed.saving} haptic="success" accessibilityRole="button">
          <Text style={styles.ctaText}>{ed.saving ? 'Enregistrement…' : 'Terminé'}</Text>
        </AnimatedPressable>
      </View>

      {panel?.kind === 'photos' && (
        <PhotoPickerPage
          photos={ed.photos}
          slots={slots}
          slot={Math.min(panel.slot, Math.max(0, slots.length - 1))}
          onSlot={slot => { setSelected(`photo:${slot}`); setPanel({ kind: 'photos', slot }); }}
          onPick={pickPhoto}
          onClose={() => setPanel(null)}
        />
      )}
      {panel?.kind === 'texts' && (
        <PageTextsPage
          fields={fields}
          focus={panel.focus}
          onChange={(key, value) => ed.setText(index, key, value)}
          onClose={() => { setPanel(null); setSelected(null); }}
        />
      )}
    </View>
  );
}

function Chip({ icon, label, on = false, disabled = false, onPress }: {
  icon: 'document-text-outline' | 'image-outline' | 'pencil-outline'; label: string; on?: boolean; disabled?: boolean; onPress: () => void;
}) {
  return (
    <AnimatedPressable
      style={[styles.chip, on && styles.chipOn, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      scaleTo={Motion.pressScaleSmall}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: on }}
    >
      <Ionicons name={icon} size={16} color={on ? Colors.white : Colors.textPrimary} />
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: Colors.background },
  head: { height: CTA, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md2 },
  back: {
    width: ROUND, height: ROUND, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  spacer: { width: ROUND },
  counter: { ...Typography.cardTitle, color: Colors.textMuted },
  band: { flex: 1, marginTop: Spacing.sm2, backgroundColor: Colors.line, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  page: { ...Shadows.card },
  hint: { ...Typography.bodySmall, color: Colors.textMuted },
  tools: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md2, paddingTop: Spacing.md },
  chip: {
    height: CHIP, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2, paddingHorizontal: Spacing.sm2 + 2,
    borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary, backgroundColor: Colors.surface,
  },
  chipOn: { backgroundColor: Colors.primary },
  chipText: { ...Typography.filter, fontWeight: Typography.chip.fontWeight, color: Colors.textPrimary },
  chipTextOn: { color: Colors.white },
  keep: { flex: 1, justifyContent: 'center' },
  trash: {
    width: CHIP, height: CHIP, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.card,
  },
  disabled: { opacity: 0.4 },
  stripScroll: { flexGrow: 0, marginTop: Spacing.md },
  strip: { gap: Spacing.sm, paddingHorizontal: Spacing.md2, alignItems: 'flex-start', paddingBottom: Spacing.xs },
  thumb: { borderWidth: 3, borderColor: Colors.background, borderRadius: Radii.sm / 4 },
  thumbOn: { borderColor: Colors.accent },
  actions: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.sm2 },
  cta: { height: CTA, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', ...Shadows.card },
  ctaText: { ...Typography.button, color: Colors.textInverted },
});
