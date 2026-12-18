// HAKO — Éditeur de page · les textes (page plein écran blanche)
// Un champ par texte de la page (titre, sous-titre, légende…), pré-rempli
// avec ce qui est imprimé. Effacer un champ remet le texte de HAKO.
// Le texte touché sur la page arrive déjà sélectionné (clavier ouvert).

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { createCardStyles, StepActions, stepActionsSpace, StepTitle } from '@/components/createTrip/CreateTripChrome';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { PageTextKey } from '@/types/magazine';
import { PageTextField } from '@/utils/magazineHtml';

const FIELD_HEIGHT = 56;
const BODY_LINES = 8;

interface PageTextsPageProps {
  fields: PageTextField[];
  focus: PageTextKey | null;
  onChange: (key: PageTextKey, value: string) => void;
  onClose: () => void;
}

export function PageTextsPage({ fields, focus, onChange, onClose }: PageTextsPageProps) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const [active, setActive] = useState<PageTextKey | null>(focus ?? fields[0]?.key ?? null);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) + keyboard }]}
        showsVerticalScrollIndicator={false}
      >
        <StepTitle title="Les textes" subtitle="Réécris-les comme tu veux. Un champ vide reprend le texte de HAKO." />
        {fields.map(f => (
          <View key={f.key} style={styles.block}>
            <Text style={styles.label}>{f.label}</Text>
            <View style={[createCardStyles.whiteCard, styles.field, active === f.key && styles.fieldActive]}>
              <TextInput
                style={[styles.input, f.multiline && styles.multiline, f.key === 'body' && styles.body]}
                defaultValue={f.value}
                onChangeText={v => onChange(f.key, v)}
                onFocus={() => setActive(f.key)}
                autoFocus={f.key === focus}
                multiline={f.multiline}
                maxLength={f.max}
                placeholder={f.label}
                placeholderTextColor={Colors.textTertiary}
                selectionColor={Colors.accent}
                returnKeyType={f.multiline ? 'default' : 'done'}
              />
            </View>
          </View>
        ))}
      </ScrollView>
      <StepActions onBack={onClose} onNext={onClose} label="Valider" icon="checkmark" bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: Colors.surface },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, gap: Spacing.lg },
  block: { gap: Spacing.sm },
  label: { ...Typography.chip, color: Colors.textMuted },
  field: { minHeight: FIELD_HEIGHT, justifyContent: 'center', paddingHorizontal: Spacing.md, borderRadius: Radii.sm + Spacing.xs, borderWidth: 1, borderColor: Colors.line },
  fieldActive: { borderWidth: 2, borderColor: Colors.accent },
  input: { ...Typography.cardTitle, color: Colors.textPrimary, paddingVertical: Spacing.md },
  multiline: { textAlignVertical: 'top' },
  body: { minHeight: Typography.cardTitle.fontSize * 1.5 * BODY_LINES },
});
