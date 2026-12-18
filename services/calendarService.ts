// HAKO — Calendrier du téléphone (import des vols)
// Lecture seule : on demande l'accès une fois, on lit les événements autour
// des dates d'un voyage et on garde les vols (utils/calendarFlights.ts).
// Rien n'est envoyé ailleurs ; les vols écartés sont mémorisés sur le téléphone.
// expo-calendar/legacy : la nouvelle API n'existe pas encore dans Expo Go.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar/legacy';

import { ServiceResult, serviceError } from '@/services/tripService';
import { CalendarEventLite, CalendarFlight } from '@/types/bookingImport';
import { flightsForTrip, tripWindow } from '@/utils/calendarFlights';
import { localDayIso } from '@/utils/tripStops';

export type CalendarAccess = 'granted' | 'denied' | 'undetermined';

const DISMISSED_KEY = (tripId: string) => `hako.calendarFlights.dismissed.${tripId}`;

/** Accès au calendrier ; ask = afficher la demande d'autorisation si elle n'a pas encore été faite. */
export async function calendarAccess(ask: boolean): Promise<CalendarAccess> {
  try {
    const p = ask ? await Calendar.requestCalendarPermissionsAsync() : await Calendar.getCalendarPermissionsAsync();
    return p.status === 'granted' ? 'granted' : p.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'denied';
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Jour et heure « à l'horloge » dans le fuseau de l'événement (sinon celui du téléphone). */
function wallClock(value: string | Date, timeZone: string | null): { day: string; time: string } {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).formatToParts(d);
      const get = (t: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === t)?.value ?? '';
      const day = `${get('year')}-${get('month')}-${get('day')}`;
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return { day, time: `${get('hour')}:${get('minute')}` };
    } catch {
      // fuseau inconnu : heure du téléphone
    }
  }
  return { day: localDayIso(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

function dayStart(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Événements de tous les calendriers entre deux jours (inclus). */
async function getCalendarEvents(fromDay: string, toDay: string): Promise<ServiceResult<CalendarEventLite[]>> {
  try {
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    if (calendars.length === 0) return { data: [], error: null };
    const end = dayStart(toDay);
    end.setDate(end.getDate() + 1);
    const events = await Calendar.getEventsAsync(calendars.map(c => c.id), dayStart(fromDay), end);
    return {
      data: events.map(e => {
        const tz = e.allDay ? null : e.timeZone || null;
        const start = wallClock(e.startDate, tz);
        const stop = wallClock(e.endDate, tz);
        return {
          id: e.id,
          title: e.title ?? '',
          location: e.location ?? null,
          notes: e.notes ?? null,
          startDay: start.day,
          startTime: e.allDay ? null : start.time,
          endDay: stop.day,
          endTime: e.allDay ? null : stop.time,
          allDay: e.allDay,
        };
      }),
      error: null,
    };
  } catch {
    return serviceError('Impossible de lire ton calendrier.');
  }
}

/** Les vols du calendrier pendant le voyage (l'accès doit déjà être accordé). */
export async function findTripFlights(tripStart: string, tripEnd: string): Promise<ServiceResult<CalendarFlight[]>> {
  const { from, to } = tripWindow(tripStart, tripEnd);
  const { data, error } = await getCalendarEvents(from, to);
  if (error !== null) return serviceError(error);
  return { data: flightsForTrip(data, tripStart, tripEnd), error: null };
}

/** Vols que l'utilisateur a écartés (croix sur la bande du tableau de bord). */
export async function getDismissedFlights(tripId: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DISMISSED_KEY(tripId));
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function dismissFlights(tripId: string, eventIds: readonly string[]): Promise<void> {
  const current = await getDismissedFlights(tripId);
  await AsyncStorage.setItem(DISMISSED_KEY(tripId), JSON.stringify([...new Set([...current, ...eventIds])]));
}
