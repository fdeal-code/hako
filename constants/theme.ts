// HAKO Design System — « éditorial calme » v1.0 (décembre 2026)
// Source : Figma, page « DA » → « Design system · HAKO ».
// Sept couleurs chaudes (Palette) ; la braise est le SEUL accent (action
// principale, info importante, jamais la déco). Bricolage Grotesque pour les
// titres et chiffres, SF Pro pour l'interface. Formes très arrondies, grille
// de 4 px, une seule ombre partout.

// ─────────────────────────────────────────────
// PALETTE — variables Figma « HAKO · Couleurs »
// Proportions à l'écran : crème 60 %, encre 20 %, sable 12 %, braise 8 %.
// ─────────────────────────────────────────────
export const Palette = {
  encre:      '#1A1815', // texte principal, fonds sombres, filtres actifs
  creme:      '#FBF8F2', // fond de l'app, texte sur sombre
  sable:      '#EDE7DD', // fonds de section, emplacements
  sableClair: '#F4EFE7', // contenu sous les cartes
  brun:       '#6B6155', // texte secondaire
  gres:       '#B8AD9F', // texte tertiaire, bordures discrètes
  braise:     '#E4572E', // accent unique : actions, alertes
} as const;

// ─────────────────────────────────────────────
// COULEURS
// ─────────────────────────────────────────────
export const Colors = {
  // Backgrounds
  background: Palette.creme,      // fond d'écran
  surface:    '#ffffff',          // cartes blanches posées sur la crème
  surfaceAlt: Palette.sableClair, // nappe sous les cartes (dashboard)
  primary:    Palette.encre,      // filtre actif, bouton de confirmation, fonds sombres
  accent:     Palette.braise,     // LE seul accent : action principale (une par écran), alertes
  white:      '#ffffff',
  offWhite:   Palette.creme,      // compat — identique à background

  // Text
  textPrimary:   Palette.encre,
  textSecondary: Palette.brun,   // texte secondaire
  textTertiary:  Palette.gres,   // texte tertiaire, indications
  textInverted:  Palette.creme,  // texte sur fond sombre ou braise
  textMuted:     Palette.brun,   // sous-titres, libellés
  textInk:       Palette.encre,  // texte des cartes blanches

  // UI
  border:      Palette.sable,
  borderDark:  'rgba(26,24,21,0.15)', // bordure fine des cards opaques V2
  borderLight: 'rgba(255,255,255,0.3)',
  line:        Palette.sable, // segments inactifs, emplacements vides
  textOnDark:  Palette.gres,  // sous-texte sur fond encre
  overlay:     'rgba(0,0,0,0.2)',
  scrimClear:  'rgba(0,0,0,0)',    // dégradé photo/vidéo : haut transparent…
  scrimStrong: 'rgba(0,0,0,0.7)',  // …bas sombre pour lire la légende
  inkScrimTop:    'rgba(26,24,21,0.55)', // photo de la carte d'embarquement : haut encre (lire « CARTE D'EMBARQUEMENT »)…
  inkScrimBottom: 'rgba(26,24,21,0.05)', // …presque transparent en bas
  inkFadeClear:   'rgba(26,24,21,0)',    // carte photo (voyages du profil) : haut transparent…
  inkFade:        'rgba(26,24,21,0.85)', // …bas encre pour lire le nom
  glassLight:  'rgba(255,255,255,0.9)', // bouton lecture sur vidéo
  dangerSoft:  'rgba(228,87,46,0.25)',  // braise 25 % : bouton « supprimer » sur photo

  // Avatars sans photo (initiale) : couleurs chaudes de la palette
  avatarPalette: [Palette.gres, Palette.brun, Palette.encre] as const,

  // Budget
  positive: '#22C55E',   // montants positifs
  negative: Palette.braise, // montants négatifs (alerte)

  // Votes / Status
  vote: {
    love:     '#FF4B6E',
    pass:     '#C0C0C0',
    debate:   '#F5A623',
    pending:  '#ADADAD',
    archived: '#D0D0D0',
  },

  // Badge gradients (glassmorphism pills sur cards)
  badge: {
    orga:   { start: 'rgba(67,100,61,0.8)',  end: 'rgba(45,78,46,0.6)' },
    tiktok: { start: 'rgba(255,65,5,0.6)',   end: 'rgba(255,65,5,0.4)' },
  },

  // Étapes d'un voyage multi-villes (1re ville, 2e, 3e…) — repris en boucle
  stopPalette: ['#1A1815', '#E4572E', '#8A8883', '#C9A227', '#3B7A57'] as const,
  // Repères de la carte, par type de lieu
  // Dégradés Trip Match (cartes de swipe, propositions, carte d'entrée)
  matchGradients: {
    ocean:    ['#4A9FD8', '#1F5E8C'],
    mountain: ['#7BA05B', '#3E5B2E'],
    city:     ['#8B7BB8', '#4A3E6B'],
    country:  ['#D8A855', '#8C6A1F'],
    chill:    ['#6BBFA3', '#2E7D5F'],
    party:    ['#E86A8A', '#9C2E4E'],
    culture:  ['#C4924F', '#7A5220'],
    food:     ['#E88A4A', '#A34E1F'],
    entry:    ['#2E2C4A', '#1C1C1C'],
  } as const,

  placeColors: {
    hotel:      '#1A1815',
    restaurant: '#E4572E',
    cafe:       '#B5651D',
    bar:        '#8E44AD',
    monument:   '#C9A227',
    activity:   '#3B7A57',
    photo_spot: '#2E86C1',
    other:      '#6B6155',
  } as const,

  // Tab bar
  tabBar: {
    background: '#ffffff',
    active:     Palette.encre,
    inactive:   Palette.gres,
  },
};

