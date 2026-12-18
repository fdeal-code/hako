// HAKO — Carte d'embarquement d'une invitation (Figma 945:4513)
// Photo du voyage, trajet « TOI → ROM », dates, durée, budget, qui
// embarque déjà, perforation, talon avec code-barres et tampon Hako.
// Les champs sont calculés par utils/boardingPass.ts.

import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { Logo } from '@/components/brand/Logo';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { InvitePreview } from '@/types/invite';
import {
  barcodeBars, boardingLine, budgetLabel, dayLabel, durationLabel, ROUTE_FROM, routeTo, ticketCode,
} from '@/utils/boardingPass';

const PHOTO_H = 176;
const LOGO_SIZE = 30;
const STAMP_SIZE = 64;
const STAMP_TILT = '12deg';
const AVATAR = 30;
const NOTCH = 24;
const BAR_H = 34;
const BAR_GAP = 2;
const PLANE = 22;
const DASH = 1.5;
const FIELD_W = '33.33%';
const CARD_DELAY_MS = 120;
const STAMP_DELAY_MS = 650;

interface Props {
  preview: InvitePreview;
  token: string;
  passenger: string;
}

function Field({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, accent && styles.fieldAccent]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

export function BoardingPass({ preview, token, passenger }: Props) {
  const to = routeTo(preview);
  const bars = barcodeBars(token);

  return (
    <Animated.View entering={FadeInDown.delay(CARD_DELAY_MS).springify()} style={styles.card}>
      {/* Photo */}
      <View style={styles.photo}>
        {preview.cover_image_url
          ? <Image source={{ uri: preview.cover_image_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          : <View style={[StyleSheet.absoluteFill, styles.photoEmpty]} />}
        <LinearGradient colors={[Colors.inkScrimTop, Colors.inkScrimBottom]} style={StyleSheet.absoluteFill} />
        <View style={styles.photoTop}>
          <Text style={styles.overline}>CARTE D’EMBARQUEMENT</Text>
          <Logo version="Sceau" size={LOGO_SIZE} />
        </View>
        <Text style={styles.tripName} numberOfLines={1}>{preview.name}</Text>
      </View>

      {/* Trajet */}
      <View style={styles.route}>
        <View style={styles.routeRow}>
          <View>
            <Text style={styles.code}>{ROUTE_FROM.code}</Text>
            <Text style={styles.codeLabel}>{ROUTE_FROM.label}</Text>
          </View>
          <View style={styles.flight}>
            <View style={styles.dash} />
            <Ionicons name="airplane-outline" size={PLANE} color={Colors.accent} />
            <View style={styles.dash} />
          </View>
          <View style={styles.routeEnd}>
            <Text style={styles.code}>{to.code}</Text>
            <Text style={styles.codeLabel} numberOfLines={1}>{to.label}</Text>
          </View>
        </View>

        <View style={styles.fields}>
          <Field label="NOM" value={passenger} />
          <Field label="DÉPART" value={dayLabel(preview.start_date)} />
          <Field label="RETOUR" value={dayLabel(preview.end_date)} />
          <Field label="DURÉE" value={durationLabel(preview.start_date, preview.end_date)} />
          <Field label="BUDGET" value={budgetLabel(preview.budget_per_person)} />
          <Field label="SIÈGE" value="À choisir" accent />
        </View>

        <View style={styles.crew}>
          {preview.members.length > 0 && (
            <View style={styles.avatars}>
              {preview.members.map((m, i) => (
                <MemberAvatar key={`${m.name}-${i}`} member={{ nickname: m.name, avatar_url: m.avatar_url }} size={AVATAR} index={i} />
              ))}
            </View>
          )}
          <Text style={styles.crewText} numberOfLines={2}>{boardingLine(preview.member_names, preview.member_count)}</Text>
        </View>
      </View>

      {/* Perforation */}
      <View style={styles.perforation}>
        <View style={[styles.notch, styles.notchLeft]} />
        <View style={styles.perforationLine} />
        <View style={[styles.notch, styles.notchRight]} />
      </View>

      {/* Talon */}
      <View style={styles.stub}>
        <View style={styles.flex}>
          <View style={styles.barcode}>
            {bars.map((w, i) => <View key={i} style={[styles.bar, { width: w }]} />)}
          </View>
          <Text style={styles.ticket} numberOfLines={1}>{ticketCode(token, preview.destination)}</Text>
        </View>
        <Animated.View entering={ZoomIn.delay(STAMP_DELAY_MS).springify()} style={styles.stamp}>
          <Logo version="Tampon" size={STAMP_SIZE} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: Radii.pill, backgroundColor: Colors.surface, ...Shadows.card },
  photo: {
    height: PHOTO_H, padding: Spacing.md2, justifyContent: 'space-between',
    borderTopLeftRadius: Radii.pill, borderTopRightRadius: Radii.pill, overflow: 'hidden',
  },
  photoEmpty: { backgroundColor: Colors.primary },
  photoTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overline: { ...Typography.overline, color: Colors.white },
  tripName: { ...Typography.displayHero, color: Colors.white },
  route: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md, paddingBottom: Spacing.md, gap: Spacing.sm2 },
  routeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  routeEnd: { alignItems: 'flex-end', flexShrink: 1 },
  code: { ...Typography.displayCode, color: Colors.textInk },
  codeLabel: { ...Typography.bodySmall, fontWeight: '500', color: Colors.textMuted },
  flight: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  dash: { flex: 1, borderTopWidth: DASH, borderStyle: 'dashed', borderColor: Colors.textTertiary },
  fields: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.sm2 },
  field: { width: FIELD_W, gap: 2 },
  fieldLabel: { ...Typography.ticketLabel, color: Colors.textTertiary },
  fieldValue: { ...Typography.ticketValue, color: Colors.textInk },
  fieldAccent: { color: Colors.accent },
  crew: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatars: { flexDirection: 'row' },
  crewText: { flex: 1, ...Typography.bodySmall, color: Colors.textMuted },
  perforation: { height: NOTCH, justifyContent: 'center' },
  perforationLine: { marginHorizontal: Spacing.md2, borderTopWidth: DASH, borderStyle: 'dashed', borderColor: Colors.line },
  notch: { position: 'absolute', top: 0, width: NOTCH, height: NOTCH, borderRadius: Radii.full, backgroundColor: Colors.background },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
  stub: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2, paddingHorizontal: Spacing.md2, paddingTop: Spacing.sm, paddingBottom: Spacing.md2 },
  barcode: { flexDirection: 'row', gap: BAR_GAP, height: BAR_H, marginBottom: Spacing.sm },
  bar: { height: BAR_H, backgroundColor: Colors.textInk },
  ticket: { ...Typography.ticketLabel, color: Colors.textMuted },
  stamp: { transform: [{ rotate: STAMP_TILT }] },
});
