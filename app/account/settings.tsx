// HAKO — Réglages du compte (page plein écran, bouton rond du profil)
// Modifier le profil, notifications, boîte de réception, déconnexion, version.

import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ComponentProps } from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { BackBar, CreateTripHeader, createCardStyles, stepActionsSpace } from '@/components/createTrip/CreateTripChrome';
import { useAuth } from '@/contexts/AuthContext';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ROW_ICON = 36;
const APP_VERSION = '1.0.0';

export default function AccountSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();

  const confirmSignOut = () => {
    Alert.alert('Se déconnecter', 'Tu vas être déconnecté(e). À bientôt !', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => { void signOut(); } },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <CreateTripHeader title="Réglages" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: stepActionsSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <View style={[createCardStyles.whiteCard, styles.list]}>
          <Row icon="person-outline" label="Modifier le profil" onPress={() => router.push('/account/edit')} />
          <Row icon="people-outline" label="Tes amis" onPress={() => router.push('/account/friends')} border />
          <Row icon="notifications-outline" label="Notifications" onPress={() => router.push('/settings/notifications')} border />
          <Row icon="mail-outline" label="Boîte de réception" onPress={() => router.push('/notifications')} border />
        </View>
        <View style={[createCardStyles.whiteCard, styles.list]}>
          <Row icon="log-out-outline" label="Se déconnecter" onPress={confirmSignOut} danger />
        </View>
        <Text style={styles.version}>Hako v{APP_VERSION}</Text>
      </ScrollView>
      <BackBar onBack={() => router.back()} bottomInset={insets.bottom} />
    </View>
  );
}

function Row({ icon, label, onPress, border, danger }: { icon: IconName; label: string; onPress: () => void; border?: boolean; danger?: boolean }) {
  return (
    <TouchableOpacity style={[styles.row, border && styles.rowBorder]} onPress={onPress} activeOpacity={0.85} accessibilityRole="button">
      <View style={[styles.icon, danger && styles.iconDanger]}>
        <Ionicons name={icon} size={18} color={danger ? Colors.negative : Colors.textPrimary} />
      </View>
      <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
      {!danger && <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, gap: Spacing.md },
  list: { paddingHorizontal: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingVertical: Spacing.sm2 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  icon: { width: ROW_ICON, height: ROW_ICON, borderRadius: Radii.full, backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  iconDanger: { backgroundColor: Colors.background },
  label: { flex: 1, ...Typography.rowTitle, color: Colors.textInk },
  danger: { color: Colors.negative },
  version: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
});
