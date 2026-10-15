// HAKO — Où en est le groupe, sur la fiche d'un logement ou d'une activité
//  - Logement : qui l'a choisi (un seul choix par étape), ce qu'il manque pour
//    décider, ou le logement que le groupe a retenu.
//  - Activité : partants, pas chauds, et ceux qui n'ont pas encore voté
//    (avec « Relancer » sur WhatsApp).

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { LodgingMember } from '@/types/lodging';

const AVATAR = 32;
const AVATAR_OVERLAP = -10;
const MAX_AVATARS = 6;

function Avatars({ list }: { list: readonly LodgingMember[] }) {
  return (
    <View style={styles.avatars}>
      {list.slice(0, MAX_AVATARS).map((m, i) => (
        <View key={m.id} style={i > 0 && styles.overlap}>
          <MemberAvatar member={{ avatar_url: m.avatarUrl, nickname: m.nickname }} size={AVATAR} />
        </View>
      ))}
    </View>
  );
}

function names(list: readonly LodgingMember[], me: string): string {
  return list.map(m => (m.id === me ? 'toi' : m.nickname)).join(', ');
}

function Progress({ value, total }: { value: number; total: number }) {
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { flex: ratio }]} />
      <View style={{ flex: 1 - ratio }} />
    </View>
  );
}

interface CommonProps {
  me: string;
  memberCount: number;
  needed: number;
  waiting: readonly LodgingMember[];
  onRemind: () => void;
}

