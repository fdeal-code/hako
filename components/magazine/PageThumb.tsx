// HAKO — Vignette d'une page du magazine (format A4) : sa première photo,
// sinon l'icône de son modèle. Légère (une image, pas de WebView) : sert à la
// liste des pages et à la bande de l'éditeur de page.

import { ComponentProps } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Radii } from '@/constants/theme';
import { MagazinePage } from '@/types/magazine';
import { PAGE_H, PAGE_W } from '@/utils/magazineHtml';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const KIND_ICON: Partial<Record<MagazinePage['kind'], IoniconName>> = {
  cover: 'book-outline', toc: 'list-outline', opening: 'flag-outline', story: 'reader-outline', text: 'create-outline',
  quotes: 'chatbubble-ellipses-outline', awards: 'trophy-outline', crew: 'people-outline', stats: 'stats-chart-outline',
  map: 'map-outline', budget: 'wallet-outline', lodging: 'bed-outline', notes: 'document-text-outline', back: 'bookmark-outline',
};

function firstPhoto(page: MagazinePage): string | null {
  if ('photo' in page && page.photo) return page.photo.url;
  if ('photos' in page && page.photos[0]) return page.photos[0].url;
  if (page.kind === 'lodging') return page.lodging.photo;
  return null;
}

export function PageThumb({ page, width }: { page: MagazinePage; width: number }) {
  const size = { width, height: (width * PAGE_H) / PAGE_W };
  const photo = firstPhoto(page);
  const dark = page.kind === 'back' || (page.kind === 'cover' && page.style === 'typo');
  const accent = page.kind === 'quotes';
  if (photo) return <Image source={{ uri: photo }} style={[styles.thumb, size]} />;
  return (
    <View style={[styles.thumb, styles.empty, size, dark && styles.dark, accent && styles.accent]}>
      <Ionicons name={KIND_ICON[page.kind] ?? 'image-outline'} size={20} color={dark || accent ? Colors.textInverted : Colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: Radii.sm / 4, backgroundColor: Colors.line },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.line },
  dark: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  accent: { backgroundColor: Colors.accent, borderColor: Colors.accent },
});
