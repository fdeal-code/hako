// HAKO — Logo (piste 2, « le hanko »), composant Figma « Logo » (page DA)
// Versions : Sceau (icône, app), Tampon (magazine, impression — à pencher de
// −8° par l'appelant), Mono, Mini (≤ 24 px : le « H » seul), Horizontal
// (navigation, pied de page), Empilé. Fond : Clair ou Sombre selon
// l'arrière-plan. Fichiers SVG exportés de Figma : assets/images/logo/.

import { Image } from 'expo-image';

export type LogoVersion = 'Sceau' | 'Tampon' | 'Mono' | 'Mini' | 'Horizontal' | 'Empilé';
export type LogoFond = 'Clair' | 'Sombre';

const SOURCES = {
  Sceau:      { Clair: require('@/assets/images/logo/sceau-clair.svg'),      Sombre: require('@/assets/images/logo/sceau-clair.svg') },
  Tampon:     { Clair: require('@/assets/images/logo/tampon-clair.svg'),     Sombre: require('@/assets/images/logo/tampon-sombre.svg') },
  Mono:       { Clair: require('@/assets/images/logo/mono-clair.svg'),       Sombre: require('@/assets/images/logo/mono-sombre.svg') },
  Mini:       { Clair: require('@/assets/images/logo/mini.svg'),             Sombre: require('@/assets/images/logo/mini.svg') },
  Horizontal: { Clair: require('@/assets/images/logo/horizontal-clair.svg'), Sombre: require('@/assets/images/logo/horizontal-sombre.svg') },
  Empilé:     { Clair: require('@/assets/images/logo/empile-clair.svg'),     Sombre: require('@/assets/images/logo/empile-sombre.svg') },
} as const;

// Proportions (largeur / hauteur) des composants Figma
const RATIO: Record<LogoVersion, number> = {
  Sceau: 1, Tampon: 1, Mono: 1, Mini: 1,
  Horizontal: 321.07 / 96,
  Empilé: 116.11 / 148.26,
};

const MINI_MAX = 24; // en dessous, « HA / KO » n'est plus lisible

interface LogoProps {
  version?: LogoVersion;
  fond?: LogoFond;
  /** Hauteur en points */
  size: number;
}

export function Logo({ version = 'Sceau', fond = 'Clair', size }: LogoProps) {
  // Le sceau devient le « H » seul aux très petites tailles
  const v: LogoVersion = version === 'Sceau' && size <= MINI_MAX ? 'Mini' : version;
  return (
    <Image
      source={SOURCES[v][fond]}
      style={{ width: size * RATIO[v], height: size }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="HAKO"
    />
  );
}
