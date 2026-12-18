// HAKO — Hook Invitation reçue (app/join/[token].tsx)
// Charge l'aperçu du voyage (aussi sans compte), puis « Embarquer » :
// connexion si besoin (le lien est gardé), sinon on rejoint le voyage.

import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { getInvitePreview, joinTripWithToken } from '@/services/inviteLinkService';
import { InvitePreview } from '@/types/invite';
import { savePendingInvite } from '@/utils/pendingInvite';

export type JoinOutcome =
  | { kind: 'open'; tripId: string; joined: boolean } // joined = vient d'entrer dans le voyage
  | { kind: 'login' }
  | { kind: 'error'; message: string };

const DEFAULT_PASSENGER = 'Toi';

export function useJoinInvite(token: string | undefined) {
  const { session } = useAuth();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    let cancelled = false;
    void getInvitePreview(token).then(({ data }) => {
      if (cancelled) return;
      setPreview(data);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [token, session?.user?.id]);

  const nickname: unknown = session?.user?.user_metadata?.nickname;
  const passenger = typeof nickname === 'string' && nickname.trim() ? nickname.trim() : DEFAULT_PASSENGER;

  const join = useCallback(async (): Promise<JoinOutcome | null> => {
    if (!token || !preview) return null;
    if (preview.already_member) return { kind: 'open', tripId: preview.trip_id, joined: false };
    if (!session) {
      await savePendingInvite(token);
      return { kind: 'login' };
    }
    setJoining(true);
    const { data: tripId, error } = await joinTripWithToken(token);
    setJoining(false);
    if (error !== null) return { kind: 'error', message: error };
    return { kind: 'open', tripId, joined: true };
  }, [token, preview, session]);

  return { preview, loading, joining, join, passenger, signedIn: !!session };
}
