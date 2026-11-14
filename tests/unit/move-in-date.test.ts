import { describe, expect, test } from 'bun:test';
import { buildLeaseContractHtml, canSetMoveInDate, mapLeaseContract } from '../../src/features/contracts/lease-contract.model';
import { formatMoveInDate, isValidMoveInDate, moveInDateBounds, todayInMalabo } from '../../src/features/contracts/move-in-date';

// 23:30 UTC del 30 de noviembre = 00:30 del 1 de diciembre en Malabo (UTC+1).
const NOW = new Date('2026-11-30T23:30:00Z');

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'contract-1',
  contract_number: 'CEG-1',
  agreement_id: 'agreement-1',
  property_id: 'property-1',
  template_version: 1,
  owner_id: 'owner-1',
  client_id: 'client-1',
  status: 'awaiting_signatures',
  content_hash: 'hash',
  created_at: '2026-11-12T10:00:00Z',
  snapshot: {
    title: 'Contrato',
    property: { id: 'property-1', title: 'Piso', location: 'Malabo', price: 100000, currency: 'XAF' },
    owner: { id: 'owner-1', name: 'Propietario', email: 'owner@example.com' },
    client: { id: 'client-1', name: 'Inquilino', email: 'client@example.com' },
    agreement: { id: 'agreement-1', agreedPrice: 100000, currency: 'XAF', moveInDate: '2026-12-10' },
    terms: {},
    generatedAt: '2026-11-12T10:00:00Z',
  },
  ...overrides,
});

describe('fecha de entrada del contrato (paridad con la web)', () => {
  test('cuenta "hoy" en hora de Malabo y admite hasta 366 días, como la RPC', () => {
    expect(todayInMalabo(NOW)).toBe('2026-12-01');
    expect(moveInDateBounds(NOW)).toEqual({ min: '2026-12-01', max: '2027-12-02' });
    expect(isValidMoveInDate('2026-12-01', NOW)).toBe(true);
    expect(isValidMoveInDate('2026-11-30', NOW)).toBe(false);
    expect(isValidMoveInDate('2027-12-03', NOW)).toBe(false);
    expect(isValidMoveInDate('2027-02-30', NOW)).toBe(false);
    expect(isValidMoveInDate('10/12/2026', NOW)).toBe(false);
  });

  test('formatea sin desplazar el día por la zona del dispositivo', () => {
    expect(formatMoveInDate('2026-12-10', 'es-ES')).toBe('10 de diciembre de 2026');
    expect(formatMoveInDate(undefined)).toBeNull();
  });

  test('solo el propietario la cambia y solo antes de cualquier firma', () => {
    const contract = mapLeaseContract(row() as never);
    expect(canSetMoveInDate(contract, 'owner-1')).toBe(true);
    expect(canSetMoveInDate(contract, 'client-1')).toBe(false);
    expect(canSetMoveInDate(mapLeaseContract(row({ client_signed_at: '2026-11-13T10:00:00Z' }) as never), 'owner-1')).toBe(false);
    expect(canSetMoveInDate(mapLeaseContract(row({ status: 'signed' }) as never), 'owner-1')).toBe(false);
  });

  test('el documento del contrato muestra la entrada y la retención del primer pago', () => {
    const html = buildLeaseContractHtml(mapLeaseContract(row() as never));
    expect(html).toContain('Fecha de entrada: <strong>10 de diciembre de 2026</strong>');
    expect(html).toContain('48 horas');
  });
});
