// HAKO — Anecdotes : le carnet des phrases cultes du groupe
// (maquette « Anecdotes · Fil », page Figma « Magazine · Modèles »)
// Toutes les phrases (les plus récentes d'abord), le Top (les plus votées)
// ou un jour du voyage. Un cœur par personne ; les 4 plus votées iront dans
// le magazine. Le « + » ouvre « Nouvelle anecdote ».

import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { AnecdoteCard } from '@/components/anecdotes/AnecdoteCard';
import { FilterButton } from '@/components/ui/FilterButton';
import { BACK_ICON, floatingNavBottom, floatingNavSpace, NavButton } from '@/components/ui/NavButton';
import { useAnecdotes } from '@/hooks/useAnecdotes';
import { MAGAZINE_QUOTES } from '@/utils/anecdotes';

export default function AnecdotesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const a = useAnecdotes(tripId);
  const add = () => router.push({ pathname: '/trip/[id]/anecdote-new', params: { id: tripId } });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: floatingNavSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Anecdotes</Text>

        {a.all.length > 0 && (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll} contentContainerStyle={styles.filters}>
            <FilterButton label={`Toutes · ${a.all.length}`} active={a.filter.kind === 'all'} onPress={() => a.setFilter({ kind: 'all' })} />
            <FilterButton label="Top" active={a.filter.kind === 'top'} onPress={() => a.setFilter({ kind: 'top' })} />
            {a.days.map(day => {
              const n = a.dayNumber(day);
              return (
                <FilterButton
                  key={day}
                  label={n !== null ? `Jour ${n}` : day.slice(8, 10)}
                  active={a.filter.kind === 'day' && a.filter.day === day}
                  onPress={() => a.setFilter({ kind: 'day', day })}
                />
              );
            })}
          </ScrollView>
        )}

        {a.all.length > 0 && (
          <View style={styles.info}>
            <Ionicons name="heart" size={14} color={Colors.accent} />
            <Text style={styles.infoText}>Les {MAGAZINE_QUOTES} plus votées iront dans le magazine</Text>
          </View>
        )}

        {a.visible.map((an, i) => (
          <AnecdoteCard
            key={an.id}
            anecdote={an}
            speaker={a.member(an.speaker_id)}
            me={a.me}
            dayNumber={a.dayNumber(an.day_date)}
            index={i}
            onVote={() => { void a.toggleVote(an); }}
            onDelete={() => { void a.remove(an); }}
          />
        ))}

        {!a.loading && a.all.length === 0 && (
          <TouchableOpacity style={styles.empty} onPress={add} activeOpacity={0.85}>
            <Text style={styles.emptyMark}>“</Text>
            <Text style={styles.emptyTitle}>La première phrase culte, c’est maintenant.</Text>
            <Text style={styles.emptySub}>Un fou rire, une phrase qu’on va ressortir pendant des années : note-la en 10 secondes, le groupe vote.</Text>
          </TouchableOpacity>
        )}

        {a.error ? <Text style={styles.error}>{a.error}</Text> : null}
      </ScrollView>

      <View style={[styles.nav, { bottom: floatingNavBottom(insets.bottom) }]} pointerEvents="box-none">
        <NavButton icon={BACK_ICON} onPress={() => router.back()} />
        <NavButton icon="add" iconSize={28} variant="accent" onPress={add} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, gap: Spacing.sm2 + 2 },
  title: { ...Typography.displayTitle, color: Colors.textPrimary, marginBottom: Spacing.xs },
  filtersScroll: { marginHorizontal: -Spacing.md2 },
  filters: { gap: Spacing.sm, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.xs },
  info: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2 },
  infoText: { ...Typography.bodySmall, color: Colors.accent },
  empty: {
    gap: Spacing.sm, padding: Spacing.md2, marginTop: Spacing.sm,
    borderRadius: Radii.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.accent,
  },
  emptyMark: { ...Typography.quoteMark, color: Colors.accent },
  emptyTitle: { ...Typography.displayCard, color: Colors.textPrimary },
  emptySub: { ...Typography.body, color: Colors.textMuted },
  error: { ...Typography.body, color: Colors.negative },
  nav: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm2 + 2 },
});
