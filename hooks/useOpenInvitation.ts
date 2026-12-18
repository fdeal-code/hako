// HAKO — Ouvrir une invitation reçue dans l'app (accueil, notifications)
// → la carte d'embarquement du lien (app/join/[token].tsx), comme si on
// avait touché le lien WhatsApp : « Embarquer » puis « Comment tu y vas ? ».
// Si le lien est introuvable, on rejoint directement (ancien parcours).

import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';

import { inviteTokenForInvitation } from '@/services/inviteLinkService';
import { PendingInvitation } from '@/types/inbox';

export function useOpenInvitation(accept: (inv: PendingInvitation) => Promise<string | null>) {
  const [openingId, setOpeningId] = useState<string | null>(null);

  const open = useCallback(async (inv: PendingInvitation) => {
    setOpeningId(inv.id);
    const { data: token, error } = await inviteTokenForInvitation(inv.id);
    if (error === null) {
      setOpeningId(null);
      router.push({ pathname: '/join/[token]', params: { token } });
      return;
    }
    console.log('[invitation] billet indisponible, on rejoint directement :', error);
    const joinError = await accept(inv);
    setOpeningId(null);
    if (joinError) { Alert.alert('Oups', joinError); return; }
    router.push({ pathname: '/trip/[id]/getting-there', params: { id: inv.trip_id, from: 'joined' } });
  }, [accept]);

  return { open, openingId };
}
