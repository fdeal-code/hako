// HAKO — Lien d'invitation : aperçu d'un voyage avant de le rejoindre

export interface InviteMember { name: string; avatar_url: string | null }

export interface InvitePreview {
  trip_id: string;
  name: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  cover_image_url: string | null;
  budget_per_person: number | null;
  inviter: string;
  inviter_avatar_url: string | null;
  member_count: number;
  member_names: string[];
  /** 3 premiers membres (photo pour la carte d'embarquement) */
  members: InviteMember[];
  /** Étapes du voyage, dans l'ordre */
  stops: string[];
  wish_count: number;
  already_member: boolean;
}
