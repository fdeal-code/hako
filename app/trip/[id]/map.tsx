// HAKO — Carte du voyage, plein écran (maquette « Carte » 723:2932)
// Une seule carte, ouverte depuis la tuile carte des dashboards.
// • « Tout le voyage » : trajet (villes en pastilles en haut, sans repère), icône du transport entre deux villes,
//   cartes des trajets en bas — un tap ouvre directement le billet (ou
//   propose de l'ajouter).
// • « Tout le voyage » zoomé sur une ville : ses lieux apparaissent aussi
//   (un tap ouvre la ville sur ce lieu).
// Plein écran : la carte va jusqu'en haut (villes en pastilles posées dessus),
// aucune ombre portée.
// • Une ville : zoom sur la ville, lieux du groupe (une couleur par type),
//   cartes des lieux avec « Y aller ».
// • Les logements réservés : une maison, dans les deux vues (un tap sur la
//   maison en vue « Tout le voyage » ouvre sa ville).
// Pendant le voyage, la ville du jour est sélectionnée d'emblée.

import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radii, Spacing, Typography } from '@/constants/theme';
import { BACK_ICON, NavButton } from '@/components/ui/NavButton';
import { StopMarkers } from '@/components/map/StopMarkers';
import { CARD_WIDTH_RATIO, CityChip, DeparturePin, LegCard, LegPin, LodgingPin, PlaceCard, PlacePin } from '@/components/map/TripMapParts';
import { useTripMap } from '@/hooks/useTripMap';
import { MapLeg, MapPlace } from '@/types/tripMap';
import { directionsUrl } from '@/utils/ongoingTrip';
import { placesForStop } from '@/utils/tripMap';
import { localDayIso } from '@/utils/tripStops';

const TOP_AREA = 56;           // pastilles des villes
const BOTTOM_AREA = 220;       // cartes + barre d'actions
const CARD_GAP = Spacing.sm2;
const ROUTE_WIDTH = 2.5;
const ROUTE_DASH = [8, 6];
/** Position des repères aller / retour sur la ligne départ → 1re ville */
const LEG_OUT_AT = 0.35;
const LEG_BACK_AT = 0.65;
const LEG_MID = 0.5;
const ANIMATION_MS = 450;
/** En dessous de cet écart (~50 km), on est à l'échelle d'une ville : les lieux s'affichent */
const PLACES_ZOOM_DELTA = 0.5;
const OS: 'ios' | 'android' | 'other' = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'other';

