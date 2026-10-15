// HAKO — Logements à choisir (page app/trip/[id]/lodgings.tsx)
// Les logements proposés sont des envies de catégorie « hotel » rattachées à
// une étape ; chacun désigne son préféré par étape (« Mon choix »).

export interface LodgingOption {
  id: string;
  title: string;
  description: string | null;
  link_url: string | null;
  image_url: string | null;
  photos: string[] | null;
  price_per_person: number | null;
  google_rating: number | null;
  address: string | null;
  stop_id: string | null;
  status: string;
  booked_at: string | null;
  booked_by: string | null;
  added_by: string;
  created_at: string;
  wish_votes: { user_id: string; vote: string }[] | null;
  comment_count: number;
}

export interface LodgingMember {
  id: string;
  nickname: string;
  avatarUrl: string | null;
}
