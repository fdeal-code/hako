// HAKO — Carte d'une anecdote (maquette « Anecdotes · Fil »)
// Guillemet braise, la phrase, qui l'a dite (jour, lieu) et le cœur : plein
// braise quand j'ai voté, contour encre sinon. Appui long sur une de ses
// propres anecdotes pour la supprimer.

import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { Anecdote, AnecdoteMember } from '@/types/anecdote';
import { anecdoteCaption } from '@/utils/anecdotes';

const AVATAR = 28;

interface AnecdoteCardProps {
  anecdote: Anecdote;
  speaker: AnecdoteMember | null;
  me: string;
  dayNumber: number | null;
  index: number;
  /** Version compacte (récap, tuile) : sans animation d'entrée */
  compact?: boolean;
  onVote: () => void;
  onDelete?: () => void;
}

export function AnecdoteCard({ anecdote: a, speaker, me, dayNumber, index, compact = false, onVote, onDelete }: AnecdoteCardProps) {
  const voted = a.votes.includes(me);
  const name = speaker ? (speaker.id === me ? 'Toi' : speaker.nickname) : 'Quelqu’un';
  const mine = a.author_id === me;

  const confirmDelete = () => Alert.alert('Supprimer cette anecdote ?', `« ${a.content} »`, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: onDelete },
  ]);

  return (
    <Animated.View
      entering={compact ? undefined : FadeInDown.delay(Math.min(index, Motion.maxStaggerItems) * Motion.stagger).duration(Motion.enter)}
      layout={LinearTransition}
    >
      <TouchableOpacity
        style={styles.card}
        activeOpacity={mine && onDelete ? 0.9 : 1}
        onLongPress={mine && onDelete ? confirmDelete : undefined}
        accessibilityLabel={`« ${a.content} », ${name}`}
      >
        <Text style={styles.mark}>“</Text>
        <Text style={styles.quote}>{a.content}</Text>
        <View style={styles.foot}>
          <MemberAvatar member={{ avatar_url: speaker?.avatarUrl ?? null, nickname: speaker?.nickname ?? '?' }} size={AVATAR} />
          <Text style={styles.caption} numberOfLines={1}>{anecdoteCaption(name, dayNumber, a.place)}</Text>
          <AnimatedPressable
            style={[styles.vote, voted && styles.voteOn]}
            onPress={onVote}
            scaleTo={Motion.pressScaleSmall}
            haptic={voted ? undefined : 'light'}
            accessibilityRole="button"
            accessibilityState={{ selected: voted }}
            accessibilityLabel={voted ? 'Retirer mon cœur' : 'J’aime'}
          >
            <Ionicons name={voted ? 'heart' : 'heart-outline'} size={14} color={voted ? Colors.textInverted : Colors.textPrimary} />
            <Text style={[styles.voteCount, voted && styles.voteCountOn]}>{a.votes.length}</Text>
          </AnimatedPressable>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm2, paddingTop: Spacing.md + 2, paddingBottom: Spacing.md, paddingHorizontal: Spacing.md2,
    borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card,
  },
  mark: { ...Typography.quoteMark, color: Colors.accent },
  quote: { ...Typography.displayCard, color: Colors.textPrimary },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
  caption: { flex: 1, ...Typography.body, color: Colors.textMuted },
  vote: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary,
  },
  voteOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  voteCount: { ...Typography.body, fontWeight: '600', color: Colors.textPrimary },
  voteCountOn: { color: Colors.textInverted },
});
