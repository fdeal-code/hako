// HAKO — Service Budget : membres + dépenses (avec leurs parts)
// Pattern service : ServiceResult<T> (voir tripService.ts).

import { supabase } from '@/services/supabase';
import { serviceError, ServiceResult } from '@/services/tripService';
import { BudgetMember, ExpenseDetail } from '@/types/budget';
import { BudgetExpense } from '@/utils/budgetSummary';
import { track } from '@/services/telemetryService';

interface MemberRowDb {
  user_id: string;
  profile: { nickname: string | null; avatar_url: string | null } | null;
}

export async function getBudget(tripId: string): Promise<ServiceResult<{ members: BudgetMember[]; expenses: BudgetExpense[] }>> {
  const [members, expenses] = await Promise.all([
    supabase.from('trip_members').select('user_id, profile:profiles(nickname, avatar_url)').eq('trip_id', tripId),
    supabase.from('expenses').select('amount, paid_by, category, stop_id, expense_splits(user_id, amount)').eq('trip_id', tripId),
  ]);
  if (members.error) return serviceError(members.error.message);
  if (expenses.error) return serviceError(expenses.error.message);
  return {
    data: {
      members: ((members.data ?? []) as unknown as MemberRowDb[]).map(m => ({
        id: m.user_id,
        nickname: m.profile?.nickname ?? 'Membre',
        avatarUrl: m.profile?.avatar_url ?? null,
      })),
      expenses: (expenses.data ?? []) as BudgetExpense[],
    },
    error: null,
  };
}

export interface NewExpense {
  tripId: string;
  paidBy: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  stopId: string | null;
  splits: { user_id: string; amount: number }[];
}

/** Crée la dépense et ses parts ; annule la dépense si les parts échouent. */
export async function addExpense(input: NewExpense): Promise<ServiceResult<string>> {
  const { data, error } = await supabase
    .from('expenses')
    .insert({
      trip_id: input.tripId,
      paid_by: input.paidBy,
      title: input.title.trim(),
      amount: input.amount,
      category: input.category,
      date: input.date,
      split_type: 'equal',
      stop_id: input.stopId,
    })
    .select('id')
    .single();
  if (error) return serviceError(error.message);
  const expenseId = (data as { id: string }).id;

  const { error: splitError } = await supabase
    .from('expense_splits')
    .insert(input.splits.map(s => ({ ...s, expense_id: expenseId })));
  if (splitError) {
    await supabase.from('expenses').delete().eq('id', expenseId);
    return serviceError(splitError.message);
  }
  track('expense_added', { category: input.category, people: input.splits.length }, input.tripId);
  return { data: expenseId, error: null };
}

interface ExpenseRowDb {
  id: string; trip_id: string; title: string; amount: number; category: string; date: string | null;
  paid_by: string; stop_id: string | null; expense_splits: { user_id: string; amount: number }[];
}

/** Une dépense avec ses parts (fiche « Dépense »). */
export async function getExpense(expenseId: string): Promise<ServiceResult<ExpenseDetail>> {
  const { data, error } = await supabase
    .from('expenses')
    .select('id, trip_id, title, amount, category, date, paid_by, stop_id, expense_splits(user_id, amount)')
    .eq('id', expenseId)
    .single();
  if (error) return serviceError(error.message);
  const r = data as ExpenseRowDb;
  return {
    data: {
      id: r.id, tripId: r.trip_id, title: r.title, amount: Number(r.amount), category: r.category, date: r.date,
      paidBy: r.paid_by, stopId: r.stop_id,
      splits: (r.expense_splits ?? []).map(sp => ({ userId: sp.user_id, amount: Number(sp.amount) })),
    },
    error: null,
  };
}

/** Modifie la dépense et remplace ses parts (n'importe quel membre du voyage peut le faire). */
export async function updateExpense(expenseId: string, input: NewExpense): Promise<ServiceResult<true>> {
  const { error } = await supabase
    .from('expenses')
    .update({
      paid_by: input.paidBy,
      title: input.title.trim(),
      amount: input.amount,
      category: input.category,
      date: input.date,
      stop_id: input.stopId,
    })
    .eq('id', expenseId);
  if (error) return serviceError(error.message);
  const { error: deleteError } = await supabase.from('expense_splits').delete().eq('expense_id', expenseId);
  if (deleteError) return serviceError(deleteError.message);
  const { error: splitError } = await supabase
    .from('expense_splits')
    .insert(input.splits.map(sp => ({ ...sp, expense_id: expenseId })));
  if (splitError) return serviceError(splitError.message);
  track('expense_edited', { category: input.category, people: input.splits.length }, input.tripId);
  return { data: true, error: null };
}

/** Supprime la dépense (ses parts d'abord). */
export async function deleteExpense(expenseId: string): Promise<ServiceResult<true>> {
  const splits = await supabase.from('expense_splits').delete().eq('expense_id', expenseId);
  if (splits.error) return serviceError(splits.error.message);
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) return serviceError(error.message);
  return { data: true, error: null };
}
