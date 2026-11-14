import { describe, expect, test } from 'bun:test';

import {
  filterOwnerRequests,
  filterOwnerRequestsByKind,
  mapAdminBankTransferProof,
  needsOwnerReview,
  withUserAvatars,
  mapAdminBenefitRequest,
  mapOwnerUpgradeApplication,
  ownerApprovalBlock,
  ownerRequestDocuments,
  rejectionNotesRequired,
  sortAdminBenefitRequests,
  type OwnerUpgradeApplication,
} from '../../src/features/admin/admin-reviews';

function application(overrides: Partial<OwnerUpgradeApplication> = {}): OwnerUpgradeApplication {
  return {
    id: 'request-1',
    userId: 'user-1',
    userName: 'Ana Obiang',
    userEmail: 'ana@example.com',
    fullName: 'Ana Obiang Nsue',
    phoneNumber: '222000111',
    residenceLocation: 'Malabo',
    nationality: 'Ecuatoguineana',
    documentType: 'dni',
    documentNumber: 'AB-123',
    identityDocumentExpiresAt: '2031-05-20',
    identityDocumentFrontPath: 'user-1/identity-documents/front.jpg',
    identityDocumentBackPath: 'user-1/identity-documents/back.jpg',
    propertyTitleDocumentPath: 'user-1/property-titles/title.pdf',
    planType: 'advanced',
    isYearly: false,
    paymentMethod: 'fondoseg',
    paymentStatus: 'completed',
    paymentReference: 'REF-1',
    status: 'pending',
    createdAt: '2026-11-01T10:00:00Z',
    kind: 'owner_signup',
    ...overrides,
  };
}

describe('cambios de plan en la cola de solicitudes', () => {
  test('marca los cambios de plan y guarda el plan anterior', () => {
    const mapped = mapOwnerUpgradeApplication({
      id: 'r2', plan_type: 'premium', status: 'approved',
      payment_metadata: { requestType: 'plan_change', currentPlanType: 'basic' },
    });
    expect(mapped.kind).toBe('plan_change');
    expect(mapped.previousPlanType).toBe('basic');
    expect(mapOwnerUpgradeApplication({ id: 'r3', payment_metadata: null }).kind).toBe('owner_signup');
  });

  test('añade la foto de perfil de cada solicitante', () => {
    const withPhoto = application();
    const withoutPhoto = application({ id: 'request-2', userId: 'user-2' });
    const result = withUserAvatars([withPhoto, withoutPhoto], [
      { id: 'user-1', avatar: 'https://example.com/ana.jpg' },
      { id: 'user-2', avatar: null },
    ]);
    expect(result.map((request) => request.userAvatar)).toEqual(['https://example.com/ana.jpg', undefined]);
  });

  test('filtra por tipo y solo las altas pendientes esperan revisión', () => {
    const signup = application();
    const change = application({ id: 'request-2', kind: 'plan_change', status: 'pending' });
    expect(filterOwnerRequestsByKind([signup, change], 'all')).toEqual([signup, change]);
    expect(filterOwnerRequestsByKind([signup, change], 'plan_change')).toEqual([change]);
    expect(needsOwnerReview(signup)).toBe(true);
    expect(needsOwnerReview(change)).toBe(false);
  });
});

const TODAY = new Date('2026-11-05T12:00:00');

