// HAKO — Hook fiche « Dépense » (app/trip/[id]/expense/[expenseId].tsx)
// La dépense, ses parts et les membres ; rechargée au retour de « Modifier ».

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/contexts/AuthContext';
import { deleteExpense, getBudget, getExpense } from '@/services/budgetService';
import { BudgetMember, ExpenseDetail } from '@/types/budget';
import { tripEvents } from '@/utils/events';

export function useExpenseDetail(tripId: string, expenseId: string) {
  const { session } = useAuth();
  const me = session?.user?.id ?? '';
  const [expense, setExpense] = useState<ExpenseDetail | null>(null);
  const [members, setMembers] = useState<BudgetMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    if (!tripId || !expenseId) return;
    void Promise.all([getExpense(expenseId), getBudget(tripId)]).then(([exp, budget]) => {
      if (exp.error !== null) { setError(exp.error); return; }
      setExpense(exp.data);
      if (budget.data) setMembers(budget.data.members);
    });
  }, [tripId, expenseId]);
  useFocusEffect(load);

  const name = useCallback((id: string) => (
    id === me ? 'Toi' : members.find(m => m.id === id)?.nickname ?? 'Membre'
  ), [me, members]);
  const member = useCallback((id: string) => members.find(m => m.id === id) ?? null, [members]);

  const remove = useCallback(async (): Promise<string | null> => {
    setDeleting(true);
    const { error: err } = await deleteExpense(expenseId);
    setDeleting(false);
    if (err === null) tripEvents.emit();
    return err;
  }, [expenseId]);

  return { me, expense, error, name, member, remove, deleting };
}
