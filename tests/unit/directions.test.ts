import { describe, expect, test } from 'bun:test';

import { buildDirectionsUrl, resolveDirectionsAccess } from '../../src/features/properties/directions';

describe('enlace de cómo llegar', () => {
  test('usa las coordenadas cuando existen', () => {
    expect(buildDirectionsUrl({ coordinates: { latitude: 3.75, longitude: 8.78 }, location: 'Malabo' }, 'driving'))
      .toBe('https://www.google.com/maps/dir/?api=1&destination=3.75%2C8.78&travelmode=driving');
  });

  test('sin coordenadas recurre a la dirección escrita', () => {
    expect(buildDirectionsUrl({ location: '  Paraíso, Malabo ' }, 'walking'))
      .toBe('https://www.google.com/maps/dir/?api=1&destination=Para%C3%ADso%2C%20Malabo&travelmode=walking');
  });

  test('sin destino no hay enlace', () => {
    expect(buildDirectionsUrl({ location: '   ' }, 'driving')).toBeNull();
    expect(buildDirectionsUrl({}, 'driving')).toBeNull();
  });
});

describe('quién puede usar «Cómo llegar»', () => {
  const access = (isAuthenticated: boolean, isOwner: boolean, confirmed: boolean) =>
    resolveDirectionsAccess({ isAuthenticated, isOwner, hasConfirmedEncounter: async () => confirmed });

  test('sin sesión hay que entrar primero', async () => {
    expect(await access(false, false, true)).toBe('login');
  });

  test('el propietario siempre puede', async () => {
    expect(await access(true, true, false)).toBe('allowed');
  });

  test('un cliente necesita un encuentro confirmado por ambas partes', async () => {
    expect(await access(true, false, false)).toBe('needs-encounter');
    expect(await access(true, false, true)).toBe('allowed');
  });
});