export function LodgingDecision(p: CommonProps & {
  pickers: readonly LodgingMember[];
  isChosen: boolean;
  isBooked: boolean;
  /** Le logement retenu par le groupe, quand ce n'est pas celui-ci */
  chosenElsewhere: { id: string; title: string } | null;
  onOpenChosen: () => void;
}) {
  const title = p.isBooked ? 'Réservé, c’est le logement du groupe'
    : p.isChosen ? 'C’est le choix du groupe'
      : p.chosenElsewhere ? 'Le groupe a choisi un autre logement'
        : p.pickers.length === 0 ? 'Personne ne l’a encore choisi' : `${p.pickers.length} sur ${p.memberCount} le préfèrent`;
  const sub = p.isBooked ? 'Le check-in est au planning.'
    : p.isChosen ? 'Il ne reste plus qu’à réserver.'
      : p.chosenElsewhere ? null
        : `Chacun choisit son préféré pour l’étape : il faut ${p.needed} voix sur ${p.memberCount}.`;
  return (
    <View style={[styles.card, (p.isChosen || p.isBooked) && styles.cardDone]}>
      <Text style={styles.label}>LE CHOIX DU GROUPE</Text>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>{title}</Text>
          {sub && <Text style={styles.sub}>{sub}</Text>}
        </View>
        {(p.isChosen || p.isBooked) && <Ionicons name="trophy" size={24} color={Colors.accent} />}
      </View>
      {p.chosenElsewhere && (
        <TouchableOpacity style={styles.chosenRow} onPress={p.onOpenChosen} activeOpacity={0.85}>
          <Ionicons name="trophy-outline" size={16} color={Colors.accent} />
          <Text style={styles.chosenText} numberOfLines={1}>{p.chosenElsewhere.title}</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
        </TouchableOpacity>
      )}
      {!p.isChosen && !p.isBooked && !p.chosenElsewhere && <Progress value={p.pickers.length} total={p.needed} />}
      {p.pickers.length > 0 && (
        <View style={styles.row}>
          <Avatars list={p.pickers} />
          <Text style={styles.rowText} numberOfLines={2}>Préféré par {names(p.pickers, p.me)}</Text>
        </View>
      )}
      {p.waiting.length > 0 && !p.isBooked && !p.chosenElsewhere && (
        <View style={styles.row}>
          <Avatars list={p.waiting} />
          <Text style={styles.rowText} numberOfLines={2}>Pas encore choisi : {names(p.waiting, p.me)}</Text>
          <TouchableOpacity style={styles.remind} onPress={p.onRemind} activeOpacity={0.85}>
            <Ionicons name="paper-plane-outline" size={13} color={Colors.textPrimary} />
            <Text style={styles.remindText}>Relancer</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export function ActivityDecision(p: CommonProps & {
  going: readonly LodgingMember[];
  notGoing: readonly LodgingMember[];
  isValidated: boolean;
  isBooked: boolean;
  onPlan: () => void;
}) {
  const title = p.isBooked ? 'Réservé !' : p.isValidated ? 'Validée par le groupe'
    : p.going.length === 0 ? 'Qui est partant ?' : `${p.going.length} partant${p.going.length > 1 ? 's' : ''} sur ${p.memberCount}`;
  const sub = p.isBooked || p.isValidated ? 'Choisis le jour pour la mettre au planning.'
    : `Validée automatiquement dès ${p.needed} partants sur ${p.memberCount}.`;
  return (
    <View style={[styles.card, (p.isValidated || p.isBooked) && styles.cardDone]}>
      <Text style={styles.label}>LE GROUPE</Text>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub}>{sub}</Text>
        </View>
        {(p.isValidated || p.isBooked) && <Ionicons name="trophy" size={24} color={Colors.accent} />}
      </View>
      {!p.isValidated && !p.isBooked && <Progress value={p.going.length} total={p.needed} />}
      {p.going.length > 0 && (
        <View style={styles.row}>
          <Avatars list={p.going} />
          <Text style={styles.rowText} numberOfLines={2}>Partants : {names(p.going, p.me)}</Text>
        </View>
      )}
      {p.notGoing.length > 0 && (
        <View style={styles.row}>
          <Avatars list={p.notGoing} />
          <Text style={styles.rowText} numberOfLines={2}>Pas chauds : {names(p.notGoing, p.me)}</Text>
        </View>
      )}
      {p.waiting.length > 0 && !p.isBooked && (
        <View style={styles.row}>
          <Avatars list={p.waiting} />
          <Text style={styles.rowText} numberOfLines={2}>Pas encore voté : {names(p.waiting, p.me)}</Text>
          <TouchableOpacity style={styles.remind} onPress={p.onRemind} activeOpacity={0.85}>
            <Ionicons name="paper-plane-outline" size={13} color={Colors.textPrimary} />
            <Text style={styles.remindText}>Relancer</Text>
          </TouchableOpacity>
        </View>
      )}
      {(p.isValidated || p.isBooked) && (
        <TouchableOpacity style={styles.planBtn} onPress={p.onPlan} activeOpacity={0.85}>
          <Ionicons name="calendar-outline" size={16} color={Colors.white} />
          <Text style={styles.planText}>Mettre au planning</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: Spacing.sm2, padding: Spacing.md, borderRadius: Radii.lg, backgroundColor: Colors.surface, ...Shadows.card },
  cardDone: { borderWidth: 2, borderColor: Colors.accent },
  label: { ...Typography.displayLabel, color: Colors.textMuted },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.cardTitle, color: Colors.textInk },
  sub: { ...Typography.bodySmall, color: Colors.textMuted, marginTop: 2 },
  track: { flexDirection: 'row', height: Spacing.sm, borderRadius: Radii.full, backgroundColor: Colors.line, overflow: 'hidden' },
  fill: { backgroundColor: Colors.accent, borderRadius: Radii.full },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowText: { flex: 1, ...Typography.bodySmall, color: Colors.textSecondary },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: AVATAR_OVERLAP },
  remind: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.sm2, paddingVertical: Spacing.xs + 2, borderRadius: Radii.full, borderWidth: 1, borderColor: Colors.borderDark,
  },
  remindText: { ...Typography.chip, color: Colors.textPrimary },
  chosenRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.sm2, borderRadius: Radii.sm, backgroundColor: Colors.background },
  chosenText: { flex: 1, ...Typography.rowTitle, color: Colors.textInk },
  planBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm2, borderRadius: Radii.full, backgroundColor: Colors.primary,
  },
  planText: { ...Typography.chip, color: Colors.white },
});
