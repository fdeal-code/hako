// HAKO — Barre du bas de la fiche d'un logement ou d'une activité
// Retour, un bouton rond secondaire (Bof, Voir l'annonce, Billets…) et
// l'action principale du moment (Je préfère, Partant, J'ai réservé…).
// En mode « montant », la barre devient la saisie du total payé.

import { ComponentProps, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { KEYBOARD_DONE_ID } from '@/components/ui/KeyboardDone';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { BACK_ICON } from '@/components/ui/NavButton';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const ACTION_SIZE = 64;

export interface BarAction {
  label: string;
  icon: IoniconName;
  onPress: () => void;
  /** accent (orange), dark (noir) ou outlined (déjà fait : contour orange) */
  variant: 'accent' | 'dark' | 'outlined';
}

export interface BarSecondary {
  icon: IoniconName;
  label: string;
  onPress: () => void;
  active?: boolean;
}

interface OptionActionBarProps {
  bottomInset: number;
  onBack: () => void;
  secondary: BarSecondary | null;
  main: BarAction | null;
  busy: boolean;
  /** Saisie du montant payé (« J'ai réservé ») */
  amount: { initial: string; onConfirm: (value: string | null) => void; onCancel: () => void } | null;
}

export function OptionActionBar(p: OptionActionBarProps) {
  const [value, setValue] = useState(p.amount?.initial ?? '');
  const keyboard = useKeyboardHeight();
  const pad = keyboard > 0 ? { bottom: keyboard, paddingBottom: Spacing.sm } : { paddingBottom: Math.max(p.bottomInset, Spacing.md) };

  // Clavier ouvert pour la discussion ou la note : la barre s'efface
  if (keyboard > 0 && !p.amount) return null;

  if (p.amount) {
    const amount = p.amount;
    return (
      <View style={[styles.bar, pad]}>
        <TouchableOpacity style={styles.round} onPress={amount.onCancel} accessibilityLabel="Annuler">
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.amountRow}>
          <TextInput inputAccessoryViewID={KEYBOARD_DONE_ID}
            style={styles.amountInput}
            placeholder="Total payé (€)"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={value}
            onChangeText={setValue}
            autoFocus
          />
          <TouchableOpacity style={styles.skip} onPress={() => amount.onConfirm(null)} disabled={p.busy}>
            <Text style={styles.skipText}>Passer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ok} onPress={() => amount.onConfirm(value)} disabled={p.busy} accessibilityLabel="Valider">
            {p.busy ? <ActivityIndicator color={Colors.textInverted} /> : <Ionicons name="checkmark" size={22} color={Colors.textInverted} />}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.bar, pad]}>
      <AnimatedPressable style={styles.round} onPress={p.onBack} scaleTo={Motion.pressScaleSmall} accessibilityRole="button" accessibilityLabel="Retour">
        <Ionicons name={BACK_ICON} size={24} color={Colors.textPrimary} />
      </AnimatedPressable>
      {p.secondary && (
        <AnimatedPressable
          style={[styles.round, p.secondary.active && styles.roundOn]}
          onPress={p.secondary.onPress}
          scaleTo={Motion.pressScaleSmall}
          disabled={p.busy}
          accessibilityRole="button"
          accessibilityLabel={p.secondary.label}
          accessibilityState={{ selected: !!p.secondary.active }}
        >
          <Ionicons name={p.secondary.icon} size={22} color={p.secondary.active ? Colors.textInverted : Colors.textPrimary} />
        </AnimatedPressable>
      )}
      {p.main && (
        <AnimatedPressable
          style={[styles.cta, p.main.variant === 'accent' && styles.ctaAccent, p.main.variant === 'outlined' && styles.ctaOutlined]}
          onPress={p.main.onPress}
          disabled={p.busy}
          haptic="success"
          accessibilityRole="button"
        >
          {p.busy ? <ActivityIndicator color={p.main.variant === 'outlined' ? Colors.accent : Colors.textInverted} /> : (
            <>
              <Ionicons name={p.main.icon} size={22} color={p.main.variant === 'outlined' ? Colors.accent : Colors.textInverted} />
              <Text style={[styles.ctaText, p.main.variant === 'outlined' && styles.ctaTextOutlined]} numberOfLines={1}>{p.main.label}</Text>
            </>
          )}
        </AnimatedPressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm2, paddingTop: Spacing.md, paddingHorizontal: Spacing.md2,
  },
  round: {
    width: ACTION_SIZE, height: ACTION_SIZE, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.primary,
    backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', ...Shadows.lg,
  },
  roundOn: { backgroundColor: Colors.primary },
  cta: {
    flex: 1, height: ACTION_SIZE, paddingHorizontal: Spacing.lg, borderRadius: Radii.full, backgroundColor: Colors.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, ...Shadows.lg,
  },
  ctaAccent: { backgroundColor: Colors.accent },
  ctaOutlined: { backgroundColor: Colors.background, borderWidth: 2, borderColor: Colors.accent },
  ctaText: { ...Typography.button, color: Colors.textInverted },
  ctaTextOutlined: { color: Colors.accent },
  amountRow: {
    flex: 1, height: ACTION_SIZE, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingLeft: Spacing.md, paddingRight: Spacing.xs, borderRadius: Radii.full, backgroundColor: Colors.surface, ...Shadows.lg,
  },
  amountInput: { flex: 1, ...Typography.button, color: Colors.textInk },
  skip: { paddingHorizontal: Spacing.sm },
  skipText: { ...Typography.chip, color: Colors.textMuted },
  ok: { width: ACTION_SIZE - Spacing.sm, height: ACTION_SIZE - Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
});
