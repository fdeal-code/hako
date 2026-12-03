// HAKO — Service Anecdotes : liste (avec votes), ajout, vote, suppression
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { track } from '@/services/telemetryService';
import { serviceError, ServiceResult } from '@/services/tripService';
import { Anecdote, AnecdoteMember, NewAnecdoteInput } from '@/types/anecdote';

const FIELDS = 'id, trip_id, author_id, speaker_id, content, day_date, stop_id, place, created_at, anecdote_votes(user_id)';

interface AnecdoteRowDb extends Omit<Anecdote, 'votes'> {
  anecdote_votes: { user_id: string }[] | null;
}

interface MemberRowDb {
  user_id: string;
  profile: { nickname: string | null; avatar_url: string | null } | null;
}

/** Les membres du voyage (qui a dit ça ?). */
export async function getAnecdoteMembers(tripId: string): Promise<ServiceResult<AnecdoteMember[]>> {
  const { data, error } = await supabase.from('trip_members').select('user_id, profile:profiles(nickname, avatar_url)').eq('trip_id', tripId);
  if (error) return serviceError(error.message);
  return {
    data: ((data ?? []) as unknown as MemberRowDb[]).map(m => ({
      id: m.user_id, nickname: m.profile?.nickname ?? 'Voyageur', avatarUrl: m.profile?.avatar_url ?? null,
    })),
    error: null,
  };
}

export async function getAnecdotes(tripId: string): Promise<ServiceResult<{ anecdotes: Anecdote[]; members: AnecdoteMember[] }>> {
  const [list, members] = await Promise.all([
    supabase.from('anecdotes').select(FIELDS).eq('trip_id', tripId).order('created_at', { ascending: false }),
    getAnecdoteMembers(tripId),
  ]);
  if (list.error) return serviceError(list.error.message);
  if (members.error !== null) return serviceError(members.error);
  return {
    data: {
      anecdotes: ((list.data ?? []) as unknown as AnecdoteRowDb[]).map(({ anecdote_votes, ...a }) => ({
        ...a, votes: (anecdote_votes ?? []).map(v => v.user_id),
      })),
      members: members.data,
    },
    error: null,
  };
}

export async function addAnecdote(input: NewAnecdoteInput): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase.from('anecdotes').insert({
    trip_id: input.tripId,
    author_id: input.authorId,
    speaker_id: input.speakerId,
    content: input.content.trim(),
    day_date: input.dayDate,
    stop_id: input.stopId,
    place: input.place,
  }).select('id').single();
  if (error) return serviceError(error.message);
  track('anecdote_added', { self: input.speakerId === input.authorId }, input.tripId);
  return { data: { id: (data as { id: string }).id }, error: null };
}

/** Cœur sur une anecdote (ou retrait). */
export async function voteAnecdote(input: { anecdoteId: string; userId: string; tripId: string; vote: boolean }): Promise<ServiceResult<true>> {
  const { error } = input.vote
    ? await supabase.from('anecdote_votes').upsert({ anecdote_id: input.anecdoteId, user_id: input.userId }, { onConflict: 'anecdote_id,user_id' })
    : await supabase.from('anecdote_votes').delete().eq('anecdote_id', input.anecdoteId).eq('user_id', input.userId);
  if (error) return serviceError(error.message);
  if (input.vote) track('anecdote_voted', undefined, input.tripId);
  return { data: true, error: null };
}

export async function deleteAnecdote(anecdoteId: string): Promise<ServiceResult<true>> {
  const { error } = await supabase.from('anecdotes').delete().eq('id', anecdoteId);
  if (error) return serviceError(error.message);
  return { data: true, error: null };
}
