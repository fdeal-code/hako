import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Rendu web côté serveur (Metro, `output: static`) : pas de `window`, donc pas
// de stockage de session. Sans ce garde, ouvrir localhost:8081 faisait planter
// le serveur (« window is not defined »).
const onServer = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage:          onServer ? undefined : AsyncStorage,
      autoRefreshToken: !onServer,
      persistSession:   !onServer,
      detectSessionInUrl: false,
    },
  }
);

let channelSeq = 0;

/**
 * Canal temps réel à nom unique. Depuis supabase-js 2.1xx, `channel(nom)`
 * renvoie le canal déjà ouvert sous ce nom : quand deux écrans écoutent le
 * même voyage, le second ajoutait ses écoutes à un canal déjà abonné et
 * l'app plantait (« cannot add postgres_changes callbacks after subscribe »).
 */
export function realtimeChannel(name: string) {
  channelSeq += 1;
  return supabase.channel(`${name}-${channelSeq}`);
}
