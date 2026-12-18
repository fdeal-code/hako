// HAKO — Magazine du voyage : données sources et pages pré-assemblées
// Les pages sont décrites ici (modèle + contenu) ; elles sont mises en page
// en HTML A4 par utils/magazineHtml.ts (aperçu dans l'app et PDF).

export interface MagazinePhoto {
  id: string;
  url: string;
  dayDate: string | null;
  takenAt: string | null;
  pinned: boolean;
  likes: number;
  author: string | null;   // prénom de qui l'a prise
}

export interface MagazineQuote {
  text: string;
  speaker: string;
  dayNumber: number | null;
  place: string | null;
  votes: number;
}

export interface MagazineSource {
  issue: number;                       // N°01
  trip: { name: string; destination: string; startDate: string; endDate: string; coverUrl: string | null };
  members: string[];                   // prénoms
  avatars?: (string | null)[];         // photos de profil, dans l'ordre de members (trombinoscope)
  stops: { name: string; startDate: string; endDate: string; lat: number | null; lng: number | null }[];
  planning: { day: string; time: string | null; title: string }[];
  photos: MagazinePhoto[];
  quotes: MagazineQuote[];             // déjà triées : les élues d'abord
  awards: { title: string; winner: string; detail: string }[];
  stats: { days: number; places: number; photos: number; total: number; perPerson: number };
  lodgings: { name: string; photo: string | null; stopName: string | null; nights: number }[];
  budget: { category: string; amount: number }[];   // par catégorie, du plus gros au plus petit
}

// ─── Plan du numéro (enregistré : table trip_magazines) ─────────────────────
// Chaque page est un modèle + son style ; HAKO la remplit avec les données.
// La couverture est toujours en premier, la quatrième ajoutée à la fin.
export type CoverStyle = 'photo' | 'grid' | 'typo';
export type PhotoLayout = 'full' | 'duo' | 'trio' | 'grid6' | 'grid9';

/**
 * Retouches d'une page par le groupe (éditeur de page) : photos choisies
 * (id, dans l'ordre des emplacements de la page) et textes réécrits.
 * Vide : HAKO choisit les photos et les textes.
 */
export interface PageEdit { photos?: string[]; title?: string; subtitle?: string; body?: string }
export type PageTextKey = 'title' | 'subtitle' | 'body';

type PageSpecBase =
  | { t: 'cover'; style: CoverStyle }
  | { t: 'toc' }
  | { t: 'chapter'; key: string }            // « stop:Florence » ou « day:2027-06-04 »
  | { t: 'story'; key: string }
  | { t: 'text'; title: string; body: string }
  | { t: 'photo'; layout: PhotoLayout; key?: string } // key : photos du même chapitre (« stop:1 », « day:… »)
  | { t: 'lodging'; index: number }
  | { t: 'crew' } | { t: 'quotes' } | { t: 'awards' }
  | { t: 'stats' } | { t: 'map' } | { t: 'budget' } | { t: 'bestof' };

export type PageSpec = PageSpecBase & { edit?: PageEdit };

export type TemplateId =
  | 'photo-full' | 'photo-duo' | 'photo-trio' | 'photo-grid6' | 'photo-grid9'
  | 'day' | 'stop' | 'lodging' | 'text'
  | 'crew' | 'quotes' | 'awards'
  | 'stats' | 'map' | 'budget';

export interface ProgrammeLine { time: string; title: string }

type MagazinePageBase =
  | { id: string; kind: 'cover'; style: CoverStyle; photo: MagazinePhoto | null; photos: MagazinePhoto[] }
  | { id: string; kind: 'toc'; photo: MagazinePhoto | null }
  | { id: string; kind: 'opening'; chapter: number; eyebrow: string; title: string; subtitle: string; body: string; photo: MagazinePhoto | null }
  /** Le récit d'un chapitre (Figma « Étape ») : titre, trajet, 3 photos, une légende (phrase culte ou programme) */
  | { id: string; kind: 'story'; chapter: number; rubric: string; eyebrow: string; headline: string; subtitle: string; caption: string; programme: ProgrammeLine[]; quote: MagazineQuote | null; photos: MagazinePhoto[] }
  | { id: string; kind: 'photo'; layout: PhotoLayout; photos: MagazinePhoto[]; caption: string | null }
  | { id: string; kind: 'text'; title: string; body: string; photo: MagazinePhoto | null }
  | { id: string; kind: 'lodging'; lodging: MagazineSource['lodgings'][number]; photo: MagazinePhoto | null }
  | { id: string; kind: 'crew' }
  | { id: string; kind: 'map' }
  | { id: string; kind: 'budget'; photo: MagazinePhoto | null }
  | { id: string; kind: 'quotes'; quotes: MagazineQuote[]; photos: MagazinePhoto[] }
  | { id: string; kind: 'stats'; photo: MagazinePhoto | null }
  | { id: string; kind: 'awards'; photo: MagazinePhoto | null }
  | { id: string; kind: 'bestof'; photos: MagazinePhoto[] }
  | { id: string; kind: 'notes' }
  | { id: string; kind: 'back' };

/** Une page remplie ; `custom` : ses textes réécrits par le groupe. */
export type MagazinePage = MagazinePageBase & { custom?: { title?: string; subtitle?: string; body?: string } };

/** Une page du numéro avec sa place dans le plan (null : page ajoutée pour l'impression ou quatrième) */
export interface PlacedPage { page: MagazinePage; spec: number | null }

export type MagazinePageKind = MagazinePage['kind'];