// ─────────────────────────────────────────────
// GLASSMORPHISME — 3 niveaux
// ─────────────────────────────────────────────
export const Glass = {
  // Niveau 1 — badges, filtres
  sm: {
    blur:       5,
    background: ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.15)'] as const,
    border:     'rgba(255,255,255,1)',
  },
  // Niveau 2 — navigation flottante, boutons action
  md: {
    blur:       10,
    background: ['rgba(255,255,255,0.7)', 'rgba(255,255,255,0.2)'] as const,
    border:     'rgba(255,255,255,0.8)',
  },
  // Niveau 3 — cards Organisation
  lg: {
    blur:       10,
    background: ['rgba(230,230,230,0.6)', 'rgba(128,128,128,0.4)'] as const,
    border:     'rgba(255,255,255,0.3)',
  },
};

// ─────────────────────────────────────────────
// POLICES — Bricolage Grotesque (titres, chiffres, magazine), chargée dans
// app/_layout.tsx via @expo-google-fonts/bricolage-grotesque ; SF Pro (police
// système) pour l'interface, les textes et les boutons. Tant que Bricolage
// n'est pas chargée, React Native retombe sur la police système.
// ─────────────────────────────────────────────
export const Fonts = {
  display:          'BricolageGrotesque_600SemiBold',
  displayBold:      'BricolageGrotesque_700Bold',
  displayExtraBold: 'BricolageGrotesque_800ExtraBold',
} as const;

const DISPLAY_SIZE = 92;
const DISPLAY_TRACKING = -0.04; // −4 %

// ─────────────────────────────────────────────
// TYPOGRAPHIE — échelle de la DA (Bricolage Grotesque + SF Pro)
//   Display        Bricolage ExtraBold 92, −4 %  → display / titleHero
//   Titre d'écran  Bricolage SemiBold 32          → displayTitle / titlePage
//   Titre de carte Bricolage Bold 22              → displayCard
//   Label de tuile Bricolage Bold 14, capitales   → displayLabel (texte écrit en capitales)
//   Corps          SF Pro Medium 17               → bodyLarge
//   Secondaire     SF Pro Medium 14               → body
//   Bouton         SF Pro Semibold 16             → button
//   Légende        SF Pro Semibold 12             → bodySmall
// ─────────────────────────────────────────────
export const Typography = {
  // Bricolage Grotesque — titres, chiffres
  display:      { fontFamily: Fonts.displayExtraBold, fontSize: DISPLAY_SIZE, letterSpacing: DISPLAY_SIZE * DISPLAY_TRACKING }, // « Italie »
  displayTitle: { fontFamily: Fonts.display, fontSize: 32 },      // titre d'écran : « Vos envies »
  displayCard:  { fontFamily: Fonts.displayBold, fontSize: 22 },  // titre de carte : « Kayak au lever du soleil »
  displayValue: { fontFamily: Fonts.display, fontSize: 24 },      // « 02 juin »
  quoteMark:    { fontFamily: Fonts.displayBold, fontSize: 40, lineHeight: 24 }, // guillemet braise des anecdotes
  displayLabel: { fontFamily: Fonts.displayBold, fontSize: 14 },  // label de tuile, écrit en capitales : « VOS ENVIES »
  displayAmount: { fontFamily: Fonts.displayBold, fontSize: 56 }, // montant saisi (« 42 € »)
  displayHero:  { fontFamily: Fonts.displayBold, fontSize: 26 },  // destination sur une photo
  displayCode:  { fontFamily: Fonts.displayExtraBold, fontSize: 40 }, // code d'étape du billet : « ROM »
  overline:     { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.6 }, // « CARTE D'EMBARQUEMENT »
  ticketLabel:  { fontSize: 10, fontWeight: '700' as const, letterSpacing: 1 },   // « DÉPART », « HAKO-K7XQ · GROUPE ITALIE »
  ticketValue:  { fontSize: 15, fontWeight: '700' as const },                     // « 02 JUIN »
  passportName: { fontFamily: Fonts.displayExtraBold, fontSize: 28 },  // nom sur le passeport du profil : « Alex Martin »
  passportStat: { fontFamily: Fonts.displayExtraBold, fontSize: 24 },  // chiffres du passeport : « 2 140 »
  tileTitle:    { fontFamily: Fonts.displayExtraBold, fontSize: 18 },  // nom sur une petite carte photo : « Norvège »
  tileName:     { fontFamily: Fonts.displayBold, fontSize: 20 },       // nom sur une carte voyage de l'accueil : « Barcelone »
  stampCode:    { fontFamily: Fonts.displayExtraBold, fontSize: 14 },  // tampon de pays : « ITA »
  stampYear:    { fontSize: 8, fontWeight: '700' as const, letterSpacing: 0.5 }, // année du tampon : « 2025 »
  caption:      { fontSize: 11, fontWeight: '500' as const },          // prénom sous un avatar, date sur une carte photo
  emoji:        { fontSize: 72 },                                // grand emoji (cartes de swipe, fête)
  // SF Pro — maquettes V2
  headerSmall: { fontSize: 20, fontWeight: '600' as const },     // « Nouveau voyage »
  cardTitle:   { fontSize: 16, fontWeight: '600' as const },     // titres des cartes blanches
  button:      { fontSize: 16, fontWeight: '600' as const },     // « Partant ! »
  // Titres (compat) : alignés sur l'échelle Bricolage de la DA
  titlePage: { fontFamily: Fonts.display, fontSize: 32 },   // = displayTitle
  titleHero: { fontFamily: Fonts.displayExtraBold, fontSize: DISPLAY_SIZE, letterSpacing: DISPLAY_SIZE * DISPLAY_TRACKING }, // = display : destination sur la carte voyage
  section:   { fontSize: 20, fontWeight: '600' as const },  // SF Pro Semibold
  filter:    { fontSize: 14, fontWeight: '500' as const },  // pills filtres / badges
  // SF Pro — textes
  bodyLarge: { fontSize: 17, fontWeight: '500' as const },  // corps : « Le groupe vote, HAKO s'occupe du reste. »
  body:      { fontSize: 14, fontWeight: '500' as const },  // secondaire : « 2 partants · 2 en attente »
  bodySmall: { fontSize: 12, fontWeight: '600' as const },  // légende : « À toi de voter sur 3 envies »
  rowTitle:  { fontSize: 15, fontWeight: '600' as const },  // lignes des cartes blanches (maquettes V2)
  chip:      { fontSize: 13, fontWeight: '600' as const },  // pastilles compactes (ambiances, « Coller »)
};

