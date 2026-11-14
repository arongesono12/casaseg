import { isIdentityDocumentExpired, type IdentityDocumentType } from '@/features/owner/identity-documents';
import type { OwnerBenefitType } from '@/features/owner/owner-benefits';

// Reglas de las colas de revisión de administración, sin dependencias de red
// para poder probarlas: solicitudes de propietario (AdminOwnerRequests y
// OwnerUpgradeRequestReviewModal en la web), comprobantes de transferencia
// (AdminPayments) y beneficios de los planes. El servidor vuelve a comprobar
// los permisos y el estado en cada resolución.

export type ReviewDecision = 'approved' | 'rejected';
type Row = Record<string, unknown>;

export const ownerRequestStatuses = ['pending', 'approved_pending_verification', 'approved', 'rejected', 'cancelled'] as const;
export type OwnerRequestStatus = (typeof ownerRequestStatuses)[number];

export type OwnerUpgradeApplication = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  fullName?: string;
  phoneNumber?: string;
  residenceLocation?: string;
  nationality?: string;
  documentType: IdentityDocumentType;
  documentNumber?: string;
  identityDocumentExpiresAt: string | null;
  identityDocumentFrontPath?: string;
  identityDocumentBackPath?: string;
  propertyTitleDocumentPath?: string;
  planType: string;
  isYearly: boolean;
  paymentMethod: string;
  paymentStatus?: string;
  paymentReference?: string;
  paymentProviderReference?: string;
  paymentCompletedAt?: string;
  status: OwnerRequestStatus;
  adminNotes?: string;
  createdAt: string;
  /** owner_signup la revisa el superadmin; plan_change se aplica sola al confirmarse el pago. */
  kind: OwnerRequestKind;
  previousPlanType?: string;
  /** Foto de perfil actual del solicitante (users.avatar). */
  userAvatar?: string;
};

export const ownerRequestKinds = ['owner_signup', 'plan_change'] as const;
export type OwnerRequestKind = (typeof ownerRequestKinds)[number];
export type OwnerRequestKindFilter = OwnerRequestKind | 'all';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

function relation(value: unknown): Row {
  const row = Array.isArray(value) ? value[0] : value;
  return row && typeof row === 'object' ? (row as Row) : {};
}

function parseOwnerRequestStatus(value: unknown): OwnerRequestStatus {
  // Un estado desconocido no debe ofrecer las acciones de una solicitud pendiente.
  return ownerRequestStatuses.includes(value as OwnerRequestStatus) ? (value as OwnerRequestStatus) : 'cancelled';
}

function parseDocumentType(value: unknown): IdentityDocumentType {
  return value === 'passport' || value === 'residence_card' ? value : 'dni';
}

export function mapOwnerUpgradeApplication(row: Row): OwnerUpgradeApplication {
  const metadata = relation(row.payment_metadata);
  return {
    kind: metadata.requestType === 'plan_change' ? 'plan_change' : 'owner_signup',
    previousPlanType: optionalText(metadata.currentPlanType),
    id: String(row.id),
    userId: text(row.user_id),
    userName: text(row.user_name),
    userEmail: text(row.user_email),
    fullName: optionalText(row.full_name),
    phoneNumber: optionalText(row.phone_number),
    residenceLocation: optionalText(row.residence_location),
    nationality: optionalText(row.nationality),
    documentType: parseDocumentType(row.document_type),
    documentNumber: optionalText(row.document_number),
    identityDocumentExpiresAt: optionalText(row.identity_document_expires_at) ?? null,
    identityDocumentFrontPath: optionalText(row.identity_document_front_path),
    identityDocumentBackPath: optionalText(row.identity_document_back_path),
    propertyTitleDocumentPath: optionalText(row.property_title_document_url),
    planType: text(row.plan_type),
    isYearly: row.is_yearly === true,
    paymentMethod: text(row.payment_method),
    paymentStatus: optionalText(row.payment_status),
    paymentReference: optionalText(row.payment_reference),
    paymentProviderReference: optionalText(row.payment_provider_reference),
    paymentCompletedAt: optionalText(row.payment_completed_at),
    status: parseOwnerRequestStatus(row.status),
    adminNotes: optionalText(row.admin_notes),
    createdAt: text(row.created_at),
  };
}

export type OwnerApprovalBlock = 'provider_pending' | 'document_expired';

/** Motivo por el que no se puede aprobar todavía; null si no hay impedimento. */
export function ownerApprovalBlock(request: OwnerUpgradeApplication, today: Date = new Date()): OwnerApprovalBlock | null {
  // Stripe y PayPal solo confirman el pago con un webhook verificado; Visa, cuando
  // el servidor verifica el cobro. Hasta entonces el trigger también rechaza aprobar.
  const confirmedByProvider = request.paymentMethod === 'stripe' || request.paymentMethod === 'paypal' || request.paymentMethod === 'visa';
  if (confirmedByProvider && request.paymentStatus !== 'completed') return 'provider_pending';
  if (isIdentityDocumentExpired(request.identityDocumentExpiresAt, today)) return 'document_expired';
  return null;
}

