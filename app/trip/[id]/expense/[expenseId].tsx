// HAKO — Fiche « Dépense » : montant, qui a payé, pour qui (part de chacun),
// puis « Modifier » (même formulaire que l'ajout, prérempli) ou « Supprimer ».
// Ouverte en touchant une dépense dans Budget.

import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { CreateTripHeader, SectionLabel, StepActions, createCardStyles as card, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { useExpenseDetail } from '@/hooks/useExpenseDetail';
import { categoryMeta } from '@/types/budget';

const AVATAR = 40;
const ICON_BUBBLE = 44;
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function euros(n: number): string {
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
}

/** « mardi 4 mai » (date locale, sans fuseau). */
function longDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const date = new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export default function ExpenseDetailScreen() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const e = useExpenseDetail(tripId, expenseId ?? '');
  const x = e.expense;

  const edit = () => router.push({ pathname: '/trip/[id]/expense/new', params: { id: tripId, expenseId: expenseId ?? '' } });
  const confirmDelete = () => {
    if (!x) return;
    Alert.alert('Supprimer cette dépense ?', `« ${x.title} » sera supprimée pour tout le groupe.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive',
        onPress: () => { void e.remove().then(err => { if (err) Alert.alert('Oups', err); else router.back(); }); },
      },
    ]);
  };

  if (!x) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        {e.error ? <Text style={styles.muted}>Dépense introuvable.</Text> : <ActivityIndicator color={Colors.primary} />}
      </View>
    );
  }

  const meta = categoryMeta(x.category);
  const payer = e.member(x.paidBy);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Dépense" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        {/* Montant et titre */}
        <Animated.View entering={FadeInDown.duration(Motion.enter)} style={styles.hero}>
          <View style={styles.catBubble}><Ionicons name={meta.icon} size={22} color={Colors.white} /></View>
          <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>{euros(x.amount)}</Text>
          <Text style={styles.title} numberOfLines={2}>{x.title}</Text>
          <Text style={styles.muted}>{meta.label}{x.date ? ` · ${longDay(x.date)}` : ''}</Text>
        </Animated.View>

        {/* Qui a payé */}
        <View style={styles.section}>
          <SectionLabel>Payé par</SectionLabel>
          <View style={[card.whiteCard, styles.flat, styles.row]}>
            <MemberAvatar member={{ avatar_url: payer?.avatarUrl ?? null, nickname: payer?.nickname ?? 'Membre' }} size={AVATAR} />
            <Text style={styles.rowTitle}>{e.name(x.paidBy)}</Text>
            <Text style={styles.rowAmount}>{euros(x.amount)}</Text>
          </View>
        </View>

        {/* Pour qui */}
        <View style={styles.section}>
          <SectionLabel>{`Pour ${x.splits.length} ${x.splits.length > 1 ? 'personnes' : 'personne'}`}</SectionLabel>
          <View style={[card.whiteCard, styles.flat, styles.list]}>
            {x.splits.map((sp, i) => {
              const m = e.member(sp.userId);
              return (
                <View key={sp.userId} style={[styles.row, styles.rowInList, i > 0 && styles.rowBorder]}>
                  <MemberAvatar member={{ avatar_url: m?.avatarUrl ?? null, nickname: m?.nickname ?? 'Membre' }} size={AVATAR} />
                  <Text style={styles.rowTitle}>{e.name(sp.userId)}</Text>
                  <Text style={styles.rowAmount}>{euros(sp.amount)}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <AnimatedPressable style={styles.delete} onPress={confirmDelete} disabled={e.deleting} accessibilityRole="button">
          <Ionicons name="trash-outline" size={18} color={Colors.negative} />
          <Text style={styles.deleteText}>{e.deleting ? 'Suppression…' : 'Supprimer la dépense'}</Text>
        </AnimatedPressable>
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={edit}
        label="Modifier"
        icon="create-outline"
        variant="dark"
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flat: { ...Shadows.none, borderWidth: 1, borderColor: Colors.line },
  root: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.lg, gap: Spacing.lg },
  hero: { alignItems: 'center', gap: Spacing.xs },
  catBubble: {
    width: ICON_BUBBLE, height: ICON_BUBBLE, borderRadius: Radii.full, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm,
  },
  amount: { ...Typography.displayAmount, color: Colors.textPrimary },
  title: { ...Typography.cardTitle, color: Colors.textInk, textTransform: 'uppercase', textAlign: 'center' },
  muted: { ...Typography.bodySmall, color: Colors.textMuted },
  section: { gap: Spacing.sm2 - 2 },
  list: { paddingHorizontal: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, padding: Spacing.sm2 },
  rowInList: { paddingHorizontal: 0 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  rowTitle: { flex: 1, ...Typography.rowTitle, color: Colors.textInk },
  rowAmount: { ...Typography.chip, color: Colors.textInk },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, paddingVertical: Spacing.md },
  deleteText: { ...Typography.chip, color: Colors.negative },
});
