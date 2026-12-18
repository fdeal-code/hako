// HAKO — Maisons des logements réservés, pour les mini cartes du tableau de bord.
// À placer dans un <MapView> ; la carte n'est pas interactive (le tap ouvre la grande carte).

import { Marker } from 'react-native-maps';

import { LodgingPin } from '@/components/map/TripMapParts';
import { useTripLodgings } from '@/hooks/useTripLodgings';

export function LodgingMarkers({ tripId }: { tripId: string }) {
  const lodgings = useTripLodgings(tripId);
  return (
    <>
      {lodgings.map(l => (
        <Marker
          key={l.id}
          coordinate={{ latitude: l.latitude, longitude: l.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
        >
          <LodgingPin selected={false} small />
        </Marker>
      ))}
    </>
  );
}
