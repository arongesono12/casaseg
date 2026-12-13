import { describe, expect, test } from 'bun:test';

import { formatPickedAddress, shouldFillAddress } from '../../src/features/properties/picked-address';

describe('dirección del punto elegido en el mapa', () => {
  const part = (long_name: string, ...types: string[]) => ({ long_name, types });
  const area = [part('Malabo', 'locality', 'political'), part('Malabo', 'administrative_area_level_2'), part('Bioko Norte', 'administrative_area_level_1'), part('Guinea Ecuatorial', 'country')];

  test('ordena calle, barrio, ciudad y país sin repetir ni dar el número de otro edificio', () => {
    expect(formatPickedAddress([
      { address_components: [part('QQ2F+WWW', 'plus_code'), ...area] },
      { address_components: [part('161', 'street_number'), part('Avenida de Hasán II', 'route'), ...area] },
      { address_components: [part('Caracolas', 'neighborhood', 'political'), ...area] },
    ])).toBe('Avenida de Hasán II, Caracolas, Malabo, Bioko Norte, Guinea Ecuatorial');
  });

  test('omite las calles sin nombre', () => {
    expect(formatPickedAddress([{ address_components: [part('Vía Sin Nombre', 'route'), ...area] }, { address_components: [part('Malabo II', 'neighborhood'), ...area] }]))
      .toBe('Malabo II, Malabo, Bioko Norte, Guinea Ecuatorial');
  });

  test('sin dirección (en el mar) devuelve null', () => {
    expect(formatPickedAddress([{ address_components: [part('6FMCWC22+22', 'plus_code')] }])).toBeNull();
    expect(formatPickedAddress([])).toBeNull();
    expect(formatPickedAddress(undefined)).toBeNull();
  });

  test('no pisa lo que escribió el propietario', () => {
    expect(shouldFillAddress('', null)).toBe(true);
    expect(shouldFillAddress('Malabo II', 'Malabo II')).toBe(true);
    expect(shouldFillAddress('Frente al mercado', 'Malabo II')).toBe(false);
  });
});
