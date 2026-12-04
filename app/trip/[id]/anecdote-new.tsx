// HAKO — Nouvelle anecdote (maquette « Anecdotes · Nouvelle »)
// Ajout en 10 secondes pendant le voyage : qui a dit ça, la phrase
// (140 caractères), et « Quand ? » rempli tout seul (jour, étape, heure) ;
// toucher la pastille permet de choisir un autre jour.
// Pas de croix en haut : retour par la flèche du bas, comme partout.

import { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Motion, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { SectionLabel, StepActions, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { FilterButton } from '@/components/ui/FilterButton';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { useNewAnecdote } from '@/hooks/useNewAnecdote';

const SPEAKER_SIZE = 58;
const SELECTED_BORDER = 3;

export default function NewAnecdoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const n = useNewAnecdote(tripId);
  const [pickDay, setPickDay] = useState(false);

  const save = async () => {
    const error = await n.save();
    if (error) Alert.alert('Oups', error);
    else router.back();
  };

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior="padding">
      <ScrollView keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Nouvelle anecdote</Text>

        {/* Qui a dit ça ? */}
        <View style={styles.block}>
          <SectionLabel>QUI A DIT ÇA ?</SectionLabel>
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.speakersScroll} contentContainerStyle={styles.speakers}>
            {n.speakers.map(m => {
              const selected = n.speakerId === m.id;
              const label = m.id === n.me ? 'Toi' : m.nickname;
              return (
                <AnimatedPressable
                  key={m.id}
                  style={styles.speaker}
                  onPress={() => n.setSpeakerId(m.id)}
                  scaleTo={Motion.pressScaleSmall}
                  haptic="light"
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={label}
                >
                  <View style={[styles.ring, selected && styles.ringOn]}>
                    <MemberAvatar member={{ avatar_url: m.avatarUrl, nickname: m.nickname }} size={SPEAKER_SIZE - SELECTED_BORDER * 2} />
                  </View>
                  <Text style={[styles.speakerName, selected && styles.speakerNameOn]} numberOfLines={1}>{label}</Text>
                </AnimatedPressable>
              );
            })}
          </ScrollView>
        </View>

        {/* La phrase */}
        <View style={styles.card}>
          <Text style={styles.mark}>“</Text>
          <TextInput
            style={styles.input}
            value={n.content}
            onChangeText={n.setContent}
            placeholder="On a raté le train, mais on a gagné une histoire."
            placeholderTextColor={Colors.textTertiary}
            multiline
            maxLength={n.maxLength}
            autoFocus
          />
          <Text style={styles.counter}>{n.content.length} / {n.maxLength}</Text>
        </View>

        {/* Quand ? */}
        <View style={styles.block}>
          <SectionLabel>QUAND ?</SectionLabel>
          <TouchableOpacity
            style={styles.when}
            onPress={() => setPickDay(v => !v)}
            disabled={n.days.length === 0}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Quand : ${n.when}. Changer de jour`}
          >
            <Ionicons name="location-outline" size={16} color={Colors.textPrimary} />
            <Text style={styles.whenText}>{n.when}</Text>
            {n.days.length > 1 && <Ionicons name={pickDay ? 'chevron-up' : 'chevron-down'} size={14} color={Colors.textMuted} />}
          </TouchableOpacity>
          {pickDay && (
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.speakersScroll} contentContainerStyle={styles.days}>
              {n.days.map(d => (
                <FilterButton
                  key={d}
                  label={`Jour ${n.dayNumberOf(d) ?? ''}`}
                  active={n.day === d}
                  onPress={() => { n.setDay(d); setPickDay(false); }}
                />
              ))}
            </ScrollView>
          )}
        </View>
      </ScrollView>

      <StepActions
        onBack={() => router.back()}
        onNext={() => { void save(); }}
        label="Ajouter l’anecdote"
        icon="add"
        variant="accent"
        disabled={!n.canSave}
        loading={n.saving}
        bottomInset={insets.bottom}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, gap: Spacing.lg },
  title: { ...Typography.displayTitle, color: Colors.textPrimary },
  block: { gap: Spacing.sm2 },
  speakersScroll: { marginHorizontal: -Spacing.md2 },
  speakers: { gap: Spacing.sm2 + 2, paddingHorizontal: Spacing.md2 },
  speaker: { alignItems: 'center', gap: Spacing.xs + 2 },
  ring: {
    width: SPEAKER_SIZE, height: SPEAKER_SIZE, borderRadius: Radii.full,
    borderWidth: SELECTED_BORDER, borderColor: Colors.background, alignItems: 'center', justifyContent: 'center',
  },
  ringOn: { borderColor: Colors.accent },
  speakerName: { ...Typography.body, color: Colors.textPrimary },
  speakerNameOn: { fontWeight: '600', color: Colors.accent },
  card: {
    gap: Spacing.sm + 2, paddingTop: Spacing.md + 2, paddingBottom: Spacing.md2, paddingHorizontal: Spacing.md2,
    borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card,
  },
  mark: { ...Typography.quoteMark, color: Colors.accent },
  input: { ...Typography.displayCard, color: Colors.textPrimary, padding: 0, minHeight: Spacing.xxl * 2, textAlignVertical: 'top' },
  counter: { ...Typography.bodySmall, color: Colors.textTertiary },
  when: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.sm2 + 2, paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.full, borderWidth: 1.5, borderColor: Colors.primary,
  },
  whenText: { ...Typography.body, color: Colors.textPrimary },
  days: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
});
