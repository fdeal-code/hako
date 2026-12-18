// HAKO — Hook « Partir de zéro » du magazine (app/trip/[id]/magazine-start.tsx)
// Un parcours pas à pas : 1) on choisit la couverture, 2) HAKO propose les
// prochaines pages (déjà remplies avec vos photos et vos souvenirs), on en
// choisit une, et on recommence. « Retour » enlève la dernière page ajoutée.
// « Terminer » enregistre le numéro pour tout le groupe.

import { useCallback, useMemo, useState } from 'react';

import { useMagazine } from '@/hooks/useMagazine';
import { CoverStyle, PageSpec, TemplateId } from '@/types/magazine';
import { COVER_STYLES, guideSuggestions, materialize, specsForTemplate, starterSpecs, templateLibrary } from '@/utils/magazine';

/** Modèles proposés à chaque étape */
export const BUILDER_CHOICES = 4;

export function useMagazineBuilder(tripId: string) {
  const m = useMagazine(tripId);
  // Les étapes franchies : chaque entrée est le plan après ce choix (vide = on choisit la couverture)
  const [steps, setSteps] = useState<PageSpec[][]>([]);
  const [saving, setSaving] = useState(false);
  const specs = useMemo(() => steps[steps.length - 1] ?? [], [steps]);
  const coverStep = steps.length === 0;

  const suggestions = useMemo(
    () => (m.source && !coverStep ? guideSuggestions(m.source, specs, BUILDER_CHOICES) : []),
    [m.source, specs, coverStep],
  );
  const library = useMemo(() => (m.source && !coverStep ? templateLibrary(m.source, specs) : []), [m.source, specs, coverStep]);
  const pageCount = useMemo(() => (m.source ? materialize(m.source, specs).filter(pl => pl.spec !== null).length : 0), [m.source, specs]);

  const { previewOf } = m;
  /** La couverture dans ce style */
  const coverHtml = useCallback((style: CoverStyle) => previewOf(starterSpecs(style), { only: [0] }), [previewOf]);

  /** La page que ce modèle ajouterait, telle qu'elle sera imprimée */
  const templateHtml = useCallback((id: TemplateId) => {
    if (!m.source) return '';
    const extra = specsForTemplate(m.source, specs, id);
    if (extra.length === 0) return '';
    const next = [...specs, ...extra];
    const index = materialize(m.source, next).findIndex(pl => pl.spec === specs.length);
    return index >= 0 ? previewOf(next, { only: [index] }) : '';
  }, [m.source, specs, previewOf]);

  const chooseCover = useCallback((style: CoverStyle) => setSteps([starterSpecs(style)]), []);

  const choose = useCallback((id: TemplateId) => {
    if (!m.source) return;
    const extra = specsForTemplate(m.source, specs, id);
    if (extra.length > 0) setSteps(prev => [...prev, [...specs, ...extra]]);
  }, [m.source, specs]);

  /** Revient d'un pas ; false s'il n'y a plus rien à défaire (on quitte). */
  const back = useCallback((): boolean => {
    if (steps.length === 0) return false;
    setSteps(prev => prev.slice(0, -1));
    return true;
  }, [steps.length]);

  const finish = useCallback(async (): Promise<string | null> => {
    if (specs.length === 0) return 'Choisis d’abord une couverture.';
    setSaving(true);
    const error = await m.saveSpecs(specs);
    setSaving(false);
    return error;
  }, [specs, m]);

  return {
    loading: m.loading, source: m.source, coverStep, covers: COVER_STYLES, specs, pageCount, step: steps.length,
    suggestions, library, coverHtml, templateHtml, chooseCover, choose, back, finish, saving,
  };
}
