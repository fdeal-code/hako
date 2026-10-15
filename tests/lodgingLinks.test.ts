import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { isLodgingLink, lodgingNameFromUrl, lodgingSite, pastedLinkKind, withLodgingAffiliate, withStayDates } from '../utils/lodgingLinks.ts';

describe('lodgingSite', () => {
  test('reconnaît les sites', () => {
    assert.equal(lodgingSite('https://www.booking.com/hotel/jp/gracery-shinjuku.fr.html'), 'booking');
    assert.equal(lodgingSite('https://www.hostelworld.com/hostels/p/89953/piece-hostel-sanjo/'), 'hostelworld');
    assert.equal(lodgingSite('https://www.airbnb.fr/rooms/12345'), 'airbnb');
    assert.equal(lodgingSite('https://example.com/hotel'), 'other');
    assert.equal(lodgingSite('pas une url'), 'other');
  });
});

describe('lodgingNameFromUrl', () => {
  test('Booking', () => {
    assert.equal(lodgingNameFromUrl('https://www.booking.com/hotel/jp/gracery-shinjuku.fr.html?aid=1'), 'Gracery Shinjuku');
    assert.equal(lodgingNameFromUrl('https://www.booking.com/hotel/it/la-casa-di-anna.html'), 'La Casa di Anna');
  });
  test('Hostelworld (ancien et nouveau format)', () => {
    assert.equal(lodgingNameFromUrl('https://www.hostelworld.com/pwa/hosteldetails.php/Piece-Hostel-Sanjo/Kyoto/89953'), 'Piece Hostel Sanjo');
    assert.equal(lodgingNameFromUrl('https://www.hostelworld.com/hostels/p/89953/piece-hostel-sanjo/'), 'Piece Hostel Sanjo');
  });
  test('Airbnb ou inconnu → null', () => {
    assert.equal(lodgingNameFromUrl('https://www.airbnb.fr/rooms/12345'), null);
    assert.equal(lodgingNameFromUrl('nope'), null);
  });
});

describe('withLodgingAffiliate', () => {
  test('ajoute ou remplace l’identifiant', () => {
    assert.equal(
      withLodgingAffiliate('https://www.booking.com/hotel/jp/x.html?aid=999&lang=fr', { bookingAid: '123' }),
      'https://www.booking.com/hotel/jp/x.html?aid=123&lang=fr',
    );
    assert.equal(
      withLodgingAffiliate('https://www.hostelworld.com/hostels/p/1/x/', { hostelworld: 'hako' }),
      'https://www.hostelworld.com/hostels/p/1/x/?affiliate=hako',
    );
  });
  test('sans identifiant ou autre site : inchangé', () => {
    assert.equal(withLodgingAffiliate('https://www.booking.com/hotel/jp/x.html', {}), 'https://www.booking.com/hotel/jp/x.html');
    assert.equal(withLodgingAffiliate('https://www.airbnb.fr/rooms/1', { bookingAid: '1' }), 'https://www.airbnb.fr/rooms/1');
  });
});

describe('withStayDates', () => {
  const stay = { checkin: '2026-11-06', checkout: '2026-11-09', guests: 4 };
  test('Booking', () => {
    const u = new URL(withStayDates('https://www.booking.com/hotel/jp/x.fr.html?aid=1', stay));
    assert.equal(u.searchParams.get('checkin'), '2026-11-06');
    assert.equal(u.searchParams.get('checkout'), '2026-11-09');
    assert.equal(u.searchParams.get('group_adults'), '4');
    assert.equal(u.searchParams.get('aid'), '1');
  });
  test('Hostelworld et Airbnb', () => {
    assert.match(withStayDates('https://www.hostelworld.com/hostels/p/1/x/', stay), /from=2026-11-06&to=2026-11-09&guests=4/);
    assert.match(withStayDates('https://www.airbnb.fr/rooms/1', stay), /check_in=2026-11-06&check_out=2026-11-09&adults=4/);
  });
  test('autre site : inchangé', () => {
    assert.equal(withStayDates('https://example.com/h', stay), 'https://example.com/h');
  });
});

describe('isLodgingLink', () => {
  test('plateformes connues', () => {
    assert.ok(isLodgingLink('https://www.booking.com/hotel/jp/x.html'));
    assert.ok(isLodgingLink('https://fr.hotels.com/ho123'));
    assert.ok(!isLodgingLink('https://vm.tiktok.com/abc'));
  });
});

test('pastedLinkKind : reconnaît ce qui est collé', () => {
  assert.equal(pastedLinkKind('https://www.booking.com/hotel/pt/casa.fr.html'), 'lodging');
  assert.equal(pastedLinkKind('https://www.airbnb.fr/rooms/12345'), 'lodging');
  assert.equal(pastedLinkKind('https://vm.tiktok.com/ZMabc/'), 'video');
  assert.equal(pastedLinkKind('https://www.instagram.com/reel/Cxyz/'), 'video');
  assert.equal(pastedLinkKind('https://youtu.be/abc'), 'video');
  assert.equal(pastedLinkKind('https://maps.app.goo.gl/AbC123'), 'place');
  assert.equal(pastedLinkKind('https://www.google.com/maps/place/Time+Out+Market'), 'place');
  assert.equal(pastedLinkKind('https://www.getyourguide.fr/lisbonne-l42/'), 'other');
});