export type OwnerRequestDocumentKind = 'identity_front' | 'identity_back' | 'passport_data' | 'property_title';
export type OwnerRequestDocument = { kind: OwnerRequestDocumentKind; path?: string };

export function ownerRequestDocuments(request: OwnerUpgradeApplication): OwnerRequestDocument[] {
  const identity: OwnerRequestDocument[] = request.documentType === 'passport'
    ? [{ kind: 'passport_data', path: request.identityDocumentFrontPath }]
    : [{ kind: 'identity_front', path: request.identityDocumentFrontPath }, { kind: 'identity_back', path: request.identityDocumentBackPath }];
  return [...identity, { kind: 'property_title', path: request.propertyTitleDocumentPath }];
}

export function filterOwnerRequests(requests: readonly OwnerUpgradeApplication[], search: string): OwnerUpgradeApplication[] {
  const term = search.trim().toLowerCase();
  if (!term) return [...requests];
  return requests.filter((request) => request.userName.toLowerCase().includes(term) || request.userEmail.toLowerCase().includes(term));
}

/** Añade a cada solicitud la foto de su usuario (filas id/avatar de users). */
export function withUserAvatars(requests: readonly OwnerUpgradeApplication[], users: readonly Row[]): OwnerUpgradeApplication[] {
  const avatars = new Map(users.map((user) => [String(user.id), optionalText(user.avatar)]));
  return requests.map((request) => {
    const avatar = avatars.get(request.userId);
    return avatar ? { ...request, userAvatar: avatar } : request;
  });
}

export function filterOwnerRequestsByKind(requests: readonly OwnerUpgradeApplication[], kind: OwnerRequestKindFilter): OwnerUpgradeApplication[] {
  return kind === 'all' ? [...requests] : requests.filter((request) => request.kind === kind);
}

/** Solo las altas pendientes esperan decisión; un cambio de plan pendiente espera el pago. */
export function needsOwnerReview(request: OwnerUpgradeApplication): boolean {
  return request.status === 'pending' && request.kind === 'owner_signup';
}

export function rejectionNotesRequired(decision: ReviewDecision, notes: string): boolean {
  return decision === 'rejected' && !notes.trim();
}

export type AdminBankTransferProof = {
  id: string;
  paymentOrderId: string;
  receiptPath: string;
  originalFileName: string;
  senderName: string;
  bankReference: string;
  transferredAt: string;
  createdAt: string;
  /** null si la orden no llega: nunca se confirma un ingreso de importe desconocido. */
  amount: number | null;
  currency: string;
  paymentReference: string;
  propertyTitle?: string;
  tenantName?: string;
  tenantEmail?: string;
  ownerName?: string;
};

export function mapAdminBankTransferProof(row: Row): AdminBankTransferProof {
  const order = relation(row.payment_order);
  const amount = Number(order.amount);
  return {
    id: String(row.id),
    paymentOrderId: text(row.payment_order_id),
    receiptPath: text(row.receipt_path),
    originalFileName: text(row.original_file_name),
    senderName: text(row.sender_name),
    bankReference: text(row.bank_reference),
    transferredAt: text(row.transferred_at),
    createdAt: text(row.created_at),
    amount: order.amount !== undefined && order.amount !== null && Number.isFinite(amount) ? amount : null,
    currency: text(order.currency) || 'XAF',
    paymentReference: text(order.payment_reference),
    propertyTitle: optionalText(relation(row.property).title),
    tenantName: optionalText(relation(row.tenant).name),
    tenantEmail: optionalText(relation(row.tenant).email),
    ownerName: optionalText(relation(row.owner).name),
  };
}

export type BenefitPriority = 'vip' | 'priority' | 'standard';
export type AdminBenefitStatusChange = 'in_progress' | 'completed' | 'rejected';

export type AdminBenefitRequest = {
  id: string;
  benefitType: OwnerBenefitType;
  subject: string;
  message: string;
  priority: BenefitPriority;
  status: string;
  createdAt: string;
};

const priorityWeight: Record<BenefitPriority, number> = { vip: 3, priority: 2, standard: 1 };

export function mapAdminBenefitRequest(row: Row): AdminBenefitRequest {
  return {
    id: String(row.id),
    benefitType: row.benefit_type as OwnerBenefitType,
    subject: text(row.subject),
    message: text(row.message),
    priority: row.priority === 'vip' || row.priority === 'priority' ? row.priority : 'standard',
    status: text(row.status),
    createdAt: text(row.created_at),
  };
}

export function sortAdminBenefitRequests(requests: readonly AdminBenefitRequest[]): AdminBenefitRequest[] {
  return [...requests].sort((left, right) => priorityWeight[right.priority] - priorityWeight[left.priority] || left.createdAt.localeCompare(right.createdAt));
}
