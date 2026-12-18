// HAKO — « Coup de main » de l'éditeur du magazine (partir de zéro)
// Les prochaines pages conseillées, dans l'ordre d'un numéro, avec une
// phrase pour chacune. Toucher une ligne ajoute la page à la fin du numéro.

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { TEMPLATE_ICON } from '@/components/magazine/TemplateTile';
import { GuideSuggestion } from '@/utils/magazine';

const ICON_BOX = 40;
const ADD = 32;

interface Props {
  suggestions: GuideSuggestion[];
  pageCount: number;
  onAdd: (id: GuideSuggestion['id']) => void;
  onClose: () => void;
}

export function GuideCard({ suggestions, pageCount, onAdd, onClose }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="sparkles" size={16} color={Colors.accent} />
        <Text style={styles.title}>{pageCount <= 2 ? 'On commence par quoi ?' : 'Et ensuite ?'}</Text>
        <TouchableOpacity onPress={onClose} hitSlop={Spacing.sm} accessibilityRole="button" accessibilityLabel="Masquer les conseils">
          <Ionicons name="close" size={18} color={Colors.textMuted} />
        </TouchableOpacity>
      </View>
      <Text style={styles.sub}>HAKO te conseille les pages suivantes et les remplit avec vos photos et vos souvenirs.</Text>
      {suggestions.map(s => (
        <TouchableOpacity key={s.id} style={styles.row} onPress={() => onAdd(s.id)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Ajouter : ${s.label}`}>
          <View style={styles.icon}><Ionicons name={TEMPLATE_ICON[s.id]} size={20} color={Colors.textPrimary} /></View>
          <View style={styles.flex}>
            <Text style={styles.label}>{s.label}</Text>
            <Text style={styles.hint}>{s.hint}</Text>
          </View>
          <View style={styles.add}><Ionicons name="add" size={18} color={Colors.textInverted} /></View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm2, padding: Spacing.md, borderRadius: Radii.lg, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.cardTitle, color: Colors.textPrimary, flex: 1 },
  sub: { ...Typography.bodySmall, color: Colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingTop: Spacing.sm2, borderTopWidth: 1, borderTopColor: Colors.line },
  icon: { width: ICON_BOX, height: ICON_BOX, borderRadius: Radii.sm / 2, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: Spacing.xs / 2 },
  label: { ...Typography.button, color: Colors.textPrimary },
  hint: { ...Typography.bodySmall, color: Colors.textMuted },
  add: { width: ADD, height: ADD, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
});
