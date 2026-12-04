// HAKO — Hauteur du clavier à l'écran (0 quand il est fermé)
// Sert aux barres du bas posées par-dessus la page (StepActions, BackBar,
// barres d'action) : elles remontent au-dessus du clavier au lieu de rester
// cachées derrière. Animation calée sur celle du clavier (iOS).

import { useEffect, useState } from 'react';
import { Keyboard, KeyboardEvent, LayoutAnimation, Platform } from 'react-native';

export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const animate = (e: KeyboardEvent) => {
      if (ios && e.duration > 0) {
        LayoutAnimation.configureNext({ duration: e.duration, update: { type: LayoutAnimation.Types.keyboard } });
      }
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', e => { animate(e); setHeight(e.endCoordinates.height); });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', e => { animate(e); setHeight(0); });
    return () => { show.remove(); hide.remove(); };
  }, []);

  return height;
}
