// HAKO — Album photo du voyage (maquettes « Album · Grille » et « Album · Photo »)
// Tout (rangé par jour, le plus récent d'abord), Best-of (épinglées puis
// plus likées) ou un jour précis. Un cœur par personne ; les plus likées
// iront dans le magazine. La visionneuse permet d'aimer, d'épingler dans le
// magazine et de retirer ses photos. Le « + » importe plusieurs photos ;
// chacune se range dans son jour grâce à sa date de prise de vue.

import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { PhotoCell } from '@/components/album/PhotoCell';
import { PhotoViewer } from '@/components/album/PhotoViewer';
import { FilterButton } from '@/components/ui/FilterButton';
import { BACK_ICON, floatingNavBottom, floatingNavSpace, NavButton } from '@/components/ui/NavButton';
import { usePastTrip } from '@/hooks/usePastTrip';
import { TripPhoto } from '@/types/pastTrip';
import { bestOfPhotos, clockLabel, groupPhotosByDay } from '@/utils/album';
import { tripDayNumber } from '@/utils/anecdotes';
import { plural } from '@/utils/dashboardSummary';
import { stopForDay } from '@/utils/tripStops';

const COLUMNS = 3;
const GRID_GAP = Spacing.sm;
const EMPTY_ICON = 64;

