// HAKO — MaskedView typé
// @react-native-masked-view/masked-view 0.3.2 (dernière version) déclare son
// composant comme une classe mélangée à NativeMethods : ce type n'est plus
// accepté en JSX avec React Native 0.88. Le composant natif fonctionne ; on
// le ré-exporte simplement avec un type de composant valide.

import type { ComponentType, ReactElement, ReactNode } from 'react';
import type { ViewProps } from 'react-native';
import NativeMaskedView from '@react-native-masked-view/masked-view';

export interface MaskedViewProps extends ViewProps {
  maskElement: ReactElement;
  androidRenderingMode?: 'software' | 'hardware';
  children?: ReactNode;
}

export const MaskedView = NativeMaskedView as unknown as ComponentType<MaskedViewProps>;
