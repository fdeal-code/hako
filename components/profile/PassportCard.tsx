// HAKO — Passeport du profil (maquette Figma « Profil » 943:4507)
// Carte encre : « PASSEPORT HAKO · N° 0042 », photo (cadre braise), nom,
// e-mail et année d'arrivée, crayon (modifier) ; les tampons des pays
// visités, penchés, braise et grès en alternance ; voyages · pays · km · amis.
// Aussi pour le profil d'un autre voyageur (sans crayon, chiffres « ensemble »).

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { MemberAvatar } from '@/components/ui/MemberAvatar';
import { CountryStamp } from '@/types/profile';
import { passportNumber, thousands } from '@/utils/passport';

const PHOTO = 72;
const PHOTO_RADIUS = 20;
const EDIT = 36;
const STAMP = 54;
const MAX_STAMPS = 4;
const TILTS = ['10deg', '-8deg', '4deg', '-12deg'];
const CARD_RADIUS = 28;

interface PassportCardProps {
  number: number | null;
  name: string;
  /** Ligne sous le nom (ton e-mail ; rien pour les autres) */
  subtitle: string | null;
  avatarUrl: string | null;
  memberSince: string | null;
  stamps: CountryStamp[];
  counts: { value: number | null; label: string }[];
  /** Texte tant qu'il n'y a aucun tampon */
  emptyStamps: string;
  /** Crayon « Modifier » : seulement sur ton profil */
  onEdit?: () => void;
}

export function PassportCard({ number, name, subtitle, avatarUrl, memberSince, stamps, counts, emptyStamps, onEdit }: PassportCardProps) {
  const more = stamps.length - MAX_STAMPS;
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.overline}>PASSEPORT HAKO</Text>
        {number !== null && <Text style={styles.number}>{passportNumber(number)}</Text>}
      </View>

      <View style={styles.identity}>
        <View style={styles.photo}>
          {avatarUrl
            ? <Image source={{ uri: avatarUrl }} style={styles.photoImg} contentFit="cover" />
            : <MemberAvatar member={{ avatar_url: null, nickname: name, email: subtitle }} size={PHOTO - 6} />}
        </View>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{name}</Text>
          {subtitle ? <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text> : null}
          {memberSince && <Text style={styles.sub}>Voyage depuis {memberSince}</Text>}
        </View>
        {onEdit && (
          <TouchableOpacity style={styles.edit} onPress={onEdit} hitSlop={Spacing.sm} accessibilityRole="button" accessibilityLabel="Modifier le profil">
            <Ionicons name="pencil-outline" size={16} color={Colors.textInverted} />
          </TouchableOpacity>
        )}
      </View>

      {stamps.length > 0 ? (
        <View style={styles.stamps}>
          {stamps.slice(0, MAX_STAMPS).map((st, i) => (
            <View
              key={st.country}
              style={[styles.stamp, i % 2 === 1 && styles.stampGres, { transform: [{ rotate: TILTS[i % TILTS.length] ?? '0deg' }] }]}
              accessibilityLabel={`${st.code} ${st.year}`}
            >
              <Text style={[styles.stampCode, i % 2 === 1 && styles.gres]}>{st.code}</Text>
              <Text style={[styles.stampYear, i % 2 === 1 && styles.gres]}>{st.year}</Text>
            </View>
          ))}
          {more > 0 && <Text style={styles.more}>+{more} pays</Text>}
        </View>
      ) : (
        <Text style={styles.sub}>{emptyStamps}</Text>
      )}

      <View style={styles.rule} />

      <View style={styles.counts}>
        {counts.map(c => <Count key={c.label} value={c.value} label={c.label} />)}
      </View>
    </View>
  );
}

function Count({ value, label }: { value: number | null; label: string }) {
  return (
    <View>
      <Text style={styles.countValue}>{value === null ? '–' : thousands(value)}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: Spacing.xs / 2 },
  card: {
    gap: Spacing.md, paddingHorizontal: Spacing.md2, paddingVertical: Spacing.md2 - 2,
    borderRadius: CARD_RADIUS, backgroundColor: Colors.primary, ...Shadows.md,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  overline: { ...Typography.overline, letterSpacing: 1.4, color: Colors.textOnDark },
  number: { ...Typography.overline, fontWeight: '600', letterSpacing: 1, color: Colors.textOnDark },
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm2 + 2 },
  photo: {
    width: PHOTO, height: PHOTO, borderRadius: PHOTO_RADIUS, borderWidth: 3, borderColor: Colors.accent,
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  photoImg: { width: '100%', height: '100%' },
  name: { ...Typography.passportName, color: Colors.white },
  sub: { ...Typography.bodySmall, fontWeight: '500', color: Colors.textOnDark },
  edit: { width: EDIT, height: EDIT, borderRadius: Radii.full, backgroundColor: Colors.textSecondary, alignItems: 'center', justifyContent: 'center' },
  stamps: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2, minHeight: STAMP + Spacing.sm },
  stamp: {
    width: STAMP, height: STAMP, borderRadius: Radii.full, borderWidth: 2, borderColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center', margin: Spacing.xs / 2,
  },
  stampGres: { borderColor: Colors.textOnDark },
  stampCode: { ...Typography.stampCode, color: Colors.accent },
  stampYear: { ...Typography.stampYear, color: Colors.accent },
  gres: { color: Colors.textOnDark },
  more: { ...Typography.chip, color: Colors.white, marginLeft: Spacing.xs },
  rule: { height: 1, backgroundColor: Colors.textSecondary },
  counts: { flexDirection: 'row', justifyContent: 'space-between' },
  countValue: { ...Typography.passportStat, color: Colors.white },
  countLabel: { ...Typography.bodySmall, fontWeight: '500', color: Colors.textOnDark },
});
