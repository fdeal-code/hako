// HAKO — Hook Éditeur des pages du magazine (app/trip/[id]/magazine-edit.tsx)
// Un brouillon du plan : réordonner, changer le style d'une page, la
// supprimer, ajouter un modèle de la bibliothèque, écrire un texte libre.
// « Valider » l'enregistre pour tout le groupe. La couverture reste en
// première page, la quatrième de couverture est ajoutée à la fin.

import { useCallback, useMemo, useState } from 'react';

import { useMagazine } from '@/hooks/useMagazine';
import { PageSpec, TemplateId } from '@/types/magazine';
import { materialize, specsForTemplate, templateLibrary } from '@/utils/magazine';

export function useMagazineEditor(tripId: string) {
  const m = useMagazine(tripId);
  const [draft, setDraft] = useState<PageSpec[] | null>(null);
  const [saving, setSaving] = useState(false);
  const specs = useMemo(() => draft ?? m.specs, [draft, m.specs]);
  const placed = useMemo(() => (m.source ? materialize(m.source, specs) : []), [m.source, specs]);
  const library = useMemo(() => (m.source ? templateLibrary(m.source, specs) : []), [m.source, specs]);

  const edit = useCallback((fn: (list: PageSpec[]) => PageSpec[]) => setDraft(fn([...specs])), [specs]);

  /** Déplace une page d'un cran (la couverture ne bouge pas). */
  const move = useCallback((index: number, dir: -1 | 1) => edit(list => {
    const to = index + dir;
    if (index <= 0 || to <= 0 || to >= list.length) return list;
    const [item] = list.splice(index, 1);
    if (item) list.splice(to, 0, item);
    return list;
  }), [edit]);

  const remove = useCallback((index: number) => edit(list => (index <= 0 ? list : list.filter((_, i) => i !== index))), [edit]);

  const replace = useCallback((index: number, spec: PageSpec) => edit(list => list.map((s, i) => (i === index ? spec : s))), [edit]);

  /** Ajoute un modèle à la fin du numéro (avant la quatrième). */
  const add = useCallback((id: TemplateId) => {
    if (!m.source) return;
    const extra = specsForTemplate(m.source, specs, id);
    if (extra.length > 0) edit(list => [...list, ...extra]);
  }, [m.source, specs, edit]);

  const save = useCallback(async (): Promise<string | null> => {
    if (!draft) return null;
    setSaving(true);
    const error = await m.saveSpecs(draft);
    setSaving(false);
    if (error === null) setDraft(null);
    return error;
  }, [draft, m]);

  const reset = useCallback(async (): Promise<string | null> => {
    setDraft(null);
    return m.resetSpecs();
  }, [m]);

  return {
    loading: m.loading, source: m.source, specs, placed, library,
    dirty: draft !== null, isCustom: m.isCustom, saving,
    move, remove, replace, add, save, reset, previewHtml: () => m.previewOf(specs),
  };
}
