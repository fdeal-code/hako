// HAKO — Discussion sur la fiche d'un logement ou d'une activité
// Les commentaires du groupe (en direct), un champ pour écrire ; appui long
// sur un de ses messages pour le supprimer.

import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { useWishComments } from '@/hooks/useWishComments';

const AVATAR = 32;
const SEND_SIZE = 40;

function when(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('fr', { day: 'numeric', month: 'short' });
}

export function OptionComments({ wishId, me, onFocus }: { wishId: string; me: string; onFocus?: () => void }) {
  const { comments, sending, send, remove } = useWishComments(wishId, me || null);
  const [text, setText] = useState('');

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    const error = await send(value);
    if (error) { setText(value); Alert.alert('Oups', error); }
  };

  const confirmDelete = (id: string) => Alert.alert('Supprimer ce message ?', undefined, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { void remove(id).then(err => { if (err) Alert.alert('Oups', err); }); } },
  ]);

  return (
    <View style={styles.section}>
      <Text style={styles.label}>DISCUSSION{comments.length > 0 ? ` · ${comments.length}` : ''}</Text>
      <View style={styles.card}>
        {comments.length === 0 && <Text style={styles.empty}>Pas encore de message. Un avis, une question ? Lance la discussion.</Text>}
        {comments.map(c => {
          const mine = c.user_id === me;
          return (
            <TouchableOpacity
              key={c.id}
              style={styles.row}
              activeOpacity={mine ? 0.7 : 1}
              onLongPress={mine ? () => confirmDelete(c.id) : undefined}
            >
              <MemberAvatar member={{ avatar_url: c.author?.avatar_url ?? null, nickname: c.author?.nickname ?? '?' }} size={AVATAR} />
              <View style={styles.bubble}>
                <View style={styles.meta}>
                  <Text style={styles.name}>{mine ? 'Toi' : c.author?.nickname ?? 'Membre'}</Text>
                  <Text style={styles.date}>{when(c.created_at)}</Text>
                </View>
                <Text style={styles.text}>{c.content}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Écrire au groupe…"
            placeholderTextColor={Colors.textSecondary}
            value={text}
            onChangeText={setText}
            returnKeyType="send"
            onSubmitEditing={() => { void submit(); }}
            onFocus={onFocus}
          />
          <TouchableOpacity
            style={[styles.send, !text.trim() && styles.sendOff]}
            onPress={() => { void submit(); }}
            disabled={!text.trim() || sending}
            activeOpacity={0.85}
            accessibilityLabel="Envoyer"
          >
            <Ionicons name="send" size={16} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm2 },
  label: { ...Typography.displayLabel, color: Colors.textMuted },
  card: { gap: Spacing.sm2, padding: Spacing.md, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card },
  empty: { ...Typography.body, color: Colors.textMuted },
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  bubble: { flex: 1, gap: 2, padding: Spacing.sm2, borderRadius: Radii.sm, backgroundColor: Colors.background },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  name: { ...Typography.chip, color: Colors.textInk },
  date: { ...Typography.bodySmall, color: Colors.textSecondary },
  text: { ...Typography.body, color: Colors.textInk },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  input: {
    flex: 1, ...Typography.body, color: Colors.textInk,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm2, borderRadius: Radii.full, backgroundColor: Colors.background,
  },
  send: { width: SEND_SIZE, height: SEND_SIZE, borderRadius: Radii.full, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
});
