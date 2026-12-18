// HAKO — Glisser vers la gauche pour supprimer (notifications)
// La corbeille braise apparaît sous le doigt ; dès qu'on la découvre en
// entier, la ligne est supprimée et s'efface en douceur.

import { ReactNode, useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';

const ACTION_WIDTH = 96;

export function SwipeToDelete({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const done = useRef(false);
  const remove = () => {
    if (done.current) return;
    done.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDelete();
  };

  return (
    <Animated.View exiting={FadeOut.duration(200)} layout={LinearTransition}>
      <Swipeable
        friction={1.5}
        rightThreshold={ACTION_WIDTH}
        overshootRight
        onSwipeableOpen={remove}
        renderRightActions={() => (
          <TouchableOpacity style={styles.action} onPress={remove} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Supprimer">
            <Ionicons name="trash-outline" size={20} color={Colors.white} />
            <Text style={styles.actionText}>Supprimer</Text>
          </TouchableOpacity>
        )}
      >
        {children}
      </Swipeable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  action: {
    width: ACTION_WIDTH, marginLeft: Spacing.sm, borderRadius: Radii.lg, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center', gap: Spacing.xs,
  },
  actionText: { ...Typography.bodySmall, fontWeight: '600', color: Colors.white },
});
