import { describe, expect, test } from 'bun:test';

import { groupSavedByArea, savedArea } from '../../src/features/properties/saved-collections';
import type { Property } from '../../src/types';

const home = (id: string, city: string, location = city) => ({ id, city, location, imageUrls: [`${id}.jpg`] }) as unknown as Property;

describe('listas de guardados', () => {
  test('reconoce la zona aunque venga con otro texto o sin tilde', () => {
    expect(savedArea(home('a', 'Region Insular Malabo GQ'))).toBe('Malabo');
    expect(savedArea(home('b', '582P+C4 Ebibeyin', 'Ebebiyin centro'))).toBe('Ebebiyín');
    expect(savedArea(home('c', 'QQ3C+VF7'))).toBe('');
  });

  test('ordena por número de viviendas y deja «Otras zonas» al final', () => {
    const groups = groupSavedByArea([home('1', 'QQ3C'), home('2', 'Bata'), home('3', 'Malabo'), home('4', 'Malabo')]);
    expect(groups.map((group) => group.area)).toEqual(['Malabo', 'Bata', '']);
    expect(groups[0].cover).toBe('3.jpg');
  });
});
