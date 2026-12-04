// HAKO — Bouton « OK » au-dessus des claviers numériques (iPhone)
// Les pavés numériques d'iOS (montants, prix) n'ont pas de touche pour
// fermer le clavier. Ce bandeau est monté une fois (app/_layout.tsx) ; les
// champs numériques s'y rattachent avec inputAccessoryViewID={KEYBOARD_DONE_ID}.
// Android : sans effet (le clavier numérique a déjà sa touche).

import { InputAccessoryView, Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Colors, Spacing, Typography } from '@/constants/theme';

export const KEYBOARD_DONE_ID = 'hako-keyboard-done';

export function KeyboardDoneAccessory() {
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE_ID}>
      <View style={styles.bar}>
        <TouchableOpacity onPress={() => Keyboard.dismiss()} hitSlop={Spacing.sm} accessibilityRole="button" accessibilityLabel="Fermer le clavier">
          <Text style={styles.done}>OK</Text>
        </TouchableOpacity>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', justifyContent: 'flex-end',
    paddingHorizontal: Spacing.md2, paddingVertical: Spacing.sm2,
    backgroundColor: Colors.surfaceAlt, borderTopWidth: 1, borderTopColor: Colors.line,
  },
  done: { ...Typography.button, color: Colors.accent },
});
