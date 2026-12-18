// HAKO — Profil « Passeport » (maquette Figma « Profil » 943:4507)

/** Un voyage du profil, avec ses étapes situées (pays, coordonnées). */
export interface PassportTrip {
  id: string;
  name: string;
  destination: string;
  startDate: string;      // "YYYY-MM-DD"
  endDate: string;
  coverUrl: string | null;
  stops: { lat: number | null; lng: number | null; countryCode: string | null; position: number }[];
}

/** Tampon d'un pays visité : « ITA · 2025 ». */
export interface CountryStamp { country: string; code: string; year: string }

export interface ProfilePassport {
  number: number;          // N° 0042 : rang d'inscription
  memberSince: string;     // "2024"
  trips: PassportTrip[];
}

/** Où en est l'amitié avec un autre voyageur. */
export type FriendStatus = 'none' | 'sent' | 'received' | 'friends';

/**
 * Profil d'un autre voyageur (app/user/[id].tsx). Le passeport ne contient
 * que les voyages faits ensemble : on ne voit jamais les voyages des autres.
 */
export interface UserProfileView {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  passport: ProfilePassport;
  friend: { status: FriendStatus; requestId: string | null };
}