// ─────────────────────────────────────────────
// SPACING — grille de 4 px
// ─────────────────────────────────────────────
export const Spacing = {
  xs:  4,   // micro
  sm:  8,   // entre éléments
  sm2: 12,  // dans les pastilles
  md:  16,  // entre sections
  md2: 20,  // marges d'écran
  lg:  24,  // padding larges
  xl:  32,  // grandes cartes
  xxl: 40,  // blocs
};

// ─────────────────────────────────────────────
// RADIUS
// ─────────────────────────────────────────────
// La DA n'a que quatre rayons : 16 vignettes, 24 listes, 30 cartes et
// tuiles, 99 pilules et boutons ronds. Les autres clés sont des alias.
export const Radii = {
  sm:   16,  // vignettes, petites cartes
  md:   24,  // listes (alias de lg)
  lg:   24,  // listes
  xl:   30,  // cartes (alias de pill)
  pill: 30,  // cartes, tuiles du dashboard
  sheet: 30, // nappe du dashboard (alias de pill)
  full: 99,  // pilules, boutons ronds
};

// ─────────────────────────────────────────────
// OMBRE — une seule, la même partout : 0 · 10 · 30 · noir 15 %
// Cartes, boutons et menus flottants. Rien d'autre n'a d'ombre.
// sm / md / lg restent des alias pour le code existant.
// ─────────────────────────────────────────────
const SHADOW = {
  shadowColor:   '#000',
  shadowOffset:  { width: 0, height: 10 },
  shadowOpacity: 0.15,
  shadowRadius:  30,
  elevation:     5,
};
export const Shadows = {
  card: SHADOW,
  sm:   SHADOW,
  md:   SHADOW,
  lg:   SHADOW,
  /** Pas d'ombre portée (Budget, carte) : la carte se détache par un filet */
  none: { shadowOpacity: 0, elevation: 0 },
};

// ─────────────────────────────────────────────
// MOUVEMENT — micro-animations (react-native-reanimated)
// ─────────────────────────────────────────────
export const Motion = {
  pressScale:      0.96,  // boutons, cartes : léger enfoncement au toucher
  pressScaleSmall: 0.9,   // petits éléments (pastilles, ronds)
  spring:  { damping: 18, stiffness: 320, mass: 0.6 }, // retour élastique, sans rebond mou
  enter:   320,  // durée d'apparition (ms)
  stagger: 60,   // décalage entre éléments d'une liste (ms)
  maxStaggerItems: 8, // au-delà, tout apparaît en même temps
} as const;
