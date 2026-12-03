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
  stops: { name: string; startDate: string; endDate: string; lat: number | null; lng: number | null }[];
  planning: { day: string; time: string | null; title: string }[];
  photos: MagazinePhoto[];
  quotes: MagazineQuote[];             // déjà triées : les élues d'abord
  awards: { title: string; winner: string; detail: string }[];
  stats: { days: number; places: number; photos: number; total: number; perPerson: number };
}

export interface ProgrammeLine { time: string; title: string }

export type MagazinePage =
  | { id: string; kind: 'cover'; photo: MagazinePhoto | null }
  | { id: string; kind: 'toc'; photo: MagazinePhoto | null }
  | { id: string; kind: 'opening'; chapter: number; eyebrow: string; title: string; subtitle: string; photo: MagazinePhoto | null }
  | { id: string; kind: 'story'; chapter: number; rubric: string; headline: string; programme: ProgrammeLine[]; quote: MagazineQuote | null; photos: MagazinePhoto[] }
  | { id: string; kind: 'photo'; layout: 'full' | 'duo' | 'trio' | 'grid6'; photos: MagazinePhoto[]; caption: string | null }
  | { id: string; kind: 'quotes'; quotes: MagazineQuote[]; photos: MagazinePhoto[] }
  | { id: string; kind: 'stats'; photo: MagazinePhoto | null }
  | { id: string; kind: 'awards'; photo: MagazinePhoto | null }
  | { id: string; kind: 'bestof'; photos: MagazinePhoto[] }
  | { id: string; kind: 'notes' }
  | { id: string; kind: 'back' };

export type MagazinePageKind = MagazinePage['kind'];
