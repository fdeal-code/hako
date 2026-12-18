// HAKO — Hook Éditeur des pages du magazine (app/trip/[id]/magazine-edit.tsx)
// Un brouillon du plan : réordonner, changer le style d'une page, la
// supprimer, ajouter un modèle de la bibliothèque, écrire un texte libre.
// « Valider » l'enregistre pour tout le groupe. La couverture reste en
// première page, la quatrième de couverture est ajoutée à la fin.
// Éditeur de page : choisir la photo d'un emplacement, réécrire un texte,
// garder une page photo ajoutée par HAKO pour la retoucher.
// Partir de zéro : couverture + sommaire, puis HAKO conseille la page suivante.

import { useCallback, useMemo, useState } from 'react';

import { useMagazine } from '@/hooks/useMagazine';
import { PageSpec, PageTextKey, TemplateId } from '@/types/magazine';
import { adoptedSpec, guideSuggestions, materialize, specsForTemplate, starterSpecs, templateLibrary, withPhoto, withText } from '@/utils/magazine';
import { photoSlots } from '@/utils/magazineHtml';

/** `blank` : partir de zéro (couverture + sommaire), avec les pages conseillées par HAKO. */
export function useMagazineEditor(tripId: string, opts: { blank?: boolean } = {}) {
  const m = useMagazine(tripId);
  const [draft, setDraft] = useState<PageSpec[] | null>(opts.blank ? starterSpecs() : null);
  const [saving, setSaving] = useState(false);
  const specs = useMemo(() => draft ?? m.specs, [draft, m.specs]);
  const placed = useMemo(() => (m.source ? materialize(m.source, specs) : []), [m.source, specs]);
  const library = useMemo(() => (m.source ? templateLibrary(m.source, specs) : []), [m.source, specs]);
  const suggestions = useMemo(() => (m.source ? guideSuggestions(m.source, specs) : []), [m.source, specs]);

  /** Repart d'un numéro vierge (brouillon, enregistré seulement avec « Valider »). */
  const startBlank = useCallback(() => setDraft(starterSpecs()), []);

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

  /** Met une photo de l'album à un emplacement de la page n° `pageIndex` (les autres photos restent). */
  const setPhoto = useCallback((pageIndex: number, slot: number, photoId: string) => {
    const pl = placed[pageIndex];
    if (!pl || pl.spec === null || !m.source) return;
    const current = photoSlots(m.source, pl.page).map(sl => sl.photo?.id ?? null);
    const specIndex = pl.spec;
    edit(list => list.map((s, i) => (i === specIndex ? withPhoto(s, current, slot, photoId) : s)));
  }, [placed, m.source, edit]);

  /** Réécrit un texte de la page n° `pageIndex`. */
  const setText = useCallback((pageIndex: number, key: PageTextKey, value: string) => {
    const specIndex = placed[pageIndex]?.spec;
    if (specIndex === null || specIndex === undefined) return;
    edit(list => list.map((s, i) => (i === specIndex ? withText(s, key, value) : s)));
  }, [placed, edit]);

  /** Page photo ajoutée pour l'impression : on la garde dans le plan pour pouvoir la retoucher. */
  const adopt = useCallback((pageIndex: number): boolean => {
    const pl = placed[pageIndex];
    const spec = pl && pl.spec === null ? adoptedSpec(pl.page) : null;
    if (!spec) return false;
    edit(list => [...list, spec]);
    return true;
  }, [placed, edit]);

  const { previewOf } = m;
  /** Une page seule, touchable (éditeur de page) */
  const pageHtml = useCallback(
    (pageIndex: number, selected: string | null) => previewOf(specs, { only: [pageIndex], edit: { selected } }),
    [previewOf, specs],
  );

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
    loading: m.loading, source: m.source, specs, placed, library, suggestions, startBlank,
    dirty: draft !== null, isCustom: m.isCustom, saving,
    move, remove, replace, add, save, reset, setPhoto, setText, adopt, photos: m.source?.photos ?? [],
    previewHtml: () => m.previewOf(specs),
    pageHtml,
  };
}
