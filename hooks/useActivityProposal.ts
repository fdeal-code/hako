// HAKO — Hook « Proposer une activité » (app/trip/[id]/activity-new.tsx)
// Même principe que les logements : on choisit l'étape, on cherche chez
// GetYourGuide / Viator (ville et dates déjà remplies), on colle le lien de
// l'activité : elle devient une envie que le groupe vote (« Partant » / « Bof »).
// Le lien est lu (parse-listing) : nom, photos, prix par personne s'ils sont
// publiés ; sinon le nom tiré du lien retrouve l'activité sur Google, et une
// capture d'écran donne le prix. Sans lien, le nom suffit.
// Ce que l'utilisateur a tapé n'est jamais écrasé.

import { useCallback, useMemo, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/contexts/AuthContext';
import { useClipboardLink } from '@/hooks/useClipboardLink';
import { useTripOverview } from '@/hooks/useTripOverview';
import { useTripStops } from '@/hooks/useTripStops';
import { readListingScreenshot, readListingUrl } from '@/services/listingService';
import { createWish, findActivityByName } from '@/services/wishService';
import { FoundPlace } from '@/types/wishDraft';
import { ACTIVITY_SITE_LABEL, activityNameFromUrl, activitySite, withActivityDates } from '@/utils/activityLinks';
import { partnerLinks } from '@/utils/affiliateLinks';
import { parseAmount } from '@/utils/expenseForm';
import { tripEvents } from '@/utils/events';
import { categoryFromTypes, extractUrl } from '@/utils/wishLinks';

export function useActivityProposal(tripId: string, initialStopId: string | null) {
  const { session } = useAuth();
  const { overview } = useTripOverview(tripId);
  const { stops } = useTripStops(tripId);
  const { clipboard, readLink } = useClipboardLink();

  const [stopId, setStopId] = useState<string | null>(initialStopId);
  const [link, setLinkRaw] = useState('');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [priceText, setPriceTextRaw] = useState('');
  const [priceTouched, setPriceTouched] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Lecture de l'activité
  const [reading, setReading] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [address, setAddress] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [priceFromScreenshot, setPriceFromScreenshot] = useState(false);
  const lastRead = useRef<string | null>(null);
  const [place, setPlace] = useState<FoundPlace | null>(null);
  const [photosFromGoogle, setPhotosFromGoogle] = useState(false);

  const stop = stops.find(s => s.id === stopId) ?? stops[0] ?? null;
  const travelers = Math.max(1, overview?.member_count ?? 1);

  const searches = useMemo(() => (stop ? partnerLinks('activities', {
    city: stop.place_name, checkin: stop.start_date, checkout: stop.end_date, travelers,
  }) : []), [stop, travelers]);

  /** Retrouve l'activité sur Google (photos, note, adresse, position) à partir de son nom. */
  const findOnGoogle = useCallback(async (activityName: string) => {
    if (!stop || activityName.trim().length < 3) return false;
    setReading(true);
    const found = await findActivityByName(activityName, stop.place_name, stop);
    setReading(false);
    if (!found) return false;
    setPlace(found.place);
    if (found.photos.length > 0) { setPhotos(found.photos); setPhotosFromGoogle(true); }
    setAddress(prev => prev ?? (found.place.address || null));
    return true;
  }, [stop]);

  const fillPrice = useCallback((perPerson: number, cur: string | null) => {
    setPriceTextRaw(String(perPerson).replace('.', ','));
    setCurrency(cur);
  }, []);

  /** Lit la page de l'activité et pré-remplit ce qui n'a pas été tapé à la main. */
  const readUrl = useCallback(async (url: string) => {
    lastRead.current = url;
    setReading(true);
    setBlocked(false);
    // Lue aux dates de l'étape : disponibilités et prix de ces jours-là
    const target = stop ? withActivityDates(url, { from: stop.start_date, to: stop.end_date }) : url;
    const { data } = await readListingUrl(tripId, target);
    if (lastRead.current !== url) return; // un autre lien a été collé entre-temps
    setReading(false);
    const guessed = activityNameFromUrl(url);
    if (!data || data.unsupported) { if (guessed) void findOnGoogle(guessed); return; }
    setBlocked(data.blocked);
    const listing = data.listing;
    if (!listing || listing.photos.length === 0) {
      const byName = listing?.name ?? guessed;
      if (byName) void findOnGoogle(byName);
      if (!listing) return;
    }
    if (listing.photos.length > 0) { setPhotos(listing.photos); setPhotosFromGoogle(false); }
    setAddress(prev => listing.address ?? prev);
    if (listing.name && !nameTouched) setName(listing.name);
    // Sur les pages d'activités, le prix publié est celui d'une personne
    if (listing.priceTotal !== null && !priceTouched) fillPrice(listing.priceTotal, listing.currency);
  }, [tripId, nameTouched, priceTouched, findOnGoogle, stop, fillPrice]);

  /** Lien collé ou tapé : nom deviné depuis l'adresse, puis lecture de la page. */
  const setLink = useCallback((value: string) => {
    setLinkRaw(value);
    const url = extractUrl(value);
    if (!url) { setBlocked(false); lastRead.current = null; return; }
    if (!nameTouched) setName(activityNameFromUrl(url) ?? '');
    if (url !== lastRead.current) void readUrl(url);
  }, [nameTouched, readUrl]);

  /** Capture d'écran de l'activité : Claude y lit le prix (et le nom). */
  const addScreenshot = useCallback(async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return null;
    setReading(true);
    const { data, error } = await readListingScreenshot(tripId, asset.uri, asset.mimeType ?? 'image/jpeg', 0, 'activity');
    setReading(false);
    if (error !== null) return error;
    if (!data) return 'Rien trouvé sur cette capture.';
    if (data.name && !nameTouched && !name.trim()) setName(data.name);
    if (data.name && photos.length === 0) void findOnGoogle(data.name);
    const perPerson = data.pricePerPerson ?? (data.priceTotal !== null ? Math.round((data.priceTotal / travelers) * 100) / 100 : null);
    if (perPerson !== null) {
      fillPrice(perPerson, data.currency);
      setPriceFromScreenshot(true);
      setPriceTouched(false);
      return null;
    }
    return 'Le prix n’apparaît pas sur cette capture.';
  }, [tripId, nameTouched, name, photos.length, findOnGoogle, travelers, fillPrice]);

  const paste = useCallback(async () => {
    const url = await readLink();
    if (url) setLink(url);
  }, [readLink, setLink]);

  const url = extractUrl(link);
  const site = url ? activitySite(url) : null;
  const perPerson = parseAmount(priceText);
  const total = perPerson !== null ? Math.round(perPerson * travelers) : null;
  const canSave = !!stop && name.trim().length > 1 && !saving;

  /** Enregistre l'envie activité. Renvoie une erreur, ou null. */
  const save = useCallback(async (): Promise<string | null> => {
    const userId = session?.user?.id;
    if (!userId || !stop) return 'Choisis une étape et donne un nom à l’activité.';
    setSaving(true);
    const { error } = await createWish({
      tripId,
      addedBy: userId,
      kind: 'place',
      title: name,
      description: [site && site !== 'other' ? `Activité ${ACTIVITY_SITE_LABEL[site]}` : null, address].filter(Boolean).join(' · ') || null,
      // Le lien garde les dates de l'étape (GetYourGuide) : il s'ouvre sur les bons jours
      linkUrl: url ? withActivityDates(url, { from: stop.start_date, to: stop.end_date }) : null,
      imageUrl: null,
      place,
      category: site && site !== 'other' ? 'activity' : (place ? categoryFromTypes(place.types) : null) ?? 'activity',
      stopId: stop.id,
      vibes: [],
      pricePerPerson: perPerson,
      durationMinutes: duration,
      photos,
    });
    setSaving(false);
    if (error !== null) return error;
    tripEvents.emit();
    return null;
  }, [session?.user?.id, stop, url, tripId, name, site, address, perPerson, duration, photos, place]);

  return {
    // ready : étape connue (un lien reçu en paramètre est lu à ces dates)
    ready: !!stop,
    stops, stop, setStopId, travelers, searches,
    clipboard, paste, link, setLink, url, site,
    name, setName: (v: string) => { setNameTouched(true); setName(v); },
    priceText, setPriceText: (v: string) => { setPriceTouched(true); setPriceFromScreenshot(false); setPriceTextRaw(v); },
    perPerson, total, duration, setDuration,
    canSave, saving, save,
    reading, photos, photosFromGoogle, rating: place?.rating ?? null, address, currency, blocked, priceFromScreenshot, addScreenshot,
    findPhotos: () => findOnGoogle(name),
  };
}