export default function TripMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = id ?? '';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const m = useTripMap(tripId);
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<ScrollViewInstance>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [zoomedIn, setZoomedIn] = useState(false);
  const today = localDayIso(new Date());
  const cardWidth = Math.round(width * CARD_WIDTH_RATIO);

  // Recadre la carte quand on change de ville
  useEffect(() => {
    if (m.region) mapRef.current?.animateToRegion(m.region, ANIMATION_MS);
  }, [m.region]);

  /** Repère d'un trajet : entre ses deux extrémités (aller et retour décalés pour ne pas se cacher). */
  const legPoint = (leg: MapLeg) => {
    const a = leg.fromPoint;
    const b = leg.toPoint;
    if (!a || !b) return null;
    const t = leg.key.startsWith('out-home') ? LEG_OUT_AT : leg.key.startsWith('back-home') ? LEG_BACK_AT : LEG_MID;
    return { latitude: a.latitude + (b.latitude - a.latitude) * t, longitude: a.longitude + (b.longitude - a.longitude) * t };
  };
  const firstStop = m.stops[0];
  const departureLine = m.departurePoint && firstStop && firstStop.lat !== null && firstStop.lng !== null
    ? [m.departurePoint, { latitude: firstStop.lat, longitude: firstStop.lng }]
    : null;

  const openLeg = (leg: MapLeg) => {
    if (leg.ticket) router.push({ pathname: '/trip/[id]/document/[docId]', params: { id: tripId, docId: leg.ticket.id } });
    else router.push({ pathname: '/trip/[id]/document/new', params: { id: tripId } });
  };

  const focusPlace = (place: MapPlace, index: number) => {
    setSelectedPlaceId(place.id);
    mapRef.current?.animateToRegion({ latitude: place.latitude, longitude: place.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }, ANIMATION_MS);
    listRef.current?.scrollTo({ x: index * (cardWidth + CARD_GAP), animated: true });
  };

  const goTo = (place: MapPlace) => {
    const url = directionsUrl({ label: place.title, address: place.address, latitude: place.latitude, longitude: place.longitude }, OS);
    if (url) void Linking.openURL(url);
  };

  // Maison ou lieu en vue « Tout le voyage » : on ouvre sa ville sur ce lieu
  const openPlace = (place: MapPlace) => {
    setSelectedPlaceId(place.id);
    if (!place.stopId) {
      mapRef.current?.animateToRegion({ latitude: place.latitude, longitude: place.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }, ANIMATION_MS);
      return;
    }
    m.selectStop(place.stopId);
    const index = placesForStop(m.allPlaces, place.stopId).findIndex(p => p.id === place.id); // même ordre que les cartes du bas
    setTimeout(() => listRef.current?.scrollTo({ x: Math.max(index, 0) * (cardWidth + CARD_GAP), animated: true }), ANIMATION_MS);
  };

  const recenter = () => { if (m.region) mapRef.current?.animateToRegion(m.region, ANIMATION_MS); };
  const selectCity = (stopId: string | null) => { setSelectedPlaceId(null); m.selectStop(stopId); listRef.current?.scrollTo({ x: 0, animated: false }); };


  return (
    <View style={styles.root}>
      {m.region ? (
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={m.region}
          mapPadding={{ top: insets.top + TOP_AREA, bottom: insets.bottom + BOTTOM_AREA, left: 0, right: 0 }}
          showsUserLocation
          showsPointsOfInterests={false}
          onPress={() => setSelectedPlaceId(null)}
          onRegionChangeComplete={r => setZoomedIn(r.latitudeDelta < PLACES_ZOOM_DELTA)}
        >
          {/* Trajet (les villes sont dans les pastilles du haut) */}
          <StopMarkers stops={m.stops} pins={false} />

          {/* Point de départ et trajet jusqu'à la 1re ville (vue « Tout le voyage ») */}
          {!m.selectedStop && departureLine && (
            <Polyline coordinates={departureLine} strokeColor={Colors.primary} strokeWidth={ROUTE_WIDTH} lineDashPattern={ROUTE_DASH} />
          )}
          {!m.selectedStop && m.departurePoint && (
            <Marker
              coordinate={m.departurePoint}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              onPress={() => router.push({ pathname: '/trip/[id]/getting-there', params: { id: tripId } })}
            >
              <DeparturePin />
            </Marker>
          )}

          {/* Transport entre deux villes (vue « Tout le voyage ») */}
          {!m.selectedStop && m.legs.map(leg => {
            const point = legPoint(leg);
            if (!point) return null;
            return (
              <Marker key={leg.key} coordinate={point} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} onPress={() => openLeg(leg)}>
                <LegPin leg={leg} todo={!leg.ticket && (leg.date ?? '') >= today} />
              </Marker>
            );
          })}

          {/* Tout le voyage : les logements toujours, les autres lieux dès qu'on zoome sur une ville */}
          {!m.selectedStop && m.places.filter(p => p.lodging || zoomedIn).map(place => (
            <Marker
              key={place.id}
              coordinate={{ latitude: place.latitude, longitude: place.longitude }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              onPress={() => openPlace(place)}
            >
              {place.lodging ? <LodgingPin selected={false} /> : <PlacePin place={place} selected={false} />}
            </Marker>
          ))}

          {/* Lieux de la ville choisie */}
          {m.selectedStop && m.places.map((place, index) => (
            <Marker
              key={place.id}
              coordinate={{ latitude: place.latitude, longitude: place.longitude }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={selectedPlaceId === place.id}
              onPress={() => focusPlace(place, index)}
            >
              {place.lodging
                ? <LodgingPin selected={selectedPlaceId === place.id} />
                : <PlacePin place={place} selected={selectedPlaceId === place.id} />}
            </Marker>
          ))}

          {/* Lien discret entre le logement et le lieu sélectionné */}
          {(() => {
            const sel = m.places.find(p => p.id === selectedPlaceId);
            const home = m.places.find(p => p.lodging) ?? m.places.find(p => p.booked);
            return sel && home && sel.id !== home.id ? (
              <Polyline
                coordinates={[{ latitude: home.latitude, longitude: home.longitude }, { latitude: sel.latitude, longitude: sel.longitude }]}
                strokeColor={Colors.accent}
                strokeWidth={ROUTE_WIDTH}
                lineDashPattern={ROUTE_DASH}
              />
            ) : null;
          })()}
        </MapView>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          {m.loaded ? <Text style={styles.muted}>Ajoute des étapes pour voir la carte.</Text> : <ActivityIndicator color={Colors.primary} />}
        </View>
      )}

      {/* ── Haut : villes seulement, posées sur la carte ── */}
      <View style={[styles.top, { paddingTop: insets.top + Spacing.sm }]} pointerEvents="box-none">
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <CityChip label="Tout le voyage" active={!m.selectedStop} onPress={() => selectCity(null)} />
          {m.stops.map(stop => (
            <CityChip
              key={stop.id}
              label={`${stop.position + 1} · ${stop.place_name}`}
              active={m.selectedStopId === stop.id}
              today={m.todayStop?.id === stop.id}
              onPress={() => selectCity(stop.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* ── Bas : trajets ou lieux, puis actions ── */}
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, Spacing.sm) + Spacing.sm }]} pointerEvents="box-none">
        <ScrollView keyboardShouldPersistTaps="handled"
          ref={listRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + CARD_GAP}
          decelerationRate="fast"
          contentContainerStyle={styles.cards}
        >
          {!m.selectedStop
            ? m.legs.map(leg => (
              <LegCard key={leg.key} leg={leg} width={cardWidth} isPast={(leg.date ?? '') < today} onPress={() => openLeg(leg)} />
            ))
            : m.places.length === 0
              ? <Text style={[styles.muted, styles.emptyCity]}>Aucun lieu géolocalisé dans cette ville pour l’instant.</Text>
              : m.places.map((place, index) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  width={cardWidth}
                  selected={selectedPlaceId === place.id}
                  onPress={() => focusPlace(place, index)}
                  onGo={() => goTo(place)}
                />
              ))}
        </ScrollView>

        <View style={styles.nav}>
          <NavButton icon={BACK_ICON} onPress={() => router.back()} flat />
          <NavButton
            icon="add"
            iconSize={28}
            variant="accent"
            flat
            onPress={() => router.push({ pathname: '/trip/[id]/wish/new', params: { id: tripId, mode: 'place' } })}
          />
          <NavButton icon="scan-outline" onPress={recenter} flat />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  chips: { gap: Spacing.sm, paddingHorizontal: Spacing.md2 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: Spacing.md },
  cards: { gap: CARD_GAP, paddingHorizontal: Spacing.md2 },
  nav: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  muted: { ...Typography.body, color: Colors.textMuted },
  emptyCity: { padding: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radii.sm },
});
