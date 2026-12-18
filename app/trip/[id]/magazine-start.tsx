// HAKO — Magazine · Partir de zéro, avec de l'aide
// Pas à pas : d'abord la couverture (Photo, Grille, Typo), puis HAKO propose
// les prochaines pages, déjà remplies avec vos photos et vos souvenirs. On en
// choisit une, on avance, et ainsi de suite ; « Tous les modèles » pour
// prendre autre chose. Retour = enlever la dernière page. « Terminer »
// enregistre le numéro pour le groupe (retouchable ensuite dans l'éditeur).

import { Alert, ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { SectionLabel, StepActions, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { MagazinePageView } from '@/components/magazine/MagazinePageView';
import { TemplateTile } from '@/components/magazine/TemplateTile';
import { useMagazineBuilder } from '@/hooks/useMagazineBuilder';
import { CoverStyle } from '@/types/magazine';
import { specLabel, TemplateInfo } from '@/utils/magazine';

const CARD_RATIO = 0.56; // largeur d'une page proposée / largeur de l'écran
const FAMILIES: TemplateInfo['family'][] = ['Photo', 'Récit', 'Groupe', 'Données'];
const COVER_INFO: Record<CoverStyle, { title: string; detail: string }> = {
  photo: { title: 'Photo', detail: 'Votre plus belle photo, en grand' },
  grid: { title: 'Grille', detail: 'Quatre photos du voyage' },
  typo: { title: 'Typo', detail: 'Le nom du voyage, en très grand' },
};

export default function MagazineStartScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const b = useMagazineBuilder(tripId);
  const cardW = Math.round(width * CARD_RATIO);
  const src = b.source;

  const back = () => { if (!b.back()) router.back(); };
  const finish = async () => {
    const error = await b.finish();
    if (error) Alert.alert('Oups', error);
    else router.back();
  };

  const title = b.coverStep ? 'Choisis ta couverture' : b.step === 1 ? 'On commence par quoi ?' : 'Et ensuite ?';
  const sub = b.coverStep
    ? 'Ton magazine part de là. Tu pourras la changer plus tard.'
    : 'HAKO te propose les pages qui vont bien ensuite, déjà remplies avec vos photos et vos souvenirs. Touche celle que tu veux.';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <Text style={styles.eyebrow}>{b.coverStep ? 'ÉTAPE 1' : `ÉTAPE ${b.step + 1} · ${b.pageCount} PAGES`}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{sub}</Text>
        </View>

        {b.loading ? <ActivityIndicator color={Colors.accent} style={styles.loader} /> : (
          <>
            {/* Les pages proposées (ou les couvertures) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cardsScroll} contentContainerStyle={styles.cards} snapToInterval={cardW + Spacing.md} decelerationRate="fast">
              {b.coverStep
                ? b.covers.map(style => (
                  <TouchableOpacity key={style} style={{ width: cardW }} onPress={() => b.chooseCover(style)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Couverture ${COVER_INFO[style].title}`}>
                    <View style={styles.page}><MagazinePageView html={b.coverHtml(style)} width={cardW} /></View>
                    <Text style={styles.cardTitle}>{COVER_INFO[style].title}</Text>
                    <Text style={styles.cardHint}>{COVER_INFO[style].detail}</Text>
                  </TouchableOpacity>
                ))
                : b.suggestions.map(s => (
                  <TouchableOpacity key={s.id} style={{ width: cardW }} onPress={() => b.choose(s.id)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Ajouter : ${s.label}`}>
                    <View style={styles.page}><MagazinePageView html={b.templateHtml(s.id)} width={cardW} /></View>
                    <Text style={styles.cardTitle}>{s.label}</Text>
                    <Text style={styles.cardHint}>{s.hint}</Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>

            {!b.coverStep && b.suggestions.length === 0 && (
              <Text style={styles.sub}>Tu as fait le tour des pages conseillées. Ajoute ce que tu veux ci-dessous, ou termine ton magazine.</Text>
            )}

            {/* Ton magazine jusqu'ici */}
            {!b.coverStep && src && (
              <View style={styles.block}>
                <SectionLabel>TON MAGAZINE</SectionLabel>
                <View style={styles.chips}>
                  {b.specs.map((sp, i) => {
                    const label = specLabel(src, sp);
                    return (
                      <View key={`${sp.t}-${i}`} style={[styles.chip, i === b.specs.length - 1 && styles.chipLast]}>
                        <Text style={[styles.chipText, i === b.specs.length - 1 && styles.chipTextLast]} numberOfLines={1}>{label.title}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Tous les modèles */}
            {!b.coverStep && FAMILIES.map(family => (
              <View key={family} style={styles.block}>
                <SectionLabel>{family.toUpperCase()}</SectionLabel>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cardsScroll} contentContainerStyle={styles.tiles}>
                  {b.library.filter(t => t.family === family).map(t => (
                    <TemplateTile key={t.id} info={t} onPress={() => b.choose(t.id)} />
                  ))}
                </ScrollView>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <StepActions
        onBack={back}
        onNext={() => { void finish(); }}
        label={b.coverStep ? 'Choisis une couverture' : `Terminer · ${b.pageCount} pages`}
        icon="checkmark"
        variant="accent"
        disabled={b.coverStep}
        loading={b.saving}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, gap: Spacing.lg },
  head: { gap: Spacing.sm },
  eyebrow: { ...Typography.displayLabel, color: Colors.accent },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  sub: { ...Typography.body, color: Colors.textMuted },
  loader: { marginVertical: Spacing.xxl },
  cardsScroll: { marginHorizontal: -Spacing.md2 },
  cards: { gap: Spacing.md, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.sm },
  page: { borderRadius: Radii.sm / 2, overflow: 'hidden', borderWidth: 1, borderColor: Colors.line, marginBottom: Spacing.sm },
  cardTitle: { ...Typography.cardTitle, color: Colors.textPrimary },
  cardHint: { ...Typography.bodySmall, color: Colors.textMuted },
  block: { gap: Spacing.sm2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 2, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface },
  chipLast: { borderColor: Colors.accent },
  chipText: { ...Typography.chip, color: Colors.textPrimary },
  chipTextLast: { color: Colors.accent },
  tiles: { gap: Spacing.md, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.sm },
});