describe('solicitudes de propietario', () => {
  test('convierte la fila de owner_upgrade_requests sin inventar datos ausentes', () => {
    const mapped = mapOwnerUpgradeApplication({
      id: 'r1', user_id: 'u1', user_name: 'Ana', user_email: 'ana@example.com', plan_type: 'premium', is_yearly: true,
      payment_method: 'bank_transfer', status: 'approved_pending_verification', created_at: '2026-11-01T10:00:00Z',
      document_type: 'passport', property_title_document_url: 'u1/property-titles/t.pdf',
    });
    expect(mapped.status).toBe('approved_pending_verification');
    expect(mapped.isYearly).toBe(true);
    expect(mapped.propertyTitleDocumentPath).toBe('u1/property-titles/t.pdf');
    expect(mapped.identityDocumentExpiresAt).toBeNull();
    expect(mapped.adminNotes).toBeUndefined();
    expect(mapped.phoneNumber).toBeUndefined();
  });

  test('un estado desconocido no se presenta como pendiente de resolver', () => {
    expect(mapOwnerUpgradeApplication({ id: 'r1', status: 'otro' }).status).toBe('cancelled');
  });

  test('se puede aprobar con el documento vigente y el pago sin webhook obligatorio', () => {
    expect(ownerApprovalBlock(application(), TODAY)).toBeNull();
    expect(ownerApprovalBlock(application({ paymentMethod: 'bank_transfer', paymentStatus: 'pending' }), TODAY)).toBeNull();
  });

  test('Stripe y PayPal bloquean la aprobación hasta que el proveedor confirme el pago', () => {
    expect(ownerApprovalBlock(application({ paymentMethod: 'stripe', paymentStatus: 'pending' }), TODAY)).toBe('provider_pending');
    expect(ownerApprovalBlock(application({ paymentMethod: 'paypal', paymentStatus: undefined }), TODAY)).toBe('provider_pending');
    expect(ownerApprovalBlock(application({ paymentMethod: 'stripe', paymentStatus: 'completed' }), TODAY)).toBeNull();
  });

  test('un documento caducado bloquea la aprobación, pero vale hasta su último día', () => {
    expect(ownerApprovalBlock(application({ identityDocumentExpiresAt: '2026-11-04' }), TODAY)).toBe('document_expired');
    expect(ownerApprovalBlock(application({ identityDocumentExpiresAt: '2026-11-05' }), TODAY)).toBeNull();
    expect(ownerApprovalBlock(application({ identityDocumentExpiresAt: null }), TODAY)).toBeNull();
  });

  test('el pasaporte solo tiene página de datos; el DIP tiene dos caras', () => {
    expect(ownerRequestDocuments(application()).map((document) => document.kind)).toEqual(['identity_front', 'identity_back', 'property_title']);
    expect(ownerRequestDocuments(application({ documentType: 'passport' })).map((document) => document.kind)).toEqual(['passport_data', 'property_title']);
    expect(ownerRequestDocuments(application({ identityDocumentBackPath: undefined }))[1]?.path).toBeUndefined();
  });

  test('busca por nombre o correo sin distinguir mayúsculas', () => {
    const requests = [application(), application({ id: 'request-2', userName: 'Luis', userEmail: 'luis@example.com', fullName: 'Luis Mba' })];
    expect(filterOwnerRequests(requests, ' LUIS ').map((request) => request.id)).toEqual(['request-2']);
    expect(filterOwnerRequests(requests, 'ana@').map((request) => request.id)).toEqual(['request-1']);
    expect(filterOwnerRequests(requests, '').length).toBe(2);
  });
});

describe('notas de revisión', () => {
  test('rechazar exige un motivo escrito; aprobar no', () => {
    expect(rejectionNotesRequired('rejected', '   ')).toBe(true);
    expect(rejectionNotesRequired('rejected', 'Referencia incorrecta')).toBe(false);
    expect(rejectionNotesRequired('approved', '')).toBe(false);
  });
});

describe('comprobantes de transferencia', () => {
  test('une los datos de la orden, la vivienda y las personas', () => {
    const proof = mapAdminBankTransferProof({
      id: 'p1', payment_order_id: 'o1', receipt_path: 'u1/o1/r.pdf', original_file_name: 'r.pdf', sender_name: 'Ana', bank_reference: 'BANK-1', transferred_at: '2026-11-02T09:00:00Z', status: 'submitted', created_at: '2026-11-02T10:00:00Z',
      payment_order: { amount: '150000', currency: 'XAF', payment_reference: 'CEG-1' },
      property: { title: 'Piso en Malabo' },
      tenant: { name: 'Ana', email: 'ana@example.com' },
      owner: { name: 'Elena' },
    });
    expect(proof.amount).toBe(150000);
    expect(proof.currency).toBe('XAF');
    expect(proof.paymentReference).toBe('CEG-1');
    expect(proof.propertyTitle).toBe('Piso en Malabo');
    expect(proof.tenantEmail).toBe('ana@example.com');
    expect(proof.ownerName).toBe('Elena');
  });

  test('sin orden vinculada el importe es desconocido, no cero', () => {
    const proof = mapAdminBankTransferProof({ id: 'p1', status: 'submitted', payment_order: null });
    expect(proof.amount).toBeNull();
    expect(proof.paymentReference).toBe('');
  });
});

describe('beneficios por atender', () => {
  test('ordena por prioridad y después por antigüedad', () => {
    const rows = [
      { id: 'a', priority: 'standard', created_at: '2026-11-01' },
      { id: 'b', priority: 'vip', created_at: '2026-11-03' },
      { id: 'c', priority: 'priority', created_at: '2026-11-02' },
      { id: 'd', priority: 'vip', created_at: '2026-11-02' },
    ].map(mapAdminBenefitRequest);
    expect(sortAdminBenefitRequests(rows).map((request) => request.id)).toEqual(['d', 'b', 'c', 'a']);
    expect(rows[0]?.id).toBe('a');
  });

  test('una prioridad desconocida se trata como estándar', () => {
    expect(mapAdminBenefitRequest({ id: 'x', priority: 'otra' }).priority).toBe('standard');
  });
});
