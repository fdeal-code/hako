# HAKO — Contexte projet

> App mobile collaborative de planification de voyage (iOS/Android)
> "La boîte où tu mets tout pour organiser un voyage entre potes"

## Stack

- React Native + Expo Router
- Supabase (Auth, Database PostgreSQL, Storage) — 21 tables, RLS activé, triggers automatiques, 4 buckets Storage
- react-native-reanimated (animations)
- APIs : Google Places, Unsplash, oEmbed (TikTok/Reels)
- Ionicons (icônes — UNIQUEMENT Ionicons, jamais d'autre lib)
- TypeScript strict (`noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`)
- Repo : `fdeal-code/hako`
- Supabase : `tpiwpmqijitzyyujzvqu.supabase.co`

## Architecture

```
Screen → Hook → Service → Supabase
```

Ordre de développement pour chaque feature :

```
Types → Service → Hook → UI Components → Screen
```

Développer **step by step**, feature par feature, jamais tout d'un coup.

## Design System — « éditorial calme » (v1.0, décembre 2026)

Source de vérité : Figma [HAKO](https://www.figma.com/design/oYkLhtbgD5qedJU7TGCgKm/HAKO) (`oYkLhtbgD5qedJU7TGCgKm`) — page **DA** → cadre « Design system · HAKO » pour les règles, page **Maquette VF** pour les écrans. Tokens dans `constants/theme.ts`.

### Maquettes — page « Maquette VF » (source de vérité visuelle)

Organisée en arborescence (sections Figma, écrans iPhone 393 × 852). Pour un écran : `get_design_context` sur son node-id (lien `…/HAKO?node-id=XXX-YYY`), puis **adapter** au code existant (composants, tokens) — ne jamais recopier le code généré.

- **1 · Avant connexion** — Bienvenue, Connexion, Mot de passe oublié, Inscription
- **2 · Lien d'invitation** — Invité (créer son compte, bienvenue, premier vote), Invitation · Carte d'embarquement `945:4513`, Messagerie · Aperçu du lien `945:4632`
- **3 · Accueil** — premier lancement, actif, Partager vers Hako `936:4506`
  - **3.1 · Créer un voyage** — destinations, recherche de ville, dates, nuits par ville, qui embarque, nom & couverture, style & budget
  - **3.2 · Le voyage** — Dashboard, « On ajoute quoi ? », puis une section par module : **Envies & votes**, **Planning**, **Budget**, **Documents & import**, **Carte & itinéraire**, **On t'aide** (activités, logements, proposer un logement `936:4566`), **Préparatifs**, **Groupe & réglages**, **Après le voyage** (récap, stories, album, anecdotes, avis, magazine)
  - **3.3 · Compte & notifications** — compte, ajouter un ami, notifications, profil `943:4507` (« Passeport » : `app/(tabs)/profile.tsx` + `components/profile/`, calculs `utils/passport.ts` — tampons des pays visités via `trip_stops.country_code`, voyages · pays · km · amis ; réglages `app/account/settings.tsx`, amis `app/account/friends.tsx`) ; **profil d'un autre voyageur** `app/user/[id].tsx` (même passeport, limité aux voyages faits ensemble — les règles d'accès ne montrent que les voyages communs ; bouton Ajouter en ami / Demande envoyée / Accepter / Vous êtes amis), ouvert depuis les membres du voyage (Réglages), Tes amis, les ronds d'amis du profil et les demandes d'ami de la boîte de réception
- **Composants (à réutiliser)** `941:4541` — icônes Ionicons de l'app, clavier iOS (AZERTY / pavé numérique), **Champ**, **Bouton**
- **Divers (hors app)** — wireframes

Composants Figma de référence :

| Composant | Variantes | Mesures |
|---|---|---|
| **Bouton** `931:3132` | Primaire (braise, ombre braise) · Secondaire (fond crème, contour encre 1,5) · Sombre (encre) | pilule, hauteur 56, rayon 99, padding 24, icône 20 + écart 8, texte SF Semibold 16 |
| **Champ** `931:3119` | Repos (contour sable 1, texte brun) · Actif (contour braise 2 + curseur braise, clavier ouvert) · Rempli (texte encre) | label SF Semibold 13 brun au-dessus (écart 8) ; champ blanc hauteur 56, rayon 20, padding 18, icône 20 + écart 12, texte SF Medium 16 |

**ZÉRO valeurs hardcodées** : tout référence les tokens du thème (`Palette`, `Colors`, `Typography`, `Spacing`, `Radii`, `Shadows`, `Motion`). Ionicons uniquement. Bottom sheets → pages plein écran. Micro-animations via `react-native-reanimated` (`AnimatedPressable`, `AnimatedCard`).

### Couleurs — sept couleurs chaudes (`Palette`)

| Nom | Hex | Rôle | Token |
|---|---|---|---|
| Encre | `#1A1815` | texte principal, fonds sombres, filtres actifs | `Colors.primary`, `textPrimary`, `textInk` |
| Crème | `#FBF8F2` | fond de l'app, texte sur sombre | `Colors.background`, `textInverted` |
| Sable | `#EDE7DD` | fonds de section, emplacements, bordures | `Colors.line`, `border` |
| Sable clair | `#F4EFE7` | contenu sous les cartes | `Colors.surfaceAlt` |
| Brun | `#6B6155` | texte secondaire | `Colors.textSecondary`, `textMuted` |
| Grès | `#B8AD9F` | texte tertiaire, bordures discrètes, sous-texte sur encre | `Colors.textTertiary`, `textOnDark` |
| Braise | `#E4572E` | **accent unique** : action principale, alertes | `Colors.accent`, `negative` |

- **La braise est le seul accent** : elle signale l'action principale (un seul bouton braise par écran) ou une info importante, **jamais la déco**.
- Proportions à l'écran : crème 60 %, encre 20 %, sable 12 %, braise 8 %.
- Les cartes sont blanches (`Colors.surface`) posées sur la crème.
- Couleurs « de données » hors palette tolérées : `positive` (vert budget), `stopPalette`, `placeColors`, `matchGradients`, catégories de documents.

### Typographie

| Rôle | Police | Token |
|---|---|---|
| Display | Bricolage Grotesque ExtraBold 92, −4 % | `Typography.display` (= `titleHero`) |
| Titre d'écran | Bricolage SemiBold 32 | `Typography.displayTitle` (= `titlePage`) |
| Titre de carte | Bricolage Bold 22 | `Typography.displayCard` |
| Label de tuile | Bricolage Bold 14, **écrit en capitales** | `Typography.displayLabel` |
| Corps | SF Pro Medium 17 | `Typography.bodyLarge` |
| Secondaire | SF Pro Medium 14 | `Typography.body` |
| Bouton | SF Pro Semibold 16 | `Typography.button` |
| Légende | SF Pro Semibold 12 | `Typography.bodySmall` |

Bricolage (titres, chiffres, magazine) est chargée dans `app/_layout.tsx` (`@expo-google-fonts/bricolage-grotesque` : 600, 700, 800) ; SF Pro = police système (interface, textes, boutons). Pas d'Inter.

### Formes, espacements, ombre

- **Rayons** (quatre seulement) : `99` pilules et boutons ronds (`Radii.full`) · `30` cartes et tuiles (`Radii.pill`) · `24` listes (`Radii.lg`) · `16` vignettes (`Radii.sm`).
- **Grille de 4 px** : `4` micro · `8` entre éléments · `12` dans les pastilles · `16` entre sections · `20` marges d'écran · `32` grandes cartes · `40` blocs (`Spacing.xs … xxl`).
- **Une seule ombre, la même partout** : `0 · 10 · 30 · noir 15 %` (`Shadows.card`) — cartes, boutons et menus flottants. Rien d'autre n'a d'ombre. Plus de glassmorphisme.

### Composants

- **Boutons** : principal braise (un seul par écran, ex. « Partant ! ») · secondaire contour encre (« Bof ») · confirmation encre (« Valider ») · boutons ronds 64 px pour la navigation (`StepActions`, `BackBar`, `NavButton`).
- **Filtres** (`FilterButton`) : actif = encre, inactif = contour. **Menu flottant** : retour, ajouter, filtrer.
- **Pastille d'info** : « 02 → 09 juin ».
- **Tuiles du dashboard (bento)** : crème + contour = contenu neutre · encre = l'info qui compte maintenant · pointillés braise = vide, invite à agir · braise = suggestion HAKO (affiliation).
- **Icônes** : Ionicons, trait fin, encre par défaut, braise seulement pour un état actif.

### Ton

Tutoiement, phrases courtes et humaines. Oui : « C'est à toi de voter sur 3 envies. », « Oups, la connexion a lâché. On réessaie ? ». Non : « Action requise : 3 éléments en attente de validation. », « Erreur 503 : service indisponible. »

### Logo — piste 2, « le hanko »

- Composant `components/brand/Logo.tsx` (`version` : `Sceau` | `Tampon` | `Mono` | `Mini` | `Horizontal` | `Empilé`, `fond` : `Clair` | `Sombre`, `size` = hauteur). SVG exportés de Figma dans `assets/images/logo/`, affichés avec `expo-image`.
- Sceau = icône et app ; Tampon = magazine et impression (penché à −8°) ; Horizontal = navigation, pied de page ; Mini (« H » seul) en dessous de 24 px (automatique pour le Sceau).
- Utilisé sur l'écran d'accueil (`app/(auth)/login.tsx`, Empilé) et l'écran de chargement (`app/_layout.tsx`, Sceau).
- Icônes de l'app (`app.json`) : `icon.png` 1024 (sceau braise plein cadre), Android adaptive (fond braise + lettres crème, monochrome), `splash-icon.png` (fond crème / encre en sombre), `favicon.png` (Mini). Les régénérer depuis les SVG si le logo change.

## État actuel du projet

### ✅ Phase 1 — Fondations (TERMINÉ)

- Expo Router avec navigation complète (auth guard, stacks, tabs du trip)
- TypeScript strict configuré
- Design system complet : 5 fichiers de tokens + 8 composants atomiques
- Supabase : client typé, migration SQL complète (21 tables, RLS sur tout, triggers auto), 4 buckets Storage
- Auth : Welcome, Login, Register 3 étapes avec `StepIndicator` animé

### ✅ Phase 2 — Core loop (TERMINÉ)

- Home avec liste des trips, FAB, état vide illustré, salutation contextuelle
- Création de trip en 5 étapes : Google Places autocomplete → nom (avec suggestions) → date picker natif → grille Unsplash → invitation d'amis
- Dashboard du trip avec hero cover, countdown, membres, raccourcis et actions rapides

### ✅ Phase 3b — Multi-étapes, aide & votes (code prêt, migrations à appliquer)

> Migrations à appliquer dans l'ordre : voir `supabase/README.md` (4 fichiers `20261008*`).

- **Voyages multi-étapes** : table `trip_stops` (`types/tripStops.ts`, `services/tripStopService.ts`, `hooks/useTripStops.ts`, calculs purs dans `utils/tripStops.ts`)
- **Création en 6 étapes** : Destinations (1+ villes) → Dates → *Une nuit, un lieu* (si plusieurs villes) → Qui embarque → Nom & couverture → Style & budget (`components/createTrip/`)
- **Itinéraire** : `app/trip/[id]/itinerary.tsx` (réordonner, ajouter, retirer une ville, répartir les nuits)
- **Cartes** : étapes + tracé sur les DEUX cartes (`ExpandedMapView` et `map.tsx`) via `components/map/StopMarkers.tsx`
- **Planning** : points de couleur par ville, bandeau « où est-on » / jour de transfert, `stop_id` sur les items
- **Dashboard** : carte coupée en deux + Vos envies (compteur « à voter »), tuile **On t'aide** + Budget
- **On t'aide** : `app/trip/[id]/help.tsx`, liens partenaires pré-filtrés (`utils/affiliateLinks.ts`)
- **Envies** : vote à la **majorité** (`utils/wishVotes.ts`), relance WhatsApp, rangement auto dans la ville la plus proche + filtre par ville
- **Documents** : la checklist « Prêt pour le départ ? » (`trip_checklist`) vit dans les Préparatifs (`app/trip/[id]/preparation.tsx`), une bande y mène depuis Documents
- **Import de réservations** : e-mail collé, PDF ou capture (aussi via le menu Partager) → Edge Function `parse-booking` (Claude, JSON strict, n'écrit rien) → vérification dans `app/trip/[id]/import.tsx` → document + planning + dépense créés avec les droits de l'utilisateur. **Vols du calendrier** : « Ajouter à Calendrier » sous l'e-mail (Apple Mail, Gmail) → Hako lit le calendrier du téléphone (`expo-calendar/legacy`, seule API dispo dans Expo Go ; `services/calendarService.ts`), reconnaît les vols pendant le voyage (`utils/calendarFlights.ts`, ±1 jour) → bande « Vol dans ton calendrier » sur le tableau de bord (`FutureBento`, seulement si l'accès est déjà accordé ; la croix l'écarte) et bouton « Mes vols du calendrier » dans l'import (`?from=calendar`) → même vérification. Pas de prix dans le calendrier → pas de dépense. **Saisie à la main** (« Saisir à la main » dans l'import) : fiche vide (type, jour « 31/12 », heure « 6h », trajet ou adresse, montant) → même enregistrement ; sans confirmation, le document garde un résumé texte (`bookingSummary` dans `utils/bookingImport.ts`)
- **Départ et transport** (« Comment vous y allez ? ») : `app/trip/[id]/getting-there.tsx`, ouvert juste après « Créer la Hako » (`?from=created`), après avoir rejoint un voyage par lien ou depuis l'inbox (`?from=joined`, on parle d'abord de son propre départ) et depuis Réglages du voyage › Départ et transport. Après création / invitation, toutes les sorties mènent au **tableau de bord du voyage** (l'import reçoit `?next=dashboard`). **Pas encore réservé** (avion/train/bus) → billets proposés : Aviasales déjà cherché (codes ville IATA via l'autocomplete public Travelpayouts, `iataCityCode`, URL `aviasales.com/search/LYS0105ROM07052` dans `aviasalesUrl`) + Omio (accueil : son lien profond demande des identifiants de gares), ouverts par `openPartner(…, 'getting_there')` → commission Travelpayouts. Ville de départ pour **tout le groupe** ou **juste moi** (le départ perso remplace celui du groupe), transport (avion/train/voiture/bus/pas décidé), « déjà réservé ? » → écran d'import du billet. Table `trip_departures` (migration `20261218120000`, test `supabase/tests/trip_departures_test.sql`). Carte : drapeau au point de départ + trajets aller/retour (`buildLegs(stops, tickets, departure)` dans `utils/tripMap.ts`).
- **Notifications** : activité des voyages (triggers SQL) dans la sheet de la cloche (`components/notifications/TripActivityList.tsx`)
- **Accueil** : « Prochain voyage · J-x » + « n envies à voter » sur la carte voyage
- **Lien d'invitation** : `app/join/[token].tsx` (aperçu sans compte → connexion → rejoindre), bouton WhatsApp dans `InviteSheet`
- **Budget** : répartition par ville, `stop_id` sur les nouvelles dépenses ; toucher une dépense ouvre sa fiche `app/trip/[id]/expense/[expenseId].tsx` (payé par, part de chacun) → « Modifier » (`expense/new?expenseId=` : tout sur **une seule page**, montant, titre, catégorie, jour, payé par, pour qui ; parts recalculées à parts égales) ou « Supprimer » (seul endroit : plus de suppression en glissant dans la liste). Budget / Équilibre / dépense sans ombre portée (filet `Colors.line`, jeton `Shadows.none`)
- **Événements sur place** : Edge Function `fetch-trip-events` (Ticketmaster, cache 24 h dans `trip_events`) → onglet Activités de « On t'aide », ajout aux envies en 1 tap
- **Réglages notifications** : `app/settings/notifications.tsx` (`notification_prefs`, triggers qui respectent « off »)
- **Anecdotes** : carnet des phrases cultes (`app/trip/[id]/anecdotes.tsx`, ajout `anecdote-new.tsx`, `hooks/useAnecdotes.ts`, calculs `utils/anecdotes.ts`), cœurs en direct, les 4 plus votées iront dans le magazine ; tuile du dashboard d'après-voyage (`PastBento`), « Les phrases cultes » du récap, raccourci de la page Ajouter
- **Album amélioré** : `app/trip/[id]/past-photos.tsx` — Tout (par jour) / Best-of (épinglées puis plus likées) / Par jour, likes en direct, visionneuse avec « Épingler dans le magazine » (`components/album/`), calculs `utils/album.ts`
- **Magazine (étape 1/3)** : `app/trip/[id]/magazine.tsx` (aperçu, format, exemplaires par membre, −10 % dès 4, total) et `magazine-pages.tsx` (toutes les pages). Assemblage automatique selon les règles de la bibliothèque de modèles dans `utils/magazine.ts` (chapitre par étape ou par journée, pages Groupe/Données seulement si les données existent, multiple de 4, quatrième en dernier) ; mise en page HTML A4 unique pour l'aperçu (WebView) et le futur PDF dans `utils/magazineHtml.ts`. Commander = intention enregistrée (`magazine_order_intent`) en attendant Prodigi + Stripe. Éditeur (étape 2) : `app/trip/[id]/magazine-edit.tsx` + `hooks/useMagazineEditor.ts` — plan du numéro = liste de modèles (`PageSpec`), rempli par `materialize()` ; réordonner, styles (couverture Photo/Grille/Typo, mises en page photo), supprimer, ajouter depuis la bibliothèque (`templateLibrary`, modèles grisés sans données), texte libre ; enregistré pour le groupe dans `trip_magazines`. Éditeur de page (Figma `948:5016`, `components/magazine/PageEditor.tsx`) : toucher une page (vignette de l'écran Magazine ou ligne de la liste) l'ouvre en grand ; on touche une photo ou un texte dans la page (`data-edit` dans le HTML, message de la WebView) → choix d'une photo de l'album (`PhotoPickerPage`) ou réécriture des textes (`PageTextsPage`) ; retouches gardées dans `PageSpec.edit` (ids des photos par emplacement, titre / sous-titre), photos choisies jamais reprises ailleurs ; une page photo ajoutée par HAKO peut être « gardée » pour être retouchée. PDF (étape 3) : « Télécharger le PDF · gratuit » → `services/magazinePdfService.ts` (expo-print, A4 595 × 842 pt, polices Bricolage intégrées en base64, photos en <img> pour être chargées avant l'impression, échelle 1 sur iOS et 4/3 sur Android) puis partage (expo-sharing). Reste pour l'impression Prodigi : fond perdu 3 mm et envoi du fichier (étape commande)
- **Magazine · modèles refaits + deux façons de faire** : modèles alignés sur Figma « Magazine · Modèles » (`785:2302`) — Journée (`786:2440`, phrase « Au programme : … »), Étape (`786:2459`, « Milan → Rome », km · nuits · dates, 1 grande photo + 2, légende), Notre QG (`786:2486`), Texte libre / Le carnet (`786:2508`, + 1 photo), Trombinoscope (photos de profil `MagazineSource.avatars`), Carte (trajet en courbes + pastilles des villes), Budget (`786:2702`, total en grand, « soit X € chacun », barres, photo). Légendes et textes réécrivables (`PageEdit.body`, `withText` sur chapitre/récit) ; emplacement photo vide masqué hors édition. Sur l'écran Magazine, « VOTRE MAGAZINE » : « HAKO le crée tout seul » (numéro proposé, `defaultSpecs`) ou « Partir de zéro, avec de l'aide » → pas à pas `app/trip/[id]/magazine-start.tsx` + `hooks/useMagazineBuilder.ts` : 1) choix de la couverture (Photo, Grille, Typo, aperçus réels), 2) à chaque étape 4 pages proposées dans l'ordre d'un numéro (`guideSuggestions`, jamais un modèle grisé ni une page unique déjà là), montrées telles qu'imprimées et déjà remplies, + « Tous les modèles » ; Retour = enlève la dernière page ; « Terminer · N pages » enregistre pour le groupe. Dans l'éditeur, « Repartir de zéro, avec de l'aide » ouvre ce pas à pas
- **Écran Magazine refait façon Travel Book (Polarsteps)** : `app/trip/[id]/magazine.tsx` — couverture en grand comme un livre (toucher = feuilleter), titre + « N°01 · X pages · mois », boutons Feuilleter / Personnaliser ; « Créé en un clic » = ce que HAKO a mis dedans (`magazineHighlights` dans `utils/magazine.ts`, exposé par `useMagazine().highlights`) + lien discret « partir de zéro, avec de l'aide » (ou « revenir à la version de HAKO ») ; « Choisis un style » (2 cartes côte à côte), exemplaires par membre, livraison offerte, PDF gratuit, total, Commander. `magazine-pages.tsx` = feuilleter une page à la fois (glisser ou flèches, compteur, « Modifier cette page » → éditeur sur cette page)
- **Numéro automatique de HAKO (sans IA)** : `defaultSpecs` dans `utils/magazine.ts` → couverture (phrase = phrase culte la plus votée si ≤ 48 caractères, sinon potes · villes · jours), sommaire, pour chaque chapitre ouverture + récit + une page photo de ses photos restantes (trio / duo / pleine page selon ce qui reste ; la mise en page rétrécit plutôt que de prendre les photos d'un autre jour, spec `{ t: 'photo', layout, key }`), planche de 6 pour les photos hors chapitres, logements (2 max), bande (≥ 2 membres), phrases cultes, trophées, trajet, chiffres, budget (si dépenses), best-of, et « Ce qu'on retiendra » seulement si elle remplace une page blanche. Aucun appel extérieur. (Une version écrite par l'IA a été essayée puis retirée à la demande : copie hors du dépôt dans `~/Desktop/Studio Deal/hako-archive/magazine-ia/`.)
- **Carte du trajet (magazine)** : vrai fond de carte dessiné en SVG (mer, côtes, frontières) depuis `utils/worldOutline.ts` (Natural Earth 1:50m, domaine public, simplifié, généré : ne pas éditer), passé à `renderMagazineHtml` via `MagazineAssets.world` ; projection Mercator, cadre ajusté aux villes (3° minimum), trajet en courbes. Page « Le trajet » ajoutée au numéro de HAKO dès qu'une ville est située (même une seule) ; « Revenir au magazine proposé par HAKO » pour l'inverse
- **Tests** : `npm run test:utils` (fonctions pures de `utils/`, lanceur intégré de Node ≥ 22, sans dépendance)

### ➡️ Phase 3 — En cours

- **Module Wishes** : les 3 types de cartes (Lieu, Inspi, Orga), votes +1/-1, mood tags, filtres

### 📋 Phase 4+ — À venir (voir docs/FEATURES.md pour les specs détaillées)

- 🗳 Sondages rapides (Quick Polls)
- 📱 Feed d'inspiration partagé
- 🔗 Share Sheet natif
- 📲 Deep links WhatsApp
- 📸 Stories/Moments du voyage
- 🏆 Gamification (Badges/Titres)
- 🎰 Qui paye ? (Roulette)
- 🎫 Import réservations

## Base de données Supabase

### Tables (21 au total — migration SQL complète avec RLS et triggers)

Tables principales :

- `trips`, `trip_members`, `wishes`, `wish_votes`, `planning_items`
- `documents`, `expenses`, `expense_splits`
- `invitations`, `friendships`, `profiles`

### Storage buckets (4)

- `avatars` — photos de profil
- `covers` — images de couverture des trips
- `documents` — fichiers partagés
- (4e bucket à vérifier dans la migration)

### Sécurité

- ✅ RLS activé sur toutes les tables depuis la migration `20261009160000_rls_core_tables` (avant, 11 tables étaient ouvertes) : on ne voit et ne modifie que les voyages dont on est membre. Exceptions : création d'un voyage, invitation reçue (aperçu + s'ajouter soi-même), l'organisateur ajoute des membres (Trip Match), profils lisibles par les connectés.
- Helpers SQL (SECURITY DEFINER) : `is_trip_member`, `is_trip_owner`, `has_trip_invitation`, `is_wish_member`, `is_expense_member`.
- Test : `npx supabase db query --linked -f supabase/tests/rls_core_test.sql` (21 scénarios, tout est annulé à la fin).
- Préparatifs : les tâches d'orga sont des `wishes` de type `orga` ; `is_private = true` → visibles/modifiables seulement par leur auteur (RLS `wishes_*`, migration `20261009180000`). Test : `supabase/tests/private_tasks_test.sql` (11 scénarios).
- Documents (migration `20261012100000`) : bucket `documents` **privé** ; `documents.file_url` = chemin `<trip_id>/<fichier>`, ouvert par lien signé (`fileLink` dans `services/documentService.ts`) ; fichier lisible seulement par les membres qui voient le document ; document « Perso » (`is_shared = false`) visible par son auteur seul. Test : `supabase/tests/private_documents_test.sql` (12 vérifications).
- Mesure d'usage et plantages (migration `20261012110000`) : tables `app_events` / `app_errors`, écriture seule depuis l'app (aucune relecture), jamais de contenu personnel. `track()` / `reportError()` dans `services/telemetryService.ts` ; écran d'erreur `ErrorBoundary` dans `app/_layout.tsx`. Chiffres : `npx supabase db query --linked -f supabase/queries/beta_metrics.sql`. Test : `supabase/tests/telemetry_test.sql`.
- Anecdotes (migration `20261203100000`) : tables `anecdotes` (phrase ≤ 140 caractères, qui l'a dite = membre du voyage, jour, étape) et `anecdote_votes` (un cœur par personne) ; lecture par les membres, on n'ajoute qu'en son nom et on ne supprime que les siennes. Test : `supabase/tests/anecdotes_test.sql`.
- Album amélioré (migration `20261203110000`) : `photo_likes` (un cœur par membre et par photo), `trip_photos.pinned` (« Épingler dans le magazine », changé uniquement via la fonction `set_photo_pinned`, réservée aux membres), `trip_photos.taken_at` + `day_date` remplis depuis l'EXIF à l'import. Test : `supabase/tests/album_likes_test.sql`.
- Magazine retouché (migration `20261203120000`) : `trip_magazines` (une ligne par voyage, `specs` = plan du numéro en JSON), lu et modifié par les membres, signé par `updated_by`. Test : `supabase/tests/trip_magazines_test.sql`.
- Invitation reçue dans l'app (migration `20261218140000`) : toucher l'invitation (accueil, notifications) ouvre le **même billet que le lien** (`app/join/[token].tsx`) via `invite_token_for_invitation(id)` (lien actif du voyage, seulement pour l'invité, tant que l'invitation est en attente) ; `join_trip_with_token` passe mes invitations en attente du voyage à « acceptée ». Hook `useOpenInvitation` (repli : rejoindre directement si la fonction manque). Test : `supabase/tests/invitation_boarding_pass_test.sql`.
- La clé publique (anon) ne lit plus rien sans connexion : les scripts de démo passent par `npx supabase db query --linked`.
- `.env` non tracké par git → recréer avec :
  - `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` — ⚠️ pas `..._GOOGLE_PLACES_...` : c'est ce nom exact que lit le code (autocomplete + geocoding ; activer les APIs "Places" ET "Geocoding" sur la clé)
  - `EXPO_PUBLIC_UNSPLASH_ACCESS_KEY` (photos destinations/covers)
- Affiliation : **Travelpayouts** (un seul compte pour Booking, GetYourGuide, Omio, Rentalcars, eSIM, assurance…). Les liens de marque sont convertis à l'ouverture par la fonction serveur `partner-link` (`services/partnerService.ts` → `openPartner`), lien d'origine si la conversion échoue (Kiwi.com n'est pas pris en charge par l'API). Secrets Supabase (jamais dans l'app) : `TRAVELPAYOUTS_TOKEN`, `TRAVELPAYOUTS_MARKER`, `TRAVELPAYOUTS_TRS`. Statistiques par emplacement via `sub_id` = `hako_<placement>`. Les anciens identifiants par marque (`EXPO_PUBLIC_BOOKING_AID`…) ne servent plus.

### Partage depuis TikTok / Instagram (Share Sheet natif)

- `expo-share-intent` (config dans `app.json`) : Hako apparaît dans le menu Partager. Le lien reçu ouvre `app/share.tsx` (choix du voyage) puis `trip/[id]/wish/new?link=…` (aperçu « Joli spot ! »).
- `app/+native-intent.tsx` redirige le lien interne `hako://dataUrl=…` vers `/share` ; `ShareIntentProvider` dans `app/_layout.tsx` (désactivé dans Expo Go).
- `plugins/withShareExtensionDisplayName.js` affiche « Hako » dans le menu Partager (doit rester AVANT `expo-share-intent` dans `app.json`).
- ⚠️ Ne marche PAS dans Expo Go : il faut un build de développement (`eas build --profile development`, ou `npx expo run:ios` avec Xcode). Identifiants : `com.fdealcode.hako`, App Group `group.com.fdealcode.hako`.

## ⚠️ PIÈGES CRITIQUES

### 1. Carte — un seul écran

Depuis octobre 2026, toutes les cartes ouvrent **`app/trip/[id]/map.tsx`** (plein écran, maquette « Carte »). `components/map/ExpandedMapView.tsx` n'est plus utilisé (gardé pour mémoire). Briques : `components/map/TripMapParts.tsx`, données `hooks/useTripMap.ts`, calculs `utils/tripMap.ts`. Logements réservés (envie logement réservée ou document « Logement ») = maison braise (`LodgingPin`) dans « Tout le voyage » et dans chaque ville ; la position d'un document est retrouvée par son adresse (`lodgingQuery`, à l'import ou à l'ouverture de la carte) puis gardée dans `documents.details` (lat/lng). Les mini cartes du tableau de bord (avant / pendant / après) montrent aussi les maisons, en petit : `components/map/LodgingMarkers.tsx` (hook `useTripLodgings`).

### 1b. Deux dashboards

Ouvrir un voyage depuis l'accueil affiche `components/home/ExpandedDashboard.tsx` (overlay animé), **PAS** `app/trip/[id]/dashboard.tsx`. Les tuiles sont partagées : `components/dashboard/FutureBento.tsx` (à venir), `components/ongoing/NowCard.tsx` + `FutureBento` (en cours : carte noire « en ce moment » au-dessus des tuiles habituelles), `components/past/PastBento.tsx` (terminé) → modifier là, les deux dashboards suivent.

### 2. Debugging — première étape

Quand une feature ne marche pas → ajouter des `console.log` AVANT de changer du code :

- Données `undefined` ?
- Mauvais composant édité ?
- Requête Supabase avec erreur de relation ?

### 3. Dates : jamais `toISOString()` sur une date locale

`new Date(y, m, d).toISOString()` renvoie la veille en France (UTC+1/+2). Utiliser des chaînes `"YYYY-MM-DD"` et les helpers UTC de `utils/tripStops.ts` (`addDays`, `nightsBetween`, `tripDays`). Corrigé dans `create.tsx` et `planning.tsx` ; d'autres `toISOString().split('T')[0]` subsistent (dashboard « aujourd'hui »).

### 4. Supabase free tier

Le projet peut se pauser sans prévenir. Restaurer via le dashboard (pas de perte de données).

## Git

```bash
# Sauvegarder
git add . && git commit -m "description" && git push

# Récupérer
git pull && npm install && npx expo start --clear
```
