// HAKO — Hook Profil d'un autre voyageur (app/user/[id].tsx)
// Son passeport (voyages faits ensemble), et l'amitié : ajouter, accepter,
// refuser, annuler la demande, retirer.

import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { removeFriend, sendFriendRequest } from '@/services/friendService';
import { acceptFriendRequest } from '@/services/inboxService';
import { getUserProfile } from '@/services/profileService';
import { track } from '@/services/telemetryService';
import { FriendStatus, UserProfileView } from '@/types/profile';
import { countryStamps, passportKm, sortPassportTrips } from '@/utils/passport';
import { localDayIso } from '@/utils/tripStops';

export type FriendAction = 'add' | 'accept' | 'remove';

export function useUserProfile(userId: string) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const [profile, setProfile] = useState<UserProfileView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!me || !userId || me === userId) return;
    void getUserProfile(me, userId).then(({ data, error: err }) => { setProfile(data); setError(err); });
  }, [me, userId]);

  useFocusEffect(load);

  const setStatus = (status: FriendStatus, requestId: string | null) =>
    setProfile(prev => (prev ? { ...prev, friend: { status, requestId } } : prev));

  /** add : envoyer la demande · accept : accepter la sienne · remove : refuser, annuler ou retirer */
  const act = useCallback(async (action: FriendAction): Promise<string | null> => {
    if (!profile || busy) return null;
    setBusy(true);
    const res = action === 'add'
      ? await sendFriendRequest(me, profile.id)
      : action === 'accept' && profile.friend.requestId
        ? await acceptFriendRequest(profile.friend.requestId)
        : await removeFriend(me, profile.id);
    setBusy(false);
    if (res.error !== null) return res.error;
    if (action === 'add') { track('friend_request_sent', { from: 'profile' }); load(); }
    else if (action === 'accept') setStatus('friends', profile.friend.requestId);
    else setStatus('none', null);
    return null;
  }, [profile, busy, me, load]);

  const today = localDayIso(new Date());
  const derived = useMemo(() => (profile ? {
    stamps: countryStamps(profile.passport.trips, today),
    km: passportKm(profile.passport.trips, today),
    trips: sortPassportTrips(profile.passport.trips, today),
  } : null), [profile, today]);

  return {
    isMe: !!me && me === userId,
    profile, error, busy, act, today,
    stamps: derived?.stamps ?? [], km: derived?.km ?? 0, trips: derived?.trips ?? [],
  };
}