type AlbumView = { kind: 'all' } | { kind: 'best' } | { kind: 'day'; day: string | null };

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const p = usePastTrip(id);
  const [view, setView] = useState<AlbumView>({ kind: 'all' });
  const [viewer, setViewer] = useState<{ list: TripPhoto[]; index: number } | null>(null);

  const photos = useMemo(() => p.data?.photos ?? [], [p.data]);
  const members = useMemo(() => new Map((p.data?.members ?? []).map(m => [m.userId, m])), [p.data]);
  const groups = useMemo(() => groupPhotosByDay(photos), [photos]);
  const best = useMemo(() => bestOfPhotos(photos), [photos]);
  const cell = (width - Spacing.md2 * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS;
  const tripStart = p.data?.trip.startDate ?? null;

  /** « Jour 3 · Ostia », ou « Sans date » */
  const dayTitle = (day: string | null) => {
    if (!day) return 'Sans date';
    const n = tripStart ? tripDayNumber(tripStart, day) : null;
    return [n !== null ? `Jour ${n}` : null, stopForDay(p.stops, day)?.place_name ?? null].filter(Boolean).join(' · ') || day;
  };
  /** « Jour 3 · Plage d'Ostia · 21 h 12 » (visionneuse) */
  const photoCaption = (photo: TripPhoto) => [photo.dayDate ? dayTitle(photo.dayDate) : null, clockLabel(photo.takenAt)].filter(Boolean).join(' · ') || 'Date inconnue';

  const importPhotos = () => { void p.importPhotos().then(error => { if (error) Alert.alert('Oups', error); }); };
  const like = (photo: TripPhoto) => { void p.toggleLike(photo).then(error => { if (error) Alert.alert('Oups', error); }); };
  const pin = (photo: TripPhoto) => { void p.togglePin(photo).then(error => { if (error) Alert.alert('Oups', error); }); };
  const confirmDelete = (photo: TripPhoto) => Alert.alert('Retirer cette photo ?', 'Elle disparaît de l’album pour tout le groupe.', [
    { text: 'Annuler', style: 'cancel' },
    {
      text: 'Retirer', style: 'destructive',
      onPress: () => {
        setViewer(null);
        void p.removePhoto(photo).then(error => { if (error) Alert.alert('Oups', error); });
      },
    },
  ]);

  // La visionneuse défile dans la liste affichée, et suit les likes en direct
  const viewerList = viewer ? viewer.list.map(v => photos.find(ph => ph.id === v.id) ?? v) : [];

  const grid = (list: TripPhoto[]) => (
    <View style={styles.grid}>
      {list.map((photo, i) => (
        <PhotoCell
          key={photo.id}
          photo={photo}
          size={cell}
          me={p.userId}
          onOpen={() => setViewer({ list, index: i })}
          onLike={() => like(photo)}
        />
      ))}
    </View>
  );

  const selectedDay = view.kind === 'day' ? (view.day ?? groups[0]?.day ?? null) : null;
  const dayGroup = view.kind === 'day' ? groups.find(g => g.day === selectedDay) ?? null : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: floatingNavSpace(insets.bottom) }]} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Album</Text>

        {photos.length > 0 && (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
              <FilterButton label={`Tout · ${photos.length}`} active={view.kind === 'all'} onPress={() => setView({ kind: 'all' })} />
              <FilterButton label="Best-of" active={view.kind === 'best'} onPress={() => setView({ kind: 'best' })} />
              <FilterButton label="Par jour" active={view.kind === 'day'} onPress={() => setView({ kind: 'day', day: null })} />
            </ScrollView>
            <View style={styles.info}>
              <Ionicons name="heart" size={14} color={Colors.accent} />
              <Text style={styles.infoText}>Les photos les plus likées iront dans le magazine</Text>
            </View>
          </>
        )}

        {p.uploading && (
          <View style={styles.uploading}>
            <ActivityIndicator color={Colors.accent} />
            <Text style={styles.muted}>Envoi des photos…</Text>
          </View>
        )}

        {!p.data ? (
          p.error ? <Text style={styles.muted}>Chargement impossible : {p.error}</Text>
            : <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : photos.length === 0 ? (
          <TouchableOpacity style={styles.empty} onPress={importPhotos} activeOpacity={0.85} disabled={p.uploading}>
            <View style={styles.emptyIcon}><Ionicons name="images" size={28} color={Colors.white} /></View>
            <Text style={styles.emptyTitle}>Importe vos photos</Text>
            <Text style={styles.emptySub}>Choisis-en plusieurs d’un coup : chacune se range dans son jour du voyage.</Text>
          </TouchableOpacity>
        ) : view.kind === 'best' ? (
          grid(best)
        ) : view.kind === 'day' ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
              {groups.map(g => (
                <FilterButton key={g.day ?? 'none'} label={dayTitle(g.day)} active={g.day === selectedDay} onPress={() => setView({ kind: 'day', day: g.day })} />
              ))}
            </ScrollView>
            {dayGroup && grid(dayGroup.photos)}
          </>
        ) : (
          groups.map(g => (
            <View key={g.day ?? 'none'} style={styles.group}>
              <View style={styles.dayHead}>
                <Text style={styles.dayTitle}>{dayTitle(g.day)}</Text>
                <Text style={styles.muted}>{plural(g.photos.length, 'photo')}</Text>
              </View>
              {grid(g.photos)}
            </View>
          ))
        )}
      </ScrollView>

      <View style={[styles.nav, { bottom: floatingNavBottom(insets.bottom) }]} pointerEvents="box-none">
        <NavButton icon={BACK_ICON} onPress={() => router.back()} />
        <NavButton icon="add" iconSize={28} variant="accent" onPress={importPhotos} />
      </View>

      <PhotoViewer
        photos={viewerList}
        index={viewer ? viewer.index : null}
        members={members}
        me={p.userId}
        caption={photoCaption}
        onClose={() => setViewer(null)}
        onLike={like}
        onPin={pin}
        onDelete={confirmDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.md2, paddingTop: Spacing.md2, gap: Spacing.sm2 },
  title: { ...Typography.displayTitle, color: Colors.textPrimary, marginBottom: Spacing.xs },
  chipsScroll: { marginHorizontal: -Spacing.md2 },
  chips: { gap: Spacing.sm, paddingHorizontal: Spacing.md2, paddingBottom: Spacing.xs },
  info: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs + 2 },
  infoText: { ...Typography.bodySmall, color: Colors.accent },
  uploading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  group: { gap: Spacing.sm2, paddingTop: Spacing.xs + 2 },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
  dayTitle: { flex: 1, ...Typography.displayCard, color: Colors.textPrimary },
  muted: { ...Typography.body, color: Colors.textMuted },
  loader: { marginTop: Spacing.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  empty: {
    alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.lg, marginTop: Spacing.sm,
    borderRadius: Radii.pill, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.accent,
  },
  emptyIcon: {
    width: EMPTY_ICON, height: EMPTY_ICON, borderRadius: Radii.full, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm,
  },
  emptyTitle: { ...Typography.cardTitle, color: Colors.textPrimary },
  emptySub: { ...Typography.body, color: Colors.textMuted, textAlign: 'center' },
  nav: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm2 + 2 },
});
