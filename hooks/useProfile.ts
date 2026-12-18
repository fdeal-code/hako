// HAKO — Hook Profil (onglet Profil) : identité, passeport (pays, km,
// voyages), stats, amis. Rechargé à chaque retour sur l'onglet.

import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { Friend, getAcceptedFriends } from '@/services/friendService';
import { getProfilePassport, getProfileStats, ProfileStats } from '@/services/profileService';
import { ProfilePassport } from '@/types/profile';
import { countryStamps, passportKm, sortPassportTrips } from '@/utils/passport';
import { localDayIso } from '@/utils/tripStops';

export function useProfile() {
  const { session, signOut } = useAuth();
  const user = session?.user;
  const userId = user?.id ?? '';
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [passport, setPassport] = useState<ProfilePassport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!userId) return;
    void Promise.all([getProfileStats(userId), getAcceptedFriends(userId), getProfilePassport(userId)]).then(([s, f, pp]) => {
      setStats(s.data);
      setFriends(f.data ?? []);
      setPassport(pp.data);
      setError(s.error ?? f.error ?? pp.error);
    });
  }, [userId]);

  useFocusEffect(load);


  // Calculés une fois par chargement (date du jour locale, jamais toISOString)
  const today = localDayIso(new Date());
  const derived = useMemo(() => (passport ? {
    stamps: countryStamps(passport.trips, today),
    km: passportKm(passport.trips, today),
    trips: sortPassportTrips(passport.trips, today),
  } : null), [passport, today]);

  const meta = (user?.user_metadata ?? {}) as { nickname?: string; avatar_url?: string };
  return {
    nickname: meta.nickname || 'Voyageur',
    avatarUrl: meta.avatar_url ?? null,
    email: user?.email ?? '',
    stats, friends, error, reload: load, signOut,
    passport, today,
    stamps: derived?.stamps ?? [], km: derived?.km ?? 0, trips: derived?.trips ?? [],
  };
}
