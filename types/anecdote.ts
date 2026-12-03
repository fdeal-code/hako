// HAKO — Anecdotes : le carnet des phrases cultes du groupe (table anecdotes)

export interface Anecdote {
  id: string;
  trip_id: string;
  author_id: string;
  speaker_id: string;   // qui l'a dit
  content: string;
  day_date: string | null;
  stop_id: string | null;
  place: string | null;
  created_at: string;
  votes: string[];      // membres qui ont voté (cœur)
}

export interface AnecdoteMember {
  id: string;
  nickname: string;
  avatarUrl: string | null;
}

export interface NewAnecdoteInput {
  tripId: string;
  authorId: string;
  speakerId: string;
  content: string;
  dayDate: string | null;
  stopId: string | null;
  place: string | null;
}
